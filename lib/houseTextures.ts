import * as THREE from "three";

export interface HouseTextureSet {
  clapboardMap: THREE.CanvasTexture;
  clapboardBump: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  shingleMap: THREE.CanvasTexture;
  shingleBump: THREE.CanvasTexture;
  windowMap: THREE.CanvasTexture;
}

let cached: HouseTextureSet | null = null;

function makeCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

export function getHouseTextures(): HouseTextureSet {
  if (cached) return cached;

  // 1. Painted wood clapboard siding + plank shadow grooves
  const clapboardMap = makeCanvas(512, 512, (ctx) => {
    ctx.fillStyle = "#e6dcc8";
    ctx.fillRect(0, 0, 512, 512);
    const rows = 16;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const shade = 226 + Math.floor(Math.sin(r * 1.9) * 7);
      ctx.fillStyle = `rgb(${shade}, ${shade - 10}, ${shade - 26})`;
      ctx.fillRect(0, y, 512, rowH - 3);
      // Overlap shadow line
      ctx.fillStyle = "rgba(45, 38, 30, 0.38)";
      ctx.fillRect(0, y + rowH - 3, 512, 3);
      // Subtle wood grain
      ctx.strokeStyle = "rgba(120, 105, 85, 0.12)";
      for (let g = 0; g < 4; g++) {
        ctx.beginPath();
        ctx.moveTo(0, y + 5 + g * 6);
        ctx.lineTo(512, y + 6 + g * 6);
        ctx.stroke();
      }
    }
  }, 2, 2);

  const clapboardBump = makeCanvas(512, 512, (ctx) => {
    ctx.fillStyle = "#d0d0d0";
    ctx.fillRect(0, 0, 512, 512);
    const rows = 16;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const grad = ctx.createLinearGradient(0, r * rowH, 0, (r + 1) * rowH);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.88, "#b5b5b5");
      grad.addColorStop(1, "#222222");
      ctx.fillStyle = grad;
      ctx.fillRect(0, r * rowH, 512, rowH);
    }
  }, 2, 2);

  // 2. Red clay brick + mortar joints
  const brickMap = makeCanvas(512, 512, (ctx) => {
    ctx.fillStyle = "#bfb6aa"; // mortar
    ctx.fillRect(0, 0, 512, 512);
    const rows = 16;
    const cols = 8;
    const bh = 512 / rows;
    const bw = 512 / cols;
    const tones = ["#8f3d2e", "#7d3326", "#9c4736", "#6f2d22", "#87392b"];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = tones[(r * 7 + c * 3 + 16) % tones.length];
        ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
  }, 2, 2);

  const brickBump = makeCanvas(512, 512, (ctx) => {
    ctx.fillStyle = "#2b2b2b";
    ctx.fillRect(0, 0, 512, 512);
    const rows = 16;
    const cols = 8;
    const bh = 512 / rows;
    const bw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = "#e5e5e5";
        ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
  }, 2, 2);

  // 3. Architectural asphalt roof shingles
  const shingleMap = makeCanvas(512, 512, (ctx) => {
    ctx.fillStyle = "#332927";
    ctx.fillRect(0, 0, 512, 512);
    const rows = 14;
    const cols = 10;
    const sh = 512 / rows;
    const sw = 512 / cols;
    const shades = ["#3f3330", "#362b29", "#4a3c38", "#2e2523"];
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (sw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = shades[(r * 5 + c * 2 + 10) % shades.length];
        ctx.fillRect(c * sw + off + 1, r * sh + 1, sw - 2, sh - 3);
        ctx.fillStyle = "#181312";
        ctx.fillRect(c * sw + off, (r + 1) * sh - 2, sw, 2);
      }
    }
  }, 3, 3);

  const shingleBump = makeCanvas(512, 512, (ctx) => {
    ctx.fillStyle = "#555555";
    ctx.fillRect(0, 0, 512, 512);
    const rows = 14;
    const cols = 10;
    const sh = 512 / rows;
    const sw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (sw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = "#dcdcdc";
        ctx.fillRect(c * sw + off + 1, r * sh + 1, sw - 2, sh - 3);
        ctx.fillStyle = "#111111";
        ctx.fillRect(c * sw + off, (r + 1) * sh - 2, sw, 2);
      }
    }
  }, 3, 3);

  // 4. Multi-pane colonial window with interior curtain gradient & mullions
  const windowMap = makeCanvas(256, 256, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#1e3a5f");
    grad.addColorStop(0.55, "#3b82f6");
    grad.addColorStop(1, "#0f172a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle diagonal glass reflection
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(95, 0);
    ctx.lineTo(25, 256);
    ctx.lineTo(0, 256);
    ctx.fill();

    // White wooden mullions (6-over-6 panes)
    ctx.fillStyle = "#f5f0e6";
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillRect(0, 244, 256, 12);
    ctx.fillRect(0, 0, 12, 256);
    ctx.fillRect(244, 0, 12, 256);
    ctx.fillRect(0, 122, 256, 12); // center sash
    ctx.fillRect(82, 0, 6, 256);
    ctx.fillRect(168, 0, 6, 256);
  });

  cached = { clapboardMap, clapboardBump, brickMap, brickBump, shingleMap, shingleBump, windowMap };
  return cached;
}
