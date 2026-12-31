// How our subtitles look, with separate settings for the first and the second line (dual.js).
globalThis.nfdAppearance = ({ ext, el, onChange, canMove }) => {
  const PLAIN = { // the look in content.css
    size: 100, shade: 0, background: "none", opacity: 75, spacing: 130, height: 0,
  };
  const DEFAULTS = {
    first: PLAIN,
    second: { ...PLAIN, size: 75, shade: 20 }, // quieter, so that the first line stands out
  };
  const BACKGROUNDS = { None: "none", Black: "#000000", White: "#ffffff" };
  const SLIDERS = {
    size: ["Text size", 20, 180, 5],
    shade: ["Text colour", 0, 100, 5], // from white to black
    opacity: ["Strength", 10, 100, 5], // of the background
    spacing: ["Line spacing", 100, 200, 10],
    height: ["Move up or down", -20, 60, 2],
  };

  const styles = { first: { ...DEFAULTS.first }, second: { ...DEFAULTS.second } };

  function use(stored) {
    for (const name of Object.keys(styles)) styles[name] = checked(stored?.[name], DEFAULTS[name]);
  }

  function checked(stored, defaults) {
    // Only the settings we still have: earlier versions also saved fonts, edges and other colours.
    const next = Object.fromEntries(Object.keys(defaults).map((key) => [key, stored?.[key] ?? defaults[key]]));
    for (const [key, [, min, max]] of Object.entries(SLIDERS)) {
      next[key] = Number.isFinite(next[key]) ? Math.min(max, Math.max(min, next[key])) : defaults[key];
    }
    if (!Object.values(BACKGROUNDS).includes(next.background)) next.background = defaults.background;
    return next;
  }

  const grey = (shade) => `#${Math.round(255 * (1 - shade / 100)).toString(16).padStart(2, "0").repeat(3)}`;

  // An empty value removes the property, which leaves the look in content.css.
  function apply(node, name) {
    const style = styles[name];
    const set = (name, value) => (value ? node.style.setProperty(name, value) : node.style.removeProperty(name));
    const changed = (key, value) => (style[key] === PLAIN[key] ? "" : value);
    const alpha = Math.round(style.opacity * 2.55).toString(16).padStart(2, "0");
    const hasBackground = style.background !== "none";
    set("--nfd-color", changed("shade", grey(style.shade)));
    set("--nfd-background", hasBackground ? style.background + alpha : "");
    set("--nfd-padding", hasBackground ? "0 .35em" : "");
    set("--nfd-spacing", changed("spacing", String(style.spacing / 100)));
    // Dark text needs a light shadow to stand out from the picture.
    set("--nfd-shadow", style.shade > 50 ? "0 0 4px #fff, 0 0 8px #fff, 1px 1px 2px #fff" : "");
  }

  // ---------- Settings ----------
  let saveTimer;
  let refreshers = [];
  function change(line, values) {
    Object.assign(styles[line], values);
    refreshers.forEach((refresh) => refresh());
    onChange();
    clearTimeout(saveTimer); // sliders send many changes a second
    saveTimer = setTimeout(() => ext.storage.local.set({ appearance: styles }).catch(() => {}), 300);
  }

  function row(label, ...controls) {
    return el("div", { className: "nfd-setting" }, el("span", { textContent: label }), ...controls);
  }

  function slider(line, key) {
    const [label, min, max, step] = SLIDERS[key];
    const input = el("input", { type: "range", min, max, step, className: `nfd-slide-${key}` });
    input.setAttribute("aria-label", `${key === "opacity" ? "Background strength" : label}, ${line} subtitles`);
    input.addEventListener("input", () => change(line, { [key]: Number(input.value) }));
    const value = el("span", { className: "nfd-value" });
    const node = row(label, input, ...(key === "shade" ? [] : [value]));
    refreshers.push(() => {
      const style = styles[line];
      input.value = style[key];
      value.textContent = `${key === "height" && style[key] > 0 ? "+" : ""}${style[key]}%`;
      if (key === "shade") {
        input.style.setProperty("--nfd-shade", grey(style.shade));
        input.setAttribute("aria-valuetext", { 0: "White", 100: "Black" }[style.shade] ?? `Grey, ${style.shade}% black`);
      }
      if (key === "opacity") node.hidden = style.background === "none";
      if (key === "height") node.hidden = !canMove(line);
    });
    return node;
  }

  const backgrounds = (line) => row("Background",
    el("div", { className: "nfd-tiles" }, ...Object.entries(BACKGROUNDS).map(([name, value]) => {
      const button = el("button", { type: "button", className: "nfd-tile", title: name });
      button.setAttribute("aria-label", `Background, ${line} subtitles: ${name}`);
      button.dataset.line = line;
      button.dataset.value = value;
      button.style.background = value === "none"
        ? "linear-gradient(to top right, transparent 47%, #ff6b6b 47% 53%, transparent 53%)" : value;
      refreshers.push(() => button.setAttribute("aria-pressed", String(styles[line].background === value)));
      return button;
    })));

  const section = (line, title) => el("section", { className: "nfd-section" },
    el("h3", { textContent: title }),
    slider(line, "size"), slider(line, "shade"), backgrounds(line), slider(line, "opacity"),
    slider(line, "spacing"), slider(line, "height"));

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
    const reset = el("button", { type: "button", className: "nfd-reset", textContent: "Reset" });
    refreshers.push(() => {
      reset.disabled = Object.keys(styles).every((line) =>
        Object.keys(PLAIN).every((key) => styles[line][key] === DEFAULTS[line][key]));
      for (const [name, sample] of Object.entries(samples)) {
        apply(sample, name);
        sample.style.fontSize = `${20 * styles[name].size / 100}px`;
      }
    });
    const nodes = [
      el("div", { className: "nfd-heading" },
        el("h2", { className: "nfd-page-title", textContent: "Subtitle appearance" }), reset),
      el("div", { className: "nfd-preview" }, scene(), samples.first, samples.second),
      section("first", "First subtitles"),
      section("second", "Second subtitles"),
    ];
    refreshers.forEach((refresh) => refresh());
    return nodes;
  }

  // Clicks reach the panel through content.js. Returns whether this one was ours.
  function click(target) {
    if (target.classList.contains("nfd-tile")) change(target.dataset.line, { background: target.dataset.value });
    else if (target.classList.contains("nfd-reset")) for (const line of Object.keys(styles)) change(line, DEFAULTS[line]);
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
        || ["size", "spacing", "height"].some((key) => styles.first[key] !== PLAIN[key]);
    },
  };
};
