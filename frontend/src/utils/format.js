export function formatPaise(paise) {
  const value = Number(paise) || 0;
  const sign = value < 0 ? '-' : '';
  const absRupees = (Math.abs(value) / 100).toFixed(2);
  return `${sign}₹${absRupees}`;
}

export function rupeesToPaise(input) {
  const str = String(input).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return null;
  }
  const parsed = Number(str);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return Math.round(parsed * 100);
}
