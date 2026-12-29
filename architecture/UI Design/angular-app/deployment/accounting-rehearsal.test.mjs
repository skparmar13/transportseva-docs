// Only synthetic inputs. Both sides of the delivery boundary live in disposable SQLite tables.
import { DatabaseSync } from 'node:sqlite';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { preview, validate } from './accounting-preview.mjs';

function event(kind, paise, target) {
  return {id:'qa-' + kind.replaceAll('_','-'), kind, paise, target,
    currency:'INR', scope:['capture','refund'].includes(kind) ? 'qa-token' : 'qa-statement'};
}
const events = [
  event('issue',112100), event('collection',70000), event('credit',10000),
  event('collection_reversal',70000,'qa-collection'),
  event('capture',100000), event('refund',100000,'qa-capture'),
  event('direct_receipt',1900000), event('fee_report',3000)
];
const frozen = preview(events);

function open(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=10000');
  return db;
}

function prepare(db, payload, batchId = 1) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const created = db.prepare('INSERT INTO batch VALUES (?,?) ON CONFLICT DO NOTHING').run(batchId,payload).changes;
    if (created) {
      const insert = db.prepare("INSERT INTO items VALUES (?, ?, 'ready', 0) ON CONFLICT(id) DO NOTHING");
      for (const journal of JSON.parse(payload).journals) {
        const body = JSON.stringify(journal);
        if (!insert.run(journal.id, body).changes)
          assert.equal(db.prepare('SELECT body FROM items WHERE id=?').get(journal.id).body,body,'journal conflict');
      }
    } else {
      assert.equal(db.prepare('SELECT payload FROM batch WHERE id=?').get(batchId).payload, payload, 'batch conflict');
    }
    db.exec('COMMIT');
    return created;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// The receiving simulator commits independently of the local acknowledgement.
function send(db, id, outcome = 'accepted') {
  const item = db.prepare('SELECT * FROM items WHERE id=?').get(id);
  const {target} = JSON.parse(item.body);
  if (target) assert.equal(db.prepare('SELECT state FROM items WHERE id=?').get(target).state, 'acked');
  const claim = db.prepare("UPDATE items SET state='unknown', attempts=attempts+1 WHERE id=? AND state='ready'");
  if (!claim.run(id).changes) return false;
  if (outcome === 'rejected') {
    db.prepare("UPDATE items SET state='rejected' WHERE id=?").run(id);
    return true;
  }
  if (outcome === 'before delivery') return true;
  db.prepare('INSERT INTO destination VALUES (?,?) ON CONFLICT DO NOTHING').run(id,item.body);
  if (outcome === 'pause after commit') {
    parentPort.postMessage('committed');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0);
  }
  if (outcome !== 'lost receipt') lookup(db,id);
  return true;
}

function lookup(db,id) {
  const receipt = db.prepare('SELECT body FROM destination WHERE id=?').get(id);
  if (receipt) assert.equal(receipt.body,db.prepare('SELECT body FROM items WHERE id=?').get(id).body);
  // The simulator's lookup is authoritative even for confirmed absence.
  db.prepare("UPDATE items SET state=? WHERE id=? AND state='unknown'").run(receipt ? 'acked' : 'ready',id);
}

function reconcile(db) {
  const batch = JSON.parse(frozen);
  const union = new Map();
  for (const {payload} of db.prepare('SELECT payload FROM batch').all()) {
    const manifest = JSON.parse(payload);
    assert.equal(manifest.count,manifest.journals.length);
    assert.deepEqual(validate(manifest.journals.flatMap(j => j.lines)),manifest.totals);
    for (const journal of manifest.journals) {
      if (union.has(journal.id)) assert.deepEqual(union.get(journal.id),journal);
      union.set(journal.id,journal);
    }
  }
  assert.deepEqual([...union.keys()].sort().map(id => union.get(id)),batch.journals);
  const local = db.prepare('SELECT * FROM items ORDER BY id').all();
  assert.ok(local.every(row => row.state === 'acked'), 'pending acknowledgements');
  assert.deepEqual(local.map(row => JSON.parse(row.body)),batch.journals);
  const delivered = db.prepare('SELECT * FROM destination ORDER BY id').all();
  assert.deepEqual(delivered.map(row => row.id),batch.journals.map(j => j.id));
  const journals = delivered.map(row => JSON.parse(row.body));
  const balances = {};
  for (const journal of journals) {
    validate(journal.lines);
    for (const {account,side,paise} of journal.lines)
      balances[account] = (balances[account] ?? 0) + (side === 'D' ? paise : -paise);
  }
  assert.deepEqual(balances,{fee_receivable:102100,fee_control:-102100,
    collection_clearing:0,provider_clearing:0,token_control:0},'account mismatch');
  assert.deepEqual(validate(journals.flatMap(j => j.lines)),batch.totals);
  assert.deepEqual(batch.totals,{debit:462100,credit:462100});
  assert.deepEqual(journals,batch.journals);
  assert.equal(batch.count,6);
}

