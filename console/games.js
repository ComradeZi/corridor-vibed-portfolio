/* =============================================================================
   One cartridge per project in ../projects.js.
   name    title in normal case       logo    the title as drawn on the label
   shell   plastic of the cartridge   wall    wall colour while it is picked
   page    project page on the TV     text    lettering on that page
   ink     set this when the art is a one-colour print on the shell colour
   set     logo: x, y (0 to 1), size, tilt, fill and edge colours
   metal   true for a metallic shell
   A project without an entry still gets a cartridge, coloured from SPARE.
   ========================================================================== */

export const GAMES = {
  murakami: { name: 'Project Murakami', logo: ['Project', 'Murakami'], shell: '#ff6aa9', wall: '#8fd3ff', page: '#1746a8', text: '#fff1bd',
    set: { x: 0.5, y: 0.84, size: 0.115, tilt: -3, fill: ['#fff36b', '#ff9a3d'], edge: '#1b2f8f', one: true } },
  evangelion: { name: 'Evangelion Shinjuku', logo: ['Evangelion', 'Shinjuku'], shell: '#5a35b5', wall: '#c9ec6e', page: '#33176f', text: '#cdf97a', ink: '#b8f53d',
    set: { x: 0.39, y: 0.8, size: 0.108, tilt: -5, fill: ['#ffffff', '#c6ff4a'], edge: '#250b5a' } },
  starwars: { name: 'Star Wars Celebration 2022', logo: ['Star Wars', 'Celebration'], shell: '#59647c', wall: '#a9b9dc', page: '#10182c', text: '#dfe7f7', ink: '#cfdcf5', paper: '#0f1628', metal: true,
    set: { x: 0.5, y: 0.82, size: 0.1, tilt: 0, fill: ['#fff6b0', '#ffc531'], edge: '#0a1020' } },
  wonsoju: { name: 'Wonsoju at ComplexCon 2024', logo: ['Wonsoju'], shell: '#b9babd', wall: '#f0705c', page: '#d9d8d2', text: '#17171a', ink: '#17171a', paper: '#eceae3',
    set: { x: 0.5, y: 0.86, size: 0.15, tilt: 0, fill: ['#ff5a45', '#e3331f'], edge: '#17171a' } },
  'casetify-cube': { name: 'CASETiFY Cube', logo: ['CASETiFY', 'Cube'], shell: '#f2571f', wall: '#ffd35e', page: '#8f2a06', text: '#ffeccb',
    set: { x: 0.5, y: 0.52, size: 0.135, tilt: -6, fill: ['#ffffff', '#ffe08a'], edge: '#5a1500' } },
  'pici-truck': { name: 'PICI Food Truck', logo: ['PICI', 'Food Truck'], shell: '#ffbf2b', wall: '#5fc4b2', page: '#f7ba2c', text: '#1f1a10',
    set: { x: 0.3, y: 0.8, size: 0.11, tilt: -5, fill: ['#ffd84a', '#ff9d1f'], edge: '#1f1a10' } },
  'chinatang-ar': { name: 'China Tang AR Filter', logo: ['China Tang', 'AR Filter'], shell: '#18a5e8', wall: '#ffc36a', page: '#06527f', text: '#fff3d6',
    set: { x: 0.31, y: 0.83, size: 0.098, tilt: -4, fill: ['#fff6c9', '#ffc63d'], edge: '#053a66' } },
  pirata: { name: 'Pirata Group designs', logo: ['Pirata Group'], shell: '#129c8b', wall: '#ffa78a', page: '#0a4a44', text: '#ffe9c9',
    set: { x: 0.5, y: 0.54, size: 0.122, tilt: -5, fill: ['#ffffff', '#ffd98a'], edge: '#0a3f3a' } },
  prayground: { name: 'Pray Ground prayer wall', logo: ['Pray', 'Ground'], shell: '#eef0ec', wall: '#a89cf5', page: '#dde2e0', text: '#2c2070',
    set: { x: 0.27, y: 0.78, size: 0.125, tilt: -5, fill: ['#ffcf3d', '#ff8d2b'], edge: '#33267f' } },
  nuts: { name: 'Night Under the Stars', logo: ['Night Under', 'the Stars'], shell: '#3b3f9e', wall: '#f7b7d8', page: '#1a1d4d', text: '#e8e4fa', ink: '#ece8ff', paper: '#171a45',
    set: { x: 0.36, y: 0.82, size: 0.1, tilt: -3, fill: ['#ffffff', '#ffd86b'], edge: '#171a45' } },
  fire16: { name: 'Waiting on Forever, Fire16', logo: ['Waiting', 'on Forever'], shell: '#26292d', wall: '#7fdcae', page: '#101718', text: '#f9b9d0',
    set: { x: 0.5, y: 0.82, size: 0.108, tilt: -4, fill: ['#ffd0e2', '#ff6fa6'], edge: '#0c1112' } },
};

// one extra cartridge, for the About page
export const ABOUT_GAME = { id: 'about', name: 'About Barton', logo: ['Barton', 'Ting'], shell: '#8d9196', wall: '#e9e2d0', page: '#ece7da', text: '#1a1a1d', paper: '#e5341f',
  set: { x: 0.5, y: 0.5, size: 0.22, tilt: -5, fill: ['#ffffff', '#ffe9b0'], edge: '#1a1a1d' } };

const SPARE = [['#c9414f', '#a6d8c4'], ['#3d8f6c', '#ffd98a'], ['#d9a441', '#9fb8f0'], ['#4a6fd1', '#ffb29a']];
export function gameFor(project, i) {
  if (GAMES[project.id]) return GAMES[project.id];
  const name = String(project.title || 'Untitled').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  const words = name.split(/\s+/), half = Math.ceil(words.length / 2), [shell, wall] = SPARE[i % SPARE.length];
  return { name, logo: [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean), shell, wall, page: '#1b1c22', text: '#f4f1e8', set: { x: 0.5, y: 0.8, size: 0.1, tilt: -4, fill: ['#ffffff', '#ffd86b'], edge: '#1b1c22' } };
}
