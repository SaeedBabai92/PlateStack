// Turn common spoken portions into the same text a user could type in food search.
const fi = 'nolla yksi kaksi kolme neljä viisi kuusi seitsemän kahdeksan yhdeksän'.split(' ');
const en = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const numbers = new Map(en.map((word, i) => [word, i]));

// Finnish combines the parts into one word, e.g. sataviisikymmentä.
for (let n = 0; n < 100; n++) {
  const digit = n % 10;
  const ten = Math.floor(n / 10);
  if (n < 10) numbers.set(fi[n], n);
  else if (n < 20) numbers.set(n === 10 ? 'kymmenen' : fi[digit] + 'toista', n);
  else numbers.set(fi[ten] + 'kymmentä' + (digit ? fi[digit] : ''), n);
  if (n >= 20) numbers.set(tens[ten] + (digit ? ' ' + en[digit] : ''), n);
}

function spokenNumber(word) {
  if (numbers.has(word)) return numbers.get(word);
  for (let i = 1; i <= 9; i++) {
    const prefix = i === 1 ? 'sata' : fi[i] + 'sataa';
    if (word === prefix) return i * 100;
    if (word.startsWith(prefix)) {
      const rest = numbers.get(word.slice(prefix.length));
      if (rest > 0) return i * 100 + rest;
    }
  }
  return word;
}

export function voiceQuery(transcript) {
  const text = transcript.trim().toLowerCase().replace(/\s+/g, ' ')
    .replace(/^(lisää|add) /, '').replace(/[.!?,]+$/, '').replace(/, /g, ' ')
    .replace(/([a-z])-([a-z])/g, '$1 $2');
  const words = text.split(' ');
  const parts = [];
  for (let i = 0; i < words.length; i++) {
    const pair = words[i] + ' ' + words[i + 1];
    if (numbers.has(pair)) {
      parts.push(numbers.get(pair));
      i++;
    } else parts.push(spokenNumber(words[i]));
  }

  // Keep all quantities so readQuery can reject ranges and multiple portions.
  return parts.join(' ')
    .replace(/\b([1-9]) hundred(?: (?:and )?(\d{1,2})\b)?/g, (_, count, rest) => count * 100 + Number(rest || 0))
    .replace(/(\d) (?:prosenttia|percent)\b/g, '$1%')
    .replace(/(\d) *(?:grams?|grammaa?|g)\b(?: of\b)?/g, '$1 g');
}
