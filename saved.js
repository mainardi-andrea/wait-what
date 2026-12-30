// The saved words list. Kept in the extension's own storage on this computer.
globalThis.nfdSavedWords = (ext, onChange) => {
  let items = []; // newest first: { word, language, meaning, sentence, level, rank, date }
  let files = {}; // { [language]: { name, error } }, written by files.js
  const same = (a) => (b) => a.word === b.word && a.language === b.language;

  function use(list) {
    items = Array.isArray(list) ? list : [];
    onChange();
  }

  // Changes start from what is stored, not from our copy: another tab may have saved words too.
  let queue = Promise.resolve();
  function change(edit) {
    const result = queue.then(async () => {
      const { savedWords } = await ext.storage.local.get("savedWords");
      const next = edit(Array.isArray(savedWords) ? savedWords : []);
      await ext.storage.local.set({ savedWords: next });
      use(next);
    });
    queue = result.catch(() => {});
    return result;
  }

  ext.storage.local.get(["savedWords", "savedFiles"]).then(({ savedWords, savedFiles }) => {
    files = savedFiles ?? {};
    use(savedWords);
  }, () => {});
  ext.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.savedFiles) { files = changes.savedFiles.newValue ?? {}; onChange(); }
    if (changes.savedWords) use(changes.savedWords.newValue);
  });

  return {
    all: () => items,
    has: (item) => items.some(same(item)),
    add: (item) => change((list) => [item, ...list.filter((old) => !same(item)(old))]
      .sort((a, b) => b.date - a.date)),
    remove: (item) => change((list) => list.filter((old) => !same(item)(old))),
    toCsv: () => globalThis.nfdCsv(items),
    files: () => files,
  };
};
