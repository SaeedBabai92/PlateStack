// Keep leading zeros. EAN codes identify a package, not its nutritional values.
export function validBarcode(code) {
  if (typeof code !== 'string' || !/^(?:[0-9]{8}|[0-9]{13})$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < code.length; i++) {
    const weight = (code.length - i) % 2 === 0 ? 3 : 1;
    sum += Number(code[i]) * weight;
  }
  return sum % 10 === 0;
}

// A UPC-A is the same retail code as its EAN-13 representation with a leading zero.
// Normalize at input only. Stored codes stay strings, including all original zeroes.
export function packageCode(input) {
  if (typeof input !== 'string') return input;
  const digits = input.replace(/\s/g, '');
  if (/^\d{12}$/.test(digits)) return '0' + digits;
  if (/^(?:\d{8}|\d{13})$/.test(digits)) return digits;
  return input;
}
