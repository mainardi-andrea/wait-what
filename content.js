(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const site = globalThis.nfdSite; // from sites/*.js, see sites/netflix.js
  const LANGUAGES = globalThis.nfdLanguages;
  // Approximate download sizes in MB.
  const DOWNLOAD_MB = {
    en: 112, es: 22, fr: 11, de: 17, it: 17, pt: 12, nl: 9, sv: 8, da: 3, nb: 4, fi: 44, pl: 22,
    cs: 8, ru: 26, uk: 10, tr: 18, el: 6, hu: 13, ro: 13, ar: 14, he: 3, hi: 6, ja: 17, ko: 8, zh: 22,
  };
  // With `auto`, `language` is the last one detected.
  const settings = { language: "English", auto: true, pause: true };
  const recent = [];
  let paused = null; // { video, id }, set only when we were the ones who paused
  let requestId = 0;
  let current = null; // { word, language, sentence } being shown, plus `item` once it can be saved
  let lastSignature = "";

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  // ---------- UI ----------
  const lines = el("div");
  const input = el("input", { type: "text", placeholder: "Look up a word" });
  input.setAttribute("aria-label", "Look up a word");
  const searchButton = el("button", { type: "button", className: "nfd-search", textContent: "Search" });
  const closeButton = el("button", { type: "button", textContent: "✕", title: "Close (Esc)" });
  closeButton.setAttribute("aria-label", "Close dictionary");
  const savedButton = el("button", { type: "button", title: "Saved words" });
  const body = el("div", { className: "nfd-body" });
  // Browsers on a Mac hide their scrollbar until you scroll, so nothing would show that there is more
  // below. This one stays visible. As a slider, it can be dragged without handling the presses ourselves.
  const scrollbar = el("input", { type: "range", min: 0, step: "any", className: "nfd-scroll", tabIndex: -1 });
  scrollbar.setAttribute("aria-hidden", "true"); // the page itself can be scrolled
  const recentBar = el("div", { className: "nfd-recent", hidden: true });
  const autoOption = el("option", { value: "auto", textContent: "Auto-detect" });
  const languageSelect = el("select", { title: "Subtitle language" }, autoOption,
    ...Object.keys(LANGUAGES).map((name) => el("option", { value: name, textContent: name })));
  languageSelect.setAttribute("aria-label", "Subtitle language");
  const pauseBox = el("input", { type: "checkbox", checked: true });
  const offlineText = el("span");
  const offlineButton = el("button", { type: "button", className: "nfd-offline-button" });
  const appearanceButton = el("button", { type: "button", className: "nfd-appearance", textContent: "Appearance" });
  const panel = el("div", { id: "nfd-panel", hidden: true },
    el("div", { className: "nfd-bar" }, input, searchButton, savedButton, closeButton),
    el("div", { className: "nfd-page" }, body, scrollbar),
    recentBar,
    el("div", { className: "nfd-footer" },
      el("div", { className: "nfd-options" }, el("span", { className: "nfd-label", textContent: "First" }), languageSelect),
      el("div", { className: "nfd-options" }, el("label", {}, pauseBox, "Pause on click"), appearanceButton),
      el("div", { className: "nfd-options nfd-offline" }, offlineText, offlineButton)));
  const secondBox = el("div"); // holds the second subtitles
  const root = el("div", { id: "nfd-root" }, lines, secondBox, panel);

  function measureScroll() {
    const { clientHeight, scrollHeight } = body;
    scrollbar.hidden = scrollHeight - clientHeight <= 1;
    if (scrollbar.hidden) return;
    scrollbar.max = scrollHeight - clientHeight;
    scrollbar.value = body.scrollTop;
    scrollbar.style.setProperty("--nfd-thumb", `${Math.max(32, clientHeight * clientHeight / scrollHeight)}px`);
  }
  scrollbar.addEventListener("input", () => { body.scrollTop = Number(scrollbar.value); });
  body.addEventListener("scroll", () => { scrollbar.value = body.scrollTop; }, { passive: true });
  new ResizeObserver(measureScroll).observe(body);
  new MutationObserver(measureScroll)
    .observe(body, { childList: true, subtree: true, characterData: true, attributes: true });

  function message(text) {
    body.replaceChildren(el("p", { textContent: text }));
  }

  function openPanel() {
    if (!panel.hidden) return;
    panel.hidden = false;
    queueSync();
    refreshOffline();
    dual.refresh();
    if (!body.hasChildNodes()) message("Click a word in the subtitles, or type one above.");
  }

  function closePanel() {
    panel.hidden = true;
    lightWord(null);
    input.blur();
    queueSync();
    if (paused && paused.id === site.videoId?.()) paused.video.play().catch(() => {});
    paused = null;
  }

  function commonness(rank) {
    if (rank <= 1000) return "Very common";
    if (rank <= 3000) return "Common";
    return rank <= 10000 ? "Fairly common" : "Less common";
  }

  function renderUsage(usage) {
    if (!usage?.level && !usage?.rank && !usage?.listed) return [];
    const line = el("div", { className: "nfd-usage" });
    if (usage.level) {
      const level = el("span", {
        className: "nfd-level",
        textContent: usage.estimated ? `roughly ${usage.level}` : usage.level,
        title: usage.estimated
          ? "Language level, estimated from how often the word is used in subtitles"
          : "Language level (CEFR), from A1 for beginners to C2",
      });
      // How many of the six steps are filled in. An estimate such as "B1–B2" is fainter from B1 to B2.
      const steps = ["A1", "A2", "B1", "B2", "C1", "C2"].flatMap((name, i) => (usage.level.includes(name) ? [i + 1] : []));
      level.style.setProperty("--nfd-steps", steps[0] ?? 0);
      level.style.setProperty("--nfd-steps-end", steps.at(-1) ?? 0);
      line.append(level);
    }
    if (usage.rank) line.append(`${commonness(usage.rank)} (no. ${usage.rank.toLocaleString("en")})`);
    else if (usage.listed) line.append(`Not in the ${usage.listed.toLocaleString("en")} most common words`);
    return [line];
  }

  function renderEntries({ title, entries, usage }, isBase) {
    return [
      el("div", { className: `nfd-heading${isBase ? " nfd-base" : ""}` },
        el("h2", { textContent: title }), ...(isBase ? [] : [saveButton])),
      ...renderUsage(usage),
      ...entries.flatMap((entry) => [
        ...(entry.partOfSpeech ? [el("h3", { textContent: entry.partOfSpeech })] : []),
        el("ol", {}, ...entry.senses.slice(0, 6).map((sense) => {
          const item = el("li", { textContent: sense.text });
          if (sense.example) item.append(el("div", { className: "nfd-example", textContent: sense.example }));
          return item;
        })),
      ]),
    ];
  }

  function renderRecent() {
    recentBar.replaceChildren(...recent.map((word) =>
      el("button", { type: "button", className: "nfd-recent-word", textContent: word })));
    recentBar.hidden = !recent.length;
  }

  // ---------- Saved words ----------
  const saveButton = el("button", { type: "button", className: "nfd-save" });
  const savedRows = new WeakMap(); // buttons in the list -> their item

  function refreshSaved() {
    const count = saved.all().length;
    savedButton.textContent = `★ ${count}`;
    savedButton.setAttribute("aria-label", `Saved words: ${count}`);
    const isSaved = Boolean(current?.item && saved.has(current.item));
    saveButton.textContent = isSaved ? "★ Saved" : "☆ Save";
    saveButton.setAttribute("aria-pressed", String(isSaved));
  }
  const saved = globalThis.nfdSavedWords(ext, () => { refreshSaved(); refreshFiles(); });

  const filesNote = el("div", { className: "nfd-note" });
  function refreshFiles() {
    const files = Object.entries(saved.files());
    const names = files.filter(([, file]) => !file.error)
      .flatMap(([, file]) => [file.csv, file.anki]).filter(Boolean);
    const failed = files.filter(([, file]) => file.error)
      .map(([language, file]) => `Couldn't update the ${language} files: ${file.error}.`);
    filesNote.textContent = [
      names.length ? `Also kept in your Downloads folder, under “Wait What”: ${names.join(", ")}` : "",
      ...failed].filter(Boolean).join(" ");
  }

  const storageFailed = () => message("Couldn't change the saved words. Reload this page and try again.");

  function toggleSaved() {
    if (!current?.item) return;
    const { item } = current;
    (saved.has(item) ? saved.remove(item) : saved.add({ ...item, date: Date.now() })).catch(storageFailed);
  }

  function showSaved() {
    requestId++; // drop any lookup still under way
    current = null;
    const items = saved.all();
    if (!items.length) {
      message("No saved words yet. Look a word up and click “☆ Save” to keep it here.");
      return;
    }
    body.replaceChildren(
      el("div", { className: "nfd-heading" }, el("h2", { className: "nfd-page-title", textContent: "Saved words" }),
        el("span", {},
          exportButton("csv", "CSV", "Save all languages as one file, for a spreadsheet"), " ",
          exportButton("anki", "Anki", "Save all languages as one file of Anki flashcards"))),
      filesNote,
      ...items.map((item) => {
        const word = el("button", { type: "button", className: "nfd-saved-word", textContent: item.word });
        const remove = el("button", { type: "button", className: "nfd-remove", textContent: "✕" });
        remove.setAttribute("aria-label", `Remove ${item.word}`);
        savedRows.set(word, item);
        savedRows.set(remove, item);
        return el("div", { className: "nfd-saved-row" },
          el("div", {}, word,
            el("span", { className: "nfd-note", textContent: [item.language, item.level].filter(Boolean).join(", ") }),
            el("div", { className: "nfd-meaning", textContent: item.meaning }),
            ...(item.sentence ? [el("div", { className: "nfd-example", textContent: item.sentence })] : [])),
          remove);
      }));
    body.scrollTop = 0;
  }

  // The appearance button opens its page, and pressed again goes back to what was there before.
  let beforeAppearance = null;
  const appearanceOpen = () => Boolean(body.querySelector(".nfd-preview"));

  function toggleAppearance() {
    if (appearanceOpen()) {
      const before = beforeAppearance;
      if (before.list) { showSaved(); return; } // it may have changed in another tab
      if (before.pending) { lightWord(before.word); lookup(before.current.word, before.current); return; }
      current = before.current;
      body.replaceChildren(...before.nodes);
      body.scrollTop = before.scroll;
      lightWord(before.word);
      refreshSaved();
      return;
    }
    beforeAppearance = {
      nodes: [...body.childNodes], scroll: body.scrollTop, word: litWord, current,
      list: body.contains(filesNote),
      pending: Boolean(current && !current.item), // still looking up, or it failed: try again
    };
    requestId++;
    current = null;
    lightWord(null);
    body.replaceChildren(...appearance.form());
    body.scrollTop = 0;
  }
  // Every page of the panel replaces the last, so this keeps the button's state right.
  new MutationObserver(() => appearanceButton.setAttribute("aria-pressed", String(appearanceOpen())))
    .observe(body, { childList: true });

  function removeOrRestore(button) {
    const item = savedRows.get(button);
    const removing = saved.has(item);
    (removing ? saved.remove(item) : saved.add(item)).then(() => {
      button.textContent = removing ? "Undo" : "✕";
      button.setAttribute("aria-label", `${removing ? "Restore" : "Remove"} ${item.word}`);
      button.parentElement.classList.toggle("nfd-removed", removing);
    }, storageFailed);
  }

  function exportButton(format, textContent, title) {
    const button = el("button", { type: "button", className: "nfd-export", textContent, title });
    button.dataset.format = format;
    button.setAttribute("aria-label", `Export for ${format === "anki" ? "Anki" : "a spreadsheet"}`);
    return button;
  }

  function exportSaved(name) {
    const format = globalThis.nfdCards.formats[name];
    const url = URL.createObjectURL(new Blob([format.write(saved.all())], { type: format.type }));
    el("a", { href: url, download: format.fileName("saved-words") }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  // ---------- Lookup ----------
  async function lookup(rawWord, { sentence = "", language: wanted } = {}) {
    const word = rawWord.trim().replace(/’/g, "'");
    if (!word) return;
    const id = ++requestId;
    openPanel();
    current = { word, language: wanted, sentence };
    input.value = word;
    message("Looking up…");
    if (!wanted) await detecting; // the first click may come before the language is known
    if (id !== requestId) return;
    const language = wanted ?? settings.language;
    let result;
    try {
      result = await ext.runtime.sendMessage({ type: "lookup", word, language, code: LANGUAGES[language] });
    } catch {
      // Happens when the extension was reloaded or updated under an open tab.
      result = { error: "the extension was updated. Reload this page" };
    }
    if (id !== requestId) return; // a newer lookup has replaced this one
    if (!result || result.error) {
      message(`Couldn't look up “${word}”: ${result?.error ?? "no response"}.`);
      return;
    }
    if (!result.found) {
      message(`No ${language} definition found for “${word}”. If it’s misspelled, correct it above and search again. If the subtitles are in another language, change it below.`);
      return;
    }
    const link = el("a", {
      href: `https://en.wiktionary.org/wiki/${encodeURIComponent(result.title)}`,
      target: "_blank", rel: "noopener noreferrer", textContent: "Full entry on Wiktionary",
    });
    current.item = { ...globalThis.nfdCards.fromResult(result), language, sentence };
    refreshSaved();
    body.replaceChildren(
      ...renderEntries(result, false),
      ...(result.base ? renderEntries(result.base, true) : []),
      link);
    body.scrollTop = 0;
    const old = recent.indexOf(result.title);
    if (old >= 0) recent.splice(old, 1);
    recent.unshift(result.title);
    recent.length = Math.min(recent.length, 10);
    renderRecent();
  }

  // Whether one word could be a corrected spelling of the other (Levenshtein distance).
  function isCorrection(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length] <= Math.max(1, Math.floor(Math.max(a.length, b.length) / 3));
  }

  function search() {
    const word = input.value.trim().toLocaleLowerCase();
    // Fixing a typo in a clicked word: it still belongs to the subtitle it came from.
    const fixing = current?.sentence && isCorrection(word, current.word.toLocaleLowerCase());
    if (!fixing) lightWord(null);
    lookup(input.value, fixing ? { sentence: current.sentence, language: current.language } : {});
  }

  // ---------- Offline dictionaries ----------
  let download = null; // { port, language, ping } while one is running

  function showOffline(text, action, label) {
    offlineText.textContent = text;
    offlineButton.dataset.action = action;
    offlineButton.textContent = label;
  }

  async function refreshOffline() {
    if (download) return; // progress is being shown
    const { language } = settings;
    const code = LANGUAGES[language];
    const installed = await ext.runtime.sendMessage({ type: "offlineStatus", code }).catch(() => null);
    if (download || language !== settings.language) return;
    if (installed?.installed) showOffline(`${language} works offline`, "remove", "Remove");
    else showOffline(`${language}: online lookups`, "download", `Download (${DOWNLOAD_MB[code]} MB)`);
  }

  function endDownload(errorText) {
    if (!download) return;
    clearInterval(download.ping);
    download.port.disconnect();
    download = null;
    if (errorText) showOffline(`Download failed: ${errorText}`, "download", "Try again");
    else refreshOffline();
  }

  function startDownload() {
    const { language } = settings;
    let port;
    try {
      port = ext.runtime.connect({ name: "offlineInstall" });
    } catch {
      showOffline("The extension was updated. Reload this page.", "download", "Try again");
      return;
    }
    download = { port, language, ping: setInterval(() => port.postMessage({}), 10_000) };
    showOffline(`${language}: starting…`, "cancel", "Cancel");
    port.onMessage.addListener((msg) => {
      if (download?.port !== port) return;
      if (msg.done) endDownload();
      else if (msg.error) endDownload(msg.error);
      else showOffline(`${msg.phase} ${language}: ${Math.floor(msg.part * 100)}%`, "cancel", "Cancel");
    });
    port.onDisconnect.addListener(() => {
      if (download?.port === port) endDownload("it was interrupted");
    });
    port.postMessage({ code: LANGUAGES[language] });
  }

  async function handleOfflineButton() {
    const { action } = offlineButton.dataset;
    if (action === "download" && !download) startDownload();
    else if (action === "cancel") endDownload();
    else if (action === "remove") {
      showOffline("Removing…", "", "");
      await ext.runtime.sendMessage({ type: "offlineRemove", code: LANGUAGES[settings.language] }).catch(() => {});
      refreshOffline();
    }
  }

  // ---------- Language ----------
  const detect = globalThis.nfdDetector(ext);
  let detecting = Promise.resolve();

  function showLanguage() {
    autoOption.textContent = settings.auto ? `Auto-detect (${settings.language})` : "Auto-detect";
    languageSelect.value = settings.auto ? "auto" : settings.language;
  }

  function updateLanguage(blocks) {
    const result = detect(blocks.map((block) => block.text), location.pathname + (site.videoId?.() ?? ""));
    detecting = result.then((code) => {
      const language = Object.keys(LANGUAGES).find((name) => LANGUAGES[name] === code);
      if (!settings.auto || !language || language === settings.language) return;
      settings.language = language;
      saveSettings();
      showLanguage();
      refreshOffline();
      queueSync(); // words are split differently per language
    });
  }

  // ---------- Subtitles ----------
  function readText(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.data;
    if (node.nodeName === "BR") return "\n";
    return [...node.childNodes].map(readText).join("");
  }

  // Netflix sets the real size on the innermost element, so measure where the text is.
  function fontSize(node) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let size = window.innerHeight * 0.025; // never smaller than this, whatever we read
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (text.data.trim()) size = Math.max(size, parseFloat(getComputedStyle(text.parentElement).fontSize));
    }
    return Math.round(size);
  }

  function wholeBlocks() {
    return [...document.querySelectorAll(site.text)].map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        text: readText(node).trim(),
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        size: fontSize(node),
      };
    });
  }

  // Players split subtitles into pieces in different ways (a line, a word, an italic part),
  // so ignore the elements and rebuild each row from where its words are on screen.
  function textRows() {
    const rows = [];
    const seen = new Set();
    const range = document.createRange();
    let space = false; // whether whitespace came before the current word
    for (const node of document.querySelectorAll(site.text)) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode;
        if (seen.has(text)) continue; // matching elements can be nested
        seen.add(text);
        const style = getComputedStyle(text.parentElement);
        const size = parseFloat(style.fontSize);
        for (const { 0: part, index } of text.data.matchAll(/\s+|\S+/g)) {
          if (!part.trim()) { space = true; continue; }
          range.setStart(text, index);
          range.setEnd(text, index + part.length);
          const { left, right, top, bottom, width } = range.getBoundingClientRect();
          if (!width) continue; // hidden
          const row = rows.at(-1);
          const middle = (top + bottom) / 2;
          const gap = row && Math.max(left - row.right, row.left - right);
          if (row && middle > row.top && middle < row.bottom && gap < size * 2) {
            row.text += (space || gap > size * 0.15 ? " " : "") + part;
            row.left = Math.min(row.left, left);
            row.right = Math.max(row.right, right);
            row.top = Math.min(row.top, top);
            row.bottom = Math.max(row.bottom, bottom);
            row.size = Math.max(row.size, size);
          } else {
            const fromLeft = style.direction === "ltr" && ["left", "start"].includes(style.textAlign);
            rows.push({ text: part, left, right, top, bottom, size, fromLeft });
          }
          space = false;
        }
      }
    }
    const topEdge = site.topEdge?.() ?? 0;
    return rows.filter((row) => row.top >= topEdge).map((row) => ({
      text: row.text,
      // Left-aligned rows are placed by their left edge, so words stay put as more are added.
      fromLeft: row.fromLeft,
      x: Math.round(row.fromLeft ? row.left : (row.left + row.right) / 2),
      y: Math.round((row.top + row.bottom) / 2),
      width: Math.round(row.right - row.left),
      height: Math.round(row.bottom - row.top),
      size: Math.max(14, Math.round(row.size)),
    }));
  }

  function splitWords(text) {
    if (typeof Intl.Segmenter === "function") {
      const segmenter = new Intl.Segmenter(LANGUAGES[settings.language], { granularity: "word" });
      return [...segmenter.segment(text)].map((s) => ({ text: s.segment, isWord: s.isWordLike }));
    }
    return text.split(/([\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*)/u)
      .map((part, i) => ({ text: part, isWord: i % 2 === 1 }));
  }

  // Rows on screen: { node, text, parts }. Reused while their text grows or moves, so that
  // auto-generated captions don't replace a word that is being hovered or clicked.
  let shownLines = [];

  function renderLine(block, old) {
    const line = old ?? { node: el("div", { className: "nfd-line" }), parts: [] };
    const parts = splitWords(block.text);
    let same = 0;
    while (same < parts.length && same < line.parts.length
      && parts[same].text === line.parts[same].text && parts[same].isWord === line.parts[same].isWord) same++;
    while (line.node.childNodes.length > same) line.node.lastChild.remove();
    line.node.append(...parts.slice(same).map((part) =>
      part.isWord ? el("span", { className: "nfd-word", textContent: part.text }) : part.text));
    return Object.assign(line, { text: block.text, parts });
  }

  function renderLines(blocks) {
    const old = [...shownLines];
    const take = (test) => {
      const i = old.findIndex(test);
      return i < 0 ? undefined : old.splice(i, 1)[0];
    };
    // Exact matches first, so a repeated line can't take another line's elements.
    const reused = blocks.map((block) => take((line) => line.text === block.text));
    shownLines = blocks.map((block, i) => renderLine(block, reused[i]
      ?? take((line) => block.text.startsWith(line.text) || line.text.startsWith(block.text))));
    for (const line of old) line.node.remove();
    for (const { node } of shownLines) if (!node.isConnected) lines.append(node);
  }

  // Pages can hold several videos (previews, preloads); the one being watched is the biggest.
  function biggestVideo(test) {
    const area = (video) => video.offsetWidth * video.offsetHeight;
    return [...document.querySelectorAll("video")].filter(test).sort((a, b) => area(b) - area(a))[0];
  }

  // The visible part of the video, or the window if there is no video element to go by.
  function videoArea() {
    const rect = biggestVideo((video) => video.offsetWidth > 0)?.getBoundingClientRect();
    return {
      top: Math.max(0, rect?.top ?? 0, site.topEdge?.() ?? 0),
      bottom: Math.min(window.innerHeight, rect?.bottom ?? Infinity),
      left: rect?.left ?? 0,
      width: rect?.width ?? window.innerWidth,
    };
  }

  // Resized rows would overlap where the site had them, and second subtitles need room, so stack
  // rows that belong together again. The edge nearest the top or bottom of the video stays put.
  // `second` is { heights, position }, or null. Returns the new middles, the second language's last.
  function stackRows(blocks, groups, heights, area, second) {
    const size = area.bottom - area.top;
    const all = [...heights, ...(second?.heights ?? [])];
    const extra = all.map((_, i) => i).slice(blocks.length); // the second language's places in `all`
    const extraHeight = extra.reduce((sum, i) => sum + all[i], 0);
    const middles = [];
    const lowest = lowestOf(groups);
    if (second && lowest) {
      const { rows } = lowest;
      if (second.position === "under") rows.push(...extra);
      if (second.position === "above") rows.unshift(...extra);
      if (second.position === "lines") lowest.rows = alternate(rows, extra);
    }
    let upperEnd = area.top + size * 0.04; // where a second line at the top can start
    for (const { rows, top, bottom, middle } of groups) {
      const total = rows.reduce((sum, i) => sum + all[i], 0);
      const low = middle > (area.top + area.bottom) / 2;
      let start = low ? bottom - total : top;
      start -= size * appearance.styles.first.height / 100;
      // Keep it on the video, unless the page is scrolled so far that the subtitles are off it.
      if (middle > area.top && middle < area.bottom) {
        start = Math.max(area.top, Math.min(start, area.bottom - total));
      }
      for (const i of rows) {
        middles[i] = start + all[i] / 2;
        start += all[i];
      }
      if (!low) upperEnd = Math.max(upperEnd, start);
    }
    if (second && middles[extra[0]] === undefined) {
      const highest = area.bottom - extraHeight;
      const start = second.position === "top"
        ? upperEnd - size * appearance.styles.second.height / 100
        // Nothing in the first language right now: stay where the last second line was.
        : highest - (secondGap ?? 0.08) * size;
      let top = Math.max(area.top, Math.min(start, highest));
      for (const i of extra) {
        middles[i] = top + all[i] / 2;
        top += all[i];
      }
    } else if (second) {
      secondGap = (area.bottom - middles.at(-1) - all.at(-1) / 2) / size;
    }
    return middles;
  }

  // First, second, first, second. With fewer rows in the second language, its last row still
  // comes last: it belongs to everything above it.
  function alternate(first, second) {
    const skipped = Math.max(0, first.length - second.length);
    return [...first.flatMap((row, i) => (i < skipped ? [row] : [row, second[i - skipped]])),
      ...second.slice(first.length)].filter((row) => row !== undefined);
  }

  const lowestOf = (groups) => [...groups].sort((a, b) => b.middle - a.middle)[0];

  // Rows that are directly above each other, from top to bottom.
  function groupRows(blocks) {
    const left = (block) => (block.fromLeft ? block.x : block.x - block.width / 2);
    const groups = [];
    for (const i of [...blocks.keys()].sort((a, b) => blocks[a].y - blocks[b].y)) {
      const block = blocks[i];
      const group = groups.find(({ rows }) => {
        const above = blocks[rows.at(-1)];
        return block.y - above.y < (block.height + above.height) * 0.8 && block.y > above.y
          && left(block) < left(above) + above.width && left(above) < left(block) + block.width;
      });
      if (group) group.rows.push(i); else groups.push({ rows: [i] });
    }
    for (const group of groups) {
      const first = blocks[group.rows[0]];
      const last = blocks[group.rows.at(-1)];
      group.top = first.y - first.height / 2;
      group.bottom = last.y + last.height / 2;
      group.middle = (group.top + group.bottom) / 2;
    }

    return groups;
  }

  // ---------- Second subtitles ----------
  let secondShown = ""; // the last text in the second language
  let secondGap = null; // from the bottom of the video, as part of its height
  let firstSize = null; // the site's own text size, to scale the second line by
  const secondText = () => {
    const video = dual.active && biggestVideo((candidate) => candidate.offsetWidth > 0);
    return video ? dual.textAt(video.currentTime) : "";
  };

  // Puts a line at x (its left edge or its middle), but within the free width.
  function placeAcross(node, x, fromLeft, freeWidth) {
    const width = node.offsetWidth;
    // How much of the line is left of its x: only the edge of a background, or half of it.
    const before = fromLeft ? parseFloat(getComputedStyle(node).paddingLeft) : width / 2;
    const anchor = Math.max(before, Math.min(x, freeWidth - (width - before) - 12));
    node.style.left = `${fromLeft ? anchor - before : anchor}px`;
  }

  // One block per row, so that the second language fits in between.
  const splitRows = (blocks) => blocks.flatMap((block) => {
    const rows = block.text.split("\n").map((text) => text.trim()).filter(Boolean);
    const height = block.height / rows.length;
    return rows.map((text, i) => ({ ...block, text, height, y: block.y - block.height / 2 + height * (i + 0.5) }));
  });

  // Automatic captions start at the left, so that words stay put as more are added. Together with a
  // second language they look better centred. Rows that share their height with another stay put.
  const centreRows = (blocks, area) => blocks.map((block) => {
    if (!block.fromLeft) return block;
    const alone = blocks.every((other) => other === block || Math.abs(other.y - block.y) > block.height / 2);
    return { ...block, rolling: true, ...(alone && { fromLeft: false, x: Math.round(area.left + area.width / 2) }) };
  });

  // Breaks a text with fewer rows than the first language into as many, each getting a share of the
  // words like that of the row above it.
  function matchRows(text, first) {
    const rows = text.split("\n");
    const words = text.split(/\s+/);
    if (rows.length >= first.length || words.length < first.length) return rows;
    const total = first.reduce((sum, row) => sum + row.length, 0);
    const length = words.join(" ").length;
    const result = [];
    let share = 0;
    let used = 0;
    first.forEach((row, i) => {
      share += row.length / total;
      const left = first.length - i - 1; // rows that still need a word
      const taken = [];
      while (words.length > left && (!taken.length || !left || used + words[0].length / 2 < share * length)) {
        used += words[0].length + 1;
        taken.push(words.shift());
      }
      result.push(taken.join(" "));
    });
    return result;
  }

  // Draws the second language and returns the heights of its rows. Between two subtitles the last
  // one stays, invisible, so that the words around it don't jump up and down.
  function drawSecond(text, blocks, group, area, freeWidth) {
    if (text) secondShown = text;
    const between = dual.position === "lines" && group;
    const first = between ? group.rows.map((i) => blocks[i]) : [];
    // Automatic captions show an older row above the current one, so there's nothing to share out.
    const rows = !between ? [secondShown] : first.some((block) => block.rolling) ? secondShown.split("\n")
      : matchRows(secondShown, first.map((block) => block.text));
    while (secondBox.children.length > rows.length) secondBox.lastChild.remove();
    while (secondBox.children.length < rows.length) {
      secondBox.append(el("div", { className: "nfd-line nfd-second", dir: "auto" }));
    }
    const size = (firstSize ?? (area.bottom - area.top) * 0.045) * appearance.styles.second.size / 100;
    const middle = between && !first[0].fromLeft ? first[0].x : area.left + area.width / 2;
    return [...secondBox.children].map((node, i) => {
      node.style.visibility = text ? "" : "hidden";
      if (node.textContent !== (rows[i] || " ")) node.textContent = rows[i] || " ";
      node.style.fontSize = `${size}px`;
      node.style.maxWidth = `${Math.min(freeWidth, area.width) * 0.95}px`;
      placeAcross(node, middle, false, freeWidth);
      return node.offsetHeight;
    });
  }

  function sync() {
    if (!site.watching()) {
      if (root.isConnected) {
        root.remove();
        panel.hidden = true;
        paused = null;
      }
      document.documentElement.classList.remove("nfd-active");
      lastSignature = "";
      lines.replaceChildren();
      shownLines = [];
      secondBox.replaceChildren();
      secondShown = "";
      return;
    }
    if (pressingWord) return; // a word that moves mid-click would lose the click

    // In fullscreen only descendants of the fullscreen element are visible.
    const parent = document.fullscreenElement ?? document.body;
    if (!parent) return;
    if (root.parentNode !== parent) parent.append(root);

    if (dual.switching) { // another language is on for a moment: hide it, and keep what we have
      document.documentElement.classList.add("nfd-active");
      return;
    }

    let blocks = (site.wholeBlocks ? wholeBlocks() : textRows()).filter((block) => block.text);

    // With nothing readable (e.g. picture-based subtitles) leave the site's own visible.
    document.documentElement.classList.toggle("nfd-active", blocks.length > 0);

    // Keep subtitles clear of the open panel.
    const freeWidth = window.innerWidth - panel.offsetWidth;
    const visibleArea = appearance.movesRows || dual.active ? videoArea() : null;
    const area = visibleArea && visibleArea.bottom > visibleArea.top ? visibleArea : null;
    const second = dual.active && area ? secondText() : null; // "" between two subtitles
    if (second !== null) blocks = centreRows(blocks, area);
    if (second !== null && dual.position === "lines") blocks = splitRows(blocks);
    if (blocks.length) firstSize = Math.max(...blocks.map((block) => block.size));
    const signature = JSON.stringify([settings.language, blocks, freeWidth, appearance.styles, area,
      second, dual.position]);
    if (signature === lastSignature) return;
    lastSignature = signature;
    renderLines(blocks);
    updateLanguage(blocks);
    shownLines.forEach(({ node }, i) => {
      const { x, y, size, fromLeft } = blocks[i];
      const scaled = size * appearance.styles.first.size / 100;
      node.classList.toggle("nfd-from-left", Boolean(fromLeft));
      node.style.top = `${y}px`;
      node.style.fontSize = `${scaled}px`;
      node.style.maxWidth = `${Math.min(freeWidth, area?.width ?? Infinity) * 0.95}px`;
      placeAcross(node, x, fromLeft, freeWidth);
    });
    if (second === null) secondBox.replaceChildren();
    if (area) {
      const groups = groupRows(blocks);
      const extra = second === null ? null : {
        heights: drawSecond(second, blocks, lowestOf(groups), area, freeWidth), position: dual.position,
      };
      const middles = stackRows(blocks, groups, shownLines.map(({ node }) => node.offsetHeight), area, extra);
      [...shownLines.map(({ node }) => node), ...secondBox.children].forEach((node, i) => {
        node.style.top = `${middles[i]}px`;
      });
    }
  }

  let syncQueued = false;
  function queueSync() {
    if (syncQueued) return;
    syncQueued = true;
    requestAnimationFrame(() => { syncQueued = false; sync(); });
  }

  const appearance = globalThis.nfdAppearance({
    ext,
    el,
    onChange: () => { appearance.apply(lines, "first"); appearance.apply(secondBox, "second"); queueSync(); },
    canMove: (line) => line === "first" || dual.position === "top", // otherwise it follows the first
  });
  const dual = globalThis.nfdDual({ ext, el, site, onChange: queueSync });
  languageSelect.parentNode.after(...dual.controls);
  // Subtitle changes in the second language don't show up as changes to the page.
  let lastSecond = "";
  setInterval(() => {
    const text = secondText();
    if (text !== lastSecond) { lastSecond = text; queueSync(); }
  }, 80);

  // ---------- Events ----------
  // The word being looked up stays lit in the subtitle.
  let litWord = null;
  function lightWord(node) {
    litWord?.classList.remove("nfd-lit");
    litWord = node;
    litWord?.classList.add("nfd-lit");
  }

  function handleClick(target) {
    if (target.closest(".nfd-word")) {
      if (settings.pause) {
        const video = biggestVideo((candidate) => !candidate.paused);
        if (video) { video.pause(); paused = { video, id: site.videoId?.() }; }
      }
      const sentence = shownLines.map((line) => line.text).join(" ").replace(/\s+/g, " ");
      lightWord(target.closest(".nfd-word"));
      lookup(target.textContent, { sentence });
    } else if (target.closest(".nfd-saved-word")) {
      const item = savedRows.get(target);
      lightWord(null);
      lookup(item.word, item);
    } else if (target.closest(".nfd-remove")) {
      removeOrRestore(target);
    } else if (target.closest(".nfd-export")) {
      exportSaved(target.dataset.format);
    } else if (target === saveButton) {
      toggleSaved();
    } else if (target === savedButton) {
      lightWord(null);
      showSaved();
    } else if (target.closest(".nfd-recent-word")) {
      lightWord(null);
      lookup(target.textContent);
    } else if (target === offlineButton) {
      handleOfflineButton();
    } else if (target === appearanceButton) {
      toggleAppearance();
    } else if (appearance.click(target)) {
      // handled there
    } else if (target === searchButton) {
      search();
    } else if (target === closeButton) {
      closePanel();
    }
  }

  let pressInRoot = false;
  let pressingWord = false;
  let releaseTimer;
  function release() {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => { pressingWord = false; queueSync(); }, 50); // after the click event
  }
  window.addEventListener("pointerdown", (event) => {
    clearTimeout(releaseTimer);
    pressInRoot = event.target instanceof Element && root.contains(event.target);
    pressingWord = pressInRoot && Boolean(event.target.closest(".nfd-word"));
  }, true);
  for (const type of ["pointerup", "pointercancel", "blur"]) {
    window.addEventListener(type, () => { if (pressingWord) release(); }, true);
  }

  // Window capture runs before the site's handlers, so our clicks don't toggle
  // playback and typing in the search box doesn't trigger player shortcuts.
  const swallowed = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick",
    "touchstart", "touchend", "wheel", "keydown", "keyup", "keypress"];
  for (const type of swallowed) {
    window.addEventListener(type, (event) => {
      if (type === "keydown" && event.altKey && event.code === "KeyD" && root.isConnected) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (panel.hidden) { openPanel(); input.focus(); } else closePanel();
        return;
      }
      if (type === "keydown" && event.altKey && event.code === "KeyS" && !event.repeat && root.isConnected) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!dual.toggle() && panel.hidden) openPanel(); // nothing chosen yet: show where to choose
        return;
      }
      if (!(event.target instanceof Element) || !root.contains(event.target)) return;
      // A drag that began in the player (seek bar, volume) must still see its own end.
      if (!pressInRoot && ["pointerup", "mouseup", "touchend"].includes(type)) return;
      event.stopImmediatePropagation();
      if (!event.isTrusted) return; // made by a script in the page, not by the viewer
      if (type === "click") handleClick(event.target);
      if (type === "keydown" && event.key === "Escape") closePanel();
      if (type === "keydown" && event.key === "Enter" && event.target === input && !event.isComposing) {
        search();
      }
    }, { capture: true, passive: type === "wheel" || type.startsWith("touch") });
  }

  function saveSettings() {
    ext.storage.local.set({ ...settings });
  }
  languageSelect.addEventListener("change", () => {
    settings.auto = languageSelect.value === "auto";
    if (!settings.auto) settings.language = languageSelect.value;
    saveSettings();
    showLanguage();
    if (settings.auto) lastSignature = ""; // read the subtitles on screen again
    sync();
    refreshOffline();
    if (current) lookup(current.word, { sentence: current.sentence });
  });
  pauseBox.addEventListener("change", () => {
    settings.pause = pauseBox.checked;
    saveSettings();
  });

  ext.storage.local.get(["language", "auto", "pause"]).then((stored) => {
    if (stored.language in LANGUAGES) settings.language = stored.language;
    if (typeof stored.auto === "boolean") settings.auto = stored.auto;
    if (typeof stored.pause === "boolean") settings.pause = stored.pause;
    showLanguage();
    pauseBox.checked = settings.pause;
    queueSync();
  });

  new MutationObserver((mutations) => {
    if (mutations.some((m) => !root.contains(m.target))) queueSync();
  }).observe(document, { childList: true, subtree: true, characterData: true });
  document.addEventListener("fullscreenchange", queueSync);
  window.addEventListener("resize", queueSync);
  window.addEventListener("scroll", queueSync, { capture: true, passive: true });
  // Catches moves made through styles alone, e.g. when the player controls appear.
  setInterval(sync, 250);
})();
