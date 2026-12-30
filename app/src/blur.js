import { transfer, clamp, rad, rgb, lum } from "./core.js";
import { mix } from "./tone.js";
import { sampler, mixSampler } from "./spatial.js";
// Three sliding boxes in each axis. Retain premultiplied precision between passes.
export function gaussian(d, w, h, rx, ry = rx) {
  if (!rx && !ry) return d;
  let a = new Float32Array(d),
    b = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4)
    for (let k = 0; k < 3; k++) a[i + k] *= a[i + 3] / 255;
  // Carry one sum per column/channel down the image in row-major order.
  // Float64 preserves the scalar running sum before each Float32 write.
  const sums = new Float64Array(ry ? 4 * w : 4);
  for (let pass = 0; pass < 3; pass++) {
    for (let vertical of [false, true]) {
      const r = vertical ? ry : rx,
        n = Math.floor(r),
        f = r - n;
      if (!r) continue;
      const count = vertical ? 1 : h,
        len = vertical ? h : w,
        stride = vertical ? w * 4 : 4;
      for (let line = 0; line < count; line++) {
        const start = line * len * stride;
        sums.fill(0, 0, stride);
        for (let j = -n; j <= n; j++) {
          const row = start + clamp(j, len - 1) * stride;
          for (let k = 0; k < stride; k++) sums[k] += a[row + k];
        }
        for (let j = 0, i = start; j < len; j++, i += stride) {
          const end = start + clamp(j + n + 1, len - 1) * stride,
            head = start + clamp(j - n, len - 1) * stride,
            outside = start + clamp(j - n - 1, len - 1) * stride;
          for (let k = 0; k < stride; k++) {
            const tail = a[end + k];
            b[i + k] = (sums[k] + f * (tail + a[outside + k])) / (2 * r + 1);
            sums[k] += tail - a[head + k];
          }
        }
      }
      [a, b] = [b, a];
    }
  }
  let o = d.slice();
  for (let i = 0; i < d.length; i += 4) {
    o[i + 3] = a[i + 3];
    for (let k = 0; k < 3; k++)
      o[i + k] = o[i + 3] ? (a[i + k] * 255) / a[i + 3] : 0;
  }
  return o;
}
import { gradient } from "./tone.js";
// Stratified samples in a polygonal pupil. The focus mask remains independent.
function aperture(d, w, h, p, debug) {
  const out = d.slice(),
    N = p.Blades,
    arc = (2 * Math.PI) / N,
    r = Math.max(0.5, p.Strength),
    taps = [];
  const extent = (a) =>
    mix(
      Math.cos(arc / 2) /
        Math.cos(
          ((a - p.BladeRotation * rad + Math.PI * 4 + arc / 2) % arc) - arc / 2,
        ),
      1,
      p.Roundness,
    );
  if (debug) {
    for (let i = 0; i < d.length; i += 4) {
      const x = (((i / 4) % w) - w / 2) / p.Anamorphic,
        y = ((i / 4 / w) | 0) - h / 2,
        q =
          Math.hypot(x, y) / (0.43 * Math.min(w, h) * extent(Math.atan2(y, x)));
      out.fill(q >= p.Catadioptric && q <= 1 ? 255 : 0, i, i + 3);
      out[i + 3] = 255;
    }
    return out;
  }
  if (!p.Strength) return out;
  return samplePupil(d, w, h, out, pupil(p));
}
export function pupil(p) {
  const r = Math.max(0.5, p.Strength),
    taps = [],
    arc = (2 * Math.PI) / p.Blades;
  const extent = (a) =>
    mix(
      Math.cos(arc / 2) /
        Math.cos(
          ((a - p.BladeRotation * rad + Math.PI * 4 + arc / 2) % arc) - arc / 2,
        ),
      1,
      p.Roundness,
    );
  const span = Math.min(10, Math.ceil(r));
  if (p.Catadioptric >= 0.7) {
    // Angular strata cannot miss an annulus narrower than one Cartesian sample.
    const count = span * 8;
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * (i + 0.5)) / count,
        e = extent(a);
      for (let j = 0; j < 2; j++) {
        const q = Math.sqrt(mix(p.Catadioptric ** 2, 1, (j + 0.5) / 2)),
          v = e * q * r;
        taps.push([
          Math.round(v * Math.cos(a) * p.Anamorphic),
          Math.round(v * Math.sin(a)),
          e * e * clamp((1 - q) / Math.max(0.001, p.ApertureFeather) + 0.05),
        ]);
      }
    }
  } else
    for (let u = -span; u <= span; u++)
      for (let v = -span; v <= span; v++) {
        const q = Math.hypot(u, v) / span / extent(Math.atan2(v, u));
        if (q > 1 || q < p.Catadioptric) continue;
        taps.push([
          Math.round((u * r * p.Anamorphic) / span),
          Math.round((v * r) / span),
          clamp((1 - q) / Math.max(0.001, p.ApertureFeather) + 0.05),
        ]);
      }
  return taps;
}
function samplePupil(d, w, h, out, taps) {
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let R = 0,
        G = 0,
        B = 0,
        A = 0;
      for (let n = 0; n < taps.length; n++) {
        const [u, v, f] = taps[n],
          j = (clamp(y + v, h - 1) * w + clamp(x + u, w - 1)) * 4,
          a = d[j + 3] * f;
        A += a;
        R += d[j] * a;
        G += d[j + 1] * a;
        B += d[j + 2] * a;
      }
      if (A) {
        out[i] = R / A;
        out[i + 1] = G / A;
        out[i + 2] = B / A;
      }
    }
  return out;
}
// Roll off only *added* light. Above the knee the existing background
// is the floor, leaving 255 - background for the glow. Unit slope at
// the knee, identity at zero gain from the glow, including Lighten.
function softGlow(background, composite) {
  const knee = Math.max(192, background);
  if (knee >= 255) return 255;
  if (composite <= knee) return composite;
  const room = 255 - knee;
  return knee - room * Math.expm1((knee - composite) / room);
}
// ID 72 v2 only. Pixel sigma and reciprocal aspect from the two line profiles.
// A smooth finite tail approximates their rolloff. This is not a native formula.
export function gaussianWeights(sigma) {
  if (!sigma) return Float64Array.of(1);
  const k = new Float64Array(Math.ceil(2.75 * sigma));
  let sum = 0;
  for (let i = 0; i < k.length; ++i) {
    const t = i / sigma,
      u = Math.min(1, 2.75 - t);
    k[i] = Math.exp(-0.5 * t * t) * u * u * (3 - 2 * u);
    sum += (i === 0 ? 1 : 2) * k[i];
  }
  for (let i = 0; i < k.length; ++i) k[i] /= sum;
  return k;
}

