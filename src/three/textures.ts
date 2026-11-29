import * as THREE from 'three';

/* Procedural canvas textures — no image downloads needed. */

function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function toTexture(c: HTMLCanvasElement, anisotropy = 4) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

export function cardboardTexture(seed = 7, from = '#c09062', to = '#a97a4e') {
  const [c, g] = canvas(512, 512);
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, from);
  grad.addColorStop(1, to);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const r = rand(seed);
  for (let i = 0; i < 900; i++) {
    g.strokeStyle = `rgba(${r() > 0.5 ? '90,60,30' : '230,200,160'},${0.05 + r() * 0.07})`;
    g.lineWidth = r() * 1.2;
    const x = r() * 512;
    const y = r() * 512;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 8 + r() * 30, y + (r() - 0.5) * 2);
    g.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = `rgba(60,40,20,${r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1.3, 1.3);
  }
  for (let y = 0; y < 512; y += 9) {
    g.fillStyle = 'rgba(255,255,255,0.025)';
    g.fillRect(0, y, 512, 3);
  }
  // scuffs and handling marks
  for (let i = 0; i < 7; i++) {
    const x = r() * 512;
    const y = r() * 512;
    const rad = 20 + r() * 60;
    const sg = g.createRadialGradient(x, y, 0, x, y, rad);
    sg.addColorStop(0, `rgba(70,45,20,${0.05 + r() * 0.06})`);
    sg.addColorStop(1, 'rgba(70,45,20,0)');
    g.fillStyle = sg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // darker, worn edges (every face of a box gets this frame)
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const eg = g.createLinearGradient(x0, y0, x1, y1);
    eg.addColorStop(0, 'rgba(60,38,16,0.28)');
    eg.addColorStop(1, 'rgba(60,38,16,0)');
    return eg;
  };
  g.fillStyle = edge(0, 0, 0, 26);
  g.fillRect(0, 0, 512, 26);
  g.fillStyle = edge(0, 512, 0, 486);
  g.fillRect(0, 486, 512, 26);
  g.fillStyle = edge(0, 0, 26, 0);
  g.fillRect(0, 0, 26, 512);
  g.fillStyle = edge(512, 0, 486, 0);
  g.fillRect(486, 0, 26, 512);
  return toTexture(c);
}

/** Grey-scale relief for cardboard (fibres + corrugation flutes) — used as a bump map. */
export function cardboardBump(seed = 5) {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 9) {
    const fg = g.createLinearGradient(0, y, 0, y + 9);
    fg.addColorStop(0, 'rgba(255,255,255,0.10)');
    fg.addColorStop(0.5, 'rgba(0,0,0,0.10)');
    fg.addColorStop(1, 'rgba(255,255,255,0.10)');
    g.fillStyle = fg;
    g.fillRect(0, y, 512, 9);
  }
  const r = rand(seed);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.25})` : `rgba(0,0,0,${r() * 0.25})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** Pale pine wood for the pallet. */
export function woodTexture(seed = 9) {
  const [c, g] = canvas(512, 128);
  g.fillStyle = '#c9a36e';
  g.fillRect(0, 0, 512, 128);
  const r = rand(seed);
  for (let i = 0; i < 60; i++) {
    const y = r() * 128;
    g.strokeStyle = `rgba(${r() > 0.5 ? '120,80,40' : '230,200,150'},${0.15 + r() * 0.2})`;
    g.lineWidth = 0.5 + r() * 2;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 * r());
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = r() * 512;
    const y = r() * 128;
    g.fillStyle = 'rgba(100,60,25,0.35)';
    g.beginPath();
    g.ellipse(x, y, 8 + r() * 6, 4 + r() * 3, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Handling stickers seen on real parcels. */
export function stickerTexture(kind: 'fragile' | 'up') {
  const [c, g] = canvas(256, 256);
  if (kind === 'fragile') {
    g.fillStyle = '#c8202c';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffffff';
    g.fillRect(10, 10, 236, 236);
    g.fillStyle = '#c8202c';
    g.font = '800 46px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('FRAGILE', 128, 222);
    // glass
    g.beginPath();
    g.moveTo(88, 40);
    g.lineTo(168, 40);
    g.quadraticCurveTo(166, 120, 128, 128);
    g.quadraticCurveTo(90, 120, 88, 40);
    g.fill();
    g.fillRect(124, 126, 8, 40);
    g.fillRect(100, 164, 56, 8);
  } else {
    g.fillStyle = '#f6f4ef';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#111';
    for (const x of [78, 178]) {
      g.beginPath();
      g.moveTo(x, 40);
      g.lineTo(x + 40, 100);
      g.lineTo(x + 14, 100);
      g.lineTo(x + 14, 170);
      g.lineTo(x - 14, 170);
      g.lineTo(x - 14, 100);
      g.lineTo(x - 40, 100);
      g.closePath();
      g.fill();
    }
    g.fillRect(30, 190, 196, 10);
  }
  return toTexture(c, 1);
}

/** Navy Wera tape with repeating gold wordmark. */
export function tapeTexture() {
  const [c, g] = canvas(1024, 128);
  g.fillStyle = '#071d3a';
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = 'rgba(212,175,55,0.9)';
  g.fillRect(0, 8, 1024, 3);
  g.fillRect(0, 117, 1024, 3);
  g.font = '700 46px "Sora Variable", Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillStyle = '#D4AF37';
  for (let x = 20; x < 1024; x += 250) g.fillText('WERA', x, 66);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(0, 0, 1024, 40);
  return toTexture(c, 8);
}

/** Wera shipping label with decorative barcode. */
export function labelTexture() {
  const [c, g] = canvas(768, 512);
  g.fillStyle = '#fbfaf6';
  g.fillRect(0, 0, 768, 512);
  g.fillStyle = '#061B36';
  g.fillRect(0, 0, 768, 110);
  g.fillStyle = '#D4AF37';
  g.font = '700 60px "Sora Variable", Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('WERA', 36, 58);
  g.font = '600 20px "Manrope Variable", Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fillText('INTERNATIONAL COURIER', 470, 58);
  g.fillStyle = '#061B36';
  g.font = '700 22px "Manrope Variable", Arial, sans-serif';
  g.fillText('FROM', 36, 160);
  g.fillText('SHIP TO', 400, 160);
  g.fillStyle = 'rgba(6,27,54,0.18)';
  for (let i = 0; i < 3; i++) {
    g.fillRect(36, 192 + i * 30, 300, 10);
    g.fillRect(400, 192 + i * 30, 330, 10);
  }
  const r = rand(3);
  let x = 36;
  g.fillStyle = '#061B36';
  while (x < 560) {
    const w = 2 + Math.floor(r() * 6);
    g.fillRect(x, 320, w, 140);
    x += w + 2 + Math.floor(r() * 5);
  }
  g.strokeStyle = '#D4AF37';
  g.lineWidth = 5;
  g.strokeRect(600, 330, 128, 128);
  g.font = '800 30px "Sora Variable", Arial, sans-serif';
  g.fillStyle = '#D4AF37';
  g.fillText('INTL', 625, 395);
  return toTexture(c);
}

/** Generic (non-Wera) parcel label for the other shipments in the stack. */
export function plainLabelTexture() {
  const [c, g] = canvas(256, 160);
  g.fillStyle = '#f6f4ef';
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = 'rgba(6,27,54,0.2)';
  for (let i = 0; i < 3; i++) g.fillRect(16, 18 + i * 20, 140 - i * 30, 8);
  const r = rand(11);
  let x = 16;
  g.fillStyle = 'rgba(6,27,54,0.75)';
  while (x < 200) {
    const w = 2 + Math.floor(r() * 4);
    g.fillRect(x, 92, w, 50);
    x += w + 2 + Math.floor(r() * 4);
  }
  return toTexture(c, 1);
}

/** Bubble-wrap dots. */
export function bubbleTexture() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#d7e4f1';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = (y / 32) % 2 ? 16 : 0; x < 272; x += 32) {
      const grd = g.createRadialGradient(x - 4, y - 4, 1, x, y, 13);
      grd.addColorStop(0, 'rgba(255,255,255,0.95)');
      grd.addColorStop(1, 'rgba(160,185,210,0.35)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, 12, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = toTexture(c, 1);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}
