# Beginner Windows Guide

## What this project is

This folder contains the source code of a website-style application. It is a Progressive Web App (PWA), meaning a browser can install it like an app and its service worker can cache the application files for offline use after the first visit.

The application does not need a Python installation. It uses JavaScript and Node.js for development/build tools.

## The five commands to learn

| Command | What it does |
|---|---|
| `node --version` | Checks Node.js is installed. |
| `npm install` | Downloads the packages listed in `package.json`. |
| `npm test` | Runs the statistical-engine tests. |
| `npm run dev` | Starts the local development website. |
| `npm run build` | Builds the final static website into `dist/`. |

## A typical first session

1. Install Node.js 22.12 or later in the Node 22 line.
2. Extract the project ZIP.
3. Open Command Prompt in the project folder.
4. Run `npm install`.
5. Run `npm test` and check for 13 passing tests.
6. Run `npm run dev`.
7. Open the URL Vite prints, usually `http://127.0.0.1:5173/`.
8. Click **Load sample data** and try each analysis tab.
9. Press `Ctrl+C` in Command Prompt to stop the development server.

## Where to change things

- `index.html`: the main page structure and user-facing labels.
- `src/styles.css`: colours, layout, spacing and mobile responsiveness.
- `src/main.js`: screen events, workflow orchestration, result display and export buttons.
- `src/data/profiler.js`: variable types, missing values and outlier profiling.
- `src/stats/math.js`: distribution functions, matrix helpers and numerical functions.
- `src/stats/tests.js`: two-group, multi-group, correlation and categorical test routines.
- `src/stats/regression.js`: OLS multiple regression.
- `src/stats/analysis.js`: analysis workflows, selection logic and interpretation text.
- `src/core/fileLoader.js`: supported file readers and file-size routing.
- `src/workers/csvParser.worker.js`: parses CSV/TXT files of 5 MB or larger away from the main browser interface.
- `vite.config.js`: Vite build and GitHub Pages path/PWA settings.
- `.github/workflows/deploy.yml`: automatic GitHub Actions test and deploy sequence.

## Important statistics habit

Never choose a statistical test only because software selected it. First identify your study design, response variable, predictor/grouping variables, measurement scales, independence/paired structure, sampling method, sample size, missing-data pattern and research question. Use the app's selection as a suggestion, then validate the method and result in a trusted statistics package.
