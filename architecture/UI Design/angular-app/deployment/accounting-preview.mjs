// Synthetic architecture examples only. No persistence, application adapter or network.
const rules = new Map([
  ['issue', ['fee_receivable', 'fee_control']],
  ['collection', ['collection_clearing', 'fee_receivable']],
  ['credit', ['fee_control', 'fee_receivable']],
  ['capture', ['provider_clearing', 'token_control']],
  ['refund', ['token_control', 'provider_clearing']]
]);
const targets = new Map([
  ['collection_reversal', 'collection'], ['credit_reversal', 'credit'], ['refund', 'capture']
]);
const evidence = new Set(['direct_receipt', 'fee_report', 'token_decision', 'mock_token']);

export function validate(lines) {
  let debit = 0, credit = 0;
  for (const {side, paise} of lines) {
    if (!Number.isSafeInteger(paise) || paise <= 0) throw Error('invalid amount');
    if (side === 'D') debit += paise;
    else if (side === 'C') credit += paise;
    else throw Error('invalid side');
  }
  if (!debit || debit !== credit || !Number.isSafeInteger(debit)) throw Error('unbalanced or unsafe');
  return {debit, credit};
}

export function preview(events) {
  const seen = new Map(), entries = new Map(), reversed = new Set();
  for (const {id, kind, scope, currency, paise, target = null} of events) {
    if (![id, scope].every(x => typeof x === 'string' && /^qa-[a-z0-9-]+$/.test(x))
        || currency !== 'INR' || !Number.isSafeInteger(paise) || paise <= 0)
      throw Error('invalid fixture');
    if (!rules.has(kind) && !targets.has(kind) && !evidence.has(kind)) throw Error('unmapped');
    if (targets.has(kind) ? typeof target !== 'string' : target !== null) throw Error('invalid target');
    const payload = JSON.stringify([kind, scope, currency, paise, target]);
    if (seen.has(id)) {
      if (seen.get(id) !== payload) throw Error('conflicting retry');
      continue;
    }
    seen.set(id, payload);
    if (evidence.has(kind)) continue;
    let lines;
    if (targets.has(kind)) {
      const original = entries.get(target);
      if (!original || original.kind !== targets.get(kind) || original.scope !== scope ||
          original.paise !== paise || reversed.has(target)) throw Error('invalid target');
      reversed.add(target);
      if (kind !== 'refund') lines = original.lines.map(({account, side}) =>
        ({account, side: side === 'D' ? 'C' : 'D', paise}));
    }
    lines ??= rules.get(kind).map((account, i) => ({account, side: i ? 'C' : 'D', paise}));
    validate(lines);
    entries.set(id, {id, kind, scope, target, paise, lines});
  }
  const journals = [...entries.keys()].sort().map(id => entries.get(id));
  const totals = journals.length ? validate(journals.flatMap(j => j.lines)) : {debit: 0, credit: 0};
  return JSON.stringify({version: 1, entity: 'qa-only', currency: 'INR', count: journals.length, totals, journals});
}
