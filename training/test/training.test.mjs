import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import {
  advance, begin, catalog, check, decimal, entry, finish, fresh, fromExercise, nextIndex,
  position, prescription, previous, readNumbers, replaceItem, target, total, work,
} from '../src/training/model.js';
import {
  equipmentName, exerciseName, groupName, groups, instructionsFor, library, region,
} from '../src/training/movements.js';

const start = 1_700_000_000_000;
const bench = library.find(e => e.id === 42);
const pushUp = library.find(e => e.id === 77);
const plank = library.find(e => e.id === 113);
const exercise = fromExercise(bench);

function example(items = [exercise], dayCounts = [2]) {
  return {
    key: 'example', name: 'Example',
    phases: dayCounts.map((count, phase) => ({
      name: `Week ${phase + 1}`,
      days: Array.from({ length: count }, (_, day) => ({ name: `Day ${day + 1}`, items })),
    })),
  };
}

test('supersets loop through remaining partners before advancing to a different exercise', () => {
  for (const tags of [['A1', 'A2', 'B1'], ['4A · Supersarja', '4B · Supersarja', '5A']]) {
    const plan = example(tags.map(tag => ({ ...exercise, tag })));
    const a = begin(plan, position(plan), []);
    assert.equal(nextIndex(a), 1);
    a.focus = 1;
    assert.equal(nextIndex(a), 0);
    a.items[0].sets.forEach(s => { s.done = true; });
    assert.equal(nextIndex(a), 2);
    a.items[2].sets.forEach(s => { s.done = true; });
    assert.equal(nextIndex(a), -1);
  }
});

function logSet(session, index, values, now = start) {
  const item = session.items[session.focus];
  const sets = item.sets.map((set, i) => i === index ? { ...set, ...values } : set);
  const checked = check(replaceItem(session, session.focus, { ...item, sets }), index, now);
  assert.ok(checked, `Could not record set ${index + 1}`);
  return checked;
}

test('movement library has stable identities, translated instructions and valid muscle regions', () => {
  assert.equal(new Set(library.map(e => e.id)).size, library.length);
  for (const group of Object.values(region)) assert.ok(groups[group]);
  for (const e of library) {
    assert.ok(groups[e.g]);
    assert.ok(['kg', 'time', 'bw'].includes(e.type));
    assert.equal(exerciseName(e, 'fi'), e.name);
    for (const language of ['fi', 'en']) {
      assert.ok(equipmentName(e.eq, language));
      assert.ok(groupName(e.g, language));
      const steps = instructionsFor(e, language);
      assert.equal(steps.length, 2);
      assert.ok(steps.every(s => s?.trim()));
    }
  }
  const variant = { id: 'my-press', name: 'Oma punnerrus', art: bench.id };
  assert.equal(exerciseName(variant, 'en'), variant.name);
  assert.deepEqual(instructionsFor(variant, 'en'), instructionsFor(bench, 'en'));
  assert.notDeepEqual(instructionsFor(bench, 'en'), instructionsFor(bench, 'fi'));
});

test('catalog resolves synonyms but separates tracking types and muscle groups', () => {
  const row = { ...exercise, name: '  Penkkipunnerrus   tangolla ' };
  const variant = { ...row, name: 'My-own movement' };
  const raw = example([row, { ...row, type: 'bw' }, { ...row, g: 'tr' },
    variant, { ...variant, name: 'MY OWN movement' }], [1]);
  const { plans, exercises } = catalog([raw], library);
  const [linked, bodyweight, otherGroup, custom, repeated] = plans[0].phases[0].days[0].items;
  assert.equal(linked.id, bench.id);
  assert.notEqual(bodyweight.id, linked.id);
  assert.notEqual(otherGroup.id, linked.id);
  assert.equal(custom.id, repeated.id);
  assert.equal(exercises.filter(e => e.id === custom.id).length, 1);
  assert.equal(raw.phases[0].days[0].items[1].id, bench.id);
});

