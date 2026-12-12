# Statistical Methods, Decision Rules and Limitations

This document describes what the current source code actually computes. It is not a general textbook and it deliberately distinguishes implemented procedures from methods that are not implemented.

## 1. Descriptive statistics

For numeric columns, the app calculates the non-missing sample size, mean, sample standard deviation, median, minimum, first quartile, third quartile, interquartile range and maximum. For categorical columns, it calculates non-missing count, number of levels, frequency and percentage per category. Optional grouped summaries are available for numeric columns by one categorical grouping variable.

Quartiles use linear interpolation between ordered observations. The IQR outlier screen flags values below Q1 − 1.5×IQR or above Q3 + 1.5×IQR. These are potential outliers, not proof of data errors.

## 2. Data-quality screening

- Missing values: displayed by variable and used for health warnings.
- Small sample: a general warning appears if the dataset has fewer than 30 rows. This is not a universal sample-size rule for every analysis.
- Outliers: IQR screen; no automatic deletion.
- Numeric type: at least 95% of non-empty values must be convertible to numbers; users can manually change numeric-coded categories to categorical or date-like columns to date.
- Date-like: ISO-style date strings are heuristically identified.
- Cleaning command: removes fully empty rows and exact duplicate object rows. It does not impute values or modify partially missing rows.

## 3. Assumption screening

### Normality: Jarque–Bera approximation

For each group, the implementation calculates sample skewness and kurtosis and then the Jarque–Bera statistic:

`JB = n / 6 × [skewness² + (kurtosis − 3)² / 4]`.

The p-value is compared to a chi-square distribution with 2 degrees of freedom. Samples with fewer than 8 observations are not assessed. This is **not the Shapiro–Wilk test**. It is a screening diagnostic and should be supplemented with Q–Q plots, histograms, residual diagnostics and subject-matter reasoning.

### Equal variance: Brown–Forsythe screen

The app calculates absolute deviations from each group's median and applies a one-way ANOVA to those deviations. It is a median-centred Levene-type test, not a guarantee that variances are identical.

## 4. Two independent groups

- Independent pooled t-test: assumes independent observations and a common within-group variance.
- Welch independent t-test: does not require equal population variances.
- Mann–Whitney U: rank-based comparison. Its current p-value is a large-sample normal approximation with a tie correction and continuity adjustment. It is not an exact test. It tests distributions/ranks; interpreting it purely as a median difference requires additional assumptions about distribution shape.

Automatic heuristic:

1. If any group normality-screen p-value is below 0.05, select Mann–Whitney U.
2. Otherwise, if the Brown–Forsythe p-value is below 0.05, select Welch's t-test.
3. Otherwise, select the pooled independent t-test.

If a group has fewer than eight observations, its normality screen returns “not assessed”, and the current automatic heuristic selects the rank-based method. This conservative coding rule is not a universal statistical recommendation; inspect small samples carefully.

## 5. Three or more independent groups

- One-way ANOVA: classical F test of equal group means under the equal-variance model.
- Kruskal–Wallis: rank-based comparison of groups with tie correction and chi-square approximation.

Automatic heuristic:

1. If any group's normality screen is below 0.05 or the Brown–Forsythe screen is below 0.05, select Kruskal–Wallis.
2. Otherwise, select classical one-way ANOVA.

For three or more groups the app additionally calculates all pairwise Welch t comparisons and adjusts p-values with the Holm step-down procedure. These pairwise comparisons are not Tukey HSD and are not a substitute for a pre-specified contrast plan. The classical ANOVA plus pairwise Welch follow-ups should be interpreted as an exploratory workflow unless the design justifies it.

No Welch ANOVA, repeated-measures ANOVA or factorial/two-way ANOVA is implemented.

## 6. Correlation matrix

For up to 12 selected numeric variables, the app computes all unique pairs:

- Pearson product-moment correlation for linear association.
- Spearman rank correlation, computed as Pearson correlation on average ranks.

The coefficient for each pair uses pairwise complete observations. The Pearson p-value uses the usual t transformation with `n − 2` degrees of freedom. Spearman's p-value uses the same t approximation applied to ranks. Very small samples and many pairwise tests need extra caution; the current app does not apply a family-wise or false-discovery-rate correction across the whole matrix.

Correlation does not establish causation. Confounding, reverse direction and selection bias can create misleading associations.

## 7. Multiple linear regression

The app fits ordinary least squares for one numeric outcome and multiple predictors. Numeric predictors enter as numeric terms. Categorical predictors are dummy-coded with the first sorted category as the reference. The output contains coefficients, conventional standard errors, t statistics, two-sided p-values, conventional 95% coefficient intervals, R-squared, adjusted R-squared, an overall F statistic and RMSE.

The implementation uses normal-equation matrix calculations and detects a singular matrix. CSV/TXT files of 5 MB or larger use a Web Worker to reduce interface blocking during parsing; the other file-format imports currently run on the main browser thread. It is suitable for small-to-moderate teaching datasets, not very high-dimensional modelling. It does not currently provide residual plots/tests, robust/clustered standard errors, variance inflation factors, influential-point diagnostics, polynomial terms, interactions, regularisation or multiple imputation. Numeric-coded categorical predictors may be misclassified as continuous; recode them as text/category values before fitting the model when appropriate.

## 8. Categorical association

The app calculates a contingency table, Pearson chi-square statistic, degrees of freedom, expected counts and Cramér's V. When the table is 2×2 and at least one expected count is below five, it reports the two-sided Fisher exact p-value. For larger sparse tables, it displays a warning rather than pretending to run an exact multi-way test.

## 9. Missing observations

Each analysis excludes rows that lack one or more selected variables. Correlation uses pairwise complete observations, so `n` can differ by pair. This is not imputation. Complete-case analysis may be biased if missingness is systematic. The report should state the missing-data approach and researchers should investigate missingness before choosing it.

## 10. Interpretation and p-values

The templates use the computed values and the 0.05 significance convention. A p-value is not the probability that the null hypothesis is true and does not measure the practical importance of an effect. Report the effect estimate, uncertainty, design, sample size and limitations. Do not translate a non-significant result into proof that there is no effect.

## 11. Further features not implemented in this build

- Exact Shapiro–Wilk implementation.
- Welch ANOVA and Tukey HSD.
- Paired t-test and Wilcoxon signed-rank test.
- Two-way/factorial ANOVA, mixed-effects models and repeated-measures analysis.
- Logistic regression, Poisson/negative-binomial regression, survival analysis and generalized linear models.
- Multi-way log-linear and Fisher-Freeman-Halton exact tests.
- Survey weights, stratification/clustered sampling and complex survey variance estimation.
- Robust regression, robust/clustered standard errors, VIF and formal residual/influence diagnostics.
- Time-series analysis, PCA/factor analysis, multiple imputation and causal inference.

The source summary described some of these as later phases. They remain future work and are not hidden behind buttons in this build.
