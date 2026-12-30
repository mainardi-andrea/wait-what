// Works out the subtitle language from the text itself, so it works the same on every site.
globalThis.nfdDetector = (ext) => {
  const LINES = 6; // enough to be sure, few enough to notice a switched subtitle track
  const ALIASES = { no: "nb", nn: "nb", iw: "he" };
  let lines = [];
  let place = "";
  let sure = false; // whether this video has had a confident answer

  const clean = (text) => text
    .replace(/\[[^\]]*\]|\([^)]*\)|[♪♫>]/g, " ") // [Music], (sighs), >> speaker changes
    .replace(/\s+/g, " ").trim();

  async function guess() {
    const text = lines.join("\n");
    const letters = text.match(/\p{L}/gu)?.length ?? 0;
    const dense = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(text);
    if (letters < (dense ? 6 : 25)) return null;
    const { isReliable, languages } = await ext.i18n.detectLanguage(text);
    const top = languages[0];
    if (!top || top.percentage < 75) return null;
    // Chrome is rarely "reliable" about a single line, but usually right: use that to start with.
    if (!isReliable && sure) return null;
    sure ||= isReliable;
    const code = top.language.split("-")[0];
    // Portuguese is often taken for Galician. A quick guess of Galician may also be Spanish.
    if (code === "gl") return isReliable ? "pt" : null;
    return ALIASES[code] ?? code;
  }

  // Takes the lines now on screen. Resolves to a language code, or null if not sure (yet).
  return function detect(shown, currentPlace) {
    if (currentPlace !== place) { place = currentPlace; lines = []; sure = false; } // another video
    for (const text of shown.map(clean).filter(Boolean)) {
      if (lines.some((line) => line.startsWith(text))) continue;
      const grown = lines.findIndex((line) => text.startsWith(line)); // auto-generated captions
      if (grown >= 0) lines.splice(grown, 1);
      lines.push(text);
    }
    lines = lines.slice(-LINES);
    return guess().catch(() => null);
  };
};
