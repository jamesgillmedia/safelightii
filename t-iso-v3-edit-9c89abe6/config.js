/* one switch.
   constellation: true shows the ii-style constellation in the corner (tap its stars to move between rooms).
   Set it to false and it is gone everywhere: not drawn, not tappable. Nothing else changes.
   For a quick look without editing: add ?constellation=0 or ?constellation=1 to the address. */
/* jurors: true. The jurors-only section is not built yet. With jurors: true, holding the ii mark fires an "iso-jurors" event for it to listen to. */
window.ISO_CONFIG = {
  constellation: true,
  jurors: true,
  uiSound: true   /* the small sounds the dials, sliders and hold pads make. false = silent. */
};
