// The number may restart within a day. Keep document order and use only
// lettered movement labels for supersets, never the numbers in a caption.
const exercise = /^(\d{1,2})(?:\s*([a-z])\s*[.)]?\s+|\s*[.)]\s*)(.+)$/i;
const setLine = /^set\s+(\d{1,2})\s*:\s*(.*)$/i;
const repeat = /^(\d{1,2})\s*(?:(?:(heavy|light)\s+)?sets?\s*(?:of|x)|x)\s*(.+)$/i;
const dayTitle = /^day\s+\d{1,2}\s*[:.-]\s*\S/i;
const normalize = line => line.normalize('NFKC').replace(/[\u00ad\u200b]/g, '')
  .replace(/[–—−]/g, '-').replace(/×/g, 'x').replace(/\s+/g, ' ').trim();

function target(text) {
  const raw = text.split('(')[0].trim();
  if (/^(?:(?:until|to)\s+)?(?:failure|max|amrap)$/i.test(raw)) return {value:'max', timed:false};
  const match = raw.match(/^(\d{1,4})(?:\s*-\s*(\d{1,4}))?\s*(reps?|s|secs?|seconds?|mins?|minutes?)?(?:\s*per\s+(leg|arm|side))?$/i);
  if (!match) return null;
  const scale = /^min/i.test(match[3]) ? 60 : 1;
  const lo = Number(match[1]) * scale, hi = Number(match[2] || match[1]) * scale;
  if (!lo || lo > hi || hi > 9999) return null;
  return {value:lo === hi ? String(lo) : lo + '-' + hi, lo, hi,
    timed:/^[sm]/i.test(match[3]), side:match[4]?.toLowerCase()};
}

function movement(block, rest, restHint) {
  const first = block.lines.findIndex(line => setLine.test(line) || repeat.test(line));
  if (first < 1) return null;
  const title = block.lines.slice(0, first).join(' ').split(/\b(?:superset|click to watch)\b/i)[0].trim();
  const [namePart, ...instructions] = title.split(/\s+-\s+|\s+(?=place\s+|\()/i);
  const name = namePart.replace(/\.$/, '').trim();
  if (!/[a-z]/i.test(name) || name.length > 110 || /https?:|@/i.test(name)) return null;
  const sets = [], notes = new Set(instructions);
  for (const line of block.lines.slice(first)) {
    const single = line.match(setLine), group = line.match(repeat);
    if (!single && !group) continue;
    if (single ? Number(single[1]) !== sets.length + 1 : sets.length || !Number(group[1])) return null;
    const source = single ? single[2] : group[3];
    const parsed = target(source);
    if (!parsed || (sets.length && parsed.timed !== sets[0].timed)) return null;
    if (parsed.side) notes.add('per ' + parsed.side);
    if (group?.[2]) notes.add(group[2]);
    const times = single ? 1 : Number(group[1]);
    for (let i = 0; i < times; i++) sets.push(parsed);
  }
  if (!sets.length) return null;
  const numeric = sets.filter(s => s.lo);
  if (restHint) notes.add(restHint);
  return {name, tag:block.tag, n:sets.length,
    lo:numeric.length ? Math.min(...numeric.map(s => s.lo)) : 0,
    hi:numeric.length ? Math.max(...numeric.map(s => s.hi)) : 0,
    rest, timed:sets[0].timed, hint:[...notes].join(' · ').slice(0,160),
    targets:sets.map(s => s.value), review:true};
}

export function numberedDay(page) {
  if (typeof page !== 'string') return null;
  const lines = page.split(/\r\n?|\n/).map(normalize).filter(Boolean);
  const day = lines.findIndex(line => dayTitle.test(line));
  if (day < 0 || !lines.some(line => /^set\s+1\s*:/i.test(line))) return null;
  let name = lines[day];
  if (/[&,]$/.test(name) && /^[a-z ]+$/i.test(lines[day+1] || '')) name += ' ' + lines[day+1];
  const pause = lines.find(line => /^rest\s+\d/i.test(line))?.match(/^rest\s+(\d{1,4})\s*(sec(?:onds?)?|s|min(?:utes?)?)(?:\s*-\s*\d+\s*(?:minutes?|min|seconds?|sec|s))?\b/i);
  const seconds = pause ? Number(pause[1]) * (/^min/i.test(pause[2]) ? 60 : 1) : 0;
  const rows = [], missed = [];
  let block;
  function finish() {
    if (!block) return;
    const row = movement(block, seconds <= 9999 ? seconds : 0, pause?.[0]);
    if (row) rows.push(row);
    else missed.push(block.header.slice(0,120));
  }
  for (const line of lines.slice(day+1)) {
    const header = !repeat.test(line) && line.match(exercise);
    if (header) {
      finish();
      block = {header:line, tag:header[2] ? header[1]+header[2].toUpperCase() : '', lines:[header[3]]};
    } else if (block) block.lines.push(line);
    else if (setLine.test(line) || repeat.test(line)) missed.push(line.slice(0,120));
  }
  finish();
  return rows.length || missed.length ? {name, rows, missed} : null;
}
