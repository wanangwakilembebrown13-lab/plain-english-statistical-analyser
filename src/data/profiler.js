import { describeNumeric, describeCategorical } from '../stats/descriptive.js';
import { quantile } from '../stats/math.js';

export function detectType(values) {
  const valid = values.filter(v => v !== null && v !== undefined && String(v).trim() !== '');
  if (!valid.length) return 'empty';
  const numericCount = valid.filter(v => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))).length;
  if (numericCount / valid.length >= .95) return 'numeric';
  const dateCount = valid.filter(v => v instanceof Date || (typeof v === 'string' && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(v) && !Number.isNaN(Date.parse(v)))).length;
  if (dateCount / valid.length >= .8) return 'date';
  return 'categorical';
}
export function profileDataset(rows) {
  const columns = Object.keys(rows[0] ?? {});
  const variables = columns.map(name => {
    const values = rows.map(r => r[name]); const type = detectType(values);
    const missing = values.filter(v => v === null || v === undefined || String(v).trim() === '').length;
    const unique = new Set(values.filter(v => v !== null && v !== undefined && String(v).trim() !== '').map(String)).size;
    const stats = type === 'numeric' ? describeNumeric(values.map(v => v === '' || v == null ? NaN : Number(v))) : describeCategorical(values);
    let outliers = 0;
    if (type === 'numeric') {
      const nums = values.map(v => v === '' || v == null ? NaN : Number(v)).filter(Number.isFinite);
      const q1 = quantile(nums, .25), q3 = quantile(nums, .75), spread = q3 - q1;
      outliers = nums.filter(v => v < q1 - 1.5 * spread || v > q3 + 1.5 * spread).length;
    }
    return { name, type, missing, missingPercent: rows.length ? missing / rows.length * 100 : 0, unique, outliers, stats };
  });
  const emptyRows = rows.filter(r => Object.values(r).every(v => v === null || v === undefined || String(v).trim() === '')).length;
  return { rowCount: rows.length, columnCount: columns.length, variables, emptyRows };
}
export function getHealthWarnings(profile) {
  const warnings = [];
  if (profile.rowCount < 30) warnings.push({ level: 'warning', title: 'Small overall dataset', message: `There are ${profile.rowCount} rows. Many inferential methods may have limited power or unstable estimates with small samples.` });
  if (profile.emptyRows) warnings.push({ level: 'warning', title: 'Completely empty rows', message: `${profile.emptyRows} row(s) contain no values.` });
  for (const v of profile.variables) {
    if (v.missing) warnings.push({ level: v.missingPercent >= 20 ? 'danger' : 'warning', title: `Missing values in ${v.name}`, message: `${v.missing} missing value(s) (${v.missingPercent.toFixed(1)}%). Analyses use complete cases for their selected variables.` });
    if (v.outliers) warnings.push({ level: 'warning', title: `Potential outliers in ${v.name}`, message: `${v.outliers} value(s) lie outside the 1.5×IQR fences. Review them; do not remove automatically.` });
    if (v.unique > 30 && v.type === 'categorical') warnings.push({ level: 'info', title: `Many categories in ${v.name}`, message: `${v.unique} distinct values were detected. Check whether the column is an ID or should be recoded.` });
  }
  return warnings;
}
