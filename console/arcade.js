/* The games shelf: one cartridge per playable game. The games are the ones from ../gadget.
   Same fields as games.js, plus
     play   the game itself          paint  draws the picture on the label
     best   where its best score is kept (shared with the gadget)
     how    read out by screen readers */

import { Snake } from '../gadget/snake.js';
import { Blocks } from '../gadget/blocks.js';

function snakeArt(g, w, h) {
  const u = w / 40, dot = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x * u, y * u, a * u, b * u); };
  g.fillStyle = '#a9c23f'; g.fillRect(0, 0, w, h);
  for (const [c, o] of [['#94ab36', 0.4], ['#1f2a12', 0]]) {
    [[4, 14, 3, 6], [4, 14, 13, 3], [14, 6, 3, 11], [14, 6, 14, 3], [26, 5, 5, 5]].forEach(([x, y, a, b]) => dot(x + o, y + o, a, b, c));
    [[35, 5], [33, 7], [37, 7], [35, 9]].forEach(([x, y]) => dot(x + o, y + o, 2, 2, c));
  }
  dot(28.5, 6, 1.2, 1.2, '#a9c23f');
}
function blocksArt(g, w, h) {
  const s = w / 8;
  g.fillStyle = '#2b323b'; g.fillRect(0, 0, w, h);
  [['#a274f2', [[3, 0], [2, 1], [3, 1], [4, 1]]], ['#ffd43b', [[0, 2], [1, 2], [0, 3], [1, 3]]], ['#ff5a3c', [[6, 2], [7, 2], [6, 3], [7, 3]]], ['#1fc3ff', [[2, 3], [3, 3], [4, 3], [5, 3]]]].forEach(([c, cells]) => cells.forEach(([x, y]) => {
    const px = x * s, py = y * s + s * 0.2;
    g.fillStyle = c; g.beginPath(); g.roundRect(px + s * 0.03, py + s * 0.03, s * 0.94, s * 0.94, s * 0.2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.roundRect(px + s * 0.2, py + s * 0.16, s * 0.6, s * 0.18, s * 0.09); g.fill();
  }));
}

export const ARCADE = [
  { id: 'play-snake', name: 'Snake', logo: ['Snake'], play: Snake, best: 'gadget-best-snake', paint: snakeArt, note: 'Six mazes, one hungry snake', shell: '#3f5f94', wall: '#c5d86a', page: '#a9c23f', text: '#1f2a12',
    how: 'Left and right pick a maze. A starts and pauses. The direction pad steers.',
    set: { x: 0.5, y: 0.8, size: 0.17, tilt: -3, fill: ['#ffffff', '#e4f59a'], edge: '#1f2a12' } },
  { id: 'play-block-drop', name: 'Block Drop', logo: ['Block', 'Drop'], play: Blocks, best: 'gadget-best-blocks', paint: blocksArt, note: 'Fill whole rows to clear them', shell: '#ffe14a', wall: '#a99af5', page: '#fff3bf', text: '#22282f',
    how: 'Left and right move the block. A or up turns it. Down drops it faster.',
    set: { x: 0.5, y: 0.85, size: 0.115, tilt: -3, fill: ['#ffffff', '#ffe14a'], edge: '#1a1f26', one: true } },
];
