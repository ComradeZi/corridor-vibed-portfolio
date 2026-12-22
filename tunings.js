/* =============================================================================
 * BARTON TING — persisted tunings + avatar characters
 * -----------------------------------------------------------------------------
 * Exported from the tuning editor (Ctrl+Shift+F). Drop this file next to
 * index.html and reload to apply. It is loaded before projects.js.
 *
 * `window.CHARACTERS` is the avatar list shown in the tuning editor's AVATAR
 * selector. Each GLB ships with Idle / Walk / Run clips on a Mixamo-named
 * skeleton, so any entry animates the same way. Add more by dropping a GLB in
 * assets/characters. `scale` is an optional size multiplier on top of the
 * global charScale.
 * ========================================================================== */

// Selectable avatar characters.
window.CHARACTERS = [
  { id: "duck",          label: "Duck",             url: "assets/characters/duck.glb" },
  { id: "schoolkid",     label: "Schoolkid",        url: "assets/characters/schoolkid.glb" },
  { id: "courier",       label: "Delivery Courier", url: "assets/characters/courier.glb" },
  { id: "compsognathus", label: "Compsognathus",    url: "assets/characters/compsognathus.glb", scale: 2 },
  { id: "frog",          label: "Frog",             url: "assets/characters/frog.glb", scale: 4 }
];
