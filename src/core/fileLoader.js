import Papa from 'papaparse';

const MAX_FILE_BYTES = 150 * 1024 * 1024;
const WORKER_CSV_THRESHOLD = 5 * 1024 * 1024;

function parseCsvInWorker(file) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('../workers/csvParser.worker.js', import.meta.url), { type: 'module' });
    } catch (error) {
      reject(new Error(`Could not start the CSV parsing worker: ${error.message}`));
      return;
    }
    worker.onmessage = ({ data }) => {
      worker.terminate();
      if (data.error) reject(new Error(data.error));
      else resolve({ data: data.rows, errors: data.errors ?? [] });
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'The CSV parsing worker failed.'));
    };
    worker.postMessage(file);
  });
}

function normalizeRows(rows) {
  if (!Array.isArray(rows) || !rows.length || typeof rows[0] !== 'object' || rows[0] === null || Array.isArray(rows[0])) {
    throw new Error('The file must contain a non-empty table: one object/row per record and column names in the header.');
  }
  return rows.map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [String(k).trim() || 'Unnamed column', v instanceof Date ? v.toISOString() : v])));
}
export async function loadDataFile(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('This file is larger than the current 150 MB safety limit. Try a smaller extract or split the dataset.');
  const name = file.name.toLowerCase(); const ext = name.split('.').pop();
  let rows;
  if (ext === 'csv' || ext === 'txt') {
    const parsed = file.size >= WORKER_CSV_THRESHOLD
      ? await parseCsvInWorker(file)
      : Papa.parse(await file.text(), { header: true, skipEmptyLines: 'greedy', dynamicTyping: false, transformHeader: h => h.trim() });
    if (parsed.errors?.length && parsed.data.length === 0) {
      const firstError = parsed.errors[0];
      throw new Error(typeof firstError === 'string' ? firstError : firstError.message);
    }
    rows = parsed.data;
  } else if (['xlsx', 'xls'].includes(ext)) {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer(); const book = XLSX.read(buffer, { type: 'array', cellDates: true });
    const sheetName = book.SheetNames[0];
    if (!sheetName) throw new Error('No worksheet was found in this Excel file.');
    rows = XLSX.utils.sheet_to_json(book.Sheets[sheetName], { defval: null, raw: false });
  } else if (ext === 'json') {
    const parsed = JSON.parse(await file.text());
    rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.data) ? parsed.data : parsed.rows);
  } else if (['dta', 'sav', 'por', 'sas7bdat', 'xpt'].includes(ext)) {
    const statfmt = await import('@irbisadm/statfmt');
    const bytes = new Uint8Array(await file.arrayBuffer());
    let dataset;
    if (ext === 'dta') dataset = statfmt.readDta(bytes);
    else if (ext === 'sav') dataset = statfmt.readSav(bytes);
    else if (typeof statfmt.readData === 'function') dataset = statfmt.readData(statfmt.detectFormat(bytes), bytes);
    else throw new Error('This statistical format is not supported by the installed reader version.');
    rows = dataset.toObjects();
  } else if (ext === 'parquet') {
    const { parquetReadObjects } = await import('hyparquet');
    const buffer = { byteLength: file.size, slice: (start, end) => file.slice(start, end).arrayBuffer() };
    rows = await parquetReadObjects({ file: buffer });
  } else if (ext === 'zsav') {
    throw new Error('Compressed SPSS .zsav is not supported in this browser build. Save it as .sav or CSV in SPSS/R first.');
  } else {
    throw new Error(`Unsupported file type: .${ext}.`);
  }
  return { rows: normalizeRows(rows), fileName: file.name, fileType: ext };
}
