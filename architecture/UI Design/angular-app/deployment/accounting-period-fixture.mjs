// Shared synthetic QA fixture. No application database connection.
import { preview } from './accounting-preview.mjs';

const roles = {maker:['post','request'], checker:['approve','reject'], closer:['close'],
  dual:['request','approve']};

function period(date) {
  if (typeof date !== 'string' || !/^2026-(03|04|11|12)-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date+'T00:00:00Z').toISOString().slice(0,10) !== date) throw Error('invalid date');
  return date.slice(0,7);
}

export function periodBook(db, initialize = true) {
  if (initialize) db.exec(`
    CREATE TABLE history(seq INTEGER PRIMARY KEY, recorded TEXT DEFAULT CURRENT_TIMESTAMP,
      actor TEXT, action TEXT, facts TEXT, outcome TEXT);
    CREATE TRIGGER no_update BEFORE UPDATE ON history BEGIN SELECT RAISE(ABORT,'immutable'); END;
    CREATE TRIGGER no_delete BEFORE DELETE ON history BEGIN SELECT RAISE(ABORT,'immutable'); END;
  `);
  const history = () => db.prepare('SELECT * FROM history ORDER BY seq').all()
    .map(row => ({...row, facts:JSON.parse(row.facts)}));
  const accepted = () => history().filter(r => r.outcome === 'accepted');
  const entries = () => accepted().filter(r => r.facts.journal).map(r => r.facts);

  function decide(actor, action, input) {
    if (!Object.hasOwn(roles,actor) || !roles[actor].includes(action)) throw Error('forbidden');
    const rows = accepted();
    const closed = p => rows.some(r => r.action === 'close' && r.facts.month === p);
    if (action === 'close') {
      if (!['2026-03','2026-04','2026-11','2026-12'].includes(input.month) || closed(input.month)) throw Error('invalid close');
      return {month:input.month};
    }
    let facts = input;
    if (action === 'approve' || action === 'reject') {
      const request = rows.find(r => r.seq === input.ref && r.action === 'request');
      if (!request || rows.some(r => r.facts.ref === input.ref)) throw Error('not pending');
      if (request.actor === actor) throw Error('self approval');
      if (Object.keys(input).some(k => k !== 'ref')) throw Error('changed request');
      if (action === 'reject') return {ref:input.ref};
      facts = {...request.facts, ref:input.ref};
    }
    const {effective,posting,event,reason} = facts;
    const source = period(effective), destination = period(posting);
    if (closed(destination)) throw Error('closed period');
    if (action === 'post') {
      if (effective !== posting || event.target) throw Error('review required');
    } else {
      if (!closed(source) || effective >= posting || !reason?.trim()) throw Error('invalid adjustment');
    }
    const prior = entries();
    if (prior.some(r => r.event.id === event.id)) throw Error('already posted');
    const result = JSON.parse(preview([...prior.map(r => r.event),event]));
    const journal = result.journals.find(j => j.id === event.id);
    if (!journal) throw Error('no journal');
    const record = {effective,posting,event,reason};
    if (action === 'request') return record;
    return action === 'approve' ? {...record,ref:facts.ref,journal} : {...record,journal};
  }

  function run(actor,action,input,onLocked) {
    db.exec('BEGIN IMMEDIATE');
    try {
      onLocked?.();
      let facts, failure;
      try { facts = decide(actor,action,input); }
      catch (error) { failure = error; }
      const {lastInsertRowid} = db.prepare(
        'INSERT INTO history(actor,action,facts,outcome) VALUES (?,?,?,?)'
      ).run(actor,action,JSON.stringify(facts ?? input),failure?.message ?? 'accepted');
      db.exec('COMMIT');
      if (failure) throw failure;
      return lastInsertRowid;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }
  return {db,run,entries,history};
}
