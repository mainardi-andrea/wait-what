// Saved words: what is kept for each, and how they are written as CSV and as Anki cards.
// Used by both the page (content.js, saved.js) and the background (files.js).
globalThis.nfdCards = (() => {
  const SENSES = 8; // per word, at most 3 for each part of speech

  function sensesOf({ entries }) {
    return entries.flatMap((entry) => entry.senses.slice(0, 3).map(({ text, example }) =>
      ({ pos: entry.partOfSpeech, text, example: example || "" }))).slice(0, SENSES);
  }

  // The part that comes from a dictionary result (see lookup in background.js).
  function fromResult(result) {
    const senses = sensesOf(result);
    const base = result.base ? { word: result.base.title, senses: sensesOf(result.base) } : null;
    return {
      word: result.title,
      meaning: senses[0].text + (base ? ` (${base.word}: ${base.senses[0].text})` : ""),
      senses,
      base, // the dictionary form, "go" for "went"
      level: result.usage?.level ? `${result.usage.estimated ? "roughly " : ""}${result.usage.level}` : "",
      rank: result.usage?.rank ?? "",
    };
  }

  // Words saved by older versions only have a one-line meaning.
  const groups = (item) => [
    { word: item.word, senses: item.senses ?? [{ pos: "", text: item.meaning, example: "" }] },
    ...(item.base ? [item.base] : []),
  ];

  // ---------- CSV ----------
  // A leading "-" (common in dialogue) or "=" would make a spreadsheet read the cell as a formula.
  const cell = (value) => `"${String(value ?? "").replace(/^[\s=+@–—-]+/, "").replace(/"/g, '""')}"`;
  const numbered = (list) => (list.length > 1 ? list.map((text, i) => `${i + 1}. ${text}`) : list).join(" ");

  function csvRow(item) {
    const all = groups(item);
    const definitions = all.map(({ word, senses }, i) => (i ? `${word}: ` : "")
      + numbered(senses.map(({ pos, text }) => (pos ? `(${pos}) ${text}` : text)))).join(" | ");
    const examples = all.flatMap(({ senses }) => senses.map((sense) => sense.example)).filter(Boolean);
    return [item.word, definitions, numbered(examples), item.sentence, item.language, item.level,
      item.rank, new Date(item.date).toISOString().slice(0, 10)].map(cell).join(",");
  }

  const csv = (items) => "\ufeff" + [
    "Word,Definitions,Dictionary examples,Subtitle,Language,Level,Rank,Saved on",
    ...items.map(csvRow),
  ].join("\r\n") + "\r\n";

  // ---------- Anki ----------
  const html = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const field = (text) => `"${text.replace(/\s+/g, " ").replace(/"/g, '""')}"`;

  function highlight(sentence, word) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Split first, so that escaping can't be confused with the word itself.
    return sentence.split(new RegExp(`(?<![\\p{L}\\p{M}])(${escaped})(?![\\p{L}\\p{M}])`, "giu"))
      .map((part, i) => (i % 2 ? `<b>${html(part)}</b>` : html(part))).join("");
  }

  function ankiBack(item) {
    const parts = groups(item).map(({ word, senses }, i) => {
      let pos = "";
      let out = i ? `<div><b>${html(word)}</b></div>` : "";
      let open = false;
      for (const sense of senses) {
        if (!open || sense.pos !== pos) {
          out += `${open ? "</ol>" : ""}${sense.pos ? `<div><i>${html(sense.pos)}</i></div>` : ""}<ol>`;
          ({ pos } = sense);
          open = true;
        }
        out += `<li>${html(sense.text)}${sense.example ? `<br><small><i>${html(sense.example)}</i></small>` : ""}</li>`;
      }
      return `${out}</ol>`;
    });
    if (item.level) parts.push(`<div><small>Level: ${html(item.level)}</small></div>`);
    return `<div style="text-align: left">${parts.join("")}</div>`;
  }

  function ankiRow(item) {
    const front = `<div><b>${html(item.word)}</b></div>`
      + (item.sentence ? `<div><small>${highlight(item.sentence, item.word)}</small></div>` : "");
    const tags = [item.language, item.level.replace("roughly ", "")].map((tag) => tag.replace(/\s+/g, "_"));
    // The first column identifies the card, so importing again updates it instead of adding a copy.
    return [`wait-what:${item.language}:${item.word}`, `Wait What::${item.language}`, front,
      ankiBack(item), tags.join(" ").trim()].map(field).join("\t");
  }

  const anki = (items) => [
    "#separator:tab", "#html:true", "#guid column:1", "#deck column:2", "#tags column:5", "#notetype:Basic",
    ...items.map(ankiRow),
  ].join("\n") + "\n";

  return {
    fromResult,
    formats: {
      csv: { type: "text/csv", fileName: (name) => `${name}.csv`, write: csv },
      anki: { type: "text/plain", fileName: (name) => `${name} (Anki).txt`, write: anki },
    },
  };
})();
