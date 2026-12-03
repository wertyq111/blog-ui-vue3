import * as THREE from "three";

export interface PairedTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function makeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Staggered scalloped terracotta / wooden shingle roof tiles + bump map */
export function makeRoofShingleTextures(
  baseHex: string,
  darkHex: string,
  highlightHex: string,
  repeatX = 3,
  repeatY = 3
): PairedTextures {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bCtx = b.getContext("2d")!;

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#303030";
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = -1; r <= rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols + 1; k++) {
      const x = k * colW + offset;
      const y = r * rowH;

      // Subtle per-tile color variance
      const shadeMix = ((r * 7 + k * 13) & 3) / 12;
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + colW - 2, y);
      ctx.lineTo(x + colW - 2, y + rowH * 0.72);
      ctx.quadraticCurveTo(x + colW * 0.5, y + rowH * 1.16, x + 2, y + rowH * 0.72);
      ctx.closePath();
      ctx.fill();

      // Highlight upper curve
      ctx.strokeStyle = highlightHex;
      ctx.globalAlpha = 0.28 + shadeMix;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Drop shadow seam below tile
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = darkHex;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + rowH * 0.72);
      ctx.quadraticCurveTo(x + colW * 0.5, y + rowH * 1.16, x + colW - 2, y + rowH * 0.72);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      // Bump height
      bCtx.fillStyle = `rgb(${175 + Math.floor(shadeMix * 160)},${175 + Math.floor(shadeMix * 160)},${175 + Math.floor(shadeMix * 160)})`;
      bCtx.beginPath();
      bCtx.moveTo(x + 3, y + 2);
      bCtx.lineTo(x + colW - 3, y + 2);
      bCtx.lineTo(x + colW - 3, y + rowH * 0.72);
      bCtx.quadraticCurveTo(x + colW * 0.5, y + rowH * 1.14, x + 3, y + rowH * 0.72);
      bCtx.closePath();
      bCtx.fill();
    }
  }

  return {
    map: makeTexture(c, repeatX, repeatY, true),
    bumpMap: makeTexture(b, repeatX, repeatY, false),
  };
}

/** Warm handcrafted wood plank texture + grain & nail bump map */
export function makeTimberPlankTextures(
  baseHex: string,
  seamHex: string,
  repeatX = 2,
  repeatY = 2
): PairedTextures {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bCtx = b.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#b8b8b8";
  bCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    // Alternating subtle warm wood tone
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,245,225,0.08)" : "rgba(60,30,10,0.08)";
    ctx.fillRect(0, y, size, plankH);

    // Subtle wood grain waves
    ctx.strokeStyle = seamHex;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 2;
    for (let g = 0; g < 4; g++) {
      const gy = y + 14 + g * (plankH * 0.21);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.3, gy + 5, size * 0.7, gy - 5, size, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Bevel seam
    ctx.fillStyle = seamHex;
    ctx.fillRect(0, y + plankH - 4, size, 4);
    bCtx.fillStyle = "#383838";
    bCtx.fillRect(0, y + plankH - 5, size, 5);

    // Staggered vertical plank butt-joint + brass/iron nail dots
    const jointX = ((i * 193 + 96) % (size - 80)) + 40;
    ctx.fillRect(jointX, y, 4, plankH);
    bCtx.fillRect(jointX, y, 4, plankH);
    for (const nx of [jointX - 16, jointX + 20]) {
      for (const ny of [y + 18, y + plankH - 20]) {
        ctx.fillStyle = seamHex;
        ctx.beginPath();
        ctx.arc(nx, ny, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return {
    map: makeTexture(c, repeatX, repeatY, true),
    bumpMap: makeTexture(b, repeatX, repeatY, false),
  };
}

/** Warm cream lime-plaster wall with subtle cobblestone wainscot foundation */
export function makeStuccoWallTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#fffaf0");
  grad.addColorStop(0.75, "#f7edd7");
  grad.addColorStop(1, "#e7dcc4");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle hand-troweled plaster variation
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.22)" : "rgba(190,165,130,0.08)";
    ctx.beginPath();
    ctx.arc(
      Math.random() * size,
      Math.random() * size * 0.78,
      8 + Math.random() * 22,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Lower stone wainscot trim band
  const wainscotY = size * 0.76;
  ctx.fillStyle = "#dfd4be";
  ctx.fillRect(0, wainscotY, size, size - wainscotY);
  ctx.fillStyle = "#c5b69a";
  ctx.fillRect(0, wainscotY - 6, size, 10);

  const stoneCols = 6;
  const stoneW = size / stoneCols;
  const stoneH = (size - wainscotY) / 2;
  for (let r = 0; r < 2; r++) {
    const off = r % 2 ? stoneW * 0.5 : 0;
    for (let k = -1; k <= stoneCols; k++) {
      ctx.strokeStyle = "#b5a68c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(k * stoneW + off + 3, wainscotY + r * stoneH + 3, stoneW - 6, stoneH - 6, 8);
      ctx.stroke();
    }
  }

  return makeTexture(c, 1, 1, true);
}

/** Boutique striped canvas awning / pavilion canopy fabric */
export function makeStripedAwningTexture(
  colorA: string,
  colorB: string,
  stripes = 12
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const stripeW = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * stripeW, 0, stripeW + 1, size);
  }

  // Subtle fabric weave
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  return makeTexture(c, 1, 1, true);
}

