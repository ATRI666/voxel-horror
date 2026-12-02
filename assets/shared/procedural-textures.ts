import { rng } from '@forgeax/engine/math';
import type { TextureAsset } from '@forgeax/engine/types';

export interface SurfaceTexturePair {
  readonly albedo: TextureAsset;
  readonly detail: TextureAsset;
}

interface SurfacePixelBuffer {
  readonly size: number;
  readonly albedo: Float32Array;
  readonly height: Float32Array;
  readonly ao: Float32Array;
  readonly roughness: Float32Array;
  readonly alpha: Float32Array;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function linearToSrgb(value: number): number {
  const c = clamp01(value);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}

/** Quantize a normalized [0, 1] scalar into `steps` discrete flat palette levels. */
function quantize(value: number, steps: number): number {
  if (steps <= 1) return clamp01(value);
  return Math.floor(clamp01(value) * (steps - 1e-4)) / (steps - 1);
}

/** Deterministic integer-grid hash table for crisp per-voxel pattern variation. */
class VoxelGrid {
  readonly #perm: Uint8Array;

  constructor(seed: string) {
    const random = rng.create(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i += 1) p[i] = i;
    for (let i = 255; i > 0; i -= 1) {
      const j = Math.floor(random.next() * (i + 1));
      const tmp = p[i]!;
      p[i] = p[j]!;
      p[j] = tmp;
    }
    this.#perm = new Uint8Array(512);
    for (let i = 0; i < 512; i += 1) this.#perm[i] = p[i & 255]!;
  }

  hash(ix: number, iy: number, salt = 0): number {
    const p = this.#perm;
    const x = ((ix % 256) + 256) & 255;
    const y = ((iy % 256) + 256) & 255;
    const h = p[(p[(x + salt) & 255]! + y) & 255]!;
    const h2 = p[(p[(y + salt * 19 + 37) & 255]! + x) & 255]!;
    return ((h << 8) | h2) / 65535;
  }

