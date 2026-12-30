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
    opacity: ["Background strength", 10, 100, 5, "%", "Strength"],
    spacing: ["Line spacing", 100, 200, 10, "%"],
    height: ["Move up or down", -20, 60, 2, "%", "Move up"],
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
    return el("div", { className: "nfd-setting" }, el("span", { textContent: label }), ...controls);
  }

  function slider(key) {
    const [label, min, max, step, unit, short = label] = SLIDERS[key];
    const input = el("input", { type: "range", min, max, step });
    input.setAttribute("aria-label", label);
    const value = el("span", { className: "nfd-value" });
    input.addEventListener("input", () => change({ [key]: Number(input.value) }));
    const node = row(short, input, value);
    refreshers.push(() => {
      const style = styles[line];
      input.value = style[key];
      value.textContent = `${key === "height" && style[key] > 0 ? "+" : ""}${style[key]}${unit}`;
      if (key === "opacity") node.hidden = style.background === "none";
      if (key === "height") node.hidden = !canMove(line);
    });
    return node;
  }

  // A row of buttons that each show what they do. `draw` paints one, given its value.
  function tiles(key, label, options, draw) {
    const box = el("div", { className: "nfd-tiles" }, ...options.map(([name, value]) => {
      const button = el("button", { type: "button", className: "nfd-tile", title: name });
      button.setAttribute("aria-label", `${label}: ${name}`);
      button.dataset.key = key;
      button.dataset.value = value;
      draw(button, value);
      refreshers.push(() => button.setAttribute("aria-pressed", String(styles[line][key] === value)));
      return button;
    }));
    return row(label, box);
  }

  const colorTiles = (key, label, colors) => tiles(key, label, Object.entries(colors), (button, color) => {
    button.style.background = color === "none"
      ? "linear-gradient(to top right, transparent 47%, #ff6b6b 47% 53%, transparent 53%)" : color;
  });

  // "Aa" in each option's own lettering.
  const letterTiles = (key, label, options, property) =>
    tiles(key, label, Object.entries(options).map(([value, [name]]) => [name, value]), (button, value) => {
      button.textContent = "Aa";
      button.classList.add(`nfd-tile-${key}`);
      button.style[property] = options[value][1];
    });

  // A film-like view behind the preview: mountains at dusk, with light and dark parts to check the
  // subtitles against.
  function scene() {
    const svg = (tag, attributes, ...children) => {
      const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      node.append(...children);
      return node;
    };
    const gradient = (tag, id, attributes, stops) => svg(tag, { id, ...attributes },
      ...stops.map(([offset, color, opacity = 1]) => svg("stop", { offset, "stop-color": color, "stop-opacity": opacity })));
    const down = { x1: 0, y1: 0, x2: 0, y2: 1 };
    return svg("svg", { class: "nfd-scene", viewBox: "0 0 360 112", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" },
      svg("defs", {},
        gradient("linearGradient", "nfd-sky", down, [[0, "#2b3a67"], [.35, "#7a5c86"], [.62, "#e08e79"], [.85, "#f8cf9a"]]),
        gradient("radialGradient", "nfd-glow", {}, [[0, "#fff3d0", .9], [.15, "#ffe2a8", .55], [.4, "#ffd59a", .22], [.7, "#ffd59a", .06], [1, "#ffd59a", 0]]),
        gradient("linearGradient", "nfd-far", down, [[0, "#8a6a8c"], [1, "#c98f8d"]]),
        gradient("linearGradient", "nfd-middle", down, [[0, "#54496f"], [1, "#86647f"]]),
        gradient("linearGradient", "nfd-near", down, [[0, "#262a48"], [1, "#151a30"]])),
      svg("rect", { width: 360, height: 112, fill: "url(#nfd-sky)" }),
      svg("circle", { cx: 316, cy: 42, r: 90, fill: "url(#nfd-glow)" }),
      svg("circle", { cx: 316, cy: 42, r: 8, fill: "#fff6de" }),
      svg("path", { fill: "url(#nfd-far)", d: "M0 74 L26 60 L44 66 L78 42 L98 54 L112 49 L146 70 L176 60 L204 72 L236 64 L268 73 L300 56 L322 64 L344 52 L360 60 V112 H0Z" }),
      svg("path", { fill: "url(#nfd-middle)", d: "M0 72 L20 64 L52 82 L84 70 L118 88 L160 78 L196 90 L238 80 L276 88 L312 70 L336 78 L360 66 V112 H0Z" }),
      svg("path", { fill: "url(#nfd-near)", d: "M0 90 C40 82 70 98 118 96 S200 104 240 98 S320 86 360 92 V112 H0Z" }));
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
    const group = (...rows) => el("div", { className: "nfd-group" }, ...rows);
    const reset = el("button", { type: "button", className: "nfd-reset" });
    refreshers.push(() => {
      reset.textContent = `Reset ${line}`;
      reset.disabled = Object.keys(PLAIN).every((key) => styles[line][key] === DEFAULTS[line][key]);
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
      el("div", { className: "nfd-heading" },
        el("h2", { className: "nfd-page-title", textContent: "Subtitle appearance" }), reset),
      el("div", { className: "nfd-preview" }, scene(), samples.first, samples.second),
      el("div", { className: "nfd-tabs" }, ...tabs),
      group(
        slider("size"),
        colorTiles("color", "Text colour", COLORS),
        letterTiles("font", "Font", FONTS, "fontFamily"),
        row("Bold", bold),
        letterTiles("edge", "Edge", EDGES, "textShadow"),
      ),
      group(colorTiles("background", "Background", BACKGROUNDS), slider("opacity")),
      group(slider("spacing"), slider("height")),
    ];
    refreshers.forEach((refresh) => refresh());
    return nodes;
  }

  // Clicks reach the panel through content.js. Returns whether this one was ours.
  function click(target) {
    if (target.classList.contains("nfd-tile")) change({ [target.dataset.key]: target.dataset.value });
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