function sigmaBlur(d, w, h, p, blend, progress) {
  if (!p.BlurOpacity) return d;
  const axis = Math.exp(p.Aspect),
    out = d.slice(),
    tmp = new Float32Array(3 * w * h);
  // Pad once per line. Transpose on write so both passes read contiguous taps.
  // Input RGB is already cleared at zero alpha by render(). Convolve straight
  // color and leave coverage unchanged, including at semi-transparent edges.
  for (const vertical of [false, true]) {
    const src = vertical ? tmp : d,
      channels = vertical ? 3 : 4,
      len = vertical ? h : w,
      count = vertical ? w : h,
      weights = gaussianWeights(vertical ? p.Radius / axis : p.Radius * axis),
      n = weights.length - 1,
      row = new Float32Array(3 * (len + 2 * n));
    for (let y = 0; y < count; y++) {
      if (!(y % 32)) progress?.((vertical ? h : 0) + y, h + w, 72);
      for (let x = -n, i = 0; x < len + n; x++, i += 3) {
        const j = (y * len + clamp(x, len - 1)) * channels;
        row[i] = src[j];
        row[i + 1] = src[j + 1];
        row[i + 2] = src[j + 2];
      }
      for (let x = 0, i = n * 3; x < len; x++, i += 3) {
        let r = row[i] * weights[0],
          g = row[i + 1] * weights[0],
          b = row[i + 2] * weights[0];
        for (let j = 1, a = i - 3, z = i + 3; j <= n; j++, a -= 3, z += 3) {
          const f = weights[j];
          r += (row[a] + row[z]) * f;
          g += (row[a + 1] + row[z + 1]) * f;
          b += (row[a + 2] + row[z + 2]) * f;
        }
        const pos = x * count + y;
        if (!vertical) {
          const k = 3 * pos;
          tmp[k] = r;
          tmp[k + 1] = g;
          tmp[k + 2] = b;
        } else {
          const k = 4 * pos;
          if (!d[k + 3]) continue;
          if (p.InternalBlend === "Normal" && p.BlurOpacity === 1) {
            out[k] = r;
            out[k + 1] = g;
            out[k + 2] = b;
          } else
            for (let c = 0; c < 3; c++) {
              const v = c === 0 ? r : c === 1 ? g : b;
              out[k + c] = mix(
                d[k + c],
                blend(d[k + c], v, p.InternalBlend),
                p.BlurOpacity,
              );
            }
        }
      }
    }
  }
  return out;
}

// Map filtering precedes displacement or aperture sampling. Layer Mix
// has its own Tile contract and does not request the mip pyramid.
export function scanMap(w, h, p, assets) {
  const scan = assets?.[p.Scan];
  if (!scan) throw Error("Relink scan");
  const sample = mixSampler(scan, w, h, {
    ...p,
    mipUnorm: true,
    filterTiles: true,
  });
  const curve = Uint8ClampedArray.from(transfer(p.MapCurve, "Natural"));
  const field = new Uint8ClampedArray(w * h);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const t = sample(x + 0.5, y + 0.5);
      const neutral = p.discScan ? 0 : 127.5;
      if (!t || !t[3]) {
        field[i] = neutral;
        continue;
      }
      const l = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2];
      field[i] = mix(
        neutral,
        curve[Math.min(255, Math.floor((l * 256) / 255))],
        t[3] / 255,
      );
    }
  if (!p.mapBlur) return field;
  const kernel = gaussianWeights(p.mapBlur * (p.proxyRatio ?? 1));
  const tmp = new Float32Array(field.length);
  for (const vertical of [false, true]) {
    const src = vertical ? tmp : field,
      dst = vertical ? field : tmp;
    const len = vertical ? h : w,
      count = vertical ? w : h;
    for (let y = 0; y < count; y++)
      for (let x = 0; x < len; x++) {
        const i = y * len + x;
        let z = src[i] * kernel[0];
        for (let r = 1; r < kernel.length; r++)
          z +=
            kernel[r] *
            (src[i - Math.min(r, x)] + src[i + Math.min(r, len - 1 - x)]);
        dst[x * count + y] = z;
      }
  }
  return field;
}

// A deterministic disk integration, independent of the JPEG/PNG decoder.
// Filter encoded samples before converting to linear light. Small radii
// need fewer quadrature points. Use the same rule for preview and export.
const discs = new Map();
function disk(n) {
  if (!discs.has(n)) {
    const taps = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * (3 - Math.sqrt(5)),
        r = Math.sqrt((i + 0.5) / n);
      taps[2 * i] = r * Math.cos(a);
      taps[2 * i + 1] = r * Math.sin(a);
    }
    discs.set(n, taps);
  }
  return discs.get(n);
}
// v6. The isolated wide impulse resolves 300 distinct peaks. Their angle
// advances by the golden angle. The reciprocal radial step also predicts
// the two different boosted shoulders at small radii (CAP173).
let spiral;
function spiralDisc() {
  if (spiral) return spiral;
  const t = new Float64Array(600);
  let z = 1;
  for (let i = 0; i < 300; i++) {
    z += 1 / z;
    const a = i * Math.PI * (3 - Math.sqrt(5));
    // Normalize against the existing height basis of 100 px / 720 rows.
    const radius = (z - 1) * 0.006 * 7.2;
    t[2 * i] = radius * Math.cos(a);
    t[2 * i + 1] = radius * Math.sin(a);
  }
  return (spiral = t);
}
const light = Float32Array.from({ length: 4081 }, (_, i) =>
  i / 4080 <= 0.04045 ? i / 4080 / 12.92 : ((i / 4080 + 0.055) / 1.055) ** 2.4,
);
const encoded = (l) =>
  255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);