if (!isMainThread) {
  const db = open(workerData);
  parentPort.on('message', action => {
    if (action.batchId) return parentPort.postMessage(prepare(db,action.payload,action.batchId));
    if (action === 'interrupt') return send(db,'qa-collection','pause after commit');
    if (action === 'prepare') return parentPort.postMessage(prepare(db,frozen));
    const claimed = send(db,'qa-issue');
    db.close();
    parentPort.postMessage(Number(claimed));
    parentPort.close();
  });
  parentPort.postMessage('ready');
} else {
  const {test} = await import('node:test');
  function setup(t) {
    const dir = mkdtempSync(join(tmpdir(),'ts-accounting-'));
    const path = join(dir,'qa.sqlite');
    let db = open(path);
    const workers = [];
    t.after(async () => {
      await Promise.all(workers.map(w => w.terminate()));
      db.close();
      unlinkSync(path);
      rmdirSync(dir);
    });
    db.exec(`
      CREATE TABLE batch(id INTEGER PRIMARY KEY, payload TEXT NOT NULL);
      CREATE TABLE items(id TEXT PRIMARY KEY, body TEXT NOT NULL, state TEXT NOT NULL, attempts INTEGER);
      CREATE TABLE destination(id TEXT PRIMARY KEY, body TEXT NOT NULL);
    `);
    return {db,path,workers,reopen() { db.close(); return db = open(path); }};
  }

  test('concurrent preparation, interrupted delivery and reconciliation', async t => {
    const fixture = setup(t);
    const {path,workers} = fixture;
    let {db} = fixture;
    for (let i=0; i<4; i++) workers.push(new Worker(new URL(import.meta.url),{workerData:path}));
    await Promise.all(workers.map(w => once(w,'message')));
    async function race(action) {
      const results = workers.map(w => once(w,'message'));
      workers.forEach(w => w.postMessage(action));
      assert.deepEqual((await Promise.all(results)).flat().sort(),[0,0,0,1]);
    }
    await race('prepare');
    assert.throws(() => prepare(db,preview(events.slice(0,2))),/batch conflict/);
    t.diagnostic('Four workers, one frozen batch. Changed replay rejected.');

    assert.throws(() => send(db,'qa-refund'));
    await race('send');
    assert.equal(db.prepare("SELECT attempts FROM items WHERE id='qa-issue'").get().attempts,1);
    send(db,'qa-credit');
    send(db,'qa-collection','lost receipt');
    send(db,'qa-capture','before delivery');
    assert.throws(() => reconcile(db),/pending/);
    db = fixture.reopen();
    assert.equal(prepare(db,frozen),0);
    assert.equal(send(db,'qa-issue'),false);
    assert.equal(send(db,'qa-collection'),false);
    for (const {id} of db.prepare("SELECT id FROM items WHERE state='unknown'").all()) lookup(db,id);
    const ready = db.prepare("SELECT id FROM items WHERE state='ready' ORDER BY id").all();
    assert.deepEqual(ready.map(row => row.id),['qa-capture','qa-collection-reversal','qa-refund']);
    for (const {id} of ready) send(db,id);
    assert.deepEqual(db.prepare('SELECT id FROM items WHERE attempts>1').all().map(row => row.id),['qa-capture']);
    reconcile(db);
    t.diagnostic('Six acknowledged. Only the missing capture retried. INR 4621 per side, INR 1021 receivable.');

    // A balanced destination can still have the wrong account.
    db.exec("UPDATE destination SET body=replace(body,'fee_receivable','wrong_account') WHERE id='qa-issue'");
    assert.throws(() => reconcile(db),/account mismatch/);
  });

  test('overlap, rejection hold, worker termination and duplicate replay', {timeout:15000}, async t => {
    const fixture = setup(t);
    const {path,workers} = fixture;
    let {db} = fixture;
    const batches = [
      {batchId:1,payload:preview(events.slice(0,4))},
      {batchId:2,payload:preview(events.slice(1,6))}
    ];
    for (const batch of batches) workers.push(new Worker(new URL(import.meta.url),{workerData:path}));
    await Promise.all(workers.map(w => once(w,'message')));
    const results = workers.map(w => once(w,'message'));
    workers.forEach((w,i) => w.postMessage(batches[i]));
    assert.deepEqual(await Promise.all(results),[[1],[1]]);
    assert.equal(db.prepare('SELECT count(*) n FROM items').get().n,6);
    const conflict = preview([{...events[0],id:'qa-a-new'}, {...events[2],paise:1}]);
    assert.throws(() => prepare(db,conflict,3),/journal conflict/);
    assert.equal(db.prepare('SELECT count(*) n FROM batch').get().n,2);
    assert.equal(db.prepare('SELECT count(*) n FROM items').get().n,6);

    send(db,'qa-issue');
    send(db,'qa-credit','rejected');
    send(db,'qa-capture');
    send(db,'qa-refund');
    const committed = once(workers[0],'message');
    workers[0].postMessage('interrupt');
    assert.deepEqual(await committed,['committed']);
    await Promise.all(workers.map(w => w.terminate()));
    db = fixture.reopen();
    assert.equal(db.prepare("SELECT state FROM items WHERE id='qa-collection'").get().state,'unknown');
    assert.throws(() => send(db,'qa-collection-reversal'));
    lookup(db,'qa-collection');
    send(db,'qa-collection-reversal');
    lookup(db,'qa-credit');
    assert.equal(send(db,'qa-credit'),false);
    assert.throws(() => reconcile(db),/pending/);

    // Simulate review after the destination resolves a configuration rejection.
    assert.equal(db.prepare("UPDATE items SET state='ready' WHERE id='qa-credit' AND state='rejected'").run().changes,1);
    assert.ok(send(db,'qa-credit'));
    for (const {batchId,payload} of batches) {
      assert.equal(prepare(db,payload,batchId),0);
      for (const {id} of JSON.parse(payload).journals) assert.equal(send(db,id),false);
    }
    assert.deepEqual(db.prepare('SELECT id FROM items WHERE attempts>1').all().map(r => r.id),['qa-credit']);
    assert.equal(db.prepare('SELECT sum(attempts) n FROM items').get().n,7);
    reconcile(db);
    t.diagnostic('Nine batch references, six unique journals, one reviewed retry and zero duplicate deliveries.');
  });
}
