import Papa from 'papaparse';
import { loadDataFile } from './core/fileLoader.js';
import { profileDataset, getHealthWarnings } from './data/profiler.js';
import { cleanRows } from './data/cleaning.js';
import { runDescriptive, runGroupComparison, runCorrelations, runRegression, runCategorical, format, formatP } from './stats/analysis.js';
import './styles.css';

const $ = (selector) => document.querySelector(selector);
const state = { rows: [], fileName: '', profile: null, warnings: [], typeOverrides: {}, mode: 'descriptive', result: null, reportMode: 'academic', chart: null };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const numericVars = () => state.profile?.variables.filter(v => v.type === 'numeric').map(v => v.name) ?? [];
const categoricalVars = () => state.profile?.variables.filter(v => v.type === 'categorical').map(v => v.name) ?? [];
const allVars = () => state.profile?.variables.map(v => v.name) ?? [];
function toast(message, type = 'info') {
  const el = $('#toast'); el.textContent = message; el.className = `toast show ${type}`;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { el.className = 'toast'; }, 4000);
}
function setLoadMessage(message, error = false) { const el = $('#loadMessage'); el.textContent = message; el.className = `load-message ${error ? 'error' : ''}`; }
function selectHtml(id, vars, selected = '', placeholder = 'Choose a variable') {
  return `<label class="field"><span>${esc(id)}</span><select id="${id.replace(/[^a-z0-9]/gi, '')}"><option value="">${placeholder}</option>${vars.map(v => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
}
function refreshProfile() {
  state.profile = profileDataset(state.rows);
  for (const v of state.profile.variables) {
    if (state.typeOverrides[v.name]) v.type = state.typeOverrides[v.name];
    if (v.type !== 'numeric') v.outliers = 0;
  }
  state.warnings = getHealthWarnings(state.profile);
}
function renderOverview() {
  $('#workspace').classList.remove('hidden');
  $('#datasetName').textContent = state.fileName;
  $('#datasetMeta').textContent = `${state.rows.length.toLocaleString()} rows · ${state.profile.columnCount} columns · ${state.profile.variables.filter(v => v.type === 'numeric').length} numeric · ${state.profile.variables.filter(v => v.type === 'categorical').length} categorical`;
  $('#overviewCards').innerHTML = [
    ['Records', state.rows.length.toLocaleString(), 'Rows in memory'],
    ['Variables', state.profile.columnCount, 'Columns detected'],
    ['Missing cells', state.profile.variables.reduce((s, v) => s + v.missing, 0).toLocaleString(), 'Across all columns'],
    ['Potential outliers', state.profile.variables.reduce((s, v) => s + v.outliers, 0).toLocaleString(), '1.5 × IQR screening']
  ].map(([label, value, sub]) => `<div class="metric-card"><span>${label}</span><strong>${value}</strong><small>${sub}</small></div>`).join('');
  $('#healthWarnings').innerHTML = state.warnings.length ? state.warnings.map(w => `<div class="health-item ${w.level}"><span class="health-mark">${w.level === 'danger' ? '!' : w.level === 'warning' ? '⚠' : 'i'}</span><div><strong>${esc(w.title)}</strong><p>${esc(w.message)}</p></div></div>`).join('') : '<div class="health-ok">✓ No basic data-quality warnings were detected. This does not confirm that the dataset is suitable for every analysis.</div>';
  const previewRows = state.rows.slice(0, 8), cols = allVars();
  $('#previewCount').textContent = `Showing ${previewRows.length} of ${state.rows.length}`;
  $('#previewTable').innerHTML = `<thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${previewRows.map(r => `<tr>${cols.map(c => `<td>${esc(r[c] instanceof Date ? r[c].toISOString() : r[c])}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('#profileTable').innerHTML = `<thead><tr><th>Variable</th><th>Type (editable)</th><th>Missing</th><th>Unique</th><th>Outliers</th></tr></thead><tbody>${state.profile.variables.map(v => `<tr><td><strong>${esc(v.name)}</strong></td><td><select class="type-override" data-variable="${esc(v.name)}" aria-label="Set data type for ${esc(v.name)}"><option value="numeric" ${v.type === 'numeric' ? 'selected' : ''}>Numeric</option><option value="categorical" ${v.type === 'categorical' ? 'selected' : ''}>Categorical</option><option value="date" ${v.type === 'date' ? 'selected' : ''}>Date-like</option></select></td><td>${v.missing}</td><td>${v.unique}</td><td>${v.outliers || '—'}</td></tr>`).join('')}</tbody>`;
  renderAnalysisControls();
}
function checkboxOptions(id, vars, selected = []) {
  return `<fieldset class="choice-field"><legend>${esc(id)}</legend><div class="choice-grid">${vars.map((v, i) => `<label class="check-choice"><input type="checkbox" name="${id}" value="${esc(v)}" ${selected.includes(v) ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div></fieldset>`;
}
function renderAnalysisControls() {
  const nums = numericVars(), cats = categoricalVars();
  const firstNum = nums[0] ?? '', firstCat = cats[0] ?? '';
  let html = '';
  if (state.mode === 'descriptive') {
    html = `<div class="control-grid">${selectHtml('Optional grouping variable', cats, '', 'No grouping')}</div><p class="control-help">Summarises every column. Choose a categorical variable to add group-level numeric summaries.</p>`;
    $('#analysisHint').textContent = 'A complete descriptive summary for all columns.';
  } else if (state.mode === 'groups') {
    html = `<div class="control-grid">${selectHtml('Numeric outcome', nums, firstNum)}${selectHtml('Grouping variable (2 or more groups)', cats, firstCat)}</div><div class="control-grid">${selectHtml('Test selection', ['automatic', 'welch', 'mann-whitney', 'kruskal'], 'automatic')}</div><p class="control-help">Two groups: pooled t, Welch t or Mann–Whitney U. Three or more groups: one-way ANOVA or Kruskal–Wallis, with Holm-adjusted pairwise Welch follow-ups.</p>`;
    $('#analysisHint').textContent = 'Choose one numeric outcome and one categorical grouping variable.';
  } else if (state.mode === 'correlation') {
    html = `${checkboxOptions('Numeric variables (choose at least 2)', nums, nums.slice(0, Math.min(4, nums.length)))}<div class="control-grid">${selectHtml('Correlation method', ['pearson', 'spearman'], 'pearson')}</div><p class="control-help">Builds every pairwise correlation among the selected columns (up to 12). Pairwise complete observations are used.</p>`;
    $('#analysisHint').textContent = 'Explore relationships among several numeric variables at once.';
  } else if (state.mode === 'regression') {
    html = `<div class="control-grid">${selectHtml('Numeric outcome', nums, nums[0] ?? '')}</div>${checkboxOptions('Predictor variables (choose one or more)', [...nums.filter(v => v !== nums[0]), ...cats], nums.filter(v => v !== nums[0]).slice(0, 2))}<p class="control-help">Fits ordinary least squares. Categorical predictors are dummy-coded (first category is the reference). Use a pre-planned model and inspect residuals/collinearity in a dedicated statistics package before publication.</p>`;
    $('#analysisHint').textContent = 'Model one numeric outcome using multiple numeric and/or categorical predictors.';
  } else {
    html = `<div class="control-grid">${selectHtml('First categorical variable', cats, firstCat)}${selectHtml('Second categorical variable', cats, cats[1] ?? firstCat)}</div><p class="control-help">Uses Pearson chi-square. When a 2×2 table has small expected counts, Fisher’s exact test is used. For larger sparse tables the warning remains.</p>`;
    $('#analysisHint').textContent = 'Test whether two categorical variables are associated.';
  }
  $('#analysisControls').innerHTML = html;
}
function readSelectedCheckboxes(name) { return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(el => el.value); }
function valueFor(label) { const id = label.replace(/[^a-z0-9]/gi, ''); return $(`#${id}`)?.value ?? ''; }
function runCurrentAnalysis() {
  if (!state.rows.length) return;
  let result;
  try {
    if (state.mode === 'descriptive') result = runDescriptive(state.rows, state.profile, valueFor('Optional grouping variable'));
    else if (state.mode === 'groups') result = runGroupComparison(state.rows, valueFor('Numeric outcome'), valueFor('Grouping variable (2 or more groups)'), valueFor('Test selection'));
    else if (state.mode === 'correlation') result = runCorrelations(state.rows, readSelectedCheckboxes('Numeric variables (choose at least 2)'), valueFor('Correlation method'));
    else if (state.mode === 'regression') result = runRegression(state.rows, valueFor('Numeric outcome'), readSelectedCheckboxes('Predictor variables (choose one or more)'), Object.fromEntries(state.profile.variables.map(v => [v.name, v.type])));
    else result = runCategorical(state.rows, valueFor('First categorical variable'), valueFor('Second categorical variable'));
    state.result = result; state.reportMode = 'academic'; renderResults();
    $('#resultsPanel').classList.remove('hidden'); $('#resultsPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) { toast(error.message || 'The analysis could not be completed.', 'error'); }
}
function htmlTable(headers, rows) {
  return `<div class="table-scroll"><table class="data-table result-table"><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function renderResults() {
  const r = state.result; if (!r) return;
  $('#interpretation').innerHTML = `<div class="interpretation-label">${state.reportMode === 'academic' ? 'ACADEMIC SUMMARY' : 'PLAIN-ENGLISH TAKEAWAY'}</div><p>${esc(state.reportMode === 'academic' ? r.academic : r.plain)}</p>`;
  let html = '';
  if (r.kind === 'descriptive') {
    const rows = r.summary.map(s => s.type === 'numeric' ? [s.variable, 'Numeric', s.n, s.missing, format(s.mean), format(s.sd), format(s.median), `${format(s.min)} – ${format(s.max)}`] : [s.variable, 'Categorical', s.n, s.missing, `${s.levels} levels`, '—', '—', '—']);
    html += htmlTable(['Variable', 'Type', 'N', 'Missing', 'Mean / levels', 'SD', 'Median', 'Range'], rows);
    for (const item of r.summary.filter(s => s.type !== 'numeric')) {
      html += `<h3>Category frequencies: ${esc(item.variable)}</h3>` + htmlTable(['Category', 'Count', 'Percent'], item.frequencies.map(f => [f.category, f.count, `${f.percent.toFixed(1)}%`]));
    }
    if (r.grouped) html += `<h3>Grouped summaries by ${esc(r.groupBy)}</h3>` + htmlTable(['Group', 'N', 'Variable', 'Mean', 'SD', 'Median'], r.grouped.flatMap(g => g.numeric.map(v => [g.group, g.n, v.variable, format(v.mean), format(v.sd), format(v.median)])));
  } else if (r.kind === 'groups') {
    html += `<div class="result-kpis"><div><span>Method</span><strong>${esc(r.test.method)}</strong></div><div><span>Test statistic</span><strong>${format(r.test.statistic)}</strong></div><div><span>p-value</span><strong>${formatP(r.test.p)}</strong></div><div><span>Effect size</span><strong>${format(r.test.effectSize)}</strong></div></div>`;
    html += '<h3>Group summaries</h3>' + htmlTable(['Group', 'N', 'Mean', 'SD', 'Median'], r.groupSummaries.map(g => [g.label, g.n, format(g.mean), format(g.sd), format(g.median)]));
    html += '<h3>Assumption screens</h3>' + htmlTable(['Screen', 'Statistic', 'p-value', 'Interpretation'], [...r.normality.map(v => [`Normality · ${v.group}`, format(v.statistic), formatP(v.p), v.label]), ['Brown–Forsythe variance', format(r.varianceTest.statistic), formatP(r.varianceTest.p), 'Median-based equal-variance screen']]);
    if (r.pairwise.length) html += '<h3>Pairwise follow-up comparisons (Holm-adjusted)</h3>' + htmlTable(['Group A', 'Group B', 'Mean difference', 't', 'df', 'Raw p', 'Holm p'], r.pairwise.map(p => [p.groupA, p.groupB, format(p.difference), format(p.statistic), format(p.df), formatP(p.p), formatP(p.pAdjusted)]));
    if (r.notes.length) html += `<div class="result-notes">${r.notes.map(n => `<p>⚠ ${esc(n)}</p>`).join('')}</div>`;
    html += `<div class="chart-wrap"><canvas id="analysisChart" aria-label="Group means chart"></canvas></div>`;
  } else if (r.kind === 'correlation') {
    html += htmlTable(['Variable A', 'Variable B', 'Coefficient', 'Statistic', 'df', 'p-value', 'N'], r.correlations.map(c => [c.variableA, c.variableB, format(c.coefficient, 4), format(c.statistic), c.df, formatP(c.p), c.n]));
    html += '<p class="result-disclaimer">Correlation coefficients describe association. They do not demonstrate cause and effect. Pairwise sample sizes can differ where observations are missing.</p>';
  } else if (r.kind === 'regression') {
    html += `<div class="result-kpis"><div><span>R-squared</span><strong>${format(r.r2)}</strong></div><div><span>Adjusted R-squared</span><strong>${format(r.adjR2)}</strong></div><div><span>Model F</span><strong>${format(r.F)}</strong></div><div><span>Model p</span><strong>${formatP(r.modelP)}</strong></div><div><span>Complete cases</span><strong>${r.n}</strong></div></div>`;
    html += '<h3>Regression coefficients</h3>' + htmlTable(['Term', 'Estimate', 'Std. error', 't', 'p-value', '95% CI lower', '95% CI upper'], r.coefficients.map(c => [c.term, format(c.estimate), format(c.stdError), format(c.t), formatP(c.p), format(c.ciLow), format(c.ciHigh)]));
    if (r.warnings.length) html += `<div class="result-notes">${r.warnings.map(n => `<p>⚠ ${esc(n)}</p>`).join('')}</div>`;
    html += '<p class="result-disclaimer">The current build reports OLS estimates but does not yet provide a full residual-diagnostics suite, robust standard errors, or variance-inflation factors. Check these in R/Stata before publication.</p>';
    html += `<div class="chart-wrap"><canvas id="analysisChart" aria-label="Regression coefficient chart"></canvas></div>`;
  } else if (r.kind === 'categorical') {
    html += `<div class="result-kpis"><div><span>Method</span><strong>${esc(r.test.method)}</strong></div><div><span>Statistic</span><strong>${format(r.test.statistic)}</strong></div><div><span>p-value</span><strong>${formatP(r.test.p)}</strong></div><div><span>Cramér's V</span><strong>${format(r.test.effectSize)}</strong></div></div>`;
    html += '<h3>Observed contingency table</h3>' + htmlTable(['Category', ...r.test.columnLabels, 'Total'], r.test.table.map((row, i) => [r.test.rowLabels[i], ...row, row.reduce((a, b) => a + b, 0)]));
    if (r.test.alternative) html += `<div class="health-item info"><span class="health-mark">i</span><p>${esc(r.test.alternative)}</p></div>`;
    if (r.notes.length) html += `<div class="result-notes">${r.notes.map(n => `<p>⚠ ${esc(n)}</p>`).join('')}</div>`;
  }
  $('#resultDetails').innerHTML = html;
  $('#mathExplanation').textContent = r.math || `Method: ${r.method}. Missing observations are excluded from analyses of the selected variables. Descriptive summaries use non-missing observations.`;
  renderChart(r);
}
async function renderChart(r) {
  if (state.chart) { state.chart.destroy(); state.chart = null; }
  const canvas = $('#analysisChart'); if (!canvas) return;
  try {
    const { default: Chart } = await import('chart.js/auto');
    if (r.kind === 'groups') {
      state.chart = new Chart(canvas, { type: 'bar', data: { labels: r.groupSummaries.map(g => g.label), datasets: [{ label: `Mean ${r.outcome}`, data: r.groupSummaries.map(g => g.mean) }] }, options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: false } } } });
    } else if (r.kind === 'regression') {
      state.chart = new Chart(canvas, { type: 'bar', data: { labels: r.coefficients.filter(c => c.term !== 'Intercept').map(c => c.term), datasets: [{ label: 'Coefficient estimate', data: r.coefficients.filter(c => c.term !== 'Intercept').map(c => c.estimate) }] }, options: { responsive: true, plugins: { legend: { display: false } } } });
    }
  } catch { /* Charts are optional; tables remain available. */ }
}
function downloadBlob(blob, filename) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url); }
function dataCsv() { return Papa.unparse(state.rows, { escapeFormulae: true }); }
function exportDataCsv() { downloadBlob(new Blob([dataCsv()], { type: 'text/csv;charset=utf-8' }), 'cleaned-data.csv'); }
async function exportDataXlsx() {
  const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(state.rows), 'Cleaned data'); XLSX.writeFile(wb, 'cleaned-data.xlsx');
}
async function exportResultsXlsx() {
  const XLSX = await import('xlsx'); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resultRowsForCsv()), 'Analysis results'); XLSX.writeFile(wb, 'analysis-results.xlsx');
}
function resultRowsForCsv() {
  const r = state.result;
  if (r.kind === 'correlation') return r.correlations;
  if (r.kind === 'regression') return r.coefficients;
  if (r.kind === 'groups') return r.pairwise.length ? r.pairwise : r.groupSummaries;
  if (r.kind === 'categorical') return r.test.table.flatMap((row, i) => row.map((count, j) => ({ rowCategory: r.test.rowLabels[i], columnCategory: r.test.columnLabels[j], observed: count })));
  return r.summary;
}
function exportResultsCsv() { downloadBlob(new Blob([Papa.unparse(resultRowsForCsv(), { escapeFormulae: true })], { type: 'text/csv;charset=utf-8' }), 'analysis-results.csv'); }
function reportText() {
  const r = state.result; const intro = [`PLAIN-ENGLISH STATISTICAL ANALYSER`, `Dataset: ${state.fileName}`, `Rows: ${state.rows.length}`, `Analysis: ${r.title}`, '', state.reportMode === 'academic' ? r.academic : r.plain, '', 'STATISTICAL DETAILS', JSON.stringify(r, null, 2), '', 'DATA HEALTH WARNINGS', ...state.warnings.map(w => `${w.level.toUpperCase()}: ${w.title} — ${w.message}`), '', 'Limitations: Statistical software output must be reviewed against study design, assumptions, missing-data patterns and an independent trusted package before publication. This report is not a substitute for a statistician.']; return intro.join('\n');
}
async function exportPdf() {
  const { jsPDF } = await import('jspdf'); const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44, width = doc.internal.pageSize.getWidth() - margin * 2; let y = 50;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('Plain-English Statistical Analyser', margin, y); y += 26;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(`Dataset: ${state.fileName}  |  Rows: ${state.rows.length}  |  Date: ${new Date().toLocaleDateString()}`, margin, y); y += 25;
  const lines = reportText().split('\n');
  for (const line of lines) {
    const isHeading = /^[A-Z][A-Z\s:-]+$/.test(line) && line.length < 70;
    doc.setFont('helvetica', isHeading ? 'bold' : 'normal'); doc.setFontSize(isHeading ? 11 : 8.5);
    const wrapped = doc.splitTextToSize(line || ' ', width);
    if (y + wrapped.length * 11 > 790) { doc.addPage(); y = 48; }
    doc.text(wrapped, margin, y); y += wrapped.length * 11 + (isHeading ? 4 : 2);
  }
  doc.save('statistical-analysis-report.pdf');
}
async function exportDocx() {
  const { Document, Packer, Paragraph, HeadingLevel } = await import('docx');
  const text = reportText().split('\n');
  const children = [new Paragraph({ text: 'Plain-English Statistical Analyser', heading: HeadingLevel.TITLE })];
  text.slice(1).forEach(line => children.push(new Paragraph({ text: line || ' ' })));
  const doc = new Document({ sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc); downloadBlob(blob, 'statistical-analysis-report.docx');
}
async function handleFile(file) {
  if (!file) return;
  setLoadMessage(`Reading ${file.name} in this browser...`);
  try {
    const parsed = await loadDataFile(file); state.rows = parsed.rows; state.fileName = parsed.fileName; state.typeOverrides = {};
    refreshProfile(); state.result = null;
    $('#resultsPanel').classList.add('hidden'); renderOverview(); setLoadMessage(`Loaded ${parsed.fileName} successfully.`); toast('Dataset loaded successfully.', 'success');
  } catch (error) { setLoadMessage(error.message, true); toast(error.message, 'error'); }
}
function clearDataset() {
  state.rows = []; state.fileName = ''; state.profile = null; state.warnings = []; state.typeOverrides = {}; state.result = null;
  $('#workspace').classList.add('hidden'); $('#resultsPanel').classList.add('hidden'); $('#fileInput').value = ''; setLoadMessage('Dataset cleared from this application session.');
}
function loadSample() {
  const sample = [
    { id: 1, district: 'North', sex: 'Female', age: 22, study_hours: 2, attendance: 78, score: 58, passed: 'No' },
    { id: 2, district: 'North', sex: 'Male', age: 24, study_hours: 5, attendance: 91, score: 76, passed: 'Yes' },
    { id: 3, district: 'Central', sex: 'Female', age: 21, study_hours: 4, attendance: 88, score: 72, passed: 'Yes' },
    { id: 4, district: 'South', sex: 'Male', age: 25, study_hours: 1, attendance: 60, score: 49, passed: 'No' },
    { id: 5, district: 'Central', sex: 'Male', age: 23, study_hours: 6, attendance: 95, score: 85, passed: 'Yes' },
    { id: 6, district: 'South', sex: 'Female', age: 20, study_hours: 3, attendance: 82, score: 66, passed: 'Yes' },
    { id: 7, district: 'North', sex: 'Female', age: 27, study_hours: 2, attendance: 71, score: 55, passed: 'No' },
    { id: 8, district: 'Central', sex: 'Male', age: 22, study_hours: 7, attendance: 98, score: 91, passed: 'Yes' },
    { id: 9, district: 'South', sex: 'Female', age: 26, study_hours: 4, attendance: 89, score: 73, passed: 'Yes' },
    { id: 10, district: 'North', sex: 'Male', age: 24, study_hours: 3, attendance: 80, score: 64, passed: 'Yes' },
    { id: 11, district: 'Central', sex: 'Female', age: 23, study_hours: 5, attendance: 93, score: 82, passed: 'Yes' },
    { id: 12, district: 'South', sex: 'Male', age: 28, study_hours: 1, attendance: 55, score: 42, passed: 'No' },
    { id: 13, district: 'North', sex: 'Female', age: 19, study_hours: 6, attendance: 96, score: 84, passed: 'Yes' },
    { id: 14, district: 'Central', sex: 'Male', age: 25, study_hours: 2, attendance: 73, score: 60, passed: 'No' },
    { id: 15, district: 'South', sex: 'Female', age: 22, study_hours: 5, attendance: 90, score: 79, passed: 'Yes' },
    { id: 16, district: 'North', sex: 'Male', age: 21, study_hours: 4, attendance: 85, score: 70, passed: 'Yes' },
    { id: 17, district: 'Central', sex: 'Female', age: 24, study_hours: 3, attendance: 81, score: 67, passed: 'Yes' },
    { id: 18, district: 'South', sex: 'Male', age: 26, study_hours: 2, attendance: 67, score: 53, passed: 'No' },
    { id: 19, district: 'North', sex: 'Female', age: 23, study_hours: 7, attendance: 99, score: 93, passed: 'Yes' },
    { id: 20, district: 'Central', sex: 'Male', age: 27, study_hours: 4, attendance: 86, score: 74, passed: 'Yes' },
    { id: 21, district: 'South', sex: 'Female', age: 25, study_hours: 6, attendance: 94, score: 87, passed: 'Yes' },
    { id: 22, district: 'North', sex: 'Male', age: 20, study_hours: 2, attendance: 69, score: 51, passed: 'No' },
    { id: 23, district: 'Central', sex: 'Female', age: 22, study_hours: 5, attendance: 92, score: 80, passed: 'Yes' },
    { id: 24, district: 'South', sex: 'Male', age: 29, study_hours: 3, attendance: 77, score: 63, passed: 'Yes' }
  ];
  state.rows = sample; state.fileName = 'sample-student-study-data.csv'; state.typeOverrides = {}; refreshProfile(); state.result = null; $('#resultsPanel').classList.add('hidden'); renderOverview(); toast('Sample dataset loaded.', 'success');
}

$('#fileInput').addEventListener('change', e => handleFile(e.target.files[0]));
$('#sampleButton').addEventListener('click', loadSample);
$('#dropZone').addEventListener('dragover', e => { e.preventDefault(); $('#dropZone').classList.add('drag-over'); });
$('#dropZone').addEventListener('dragleave', () => $('#dropZone').classList.remove('drag-over'));
$('#dropZone').addEventListener('drop', e => { e.preventDefault(); $('#dropZone').classList.remove('drag-over'); handleFile(e.dataTransfer.files[0]); });
$('#clearButton').addEventListener('click', clearDataset);
$('#cleanButton').addEventListener('click', () => {
  const cleaned = cleanRows(state.rows); state.rows = cleaned.rows; refreshProfile(); state.result = null; $('#resultsPanel').classList.add('hidden'); renderOverview(); toast(`Removed ${cleaned.emptyRemoved} empty and ${cleaned.duplicatesRemoved} duplicate row(s).`, 'success');
});
$('#exportCsvDataButton').addEventListener('click', exportDataCsv);
$('#exportXlsxDataButton').addEventListener('click', () => exportDataXlsx().catch(e => toast(e.message, 'error')));
$('#profileTable').addEventListener('change', e => {
  const control = e.target.closest('[data-variable]'); if (!control) return;
  state.typeOverrides[control.dataset.variable] = control.value; refreshProfile(); state.result = null; $('#resultsPanel').classList.add('hidden'); renderOverview();
  toast(`Updated ${control.dataset.variable} as ${control.value}.`, 'success');
});
$('#runAnalysisButton').addEventListener('click', runCurrentAnalysis);
$('#analysisPanel').addEventListener('click', e => {
  const tab = e.target.closest('[data-mode]'); if (!tab) return;
  state.mode = tab.dataset.mode; document.querySelectorAll('.analysis-tab').forEach(t => t.classList.toggle('active', t === tab)); renderAnalysisControls();
});
$('#resultsPanel').addEventListener('click', e => {
  const btn = e.target.closest('[data-report-mode]'); if (!btn) return;
  state.reportMode = btn.dataset.reportMode; document.querySelectorAll('.mode-button').forEach(b => b.classList.toggle('active', b === btn)); renderResults();
});
$('#pdfButton').addEventListener('click', () => exportPdf().catch(e => toast(e.message, 'error')));
$('#docxButton').addEventListener('click', () => exportDocx().catch(e => toast(e.message, 'error')));
$('#csvResultsButton').addEventListener('click', exportResultsCsv);
$('#xlsxResultsButton').addEventListener('click', () => exportResultsXlsx().catch(e => toast(e.message, 'error')));
window.addEventListener('online', () => toast('You are back online.', 'success'));
window.addEventListener('offline', () => toast('Offline mode: analyses continue to run in this browser.', 'info'));