export function discSettings(w,h,p) {
  const taps=p.spiralDisc?spiralDisc():[...disk(48),...disk(96),...disk(256)];
  const basis=p.heightTravel?h*100/720:Math.hypot(w,h)*.1;
  const strength=30*p.HighlightBoost;
  const gain=p.channelHighlights&&strength>0?Float64Array.from(light,x=>{
    const x2=x*x,x4=x2*x2;
    return 1+strength*x4*x4*x;
  }):[];
  return new Float64Array([w,h,(p.Radius||basis)*p.Strength,p.textureInfluence,p.HighlightBoost,
    +!!gain.length,...light,...gain,...taps]);
}
function textureDisc(d, w, h, p, assets, progress) {
  const field = scanMap(w, h, p, assets);
  if (!p.Strength) return d;
  const out = d.slice(),
    rgb = new Float64Array(3),
    fixed = p.spiralDisc ? spiralDisc() : null,
    taps = fixed ? null : [disk(48), disk(96), disk(256)];
  // Radius 0 selects normalized travel. A positive explicit radius
  // remains an image-space length in pixels.
  // Weight bright components independently. A shared luma weight lifts
  // unrelated channels at saturated edges. Keep the old sum for v2 projects.
  const channel = p.channelHighlights && p.HighlightBoost > 0;
  const strength = 30 * p.HighlightBoost;
  const gain = channel
    ? Float64Array.from(light, (x) => {
        const x2 = x * x,
          x4 = x2 * x2;
        return 1 + strength * x4 * x4 * x;
      })
    : null;
  // Equal-strength line probes at 320 and 640 rows scale with height.
  // 100 px at 720 rows is the calibrated full-strength travel, not a tap count.
  const basis = p.heightTravel ? (h * 100) / 720 : Math.hypot(w, h) * 0.1;
  const cap = (p.Radius || basis) * p.Strength;
  for (let y = 0, i = 0; y < h; y++) {
    if (!(y % 16)) progress?.(y, h, 65);
    for (let x = 0; x < w; x++, i += 4) {
      const v = field[i >> 2];
      const r = cap * mix(1, v / 255, p.textureInfluence);
      if (!r || !d[i + 3]) continue;
      const t = fixed ?? taps[r < 1.5 ? 0 : r < 5 ? 1 : 2];
      rgb.fill(0);
      let norm = 0,
        normG = 0,
        normB = 0;
      for (let j = 0; j < t.length; j += 2) {
        const u = clamp(x + t[j] * r, w - 1),
          v = clamp(y + t[j + 1] * r, h - 1),
          a = u | 0,
          b = v | 0,
          ix = (b * w + a) * 4,
          dx = a + 1 < w ? 4 : 0,
          dy = b + 1 < h ? 4 * w : 0,
          fx = u - a,
          fy = v - b,
          wa = (1 - fx) * (1 - fy) * d[ix + 3],
          wb = fx * (1 - fy) * d[ix + dx + 3],
          wc = (1 - fx) * fy * d[ix + dy + 3],
          wd = fx * fy * d[ix + dx + dy + 3],
          alpha = wa + wb + wc + wd;
        if (!alpha) continue;
        const k = 16 / alpha;
        const redIndex = Math.round(
            (wa * d[ix] +
              wb * d[ix + dx] +
              wc * d[ix + dy] +
              wd * d[ix + dx + dy]) *
              k,
          ),
          red = light[redIndex],
          greenIndex = Math.round(
            (wa * d[ix + 1] +
              wb * d[ix + dx + 1] +
              wc * d[ix + dy + 1] +
              wd * d[ix + dx + dy + 1]) *
              k,
          ),
          green = light[greenIndex],
          blueIndex = Math.round(
            (wa * d[ix + 2] +
              wb * d[ix + dx + 2] +
              wc * d[ix + dy + 2] +
              wd * d[ix + dx + dy + 2]) *
              k,
          ),
          blue = light[blueIndex];
        if (channel) {
          const a = alpha * gain[redIndex],
            b = alpha * gain[greenIndex],
            c = alpha * gain[blueIndex];
          norm += a;
          normG += b;
          normB += c;
          rgb[0] += red * a;
          rgb[1] += green * b;
          rgb[2] += blue * c;
          continue;
        }
        const weight =
          alpha *
          (1 + p.HighlightBoost * (0.299 * red + 0.587 * green + 0.114 * blue));
        rgb[0] += weight * red;
        rgb[1] += weight * green;
        rgb[2] += weight * blue;
        norm += weight;
      }
      if (norm)
        for (let k = 0; k < 3; k++)
          out[i + k] = encoded(
            rgb[k] / (!channel || k === 0 ? norm : k === 1 ? normG : normB),
          );
    }
  }
  return out;
}