/** Pale limestone masonry blocks + bump map */
export function makeCarvedStoneTextures(repeatX = 2, repeatY = 1): PairedTextures {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bCtx = b.getContext("2d")!;

  ctx.fillStyle = "#b7afa0";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#404040";
  bCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 4;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * rw + off + 4;
      const y = r * rh + 4;
      const tint = ((r * 5 + k * 9) & 3) * 6;
      ctx.fillStyle = `rgb(${232 - tint},${225 - tint},${208 - tint})`;
      ctx.beginPath();
      ctx.roundRect(x, y, rw - 8, rh - 8, 10);
      ctx.fill();

      bCtx.fillStyle = "#d8d8d8";
      bCtx.beginPath();
      bCtx.roundRect(x + 2, y + 2, rw - 12, rh - 12, 8);
      bCtx.fill();
    }
  }

  return {
    map: makeTexture(c, repeatX, repeatY, true),
    bumpMap: makeTexture(b, repeatX, repeatY, false),
  };
}

/** Speckled cork notice board with miniature pastel sticky notes & checkmarks */
export function makeCorkBoardTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#c9925c";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(95,52,18,0.16)" : "rgba(255,220,180,0.18)";
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }

  const notes = [
    { x: 38, y: 34, col: "#ffe375", rot: -0.05, done: true },
    { x: 185, y: 28, col: "#ff9eb3", rot: 0.04, done: true },
    { x: 340, y: 42, col: "#8ceee2", rot: -0.03, done: false },
    { x: 64, y: 170, col: "#c7b8ff", rot: 0.06, done: false },
    { x: 222, y: 164, col: "#ffe375", rot: -0.04, done: true },
    { x: 365, y: 172, col: "#b4f09c", rot: 0.05, done: false },
  ];

  for (const n of notes) {
    ctx.save();
    ctx.translate(n.x + 52, n.y + 48);
    ctx.rotate(n.rot);
    ctx.fillStyle = "rgba(60,30,10,0.22)";
    ctx.fillRect(-50, -44, 108, 96);
    ctx.fillStyle = n.col;
    ctx.fillRect(-54, -48, 108, 96);
    // Red or teal pushpin
    ctx.fillStyle = n.done ? "#19c8b9" : "#ef6656";
    ctx.beginPath();
    ctx.arc(0, -36, 7, 0, Math.PI * 2);
    ctx.fill();
    // Checklist lines
    ctx.strokeStyle = "rgba(62,48,38,0.65)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let l = 0; l < 3; l++) {
      ctx.beginPath();
      ctx.moveTo(-34, -8 + l * 18);
      ctx.lineTo(34 - l * 8, -8 + l * 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  return makeTexture(c, 1, 1, true);
}
