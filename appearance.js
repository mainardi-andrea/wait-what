// How our subtitles look, with separate settings for the first and the second line (dual.js).
globalThis.nfdAppearance = ({ ext, el, onChange, canMove }) => {
  const PLAIN = { // the look in content.css
    size: 100, color: "#ffffff", background: "none", opacity: 75, font: "default", bold: false,
    edge: "shadow", spacing: 130, height: 0,
  };
  const DEFAULTS = {
    first: PLAIN,
    second: { ...PLAIN, size: 75, color: "#c8c8c8" }, // quieter, so that the first line stands out
  };
  const COLORS = {
    White: "#ffffff", "Light grey": "#c8c8c8", Yellow: "#ffe45c", Cyan: "#7fe9ff", Green: "#8df08d", Black: "#000000",
  };
  const BACKGROUNDS = { None: "none", Black: "#000000", Grey: "#3c3c3c", Blue: "#10264f", White: "#ffffff" };
  const FONTS = {
    default: ["Default", ""],
    sans: ["Sans-serif", "Verdana, Arial, sans-serif"],
    serif: ["Serif", "Georgia, 'Times New Roman', serif"],
    mono: ["Typewriter", "Menlo, Consolas, 'Courier New', monospace"],
    rounded: ["Rounded", "ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif"],
  };
  const outline = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]
    .map(([x, y]) => `${x * 0.07}em ${y * 0.07}em 0 var(--nfd-edge)`).join(", ");
  const EDGES = { shadow: ["Shadow", ""], outline: ["Outline", outline], none: ["None", "none"] };
  const SLIDERS = {
    size: ["Text size", 50, 250, 10, "%"],
    opacity: ["Background strength", 10, 100, 5, "%"],
    spacing: ["Line spacing", 100, 200, 10, "%"],
    height: ["Move up or down", -20, 60, 2, "%"],
  };

  const styles = { first: { ...DEFAULTS.first }, second: { ...DEFAULTS.second } };
  let line = "first"; // the one being edited

  function use(stored) {
    for (const name of Object.keys(styles)) styles[name] = checked(stored?.[name], DEFAULTS[name]);
  }

  function checked(stored, defaults) {
    const next = { ...defaults, ...stored };
    for (const [key, [, min, max]] of Object.entries(SLIDERS)) {
      next[key] = Number.isFinite(next[key]) ? Math.min(max, Math.max(min, next[key])) : defaults[key];
    }
    if (!Object.hasOwn(FONTS, next.font)) next.font = defaults.font;
    if (!Object.hasOwn(EDGES, next.edge)) next.edge = defaults.edge;
    return next;
  }

  // An empty value removes the property, which leaves the look in content.css.
  function apply(node, name) {
    const style = styles[name];
    const set = (name, value) => (value ? node.style.setProperty(name, value) : node.style.removeProperty(name));
    const changed = (key, value) => (style[key] === PLAIN[key] ? "" : value);
    const alpha = Math.round(style.opacity * 2.55).toString(16).padStart(2, "0");
    const hasBackground = style.background !== "none";
    set("--nfd-color", changed("color", style.color));
    set("--nfd-background", hasBackground ? style.background + alpha : "");
    set("--nfd-padding", hasBackground ? "0 .35em" : "");
    set("--nfd-font", FONTS[style.font][1]);
    set("--nfd-weight", style.bold ? "700" : "");
    set("--nfd-spacing", changed("spacing", String(style.spacing / 100)));
    set("--nfd-shadow", EDGES[style.edge][1]);
    set("--nfd-edge", style.color === "#000000" ? "#fff" : "#000");
  }

  // ---------- Settings ----------
  let saveTimer;
  let refreshers = [];
  function change(values) {
    Object.assign(styles[line], values);
    refreshers.forEach((refresh) => refresh());
    onChange();
    clearTimeout(saveTimer); // sliders send many changes a second
    saveTimer = setTimeout(() => ext.storage.local.set({ appearance: styles }).catch(() => {}), 300);
  }

  function row(label, ...controls) {
    return el("div", { className: "nfd-setting" }, el("span", { textContent: label }), el("div", {}, ...controls));
  }

  function slider(key) {
    const [label, min, max, step, unit] = SLIDERS[key];
    const input = el("input", { type: "range", min, max, step });
    input.setAttribute("aria-label", label);
    const value = el("span", { className: "nfd-value" });
    input.addEventListener("input", () => change({ [key]: Number(input.value) }));
    const node = row(label, input, value);
    refreshers.push(() => {
      const style = styles[line];
      input.value = style[key];
      value.textContent = `${key === "height" && style[key] > 0 ? "+" : ""}${style[key]}${unit}`;
      if (key === "opacity") node.hidden = style.background === "none";
      if (key === "height") node.hidden = !canMove(line);
    });
    return node;
  }

  function choice(key, label, options) {
    const select = el("select", {}, ...Object.entries(options).map(([value, [name]]) =>
      el("option", { value, textContent: name })));
    select.setAttribute("aria-label", label);
    select.addEventListener("change", () => change({ [key]: select.value }));
    refreshers.push(() => { select.value = styles[line][key]; });
    return row(label, select);
  }

  function swatches(key, label, colors) {
    return row(label, ...Object.entries(colors).map(([name, color]) => {
      const button = el("button", { type: "button", className: "nfd-swatch", title: name });
      button.setAttribute("aria-label", `${label}: ${name}`);
      button.style.background = color === "none"
        ? "linear-gradient(to top right, #222 46%, #e33 46% 54%, #222 54%)" : color;
      button.dataset.key = key;
      button.dataset.value = color;
      refreshers.push(() => button.setAttribute("aria-pressed", String(styles[line][key] === color)));
      return button;
    }));
  }

  // The settings page of the panel, as a list of nodes.
  function form() {
    refreshers = [];
    const samples = {
      first: el("div", { className: "nfd-line nfd-sample", textContent: "The first subtitles" }),
      second: el("div", { className: "nfd-line nfd-sample", textContent: "The second subtitles" }),
    };
    const tabs = Object.entries({ first: "First", second: "Second" }).map(([name, textContent]) => {
      const button = el("button", { type: "button", className: "nfd-tab", textContent });
      button.dataset.line = name;
      refreshers.push(() => button.setAttribute("aria-pressed", String(line === name)));
      return button;
    });
    const bold = el("input", { type: "checkbox" });
    bold.setAttribute("aria-label", "Bold");
    bold.addEventListener("change", () => change({ bold: bold.checked }));
    refreshers.push(() => {
      bold.checked = styles[line].bold;
      for (const [name, sample] of Object.entries(samples)) {
        apply(sample, name);
        sample.style.fontSize = `${20 * styles[name].size / 100}px`;
      }
    });
    const nodes = [
      el("div", { className: "nfd-heading" }, el("h2", { textContent: "Subtitle appearance" }),
        el("button", { type: "button", className: "nfd-reset", textContent: "Reset" })),
      el("div", { className: "nfd-preview" }, samples.first, samples.second),
      el("div", { className: "nfd-tabs" }, ...tabs),
      slider("size"),
      swatches("color", "Text colour", COLORS),
      swatches("background", "Background", BACKGROUNDS),
      slider("opacity"),
      choice("font", "Font", FONTS),
      row("Bold", bold),
      choice("edge", "Edge", EDGES),
      slider("spacing"),
      slider("height"),
    ];
    refreshers.forEach((refresh) => refresh());
    return nodes;
  }

  // Clicks reach the panel through content.js. Returns whether this one was ours.
  function click(target) {
    if (target.classList.contains("nfd-swatch")) change({ [target.dataset.key]: target.dataset.value });
    else if (target.classList.contains("nfd-reset")) change({ ...DEFAULTS[line] });
    else if (target.classList.contains("nfd-tab")) { line = target.dataset.line; refreshers.forEach((refresh) => refresh()); }
    else return false;
    return true;
  }

  ext.storage.local.get("appearance").then(({ appearance }) => { use(appearance); onChange(); }, () => {});
  ext.storage.onChanged.addListener((changes, area) => {
    // Only from other tabs: our own saves come back late, and would undo a slider still moving.
    if (area !== "local" || !changes.appearance || !document.hidden) return;
    use(changes.appearance.newValue);
    refreshers.forEach((refresh) => refresh());
    onChange();
  });

  return {
    apply,
    form,
    click,
    styles,
    // Whether the first line's rows need new positions, or can stay exactly where the site has them.
    get movesRows() {
      return styles.first.background !== "none"
        || ["size", "spacing", "height", "font", "bold"].some((key) => styles.first[key] !== PLAIN[key]);
    },
  };
};