  /** Periodic cell noise evaluated at quantized coarse cells `(cx, cy)`. */
  blockNoise(x: number, y: number, periodX: number, periodY = periodX, cellSize = 4, salt = 0): number {
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    const gx = Math.max(1, Math.floor(periodX));
    const gy = Math.max(1, Math.floor(periodY));
    return this.hash(((cx % gx) + gx) % gx, ((cy % gy) + gy) % gy, salt);
  }
}

function createBuffer(size: number): SurfacePixelBuffer {
  const count = size * size;
  return {
    size,
    albedo: new Float32Array(count * 3),
    height: new Float32Array(count),
    ao: new Float32Array(count),
    roughness: new Float32Array(count),
    alpha: new Float32Array(count),
  };
}

function setPixel(
  buf: SurfacePixelBuffer,
  index: number,
  r: number,
  g: number,
  b: number,
  height: number,
  ao: number,
  roughness: number,
  alpha = 1,
): void {
  const o = index * 3;
  buf.albedo[o] = clamp01(r);
  buf.albedo[o + 1] = clamp01(g);
  buf.albedo[o + 2] = clamp01(b);
  buf.height[index] = height;
  buf.ao[index] = clamp01(ao);
  buf.roughness[index] = Math.max(0.08, clamp01(roughness));
  buf.alpha[index] = clamp01(alpha);
}

/** Bake linear-space mipmapped albedo + normal/AO/roughness TextureAssets. */
function finalizePair(buf: SurfacePixelBuffer, normalScale: number): SurfaceTexturePair {
  const { size, albedo, height, ao, roughness, alpha } = buf;
  const levelCount = Math.log2(size) + 1;

  // Derive level-0 tangent-space normals from crisp wrapped differences of discrete height steps.
  const nx0 = new Float32Array(size * size);
  const ny0 = new Float32Array(size * size);
  const nz0 = new Float32Array(size * size);
  const scale = normalScale;
  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) & (size - 1);
    const yp = (y + 1) & (size - 1);
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) & (size - 1);
      const xp = (x + 1) & (size - 1);
      const dhdx = (height[y * size + xp]! - height[y * size + xm]!) * 0.5 * scale;
      const dhdy = (height[yp * size + x]! - height[ym * size + x]!) * 0.5 * scale;
      const invLen = 1 / Math.hypot(-dhdx, -dhdy, 1);
      const idx = y * size + x;
      nx0[idx] = -dhdx * invLen;
      ny0[idx] = -dhdy * invLen;
      nz0[idx] = invLen;
    }
  }

  let totalTexels = 0;
  for (let s = size; s >= 1; s >>= 1) totalTexels += s * s;

  const albedoBytes = new Uint8Array(totalTexels * 4);
  const detailBytes = new Uint8Array(totalTexels * 4);

  let curR = new Float32Array(size * size);
  let curG = new Float32Array(size * size);
  let curB = new Float32Array(size * size);
  let curA = new Float32Array(alpha);
  for (let i = 0; i < size * size; i += 1) {
    curR[i] = albedo[i * 3]!;
    curG[i] = albedo[i * 3 + 1]!;
    curB[i] = albedo[i * 3 + 2]!;
  }
  let curNx = nx0;
  let curNy = ny0;
  let curNz = nz0;
  let curAo = new Float32Array(ao);
  let curRough = new Float32Array(roughness);

  let byteOffset = 0;
  for (let s = size; s >= 1; s >>= 1) {
    const count = s * s;
    for (let i = 0; i < count; i += 1) {
      const o = byteOffset + i * 4;
      albedoBytes[o] = Math.round(linearToSrgb(curR[i]!) * 255);
      albedoBytes[o + 1] = Math.round(linearToSrgb(curG[i]!) * 255);
      albedoBytes[o + 2] = Math.round(linearToSrgb(curB[i]!) * 255);
      albedoBytes[o + 3] = Math.round(clamp01(curA[i]!) * 255);

      detailBytes[o] = Math.round(clamp01(curNx[i]! * 0.5 + 0.5) * 255);
      detailBytes[o + 1] = Math.round(clamp01(curNy[i]! * 0.5 + 0.5) * 255);
      detailBytes[o + 2] = Math.round(clamp01(curAo[i]!) * 255);
      detailBytes[o + 3] = Math.round(clamp01(curRough[i]!) * 255);
    }
    byteOffset += count * 4;

    if (s > 1) {
      const nextSize = s >> 1;
      const nCount = nextSize * nextSize;
      const nR = new Float32Array(nCount);
      const nG = new Float32Array(nCount);
      const nB = new Float32Array(nCount);
      const nA = new Float32Array(nCount);
      const nNx = new Float32Array(nCount);
      const nNy = new Float32Array(nCount);
      const nNz = new Float32Array(nCount);
      const nAo = new Float32Array(nCount);
      const nRough = new Float32Array(nCount);

      for (let ny = 0; ny < nextSize; ny += 1) {
        const sy = ny * 2;
        for (let nx = 0; nx < nextSize; nx += 1) {
          const sx = nx * 2;
          const i00 = sy * s + sx;
          const i10 = i00 + 1;
          const i01 = i00 + s;
          const i11 = i01 + 1;
          const dst = ny * nextSize + nx;

          nR[dst] = (curR[i00]! + curR[i10]! + curR[i01]! + curR[i11]!) * 0.25;
          nG[dst] = (curG[i00]! + curG[i10]! + curG[i01]! + curG[i11]!) * 0.25;
          nB[dst] = (curB[i00]! + curB[i10]! + curB[i01]! + curB[i11]!) * 0.25;
          nA[dst] = (curA[i00]! + curA[i10]! + curA[i01]! + curA[i11]!) * 0.25;

          const mx = curNx[i00]! + curNx[i10]! + curNx[i01]! + curNx[i11]!;
          const my = curNy[i00]! + curNy[i10]! + curNy[i01]! + curNy[i11]!;
          const mz = curNz[i00]! + curNz[i10]! + curNz[i01]! + curNz[i11]!;
          const invLen = 1 / Math.max(1e-5, Math.hypot(mx, my, mz));
          nNx[dst] = mx * invLen;
          nNy[dst] = my * invLen;
          nNz[dst] = mz * invLen;

          nAo[dst] = (curAo[i00]! + curAo[i10]! + curAo[i01]! + curAo[i11]!) * 0.25;
          nRough[dst] = (curRough[i00]! + curRough[i10]! + curRough[i01]! + curRough[i11]!) * 0.25;
        }
      }

      curR = nR;
      curG = nG;
      curB = nB;
      curA = nA;
      curNx = nNx;
      curNy = nNy;
      curNz = nNz;
      curAo = nAo;
      curRough = nRough;
    }
  }

  const shape = {
    viewDimension: '2d' as const,
    extent: { width: size, height: size },
  };
  return {
    albedo: {
      kind: 'texture',
      format: 'rgba8unorm-srgb',
      colorSpace: 'srgb',
      shape,
      mips: { kind: 'packed', levelCount },
      data: albedoBytes,
    },
    detail: {
      kind: 'texture',
      format: 'rgba8unorm',
      colorSpace: 'linear',
      shape,
      mips: { kind: 'packed', levelCount },
      data: detailBytes,
    },
  };
}

