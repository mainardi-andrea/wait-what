// Second subtitles: finds the site's other subtitle tracks, loads the one in the chosen language,
// and knows what it says at a given moment. content.js draws it.
globalThis.nfdDual = ({ ext, el, site, onChange }) => {
  const POSITIONS = { lines: "Line by line", under: "Under the first", above: "Above the first", top: "At the top" };
  const RANK = ["subtitles", "captions", "automatic", "translated"]; // best first
  const TRIES = 3;

  // language "" means off; `last` is what to turn back on
  let choice = { language: "", position: "lines", last: "" };
  let listed = { video: "", tracks: [] };
  let loaded = null; // { key, cues }
  let failed = { key: "", count: 0, error: "" };
  let loading = "";
  let switching = false;

  // ---------- Talking to the script in the page ----------
  const pending = new Map();
  let lastId = 0;
  document.addEventListener("nfd-response", (event) => {
    let message;
    try { message = JSON.parse(event.detail); } catch { return; }
    if (typeof message.switching === "boolean") {
      switching = message.switching;
      onChange();
      return;
    }
    pending.get(message.id)?.(message);
  });

  function ask(type, track, timeout) {
    const id = ++lastId;
    return new Promise((resolve, reject) => {
      const finish = ({ result, error }) => {
        clearTimeout(timer);
        pending.delete(id);
        if (error) reject(new Error(error)); else resolve(result);
      };
      const timer = setTimeout(() => finish({ error: "the player didn't answer" }), timeout);
      pending.set(id, finish);
      document.dispatchEvent(new CustomEvent("nfd-request", { detail: JSON.stringify({ id, type, track }) }));
    });
  }

  // ---------- Tracks ----------
  const base = (language) => language.toLowerCase().split("-")[0];

  // The best track for a language: "es-ES" if asked for and there, otherwise any Spanish.
  function trackFor(language) {
    const best = (tracks) => tracks.sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind))[0];
    return best(listed.tracks.filter((track) => track.language === language))
      ?? best(listed.tracks.filter((track) => base(track.language) === base(language)));
  }

  const keyOf = (track) => `${listed.video} ${track.id}`;
  const wanted = () => (choice.language ? trackFor(choice.language) : undefined);

  async function load() {
    const track = wanted();
    if (!track || loading) return;
    const key = keyOf(track);
    if (loaded?.key === key || (failed.key === key && failed.count >= TRIES)) return;
    loading = key;
    showStatus();
    try {
      const cues = globalThis.nfdReadCues(await ask("load", track.id, 15_000));
      if (!cues.length) throw new Error("the file has no text in it");
      loaded = { key, cues };
      failed = { key: "", count: 0, error: "" };
    } catch (error) {
      failed = { key, count: failed.key === key ? failed.count + 1 : 1, error: String(error.message || error) };
    }
    loading = "";
    switching = false;
    showStatus();
    onChange();
  }

  // Runs every two seconds: videos change without a page load, and lists arrive late.
  async function refresh() {
    if (!site.tracks || !site.watching()) return;
    const next = await ask("list", null, 1000).catch(() => null);
    if (!next) return;
    if (JSON.stringify(next) !== JSON.stringify(listed)) {
      listed = next;
      showLanguages();
    }
    load();
  }

  function cuesNow() {
    const track = wanted();
    return track && loaded?.key === keyOf(track) && !site.adShowing?.() ? loaded.cues : null;
  }

  // ---------- Controls ----------
  const languageSelect = el("select");
  languageSelect.setAttribute("aria-label", "Second subtitles");
  const positionSelect = el("select", {}, ...Object.entries(POSITIONS).map(([value, textContent]) => el("option", { value, textContent })));
  positionSelect.setAttribute("aria-label", "Position of the second subtitles");
  const status = el("div", { className: "nfd-note nfd-dual-status", hidden: true });

  function showLanguages() {
    const option = (track) => el("option", { value: track.language, textContent: track.name });
    const languages = [...new Set(listed.tracks.map((track) => track.language))]
      .map((language) => ({ ...trackFor(language) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const translated = languages.filter((track) => track.kind === "translated");
    const off = el("option", { value: "", textContent: site.tracks ? "Off" : "Not on this site yet" });
    languageSelect.replaceChildren(off, ...languages.filter((track) => track.kind !== "translated").map(option));
    if (translated.length) {
      languageSelect.append(el("optgroup", { label: "Translated by the site" }, ...translated.map(option)));
    }
    const track = wanted();
    if (choice.language && !track && site.tracks) {
      const name = new Intl.DisplayNames(["en"], { type: "language", fallback: "code" }).of(choice.language);
      languageSelect.append(el("option", { value: choice.language, textContent: `${name} (not available)` }));
    }
    languageSelect.value = track?.language ?? choice.language;
    languageSelect.disabled = !site.tracks;
    positionSelect.value = choice.position;
    positionSelect.hidden = !choice.language || !site.tracks;
    showStatus();
  }

  function showStatus() {
    const track = wanted();
    status.textContent = !track ? ""
      : loading === keyOf(track) ? "Loading the second subtitles…"
      : failed.key === keyOf(track) ? `Second subtitles: ${failed.error}.` : "";
    status.hidden = !status.textContent;
  }

  function choose(values) {
    choice = { ...choice, ...values };
    if (choice.language) choice.last = choice.language;
    failed = { key: "", count: 0, error: "" }; // choosing again is also a way to retry
    ext.storage.local.set({ second: choice }).catch(() => {});
    showLanguages();
    load();
    onChange();
  }
  languageSelect.addEventListener("change", () => choose({ language: languageSelect.value }));
  positionSelect.addEventListener("change", () => choose({ position: positionSelect.value }));

  ext.storage.local.get("second").then(({ second }) => {
    if (typeof second?.language === "string") choice.language = second.language;
    if (typeof second?.last === "string") choice.last = second.last;
    if (Object.hasOwn(POSITIONS, second?.position)) choice.position = second.position;
    showLanguages();
    refresh();
  }, () => {});
  showLanguages();
  setInterval(refresh, 2000);

  return {
    controls: [el("div", { className: "nfd-options" }, el("span", { className: "nfd-label", textContent: "Second" }), languageSelect, positionSelect), status],
    refresh,
    // Returns false when no language has been chosen yet.
    toggle() {
      if (!site.tracks || !choice.last) return false;
      choose({ language: choice.language ? "" : choice.last });
      return true;
    },
    // While the page script borrows the player's subtitle track, what's on screen is not the viewer's choice.
    get switching() { return switching; },
    get active() { return Boolean(cuesNow()); },
    get position() { return choice.position; },
    textAt: (time) => (cuesNow() ?? []).filter((cue) => cue.start <= time && time < cue.end)
      .map((cue) => cue.text).join("\n"),
  };
};
