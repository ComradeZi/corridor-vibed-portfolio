/* =============================================================================
   One cartridge per project in ../projects.js.
   name   title in normal case     label  short name on the sticker
   color  plastic of the cartridge, also used on the project's page
   A project without an entry still gets a cartridge, coloured from SPARE.
   ========================================================================== */

export const CARTS = {
  murakami: { name: 'Project Murakami', label: 'MURAKAMI', color: '#ff5fa8' },
  evangelion: { name: 'Evangelion Shinjuku', label: 'EVANGELION', color: '#7a4de0' },
  starwars: { name: 'Star Wars Celebration 2022', label: 'STAR WARS', color: '#4f7fd6' },
  wonsoju: { name: 'Wonsoju at ComplexCon 2024', label: 'WONSOJU', color: '#a9bac8' },
  'casetify-cube': { name: 'CASETiFY Cube', label: 'CUBE', color: '#ff5a3c' },
  'pici-truck': { name: 'PICI Food Truck', label: 'PICI TRUCK', color: '#ffb52e' },
  'chinatang-ar': { name: 'China Tang AR Filter', label: 'CHINA TANG', color: '#1fa8ff' },
  pirata: { name: 'Pirata Group designs', label: 'PIRATA', color: '#12b5a0' },
  prayground: { name: 'Pray Ground prayer wall', label: 'PRAY GROUND', color: '#8ed12f' },
  nuts: { name: 'Night Under the Stars', label: 'NIGHT STARS', color: '#4a55e0' },
  fire16: { name: 'Waiting on Forever, Fire16', label: 'FIRE16', color: '#22b36b' },
};
export const GAMES = [
  { game: 'snake', name: 'Snake', label: 'SNAKE', color: '#3f5f94', note: 'Like on the old phones. Left and right pick a maze, A starts and pauses.' },
  { game: 'blocks', name: 'Block Drop', label: 'BLOCK DROP', color: '#ffe14a', note: 'Fill whole rows to clear them. A turns the block, down drops it faster.' },
];

// shell plastics; the first is what visitors see first
export const SHELLS = [
  { name: 'Orange', color: '#ff8a4a' },
  { name: 'Grape', color: '#a274f2' },
  { name: 'Ice blue', color: '#5cc3f5' },
  { name: 'Lime', color: '#a6dc4a' },
  { name: 'Smoke', color: '#8b929c' },
  { name: 'Clear', color: '#c2d3d9' },
];

const SPARE = ['#e0559a', '#3f9be0', '#e39a2d', '#58b368'];
export function cartFor(project, i) {
  if (CARTS[project.id]) return CARTS[project.id];
  const name = String(project.title || 'Untitled').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return { name, label: name.toUpperCase().slice(0, 12), color: SPARE[i % SPARE.length] };
}
