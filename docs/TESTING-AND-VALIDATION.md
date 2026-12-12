# Testing and Validation Guide

## Tests included

Run:

```bash
npm test
```

The test suite uses Node's built-in test runner and checks:

1. Mean, sample variance, median and quartile calculations.
2. Selected reference values for the t, chi-square and F distribution tails.
3. Welch and pooled independent t tests.
4. Mann–Whitney U statistic and bounded p-value.
5. One-way ANOVA, Kruskal–Wallis and Brown–Forsythe routines.
6. Pearson and Spearman correlation.
7. Chi-square and Fisher exact p-values.
8. Numeric/categorical profiling and missingness warnings.
9. Removal of empty and exact duplicate rows.
10. Three-group comparisons, pairwise follow-ups and multi-column correlation.
11. Multiple regression with multiple predictors.
12. Automatic Fisher exact selection for a sparse 2×2 contingency table.
13. Multiple regression respects manual categorical overrides for numeric-coded categories.

## Production build test

Run:

```bash
npm run build
npm run preview
```

The build command should create a `dist` folder. The preview command serves that built folder locally. The GitHub Actions pipeline also runs the test and production build before deployment.

## Recommended validation against a trusted package

Before academic use, construct a small benchmark workbook where the correct results can be reproduced in R or another trusted package. Keep the benchmark dataset and the reference output together. Compare estimates, degrees of freedom, p-values and effect sizes, allowing for expected differences in approximation methods.

Suggested checks:

- Compare Welch/pooled t results with `t.test()` in R.
- Compare one-way ANOVA with `aov()` in R.
- Compare Kruskal–Wallis with `kruskal.test()` in R.
- Compare Pearson/Spearman correlation with `cor.test()` in R.
- Compare chi-square with `chisq.test()` and 2×2 sparse tables with `fisher.test()` in R.
- Compare multiple regression with `lm()` in R.

For Mann–Whitney, explicitly account for the fact that this app uses a normal approximation and R may use exact p-values when appropriate. Likewise, the normality screen in this app is Jarque–Bera, not Shapiro–Wilk. Do not expect the two procedures to return the same diagnostic.

## Browser and file-format tests

The 13 Node tests exercise the calculation functions. They do not test every browser file picker, PWA installation path or binary dataset format. Before release, manually test:

- CSV with quoted commas and missing values.
- A CSV larger than 5 MB to confirm that the Web Worker parser loads and reports errors correctly.
- XLSX with multiple worksheets (the first worksheet should be read).
- JSON array-of-objects format.
- At least one `.dta`, `.sav`, `.por`, `.sas7bdat` and `.xpt` file if these formats matter to your users.
- An uncompressed or Snappy Parquet file.
- PDF/DOCX report download in Chrome and Edge.
- Narrow mobile screen and desktop layout.
- First online visit, service-worker activation and offline reload.

Do not use real sensitive datasets as fixtures in the public GitHub repository. Use synthetic or anonymised test data only.
