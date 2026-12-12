// Numerical routines used by the analysis modules. All functions are deterministic.
export const EPS = 1e-12;
export const clean = (x) => Number.isFinite(Number(x)) ? Number(x) : NaN;
export const sum = (a) => a.reduce((s, x) => s + x, 0);
export const mean = (a) => a.length ? sum(a) / a.length : NaN;
export function variance(a, sample = true) {
  if (a.length < (sample ? 2 : 1)) return NaN;
  const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - (sample ? 1 : 0));
}
export const sd = (a) => Math.sqrt(variance(a));
export function quantile(a, p) {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y); const h = (s.length - 1) * p;
  const lo = Math.floor(h), hi = Math.ceil(h); return s[lo] + (s[hi] - s[lo]) * (h - lo);
}
export const median = (a) => quantile(a, 0.5);
export const iqr = (a) => quantile(a, 0.75) - quantile(a, 0.25);

// Lanczos log-gamma approximation.
export function logGamma(z) {
  const c = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1; let x = 0.99999999999980993;
  for (let i = 0; i < c.length; i++) x += c[i] / (z + i + 1);
  const t = z + c.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
function betaFraction(a, b, x) {
  const maxIter = 200, fpMin = 1e-30, qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < fpMin) d = fpMin; d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c; if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c; if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d; const del = d * c; h *= del;
    if (Math.abs(del - 1) < 3e-14) break;
  }
  return h;
}
export function regularizedBeta(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  return x < (a + 1) / (a + b + 2) ? bt * betaFraction(a, b, x) / a : 1 - bt * betaFraction(b, a, 1 - x) / b;
}
export function regularizedGammaP(a, x) {
  if (x <= 0) return 0; if (x < a + 1) {
    let sum = 1 / a, del = sum, ap = a;
    for (let n = 1; n <= 500; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-14) break; }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  return 1 - regularizedGammaQ(a, x);
}
export function regularizedGammaQ(a, x) {
  if (x <= 0) return 1; if (x < a + 1) return 1 - regularizedGammaP(a, x);
  let b = x + 1 - a, c = 1e30, d = 1 / b, h = d;
  for (let i = 1; i <= 500; i++) {
    const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c; if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}
export const chiSquareP = (x, df) => x < 0 || df <= 0 ? NaN : regularizedGammaQ(df / 2, x / 2);
export const tTwoSidedP = (t, df) => df <= 0 ? NaN : regularizedBeta(df / (df + t * t), df / 2, 0.5);
export const fUpperP = (f, df1, df2) => f < 0 || df1 <= 0 || df2 <= 0 ? NaN : regularizedBeta(df2 / (df2 + df1 * f), df2 / 2, df1 / 2);
export const normalUpperP = (z) => {
  // Abramowitz-Stegun approximation of the standard normal upper tail.
  const x = Math.abs(z), t = 1 / (1 + 0.2316419 * x);
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const tail = Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI) * poly;
  return z >= 0 ? tail : 1 - tail;
};
export function tCritical(confidence, df) {
  const alpha = 1 - confidence; let lo = 0, hi = 20;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (tTwoSidedP(mid, df) > alpha) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
export function rank(values) {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v); const ranks = Array(values.length); let tieSum = 0;
  for (let i = 0; i < order.length;) { let j = i + 1; while (j < order.length && order[j].v === order[i].v) j++;
    const r = (i + 1 + j) / 2; for (let k = i; k < j; k++) ranks[order[k].i] = r;
    const t = j - i; if (t > 1) tieSum += t ** 3 - t; i = j;
  }
  return { ranks, tieSum };
}
export function normalityScreen(a) {
  const n = a.length; if (n < 8) return { statistic: NaN, p: NaN, label: 'Not assessed (fewer than 8 observations)' };
  const m = mean(a), s2 = variance(a, false); if (!(s2 > 0)) return { statistic: NaN, p: NaN, label: 'Constant values' };
  const skew = a.reduce((s, x) => s + ((x - m) / Math.sqrt(s2)) ** 3, 0) / n;
  const kurt = a.reduce((s, x) => s + ((x - m) / Math.sqrt(s2)) ** 4, 0) / n;
  const jb = n / 6 * (skew ** 2 + (kurt - 3) ** 2 / 4);
  return { statistic: jb, p: chiSquareP(jb, 2), label: 'Jarque–Bera screening statistic (approximation; not Shapiro–Wilk)' };
}
export function solveLinear(A, b) {
  const n = A.length, M = A.map((r, i) => [...r, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col; for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-10) throw new Error('Predictors are linearly dependent or the model is singular. Remove redundant predictors.');
    [M[col], M[pivot]] = [M[pivot], M[col]]; const div = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let r = 0; r < n; r++) if (r !== col) { const factor = M[r][col]; for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j]; }
  }
  return M.map(r => r[n]);
}
export function invertMatrix(A) {
  const n = A.length, M = A.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) throw new Error('The design matrix is singular. Check for redundant predictors.');
    [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
  }
  return M.map(r => r.slice(n));
}
