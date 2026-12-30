globalThis.nfdSite = {
  // Read the whole container: the .clpp-text-cue pieces inside it are put back into rows.
  text: ".clpp-container .clpp-text-container",
  watching: () => [...document.querySelectorAll(".clpp-container")].some((node) => node.offsetWidth > 0),
};
