import test from 'node:test';
import assert from 'node:assert/strict';
import { mean, variance, median, quantile, chiSquareP, tTwoSidedP, fUpperP } from '../src/stats/math.js';
import { welchTTest, pooledTTest, mannWhitney, oneWayAnova, kruskalWallis, pearson, spearman, chiSquareIndependence, fisherExact2x2, brownForsythe } from '../src/stats/tests.js';
import { profileDataset, getHealthWarnings } from '../src/data/profiler.js';
import { cleanRows } from '../src/data/cleaning.js';
import { runGroupComparison, runCorrelations, runRegression, runCategorical } from '../src/stats/analysis.js';

test('basic descriptive functions match known values', () => {
  assert.equal(mean([1, 2, 3, 4]), 2.5);
  assert.equal(variance([1, 2, 3, 4]), 1.6666666666666667);
  assert.equal(median([9, 1, 3, 5]), 4);
  assert.equal(quantile([1, 2, 3, 4], .25), 1.75);
});

test('distribution tails give sensible reference values', () => {
  assert.ok(Math.abs(tTwoSidedP(0, 10) - 1) < 1e-10);
  assert.ok(Math.abs(chiSquareP(0, 2) - 1) < 1e-10);
  assert.ok(Math.abs(fUpperP(0, 2, 20) - 1) < 1e-10);
  assert.ok(Math.abs(chiSquareP(5.991464547, 2) - .05) < .001);
});

test('Welch and pooled t tests detect a strong separated-sample difference', () => {
  const a = [1, 2, 3, 4, 5], b = [8, 9, 10, 11, 12];
  const welch = welchTTest(a, b), pooled = pooledTTest(a, b);
  assert.ok(welch.p < .001);
  assert.ok(pooled.p < .001);
  assert.equal(welch.df, 8);
});

test('Mann–Whitney returns bounded p value and U statistic', () => {
  const r = mannWhitney([1, 2, 3], [4, 5, 6]);
  assert.equal(r.statistic, 0);
  assert.ok(r.p >= 0 && r.p <= 1);
});

test('one-way ANOVA and Kruskal–Wallis handle three groups', () => {
  const groups = [[1, 2, 2, 3], [5, 6, 6, 7], [9, 10, 10, 11]];
  assert.ok(oneWayAnova(groups).p < .001);
  assert.ok(kruskalWallis(groups).p < .01);
  assert.ok(Number.isFinite(brownForsythe(groups).p));
});

test('Pearson and Spearman capture positive monotonic association', () => {
  assert.ok(pearson([1, 2, 3, 4], [2, 4, 6, 8]).coefficient > .999);
  assert.ok(spearman([1, 2, 3, 4], [8, 6, 4, 2]).coefficient < -.999);
});

test('chi-square and Fisher exact produce bounded p values', () => {
  const chi = chiSquareIndependence(['A','A','B','B','A','B'], ['Y','Y','N','N','Y','N']);
  const fish = fisherExact2x2([[8, 2], [1, 9]]);
  assert.ok(chi.p >= 0 && chi.p <= 1);
  assert.ok(fish.p >= 0 && fish.p <= 1);
  assert.equal(chi.table.length, 2);
});

test('dataset profiling identifies numeric/category and quality flags', () => {
  const rows = [{ age: 20, group: 'A' }, { age: 21, group: 'B' }, { age: 100, group: 'A' }, { age: null, group: 'B' }];
  const p = profileDataset(rows);
  assert.equal(p.columnCount, 2);
  assert.equal(p.variables[0].type, 'numeric');
  assert.equal(p.variables[1].type, 'categorical');
  assert.equal(p.variables[0].missing, 1);
  assert.ok(getHealthWarnings(p).length > 0);
});

test('cleaning removes empty and exact duplicate records', () => {
  const res = cleanRows([{ a: 1 }, { a: 1 }, { a: null }, { a: 2 }]);
  assert.equal(res.rows.length, 2);
  assert.equal(res.emptyRemoved, 1);
  assert.equal(res.duplicatesRemoved, 1);
});

test('multi-group and correlation workflows use multiple variables', () => {
  const rows = [
    { group: 'A', score: 1, hours: 1, attendance: 50 }, { group: 'A', score: 2, hours: 2, attendance: 55 }, { group: 'A', score: 3, hours: 3, attendance: 60 },
    { group: 'B', score: 5, hours: 4, attendance: 70 }, { group: 'B', score: 6, hours: 5, attendance: 75 }, { group: 'B', score: 7, hours: 6, attendance: 80 },
    { group: 'C', score: 9, hours: 7, attendance: 90 }, { group: 'C', score: 10, hours: 8, attendance: 95 }, { group: 'C', score: 11, hours: 9, attendance: 99 }
  ];
  const groupResult = runGroupComparison(rows, 'score', 'group');
  const corr = runCorrelations(rows, ['score', 'hours', 'attendance']);
  assert.equal(groupResult.groupSummaries.length, 3);
  assert.equal(groupResult.pairwise.length, 3);
  assert.equal(corr.correlations.length, 3);
});

test('multiple regression accepts several predictors and returns coefficients', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ y: 5 + 2 * i + 3 * (i % 2), x1: i, x2: i % 2, area: i % 3 === 0 ? 'North' : 'South' }));
  const r = runRegression(rows, 'y', ['x1', 'x2']);
  assert.equal(r.coefficients.length, 3);
  assert.ok(r.r2 > .95);
});

test('regression honours categorical overrides for numeric category codes', () => {
  const rows = Array.from({ length: 30 }, (_, i) => {
    const region = (i % 3) + 1;
    const regionEffect = region === 1 ? 0 : region === 2 ? 4 : 10;
    return { y: 10 + 2 * i + regionEffect, x: i, region };
  });
  const result = runRegression(rows, 'y', ['x', 'region'], { x: 'numeric', region: 'categorical' });
  const terms = result.coefficients.map(c => c.term);
  assert.ok(terms.includes('region = 2'));
  assert.ok(terms.includes('region = 3'));
});

test('categorical workflow switches to Fisher for sparse 2x2 tables', () => {
  const rows = [
    ...Array.from({ length: 8 }, () => ({ a: 'A', b: 'Yes' })),
    ...Array.from({ length: 2 }, () => ({ a: 'A', b: 'No' })),
    ...Array.from({ length: 1 }, () => ({ a: 'B', b: 'Yes' })),
    ...Array.from({ length: 9 }, () => ({ a: 'B', b: 'No' }))
  ];
  const r = runCategorical(rows, 'a', 'b');
  assert.match(r.test.method, /Fisher/);
});