test('per-set goals supply editable lower limits, leaving max reps blank', () => {
  const item = { ...exercise, n: 5, lo: 12, hi: 12, targets: ['12', '8–10', '6-8', 'MAX', 'AMRAP'] };
  const session = entry(item, {}, []);
  assert.equal(target(item, 1), '8–10');
  assert.equal(prescription(item), '12 / 8–10 / 6-8 / MAX / AMRAP');
  assert.deepEqual(session.sets.map(s => s.r), ['12', '8', '6', '', '']);
  assert.ok(session.sets.every(s => s.w === '' && !s.done));
  assert.equal(prescription(exercise), '3 × 8–12');
  assert.equal(target({ lo: 0, hi: 0 }), 'MAX');
});

test('timed sessions prefill seconds for each set, including ranges and open-ended holds', () => {
  const timed = { ...fromExercise(plank), lo: 300, hi: 600, n: 1 };
  assert.equal(prescription(timed), '1 × 5–10 min');
  assert.equal(entry(timed, {}, []).sets[0].r, '300');
  const intervals = { ...fromExercise(plank), n: 4, targets: ['30', '40–60 s', '75 s', 'MAX s'] };
  const plan = example([intervals]);
  const session = begin(plan, position(plan), [], start);
  assert.deepEqual(session.items[0].sets.map(s => s.r), ['30', '40', '75', '']);
  const active = logSet(session, 0, { r: '34' });
  const saved = finish({ ...fresh(), active }, [plan], start + 34_000);
  assert.equal(saved.history[0].items[0].sets[0].r, 34);
  const again = begin(plan, position(plan), saved.history);
  assert.deepEqual(again.items[0].sets.map(s => s.r), ['34', '40', '75', '']);
});

test('zero kilograms is a valid logged load, unlike empty input or invalid repetitions', () => {
  for (const w of ['', ' ', '-1', '2,5.1', 'NaN', '2e3', null, undefined]) {
    assert.equal(readNumbers({ w, r: '10' }, 'kg'), null);
  }
  for (const r of ['', ' ', 0, -2, '2.5', '7,5', '1e2', null, undefined]) {
    for (const type of ['kg', 'bw', 'time']) assert.equal(readNumbers({ w: 0, r }, type), null);
  }
  assert.deepEqual(readNumbers({ w: '0', r: '8' }, 'kg'), { w: 0, r: 8 });
  assert.equal(decimal(12.125), '12,125');
  for (const w of ['12.125', ' 12,125 ']) {
    assert.deepEqual(readNumbers({ w, r: '10' }, 'kg'), { w: 12.125, r: 10 });
  }
  for (const type of ['bw', 'time']) {
    assert.deepEqual(readNumbers({ w: '', r: '15' }, type), { w: 0, r: 15 });
  }
});

test('checking a set fills only blank work loads and undo cancels the corresponding rest timer', () => {
  const plan = example([{ ...exercise, n: 4 }]);
  const active = begin(plan, position(plan), [], start);
  assert.equal(check(active, 0), null);
  active.items[0].sets[2].w = '15';
  active.items[0].sets[3].warm = true;
  const next = logSet(active, 0, { w: '12,5' });
  assert.equal(next.end, start + exercise.rest * 1000);
  assert.deepEqual(next.items[0].sets.map(s => s.w), ['12,5', '12,5', '15', '']);
  assert.equal(total(active), 0);
  const second = check(next, 1, start + 5000);
  const undoFirst = check(second, 0);
  assert.equal(undoFirst.end, second.end);
  assert.equal(check(undoFirst, 1).end, 0);
});

