// Scripts in page/ run inside the page itself, because only there can they reach the site's player.
// They answer requests from dual.js: "list" gives the subtitle tracks, "load" one track's file.
// Everything crosses over as JSON text.
window.nfdBridge = (site) => {
  const reply = (message) =>
    document.dispatchEvent(new CustomEvent("nfd-response", { detail: JSON.stringify(message) }));
  document.addEventListener("nfd-request", async (event) => {
    const { id, type, track } = JSON.parse(event.detail);
    try {
      const result = type === "list" ? site.list()
        : await site.load(track, (switching) => reply({ switching }));
      reply({ id, result });
    } catch (error) {
      reply({ id, error: String(error?.message || error) });
    }
  });
};
