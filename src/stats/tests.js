import { mean, variance, median, rank, tTwoSidedP, fUpperP, chiSquareP, normalUpperP, EPS } from './math.js';

export function welchTTest(a, b) {
  if (a.length < 2 || b.length < 2) throw new Error('Each group needs at least two non-missing observations.');
  const ma = mean(a), mb = mean(b), va = variance(a), vb = variance(b), se2 = va / a.length + vb / b.length;
  const diff = ma - mb;
  const t = se2 <= EPS ? (Math.abs(diff) <= EPS ? 0 : Math.sign(diff) * Infinity) : diff / Math.sqrt(se2);
  const denominator = (va / a.length) ** 2 / (a.length - 1) + (vb / b.length) ** 2 / (b.length - 1);
  const df = denominator <= EPS ? a.length + b.length - 2 : se2 ** 2 / denominator;
  const p = se2 <= EPS ? (Math.abs(diff) <= EPS ? 1 : 0) : tTwoSidedP(t, df), sp = Math.sqrt(((a.length - 1) * va + (b.length - 1) * vb) / (a.length + b.length - 2));
  return { method: "Welch's independent-samples t-test", statistic: t, df, p, meanDifference: ma - mb, effectSize: sp ? (ma - mb) / sp : NaN, effectName: "Cohen's d (pooled SD denominator)", n: a.length + b.length };
}
export function pooledTTest(a, b) {
  const res = welchTTest(a, b); const va = variance(a), vb = variance(b), df = a.length + b.length - 2;
  const sp2 = ((a.length - 1) * va + (b.length - 1) * vb) / df;
  const se = Math.sqrt(sp2 * (1 / a.length + 1 / b.length)); const diff = mean(a) - mean(b); const t = se <= EPS ? (Math.abs(diff) <= EPS ? 0 : Math.sign(diff) * Infinity) : diff / se;
  return { ...res, method: "Independent-samples t-test (equal-variance model)", statistic: t, df, p: se <= EPS ? (Math.abs(diff) <= EPS ? 1 : 0) : tTwoSidedP(t, df), effectSize: sp2 > 0 ? diff / Math.sqrt(sp2) : NaN };
}
export function mannWhitney(a, b) {
  if (!a.length || !b.length) throw new Error('Both groups need observations.');
  const all = [...a, ...b], { ranks, tieSum } = rank(all), n1 = a.length, n2 = b.length;
  const r1 = ranks.slice(0, n1).reduce((s, x) => s + x, 0), u1 = r1 - n1 * (n1 + 1) / 2, u2 = n1 * n2 - u1, u = Math.min(u1, u2);
  const n = n1 + n2, tie = tieSum / (n * (n - 1));
  const varianceU = n1 * n2 / 12 * ((n + 1) - tie);
  const z = varianceU > 0 ? (u1 - n1 * n2 / 2 - Math.sign(u1 - n1 * n2 / 2) * 0.5) / Math.sqrt(varianceU) : 0;
  const p = Math.min(1, 2 * normalUpperP(Math.abs(z)));
  return { method: 'Mann–Whitney U test (normal approximation with tie correction)', statistic: u, z, p, effectSize: n1 * n2 ? 1 - (2 * u1) / (n1 * n2) : NaN, effectName: 'Rank-biserial correlation', n, groupSizes: [n1, n2] };
}
export function oneWayAnova(groups, includeLabel = true) {
  const valid = groups.filter(g => g.length > 0), all = valid.flat(), k = valid.length, n = all.length;
  if (k < 2 || n <= k) throw new Error('ANOVA needs at least two non-empty groups and more observations than groups.');
  const grand = mean(all), ssBetween = valid.reduce((s, g) => s + g.length * (mean(g) - grand) ** 2, 0), ssWithin = valid.reduce((s, g) => s + g.reduce((z, x) => z + (x - mean(g)) ** 2, 0), 0);
  const df1 = k - 1, df2 = n - k, msb = ssBetween / df1, msw = ssWithin / df2, F = msw > EPS ? msb / msw : (msb <= EPS ? 0 : Infinity);
  const eta2 = (ssBetween + ssWithin) > 0 ? ssBetween / (ssBetween + ssWithin) : 0;
  return { method: includeLabel ? 'One-way ANOVA' : 'Brown–Forsythe variance screen', statistic: F, df1, df2, p: fUpperP(F, df1, df2), effectSize: eta2, effectName: 'Eta-squared', n, ssBetween, ssWithin, groups: valid.length };
}
export function kruskalWallis(groups) {
  const valid = groups.filter(g => g.length > 0), all = valid.flat(), k = valid.length, n = all.length;
  if (k < 2 || n <= k) throw new Error('Kruskal–Wallis needs at least two groups and more observations than groups.');
  const { ranks, tieSum } = rank(all); let offset = 0, h = 0;
  for (const g of valid) { const rs = ranks.slice(offset, offset + g.length).reduce((s, x) => s + x, 0); h += rs ** 2 / g.length; offset += g.length; }
  h = 12 / (n * (n + 1)) * h - 3 * (n + 1);
  const correction = 1 - tieSum / (n ** 3 - n); if (correction > 0) h /= correction;
  return { method: 'Kruskal–Wallis H test (tie corrected)', statistic: h, df: k - 1, p: chiSquareP(h, k - 1), effectSize: Math.max(0, (h - k + 1) / (n - k)), effectName: 'Epsilon-squared (approximation)', n, groups: k };
}
export function pearson(x, y) {
  if (x.length !== y.length || x.length < 3) throw new Error('At least three complete paired observations are required.');
  const mx = mean(x), my = mean(y), sx = Math.sqrt(x.reduce((s, v) => s + (v - mx) ** 2, 0)), sy = Math.sqrt(y.reduce((s, v) => s + (v - my) ** 2, 0));
  if (!sx || !sy) throw new Error('Correlation is undefined for a constant variable.');
  const r = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / (sx * sy);
  const t = r * Math.sqrt((x.length - 2) / Math.max(EPS, 1 - r * r));
  return { coefficient: r, statistic: t, df: x.length - 2, p: tTwoSidedP(t, x.length - 2), n: x.length, method: 'Pearson product-moment correlation' };
}
export function spearman(x, y) {
  const rx = rank(x).ranks, ry = rank(y).ranks;
  return { ...pearson(rx, ry), method: 'Spearman rank correlation (t approximation)', coefficientName: 'rho' };
}
export function chiSquareIndependence(x, y) {
  if (x.length !== y.length || x.length < 2) throw new Error('Two categorical variables with at least two rows are required.');
  const xs = [...new Set(x)], ys = [...new Set(y)];
  if (xs.length < 2 || ys.length < 2) throw new Error('Each categorical variable must have at least two categories.');
  const table = xs.map(() => ys.map(() => 0));
  x.forEach((v, i) => table[xs.indexOf(v)][ys.indexOf(y[i])]++);
  const rows = table.map(r => r.reduce((a, b) => a + b, 0)), cols = ys.map((_, j) => table.reduce((s, r) => s + r[j], 0)), n = x.length;
  let chi2 = 0, expected = [];
  table.forEach((row, i) => row.forEach((obs, j) => { const e = rows[i] * cols[j] / n; expected.push(e); chi2 += (obs - e) ** 2 / e; }));
  const df = (xs.length - 1) * (ys.length - 1), p = chiSquareP(chi2, df), v = Math.sqrt(chi2 / (n * Math.min(xs.length - 1, ys.length - 1)));
  return { method: 'Pearson chi-square test of independence', statistic: chi2, df, p, effectSize: v, effectName: "Cramer's V", table, rowLabels: xs, columnLabels: ys, expected, minExpected: Math.min(...expected), n };
}
function logChoose(n, k) { if (k < 0 || k > n) return -Infinity; let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }
export function fisherExact2x2(table) {
  const [[a, b], [c, d]] = table; const r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2;
  const low = Math.max(0, r1 - (n - c1)), high = Math.min(r1, c1);
  const logP = (x) => logChoose(c1, x) + logChoose(n - c1, r1 - x) - logChoose(n, r1);
  const obs = logP(a), probs = []; let total = 0;
  for (let x = low; x <= high; x++) { const p = Math.exp(logP(x)); total += p; if (logP(x) <= obs + 1e-10) probs.push(p); }
  return { method: 'Fisher exact test (two-sided)', statistic: a, p: Math.min(1, probs.reduce((s, p) => s + p, 0)), n, totalProbability: total };
}

export function brownForsythe(groups) {
  const transformed = groups.map(g => g.map(x => Math.abs(x - median(g))));
  return oneWayAnova(transformed, false);
}