test('unfinished sessions survive serialization, only completed work advances the plan', () => {
  const plan = example([exercise, fromExercise(pushUp)]);
  const db = fresh();
  assert.equal(finish(db, [plan]), db);
  db.active = begin(plan, position(plan), db.history, start);
  assert.equal(finish(db, [plan]), db);
  db.active = logSet(db.active, 0, { w: '0', r: '15', warm: true });
  assert.equal(total(db.active), 0);
  assert.equal(finish(db, [plan]), db);
  assert.equal(db.active.items[0].sets[1].w, '');
  db.active = logSet(db.active, 1, { w: '0', r: '9' });
  db.active.items[0].note = 'Test note';
  const resumed = JSON.parse(JSON.stringify(db));
  assert.deepEqual(resumed, db);
  assert.equal(total(resumed.active), 1);
  assert.equal(resumed.history.length, 0);
  assert.deepEqual(resumed.next, {});
  const saved = finish(resumed, [plan], start + 95_000);
  assert.equal(saved.active, null);
  assert.equal(saved.history.length, 1);
  const [session] = saved.history;
  assert.equal(session.duration, 95);
  assert.equal(session.items.length, 1);
  assert.equal(session.items[0].sets.length, 2);
  assert.equal(session.items[0].sets[0].warm, true);
  assert.deepEqual(work(session.items[0]).map(s => [s.w, s.r]), [[0, 9]]);
  assert.equal(previous(saved.history, bench.id, plan.key, 0).note, 'Test note');
  assert.deepEqual(saved.next[plan.key], { key: plan.key, phase: 0, day: 1 });
  assert.equal(finish(saved, [plan]), saved);
  const restart = begin(plan, position(plan), saved.history);
  assert.deepEqual(restart.items[0].sets.map(s => [s.w, s.r]), [['0', '9'], ['0', '8'], ['0', '8']]);
  assert.ok(restart.items[0].sets.every(s => !s.done && !s.warm));
});

test('prefill prefers the same program and day, with distinct fallback and all-history scopes', () => {
  const plan = example();
  const pos = position(plan);
  const record = (key, day, w) => ({
    key, day, items: [{ id: bench.id, sets: [{ done: true, w, r: 7 }, { done: true, w: w + 1, r: 6 }] }],
  });
  const history = [record(plan.key, 0, 20), record(plan.key, 0, 22.5), record(plan.key, 1, 25), record('other', 0, 30)];
  const rows = entry(exercise, pos, history).sets;
  assert.deepEqual(rows.map(s => [s.w, s.r]), [['22,5', '7'], ['23,5', '6'], ['23,5', '8']]);
  assert.equal(previous(history, bench.id, plan.key, 0, 'all').rows[0].w, 30);
  assert.equal(previous(history, bench.id, 'new', 0, 'same'), undefined);
  assert.equal(previous(history, bench.id, 'new', 0).same, false);
  assert.equal(entry(exercise, { ...pos, key: 'new' }, history).sets[0].w, '30');
});

test('substituting an exercise keeps the template and both histories independent', () => {
  const plan = example();
  const pos = position(plan);
  const original = logSet(begin(plan, pos, [], start), 0, { w: '35,5', r: '7' });
  const db = finish({ ...fresh(), active: original }, [plan], start + 1000);
  const active = begin(plan, pos, db.history);
  const alternative = entry(fromExercise(pushUp), active, db.history);
  const swapped = replaceItem(active, 0, alternative);
  assert.equal(active.items[0].id, bench.id);
  assert.equal(swapped.items[0].sets[0].w, '0');
  const done = logSet(swapped, 0, { r: '16' });
  const saved = finish({ ...db, active: done }, [plan]);
  assert.equal(plan.phases[0].days[0].items[0].id, bench.id);
  assert.equal(saved.history[1].items[0].id, pushUp.id);
  assert.equal(entry(alternative, pos, saved.history).sets[0].r, '16');
  const again = begin(plan, pos, saved.history);
  assert.equal(again.items[0].sets[0].w, '35,5');
  assert.equal(again.items[0].sets[0].r, '7');
});

