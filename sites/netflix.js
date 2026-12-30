// Site adapters tell content.js where the subtitles are. Fields:
//   text        selector for the elements holding subtitle text
//   watching()  whether a video page or player is open
//   wholeBlocks (optional) show each element as one block, instead of rebuilding rows from its words
//   videoId()   (optional) for sites that reuse one <video> element for different videos
//   topEdge()   (optional) subtitles above this y position are covered by the page's header
// The rule that hides the site's own subtitles is in content.css.
globalThis.nfdSite = {
  text: ".player-timedtext-text-container",
  wholeBlocks: true,
  watching: () => location.pathname.startsWith("/watch"),
};
