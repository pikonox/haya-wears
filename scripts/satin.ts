import sharp from "sharp";

/**
 * Procedural satin swatch. Used only to give the demo catalogue something to
 * show before real product photos are uploaded from the admin panel.
 */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SatinOptions = {
  width?: number;
  height?: number;
  seed?: number;
  /** 0 = matte cotton, 1 = high-gloss satin. */
  gloss?: number;
  /** Draws a fine lace-like mesh over the folds. */
  lace?: boolean;
};

export async function satinImage(hex: string, opts: SatinOptions = {}): Promise<Buffer> {
  const W = opts.width ?? 900;
  const H = opts.height ?? 1125;
  const gloss = opts.gloss ?? 0.8;
  const rand = mulberry32(opts.seed ?? 1);
  const [br, bg, bb] = hexToRgb(hex);

  // Folds share one main direction (cloth drapes one way) with slow sideways drift.
  const main = (rand() * 0.7 + 0.35) * (rand() > 0.5 ? 1 : -1);
  const folds = Array.from({ length: 6 }, (_, i) => {
    const freq = 1.1 + i * 0.75 + rand() * 0.6;
    return {
      angle: main + (rand() - 0.5) * 0.5,
      freq,
      phase: rand() * Math.PI * 2,
      amp: (0.9 + rand() * 0.5) / freq,
      warp: 0.9 + rand() * 1.1,
      warpFreq: 0.35 + rand() * 0.55,
    };
  });

  const height = (x: number, y: number) => {
    let h = 0;
    for (const f of folds) {
      const dx = Math.cos(f.angle);
      const dy = Math.sin(f.angle);
      const along = x * dx + y * dy;
      const across = -x * dy + y * dx;
      h += f.amp * Math.sin(along * f.freq * Math.PI + f.phase + f.warp * Math.sin(across * f.warpFreq * Math.PI + f.phase * 1.7));
    }
    return h * 0.11;
  };

  const out = Buffer.alloc(W * H * 3);
  const light = [-0.45, -0.55, 0.7];
  const ll = Math.hypot(light[0], light[1], light[2]);
  const L = light.map((v) => v / ll);
  const eps = 1 / W;

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = px / W;
      const y = py / W;
      const h0 = height(x, y);
      const hx = (height(x + eps, y) - h0) / eps;
      const hy = (height(x, y + eps) - h0) / eps;
      const nl = Math.hypot(hx, hy, 1);
      const nx = -hx / nl;
      const ny = -hy / nl;
      const nz = 1 / nl;

      const diffuse = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      // Blinn-Phong highlight; satin has a broad sheen plus a tight glint.
      const hxv = L[0];
      const hyv = L[1];
      const hzv = L[2] + 1;
      const hl = Math.hypot(hxv, hyv, hzv);
      const ndh = Math.max(0, (nx * hxv + ny * hyv + nz * hzv) / hl);
      const sheen = Math.pow(ndh, 7) * 0.34 * gloss;
      const glint = Math.pow(ndh, 48) * 0.3 * gloss;

      let shade = 0.46 + diffuse * 0.62;
      // Soft vignette keeps the centre brightest.
      const vx = px / W - 0.5;
      const vy = py / H - 0.5;
      shade *= 1 - 0.35 * (vx * vx + vy * vy) * 2;

      let r = br * shade + 255 * (sheen + glint);
      let g = bg * shade + 255 * (sheen * 0.92 + glint);
      let b = bb * shade + 255 * (sheen * 0.95 + glint);

      if (opts.lace) {
        // Fine hex-ish mesh with scalloped flowers, darkening the base slightly.
        const u = x * 46 + Math.sin(y * 30) * 0.4;
        const v = y * 46 + Math.cos(x * 30) * 0.4;
        const mesh = Math.abs(Math.sin(u * Math.PI) * Math.sin(v * Math.PI));
        const flower = Math.pow(Math.max(0, Math.sin(x * 9 * Math.PI) * Math.sin(y * 9 * Math.PI)), 3);
        const k = 1 - 0.22 * (1 - mesh) + 0.12 * flower;
        r *= k;
        g *= k;
        b *= k;
      }

      // Tiny grain so flat areas do not band.
      const n = (rand() - 0.5) * 5;
      const i = (py * W + px) * 3;
      out[i] = Math.max(0, Math.min(255, r + n));
      out[i + 1] = Math.max(0, Math.min(255, g + n));
      out[i + 2] = Math.max(0, Math.min(255, b + n));
    }
  }

  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 82 }).toBuffer();
}
