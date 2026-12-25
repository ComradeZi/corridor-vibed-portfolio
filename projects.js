/* =============================================================================
 *  BARTON TING — PROJECT DATA
 *  -----------------------------------------------------------------------------
 *  This is the ONLY file you need to touch to change your portfolio.
 *  Add, remove, reorder or edit entries below and the corridor rebuilds itself
 *  automatically.  The HTML / CSS / 3D code never needs to change.
 *
 *  Keep the top-level variable name exactly `window.PROJECTS`.
 *
 *  ASPECT RATIOS ARE AUTOMATIC.
 *  Wall frames scale to each cover's real ratio, and the popup gallery shows
 *  every image at its natural ratio (portrait / square / wide), so mixed
 *  dimensions like 4:6, 16:9, 9:16 and 1:1 all display without stretching.
 *
 *  FIELD GUIDE
 *  -----------------------------------------------------------------------------
 *  id           string   unique short slug (used as a key; avoid spaces)
 *  title        string   project name shown in the popup
 *  category     string   e.g. "Brand", "Motion", "3D", "Editorial"
 *  year         string   e.g. "2025"
 *  type         "image"  -> the "cover" kind; affects the wall-frame fallback
 *               "video"  -> same, for video-led projects
 *  thumb        string   image shown on the corridor wall frame (the cover).
 *                        Any aspect ratio works — the frame fits it.
 *  media        string   single cover image/video URL (fallback when no gallery)
 *  hero         string   (optional) large opening image/video of the project
 *                        page. Defaults to the first gallery item. Projects
 *                        with a 3D scan or model open with that instead.
 *  world        object   (optional) how the corridor looks around this project.
 *                        Anything left out is picked from the cover image.
 *                        line / accent / spark  neon colours, e.g. "#ff6fcf"
 *                        surface / fog          dark wall and distance colours
 *                        floor      none, flowers, hazard, lanes, disco, tiles
 *                        particles  none, motes, flowers, hex, warp, glints,
 *                                   paper, bubbles
 *                        sound      bright, dark, space, disco, retro, warm,
 *                                   glass, paper, night
 *  gallery      array    (optional) rows of images/videos on the project page.
 *                        The FIRST item is also the wall-frame cover.
 *                        Items can be a URL string (video auto-detected by
 *                        extension) or { type, src, thumb }.
 *  embeds       string[] (optional) raw <iframe> embed snippets, e.g. Luma,
 *                        Sketchfab, YouTube. The first 3D scan or model opens
 *                        the page; the rest load on click after the gallery.
 *  description  string   short paragraph shown under the title.
 *  role         string   your role on the project (e.g. "Designer / Developer")
 *  client       string   who the project was for
 *  tools        string[] tools / software used
 *  duration     string   how long it took (e.g. "3 weeks", "Q1 2025")
 *  caseStudy    string[] paragraphs, or "Role: names" lines shown as a credit list
 *  tags         string[] short keywords shown as chips.
 *  link         string   (optional) external URL; shown as a button when set.
 *  linkLabel    string   (optional) words on that button.
 * ========================================================================== */

// Base URL of the R2 bucket that hosts the project media on bting.io.
const R2 = "https://pub-0143ea8245794385b9160a3146a8360e.r2.dev/projects/";

// Builds a Luma Labs gaussian-splat <iframe> embed from its capture id.
const luma = (id) =>
  "<iframe src=\"https://lumalabs.ai/embed/" + id + "?mode=sparkles&background=%23ffffff&color=%23000000&showTitle=true&loadBg=true&logoPosition=bottom-left&infoPosition=bottom-right&cinematicVideo=undefined&showMenu=false\" width=\"100%\" height=\"100%\" title=\"luma embed\" loading=\"lazy\" style=\"border: none;\"></iframe>";

// The mirror room of the CASETiFY Cube. Its videos are listed in assets/mirrorroom/shows.js.
const mirrorRoom = () =>
  "<iframe src=\"assets/mirrorroom/index.html\" width=\"100%\" height=\"100%\" title=\"CASETiFY Cube mirror room\" allow=\"accelerometer; gyroscope; autoplay; fullscreen\" allowfullscreen style=\"border: none;\"></iframe>";

