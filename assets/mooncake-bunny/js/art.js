import * as THREE from "three";

// The emblem sits in the lower left of the texture, centred here, and fills this many units.
const EMBLEM = { x: 251.5, y: 754.5, size: 582 };

const file = (name) => new URL(`../art/${name}`, import.meta.url);

async function drawable(svg) {
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  await img.decode();
  URL.revokeObjectURL(img.src);
  return img;
}

function canvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")];
}

function texture(c, color = true) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export async function loadArt() {
  const read = async (name) => {
    const r = await fetch(file(name));
    if (!r.ok) throw new Error(`Could not load art/${name}`);
    return r.text();
  };
  const [cake, filling] = await Promise.all([read("mooncake.svg"), read("filling.svg")]);
  const recolour = (dough, mould) => drawable(cake.replaceAll("#c56a16", dough).replaceAll("#de9436", mould));
  const emblem = (ctx, img, x, y, size) => {
    const k = size / EMBLEM.size;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
    ctx.drawImage(img, x + size / 2 - EMBLEM.x * k, y + size / 2 - EMBLEM.y * k, 1024 * k, 1024 * k);
    ctx.restore();
  };

  const [stamp, s] = canvas(1024);
  s.fillStyle = "#c56a16"; s.fillRect(0, 0, 1024, 1024);
  emblem(s, await drawable(cake), 0, 0, 1024);

  const [relief, r] = canvas(1024);
  r.fillStyle = "#000"; r.fillRect(0, 0, 1024, 1024);
  r.filter = "blur(2px)";
  emblem(r, await recolour("#000", "#fff"), 0, 0, 1024);

  const [cut, f] = canvas(880, 460);
  f.drawImage(await drawable(filling), 0, 0, 880, 460);

  const lid = async (paper, gold) => {
    const [c, x] = canvas(1024);
    x.fillStyle = paper; x.fillRect(0, 0, 1024, 1024);
    emblem(x, await recolour(paper, gold), 192, 192, 640);
    x.strokeStyle = gold; x.lineJoin = "miter";
    x.lineWidth = 14; x.strokeRect(52, 52, 920, 920);
    x.lineWidth = 5; x.strokeRect(80, 80, 864, 864);
    for (const [cx, cy, sx, sy] of [[80, 80, 1, 1], [944, 80, -1, 1], [80, 944, 1, -1], [944, 944, -1, -1]]) {
      x.save(); x.translate(cx, cy); x.scale(sx, sy); x.lineWidth = 9;
      x.beginPath(); x.moveTo(0, 124); x.lineTo(124, 124); x.lineTo(124, 0);
      x.moveTo(34, 90); x.lineTo(90, 90); x.lineTo(90, 34); x.lineTo(34, 34); x.closePath(); x.stroke();
      x.restore();
    }
    return texture(c);
  };

  return {
    stamp: texture(stamp), relief: texture(relief, false), filling: texture(cut),
    lids: { red: await lid("#a5182b", "#f0b95a"), blue: await lid("#0c5f8f", "#f3cf86") },
    wood: texture(woodGrain()),
  };
}

function woodGrain() {
  const [c, x] = canvas(1024, 256);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.fillStyle = "#b98a5e"; x.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 90; i++) {
    const y = rand() * 256, wave = rand() * 9, phase = rand() * 6;
    x.strokeStyle = rand() > 0.45 ? `rgba(84,48,24,${0.08 + rand() * 0.22})` : `rgba(236,196,148,${0.06 + rand() * 0.14})`;
    x.lineWidth = 0.8 + rand() * 3.4;
    x.beginPath();
    for (let k = 0; k <= 32; k++) x.lineTo(k * 32, y + Math.sin((k / 32) * Math.PI * 2 + phase) * wave);
    x.stroke();
  }
  for (const [kx, ky] of [[250, 80], [760, 176]]) {
    for (let k = 7; k > 0; k--) {
      x.strokeStyle = `rgba(74,40,20,${0.5 - k * 0.05})`; x.lineWidth = 2;
      x.beginPath(); x.ellipse(kx, ky, k * 7, k * 3, 0, 0, 7); x.stroke();
    }
  }
  return c;
}
