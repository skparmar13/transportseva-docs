// Single synthetic entity, INR paise. Positive account balances are debits.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { once } from 'node:events';
import { mkdtempSync, unlinkSync, rmdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { preview, validate } from './accounting-preview.mjs';

function fixture(seq, kind, paise, target) {
  return {seq, event:{id:'qa-' + seq, kind, paise, currency:'INR',
    scope:['capture','refund'].includes(kind) ? 'qa-token' : 'qa-owner', target}};
}
const watermark = 30;
const history = [
  fixture(10,'issue',112100), fixture(20,'collection',70000), fixture(30,'capture',100000)
];
const changes = [
  fixture(40,'credit',10000), fixture(50,'collection_reversal',70000,'qa-20'),
  fixture(60,'refund',100000,'qa-30')
];
const opening = [
  {account:'fee_receivable',side:'D',paise:42100},
  {account:'collection_clearing',side:'D',paise:70000},
  {account:'provider_clearing',side:'D',paise:100000},
  {account:'fee_control',side:'C',paise:112100},
  {account:'token_control',side:'C',paise:100000}
];
const expected = {fee_receivable:102100,fee_control:-102100,collection_clearing:0,
  provider_clearing:0,token_control:0};

function balances(lines) {
  validate(lines);
  const result = {};
  for (const {account,side,paise} of lines)
    result[account] = (result[account] ?? 0) + (side === 'D' ? paise : -paise);
  return result;
}

function book(t, db = new DatabaseSync(':memory:'), initialize = true, checkpoint = () => {}) {
  t?.after(() => db.close());
  if (initialize) db.exec(`
    CREATE TABLE cutover(id INTEGER PRIMARY KEY CHECK(id=1), manifest TEXT NOT NULL);
    CREATE TABLE sources(seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, body TEXT NOT NULL);
    CREATE TABLE posted(id TEXT PRIMARY KEY, lines TEXT NOT NULL);
  `);
  function atomic(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const post = (id, lines) => db.prepare('INSERT INTO posted VALUES (?,?)').run(id,JSON.stringify(lines));
  const sources = () => db.prepare('SELECT body FROM sources ORDER BY seq').all().map(r => JSON.parse(r.body));
  const lines = () => db.prepare('SELECT lines FROM posted').all().flatMap(r => JSON.parse(r.lines));
  const manifest = () => db.prepare('SELECT manifest FROM cutover').get()?.manifest;
  const remember = ({seq,event}) => db.prepare('INSERT INTO sources VALUES (?,?,?)')
    .run(seq,event.id,JSON.stringify(event));

  function start(mode, snapshot = opening) {
    return atomic(() => {
      assert.ok(['snapshot','history'].includes(mode));
      const key = JSON.stringify({mode,watermark,snapshot,history});
      if (manifest()) {
        assert.equal(manifest(),key,'cutover conflict');
        return false;
      }
      const baseline = JSON.parse(preview(history.map(r => r.event)));
      assert.deepEqual(balances(snapshot),balances(baseline.journals.flatMap(j => j.lines)),'opening mismatch');
      db.prepare('INSERT INTO cutover VALUES (1,?)').run(key);
      // Preserve original IDs for later corrections even when only net balances are posted.
      history.forEach(remember);
      if (mode === 'snapshot') post('opening',snapshot);
      else for (const j of baseline.journals) post(j.id,j.lines);
      return true;
    });
  }

  function ingest(rows) {
    return atomic(() => {
      assert.ok(manifest(),'cutover required');
      let added = 0;
      for (const row of [...rows].sort((a,b) => a.seq-b.seq)) {
        const {seq,event} = row;
        assert.ok(Number.isSafeInteger(seq) && seq > 0);
        const prior = db.prepare('SELECT * FROM sources WHERE id=? OR seq=?').all(event.id,seq);
        if (prior.length) {
          assert.equal(prior.length,1,'identity conflict');
          assert.equal(prior[0].seq,seq,'moved source');
          assert.deepEqual(JSON.parse(prior[0].body),JSON.parse(JSON.stringify(event)),'changed source');
          continue;
        }
        assert.ok(seq > watermark,'unknown historical event');
        remember(row);
        const journal = JSON.parse(preview(sources())).journals.find(j => j.id === event.id);
        assert.ok(journal,'unmapped source');
        checkpoint('source written');
        post(journal.id,journal.lines);
        checkpoint('journal written');
        added++;
      }
      return added;
    });
  }

  function reconcile(backupMode = null, through = 40) {
    const {mode} = JSON.parse(manifest());
    if (backupMode) assert.equal(mode,backupMode,'wrong backup mode');
    assert.ok(['snapshot','history'].includes(mode));
    assert.equal(manifest(),JSON.stringify({mode,watermark,snapshot:opening,history}),'manifest changed');
    const end = backupMode ? through : 60;
    const extract = [...history,...changes].filter(row => row.seq <= end);
    const stored = db.prepare('SELECT * FROM sources ORDER BY seq').all();
    assert.deepEqual(stored.map(r => [r.seq,r.id,JSON.parse(r.body)]),
      JSON.parse(JSON.stringify(extract.map(r => [r.seq,r.event.id,r.event]))),'incomplete source manifest');
    const journals = JSON.parse(preview(extract.map(r => r.event))).journals;
    const wanted = new Map(journals.map(j => [j.id,j.lines]));
    if (mode === 'snapshot') {
      history.forEach(r => wanted.delete(r.event.id));
      wanted.set('opening',opening);
    }
    const actual = db.prepare('SELECT * FROM posted').all();
    assert.deepEqual(new Map(actual.map(r => [r.id,JSON.parse(r.lines)])),wanted,'journal mismatch');
    const controls = {
      30: balances(opening),
      40: {fee_receivable:32100,fee_control:-102100,collection_clearing:70000,
        provider_clearing:100000,token_control:-100000},
      50: {...expected,provider_clearing:100000,token_control:-100000},
      60: expected
    };
    assert.deepEqual(balances(lines()),controls[end],'closing mismatch');
    return validate(lines());
  }
  return {start,ingest,reconcile,lines,sources};
}

if (!isMainThread) {
  const {path,stop} = workerData;
  function checkpoint(stage) {
    if (stage !== stop) return;
    parentPort.postMessage(stage);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0);
  }
  const ledger = book(null,new DatabaseSync(path),false,checkpoint);
  ledger.ingest(changes.slice(1));
  checkpoint('committed');
} else {
  const {default:test} = await import('node:test');
  registerTests(test);
}

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function verifyCheckpoint(db,mode,through = 40) {
  assert.deepEqual(db.prepare('PRAGMA integrity_check').all().map(r => r.integrity_check),['ok']);
  const ledger = book(null,db,false);
  const amount = ({30:212100,40:222100,50:292100})[through] + (mode === 'history' ? 70000 : 0);
  assert.deepEqual(ledger.reconcile(mode,through),{debit:amount,credit:amount});
  return ledger;
}

async function backupFixture(t,mode) {
  const dir = mkdtempSync(join(tmpdir(),'ts-restore-'));
  const image = join(dir,'checkpoint.sqlite');
  const target = join(dir,'restored.sqlite');
  t.after(() => {
    for (const path of [image,target]) if (existsSync(path)) unlinkSync(path);
    rmdirSync(dir);
  });
  const source = new DatabaseSync(':memory:');
  let checksum;
  try {
    const ledger = book(null,source);
    ledger.start(mode);
    ledger.ingest([changes[0]]);
    verifyCheckpoint(source,mode);
    await backup(source,image);
    checksum = digest(readFileSync(image));
    // The independent source advances beyond the frozen backup.
    ledger.ingest(changes.slice(1));
    ledger.reconcile();
  } finally { source.close(); }
  function restore() {
    const bytes = readFileSync(image);
    assert.equal(digest(bytes),checksum,'backup checksum mismatch');
    writeFileSync(target,bytes,{flag:'wx'});
    const db = new DatabaseSync(target);
    try {
      const ledger = verifyCheckpoint(db,mode);
      assert.equal(ledger.ingest([...history,...changes]),2);
      ledger.reconcile();
    } finally { db.close(); }
  }
  return {image,target,restore,checksum};
}

async function recoveryFixture(t,mode) {
  const dir = mkdtempSync(join(tmpdir(),'ts-fallback-'));
  const target = join(dir,'recovered.sqlite');
  const stage = join(dir,'candidate.sqlite');
  const catalog = [];
  t.after(() => {
    for (const path of [stage,target,...catalog.map(c => c.path)])
      if (existsSync(path)) unlinkSync(path);
    rmdirSync(dir);
  });
  const source = new DatabaseSync(':memory:');
  try {
    const ledger = book(null,source);
    ledger.start(mode);
    for (const seq of [30,40,50]) {
      if (seq > 30) ledger.ingest(changes.filter(row => row.seq === seq));
      verifyCheckpoint(source,mode,seq);
      const path = join(dir,seq+'.sqlite');
      await backup(source,path);
      catalog.push({seq,path,checksum:digest(readFileSync(path))});
    }
  } finally { source.close(); }

  function recover(extract = [...history,...changes]) {
    const skipped = [];
    for (const {seq,path,checksum} of [...catalog].sort((a,b) => b.seq-a.seq)) {
      let bytes;
      try { bytes = readFileSync(path); }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
        skipped.push([seq,'missing']);
        continue;
      }
      if (digest(bytes) !== checksum) {
        skipped.push([seq,'checksum']);
        continue;
      }
      writeFileSync(stage,bytes,{flag:'wx'});
      const db = new DatabaseSync(stage);
      try {
        let ledger;
        try { ledger = verifyCheckpoint(db,mode,seq); }
        catch (error) {
          if (error.code !== 'ERR_ASSERTION' && ![11,26].includes(error.errcode)) throw error;
          skipped.push([seq,'checkpoint']);
          continue;
        }
        // A gap in the recovery extract must stop publication, not trigger a downgrade.
        const added = ledger.ingest(extract);
        const totals = ledger.reconcile();
        db.close();
        writeFileSync(target,readFileSync(stage),{flag:'wx'});
        return {seq,skipped,added,totals};
      } finally {
        if (db.isOpen) db.close();
        unlinkSync(stage);
      }
    }
    throw Error('no verified backup');
  }
  return {catalog,target,recover};
}