// CAP132. An independent, six-scale approximation calibrated with the
// linear-light ramp and the red step / one-pixel green line. Each level
// samples the original highlight field directly. Cascading the reductions
// erases narrow lines and changes the relative strength of the wider glow.
function bloomLevel(src, w, h, kernel) {
  const radius = kernel.length - 1;
  for (let axis = 0; axis < 2; axis++) {
    const dst = new Float32Array(src.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = axis ? y : x,
          stride = axis ? w * 3 : 3,
          b = (y * w + x) * 3;
        let r = 0,
          g = 0,
          blue = 0;
        const end = Math.min(radius, (axis ? h : w) - 1 - u);
        for (let m = Math.max(-u, -radius); m <= end; m++) {
          const a = kernel[Math.abs(m)],
            j = b + m * stride;
          r += src[j] * a;
          g += src[j + 1] * a;
          blue += src[j + 2] * a;
        }
        dst[b] = r;
        dst[b + 1] = g;
        dst[b + 2] = blue;
      }
    src = dst;
  }
  return src;
}
function resampleLight(src, W, H, w, h, dst, weight) {
  const cols = new Int32Array(w),
    frac = new Float64Array(w);
  for (let x = 0; x < w; x++) {
    const u = clamp(((x + 0.5) * W) / w - 0.5, W - 1);
    cols[x] = Math.floor(u) * 3;
    frac[x] = u - Math.floor(u);
  }
  for (let y = 0, j = 0; y < h; y++) {
    const v = clamp(((y + 0.5) * H) / h - 0.5, H - 1),
      a = Math.floor(v) * W * 3,
      b = Math.min(a + W * 3, (H - 1) * W * 3),
      fy = v - Math.floor(v);
    for (let x = 0; x < w; x++) {
      const l = cols[x],
        r = Math.min(l + 3, W * 3 - 3),
        fx = frac[x];
      for (let k = 0; k < 3; k++, j++)
        dst[j] +=
          weight *
          mix(
            mix(src[a + l + k], src[a + r + k], fx),
            mix(src[b + l + k], src[b + r + k], fx),
            fy,
          );
    }
  }
}
function bloomField(d, w, h, p, progress) {
  const levels = 6,
    n = w * h;
  if ((!p.Intensity || !p.Boost) && p.BackgroundGain === 1) return d;
  const field = new Float32Array(n * 3);
  const t = p.Threshold / 255,
    kg = p.Knee;
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
    const r = light[16 * d[i]],
      g = light[16 * d[i + 1]],
      b = light[16 * d[i + 2]],
      l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const gate = kg ? clamp((l - t + kg) / (4 * kg)) : +(l > t);
    const f = (gate * p.Intensity * d[i + 3]) / 255;
    field[j] = clamp(f * r);
    field[j + 1] = clamp(f * g);
    field[j + 2] = clamp(f * b);
  }
  // Radius and Spread are additional Raster controls. At Radius 12 the
  // response has one narrow lobe and five increasingly broad ones.
  const kernel = gaussianWeights((2.05 * p.Radius) / 12);
  const maps = [];
  for (let l = 1; l <= levels; l++) {
    const x = Math.max(1, Math.floor(w / 2 ** l)),
      y = Math.max(1, Math.floor(h / 2 ** l));
    const z = new Float32Array(x * y * 3);
    resampleLight(field, w, h, x, y, z, 1);
    maps.push([l === 1 || !p.Radius ? z : bloomLevel(z, x, y, kernel), x, y]);
    progress?.(l, levels * 2, 24);
  }
  field.fill(0);
  for (const [i, [map, x, y]] of maps.entries()) {
    resampleLight(map, x, y, w, h, field, 1 / levels);
    progress?.(levels + i + 1, levels * 2, 24);
  }
  const out = d.slice();
  const rgb = p.compressBloom ? new Float64Array(3) : null;
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
    for (let k = 0; k < 3; k++) {
      const a = light[d[i + k] * 16] * p.BackgroundGain;
      const level = field[j + k];
      const b = level * p.Boost * (1 + p.Spread * (1 - level));
      const value = a + b * (p.Composite === "Add" ? 1 : Math.max(0, 1 - a));
      if (rgb) rgb[k] = value;
      else out[i + k] = encoded(value);
    }
    if (rgb) {
      // CAP133 tone 7. Empirical shoulder from the paired ramp and RGB/CMY
      // patches. Scale linear RGB together, retaining over-white headroom.
      const y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
      const gain = 1 / (1 + 0.6 * y + 0.3 * Math.sqrt(y));
      for (let k = 0; k < 3; k++) out[i + k] = encoded(rgb[k] * gain);
    }
  }
  return out;
}

// Negative Blur/Sharp at full threshold. The stock footprint measured on
// both axes is [1,2,1]/4. Accumulate premultiplied color without rounding
// between axes, preserving the original alpha as in the signed operator.
function soften(d, w, h, p) {
  if (!p.Radius) return d;
  // Radius is a Raster extension. Fade to identity below the stock radius.
  const amount = -p.Strength * Math.min(1, p.Radius / 2);
  const out = d.slice(),
    stride = w * 4;
  const rows = Array.from({ length: 3 }, () => new Uint32Array(stride));
  function horizontal(y) {
    const row = rows[y % 3];
    for (let x = 0, j = 0; x < w; x++, j += 4) {
      const i = y * stride + j;
      const left = x ? i - 4 : i,
        right = x + 1 < w ? i + 4 : i;
      const a = d[left + 3],
        b = 2 * d[i + 3],
        c = d[right + 3];
      row[j + 3] = a + b + c;
      for (let k = 0; k < 3; k++)
        row[j + k] = a * d[left + k] + b * d[i + k] + c * d[right + k];
    }
  }
  horizontal(0);
  for (let y = 0; y < h; y++) {
    if (y + 1 < h) horizontal(y + 1);
    const mid = rows[y % 3],
      top = y ? rows[(y - 1) % 3] : mid;
    const bot = y + 1 < h ? rows[(y + 1) % 3] : mid;
    for (let j = 0; j < stride; j += 4) {
      const i = y * stride + j;
      if (!d[i + 3]) continue;
      const alpha = top[j + 3] + 2 * mid[j + 3] + bot[j + 3];
      for (let t = j; t < j + 3; t++) {
        const v = (top[t] + 2 * mid[t] + bot[t]) / alpha;
        out[i + t - j] = mix(d[i + t - j], v, amount);
      }
    }
  }
  return out;
}

