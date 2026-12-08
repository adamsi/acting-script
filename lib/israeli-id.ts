/** A valid Israeli ID number (ת"ז) as 9 digits, or null. Shorter numbers get their leading zeros. */
export function israeliId(value: unknown): string | null {
  const digits = typeof value === 'string' ? value.replace(/[\s-]/g, '') : '';
  if (!/^\d{5,9}$/.test(digits)) return null;
  const id = digits.padStart(9, '0');
  const sum = [...id].reduce((s, d, i) => {
    const n = Number(d) * ((i % 2) + 1);
    return s + (n > 9 ? n - 9 : n);
  }, 0);
  return sum % 10 === 0 && Number(id) > 0 ? id : null;
}
