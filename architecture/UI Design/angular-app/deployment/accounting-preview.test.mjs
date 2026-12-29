import test from 'node:test';
import assert from 'node:assert/strict';
import {preview, validate} from './accounting-preview.mjs';

const fixture = (kind, target) => ({kind, id: 'qa-' + kind.replaceAll('_', '-'), scope: 'qa-owner',
  currency: 'INR', paise: 112100, target});
const issue = fixture('issue'), payment = fixture('collection');
const read = events => JSON.parse(preview(events));

test('separate owner and provider statements, stable bytes and no private fields', () => {
  const other = {...issue, id: 'qa-second', scope: 'qa-provider'};
  const result = preview([issue, other]);
  assert.equal(result, preview([other, {...issue, note: 'private', delivery: 2}, issue]));
  assert.deepEqual(JSON.parse(result).totals, {debit: 224200, credit: 224200});
  assert.ok(!result.includes('private'));
});
test('changed facts under the same key stop the batch', () => {
  for (const change of [{paise: 1}, {scope: 'qa-provider'}, {kind: 'credit'}])
    assert.throws(() => preview([issue, {...issue, ...change}]), /conflicting/);
});
test('evidence alone generates no entries', () => {
  assert.equal(read(['direct_receipt','fee_report','token_decision','mock_token']
    .map(kind => fixture(kind))).count, 0);
});
test('invalid money, unsupported events and unequal entries fail closed', () => {
  for (const paise of [0, -1, 1.2, 2 ** 53, '1']) assert.throws(() => preview([{...issue, paise}]));
  assert.throws(() => preview([{...issue, currency: 'USD'}]));
  assert.throws(() => preview([fixture('payout')]));
  assert.throws(() => validate([{side:'D', paise:2}, {side:'C', paise:1}]));
  assert.throws(() => preview([issue, {...payment, paise:Number.MAX_SAFE_INTEGER}]));
});
for (const kind of ['credit', 'collection']) {
  test(kind + ' reversal mirrors once and remains linked', () => {
    const source = fixture(kind), undo = fixture(kind + '_reversal', source.id);
    const {journals} = read([issue, source, undo, undo]);
    const original = journals.find(j => j.id === source.id);
    assert.equal(journals.length, 3);
    assert.deepEqual(journals.find(j => j.target === source.id).lines,
      original.lines.map(line => ({...line, side:line.side === 'D' ? 'C' : 'D'})));
    assert.throws(() => preview([source, undo, {...undo, id:'qa-again'}]));
    assert.throws(() => preview([source, undo, {...undo, id:'qa-next', target:undo.id}]));
    for (const change of [{scope:'qa-other'}, {paise:1}, {target:issue.id}, {target:'qa-missing'}])
      assert.throws(() => preview([issue, source, {...undo, ...change}]), /target/);
  });
}
test('refund requires a distinct linked capture and movement', () => {
  const capture = fixture('capture'), refund = fixture('refund', capture.id);
  assert.throws(() => preview([refund]));
  assert.equal(read([capture, refund, refund]).count, 2);
  assert.throws(() => preview([capture, refund, {...refund, id:'qa-another'}]));
});
