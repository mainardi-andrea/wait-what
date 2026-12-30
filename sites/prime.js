(() => {
  // The player opens over the title page without a URL change, so look for the player itself.
  // Its elements come and go with the controls; once found, the video is what we track.
  let video = null;
  const shown = (node) => node.isConnected && node.offsetWidth > 0;

  globalThis.nfdSite = {
    text: ".atvwebplayersdk-captions-text",
    watching() {
      if (video && shown(video)) return true;
      const player = document.querySelector('[class*="atvwebplayersdk-"]');
      video = (player && [...document.querySelectorAll("video")].find(shown)) || null;
      return Boolean(video);
    },
  };
})();