/** Generate a discrete stepped voxel-wood plank surface (oak / pine / sage / walnut). */
function buildVoxelWood(
  seed: string,
  size: number,
  palette: readonly (readonly [number, number, number])[],
  seamColor: readonly [number, number, number],
  plankCount: number,
  roughBase: number,
  vertical = false,
  endJoints = true,
): SurfaceTexturePair {
  const buf = createBuffer(size);
  const grid = new VoxelGrid(seed);
  const plankPitch = Math.max(4, Math.floor(size / plankCount));

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const along = vertical ? y : x;
      const across = vertical ? x : y;
      const plankIdx = Math.floor(across / plankPitch) % plankCount;
      const localAcross = across % plankPitch;
      const acrossSeam = localAcross === 0;

      const jointShift = ((plankIdx * 23) % size);
      const boardSeg = Math.floor(((along + jointShift) % size) / (size / 2));
      const localAlong = (along + jointShift) % (size / 2);
      const alongSeam = endJoints && localAlong === 0;

      if (acrossSeam || alongSeam) {
        setPixel(buf, idx, seamColor[0], seamColor[1], seamColor[2], -0.45, 0.56, Math.min(0.96, roughBase + 0.14));
        continue;
      }

      const plankTone = grid.hash(plankIdx, boardSeg, 3);
      // Elongated discrete voxel grain strips along the plank direction (3-5 px long, 1 px tall).
      const stripX = Math.floor(along / 4);
      const stripY = across;
      const grainHit = grid.hash(stripX, stripY, 11 + plankIdx * 7);
      const fleck = grainHit > 0.78 ? 1 : grainHit < 0.18 ? -1 : 0;

      const rawShade = plankTone * 0.65 + (localAcross % 2 === 0 ? 0.12 : 0.0) + fleck * 0.22;
      const pIdx = Math.min(palette.length - 1, Math.max(0, Math.floor(clamp01(rawShade) * palette.length)));
      const [r, g, b] = palette[pIdx]!;

      const edgeShade = localAcross === 1 || localAcross === plankPitch - 1 ? 0.92 : 1.0;
      const height = 0.08 + (pIdx - 1.5) * 0.04;
      const ao = edgeShade;
      const rough = clamp01(roughBase + (pIdx % 2 === 0 ? -0.04 : 0.05));
      setPixel(buf, idx, r * edgeShade, g * edgeShade, b * edgeShade, height, ao, rough);
    }
  }

  return finalizePair(buf, 0.9);
}

/** Floor: 8 crisp voxel oak planks per 64x64 tile, matte horror oak tones. */
export function buildFloorTexturePair(size = 64): SurfaceTexturePair {
  return buildVoxelWood(
    'voxel-floor-v2',
    size,
    [
      [0.14, 0.095, 0.062],
      [0.175, 0.122, 0.078],
      [0.215, 0.152, 0.098],
      [0.255, 0.184, 0.118],
    ],
    [0.045, 0.032, 0.022],
    8,
    0.84,
    false,
    true,
  );
}