// The focal mask sets the travel of the samples, not the opacity of a
// pre-blurred frame. Keep the image-space Y convention at this boundary.
function pupilGeometry(h,p) {
  const side=h, size=side*p.Radius;
  const c=Math.cos(rad*p.Rotation), s=Math.sin(rad*p.Rotation), scale=Math.sqrt(1+p.Aspect);
  const arc=2*Math.PI/p.Blades, rot=rad*p.BladeRotation, stretch=p.Anamorphic;
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const boundary=angle=>{
    const local=(angle+arc*12.5)%arc-arc/2;
    return mix(Math.cos(arc/2)/Math.cos(local),1,p.Roundness);
  };
  // Inside the annular pupil the last 0.05 of normalized travel fades in.
  // At 10 samples, r=sqrt(.45) remains partly visible at a .70 cutoff.
  const transmission=r=>ease((r-p.Catadioptric+.05)/.05)*
    (p.ApertureFeather?ease((1-r)/p.ApertureFeather):1);
  const taps=[];
  for(let j=0;j<p.Samples;j++){
    const angle=j*Math.PI*(3-Math.sqrt(5)), rho=Math.sqrt((j+.5)/p.Samples);
    const radius=rho*boundary(angle+rot)*side*p.Strength;
    const weight=transmission(rho);
    if(weight)taps.push(Math.cos(angle-rot)*radius*stretch,Math.sin(angle-rot)*radius/stretch,weight);
  }
  return {side,size,c,s,scale,rot,stretch,ease,boundary,taps};
}
export function lensSettings(w,h,p) {
  const {size,c,s,scale,taps}=pupilGeometry(h,p);
  return Float64Array.of(w,h,size,c,s,scale,w*p.CenterX,h*p.CenterY,p.Feather,+p.InvertMask,
    p.Focus==="Band"?1:p.Focus==="Rectangle"?2:0,...light,...taps);
}
function lensDisc(d,w,h,p,progress) {
  if (!p.Strength && !p.PreviewFocus && !p.PreviewAperture) return d;
  const {side,size,c,s,scale,rot,stretch,ease,boundary,taps}=pupilGeometry(h,p);
  const out=d.slice();
  const sum=new Float64Array(3), norm=new Float64Array(3);
  for(let y=0,i=0;y<h;y++){
    if(!(y%4))progress?.(y,h,66);
    for(let x=0;x<w;x++,i+=4){
      const dx=x+.5-w*p.CenterX,dy=y+.5-h*p.CenterY,
        u=(dx*c-dy*s)*scale,v=(dx*s+dy*c)/scale;
      const distance=p.Focus==="Band"?Math.abs(v):p.Focus==="Rectangle"?Math.max(Math.abs(u),Math.abs(v)):Math.sqrt(u*u+v*v);
      const m=ease(distance/size), f=(p.InvertMask?1-m:m)**p.Feather;
      if(p.PreviewFocus||p.PreviewAperture){
        const a=(x+.5-w/2)/stretch,b=(y+.5-h/2)*stretch;
        const r=4*Math.hypot(a,b)/side;
        const edge=boundary(Math.atan2(b,a)+rot);
        const level=p.PreviewFocus?f:clamp(.5+(edge-r)*side/4)*
          (p.Catadioptric?clamp(.5+(r-p.Catadioptric)*side/4):1);
        out[i]=out[i+1]=out[i+2]=255*level;
        continue;
      }
      if(!f||!d[i+3])continue;
      sum.fill(0);norm.fill(0);
      for(let j=0;j<taps.length;j+=3){
        const tx=clamp(x+f*taps[j],w-1),ty=clamp(y+f*taps[j+1],h-1);
        const ix=tx|0,iy=ty|0,fx=tx-ix,fy=ty-iy;
        const a=(iy*w+ix)*4,b=a+(ix+1<w?4:0),row=iy+1<h?w*4:0;
        const wa=(1-fx)*(1-fy)*d[a+3],wb=fx*(1-fy)*d[b+3],
          wc=(1-fx)*fy*d[a+row+3],wd=fx*fy*d[b+row+3], alpha=wa+wb+wc+wd;
        if(!alpha)continue;
        for(let k=0;k<3;k++){
          const index=Math.round((wa*d[a+k]+wb*d[b+k]+wc*d[a+row+k]+wd*d[b+row+k])*(16/alpha));
          const l=light[index], l3=l*l*l, weight=taps[j+2]*alpha*(1+30*l3*l3*l3);
          sum[k]+=weight*l; norm[k]+=weight;
        }
      }
      if(norm[0])for(let k=0;k<3;k++)out[i+k]=encoded(sum[k]/norm[k]);
    }
  }
  return out;
}

function sweepOffsets(id,p,a) {
  const steps =
    id === 23
      ? p.Rays * p.SampleDensity
      : id === 64
        ? p.Copies
        : id === 67
          ? p.Repetitions
          : id === 69 || id === 70
            ? p.Samples
            : 17;
  return Array.from({ length: steps }, (_, j) => {
    let phi =
      id === 23
        ? a + (Math.floor(j / p.SampleDensity) * Math.PI * 2) / p.Rays
        : id === 67
          ? (j * 6.283) / steps
          : a;
    let n =
      id === 23
        ? (((j % p.SampleDensity) + 1) / p.SampleDensity) *
          (Math.floor(j / p.SampleDensity) % 2 ? p.AlternateLength : 1)
        : id === 64
          ? j + 1
          : id === 67
            ? 1
            : j / Math.max(1, steps - 1) -
              (id === 68 && !p.BothDirections ? 0 : 0.5);
    return [
      Math.cos(phi) * n * (p.Length ?? 1),
      Math.sin(phi) * n * (p.Length ?? 1),
      Math.cos(n * a),
      Math.sin(n * a),
    ];
  });
}

export function starTaps(p, offsets = sweepOffsets(23,p,p.Angle*rad)) {
    const tint=rgb(p.Color || p.Tint || "#ffffff");
    const end=p.EndTint && rgb(p.EndTint);
    const colorRamp=p.Stops?.length ? gradient(p.Stops) : null;
    return offsets.map(([dx, dy], j) => {
      const t = (j % p.SampleDensity) / p.SampleDensity,
        phase = clamp(t + p.GradientShift);
      const color = [0, 1, 2].map((k) =>
        !p.Colorize
          ? 255
          : colorRamp
            ? colorRamp(phase, k)
            : end
              ? mix(tint[k], end[k], phase)
              : tint[k],
      );
      return {
        dx,
        dy,
        color:
          p.ColorAmount === 1 || p.ColorAmount == null
            ? color
            : color.map((v) => mix(255, v, p.ColorAmount)),
        weight: (p.Intensity * (1 - t) ** p.Falloff) / p.SampleDensity,
      };
    });
}