test('single-phase plans loop, multi-week plans stop after the final day', () => {
  const repeated = example();
  assert.deepEqual(advance(repeated, { phase: 0, day: 1 }), position(repeated));
  const program = example([exercise], [2, 1, 3]);
  let pos = position(program, { phase: 10, day: 99 });
  for (const [phase, day] of [[0, 0], [0, 1], [1, 0], [2, 0], [2, 1], [2, 2]]) {
    assert.deepEqual(pos, { key: program.key, phase, day });
    pos = advance(program, pos);
  }
  assert.equal(pos, null);
});

// Only personal builds have this untracked module. Never copy a program into a test fixture.
const localPlans = new URL('../src/training/privatePlans.native.js', import.meta.url);
test('all local program days support a full session and advance in order', {
  skip: !existsSync(localPlans) && 'No local program data',
}, async t => {
  const { default: raw } = await import(localPlans.href);
  const { plans, exercises } = catalog(raw, library);
  const ids = new Set(exercises.map(e => e.id));
  assert.ok(plans.length);
  assert.equal(plans.length, raw.length);
  assert.equal(new Set(plans.map(p => p.key)).size, plans.length);
  assert.equal(ids.size, exercises.length);
  let days = 0, movements = 0, sets = 0;
  for (const plan of plans) {
    assert.ok(plan.name.trim() && plan.key && plan.phases.length);
    let db = fresh();
    let pos = position(plan);
    for (const [phase, week] of plan.phases.entries()) {
      assert.ok(week.name.trim() && week.days.length);
      for (const [day, template] of week.days.entries()) {
        assert.ok(template.name.trim() && template.items.length);
        assert.deepEqual(pos, { key: plan.key, phase, day });
        const now = start + days++ * 86400_000;
        let session = begin(plan, pos, db.history, now);
        assert.equal(session.items.length, template.items.length);
        assert.equal(total(session), 0);
        let count = 0;
        for (const [index, item] of template.items.entries()) {
          movements++;
          assert.ok(item.name.trim() && ids.has(item.id));
          assert.ok(groups[item.g]);
          assert.ok(['kg', 'bw', 'time'].includes(item.type));
          assert.ok(Number.isInteger(item.n) && item.n > 0);
          assert.ok(Number.isInteger(item.lo) && item.lo >= 0);
          assert.ok(Number.isInteger(item.hi) && item.hi >= item.lo);
          assert.ok(Number.isInteger(item.rest) && item.rest >= 0);
          if (item.targets) assert.equal(item.targets.length, item.n);
          assert.ok(prescription(item).trim());
          assert.equal(session.items[index].sets.length, item.n);
          session = { ...session, focus: index };
          for (let i = 0; i < item.n; i++) {
            if (item.targets) assert.ok(String(item.targets[i] ?? '').trim());
            assert.ok(target(item, i).trim());
            const row = session.items[index].sets[i];
            assert.equal(row.done, false);
            session = logSet(session, i, { w: row.w || '10,5', r: row.r || '5' }, now);
            count++;
          }
        }
        assert.equal(total(session), count);
        sets += count;
        db = finish({ ...db, active: session }, plans, now + 3600_000);
        assert.equal(db.active, null);
        const saved = db.history.at(-1);
        assert.equal(saved.key, plan.key);
        assert.equal(saved.phase, phase);
        assert.equal(saved.day, day);
        assert.equal(total(saved), count);
        assert.equal(saved.items.length, template.items.length);
        for (const [i, savedItem] of saved.items.entries()) {
          assert.equal(savedItem.id, template.items[i].id);
          assert.equal(savedItem.sets.length, template.items[i].n);
          for (const set of savedItem.sets) {
            assert.ok(set.done && Number.isInteger(set.r) && set.r > 0);
            assert.equal(set.w, savedItem.type === 'kg' ? 10.5 : 0);
          }
        }
        pos = db.next[plan.key];
      }
    }
    assert.deepEqual(pos, plan.phases.length === 1 ? position(plan) : null);
  }
  t.diagnostic(`${plans.length} plans, ${days} days, ${movements} movements, ${sets} sets`);
});
