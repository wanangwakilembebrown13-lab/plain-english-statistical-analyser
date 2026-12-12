import { mean, median, sd, quantile, iqr } from './math.js';
export function describeNumeric(values) {
  const x = values.filter(Number.isFinite).sort((a, b) => a - b);
  return { n: x.length, missing: values.length - x.length, mean: mean(x), median: median(x), sd: sd(x), min: x[0] ?? NaN, q1: quantile(x, .25), q3: quantile(x, .75), iqr: iqr(x), max: x.at(-1) ?? NaN };
}
export function describeCategorical(values) {
  const valid = values.filter(v => v !== null && v !== undefined && String(v).trim() !== '');
  const counts = new Map(); valid.forEach(v => counts.set(String(v), (counts.get(String(v)) ?? 0) + 1));
  return { n: valid.length, missing: values.length - valid.length, levels: counts.size, frequencies: [...counts.entries()].map(([category, count]) => ({ category, count, percent: count / valid.length * 100 })).sort((a, b) => b.count - a.count) };
}
