// Workout sheets use both A1/A2 and 4A/4B. Only adjacent, consecutive
// labels form a group. A repeated label or a later reuse starts a new block.
function code(tag) {
  const raw = String(tag ?? '').trim().toUpperCase();
  const match = raw.match(/^(?:([A-Z])\s*(\d+)|(\d+)\s*([A-Z]))(?=$|[\s·:.)-])/);
  if (!match) return null;
  return {
    prefix: match[1] || match[3],
    order: match[1] ? Number(match[2]) : match[4].charCodeAt(0) - 64,
    label: match[0].replace(/\s/g, ''),
  };
}

export function supersetLabel(item) {
  return code(item.tag)?.label ?? '';
}

export function supersetAt(items, index) {
  const anchor = code(items[index]?.tag);
  if (!anchor) return [];
  function belongs(i) {
    const other = code(items[i]?.tag);
    return other?.prefix === anchor.prefix && other.order === anchor.order + i - index;
  }
  let start = index, end = index;
  while (start > 0 && belongs(start - 1)) start--;
  while (end + 1 < items.length && belongs(end + 1)) end++;
  return end === start ? [] : Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

export function supersetCount(items) {
  let count = 0;
  for (let i = 0; i < items.length;) {
    const size = supersetAt(items, i).length;
    if (size) count++;
    i += size || 1;
  }
  return count;
}

export function canPair(items, i) {
  return !!items[i] && !!items[i + 1] &&
    !supersetAt(items, i).length && !supersetAt(items, i + 1).length;
}

// Keep standalone labels and rest settings when a custom pair is later split.
export function pairNext(items, index) {
  if (!canPair(items, index)) return items;
  const used = new Set(items.map(item => code(item.tag)?.prefix));
  const letter = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find(value => !used.has(value));
  let number = 1;
  while (used.has(String(number))) number++;
  return items.map((item, i) => {
    if (i !== index && i !== index + 1) return item;
    const tag = letter ? letter + (i - index + 1) : number + (i === index ? 'A' : 'B');
    return {
      ...item, tag, single: { tag: item.tag, rest: item.rest },
      rest: i === index ? 0 : item.rest,
    };
  });
}

export function splitGroup(items, index) {
  const group = supersetAt(items, index);
  return items.map((item, i) => {
    if (!group.includes(i)) return item;
    const { single, tag, ...rest } = item;
    const note = single ? single.tag : tag.trim().replace(/^(?:[A-Z]\s*\d+|\d+\s*[A-Z])[\s·:.)-]*/i, '')
      .replace(/^(supersarja|superset)\b[\s·:.)-]*/i, '').trim();
    if (note) rest.tag = note;
    if (single && i === group[0] && Number(item.rest) === 0) rest.rest = single.rest;
    return rest;
  });
}

// Treat a pair or a circuit as a single unit when reordering the editor.
export function moveBlock(items, index, direction) {
  const group = supersetAt(items, index);
  const start = group[0] ?? index, size = group.length || 1;
  const neighbor = direction < 0 ? start - 1 : start + size;
  if (!items[neighbor]) return items;
  const distance = supersetAt(items, neighbor).length || 1;
  const reordered = items.slice();
  const block = reordered.splice(start, size);
  reordered.splice(start + direction * distance, 0, ...block);
  return reordered;
}

// The first unchecked work set determines the round. Warm-ups do not
// advance a group. Finished members drop out of later, uneven rounds.
export function roundState(items, focus) {
  const members = supersetAt(items, focus);
  if (!members.length || items[focus].solo) return null;
  const rows = members.map(i => {
    const sets = items[i].sets;
    const open = sets.findIndex(s => !s.done && !s.warm);
    const work = sets.filter(s => !s.warm);
    const round = work.findIndex(s => !s.done);
    return { i, open, round: round < 0 ? Infinity : round + 1, count: work.length };
  });
  const rounds = Math.max(...rows.map(row => row.count));
  const round = Math.min(...rows.map(row => row.round));
  const current = rows[members.indexOf(focus)];
  const turn = current.round === round ? current : rows.find(row => row.round === round);
  // Preserve explicit short transitions in existing programs (e.g. 20 s).
  // When later exercises have no sets left, reuse the group's round rest.
  const lastInRound = current.open !== -1 &&
    rows.slice(members.indexOf(focus) + 1).every(row => row.count < current.round);
  const restIndex = lastInRound ? members[members.length - 1] : focus;
  return {
    members, rounds, round: round === Infinity ? rounds : round, complete: round === Infinity,
    pending: current.open, turn: turn.i, restIndex, rest: items[restIndex].rest,
  };
}
