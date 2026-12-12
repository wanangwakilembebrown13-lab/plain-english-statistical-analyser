import { mean, variance, invertMatrix, solveLinear, tTwoSidedP, fUpperP } from './math.js';

function encodePredictors(rows, predictors, predictorTypes = {}) {
  const columns = [{ name: 'Intercept', get: () => 1 }];
  for (const name of predictors) {
    const vals = rows.map(r => r[name]);
    // Respect the user's column-type override: numeric-looking codes such as 1/2/3
    // can represent groups and must then be dummy-coded, not treated as a scale.
    const explicitlyCategorical = predictorTypes[name] === 'categorical';
    const numeric = !explicitlyCategorical && vals.every(v => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)));
    if (numeric) columns.push({ name, get: r => Number(r[name]) });
    else {
      const levels = [...new Set(vals.map(String))].sort();
      if (levels.length < 2) throw new Error(`Predictor ${name} has only one category and cannot explain variation.`);
      if (levels.length > 12) throw new Error(`Predictor ${name} has more than 12 categories. Combine or recode categories before regression.`);
      for (const level of levels.slice(1)) columns.push({ name: `${name} = ${level}`, get: r => String(r[name]) === level ? 1 : 0 });
    }
  }
  return columns;
}
export function multipleLinearRegression(data, outcome, predictors, predictorTypes = {}) {
  if (!predictors?.length) throw new Error('Choose at least one predictor variable.');
  if (predictors.includes(outcome)) throw new Error('The outcome cannot also be a predictor.');
  const complete = data.filter(r => [outcome, ...predictors].every(k => r[k] !== null && r[k] !== undefined && r[k] !== '' && Number.isFinite(Number(r[outcome]))));
  const y = complete.map(r => Number(r[outcome])), columns = encodePredictors(complete, predictors, predictorTypes);
  const n = y.length, p = columns.length;
  if (n <= p + 1) throw new Error(`The model has ${p - 1} predictor term(s) but only ${n} complete rows. More observations are needed.`);
  const X = complete.map(r => columns.map(c => c.get(r)));
  const xtx = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => X.reduce((s, row) => s + row[i] * row[j], 0)));
  const xty = Array.from({ length: p }, (_, i) => X.reduce((s, row, k) => s + row[i] * y[k], 0));
  const beta = solveLinear(xtx, xty), inv = invertMatrix(xtx), fitted = X.map(row => row.reduce((s, x, j) => s + x * beta[j], 0));
  const residuals = y.map((v, i) => v - fitted[i]), yMean = mean(y), sse = residuals.reduce((s, v) => s + v * v, 0), sst = y.reduce((s, v) => s + (v - yMean) ** 2, 0), ssr = Math.max(0, sst - sse);
  const dfModel = p - 1, dfResidual = n - p, mse = sse / dfResidual, r2 = sst > 0 ? 1 - sse / sst : 0, adjR2 = 1 - (1 - r2) * (n - 1) / dfResidual;
  const coefficients = beta.map((b, i) => { const se = Math.sqrt(Math.max(0, mse * inv[i][i])); const t = se > 0 ? b / se : NaN; return { term: columns[i].name, estimate: b, stdError: se, t, p: tTwoSidedP(t, dfResidual), ciLow: b - criticalT95(dfResidual) * se, ciHigh: b + criticalT95(dfResidual) * se }; });
  const F = dfModel > 0 && mse > 0 ? (ssr / dfModel) / mse : NaN;
  return { method: 'Multiple linear regression (ordinary least squares)', outcome, predictors, n, r2, adjR2, F, dfModel, dfResidual, modelP: fUpperP(F, dfModel, dfResidual), sse, sst, rmse: Math.sqrt(mse), coefficients, warnings: [n < 30 ? 'Small complete-case sample (n < 30): coefficient estimates and diagnostics may be unstable.' : null, r2 > .98 ? 'Very high R-squared; check for leakage, duplicated variables or overfitting.' : null].filter(Boolean) };
}
function criticalT95(df) { // invert the two-sided t survival function without an extra dependency.
  let lo = 0, hi = 20; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (tTwoSidedP(m, df) > .05) lo = m; else hi = m; } return (lo + hi) / 2;
}