function registerTests(test) {
for (const mode of ['snapshot','history']) {
  test(mode + ' selects newest verified backup after primary corruption',async t => {
    const {catalog,target,recover} = await recoveryFixture(t,mode);
    writeFileSync(catalog[2].path,'truncated');
    const total = mode === 'snapshot' ? 392100 : 462100;
    const totals = {debit:total,credit:total};
    assert.deepEqual(recover(),{seq:40,skipped:[[50,'checksum']],added:2,totals});
    const db = new DatabaseSync(target);
    try {
      const ledger = book(null,db,false);
      assert.equal(ledger.ingest(changes),0);
      assert.deepEqual(ledger.reconcile(),totals);
    } finally { db.close(); }
    for (const copy of catalog.slice(0,2)) assert.equal(digest(readFileSync(copy.path)),copy.checksum);
  });
}

test('healthy primary needs only the last refund',async t => {
  const {recover} = await recoveryFixture(t,'history');
  assert.deepEqual(recover(),{seq:50,skipped:[],added:1,totals:{debit:462100,credit:462100}});
});

test('missing primary file allows fallback to the next verified copy',async t => {
  const {catalog,recover} = await recoveryFixture(t,'snapshot');
  unlinkSync(catalog[2].path);
  assert.deepEqual(recover(),{seq:40,skipped:[[50,'missing']],added:2,
    totals:{debit:392100,credit:392100}});
});

test('stale primary and incomplete second copy fall back to opening checkpoint',async t => {
  const {catalog,recover} = await recoveryFixture(t,'snapshot');
  const [old,middle,latest] = catalog;
  writeFileSync(latest.path,readFileSync(old.path));
  latest.checksum = old.checksum;
  const db = new DatabaseSync(middle.path);
  try { db.exec('DELETE FROM sources WHERE seq=20'); } finally { db.close(); }
  middle.checksum = digest(readFileSync(middle.path));
  assert.deepEqual(recover(),{seq:30,skipped:[[50,'checkpoint'],[40,'checkpoint']],
    added:3,totals:{debit:392100,credit:392100}});
});

test('no verified backup leaves recovery target absent',async t => {
  const {catalog,recover,target} = await recoveryFixture(t,'history');
  for (const copy of catalog) writeFileSync(copy.path,'damaged');
  assert.throws(() => recover(),/no verified backup/);
  assert.equal(existsSync(target),false);
});

test('missing movement blocks recovery until a complete extract is available',async t => {
  const {catalog,recover,target} = await recoveryFixture(t,'history');
  writeFileSync(catalog[2].path,'damaged');
  assert.throws(() => recover([changes[2]]),/incomplete source manifest/);
  assert.equal(existsSync(target),false);
  assert.equal(recover().added,2);
});
for (const mode of ['snapshot','history']) {
  test(mode + ' restores a frozen backup and replays only the two later transactions',async t => {
    const {image,target,restore,checksum} = await backupFixture(t,mode);
    restore();
    assert.throws(restore,{code:'EEXIST'});
    const db = new DatabaseSync(target);
    try {
      const ledger = book(null,db,false);
      assert.equal(ledger.ingest([...history,...changes]),0);
      const total = mode === 'snapshot' ? 392100 : 462100;
      assert.deepEqual(ledger.reconcile(),{debit:total,credit:total});
      assert.equal(digest(readFileSync(image)),checksum);
    } finally { db.close(); }
  });
}

test('damaged backup fails before creating the restore target',async t => {
  const {image,target,restore} = await backupFixture(t,'snapshot');
  const bytes = readFileSync(image);
  bytes[bytes.length-1] ^= 1;
  writeFileSync(image,bytes);
  assert.throws(restore,/backup checksum mismatch/);
  assert.equal(existsSync(target),false);
});

test('structurally valid restores with missing records cannot pass the replay gate',async t => {
  const {image,target} = await backupFixture(t,'history');
  writeFileSync(target,readFileSync(image),{flag:'wx'});
  const db = new DatabaseSync(target);
  try {
    assert.throws(() => verifyCheckpoint(db,'snapshot'),/wrong backup mode/);
    db.exec('BEGIN; DELETE FROM sources WHERE seq=20');
    assert.throws(() => verifyCheckpoint(db,'history'),/incomplete source manifest/);
    db.exec("ROLLBACK; BEGIN; DELETE FROM posted WHERE id='qa-40'");
    assert.throws(() => verifyCheckpoint(db,'history'),/journal mismatch/);
    db.exec('ROLLBACK');
    assert.equal(verifyCheckpoint(db,'history').sources().length,4);
  } finally { db.close(); }
});

for (const mode of ['snapshot','history']) {
  test(mode + ' cutover absorbs overlap, cross-boundary corrections and repeated imports', t => {
    const ledger = book(t);
    assert.equal(ledger.start(mode),true);
    assert.deepEqual(balances(ledger.lines()),balances(opening));
    assert.equal(ledger.ingest([...history,changes[0],changes[0]]),1);
    assert.throws(() => ledger.reconcile(),/incomplete source/);
    assert.equal(ledger.ingest([...changes].reverse()),2);
    const total = mode === 'snapshot' ? 392100 : 462100;
    assert.deepEqual(ledger.reconcile(),{debit:total,credit:total});
    const before = ledger.lines();
    assert.equal(ledger.start(mode),false);
    assert.throws(() => ledger.start(mode,opening.slice(1)),/cutover conflict/);
    assert.equal(ledger.ingest([...history,...changes]),0);
    assert.deepEqual(ledger.lines(),before);
    assert.throws(() => ledger.start(mode === 'snapshot' ? 'history' : 'snapshot'),/cutover conflict/);
    ledger.reconcile();
  });
}

test('unbalanced and balanced but misallocated openings fail before posting', t => {
  const ledger = book(t);
  assert.throws(() => ledger.ingest(changes),/cutover required/);
  assert.throws(() => ledger.start('snapshot',opening.slice(1)),/unbalanced/);
  assert.throws(() => ledger.start('snapshot',opening.map((line,i) =>
    i === 0 ? {...line,account:'wrong_account'} : line)),/opening mismatch/);
  assert.deepEqual(ledger.lines(),[]);
  assert.equal(ledger.start('snapshot'),true);
});

test('unknown historical rows, altered retries and duplicate identifiers cannot partially import', t => {
  const ledger = book(t);
  ledger.start('snapshot');
  assert.throws(() => ledger.ingest([fixture(25,'credit',100)]),/unknown historical/);
  assert.throws(() => ledger.ingest([fixture(30,'capture',99999)]),/changed source/);
  assert.throws(() => ledger.ingest([{seq:30,event:history[0].event}]),/identity conflict/);
  assert.throws(() => ledger.ingest([{...history[0],seq:45}]),/moved source/);
  assert.throws(() => ledger.ingest([changes[0],fixture(40,'credit',1)]),/changed source/);
  assert.throws(() => ledger.ingest([changes[0],fixture(50,'credit_reversal',1,'qa-40')]),/invalid target/);
  assert.equal(ledger.sources().length,3);
  assert.deepEqual(ledger.lines(),opening);
  assert.equal(ledger.ingest(changes),3);
  ledger.reconcile();
});

for (const mode of ['snapshot','history']) {
  for (const stop of ['source written','journal written','committed']) {
    test(mode + ' restart after ' + stop, {timeout:15000}, async t => {
      const dir = mkdtempSync(join(tmpdir(),'ts-cutover-'));
      const path = join(dir,'qa.sqlite');
      let worker;
      t.after(async () => {
        if (worker) await worker.terminate();
        unlinkSync(path);
        rmdirSync(dir);
      });
      function session(work, initialize = false) {
        const db = new DatabaseSync(path);
        try { work(book(null,db,initialize),db); }
        finally { db.close(); }
      }
      session(ledger => {
        ledger.start(mode);
        assert.equal(ledger.ingest([changes[0]]),1);
      },true);
      worker = new Worker(new URL(import.meta.url),{workerData:{path,stop}});
      assert.deepEqual(await once(worker,'message'),[stop]);
      await worker.terminate();
      const interrupted = stop !== 'committed';
      session(ledger => {
        assert.equal(ledger.start(mode),false);
        assert.equal(ledger.sources().length,interrupted ? 4 : 6);
        if (interrupted) {
          assert.deepEqual(validate(ledger.lines()),mode === 'snapshot'
            ? {debit:222100,credit:222100} : {debit:292100,credit:292100});
          assert.throws(() => ledger.reconcile(),/incomplete source/);
        }
        else ledger.reconcile();
        assert.equal(ledger.ingest([...history,...changes]),interrupted ? 2 : 0);
        ledger.reconcile();
      });
      session(ledger => {
        assert.equal(ledger.ingest(changes),0);
        const total = mode === 'snapshot' ? 392100 : 462100;
        assert.deepEqual(ledger.reconcile(),{debit:total,credit:total});
      });
    });
  }
}

test('internal gaps block reconciliation even when the last sequence is present', t => {
  const ledger = book(t);
  ledger.start('snapshot');
  ledger.ingest([changes[0],changes[2]]);
  assert.throws(() => ledger.reconcile(),/incomplete source/);
  assert.equal(ledger.ingest(changes),1);
  ledger.reconcile();
});

test('unchanged balances cannot conceal a missing source or a mislinked journal', t => {
  const db = new DatabaseSync(':memory:');
  const ledger = book(t,db);
  ledger.start('history');
  ledger.ingest(changes);
  db.exec('BEGIN; DELETE FROM sources WHERE seq=20');
  assert.deepEqual(balances(ledger.lines()),expected);
  assert.throws(() => ledger.reconcile(),/incomplete source/);
  db.exec("ROLLBACK; UPDATE posted SET id='qa-wrong' WHERE id='qa-40'");
  assert.deepEqual(balances(ledger.lines()),expected);
  assert.throws(() => ledger.reconcile(),/journal mismatch/);
});
}
