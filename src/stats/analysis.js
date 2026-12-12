import { mean, sd, median, normalityScreen } from './math.js';
import { describeNumeric, describeCategorical } from './descriptive.js';
import { welchTTest, pooledTTest, mannWhitney, oneWayAnova, kruskalWallis, brownForsythe, pearson, spearman, chiSquareIndependence, fisherExact2x2 } from './tests.js';
import { multipleLinearRegression } from './regression.js';

const valid = (v) => v !== null && v !== undefined && String(v).trim() !== '';
const nums = (rows, key) => rows.map(r => Number(r[key])).filter(Number.isFinite);
const pairs = (rows, a, b, numericB = false) => rows.filter(r => valid(r[a]) && valid(r[b]) && (!numericB || Number.isFinite(Number(r[b]))));
function holmAdjust(items) {
  const sorted = [...items].sort((a, b) => a.p - b.p); let running = 0;
  sorted.forEach((item, i) => { running = Math.max(running, Math.min(1, (sorted.length - i) * item.p)); item.pAdjusted = running; });
  return items;
}
export function runDescriptive(rows, profile, groupBy = '') {
  const summary = profile.variables.map(v => ({ variable: v.name, type: v.type, ...(v.type === 'numeric' ? describeNumeric(rows.map(r => valid(r[v.name]) ? Number(r[v.name]) : NaN)) : describeCategorical(rows.map(r => r[v.name]))) }));
  let grouped = null;
  if (groupBy) {
    const groups = new Map(); rows.filter(r => valid(r[groupBy])).forEach(r => { const k = String(r[groupBy]); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
    grouped = [...groups.entries()].map(([group, rs]) => ({ group, n: rs.length, numeric: profile.variables.filter(v => v.type === 'numeric').map(v => ({ variable: v.name, ...describeNumeric(rs.map(r => valid(r[v.name]) ? Number(r[v.name]) : NaN)) })) }));
  }
  return { kind: 'descriptive', title: 'Descriptive statistics', method: 'Descriptive summaries', n: rows.length, summary, grouped, groupBy, academic: 'Descriptive statistics were calculated for each detected variable. Numeric variables are summarized using the mean, standard deviation, median, quartiles and range. Categorical variables are summarized using counts and percentages.', plain: `The dataset contains ${rows.length} records and ${profile.columnCount} variables. Summary statistics are shown for each column.` };
}
export function runGroupComparison(rows, outcome, grouping, preference = 'automatic') {
  const subset = rows.filter(r => valid(r[outcome]) && valid(r[grouping]) && Number.isFinite(Number(r[outcome])));
  const groups = new Map(); subset.forEach(r => { const k = String(r[grouping]); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(Number(r[outcome])); });
  const entries = [...groups.entries()].map(([label, values]) => ({ label, values, n: values.length, mean: mean(values), sd: sd(values), median: median(values) }));
  if (entries.length < 2) throw new Error('The grouping variable must contain at least two non-empty groups.');
  if (entries.length === 2 && preference === 'kruskal') throw new Error('Kruskal–Wallis is used here for three or more groups. For two groups choose automatic, Welch or Mann–Whitney.');
  if (entries.length > 2 && ['welch', 'mann-whitney'].includes(preference)) throw new Error('Welch t-test and Mann–Whitney are two-group methods. For three or more groups choose automatic or Kruskal–Wallis.');
  const samples = entries.map(g => g.values), normality = samples.map((values, i) => ({ group: entries[i].label, ...normalityScreen(values) })), varianceTest = brownForsythe(samples);
  const looksNormal = normality.every(x => Number.isFinite(x.p) && x.p >= .05);
  let test;
  if (entries.length === 2) {
    if (preference === 'mann-whitney' || (preference === 'automatic' && !looksNormal)) test = mannWhitney(samples[0], samples[1]);
    else if (preference === 'welch' || (preference === 'automatic' && varianceTest.p < .05)) test = welchTTest(samples[0], samples[1]);
    else test = pooledTTest(samples[0], samples[1]);
  } else {
    if (preference === 'kruskal' || (preference === 'automatic' && (!looksNormal || varianceTest.p < .05))) test = kruskalWallis(samples);
    else test = oneWayAnova(samples);
  }
  let pairwise = [];
  if (entries.length > 2) {
    pairwise = [];
    for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
      const pair = welchTTest(entries[i].values, entries[j].values);
      pairwise.push({ groupA: entries[i].label, groupB: entries[j].label, difference: pair.meanDifference, statistic: pair.statistic, df: pair.df, p: pair.p });
    }
    pairwise = holmAdjust(pairwise);
  }
  const notes = [];
  if (subset.length < rows.length) notes.push(`${rows.length - subset.length} row(s) were excluded because the selected variables had missing or non-numeric values.`);
  if (entries.some(g => g.n < 5)) notes.push('At least one group has fewer than five observations. Interpret inferential results cautiously.');
  if (test.method.includes('ANOVA') && varianceTest.p < .05) notes.push('The Brown–Forsythe screen suggests unequal variances; the classical ANOVA equal-variance assumption may be questionable.');
  if (entries.length > 2) notes.push('Pairwise Welch comparisons use Holm correction. They are follow-up comparisons, not a substitute for a pre-specified analysis plan.');
  const academic = `${test.method} was used to compare ${outcome} across ${entries.length} groups defined by ${grouping}. The test statistic was ${format(test.statistic)}, p ${formatP(test.p)}. Group summaries and assumption-screening results are provided below. The test was selected using the displayed decision rule; diagnostic screens do not prove assumptions.`;
  const plain = `The analysis compared ${outcome} across ${entries.length} groups. The selected method was ${test.method}. ${test.p < .05 ? 'The result is statistically significant at the 5% level.' : 'The result is not statistically significant at the 5% level.'} This does not by itself show that group membership caused the difference.`;
  return { kind: 'groups', title: 'Group comparison', outcome, grouping, n: subset.length, groupSummaries: entries.map(({ values, ...rest }) => rest), test, normality, varianceTest, pairwise, notes, academic, plain, math: `Decision: ${entries.length === 2 ? 'two independent groups' : `${entries.length} independent groups`}. Normality screen: Jarque–Bera approximation applied to each group. Variance screen: Brown–Forsythe test based on absolute deviations from group medians. Automatic rule: use a rank-based test when the normality screen is below 0.05; otherwise use pooled t / classical ANOVA when the variance screen is at least 0.05, or Welch t / Kruskal–Wallis when it is below 0.05. These are screening heuristics, not a substitute for plots, design knowledge or an analysis plan.` };
}
export function runCorrelations(rows, variables, method = 'pearson') {
  if (variables.length < 2) throw new Error('Select at least two numeric variables.');
  if (variables.length > 12) throw new Error('Select no more than 12 variables per correlation matrix for readability.');
  const matrix = [];
  for (let i = 0; i < variables.length; i++) for (let j = i + 1; j < variables.length; j++) {
    const sub = pairs(rows, variables[i], variables[j], true), x = sub.map(r => Number(r[variables[i]])), y = sub.map(r => Number(r[variables[j]]));
    const res = method === 'spearman' ? spearman(x, y) : pearson(x, y);
    matrix.push({ variableA: variables[i], variableB: variables[j], ...res });
  }
  const nRange = matrix.length ? `${Math.min(...matrix.map(x => x.n))}–${Math.max(...matrix.map(x => x.n))}` : '0';
  return { kind: 'correlation', title: 'Correlation analysis', method: method === 'spearman' ? 'Spearman rank correlation' : 'Pearson correlation', variables, nRange, correlations: matrix, academic: `${method === 'spearman' ? 'Spearman rank' : 'Pearson product-moment'} correlations were calculated for all selected variable pairs using pairwise complete observations. Coefficients describe association, not causation.`, plain: `The correlation matrix summarises the direction and strength of relationships between ${variables.length} numeric variables. Correlation does not establish that one variable causes another.` };
}
export function runRegression(rows, outcome, predictors, predictorTypes = {}) {
  const result = multipleLinearRegression(rows, outcome, predictors, predictorTypes);
  const pText = Number.isFinite(result.modelP) ? formatP(result.modelP) : 'not estimable';
  return { kind: 'regression', title: 'Multiple linear regression', ...result, academic: `An ordinary least-squares multiple linear regression model was fitted with ${outcome} as the outcome and ${predictors.join(', ')} as predictor variable(s), using ${result.n} complete cases. The model R² was ${result.r2.toFixed(3)} (adjusted R² = ${result.adjR2.toFixed(3)}), F(${result.dfModel}, ${result.dfResidual}) = ${format(result.F)}, p ${pText}. Coefficient estimates and 95% confidence intervals are reported below.`, plain: `The model accounts for ${(result.r2 * 100).toFixed(1)}% of the observed variation in ${outcome} in this sample. This is an association model; it does not prove that the predictors cause changes in the outcome.` };
}
export function runCategorical(rows, varA, varB) {
  const sub = rows.filter(r => valid(r[varA]) && valid(r[varB]));
  const result = chiSquareIndependence(sub.map(r => String(r[varA])), sub.map(r => String(r[varB])));
  let test = result;
  if (result.table.length === 2 && result.table[0].length === 2 && result.minExpected < 5) test = { ...fisherExact2x2(result.table), statistic: NaN, effectSize: result.effectSize, effectName: result.effectName, table: result.table, rowLabels: result.rowLabels, columnLabels: result.columnLabels, expected: result.expected, minExpected: result.minExpected, alternative: 'Used Fisher exact test because the 2×2 table had an expected count below 5.' };
  const notes = [];
  if (test.minExpected < 5 && !(test.table.length === 2 && test.table[0].length === 2)) notes.push('Some expected cell counts are below five; the chi-square approximation may be unreliable. Consider combining substantively similar categories or a suitable exact/Monte Carlo method.');
  if (sub.length < rows.length) notes.push(`${rows.length - sub.length} incomplete row(s) excluded.`);
  const academic = test.method.includes('Fisher') ? `Fisher's exact test was used to assess the association between ${varA} and ${varB} in a 2×2 table, p ${formatP(test.p)}. Cramér's V was ${format(result.effectSize)}.` : `${test.method} was used to assess the association between ${varA} and ${varB}, χ² = ${format(result.statistic)}, df = ${result.df}, p ${formatP(test.p)}. The estimated Cramér's V was ${format(result.effectSize)}.`;
  return { kind: 'categorical', title: 'Categorical association', varA, varB, n: sub.length, test, notes, academic, plain: `This analysis checks whether the distribution of ${varB} differs across categories of ${varA}. ${test.p < .05 ? 'The evidence suggests an association in this sample.' : 'The analysis did not find statistically significant evidence of an association.'} Association does not imply causation.` };
}
export function format(x, digits = 3) { return Number.isFinite(x) ? Number(x).toFixed(digits) : 'not available'; }
export function formatP(p) { return !Number.isFinite(p) ? 'not available' : p < .001 ? '< .001' : `= ${p.toFixed(3)}`; }
