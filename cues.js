// Reads subtitle files: TTML (Netflix), WebVTT, and YouTube's JSON. Returns a list of
// { start, end, text } in seconds, in order.
globalThis.nfdReadCues = (() => {
  // "01:02:03.500", "02:03.500", "01:02:03:12" (frames), "3723500t" (ticks), "3.5s", "3500ms"
  function seconds(value, tickRate = 1, frameRate = 30) {
    if (!value) return NaN;
    const unit = value.match(/^([\d.]+)(ms|[hmstf])$/);
    if (unit) {
      return Number(unit[1]) * { h: 3600, m: 60, s: 1, ms: 0.001, t: 1 / tickRate, f: 1 / frameRate }[unit[2]];
    }
    const [clock, frames] = value.split(":").length > 3
      ? [value.slice(0, value.lastIndexOf(":")), value.slice(value.lastIndexOf(":") + 1)] : [value, 0];
    return clock.replace(",", ".").split(":").reduce((sum, part) => sum * 60 + Number(part), 0) + Number(frames) / frameRate;
  }

  function ttml(source) {
    const xml = new DOMParser().parseFromString(source, "application/xml");
    const attribute = (node, name) => [...node.attributes].find((item) => item.localName === name)?.value;
    const root = xml.documentElement;
    const frameRate = Number(attribute(root, "frameRate")) || 30;
    const tickRate = Number(attribute(root, "tickRate")) || frameRate;
    const textOf = (node) => (node.nodeType === Node.TEXT_NODE ? node.data.replace(/\s+/g, " ")
      : node.localName === "br" ? "\n"
      : node.localName === "metadata" ? "" : [...node.childNodes].map(textOf).join(""));
    return [...xml.getElementsByTagNameNS("*", "p")].map((node) => {
      const start = seconds(attribute(node, "begin"), tickRate, frameRate);
      const end = attribute(node, "end");
      return {
        start,
        end: end ? seconds(end, tickRate, frameRate) : start + seconds(attribute(node, "dur"), tickRate, frameRate),
        text: textOf(node),
      };
    });
  }

  const ENTITIES = { amp: "&", lt: "<", gt: ">", nbsp: " ", lrm: "\u200e", rlm: "\u200f" };
  function webvtt(source) {
    return source.replace(/\r\n?/g, "\n").split(/\n{2,}/).flatMap((block) => {
      const match = block.match(/^(?:.*\n)?((?:\d+:)?\d+:\d+[.,]\d+)\s+-->\s+((?:\d+:)?\d+:\d+[.,]\d+).*\n([\s\S]+)/);
      if (!match) return [];
      return [{
        start: seconds(match[1]), end: seconds(match[2]),
        text: match[3].replace(/<[^>]*>/g, "").replace(/&(\w+);/g, (whole, name) => ENTITIES[name] ?? whole),
      }];
    });
  }

  function youtube(source) {
    const events = (JSON.parse(source).events ?? []).filter((event) => event.segs);
    const cues = events.map((event) => ({
      start: event.tStartMs / 1000,
      end: (event.tStartMs + (event.dDurationMs ?? 0)) / 1000,
      text: event.segs.map((segment) => segment.utf8 ?? "").join(""),
    })).filter((cue) => cue.text.trim());
    // Automatic captions leave the previous line on screen: show one at a time instead.
    if (events.some((event) => event.segs.some((segment) => segment.tOffsetMs))) {
      cues.forEach((cue, i) => { if (cues[i + 1]) cue.end = Math.min(cue.end, cues[i + 1].start); });
    }
    return cues;
  }

  return (source) => {
    const text = source.replace(/^\ufeff/, "").trimStart();
    const cues = text.startsWith("<") ? ttml(text) : text.startsWith("{") ? youtube(text) : webvtt(text);
    return cues
      .map((cue) => ({ ...cue, text: cue.text.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n") }))
      .filter((cue) => cue.text && cue.end > cue.start)
      .sort((a, b) => a.start - b.start);
  };
})();
