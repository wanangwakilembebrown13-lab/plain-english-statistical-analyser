export function cleanRows(rows) {
  let emptyRemoved = 0, duplicatesRemoved = 0;
  const nonEmpty = rows.filter(row => {
    const empty = Object.values(row).every(v => v === null || v === undefined || String(v).trim() === '');
    if (empty) emptyRemoved++; return !empty;
  });
  const seen = new Set();
  const cleaned = nonEmpty.filter(row => {
    const key = JSON.stringify(row, Object.keys(row).sort());
    if (seen.has(key)) { duplicatesRemoved++; return false; }
    seen.add(key); return true;
  });
  return { rows: cleaned, emptyRemoved, duplicatesRemoved };
}