export function blur(id, d, w, h, p, base, assets, blend, progress) {
  if (id === 66 && p.irisBlur) return lensDisc(d,w,h,p,progress);
  if (id === 71 && p.signedSoften) {
    if (p.Radius <= 2) return soften(d, w, h, p);
    // Keep the wider Raster-only Gaussian control, without the sharpen term.
    p = { ...p, Ringing: 0 };
  }
  if (id === 24 && p.linearBloom) return bloomField(d, w, h, p, progress);
  if (id === 65 && p.discScan) return textureDisc(d, w, h, p, assets, progress);
  if (id === 72 && p.gaussianSigma)
    return sigmaBlur(d, w, h, p, blend, progress);
  if (id === 70 && p.centeredZoom && p.Samples === 3 && !p.Box)
    return zoomTriplet(d, w, h, p);
  if (id === 24 && !p.legacy10 && p.Intensity === 0 && p.BackgroundGain === 1)
    return d;
  if (id === 67 && p.Passes > 1) {
    for (let i = 0; i < p.Passes; i++)
      d = blur(
        id,
        d,
        w,
        h,
        { ...p, Passes: 1, Strength: p.Strength * p.Decay ** i },
        base,
        assets,
        blend,
      );
    return d;
  }
  const map = id === 65 ? sampler(w, h, p, assets) : null;
  let o = d.slice(),
    cx = w * (p.CenterX ?? 0.5),
    cy = h * (p.CenterY ?? 0.5),
    tint = rgb(p.Color || p.Tint || "#ffffff");
  const bright = (y) =>
    clamp(
      (y - p.Threshold + p.Knee * 100) /
        Math.max(1, 255 - p.Threshold + p.Knee * 100),
    );
  if ([19, 24, 65, 66, 71, 72].includes(id)) {
    let src = d;
    if (id === 19 || id === 24) {
      src = d.slice();
      for (let i = 0; i < d.length; i += 4) {
        let t = (bright(lum(d, i)) * p.Boost * d[i + 3]) / 255;
        for (let k = 0; k < 3; k++)
          src[i + k] = (id === 19 ? 255 : d[i + k]) * t;
        src[i + 3] = 255;
      }
    }
    const rx = id === 66 ? p.Strength : p.Radius,
      axis = id === 72 ? 2 ** (p.Aspect / 2) : 1;
    let b =
      id === 66
        ? aperture(d, w, h, p, p.PreviewAperture)
        : gaussian(src, w, h, rx * axis, rx / axis);
    if (p.PreviewAperture) return b;
    if (id === 71) {
      const broad = p.Ringing ? gaussian(src, w, h, rx * 2) : b;
      for (let i = 0; i < d.length; i += 4) {
        const detail = Math.abs(lum(d, i) - lum(b, i)) / 255;
        const gain =
          clamp(1 - (1 - p.Threshold) / (detail + 0.00001)) * p.Strength;
        for (let k = i; k < i + 3; k++)
          o[k] = d[k] + gain * (d[k] - b[k] + p.Ringing * (b[k] - broad[k]));
      }
      return o;
    }
    if (p.GlobalDiffusion) {
      let glow = gaussian(src, w, h, p.GlobalDiffusion);
      for (let i = 0; i < b.length; i++) b[i] = mix(b[i], glow[i], 0.5);
    }
    if (id === 72) {
      if (!p.BlurOpacity) return d;
      if (p.BlurOpacity === 1 && p.InternalBlend === "Normal") return b;
      if (b === d) b = d.slice();
      for (let i = 0; i < b.length; i += 4) {
        const f = p.BlurOpacity,
          alpha = mix(d[i + 3], b[i + 3], f);
        for (let k = 0; k < 3; k++)
          b[i + k] = alpha
            ? mix(
                d[i + k] * d[i + 3],
                mix(
                  b[i + k],
                  blend(d[i + k], b[i + k], p.InternalBlend),
                  d[i + 3] / 255,
                ) * b[i + 3],
                f,
              ) / alpha
            : 0;
        b[i + 3] = alpha;
      }
      return b;
    }
    for (let i = 0; i < d.length; i += 4) {
      let x = (i / 4) % w,
        y = (i / 4 / w) | 0,
        u =
          ((x - cx) * Math.cos(p.Rotation * rad) +
            (y - cy) * Math.sin(p.Rotation * rad)) /
          p.Aspect,
        v =
          (y - cy) * Math.cos(p.Rotation * rad) -
          (x - cx) * Math.sin(p.Rotation * rad),
        f =
          id === 65
            ? map(x, y, lum(d, i) / 255) * p.Strength
            : id === 66
              ? clamp(
                  ((p.Focus === "Band"
                    ? Math.abs(v)
                    : p.Focus === "Rectangle"
                      ? Math.max(Math.abs(u), Math.abs(v))
                      : Math.hypot(u, v)) /
                    Math.min(w, h) -
                    p.Radius) /
                    Math.max(0.001, p.Feather),
                )
              : -p.Strength;
      if (p.PreviewFocus || p.PreviewTexture) {
        o.fill(
          255 * (p.PreviewFocus ? 1 - f : map(x, y, lum(d, i) / 255)),
          i,
          i + 3,
        );
        o[i + 3] = 255;
        continue;
      }
      for (let k = 0; k < 3; k++) {
        let q = i + k;
        if (id === 19 || id === 24) {
          let a = d[q] * p.BackgroundGain,
            glow =
              ((b[q] * p.Intensity * tint[k]) / 255) *
              (1 + p.Spread * (1 - b[q] / 255)) *
              (1 - ((p.Compensation || 0) * d[q]) / 255);
          const composite =
            p.Composite === "Add"
              ? a + glow
              : p.Composite === "Lighten"
                ? Math.max(a, glow)
                : // Above white, Screen has no remaining headroom. A negative
                  // coefficient inverted the light in previously saved graphs.
                  p.nonnegativeScreen && a >= 255
                  ? 255
                  : a + (1 - a / 255) * glow;
          o[q] =
            p.Tonemapper === "Soft shoulder" && composite > 192
              ? p.legacy11
                ? 255 - 63 * Math.exp((192 - composite) / 63)
                : softGlow(a, composite)
              : composite;
        } else
          o[q] = mix(
            d[q],
            b[q] * (1 + (p.HighlightBoost || 0) * (b[q] / 255) ** 2),
            f,
          );
      }
    }
    return o;
  }
  const a = p.Angle * rad,
    at = (x, y) =>
      4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  const end = p.EndTint && rgb(p.EndTint);
  const offsets = sweepOffsets(id,p,a);
  const steps = offsets.length;
  if (id === 23) {
    if (!p.Intensity) return o;
    // Precompute without rounding fractional offsets before subtracting
    // from pixel coordinates (ties at k + 0.5 depend on FP precision).
    const gate = new Float64Array(w * h);
    let any = false;
    for (let i = 0; i < gate.length; i++) {
      const f = bright(lum(d, 4 * i)) * (d[4 * i + 3] / 255);
      gate[i] = p.HighlightBoost ? f * (1 + p.HighlightBoost * f) : f;
      if (f) any = true;
    }
    if (!any) return o;
    const taps = starTaps(p,offsets);
    // Reuse exact rounded columns across rows, with a 16 MiB scratch cap.
    // Stay well away from half-pixel ties on purely vertical streaks.
    const vertical = taps.every((t) => Math.abs(t.dx) < 0.25);
    const columns =
      !vertical && w * steps <= 4194304 && h >= 16
        ? new Int32Array(w * steps)
        : null;
    if (columns)
      for (let x = 0; x < w; x++)
        for (let j = 0; j < steps; j++)
          columns[x * steps + j] = clamp(Math.round(x - taps[j].dx), w - 1);
    const rows = new Int32Array(steps);
    for (let y = 0, i = 0; y < h; y++) {
      if (!(y % 32)) progress?.(y, h, id);
      for (let j = 0; j < steps; j++)
        rows[j] = w * clamp(Math.round(y - taps[j].dy), h - 1);
      for (let x = 0; x < w; x++, i += 4) {
        let r = d[i],
          g = d[i + 1],
          b = d[i + 2];
        if (r === 255 && g === 255 && b === 255) continue;
        for (let j = 0; j < steps; j++) {
          const tap = taps[j],
            idx =
              rows[j] +
              (vertical
                ? x
                : columns
                  ? columns[x * steps + j]
                  : clamp(Math.round(x - tap.dx), w - 1));
          if (!gate[idx]) continue;
          const f = gate[idx] * tap.weight,
            z = idx * 4,
            c = tap.color;
          // Screen consumes a bounded per-channel light fraction. An
          // overdriven tap must not leave negative headroom for the next.
          if (f > 1 && !p.legacy11) {
            r += (1 - r / 255) * Math.min(255, ((d[z] * c[0]) / 255) * f);
            g += (1 - g / 255) * Math.min(255, ((d[z + 1] * c[1]) / 255) * f);
            b += (1 - b / 255) * Math.min(255, ((d[z + 2] * c[2]) / 255) * f);
            if (r === 255 && g === 255 && b === 255) break;
            continue;
          }
          r += (1 - r / 255) * ((d[z] * c[0]) / 255) * f;
          g += (1 - g / 255) * ((d[z + 1] * c[1]) / 255) * f;
          b += (1 - b / 255) * ((d[z + 2] * c[2]) / 255) * f;
        }
        o[i] = r;
        o[i + 1] = g;
        o[i + 2] = b;
      }
    }
    return o;
  }
  if (id === 68 && !p.legacy9)
    return motionSamples(d, o, w, h, offsets, p, blend);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      let X = x - cx,
        Y = y - cy,
        len = id === 67 ? Math.hypot(X, Y) / Math.min(w, h) : 0,
        s = id === 67 ? p.Strength * clamp((len - p.Radius) * p.Falloff) : 1;
      let rr = 0,
        gg = 0,
        bb = 0,
        aa = 0;
      for (let j = 0; j < steps; j++) {
        let [u, v, c, l] = offsets[j],
          z =
            id === 69
              ? at(cx + X * c - Y * l, cy + X * l + Y * c)
              : id === 70
                ? at(
                    x - (X * j * p.Strength) / steps,
                    y - (Y * j * p.Strength) / steps,
                  )
                : at(x - u * s, y - v * s);
        let alpha = d[z + 3] / 255;
        if (id === 64) {
          const f =
            bright(lum(d, z)) * alpha * (p.Intensity * p.Decay ** (j + 1));
          for (let k = 0; k < 3; k++) {
            const t =
                (d[z + k] *
                  (end
                    ? mix(
                        tint[k],
                        end[k],
                        clamp(
                          (j % p.SampleDensity) / p.SampleDensity +
                            p.GradientShift,
                        ),
                      )
                    : tint[k])) /
                255,
              b = o[i + k] * (!j ? p.SourceDim : 1);
            o[i + k] =
              p.Mode === "Mix"
                ? mix(b, t, f)
                : p.Mode === "Lighten"
                  ? Math.max(b, t * f)
                  : b + (1 - b / 255) * t * f;
          }
          if (id === 64) o[i + 3] = Math.max(o[i + 3], 255 * f);
        } else {
          if (id === 68 && !p.Box)
            alpha *= p.BothDirections
              ? ((9 - Math.abs(j - 8)) * 17) / 81
              : (2 * (steps - j)) / (steps + 1);
          if (id === 69 && !p.Box)
            alpha *=
              ((1 - Math.abs(j - (steps - 1) / 2) / ((steps + 1) / 2)) *
                2 *
                (steps + 1)) /
              (steps + 2 + (steps % 2) / steps);
          if (id === 70 && !p.Box) alpha *= (2 * (steps - j)) / (steps + 1);
          aa += alpha;
          rr += d[z] * alpha;
          gg += d[z + 1] * alpha;
          bb += d[z + 2] * alpha;
        }
      }
      if (id !== 64) {
        o[i] = rr / aa;
        o[i + 1] = gg / aa;
        o[i + 2] = bb / aa;
        o[i + 3] = (255 * aa) / steps;
        if (id === 68) motionComposite(d, o, i, x, y, w, h, p, blend);
      }
    }
  }
  return o;
}
function motionComposite(d, o, i, x, y, w, h, p, blend) {
  let f = p.BlurOpacity;
  if (p.EnableMask) {
    const dx = x - w * p.MaskX,
      dy = y - h * p.MaskY,
      t = p.MaskRotation * rad;
    let r =
      Math.hypot(
        (dx * Math.cos(t) + dy * Math.sin(t)) / (1 + p.MaskStretch),
        dy * Math.cos(t) - dx * Math.sin(t),
      ) /
      (Math.min(w, h) * p.MaskRadius);
    const m = clamp(1 - r) ** p.MaskFalloff,
      weight = p.InvertMask ? 1 - m : m;
    if (p.DebugMask) {
      o.fill(255 * weight, i, i + 3);
      o[i + 3] = 255;
      return;
    }
    f *= weight;
  }
  let a = d[i + 3],
    b = o[i + 3],
    alpha = mix(a, b, f);
  for (let k = 0; k < 3; k++) {
    let top = mix(
      o[i + k],
      blend(d[i + k], o[i + k], p.InternalBlend),
      a / 255,
    );
    o[i + k] = alpha ? mix(a * d[i + k], b * top, f) / alpha : 0;
  }
  o[i + 3] = alpha;
}
function motionSamples(d, o, w, h, offsets, p, blend) {
  const steps = offsets.length;
  // Motion is separable in coordinates only. Keep the original 17 taps,
  // premultiplied arithmetic, and neighbour accumulation order.

  const cols = new Int32Array(w * steps);
  const fx = new Float64Array(w * steps);
  const rows = new Int32Array(steps);
  const fy = new Float64Array(steps);
  const weights = Float64Array.from(offsets, (_, j) =>
    p.Box
      ? 1
      : p.BothDirections
        ? ((9 - Math.abs(j - 8)) * 17) / 81
        : (2 * (steps - j)) / (steps + 1),
  );
  for (let x = 0; x < w; x++)
    for (let j = 0; j < steps; j++) {
      const u = clamp(x - offsets[j][0], w - 1),
        k = x * steps + j;
      cols[k] = Math.floor(u);
      fx[k] = u - cols[k];
    }
  for (let y = 0, i = 0; y < h; y++) {
    for (let j = 0; j < steps; j++) {
      const v = clamp(y - offsets[j][1], h - 1);
      rows[j] = Math.floor(v) * w;
      fy[j] = v - Math.floor(v);
    }

    for (let x = 0; x < w; x++, i += 4) {
      let rr = 0,
        gg = 0,
        bb = 0,
        aa = 0;
      for (let j = 0; j < steps; j++) {
        const k = x * steps + j,
          u = fx[k],
          v = fy[j],
          q = 4 * (rows[j] + cols[k]),
          weight = weights[j];
        // At an integer coordinate the next column or row may be outside
        // the image. Only read neighbours with a nonzero interpolation weight.
        const a = ((1 - u) * (1 - v) * weight * d[q + 3]) / 255;
        aa += a;
        rr += a * d[q];
        gg += a * d[q + 1];
        bb += a * d[q + 2];
        if (u) {
          const b = (u * (1 - v) * weight * d[q + 7]) / 255;
          aa += b;
          rr += b * d[q + 4];
          gg += b * d[q + 5];
          bb += b * d[q + 6];
        }
        if (v) {
          const next = q + 4 * w,
            c = ((1 - u) * v * weight * d[next + 3]) / 255;
          aa += c;
          rr += c * d[next];
          gg += c * d[next + 1];
          bb += c * d[next + 2];
          if (u) {
            const e = (u * v * weight * d[next + 7]) / 255;
            aa += e;
            rr += e * d[next + 4];
            gg += e * d[next + 5];
            bb += e * d[next + 6];
          }
        }
      }
      o[i] = rr / aa;
      o[i + 1] = gg / aa;
      o[i + 2] = bb / aa;
      o[i + 3] = (255 * aa) / steps;
      motionComposite(d, o, i, x, y, w, h, p, blend);
    }
  }
  return o;
}