/** Wall: aged striped voxel wallpaper with crisp vertical bands & subtle pixel aging. */
export function buildWallTexturePair(size = 64): SurfaceTexturePair {
  const buf = createBuffer(size);
  const grid = new VoxelGrid('voxel-wall-v3');
  const stripeW = Math.max(2, Math.floor(size / 16));

  const lightPalette: readonly [number, number, number][] = [
    [0.248, 0.238, 0.198],
    [0.276, 0.265, 0.222],
    [0.304, 0.292, 0.244],
  ];
  const darkPalette: readonly [number, number, number][] = [
    [0.190, 0.198, 0.172],
    [0.214, 0.224, 0.192],
    [0.236, 0.245, 0.210],
  ];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const stripeBand = Math.floor(x / stripeW);
      const isDarkStripe = (stripeBand & 1) === 1;
      const isStripeEdge = x % stripeW === 0;

      const cellVar = grid.blockNoise(x, y, 16, 16, 4, 17);
      const texGrain = grid.hash(x, y, 23);
      const toneIdx = quantize(cellVar * 0.65 + texGrain * 0.35, 3) * 2;
      const palette = isDarkStripe ? darkPalette : lightPalette;
      let [r, g, b] = palette[Math.min(2, Math.round(toneIdx))]!;
      const height = isDarkStripe ? -0.05 : 0.05;
      const ao = isStripeEdge ? 0.94 : 1.0;
      const rough = isDarkStripe ? 0.92 : 0.89;

      if (isStripeEdge) {
        r *= 0.93;
        g *= 0.93;
        b *= 0.93;
      }

      setPixel(buf, idx, r, g, b, height, ao, rough);
    }
  }

  return finalizePair(buf, 0.75);
}

/** Ceiling: cold damp discrete plaster blocks without repeating crack loops. */
export function buildCeilingTexturePair(size = 64): SurfaceTexturePair {
  const buf = createBuffer(size);
  const grid = new VoxelGrid('voxel-ceiling-v3');

  const shades: readonly [number, number, number][] = [
    [0.145, 0.148, 0.142],
    [0.172, 0.176, 0.168],
    [0.198, 0.202, 0.194],
    [0.224, 0.226, 0.216],
  ];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const macro = grid.blockNoise(x, y, 8, 8, 8, 83);
      const sub = grid.blockNoise(x, y, 16, 16, 4, 89);
      const fine = grid.hash(x, y, 97);
      const damp = macro < 0.34 ? -0.18 : 0.0;
      const level = clamp01(macro * 0.45 + sub * 0.35 + fine * 0.20 + damp);
      const pIdx = Math.min(3, Math.floor(level * 3.99));
      const [r, g, b] = shades[pIdx]!;
      const height = (pIdx - 1.5) * 0.04;
      const ao = macro < 0.34 ? 0.88 : 0.98;
      const rough = 0.92 + (pIdx === 0 ? 0.04 : 0);

      setPixel(buf, idx, r, g, b, height, ao, rough);
    }
  }

  return finalizePair(buf, 0.7);
}

/** Door: vertical dark walnut / aged oak voxel boards. */
export function buildDoorTexturePair(size = 64): SurfaceTexturePair {
  return buildVoxelWood(
    'voxel-door-v2',
    size,
    [
      [0.095, 0.056, 0.036],
      [0.125, 0.072, 0.046],
      [0.155, 0.092, 0.058],
      [0.188, 0.114, 0.072],
    ],
    [0.036, 0.022, 0.014],
    6,
    0.78,
    true,
    false,
  );
}

/** Trim: dark charred walnut framing blocks. */
export function buildTrimTexturePair(size = 64): SurfaceTexturePair {
  return buildVoxelWood(
    'voxel-trim-v2',
    size,
    [
      [0.062, 0.042, 0.030],
      [0.082, 0.056, 0.040],
      [0.104, 0.070, 0.050],
    ],
    [0.030, 0.020, 0.015],
    4,
    0.82,
    false,
    false,
  );
}

/** Fixture: muted dark slate / iron voxel tiles (bathroom trays & metal hardware). */
export function buildFixtureTexturePair(size = 64): SurfaceTexturePair {
  const buf = createBuffer(size);
  const grid = new VoxelGrid('voxel-fixture-v2');
  const tile = Math.max(4, Math.floor(size / 8));

  const palette: readonly [number, number, number][] = [
    [0.115, 0.132, 0.150],
    [0.145, 0.165, 0.185],
    [0.175, 0.195, 0.215],
  ];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const seam = x % tile === 0 || y % tile === 0;
      if (seam) {
        setPixel(buf, idx, 0.068, 0.078, 0.090, -0.30, 0.65, 0.88);
        continue;
      }
      const tx = Math.floor(x / tile);
      const ty = Math.floor(y / tile);
      const v = grid.hash(tx, ty, 31) * 0.7 + grid.hash(x, y, 37) * 0.3;
      const pIdx = Math.min(2, Math.floor(clamp01(v) * 2.99));
      const [r, g, b] = palette[pIdx]!;
      setPixel(buf, idx, r, g, b, (pIdx - 1) * 0.05, 0.96, 0.74 + pIdx * 0.05);
    }
  }

  return finalizePair(buf, 0.8);
}

