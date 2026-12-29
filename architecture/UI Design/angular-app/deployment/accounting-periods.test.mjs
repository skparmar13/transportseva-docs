// Synthetic policy only. Dates represent entity-local calendar dates after timezone conversion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { periodBook } from './accounting-period-fixture.mjs';
import { validate } from './accounting-preview.mjs';

const first = '2026-11', next = '2026-12';
const issue = {id:'qa-issue', kind:'issue', scope:'qa-owner', paise:112100, currency:'INR'};
const credit = {...issue, id:'qa-credit', kind:'credit', paise:10000};
const reversal = {...credit, id:'qa-undo', kind:'credit_reversal', target:credit.id};
const original = {event:credit, effective:'2026-11-30', posting:'2026-11-30'};
const late = {event:reversal, effective:'2026-11-30', posting:'2026-12-01',
  reason:'qa-credit-error'};

function setup(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const {run,entries,history} = periodBook(db);
  run('maker','post',{event:issue,effective:'2026-11-01',posting:'2026-11-01'});
  run('maker','post',original);
  return {db,run,entries,history};
}

test('close blocks backdating, date shifting and unauthorized period changes', t => {
  const {run,entries} = setup(t);
  assert.throws(() => run('maker','close',{month:first}),/forbidden/);
  run('closer','close',{month:first});
  assert.throws(() => run('closer','reopen',{month:first}),/forbidden/);
  const arrival = {...original,event:{...issue,id:'qa-arrival'}};
  assert.throws(() => run('maker','post',arrival),/closed period/);
  assert.throws(() => run('maker','post',{...arrival,posting:late.posting}),/review required/);
  assert.throws(() => run('maker','request',{...late,effective:'2026-11-31'}),/invalid date/);
  assert.throws(() => run('maker','request',{...late,reason:' '}),/invalid adjustment/);
  const ref = run('maker','request',{...arrival,posting:late.posting,reason:'qa-delayed'});
  run('checker','approve',{ref});
  assert.equal(entries().at(-1).effective,arrival.effective);
  assert.equal(entries().at(-1).posting,late.posting);
});

test('independent approval posts one linked correction and preserves closed period history', t => {
  const {run,entries,history,db} = setup(t);
  run('closer','close',{month:first});
  const before = entries();
  const ref = run('dual','request',late);
  assert.throws(() => run('dual','approve',{ref}),/self approval/);
  assert.throws(() => run('viewer','approve',{ref}),/forbidden/);
  assert.throws(() => run('checker','approve',{ref,posting:'2026-12-02'}),/changed request/);
  assert.deepEqual(entries(),before);
  run('checker','approve',{ref});
  assert.throws(() => run('checker','approve',{ref}),/not pending/);
  assert.throws(() => run('maker','request',{...late,event:{...reversal,id:'qa-again'}}),/invalid target/);
  const all = entries();
  assert.deepEqual(all.slice(0,2),before);
  assert.equal(all.length,3);
  assert.equal(all[2].journal.target,credit.id);
  assert.equal(all[2].posting,late.posting);
  assert.deepEqual(validate(all[2].journal.lines),{debit:10000,credit:10000});
  const receivable = rows => rows.flatMap(r => r.journal.lines)
    .filter(l => l.account === 'fee_receivable')
    .reduce((sum,l) => sum + (l.side === 'D' ? l.paise : -l.paise),0);
  assert.equal(receivable(before),102100);
  assert.equal(receivable(all),112100);
  const log = history();
  assert.ok(log.every(r => r.recorded));
  assert.equal(log.find(r => r.seq === ref).actor,'dual');
  assert.ok(log.some(r => r.actor === 'viewer' && r.outcome === 'forbidden'));
  assert.ok(log.some(r => r.actor === 'checker' && r.facts.ref === ref &&
    r.facts.reason === late.reason && r.outcome === 'accepted'));
  assert.throws(() => db.exec("UPDATE history SET actor='viewer'"),/immutable/);
  assert.throws(() => db.exec('DELETE FROM history'),/immutable/);
  assert.deepEqual(history(),log);
});

test('two pending requests cannot post the same late event twice', t => {
  const {run,entries} = setup(t);
  run('closer','close',{month:first});
  const a = run('maker','request',late);
  const b = run('maker','request',late);
  run('checker','approve',{ref:a});
  assert.throws(() => run('checker','approve',{ref:b}),/already posted/);
  assert.equal(entries().length,3);
});

test('rejection is final and approval rechecks the destination period lock', t => {
  const {run,entries} = setup(t);
  run('closer','close',{month:first});
  const ref = run('maker','request',late);
  run('checker','reject',{ref});
  assert.throws(() => run('checker','approve',{ref}),/not pending/);
  const retry = run('maker','request',late);
  run('closer','close',{month:next});
  assert.throws(() => run('checker','approve',{ref:retry}),/closed period/);
  assert.equal(entries().length,2);
});
