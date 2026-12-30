// Site adapters tell content.js where the subtitles are. Fields:
//   text        selector for the elements holding subtitle text
//   watching()  whether a video page or player is open
//   wholeBlocks (optional) show each element as one block, instead of rebuilding rows from its words
//   videoId()   (optional) for sites that reuse one <video> element for different videos
//   tracks      (optional) whether page/ has a script that can get the site's other subtitles
//   adShowing() (optional) whether an advert is playing instead of the video
//   topEdge()   (optional) subtitles above this y position are covered by the page's header
// The rule that hides the site's own subtitles is in content.css.
globalThis.nfdSite = {
  text: ".player-timedtext-text-container",
  wholeBlocks: true,
  tracks: true,
  adShowing: () => Boolean(document.querySelector(".watch-video--adsInfo-container")),
  watching: () => location.pathname.startsWith("/watch"),
};