// Only the three-exposure, non-box kernel has isolated registration data.
// Coefficients are a local fit on the upper part of the unmasked image.
// Interpolate premultiplied RGBA in encoded space, then unpremultiply once.
function zoomTriplet(d, w, h, p) {
  if (!p.Strength) return d;
  const o = d.slice(),
    cx = w * p.CenterX - 0.5,
    cy = h * p.CenterY - 0.5,
    shifts = [Math.expm1(-p.Strength / 3), Math.expm1(p.Strength / 3)],
    weights = [0.184, 0.373],
    center = 1 - weights[0] - weights[1];
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let a = d[i + 3] * center,
        r = a * d[i],
        g = a * d[i + 1],
        b = a * d[i + 2];
      for (let j = 0; j < 2; j++) {
        const u = clamp(x + (x - cx) * shifts[j], w - 1),
          v = clamp(y + (y - cy) * shifts[j], h - 1),
          U = Math.floor(u),
          V = Math.floor(v),
          fx = u - U,
          fy = v - V;
        for (let yy = 0; yy < 2; yy++)
          for (let xx = 0; xx < 2; xx++) {
            const f = (xx ? fx : 1 - fx) * (yy ? fy : 1 - fy) * weights[j];
            if (!f) continue;
            const k = 4 * ((V + yy) * w + U + xx),
              alpha = d[k + 3] * f;
            a += alpha;
            r += alpha * d[k];
            g += alpha * d[k + 1];
            b += alpha * d[k + 2];
          }
      }
      o[i + 3] = a;
      o[i] = a ? r / a : 0;
      o[i + 1] = a ? g / a : 0;
      o[i + 2] = a ? b / a : 0;
    }
  return o;
}
