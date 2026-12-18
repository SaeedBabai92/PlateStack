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
