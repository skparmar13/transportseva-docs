import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { isMainThread, Worker, workerData, parentPort } from 'node:worker_threads';
import { once } from 'node:events';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { periodBook } from './accounting-period-fixture.mjs';

// Proposed QA calendar only. Accept canonical UTC milliseconds, never host-local dates.
function calendar(utc, zone = 'Asia/Kolkata') {
  const instant = new Date(utc);
  if (!Number.isFinite(+instant) || instant.toISOString() !== utc) throw Error('invalid UTC timestamp');
  const parts = new Intl.DateTimeFormat('en-GB',{
    timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(instant);
  const {year,month,day} = Object.fromEntries(parts.map(p => [p.type,p.value]));
  return {date:[year,month,day].join('-'), fiscalStart:Number(year) - Number(Number(month)<4)};
}

const close = ['closer','close',{month:'2026-03'}];
const before = '2026-03-31T18:29:59.999Z';
const after = '2026-03-31T18:30:00.000Z';
function post(utc,id) {
  const {date} = calendar(utc);
  return ['maker','post',{effective:date,posting:date,
    event:{id,kind:'issue',scope:'qa-owner',currency:'INR',paise:112100}}];
}

if (!isMainThread) {
  const {path,action,gate} = workerData;
  const db = new DatabaseSync(path);
  try {
    periodBook(db,false).run(...action,() => {
      parentPort.postMessage('locked');
      assert.notEqual(Atomics.wait(gate,0,0,10000),'timed-out');
    });
  } finally { db.close(); }
} else {
  const {test} = await import('node:test');
  test('entity midnight, month-end and April year boundary are independent of host timezone', () => {
    for (const [utc,date,fiscalStart] of [
      ['2026-03-15T18:29:59.999Z','2026-03-15',2025],
      ['2026-03-15T18:30:00.000Z','2026-03-16',2025],
      ['2026-11-30T18:29:59.999Z','2026-11-30',2026],
      ['2026-11-30T18:30:00.000Z','2026-12-01',2026],
      [before,'2026-03-31',2025], [after,'2026-04-01',2026],
      ['2026-12-31T18:30:00.000Z','2027-01-01',2026]
    ]) assert.deepEqual(calendar(utc),{date,fiscalStart});
    assert.deepEqual(calendar(after,'UTC'),{date:'2026-03-31',fiscalStart:2025});
    for (const bad of ['2026-03-31T18:30:00.000','2026-02-30T18:30:00.000Z'])
      assert.throws(() => calendar(bad),/invalid UTC/);
    assert.throws(() => calendar(after,'Invalid/Zone'),RangeError);
  });

  for (const closingFirst of [true,false]) {
    test(closingFirst ? 'close wins and March posting is denied' : 'posting wins and enters March exactly once', async t => {
      const dir = mkdtempSync(join(tmpdir(),'ts-period-'));
      const path = join(dir,'race.sqlite');
      const db = new DatabaseSync(path,{timeout:0});
      const book = periodBook(db);
      const march = post(before,'qa-march');
      const [action,contender] = closingFirst ? [close,march] : [march,close];
      const gate = new Int32Array(new SharedArrayBuffer(4));
      const worker = new Worker(new URL(import.meta.url),{workerData:{path,action,gate}});
      t.after(async () => {
        await worker.terminate();
        db.close();
        unlinkSync(path);
        rmdirSync(dir);
      });
      const exited = once(worker,'exit');
      assert.deepEqual(await once(worker,'message'),['locked']);
      try {
        // Prove actual contention before releasing the first transaction.
        assert.throws(() => book.run(...contender),{errcode:5}); // SQLITE_BUSY
        assert.equal(book.history().length,0);
      } finally {
        Atomics.store(gate,0,1);
        Atomics.notify(gate,0);
      }
      assert.deepEqual(await exited,[0]);
      if (closingFirst) assert.throws(() => book.run(...contender),/closed period/);
      else book.run(...contender);
      assert.deepEqual(book.history().map(r => [r.action,r.outcome]),closingFirst
        ? [['close','accepted'],['post','closed period']]
        : [['post','accepted'],['close','accepted']]);
      assert.throws(() => book.run(...march),/closed period/);
      book.run(...post(after,'qa-april'));
      assert.deepEqual(book.entries().map(r => r.posting),closingFirst
        ? ['2026-04-01'] : ['2026-03-31','2026-04-01']);
    });
  }
}
