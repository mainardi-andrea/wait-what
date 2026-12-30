// Keeps one CSV file per language in Downloads/Wait What/, rewritten whenever its words change.
// Extensions can't write anywhere else, and can't read the files back.
(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const FOLDER = "Wait What";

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

  async function write(language, text, knownName) {
    // Firefox refuses data: addresses; Chrome's background worker can't make blob: ones.
    const blobUrl = URL.createObjectURL?.(new Blob([text], { type: "text/csv" }));
    let id;
    try {
      id = await ext.downloads.download({
        url: blobUrl ?? `data:text/csv;charset=utf-8,${encodeURIComponent(text)}`,
        filename: `${FOLDER}/${knownName ?? `${language}.csv`}`,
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

  // savedFiles in storage: { [language]: { name, error } }
  async function update(language) {
    const { savedWords = [], savedFiles = {} } = await ext.storage.local.get(["savedWords", "savedFiles"]);
    const old = savedFiles[language];
    const items = savedWords.filter((item) => item.language === language);
    if (!items.length && !old?.name) return;
    let entry;
    try {
      entry = { name: await write(language, globalThis.nfdCsv(items), old?.name), error: null };
    } catch (error) {
      entry = { name: old?.name ?? null, error: String(error.message || error) };
    }
    await ext.storage.local.set({ savedFiles: { ...savedFiles, [language]: entry } });
  }

  let queue = Promise.resolve(); // one file at a time, always from the latest list
  const updateAll = (languages) => {
    for (const language of new Set(languages)) queue = queue.then(() => update(language)).catch(() => {});
  };

  ext.storage.onChanged.addListener((changes, area) => {
    const { oldValue = [], newValue } = changes.savedWords ?? {};
    if (area !== "local" || !newValue) return;
    const words = (list, language) => JSON.stringify(list.filter((item) => item.language === language));
    updateAll([...oldValue, ...newValue].map((item) => item.language)
      .filter((language) => words(oldValue, language) !== words(newValue, language)));
  });

  // Words saved before this feature existed, or whose file couldn't be written.
  ext.runtime.onInstalled.addListener(async () => {
    const { savedWords = [], savedFiles = {} } = await ext.storage.local.get(["savedWords", "savedFiles"]);
    updateAll(savedWords.map((item) => item.language)
      .filter((language) => !savedFiles[language]?.name || savedFiles[language].error));
  });
})();
