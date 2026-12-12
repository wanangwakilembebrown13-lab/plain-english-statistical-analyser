# Build and validation status

**Package:** Plain-English Statistical Analyser PWA v2.0  
**Prepared:** 12 December 2026

## Checks completed in the project-generation environment

- `npm test`: **13 tests passed, 0 failed**.
- `node --check` syntax validation: passed for the app entry point, source modules, statistical modules, worker and test files.
- The tests cover descriptive functions, selected distribution reference values, two-group and multi-group tests, Pearson/Spearman correlation, chi-square/Fisher, data profiling, cleaning, multi-variable analysis, OLS with several predictors, and numeric-coded categorical predictor handling.

## Check not completed

A full Vite production build was **not verified here**. Installing npm dependencies repeatedly timed out while contacting the npm package registry, and `node_modules` was therefore not available. No pre-built `dist/` directory is included in this source archive.

This does not mean the build has failed; it means it has not been run in this environment. On a computer with registry access, run:

```bash
npm install
npm test
npm run build
npm run preview
```

The included GitHub Actions workflow runs `npm install`, `npm test` and `npm run build` on pushes to `main`, then deploys the resulting `dist/` folder to GitHub Pages. Check the Actions log and the Pages URL before treating deployment as complete.

## Validation still recommended before research use

- Manually test imports for each file type that matters to your project.
- Compare results with R, Stata, SPSS, jamovi or SciPy on a documented reference dataset.
- Test the large-CSV Worker with a file larger than 5 MB.
- Test PDF/DOCX exports in current Chrome and Edge.
- Test PWA installation, offline reload and the repository subpath on GitHub Pages.
- Review the statistical limitations guide. Unit tests are necessary but do not establish that every method is suitable for every study design.
