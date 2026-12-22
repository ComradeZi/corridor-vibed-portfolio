/* =============================================================================
   The shopfront for each project (projects.js in the parent folder holds the
   work itself). A project without an entry here still gets a shop of its own,
   with colours picked from FALLBACK.

   name    title in normal case        sign    short name for the shop sign
   build   which building to draw: see BUILD in world.js
   wall / trim / a / b   facade, frame, and the two awning stripes
   room    background of the project page; ink and pop are its text and accent
   art     row in art/windows.png (three 64x42 pictures for the shop window)
   ========================================================================== */

export const SHOPS = {
  murakami: {
    name: 'Project Murakami', sign: 'MURAKAMI', build: 'flowers', art: 0,
    wall: '#ff8fbc', trim: '#b8336f', a: '#ffffff', b: '#ff5fa2',
    room: '#ffd9e8', ink: '#4a0f2c', pop: '#d4206f',
  },
  evangelion: {
    name: 'Evangelion Shinjuku', sign: 'EVANGELION', build: 'mech', art: 1,
    wall: '#5b3fb0', trim: '#251a55', a: '#ffd21f', b: '#1a1433',
    room: '#24164d', ink: '#efe8ff', pop: '#9dff4a',
  },
  starwars: {
    name: 'Star Wars Celebration 2022', sign: 'STAR WARS', build: 'ship', art: 2,
    wall: '#8d98ab', trim: '#3a4358', a: '#5f6b82', b: '#46506a',
    room: '#0c1433', ink: '#e2ebff', pop: '#8ec5ff',
  },
  wonsoju: {
    name: 'Wonsoju at ComplexCon 2024', sign: 'WONSOJU', build: 'disco', art: 3,
    wall: '#dfe5ec', trim: '#8a95a3', a: '#ffffff', b: '#b9c3cf',
    room: '#dde4eb', ink: '#1b222b', pop: '#a34d00',
  },
  'casetify-cube': {
    name: 'CASETiFY Cube', sign: 'CASETIFY CUBE', build: 'cube', art: 4,
    wall: '#2a2f55', trim: '#12152c', a: '#ff5a4d', b: '#ffd84d',
    room: '#ff5a4d', ink: '#240604', pop: '#240604',
  },
  'pici-truck': {
    name: 'PICI Food Truck', sign: 'PICI', build: 'truck', art: 5,
    wall: '#f3ead8', trim: '#c4553b', a: '#ffffff', b: '#e8893c',
    room: '#ffc56b', ink: '#3b1c05', pop: '#a3321b',
  },
  'chinatang-ar': {
    name: 'China Tang AR Filter', sign: 'CHINA TANG', build: 'moon', art: 6,
    wall: '#c93a35', trim: '#7a1a22', a: '#ffd46b', b: '#0f7a5a',
    room: '#1c6fe8', ink: '#ffffff', pop: '#ffd46b',
  },
  pirata: {
    name: 'Pirata Group designs', sign: 'PIRATA', build: 'posters', art: 7,
    wall: '#1f8f86', trim: '#0d4c4c', a: '#ffffff', b: '#f0503c',
    room: '#bfe9e2', ink: '#06302f', pop: '#c42b1a',
  },
  prayground: {
    name: 'Pray Ground prayer wall', sign: 'PRAY GROUND', build: 'swarm', art: 8,
    wall: '#cfe9da', trim: '#5f9c80', a: '#ffffff', b: '#f58a3c',
    room: '#cdebdb', ink: '#1a2357', pop: '#c4490b',
  },
  nuts: {
    name: 'Night Under the Stars', sign: 'NIGHT UNDER THE STARS', build: 'theatre', art: 9,
    wall: '#8c2f3f', trim: '#4a1524', a: '#ffcf57', b: '#8c2f3f',
    room: '#1b1f58', ink: '#fff3cf', pop: '#ffcf57',
  },
  fire16: {
    name: 'Waiting on Forever, Fire16', sign: 'FIRE16 RECORDS', build: 'record', art: 10,
    wall: '#34384a', trim: '#171923', a: '#e9edf5', b: '#2ea06d',
    room: '#e8ebf0', ink: '#14161f', pop: '#14704a',
  },
};

const FALLBACK = [
  { wall: '#3f7fd0', trim: '#1c3f77', a: '#ffffff', b: '#ffcf57', room: '#cfe2ff', ink: '#10233f', pop: '#1c4fa3' },
  { wall: '#e0a13a', trim: '#7d4d10', a: '#ffffff', b: '#0f7a5a', room: '#ffe2a8', ink: '#352003', pop: '#0b6246' },
  { wall: '#7bb661', trim: '#3b6a2a', a: '#ffffff', b: '#e8502e', room: '#dbf0cd', ink: '#1c3312', pop: '#b0310f' },
];

export function shopFor(project, index) {
  const own = SHOPS[project.id];
  if (own) return own;
  const title = String(project.title || 'New shop');
  return { ...FALLBACK[index % FALLBACK.length], name: title, sign: title.toUpperCase().slice(0, 18), build: 'plain', art: -1 };
}