// The folding paper truck animation. data-loud hushes the corridor music, as it has its own sound.
const paperTruck = () =>
  "<iframe src=\"assets/papertruck/paper-truck.html\" width=\"100%\" height=\"100%\" title=\"PICI paper toy truck animation\" allow=\"autoplay; fullscreen\" allowfullscreen data-loud style=\"border: none;\"></iframe>";

// The rabbit and mooncake animation. It has no sound, so the page's music keeps playing.
const mooncakeBunny = () =>
  "<iframe src=\"assets/mooncake-bunny/mooncake-bunny.html\" width=\"100%\" height=\"100%\" title=\"China Tang rabbit and mooncake animation\" allow=\"fullscreen\" allowfullscreen style=\"border: none;\"></iframe>";

// The Fire16 album animation. data-loud hushes the page's music, as it plays the album's own.
const fire16 = () =>
  "<iframe src=\"assets/fire16/fire16.html\" width=\"100%\" height=\"100%\" title=\"Fire16 Waiting on Forever animation\" allow=\"autoplay; fullscreen\" allowfullscreen data-loud style=\"border: none;\"></iframe>";

// Builds a Sketchfab 3D-model <iframe> embed from its model id.
const sketchfab = (id) =>
  "<iframe title=\"A 3D model\" width=\"100%\" height=\"100%\" src=\"https://sketchfab.com/models/" + id + "/embed?autospin=0.2&autostart=1\" frameborder=\"0\" allow=\"autoplay; fullscreen; vr\" allowfullscreen></iframe>";

// Builds a YouTube <iframe> embed from its video id.
const youtube = (id) =>
  "<iframe width=\"100%\" height=\"100%\" src=\"https://www.youtube.com/embed/" + id + "\" title=\"YouTube video player\" frameborder=\"0\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen></iframe>";

// About / contact panel (opened by the ABOUT button in the top-right, or #about).
// Edit name, role, bio, status and links here — no HTML editing needed.
window.ABOUT = {
  name: "BARTON TING",
  role: "Multimedia Designer — Hong Kong",
  status: "AVAILABLE FOR WORK",
  bio: [
    "Barton Ting is a multimedia designer bridging the gap between old-school aesthetics and modern tech mediums.",
    "What I do: 3D, animations, layout and graphic design, interactive displays, activations and pop-up designs.",
    "Currently Multimedia Senior Art Director at CASETiFY (2021 – present). Previously Digital Marketing Executive at Lai Sun Group, Graphic Designer & Illustrator at Turipamwe Design, and Animation Assistant at InTouch."
  ],
  links: [
    { label: "EMAIL",     value: "ting.barton@gmail.com", url: "mailto:ting.barton@gmail.com" },
    { label: "WEBSITE",   value: "bting.io",              url: "https://www.bting.io/" },
    { label: "INSTAGRAM", value: "@barton.ting",          url: "https://www.instagram.com/barton.ting/" },
    { label: "LINKEDIN",  value: "in/barton-ting",        url: "https://www.linkedin.com/in/barton-ting-52828237/" }
  ]
};

// Filters in the overview. A project shows up under a filter when it has one of
// these tags, or when its category contains the filter's name.
window.FILTERS = [
  { label: "3D", tags: ["3D"] },
  { label: "POP-UP", tags: ["Pop-up", "Booth", "Activation"] },
  { label: "AR", tags: ["AR", "AR Filter"] },
  { label: "ANIMATION", tags: ["Animation"] },
  { label: "INSTALLATION", tags: ["Installation", "Set Design"] },
  { label: "PRINT", tags: ["Poster", "Flyer", "Print", "Packaging", "Album Cover"] }
];

