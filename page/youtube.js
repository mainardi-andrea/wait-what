(() => {
  const bridge = window.nfdBridge;
  delete window.nfdBridge;

  // Caption files need a token that the player adds when it loads captions itself. Remember the
  // latest such address of each video.
  const requested = new Map();
  new PerformanceObserver((entries) => {
    for (const { name } of entries.getEntries()) {
      const url = new URL(name, location.href);
      if (url.origin !== location.origin || url.pathname !== "/api/timedtext") continue;
      requested.set(url.searchParams.get("v"), url);
    }
  }).observe({ type: "resource", buffered: true });

  const player = () => document.querySelector(location.pathname.startsWith("/shorts/") ? "#shorts-player" : "#movie_player");
  const nameOf = (value) => value?.simpleText ?? value?.runs?.map((run) => run.text).join("") ?? "";

  function captions() {
    const response = player()?.getPlayerResponse?.();
    const video = response?.videoDetails?.videoId ?? "";
    const onPage = new URLSearchParams(location.search).get("v") ?? location.pathname.split("/")[2];
    const { captionTracks = [], translationLanguages = [] } =
      (video === onPage && response?.captions?.playerCaptionsTracklistRenderer) || {};
    return { video, captionTracks, translationLanguages };
  }

  const idOf = (track) => `${track.languageCode}|${track.kind ?? ""}`;

  function list() {
    const { video, captionTracks, translationLanguages } = captions();
    const translatable = captionTracks.some((track) => track.isTranslatable);
    return {
      video,
      tracks: [
        ...captionTracks.map((track) => ({
          id: idOf(track), language: track.languageCode, name: nameOf(track.name),
          kind: track.kind === "asr" ? "automatic" : "subtitles",
        })),
        ...(translatable ? translationLanguages : []).map((language) => ({
          id: `translate|${language.languageCode}`, language: language.languageCode,
          name: nameOf(language.languageName), kind: "translated",
        })),
      ],
    };
  }

  // YouTube's player keeps its own copy of the track list, with the token once it has one.
  function tokenUrl(video) {
    const own = (player()?.getAudioTrack?.()?.captionTracks ?? []).map((track) => {
      try { return new URL(track.url, location.href); } catch { return null; }
    }).find((url) => url?.searchParams.get("pot") && (url.searchParams.get("v") ?? video) === video);
    return own ?? requested.get(video);
  }

  async function load(id) {
    const { video, captionTracks } = captions();
    const known = tokenUrl(video);
    if (!known) throw new Error("turn on YouTube's own subtitles (CC) first");
    const [first, second] = id.split("|");
    const track = first === "translate"
      // Translate a person's subtitles rather than automatic ones, if there are any.
      ? captionTracks.filter((item) => item.isTranslatable).sort((a, b) => (a.kind === "asr") - (b.kind === "asr"))[0]
      : captionTracks.find((item) => idOf(item) === id);
    if (!track) throw new Error("YouTube no longer lists these subtitles");

    // First the track's own address with the player's token, then the player's address for this track.
    const own = new URL(track.baseUrl, location.href);
    const same = new URL(known);
    same.searchParams.set("lang", track.languageCode);
    for (const [key, value] of [["kind", track.kind], ["name", own.searchParams.get("name")]]) {
      if (value) same.searchParams.set(key, value); else same.searchParams.delete(key);
    }
    let problem = "YouTube returned an empty file";
    for (const url of [own, same]) {
      url.searchParams.set("pot", known.searchParams.get("pot") ?? "");
      url.searchParams.set("c", known.searchParams.get("c") || window.ytcfg?.get?.("INNERTUBE_CLIENT_NAME") || "WEB");
      url.searchParams.set("fmt", "json3");
      if (first === "translate") url.searchParams.set("tlang", second); else url.searchParams.delete("tlang");
      const response = await fetch(url);
      const text = response.ok ? await response.text() : "";
      if (text) return text;
      if (response.status === 429) problem = "YouTube is refusing to translate right now";
      else if (!response.ok) problem = `YouTube returned ${response.status}`;
      if (response.status === 429) break; // asking again only makes it worse
    }
    throw new Error(problem);
  }

  bridge({ list, load });
})();
