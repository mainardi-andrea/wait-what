// Keeps a CSV and an Anki file per language in Downloads/Wait What/, rewritten whenever its words change.
// Extensions can't write anywhere else, and can't read the files back.
(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const FOLDER = "Wait What";
  const { formats, fromResult } = globalThis.nfdCards;

  function finished(id) {
    return new Promise((resolve, reject) => {
      const check = async () => {
        const [item] = await ext.downloads.search({ id });
        if (item?.state === "in_progress") return;
        ext.downloads.onChanged.removeListener(onChanged);
        if (item?.state === "complete") resolve(item);
        else if (item?.error && item.error !== "USER_CANCELED") reject(new Error(item.error));
        else reject(new Error("saving was cancelled. If your browser asks where to save each file, turn that off"));
      };
      const onChanged = (delta) => { if (delta.id === id) check().catch(reject); };
      ext.downloads.onChanged.addListener(onChanged);
      check().catch(reject); // it may already be done
    });
  }

  async function write({ type, fileName }, language, text, knownName) {
    // Firefox refuses data: addresses; Chrome's background worker can't make blob: ones.
    const blobUrl = URL.createObjectURL?.(new Blob([text], { type }));
    let id;
    try {
      id = await ext.downloads.download({
        url: blobUrl ?? `data:${type};charset=utf-8,${encodeURIComponent(text)}`,
        filename: `${FOLDER}/${knownName ?? fileName(language)}`,
        // Only replace a file we know is ours. If the saved words were lost (Firefox clears them
        // with a temporary add-on), the old file may be the only copy: start "Spanish(1).csv".
        conflictAction: knownName ? "overwrite" : "uniquify",
        saveAs: false,
      });
      return (await finished(id)).filename.split(/[\\/]/).pop();
    } finally {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      // Takes it off the browser's download list; the file stays.
      if (id !== undefined) await ext.downloads.erase({ id }).catch(() => {});
    }
  }

  // savedFiles in storage: { [language]: { csv, anki, error } }, with the names of the files
  async function update(language) {
    const { savedWords = [], savedFiles = {} } = await ext.storage.local.get(["savedWords", "savedFiles"]);
    const entry = { ...savedFiles[language], error: null };
    const items = savedWords.filter((item) => item.language === language);
    if (!items.length && !entry.csv && !entry.anki) return;
    for (const [key, format] of Object.entries(formats)) {
      try {
        entry[key] = await write(format, language, format.write(items), entry[key]);
      } catch (error) {
        entry.error = String(error.message || error);
      }
    }
    await ext.storage.local.set({ savedFiles: { ...savedFiles, [language]: entry } });
  }

  let queue = Promise.resolve(); // one file at a time, always from the latest list
  const waiting = new Set(); // languages already in the queue
  const updateAll = (languages) => {
    for (const language of languages) {
      if (waiting.has(language)) continue;
      waiting.add(language);
      queue = queue.then(() => { waiting.delete(language); return update(language); }).catch(() => {});
    }
  };

  ext.storage.onChanged.addListener((changes, area) => {
    const { oldValue = [], newValue } = changes.savedWords ?? {};
    if (area !== "local" || !newValue) return;
    const words = (list, language) => JSON.stringify(list.filter((item) => item.language === language));
    updateAll([...oldValue, ...newValue].map((item) => item.language)
      .filter((language) => words(oldValue, language) !== words(newValue, language)));
  });

  // Looks up words again that were saved before definitions and examples were kept with them.
  async function fillIn() {
    const { savedWords = [] } = await ext.storage.local.get("savedWords");
    for (const { word, language } of savedWords.filter((item) => !item.senses)) {
      const code = globalThis.nfdLanguages[language];
      const result = await lookup({ word, language, code }).catch(() => null); // from background.js
      if (!result?.found || result.title !== word) continue;
      const { savedWords: latest = [] } = await ext.storage.local.get("savedWords");
      await ext.storage.local.set({
        savedWords: latest.map((item) => (item.word === word && item.language === language
          ? { ...item, ...fromResult(result) } : item)),
      });
    }
  }

  async function catchUp() {
    const { savedWords = [], savedFiles = {} } = await ext.storage.local.get(["savedWords", "savedFiles"]);
    // Version 1.4 only had a CSV file, stored as `name`.
    const files = Object.fromEntries(Object.entries(savedFiles).map(([language, { name, ...file }]) =>
      [language, name ? { csv: name, ...file } : file]));
    await ext.storage.local.set({ savedFiles: files });
    await fillIn();
    updateAll(savedWords.map((item) => item.language)
      .filter((language) => !files[language]?.anki || files[language].error));
  }
  const startCatchUp = () => { queue = queue.then(catchUp).catch(() => {}); };
  ext.runtime.onInstalled.addListener(startCatchUp);
  ext.runtime.onStartup.addListener(startCatchUp);
})();