window.PROJECTS = [
  {
    id: "murakami",
    title: "PROJECT MURAKAMI",
    category: "CASETiFY Collabs",
    year: "2025",
    type: "image",
    world: { line: "#ff6fcf", accent: "#ffd23d", spark: "#4fc8ff", surface: "#240820", fog: "#1c0518", floor: "flowers", particles: "flowers", sound: "bright" },
    thumb: "assets/murakami28.webp",
    media: "assets/murakami28.webp",
    hero: R2 + "casetify/murakami/murakami40.webp",
    gallery: [
      "assets/murakami28.webp",
      R2 + "casetify/murakami/MurakamiWorld.mp4",
      R2 + "casetify/murakami/murakami19.webp",
      R2 + "casetify/murakami/murakami30.webp",
      R2 + "casetify/murakami/murakami3.webp",
      R2 + "casetify/murakami/murakami4.webp",
      R2 + "casetify/murakami/murakami9.webp",
      R2 + "casetify/murakami/kaikaikiki.mp4",
      R2 + "casetify/murakami/DOB.mp4",
      R2 + "casetify/murakami/murakami13.webp",
      R2 + "casetify/murakami/murakami12.webp",
      R2 + "casetify/murakami/murakami40.webp",
      R2 + "casetify/murakami/murakami11.webp",
      R2 + "casetify/murakami/murakami36.webp",
      R2 + "casetify/murakami/murakami38.webp",
      R2 + "casetify/murakami/murakamiworld1.mp4",
      R2 + "casetify/murakami/murakami34.webp",
      R2 + "casetify/murakami/murakami27.webp",
      R2 + "casetify/murakami/murakami32.webp",
      R2 + "casetify/murakami/murakami22.webp"
    ],
    embeds: [luma("27ddd93d-a76f-4c47-9fc2-ef5086a3995e")],
    description:
      "Project Murakami was a year-long, expansive collaboration project with CASETiFY that spanned 5 activations and major events throughout the year, sprawling between the US, Hong Kong, Japan and Korea, as well as global retail takeovers. It was an ambitious and massive endeavor that reached phenomenal coverage and sales, and helped elevate CASETiFY to a new level of sophistication.",
    role: "Art Director",
    client: "CASETiFY × Takashi Murakami",
    tools: [],
    duration: "1 year",
    caseStudy: [
      "Activation Designs: Barton Ting, Benny Fan, Jovi Chan",
      "3D Modeling: Barton Ting, Benny Fan, Jovi Chan",
      "Animations: Barton Ting",
      "Graphics: Barton Ting, Benny Fan, Jovi Chan, Rachel Ricafort",
      "Project Manager: Kyle Chan, Kathy Kan, Luna Lee, Lian Kang",
      "Creative Lead: Crystal Lo, Joe Kwan, Edward Chiu",
      "Partnership Manager: Stella Ozaki",
      "Installation/Production: AMAZ, ONED, MUNO, SAGE HOUSE"
    ],
    tags: ["Activation", "Pop-up", "Retail", "3D", "Animation"]
  },
  {
    id: "evangelion",
    title: "EVANGELION SHINJUKU",
    category: "CASETiFY Collabs",
    year: "",
    type: "image",
    world: { line: "#a968ff", accent: "#7dff3a", spark: "#ffd400", surface: "#130726", fog: "#0e0420", floor: "hazard", particles: "hex", sound: "dark" },
    gallery: [
      R2 + "casetify/evangelion/Evangelion15.webp",
      R2 + "casetify/evangelion/Evangelion16.webp",
      R2 + "casetify/evangelion/Evangelion7.webp",
      R2 + "casetify/evangelion/Evangelion4.webp",
      R2 + "casetify/evangelion/Evangelion23.webp",
      R2 + "casetify/evangelion/Evangelion5.webp",
      R2 + "casetify/evangelion/Evangelion21.mp4",
      R2 + "casetify/evangelion/Evangelion22.mp4"
    ],
    embeds: [luma("255a2a3c-2dd1-46a0-bd6f-6997175226be")],
    description:
      "To celebrate the release of its highly-anticipated Evangelion “PROJECT-CSTF: PROTECTION from IMPACT” collaboration, CASETiFY put together the “IMPACT!” launch event. Ahead of the drop, CASETiFY and Japanese animation studio ©khara unveiled a four-meter-high, seven-meter-wide EVA-01 in the heart of Tokyo’s Shinjuku district, holding a CASETiFY Impact Case featuring a design from the collaboration.",
    role: "Pop-up Designer / 3D / AR",
    client: "CASETiFY × Evangelion (©khara)",
    tools: [],
    duration: "",
    caseStudy: [
      "Pop-up Design: Barton Ting",
      "3D Modeling: Barton Ting",
      "AR Filters: Barton Ting, Benny Fan",
      "Marketing: Yutaro Furusawa",
      "Concepts: Crystal Lo",
      "Graphics: Barton Ting",
      "Installation/Production: AMAZ"
    ],
    tags: ["Pop-up", "Launch Event", "3D", "AR"]
  },
  {
    id: "starwars",
    title: "STAR WARS CELEBRATION 2022",
    category: "CASETiFY Collabs",
    year: "2022",
    type: "image",
    world: { line: "#8ec5ff", accent: "#ffffff", spark: "#5b7bff", surface: "#050a18", fog: "#02040c", floor: "lanes", particles: "warp", sound: "space" },
    gallery: [
      R2 + "casetify/swc/swc2022_4.webp",
      R2 + "casetify/swc/swc2022_18.webp",
      R2 + "casetify/swc/swc2022_24.webp",
      R2 + "casetify/swc/swc2022_14.webp",
      R2 + "casetify/swc/swc2022_2.webp",
      R2 + "casetify/swc/swc2022_12.webp",
      R2 + "casetify/swc/swc2022_1.webp",
      R2 + "casetify/swc/swc2022_3.webp",
      R2 + "casetify/swc/swc2022_6.webp",
      R2 + "casetify/swc/swc2022_25.mp4"
    ],
    embeds: [luma("47c54af0-3f6c-427e-a511-6002be43495c")],
    description:
      "The booth was inspired by the interiors of the Millennium Falcon, to highlight the star of the CASETiFY × Star Wars collection. The setup was just in time for Star Wars Celebration 2022, right after the pandemic, when everyone was excited again for conventions and expos — so we put all our efforts together to make one of the coolest setups in the show!",
    role: "Pop-up Designer / 3D",
    client: "CASETiFY × Star Wars",
    tools: [],
    duration: "",
    caseStudy: [
      "Pop-up Design: Barton Ting",
      "3D Modeling: Barton Ting",
      "3D Printing: Koka Ko",
      "Animation: Benny Fan",
      "Graphics: Barton Ting",
      "Creative Lead: Crystal Lo"
    ],
    tags: ["Booth", "Convention", "3D", "Set Design"]
  },
  {
    id: "wonsoju",
    title: "WONSOJU @ COMPLEXCON 2024",
    category: "CASETiFY Collabs",
    year: "2024",
    type: "image",
    world: { line: "#e6edf5", accent: "#8d9aa8", spark: "#ffb14a", surface: "#0b0c0f", fog: "#060708", floor: "disco", particles: "glints", sound: "disco" },
    gallery: [
      R2 + "casetify/wonsoju/wonsoju8.webp",
      R2 + "casetify/wonsoju/wonsoju25.webp",
      R2 + "casetify/wonsoju/wonsoju15.webp",
      R2 + "casetify/wonsoju/wonsoju6.webp",
      R2 + "casetify/wonsoju/wonsoju24.webp",
      R2 + "casetify/wonsoju/BehindSceneWonsoju.mp4",
      R2 + "casetify/wonsoju/wonsoju3.webp",
      R2 + "casetify/wonsoju/wonsoju19.webp",
      R2 + "casetify/wonsoju/wonsoju7.webp"
    ],
    embeds: [luma("e6a4d7a8-c404-4d07-adc9-a7a4d9aa1487")],
    description:
      "A minimalist design for the Wonsoju × CASETiFY collab booth at ComplexCon 2024. Highlights of the booth were the LED archway and the disco globe configured on auto-spin, drawing eyeballs and queues as a photo spot.",
    role: "Pop-up Designer / 3D",
    client: "CASETiFY × Wonsoju",
    tools: [],
    duration: "",
    caseStudy: [
      "Pop-up Design: Barton Ting",
      "3D Modeling: Barton Ting, Adrian Chan",
      "Graphics: Coco Fung",
      "Creative Lead: Crystal Lo"
    ],
    tags: ["Booth", "Convention", "LED", "Photo Spot"]
  },
  {
    id: "casetify-cube",
    title: "CASETiFY CUBE",
    category: "Animation",
    year: "",
    type: "image",
    world: { floor: "tiles", particles: "glints", sound: "retro" },
    gallery: [
      R2 + "casetify/casetifycube/c34ad012-4251-4774-96e7-67d6923140e7.webp",
      R2 + "casetify/casetifycube/47548c93-331d-492f-ad7b-37a7aabba516.gif",
      R2 + "casetify/casetifycube/46c35d71-9e53-4a3f-a911-98eb23bad005.gif",
      R2 + "casetify/casetifycube/0f68ed04-f463-494e-8a9f-55917be6482e.webp",
      R2 + "casetify/casetifycube/e23be209-f622-4c96-ad23-9d3e64e70399.webp",
      R2 + "casetify/casetifycube/5e229bd3-955b-4f02-926b-772924ddc7a1.webp"
    ],
    embeds: [
      mirrorRoom(),
      youtube("G-2P5ESkYvc"),
      youtube("-rfKmhs7rOA"),
      youtube("aJkh8Xf0ctQ"),
      youtube("3d7M-pFwtdw"),
      youtube("x5yB2aLDcek")
    ],
    description:
      "A series of animations designed for an immersive experience displayed inside 4-way mirrored rooms, installed across several major CASETiFY retail stores in Hong Kong, Korea and Thailand. Best viewed on YouTube in 1080p.",
    role: "Animation Lead",
    client: "CASETiFY",
    tools: [],
    duration: "",
    caseStudy: [
      "Animation Lead: Barton Ting, Benny Fan",
      "Animation and Storyboard: Barton Ting, Benny Fan",
      "Music, SFX: VORANAH",
      "Cube Room Designer: Crystal Lo"
    ],
    tags: ["Animation", "Immersive", "Retail", "Installation"]
  },
  {
    id: "pici-truck",
    title: "PICI FOOD TRUCK",
    category: "Promo Pop-up",
    year: "",
    type: "image",
    world: { particles: "bubbles", sound: "warm" },
    gallery: [
      R2 + "piratagroup/PiciTruck_03.webp",
      R2 + "piratagroup/PICI%20Lai%20Chi%20Kok%20-%20Paper-Toy-Truck%20PunchOuts.webp",
      R2 + "piratagroup/PICI-Lai-Chi-Kok---Paper-Toy-Truck.webp",
      R2 + "piratagroup/PiciTruck_01.webp"
    ],
    embeds: [paperTruck()],
    description:
      "A funky die-cut punch-out cardboard that folds into a toy truck — plus food truck decals and promo media materials for the pop-up truck / pasta-making event celebrating PICI's new opening in Lai Chi Kok, Hong Kong.",
    role: "Designer",
    client: "Pirata Group — PICI",
    tools: [],
    duration: "",
    caseStudy: [],
    tags: ["Packaging", "Die-cut", "Paper Toy", "F&B"]
  },
  {
    id: "chinatang-ar",
    title: "CHINA TANG AR FILTER",
    category: "AR / 3D",
    year: "2020",
    type: "image",
    world: { particles: "glints", sound: "glass" },
    gallery: [
      R2 + "chinatangarfilter/Rabbit%20and%20Mooncake3_Cycles_Denoiser_ColorCorrect.webp",
      R2 + "chinatangarfilter/20200911_MidAutumnFullMoon_PostVisual.mp4",
      R2 + "chinatangarfilter/20200911_RabbitMooncake_PostVisual_Transparent.mp4"
    ],
    embeds: [mooncakeBunny()],
    description:
      "Mooncake and Rabbit — a fully animated AR filter for Lai Sun Dining's China Tang mooncake campaign 2020.",
    role: "Designer",
    client: "Lai Sun Dining — China Tang",
    tools: [],
    duration: "",
    caseStudy: [
      "Studio: Turipamwe Design Studio",
      "Design: Barton Ting"
    ],
    tags: ["AR Filter", "3D", "Animation", "Campaign"],
    link: "https://www.instagram.com/ar/345793139942168/"
  },
  {
    id: "pirata",
    title: "PIRATA GROUP DESIGNS",
    category: "Graphic Design",
    year: "2019",
    type: "image",
    world: { sound: "bright" },
    gallery: [
      R2 + "piratagroup/191227_TPP_Opening-flyer_OffWhite.webp",
      R2 + "piratagroup/20190308_TL_BrunchParty_Tropical_March2019_Proof4.webp",
      R2 + "piratagroup/TMK%20-%20April%20Brunch%20Flyer.webp",
      R2 + "piratagroup/TMK%20-%20May%20Brunch%20Flyer.webp",
      R2 + "piratagroup/Tokyolima%20-%20Easter%20Poster.webp",
      R2 + "piratagroup/Tokyolima%20-%20Neon%20Fashion%20Party.webp",
      R2 + "piratagroup/Chaiwala-11-1024x669%20(1).webp",
      R2 + "piratagroup/TMK-Hero-Image%20(1).webp",
      R2 + "piratagroup/honjo-festive_2-1.webp",
      R2 + "piratagroup/HONJYOU-24JULY-56%20(1).webp"
    ],
    description:
      "Pirata Group F&B — lunch, brunch, menus and event flyers and posters for the group's restaurants.",
    role: "Designer",
    client: "Pirata Group",
    tools: [],
    duration: "",
    caseStudy: [],
    tags: ["Poster", "Flyer", "Menu", "F&B"]
  },
  {
    id: "prayground",
    title: "PRAY GROUND — PRAYER WALL",
    category: "Installation",
    year: "",
    type: "image",
    world: { particles: "paper", sound: "paper" },
    gallery: [
      R2 + "prayground/Pray-ground_7.webp",
      R2 + "prayground/056-min.webp",
      R2 + "prayground/Caritas%20Institute%20of%20Higher%20Education_1.webp",
      R2 + "prayground/Pray-ground_2.webp",
      R2 + "prayground/Pray-ground_3.webp",
      R2 + "prayground/Pray-ground_4.webp",
      R2 + "prayground/Pray-ground_5.webp",
      R2 + "prayground/Pray-ground_6.webp"
    ],
    description:
      "An idea inspired by collaboration: an engagement-driven art piece that grows through participation, with the help of volunteers and loving crowds. Made for the 7/7 CIHE “Pray-ground” event.",
    role: "Designer",
    client: "Caritas Institute of Higher Education, Hong Kong",
    tools: [],
    duration: "",
    caseStudy: [
      "Coordinator: Mat Magdalene Lee",
      "Design: Barton Ting"
    ],
    tags: ["Installation", "Participatory", "Event"]
  },
  {
    id: "nuts",
    title: "NIGHT UNDER THE STARS",
    category: "Poster Series",
    year: "2016 – 2017",
    type: "image",
    world: { floor: "none", particles: "glints", sound: "night" },
    gallery: [
      R2 + "nuts/NUTSFebruary2017_Proof3_9thDecember2016-2.webp",
      R2 + "nuts/NUTSDecember2017_RAS_Webbie_27thNovember2017.webp",
      R2 + "nuts/NUTSMarch2017_Proof1_Webbie_17Feb2017.webp",
      R2 + "nuts/NUTSWarehouseTheatreOctober_WolfgangSuzy_Webbie_04September2017.webp",
      R2 + "nuts/NUTSMay2017_The-Boligamist_Webbie_25April2017.webp",
      R2 + "nuts/NUTS_October2016_Proof1_14thSeptember2016.webp",
      R2 + "nuts/NUTS_November2016_Proof2_26thOctober2016.webp",
      R2 + "nuts/NUTS%20-%20portrait.webp"
    ],
    description:
      "A series of posters for artists and musicians hosted by the Goethe-Institut of Namibia.",
    role: "Designer",
    client: "Goethe-Institut Namibia",
    tools: [],
    duration: "",
    caseStudy: [
      "Studio: Turipamwe Design Studio",
      "Design: Barton Ting"
    ],
    tags: ["Poster", "Music", "Illustration"]
  },
  {
    id: "fire16",
    title: "WAITING ON FOREVER — FIRE16",
    category: "Album Art",
    year: "",
    type: "image",
    world: { sound: "space" },
    gallery: [
      R2 + "fire16/sandle%20cover_2.webp",
      R2 + "fire16/SLIM%20CD%20COVER%20FRONT%20OUT_PRINT_V3.webp",
      R2 + "fire16/cdface.webp"
    ],
    embeds: [fire16()],
    description:
      "A relic of the past — you still have a CD drive? Cover design for Fire16's album “Waiting on Forever”. The concept explores unknown emotions and their span into infinity. The project includes the CD jewel case, poster and CD face.",
    role: "Designer",
    client: "Fire16",
    tools: [],
    duration: "",
    caseStudy: [
      "Design: Barton Ting"
    ],
    tags: ["Album Cover", "Print", "Music"],
    link: "https://www.youtube.com/watch?v=85Yf10LUjz4",
    linkLabel: "Listen on YouTube"
  }
];
