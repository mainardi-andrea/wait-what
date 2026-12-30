// Saved words as CSV, for the Export button (content.js) and the files on disk (files.js).
globalThis.nfdCsv = (items) => {
  // A leading "-" (common in dialogue) or "=" would make a spreadsheet read the cell as a formula.
  const cell = (value) => `"${String(value ?? "").replace(/^[\s=+@–—-]+/, "").replace(/"/g, '""')}"`;
  // Spreadsheets show the first row as headings; Anki skips it because it starts with "#".
  return "\ufeff" + [
    "#Word,Meaning,Sentence,Language,Level,Rank,Saved on",
    ...items.map((item) => [item.word, item.meaning, item.sentence, item.language, item.level,
      item.rank, new Date(item.date).toISOString().slice(0, 10)].map(cell).join(",")),
  ].join("\r\n") + "\r\n";
};
