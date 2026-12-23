/* The videos in the drop-down menu, in order. Each one is a 1:2 picture: the top
   half is the wall, the bottom half is the floor. Add a line to add a show.
   from: where it starts, in seconds, when it is the first show a visitor sees.
   The server must allow other sites to read the file (CORS). */

const R2 = 'https://pub-0143ea8245794385b9160a3146a8360e.r2.dev/projects/casetify/casetifycube/';

export const FIRST = 'star-wars';
export const SHOWS = [
  { id: 'arho-tv', name: 'Arho TV', src: R2 + 'Dosan_Cube_ArhoTV_s.mp4' },
  { id: 'disney-princess', name: 'Disney Princess', src: R2 + 'Dosan_Cube_DisneyPrincess_s.mp4' },
  { id: 'harry-potter', name: 'Harry Potter', src: R2 + 'Dosan_Cube_HarryPotter_s.mp4' },
  { id: 'kakao', name: 'Kakao Friends', src: R2 + 'Dosan_Cube_Kakao_s.mp4' },
  { id: 'peanuts', name: 'Peanuts', src: R2 + 'Dosan_Cube_Peanuts_s.mp4' },
  { id: 'space-jam', name: 'Space Jam', src: R2 + 'Dosan_Cube_SpaceJam_s.mp4' },
  { id: 'spongebob', name: 'SpongeBob', src: R2 + 'Dosan_Cube_SpongeBob_s.mp4' },
  { id: 'squid-game', name: 'Squid Game', src: R2 + 'Dosan_Cube_SquidGame_s.mp4' },
  { id: 'star-wars', name: 'Star Wars', src: R2 + 'Dosan_Cube_StarWars_v2_s.mp4', from: 8 },
  { id: 'toy-story', name: 'Toy Story', src: R2 + 'Dosan_Cube_ToyStory_s.mp4' },
  { id: 'murakami-flowers', name: 'Murakami, flowers', src: R2 + '20261120_MD2_CasetifyCube_KR-DOSAN_1_s.mp4' },
  { id: 'murakami-kaikai-kiki', name: 'Murakami, Kaikai and Kiki', src: R2 + 'MurakamiD2_CasetifyCube_Output_0714_s.mp4' },
];