/** Furniture fallback texture: discrete walnut voxel wood. */
export function buildFurnitureTexturePair(size = 64): SurfaceTexturePair {
  return buildVoxelWood(
    'voxel-furniture-v2',
    size,
    [
      [0.100, 0.058, 0.036],
      [0.132, 0.076, 0.048],
      [0.165, 0.096, 0.060],
    ],
    [0.045, 0.026, 0.016],
    6,
    0.78,
    false,
    false,
  );
}

/** Vault: heavy timber barricade with vertical dark iron voxel bands. */
export function buildVaultTexturePair(size = 64): SurfaceTexturePair {
  const buf = createBuffer(size);
  const grid = new VoxelGrid('voxel-vault-v2');
  const plankH = Math.max(4, Math.floor(size / 4));
  const bandW = Math.max(2, Math.floor(size / 16));

  const woodPal: readonly [number, number, number][] = [
    [0.145, 0.092, 0.056],
    [0.185, 0.118, 0.072],
    [0.222, 0.145, 0.088],
  ];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const inBand = x < bandW || x >= size - bandW;
      if (inBand) {
        const rivet = (y % plankH) === Math.floor(plankH / 2) && (x === 1 || x === size - 2);
        const shade = rivet ? 0.16 : 0.085 + (grid.hash(x, y, 61) > 0.5 ? 0.015 : 0);
        setPixel(buf, idx, shade, shade * 0.96, shade * 0.94, rivet ? 0.35 : 0.18, 0.9, 0.65);
        continue;
      }
      if (y % plankH === 0) {
        setPixel(buf, idx, 0.045, 0.030, 0.020, -0.35, 0.60, 0.92);
        continue;
      }
      const p = Math.floor(y / plankH);
      const grain = grid.hash(Math.floor(x / 4), y, 67 + p);
      const pIdx = Math.min(2, Math.floor(clamp01(grid.hash(p, 2, 63) * 0.6 + grain * 0.4) * 2.99));
      const [r, g, b] = woodPal[pIdx]!;
      setPixel(buf, idx, r, g, b, 0.06, 0.96, 0.86);
    }
  }

  return finalizePair(buf, 0.9);
}

/** Lintel / crawl timber beam: crisp warm voxel pine boards. */
export function buildLintelTexturePair(size = 64): SurfaceTexturePair {
  return buildVoxelWood(
    'voxel-lintel-v2',
    size,
    [
      [0.205, 0.135, 0.078],
      [0.245, 0.168, 0.098],
      [0.285, 0.198, 0.118],
    ],
    [0.075, 0.048, 0.026],
    6,
    0.85,
    false,
    true,
  );
}

/** Climb crate fallback texture: sage-painted slatted voxel wood. */
export function buildClimbTexturePair(size = 64): SurfaceTexturePair {
  return buildVoxelWood(
    'voxel-climb-v2',
    size,
    [
      [0.115, 0.178, 0.145],
      [0.145, 0.218, 0.178],
      [0.175, 0.255, 0.208],
    ],
    [0.052, 0.078, 0.065],
    6,
    0.84,
    false,
    false,
  );
}

/** Window pane: frosted pixel moonlight blue-grey checkerboard glass. */
export function buildWindowTexturePair(size = 64): SurfaceTexturePair {
  const buf = createBuffer(size);
  const grid = new VoxelGrid('voxel-window-v2');

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const cell = grid.blockNoise(x, y, 16, 16, 4, 101);
      const pixel = grid.hash(x, y, 107);
      const frost = clamp01(cell * 0.6 + pixel * 0.4);
      const tier = Math.floor(frost * 3.99) / 3;
      const r = 0.16 + tier * 0.10;
      const g = 0.24 + tier * 0.14;
      const b = 0.34 + tier * 0.18;
      setPixel(buf, idx, r, g, b, (tier - 0.5) * 0.08, 0.94, 0.34 + tier * 0.24, 0.45 + tier * 0.35);
    }
  }

  return finalizePair(buf, 0.5);
}
