import Papa from 'papaparse';

self.onmessage = ({ data: file }) => {
  Papa.parse(file, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
    transformHeader: (header) => header.trim(),
    complete: (result) => {
      self.postMessage({
        rows: result.data,
        errors: (result.errors ?? []).map((error) => error.message)
      });
    },
    error: (error) => self.postMessage({ error: error?.message ?? 'CSV parsing failed.' })
  });
};
