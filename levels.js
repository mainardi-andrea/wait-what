// How common a word is, and its CEFR level (A1 to C2). Reads the word lists in data/.
const levels = (() => {
  const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const EXACT = ["en", "sv"]; // languages with a real CEFR list
  // These lists are too small, or split words differently, for a missing word to mean anything.
  const PATCHY = ["ja", "hi", "zh"];
  const NO_ESTIMATE = ["ja", "hi"];
  const ext = globalThis.browser ?? globalThis.chrome;
  let loaded = {}; // only the latest language is kept in memory

  async function read(name) {
    const res = await fetch(ext.runtime.getURL(`data/${name}.txt`));
    return res.text();
  }

  async function load(code) {
    const [common, exact] = await Promise.all([
      read(`common-${code}`), EXACT.includes(code) ? read(`levels-${code}`) : ""]);
    return {
      ranks: new Map(common.split("\n").map((word, i) => [word, i + 1])),
      levels: new Map(exact.split("\n").flatMap((line, i) =>
        line.split("|").filter(Boolean).map((word) => [word, LEVELS[i]]))),
    };
  }

  function lists(code) {
    if (loaded.code !== code) {
      const promise = load(code);
      loaded = { code, promise };
      promise.catch(() => { if (loaded.promise === promise) loaded = {}; });
    }
    return loaded.promise;
  }

  // Checked against the real English and Swedish lists: frequency can't tell B1 from B2, but it
  // is seldom wrong about beginner versus advanced. So an estimate is only ever a range.
  function estimate(rank) {
    if (!rank) return null;
    return rank <= 3000 ? "A1–A2" : rank <= 12000 ? "B1–B2" : "C1–C2";
  }

  // `base` is the dictionary form ("go" for "went"), whose level also counts for the word.
  async function describe(code, { title, entries }, base) {
    const data = await lists(code);
    const word = title.toLocaleLowerCase(code);
    const baseWord = base?.title.toLocaleLowerCase(code);
    const rank = data.ranks.get(word) ?? null;
    const usage = {
      rank,
      // Contractions and phrases are left out of the lists, so say nothing about those.
      listed: Boolean(rank) || PATCHY.includes(code) || !/^[\p{L}\p{M}]+$/u.test(word) ? null : data.ranks.size,
      level: null,
      estimated: false,
    };
    if (entries.every((entry) => entry.partOfSpeech === "Proper noun")) return usage; // names
    usage.level = data.levels.get(word) ?? data.levels.get(baseWord) ?? null;
    if (!usage.level && !NO_ESTIMATE.includes(code)) {
      const best = Math.min(...[rank, data.ranks.get(baseWord)].filter(Boolean));
      usage.level = Number.isFinite(best) ? estimate(best) : null;
      usage.estimated = Boolean(usage.level);
    }
    return usage;
  }

  return { describe };
})();
