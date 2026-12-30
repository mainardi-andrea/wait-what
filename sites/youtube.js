globalThis.nfdSite = {
  // Hovering a thumbnail plays a preview with captions of its own; leave those alone.
  text: ".ytp-caption-window-container .ytp-caption-segment:not(#inline-preview-player *)",
  tracks: true,
  adShowing: () => Boolean(document.querySelector("#movie_player.ad-showing")),
  watching: () => /^\/(watch|live\/|shorts\/)/.test(location.pathname),
  videoId: () => location.pathname + (new URLSearchParams(location.search).get("v") ?? ""),
  // Outside fullscreen the player scrolls away underneath the fixed header.
  topEdge: () => (document.fullscreenElement
    ? 0 : document.querySelector("#masthead-container")?.getBoundingClientRect().bottom ?? 0),
};
