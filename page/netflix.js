(() => {
  const bridge = window.nfdBridge;
  delete window.nfdBridge;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const app = () => window.netflix?.appContext?.state?.playerApp;

  function session() {
    const players = app()?.getAPI?.()?.videoPlayer;
    const ids = players?.getAllPlayerSessionIds?.() ?? [];
    // Previews on the browse page have sessions too.
    const id = ids.findLast((name) => String(name).startsWith("watch")) ?? ids.at(-1);
    return id === undefined ? null : { id, player: players.getVideoPlayerBySessionId(id) };
  }

  const usable = (track) => track.bcp47 && !track.isNoneTrack && !track.isForcedNarrative && !track.isImageBased;

  function list() {
    const player = session()?.player;
    return {
      video: String(player?.getMovieId?.() ?? ""),
      // Until the viewer's own track is known, load() couldn't put it back.
      tracks: (player?.getTimedTextTrack?.() ? player.getTimedTextTrackList() : []).filter(usable).map((track) => ({
        id: String(track.trackId),
        language: track.bcp47,
        name: track.displayName || track.bcp47,
        kind: /closedcaptions/i.test(track.rawTrackType) ? "captions" : "subtitles",
      })),
    };
  }

  // The address of a track's file is somewhere in the player's state. Property names there change
  // between releases, so look for the shape of the object instead: this track's id, with addresses.
  function findUrl(trackId) {
    const state = app()?.getState?.()?.videoPlayer;
    const { id } = session() ?? {};
    let level = [state?.cadmiumPlayerRepository?.playersById?.[id] ?? state];
    const seen = new Set();
    for (let depth = 0; depth < 25 && level.length && seen.size < 200_000; depth++) {
      const next = [];
      for (const node of level) {
        if (!node || typeof node !== "object" || seen.has(node) || ArrayBuffer.isView(node) || node instanceof Node) continue;
        seen.add(node);
        try {
          if (String(node.trackId) === trackId && node.urls) {
            const url = Object.values(node.urls).map((entry) => entry?.url ?? entry)
              .find((value) => /^https:/.test(value));
            if (url) return url;
          }
          next.push(...Object.values(node));
        } catch {
          // some properties can't be read
        }
      }
      level = next;
    }
    return null;
  }

  async function load(trackId, onSwitching) {
    let url = findUrl(trackId);
    if (!url) {
      // Netflix only asks for a file once its track is chosen: choose it for a moment.
      const { player } = session() ?? {};
      const track = player?.getTimedTextTrackList?.().find((item) => String(item.trackId) === trackId);
      if (!track) throw new Error("Netflix no longer lists these subtitles");
      const before = player.getTimedTextTrack();
      onSwitching(true);
      try {
        await player.setTimedTextTrack(track);
        for (let tries = 0; tries < 25 && !url; tries++) {
          await wait(200);
          url = findUrl(trackId);
        }
      } finally {
        await player.setTimedTextTrack(before);
        await wait(300); // for the first subtitles to be drawn again
        onSwitching(false);
      }
    }
    if (!url) throw new Error("Netflix didn't give the address of these subtitles");
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Netflix returned ${response.status}`);
    return response.text();
  }

  bridge({ list, load });
})();
