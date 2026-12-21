// PDF text is often stored column by column. Rebuild the reading order from
// the displayed coordinates, including words on either side of a row's baseline.
const exerciseTag = /^(?:[A-Z]\d{0,2}|\d+[A-Z])[.):]?$/;
const numericCell = /^(?:\d|[-–—×]|max\b|amrap\b)/i;
const word = /[a-zA-ZäöåÄÖÅ]/;

function joinCells(cells) {
  let text = '';
  let previous;
  for (const cell of cells) {
    const gap = previous && cell.x - previous.x - previous.width;
    if (previous && (gap > Math.min(cell.height, previous.height) * 0.12 ||
        cell.spaceBefore || previous.spaceAfter)) text += ' ';
    text += cell.text;
    previous = cell;
  }
  return text;
}

function mergeWrappedNames(lines) {
  for (const [i, line] of lines.entries()) {
    const [tag, ...rest] = line.cells;
    if (!tag || !exerciseTag.test(tag.text)) continue;
    const numeric = rest.find(cell => numericCell.test(cell.text));
    if (!numeric || numeric.x - tag.x < tag.height * 4) continue;
    // A tall table cell can have a centred number beside a two-line name.
    // Only join continuations wholly inside the name column.
    const pieces = [];
    for (let j = Math.max(0, i - 3); j <= Math.min(lines.length - 1, i + 3); j++) {
      const {cells, y} = lines[j];
      if (Math.abs(y - tag.y) > tag.height * 1.6) continue;
      if (j === i) {
        const name = rest.slice(0, rest.indexOf(numeric));
        if (name.length) pieces.push(joinCells(name));
      } else if (cells.length && !numericCell.test(cells[0].text) &&
          cells[0].x > tag.x + tag.width) {
        // A weekly schedule can share the name's second baseline.
        const week = cells.findIndex((c,k) => /^\d+[.]?\s*(?:vko|viikko|wk|week)\b/i.test(
          c.text + ' ' + (cells[k+1]?.text || '')
        ));
        const name = week < 0 ? cells : cells.slice(0, week);
        if (name.every(cell => cell.x + cell.width < numeric.x) &&
            name.some(cell => word.test(cell.text))) {
          pieces.push(joinCells(name));
          lines[j].cells = cells.slice(name.length);
        }
      }
    }
    if (pieces.length) {
      line.text = [tag.text, ...pieces, joinCells(rest.slice(rest.indexOf(numeric)))].join(' ');
    }
  }
}

function readColumn(cells) {
  const lines = [];
  for (const cell of cells.sort((a,b) => a.y - b.y || a.x - b.x)) {
    const row = lines[lines.length - 1];
    if (!row || cell.y - row.y > Math.max(1, Math.min(row.height, cell.height) * 0.32)) {
      lines.push({y:cell.y, height:cell.height, cells:[cell]});
    } else row.cells.push(cell);
  }
  for (const line of lines) line.cells.sort((a,b) => a.x - b.x);
  mergeWrappedNames(lines);
  return lines.map(line => line.text || joinCells(line.cells))
    .filter(text => text && !/^[-–—*\s]+$/.test(text)).join('\n')
    .replace(/\bSet\s*\n(\d+\s*:)/gi, '\nSet $1').trim();
}

// Two side-by-side lists of exercises can have different baselines. Look
// for two distinct, vertically overlapping tracks of repeated set labels.
// Keep full-width titles and the warm-up together above the right column.
function columns(cells) {
  const starts = cells.filter(c => /^set(?:\s*\d|$)/i.test(c.text)).sort((a,b) => a.x - b.x);
  if (starts.length < 4) return [cells];
  const unit = Math.max(1, starts[Math.floor(starts.length / 2)].height);
  let gap = unit * 7, boundary;
  for (let i=2; i<=starts.length-2; i++) {
    const distance = starts[i].x - starts[i-1].x;
    if (distance > gap) { gap = distance; boundary = i; }
  }
  if (!boundary) return [cells];
  const left = starts.slice(0, boundary).sort((a,b) => a.y - b.y);
  const right = starts.slice(boundary).sort((a,b) => a.y - b.y);
  if (left[left.length-1].y < right[0].y || right[right.length-1].y < left[0].y) return [cells];
  const x = starts[boundary].x - 2*unit;
  const header = cells.filter(c => c.x >= x && c.x <= x + 4*unit &&
    c.y >= right[0].y - 6*unit && c.y < right[0].y &&
    /^(?:\d+[A-Z]?[.)]|\d+[A-Z]\b|[A-Z]\d\b)/.test(c.text)
  ).sort((a,b) => a.y - b.y)[0];
  const y = header ? header.y - unit*.6 : right[0].y - 2*unit;
  const blocks = [[], []];
  for (const cell of cells) blocks[cell.x >= x && cell.y >= y ? 1 : 0].push(cell);
  return blocks;
}

export function pdfRows(cells) {
  return columns(cells).map(readColumn).join('\n');
}
