export const clamp = (x, hi = 1) => Math.max(0, Math.min(hi, x)),
  rad = Math.PI / 180,
  rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export function rand(x, y, seed = 0) {
  let a =
    Math.imul(x, 1597334677) ^
    Math.imul(y, 3812015801) ^
    Math.imul(seed + 1, 2798796415);
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
export const lum = (d, i) =>
  0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
// Natural cubic in encoded channel units. Solve the tridiagonal system for
// second derivatives once per edit. Endpoints extend horizontally outside.
export function naturalCurve(points) {
  const n = points.length,
    x = points.map((p) => (p[0] * 255) / 100),
    y = points.map((p) => (p[1] * 255) / 100);
  const right = new Float64Array(n),
    second = new Float64Array(n);
  for (let j = 1; j < n - 1; j++) {
    const l = x[j] - x[j - 1],
      r = x[j + 1] - x[j],
      diag = 2 * (l + r) - l * right[j - 1];
    right[j] = r / diag;
    second[j] =
      (6 * ((y[j + 1] - y[j]) / r - (y[j] - y[j - 1]) / l) -
        l * second[j - 1]) /
      diag;
  }
  for (let j = n - 2; j > 0; j--) second[j] -= right[j] * second[j + 1];
  return (v) => {
    if (v <= x[0]) return y[0];
    if (v >= x[n - 1]) return y[n - 1];
    let j = 1;
    while (x[j] < v) j++;
    const h = x[j] - x[j - 1],
      b = (v - x[j - 1]) / h,
      a = 1 - b;
    return clamp(
      a * y[j - 1] +
        b * y[j] +
        (((a * a * a - a) * second[j - 1] + (b * b * b - b) * second[j]) *
          h *
          h) /
          6,
      255,
    );
  };
}
export function transfer(points, method) {
  if (method === "Natural")
    return Float64Array.from({ length: 256 }, (_, i) => i).map(
      naturalCurve(points),
    );
  const pts = points.map((p) => p.map((v) => v * 2.55)),
    table = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let k = pts.findIndex((p) => p[0] >= i);
    if (k <= 0) {
      table[i] = pts[k === 0 ? 0 : pts.length - 1][1];
      continue;
    }
    let [x, a] = pts[k - 1],
      [u, b] = pts[k],
      t = (i - x) / (u - x);
    const slope = (j) => {
      let [l, v] = pts[Math.max(0, j - 1)],
        [r, w] = pts[Math.min(pts.length - 1, j + 1)];
      return (w - v) / (r - l);
    };
    table[i] = clamp(
      a +
        (b - a) * t * t * (3 - 2 * t) +
        (u - x) * t * (1 - t) * ((1 - t) * slope(k - 1) - t * slope(k)),
      255,
    );
  }
  return table;
}
// Normalized float32 products and byte thresholds do not round the
// same way at equality. Keep the dot reduction in one sum.
const thresholdRGB = [0.299, 0.587, 0.114].map((weight) =>
  Float32Array.from(
    { length: 256 },
    (_, k) => Math.fround(k / 255) * Math.fround(weight),
  ),
);
const thresholdByte = Math.fround(1 / 255);
// CAP119. Compare encoded luma before rounding. A crossing inks both
// adjacent pixels. Outline then expands that mask, including in Fill.
// Threshold blends the complete ink/white mask against the source.
// Mode 4 uses sqrt even in deep shadows, unlike the outer Soft light.
function thresholdBlend(a, b, id) {
  switch (id) {
    case 1: return a * b;
    case 2: return a + b - a * b;
    case 3: return a < 0.5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b);
    case 4: return a + (2 * b - 1) * (b < 0.5 ? a * (1 - a) : Math.sqrt(a) - a);
    case 6: return b === 0 ? 1 : Math.min(1, a / b);
    default: return b;
  }
}
function thresholdInk(src, out, w, h, p) {
  const paper = rgb(p.Paper),
    ink = rgb(p.Ink);
  const edge = p.Mode === "Edge" || p.Mode === "Source Edge";
  const preserve = p.Mode.startsWith("Source ");
  const blendId = preserve ? Number(p.InkBlend?.[0] ?? 5) : 0;
  const amount = p.BlendStrength ?? 1;
  const radius = Math.min(8, p.Outline);
  const n = w * h,
    mask = new Uint8Array(n);
  const count = edge ? Math.abs(p.Offset) : 0;
  const [red, green, blue] = thresholdRGB;
  const step = Math.max(1, p.Distance);
  const cuts = Float32Array.from(
    { length: 2 * count + 1 },
    (_, i) => (p.Threshold + (i - count) * step) * thresholdByte,
  );
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    const y = Math.fround(red[src[i]] + green[src[i + 1]] + blue[src[i + 2]]);
    const v = src[i + 3] === 255 ? y : 1 + ((y - 1) * src[i + 3]) / 255;
    if (!count) mask[j] = +(v < cuts[0]);
    else {
      let index = 0;
      while (index < cuts.length && v >= cuts[index]) index++;
      mask[j] = index;
    }
  }
  const base = edge ? new Uint8Array(n) : mask;
  if (edge)
    for (let j = 0; j < n; j++) {
      const x = j % w,
        c = mask[j];
      base[j] = +(
        (x > 0 && mask[j - 1] !== c) ||
        (x < w - 1 && mask[j + 1] !== c) ||
        (j >= w && mask[j - w] !== c) ||
        (j < n - w && mask[j + w] !== c)
      );
    }
  // Horizontal distance capped at radius+1, then the appropriate
  // cross-section of a square, disc or diamond on adjacent rows.
  let dx, span;
  if (radius) {
    dx = new Uint8Array(n);
    span = Array.from({ length: radius + 1 }, (_, y) =>
      p.OutlineType === "Round"
        ? Math.floor(Math.sqrt(radius * radius - y * y))
        : p.OutlineType === "Diamond"
          ? radius - y
          : radius,
    );
    for (let start = 0; start < n; start += w) {
      let d = radius + 1;
      for (let j = start; j < start + w; j++)
        dx[j] = d = base[j] ? 0 : Math.min(radius + 1, d + 1);
      d = radius + 1;
      for (let j = start + w - 1; j >= start; j--)
        dx[j] = d = Math.min(dx[j], d + 1);
    }
  }
  const outer = ink.map((c, k) =>
    Math.round(paper[k] * (1 - p.OutlineStrength) ** 2 + c * p.OutlineStrength),
  );
  for (let j = 0, i = 0; j < n; j++, i += 4) {
    let color = base[j] ? ink : null;
    if (!color && radius)
      for (let delta = -radius; delta <= radius; delta++) {
        const a = j + delta * w;
        if (a >= 0 && a < n && dx[a] <= span[Math.abs(delta)]) {
          color = outer;
          break;
        }
      }
    if (
      edge &&
      ((p.OutlineType === "Inside" && !mask[j]) ||
        (p.OutlineType === "Outside" && mask[j]))
    )
      color = null;
    if (!color && blendId === 5) continue;
    const c = color || paper;
    if ((blendId === 0 || blendId === 5) && amount === 1) {
      out[i] = c[0];
      out[i + 1] = c[1];
      out[i + 2] = c[2];
      continue;
    }
    for (let k = 0; k < 3; k++) {
      const x = src[i + k] / 255;
      const y = thresholdBlend(x, !color && preserve ? 1 : c[k] / 255, blendId);
      out[i + k] = Math.round(255 * (x + (y - x) * amount));
    }
  }
  return out;
}

// CAP120 experimental screen. Rank a continuous dot function by the area
// it covers within one cell, independent of image resolution or hue.
const thresholds = new Map();
function screenRank(shape) {
  if (thresholds.has(shape)) return thresholds.get(shape);
  const field = (x, y) => {
    switch (shape) {
      case "Line":
        return y;
      case "Hatch":
        return Math.min(x, y);
      case "Square":
        return Math.max(x, y);
      case "Diamond":
        return (x + y) / 2;
      case "Euclidean":
        return 0.5 - 0.25 * (Math.cos(Math.PI * x) + Math.cos(Math.PI * y));
      case "Elliptical":
        return (2 * x * x + y * y) / 3;
      default:
        return 0.5 * (x * x + y * y);
    }
  };
  const cdf = new Float32Array(4097);
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 256; i++)
      cdf[Math.round(4096 * field((i + 0.5) / 256, (j + 0.5) / 256))] +=
        1 / 65536;
  for (let i = 1; i < cdf.length; i++) cdf[i] += cdf[i - 1];
  const rank = (u, v) =>
    cdf[
      Math.round(
        4096 *
          field(
            Math.abs(2 * (u - Math.floor(u)) - 1),
            Math.abs(2 * (v - Math.floor(v)) - 1),
          ),
      )
    ];
  thresholds.set(shape, rank);
  return rank;
}
// CAP137 K-only trial. Roughness perturbs the ink boundary coherently.
// Stock/ink tooth remains seed-dependent even on an unbroken solid.
function edgeField(x, y, seed) {
  const i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j;
  return (
    (1 - b) * ((1 - a) * rand(i, j, seed) + a * rand(i + 1, j, seed)) +
    b * ((1 - a) * rand(i, j + 1, seed) + a * rand(i + 1, j + 1, seed)) -
    0.5
  );
}
function keyScreen(src, out, w, h, p, q, paper, pitch, rank) {
  const exp = 1.3 - 0.7 * p.Black,
    mix = p.InkMix ** 2;
  const grain = Math.max(1, pitch / 8);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const gray = 1 - Math.max(src[i], src[i + 1], src[i + 2]) / 255;
      // The neutral wedges at Black 0, .5 and 1 separate most in
      // highlights. Keep the black and white endpoints pinned.
      const k = gray ** (exp + (0.04 - 0.12 * p.Black ** 4) * (1 - gray));
      const tone = k * k * (3 - 2 * k);
      const area = clamp(
        ((tone + p.Gain * 4 * tone * (1 - tone)) * q.coverage * src[i + 3]) /
          255,
        Math.min(1, p.InkLimit),
      );
      const X = x + 0.5 - q.ox,
        Y = y + 0.5 + q.oy;
      const threshold = rank(
        (X * q.c + Y * q.s) / pitch,
        (Y * q.c - X * q.s) / pitch,
      );
      const rim = 4 * area * (1 - area);
      const displacement =
        p.Ragged && rim
          ? p.Ragged *
            Math.sqrt(rim) *
            (0.45 * edgeField(X / grain, Y / grain, p.Seed + 3) +
              0.08 * (rand(x, y, p.Seed + 4) - 0.5))
          : 0;
      const ink =
        area === 0 || area === 1
          ? area
          : clamp(
              0.5 +
                (area + displacement - threshold) * pitch * 0.45 -
                (0.12 + 0.12 * area ** 3) * Math.sqrt(rim),
            );
      const tooth = rand(x, y, p.Seed) + rand(y, x, p.Seed + 21) - 1;
      const opacity = mix * ink * clamp(0.923 + 0.07 * tooth);
      for (let c = 0; c < 3; c++)
        out[i + c] =
          paper[c] *
          (1 - 0.008 * mix + 0.01 * mix * tooth) *
          (1 - opacity * (1 - q.color[c] / 255));
      if (p.Opaque) out[i + 3] = 255;
    }
  return out;
}
// CAP182. An isolated key plate is centred half a cell from the origin.
// Invert the area of a distance ramp over the unit cell once per tone.
// This keeps the dot footprint continuous at the white and solid endpoints.
export function keyRadius(pitch, line) {
  const m = pitch / Math.SQRT2 / (line ? 2 : 1);
  const table = new Float32Array(257);
  const reach = line ? 1 : Math.SQRT1_2;
  // Integrals of clamp(t,0,1), first along a ray and then over the sector.
  const f = t => t<=0 ? 0 : t<1 ? t*t/2 : t-.5;
  const g = t => t<=0 ? 0 : t<1 ? t*t*t/6 : (t*t-t)/2+1/6;
  const rays = line ? [] : Array.from({length:24},(_,j)=>
    .5*m/Math.cos((j+.5)*Math.PI/96));
  table[0]=-.5/m;
  table[256]=reach+.5/m;
  for(let i=1;i<256;i++){
    const area=i/256;
    let lo=table[i-1],hi=table[256];
    for(let j=0;j<17;j++){
      const mid=(lo+hi)/2,t=.5+mid*m;
      let covered=0;
      if(line) covered=(f(t)-f(t-m))/m;
      else {
        const center=g(t);
        for(const r of rays) covered+=center-g(t-r)-r*f(t-r);
        covered*=2*Math.PI/(rays.length*m*m);
      }
      if(covered<area)lo=mid;
      else hi=mid;
    }
    table[i]=(lo+hi)/2;
  }
  return {m,table};
}
// CAP183. A screen pixel spans an interval of area ranks. At the cell
// boundary that interval is clipped before normalizing coverage. A fixed
// distance ramp instead spreads the same edge width over every tone.
function projectedInk(d, line, footprint, area) {
  if (area <= 0 || area >= 1) return area;
  let rank = d, slope = 2;
  if (!line) {
    // Area of a circle inside the unit square, minus four circular caps.
    const arc = d <= .5 ? Math.PI : Math.PI - 4 * Math.acos(.5 / d);
    rank = d * d * arc + (d > .5 ? 2 * Math.sqrt(d * d - .25) : 0);
    slope = Math.max(0, 2 * d * arc);
  }
  const spread = slope * footprint;
  const lo = clamp(rank - spread), hi = clamp(rank + spread);
  return hi > lo ? clamp((area - lo) / (hi - lo)) : Number(area > rank);
}
export function screenTone(p,coverage){
  return Array.from({length:256},(_,v)=>{
    const g=1-v/255;
    const k=g**(1.3-.7*p.Black+(.04-.12*p.Black**4)*(1-g));
    const t=k*k*(3-2*k);
    return clamp((t+4*p.Gain*t*(1-t))*coverage);
  });
}
function screenedKey(src,out,w,h,p,q,paper,pitch) {
  const line = p.Shape === "Line";
  const projected = p.projectedRank && p.Frequency > Math.round(.15 * h);
  const legacy = projected ? null : keyRadius(pitch, line);
  const footprint = Math.SQRT1_2 / pitch;
  // At 320 and 640 px high the last responsive frequencies are 48 and 96.
  const ragged = projected ? 0 : p.Ragged;
  const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  const encode=v=>255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055);
  const opacity=p.InkMix**2,grain=Math.max(1,pitch/8);
  const tone=screenTone(p,q.coverage);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const X=x+.5-q.ox,Y=y+.5-q.oy;
    const u=(X*q.c+Y*q.s)/pitch, v=(Y*q.c-X*q.s)/pitch;
    const a=u-Math.floor(u)-.5, b=v-Math.floor(v)-.5;
    const distance=line?2*Math.abs(b):Math.sqrt(a*a+b*b);
    const k=tone[Math.max(src[i],src[i+1],src[i+2])];
    const area=clamp(k*src[i+3]/255,Math.min(1,p.InkLimit));
    let coverage;
    if (legacy) {
      const t = 256 * area, j = Math.min(255, t | 0);
      const radius = legacy.table[j] + (t - j) * (legacy.table[j+1] - legacy.table[j]);
      coverage = .5 + (radius - distance) * legacy.m;
    } else {
      coverage = projectedInk(distance, line, footprint, area);
    }
    // Edge irregularity and solid-ink texture respond independently.
    const rim=4*area*(1-area);
    const rough=ragged && rim ? ragged*Math.sqrt(rim)*
      (edgeField(x/grain,y/grain,p.Seed)+.2*(rand(x,y,p.Seed+4)-.5)) : 0;
    const alpha=clamp(coverage+rough);
    const tooth=rand(x,y,p.Seed)+rand(y,x,p.Seed+21)-1;
    for(let c=0;c<3;c++){
      const white=linear(clamp((.992+.01*tooth)*paper[c]/255));
      const dye=q.color[c]/255;
      const black=linear(clamp(paper[c]/255*(dye+(1-dye)*.075*(1+tooth))));
      const printed=encode(white+alpha*(black-white));
      out[i+c]=paper[c]+opacity*(printed-paper[c]);
    }
    if(p.Opaque)out[i+3]=255;
  }
  return out;
}
function areaScreen(src, out, w, h, p, plates, paper, pitch) {
  const rank = screenRank(p.Shape),
    exp = 1.3 - 0.7 * p.Black;
  if (p.keyScreen)
    return keyScreen(src, out, w, h, p, plates[0], paper, pitch, rank);
  // On a neutral wedge isolated C/M/Y do not carry equal undercolor.
  // Empirical separation for the measured four process inks only.
  const balance = [1, 0.28, 0.67];
  const smooth = (t) => t * t * (3 - 2 * t);
  const mix = p.InkMix * p.InkMix;
  for (const plate of plates)
    plate.density = Math.max(...plate.color) > 0 ? 0.98 : 0.925;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const alpha = src[i + 3] / 255;
      const gray = 1 - Math.max(src[i], src[i + 1], src[i + 2]) / 255;
      const k = smooth(Math.pow(gray, exp));
      const neutral =
        gray === 1
          ? 0.64
          : Math.sqrt(clamp((gray - gray ** 1.5) / (1 - gray ** 1.5)));
      const shadow = clamp((gray - 0.94) / 0.06);
      const total =
        k +
        (1.95 + 1.05 * shadow) * neutral +
        (3 * (1 - gray) - (src[i] + src[i + 1] + src[i + 2]) / 255);
      const limit = Math.min(1, p.InkLimit / Math.max(0.001, total));
      let r = paper[0],
        g = paper[1],
        b = paper[2];
      const tooth = (rand(x, y, p.Seed) + rand(y, x, p.Seed + 21) - 1) * 0.085;
      for (const plate of plates) {
        const weight = balance[plate.k] ?? 1;
        let tone =
          plate.k === 3
            ? k
            : clamp(
                neutral * (weight + (1 - weight) * shadow) +
                  1 -
                  gray -
                  src[i + plate.k] / 255,
              );
        const coverage = clamp(
          (tone + p.Gain * 4 * tone * (1 - tone)) *
            plate.coverage *
            alpha *
            limit,
        );
        if (!coverage) continue;
        const X = x + 0.5 - plate.ox,
          Y = y + 0.5 + plate.oy;
        let threshold = rank(
          (X * plate.c + Y * plate.s) / pitch,
          (Y * plate.c - X * plate.s) / pitch,
        );
        if (p.Ragged)
          threshold += (rand(x, y, p.Seed + plate.k) - 0.5) * p.Ragged * 0.22;
        const amount =
          mix *
          (coverage >= 1
            ? 1
            : clamp(0.5 + (coverage - threshold) * pitch * 0.55));
        const opacity = amount * clamp(plate.density + tooth);
        r *= 1 - opacity * (1 - plate.color[0] / 255);
        g *= 1 - opacity * (1 - plate.color[1] / 255);
        b *= 1 - opacity * (1 - plate.color[2] / 255);
      }
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      if (p.Opaque) out[i + 3] = 255;
    }
  return out;
}
// Coordinates here are pixel centres. Mirror at the outer pixel edge,
// before bilinear interpolation, to avoid seams and transparent RGB leaks.
function gridTexel(d,w,h,x,y,wrap,sample) {
  function index(x,n) {
    const period=wrap?n:2*n;
    if(x<0||x>=n)x=((x%period)+period)%period;
    return x<n?x:period-1-x;
  }
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,
    a=index(i,w),b=index(i+1,w),r=index(j,h)*w,s=index(j+1,h)*w;
  sample.fill(0);
  function add(t,weight) {
    const p=t*4,k=d[p+3]*weight;
    for(let c=0;c<3;c++)sample[c]+=d[p+c]*k;
    sample[3]+=k;
  }
  add(a+r,(1-u)*(1-v));add(b+r,u*(1-v));add(a+s,(1-u)*v);add(b+s,u*v);
  if(sample[3])for(let c=0;c<3;c++)sample[c]/=sample[3];
}
// Compute the source signal before filtering. In particular HSV saturation
// of the mean colour is different from mean saturation on a colour edge.
function tileSignal(src,w,h,cx,cy,dx,dy,source) {
  // Measure the gradient before interpolating the 4×4 signal. Averaging
  // luma first cancels opposite sides of narrow strokes. CAP183 observed
  // offsets of 8 and 4 pixels on tiles 40 and 20 pixels across.
  const sample = (x, y) => lum(src, 4 * (clamp(y,h-1) * w + clamp(x,w-1)));
  function axis(x, y, distance, horizontal) {
    const a = Math.floor(distance), t = distance - a;
    const at = d => horizontal ? sample(x+d,y) : sample(x,y+d);
    const delta = at(a) - at(-a);
    return t ? (1-t)*delta + t*(at(a+1) - at(-a-1)) : delta;
  }
  let mass=0,sum=0;
  function add(x,y,weight) {
    const i=4*(clamp(y,h-1)*w+clamp(x,w-1)),alpha=weight*src[i+3];
    if (!alpha) return;
    let value=lum(src,i);
    if (source === "Edges") {
      value = clamp(Math.hypot(axis(x,y,dx/5,true), axis(x,y,dy/5,false)), 255);
    } else if (source === "Saturation") {
      const r=src[i],g=src[i+1],b=src[i+2],hi=Math.max(r,g,b);
      value=hi?255*(1-Math.min(r,g,b)/hi):0;
    }
    mass+=alpha;
    sum+=alpha*Math.round(value);
  }
  for(let j=-3;j<=3;j+=2)for(let k=-3;k<=3;k+=2) {
    const x=cx+k*dx/8-.5,y=cy+j*dy/8-.5,
      a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
    add(a,b,(1-u)*(1-v));
    add(a+1,b,u*(1-v));
    add(a,b+1,(1-u)*v);
    add(a+1,b+1,u*v);
  }
  return mass?2*sum/(255*mass)-1:0;
}
function gridInk(out,i,ink,t) {
  if(!t)return;
  const a=out[i+3]/255*(1-t);
  for(let c=0;c<3;c++)out[i+c]=(out[i+c]*a+ink[c]*t)/(a+t);
  out[i+3]=255*(a+t);
}
function gridCoverage(d) {
  const t=clamp(.5-d);
  return t*t*(3-2*t);
}

export function core(id, src, w, h, p) {
  let out = src.slice(),
    at = (x, y) =>
      4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  if (id === 2) {
    if (p.Interpolation === "Natural") {
      // Compose continuously before the single quantisation at output.
      const master = transfer(p.Master, "Natural");
      const tables = [p.Red, p.Green, p.Blue].map((pts) =>
        Uint8ClampedArray.from(master, naturalCurve(pts)),
      );
      for (let i = 0; i < src.length; i += 4)
        for (let k = 0; k < 3; k++) out[i + k] = tables[k][src[i + k]];
      return out;
    }
    let [master, ...channels] = [p.Master, p.Red, p.Green, p.Blue].map(
      transfer,
    );
    for (let i = 0; i < src.length; i += 4)
      for (let k = 0; k < 3; k++)
        out[i + k] = channels[k][Math.round(master[src[i + k]])];
  } else if (id === 13) {
    if (p.thresholdInk) return thresholdInk(src, out, w, h, p);
    const visibleLuma = (i) => 255 + ((lum(src, i) - 255) * src[i + 3]) / 255;
    let dark = rgb(p.Ink),
      paper = rgb(p.Paper),
      v = new Uint8Array(w * h);
    for (let j = 0; j < v.length; j++)
      v[j] = Math.round(visibleLuma(j * 4)) < p.Threshold;
    for (let j = 0; j < v.length; j++) {
      let on = v[j],
        x = j % w,
        y = (j / w) | 0;
      if (p.Mode === "Edge") {
        on = false;
        for (let r = 1 + p.Distance; r <= p.Outline + p.Distance; r++)
          if (
            v[at(x - r, y) / 4] !== v[j] ||
            v[at(x + r, y) / 4] !== v[j] ||
            v[at(x, y - r) / 4] !== v[j] ||
            v[at(x, y + r) / 4] !== v[j]
          ) {
            on = true;
            break;
          }
      }
      if (p.Mode === "Contour") {
        let r = p.Outline + 1 + p.Distance,
          max = 0;
        for (let q of [at(x - r, y), at(x + r, y), at(x, y - r), at(x, y + r)])
          max = Math.max(max, Math.abs(visibleLuma(q) - visibleLuma(j * 4)));
        on = max > p.Threshold * p.EdgeCutoff;
      }
      if (
        p.Mode !== "Fill" &&
        ((p.OutlineType === "Inside" && !v[j]) ||
          (p.OutlineType === "Outside" && v[j]))
      )
        on = false;
      let f = on ? (p.Mode === "Fill" ? 1 : p.OutlineStrength) : 0;
      for (let k = 0; k < 3; k++)
        out[at((x + (p.Mode === "Fill" ? 0 : p.Offset) + w * 12) % w, y) + k] =
          paper[k] + f * (dark[k] - paper[k]);
    }
  } else if (id === 35) {
    let offsets =
      p.Layout === "Mapped"
        ? p.Offsets.trim()
            .split(/ +/)
            .map((pair) => pair.split(",").map(Number))
        : [];
    let size = Math.min(w, h) / p.Density,
      dx = size * (1 + Math.max(0, -p.Aspect) * (w / size - 1)),
      dy = size * (1 + Math.max(0, p.Aspect) * (h / size - 1)),
      ink = rgb(p.Color),
      background = rgb(p.Background),
      marker = rgb(p.MarkerColor);
    const tileSpace=p.tileSpace && p.Layout==="Tiles", sample=new Float64Array(4);
    if(tileSpace){
      dx=w/Math.max(1,Math.round(w/size*(1+Math.min(0,p.Aspect))));
      dy=h/Math.max(1,Math.round(h/size*(1-Math.max(0,p.Aspect))));
    }
    const edgePos = (index, step, axis) =>
      index * step +
      (index
        ? (rand(index, axis, p.Layout === "Mapped" ? 0 : p.Seed) - 0.5) *
          step *
          p.Irregularity
        : 0);
    function cell(x, step, axis) {
      let index = Math.floor((x+(tileSpace?.5:0)) / step);
      if (x+(tileSpace?.5:0) < edgePos(index, step, axis)) index--;
      else if (x+(tileSpace?.5:0) >= edgePos(index + 1, step, axis)) index++;
      let start = edgePos(index, step, axis),
        size = edgePos(index + 1, step, axis) - start;
      return [index, x + 0.5 - start - size / 2, size];
    }
    const cols = Array.from({ length: w }, (_, x) => cell(x, dx, 0)),
      rows = Array.from({ length: h }, (_, y) => cell(y, dy, 1)),
      nx = Math.ceil(w / dx);
    // Pack eligible adjacent cells into bounded, non-overlapping rectangles.
    const tileSignals = p.tileSignal && (tileSpace ? p.Variation : p.Layout === "Random") &&
      ["Lightness","Saturation","Edges"].includes(p.TransformSource) ? new Map() : null;
    const merged = new Map();
    if (p.MergeCutoff && p.MergeDepth) {
      const signals = new Map();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            key = rows[y][0] * (nx + 2) + cols[x][0];
          let a = signals.get(key);
          if (!a) {
            a = [0, 0];
            signals.set(key, a);
          }
          let l = visible(i),
            peak = Math.max(src[i], src[i + 1], src[i + 2]);
          a[0] +=
            p.MergeSource === "Edges"
              ? Math.max(
                  Math.abs(l - visible(at(x + 1, y))),
                  Math.abs(l - visible(at(x, y + 1))),
                )
              : p.MergeSource === "Saturation"
                ? ((src[i + 3] / 255) *
                    (peak - Math.min(src[i], src[i + 1], src[i + 2]))) /
                  (peak || 1)
                : l;
          a[1]++;
        }
      function visible(i) {
        return ((lum(src, i) / 255 - 1) * src[i + 3]) / 255 + 1;
      }
      for (let [key, [sum, n]] of signals) {
        if (sum / n < p.MergeCutoff === p.MergeInvert) continue;
        if (merged.has(key)) continue;
        const stride = nx + 2,
          a = key % stride,
          b = Math.floor(key / stride),
          limit = 2 ** p.MergeDepth;
        const ok = (k) => {
          let v = signals.get(k);
          return (
            v && !merged.has(k) && v[0] / v[1] < p.MergeCutoff !== p.MergeInvert
          );
        };
        let width = 1,
          height = 1;
        while (width < limit && a + width < stride && ok(key + width)) width++;
        outer: while (height < limit) {
          for (let x = 0; x < width; x++)
            if (!ok(key + height * stride + x)) break outer;
          height++;
        }
        const rect = {
          a,
          b,
          start: edgePos(a, dx, 0),
          end: Math.min(w, edgePos(a + width, dx, 0)),
          top: edgePos(b, dy, 1),
          bottom: Math.min(h, edgePos(b + height, dy, 1)),
        };
        for (let j = 0; j < height; j++)
          for (let k = 0; k < width; k++)
            merged.set(key + j * stride + k, rect);
      }
    }
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        let [a, u, dx] = cols[x],
          [b, v, dy] = rows[y];
        if (merged.size) {
          let rect = merged.get(b * (nx + 2) + a);
          if (rect) {
            a = rect.a;
            b = rect.b;
            dy = rect.bottom - rect.top;
            v = y + 0.5 - rect.top - dy / 2;
            dx = rect.end - rect.start;
            u = x + 0.5 - rect.start - dx / 2;
          }
        }
        let edge = Math.min(
          dx / 2 - Math.abs(u),
          dy / 2 - Math.abs(v),
          w - x - 0.5,
          h - y - 0.5,
        );
        let s = rand(a, b, p.Seed) * 2 - 1,
          t = rand(a, b, p.Seed + 1) * 2 - 1,
          ang = p.Rotate * rad * s,
          c = Math.cos(ang),
          l = Math.sin(ang);
        const seed = p.Layout === "Mapped" ? 0 : p.Seed;
        const signal = (kind, salt) => {
          if (kind === "Horizontal") return clamp((x - u) / w);
          if (kind === "Vertical") return clamp((y - v) / h);
          if (kind === "Luminance")
            return lum(src, at(Math.floor(x - u), Math.floor(y - v))) / 255;
          return rand(
            Math.floor(a / p.NoiseSize),
            Math.floor(b / p.NoiseSize),
            seed + salt,
          );
        };
        if (tileSignals) {
          const key = b*(nx+2)+a;
          let pair=tileSignals.get(key);
          if (!pair) {
            const cx=x+.5-u, cy=y+.5-v;
            const amount=tileSpace?p.TileNoise:0;
            const base=amount===1?0:(1-amount)*tileSignal(src,w,h,cx,cy,dx,dy,p.TransformSource);
            // Independent smooth fields. The exact native seed phase is unknown.
            const period=h*p.TileNoiseSize;
            const field=salt=>base+amount*2*edgeField(cx/period,cy/period,p.Seed+salt);
            pair=[field(0),field(1)];
            tileSignals.set(key,pair);
          }
          [s,t]=pair;
          if (!tileSpace) {
            ang=p.Rotate*rad*s;
            c=Math.cos(ang);
            l=Math.sin(ang);
          }
        } else if (p.TransformSource !== "Random" || p.NoiseSize !== 1) {
          s = signal(p.TransformSource, 0) * 2 - 1;
          t = signal(p.TransformSource, 1) * 2 - 1;
          ang = p.Rotate * rad * s;
          c = Math.cos(ang);
          l = Math.sin(ang);
        }
        let pair = offsets[(b * nx + a) % offsets.length];
        if (pair) {
          s = pair[0];
          t = pair[1];
          ang = p.Rotate * rad * s;
          c = Math.cos(ang);
          l = Math.sin(ang);
        }
        const hidden = signal(p.HideSource, 5) < p.Hidden !== p.HideInvert;
        const active = signal(p.ActivationSource, 6);
        const factor =
          p.Activation === 1
            ? 1
            : clamp(
                (p.Activation - (p.ActivationInvert ? 1 - active : active)) /
                  Math.max(0.0001, p.ActivationSoftness) +
                  0.5,
              );
        let scale = p.Scale * (1 + (rand(a, b, seed + 3) - 0.5) * p.Variation);
        let px = x - u + (u * c - v * l) / scale / p.StretchX + dx * p.UVx * s,
          py = y - v + (v * c + u * l) / scale / p.StretchY + dy * p.UVy * t;

        if(tileSpace) {
          // Zero variation is a uniform affine transform, independent of seed.
          // Keep the seeded Raster field for uncalibrated random layouts.
          const a=1+p.Variation*(s-1),b=1+p.Variation*(t-1),
            angle=p.Rotate*rad*a, co=Math.cos(angle),si=Math.sin(angle),
            du=u-p.UVx*dx*a, dv=v+p.UVy*dy*b;
          px=x+factor*((du*co+dv*si)/(p.Scale*p.StretchX**a)-u);
          py=y+factor*((dv*co-du*si)/(p.Scale*p.StretchY**b)-v);
        } else {
        px = Math.round(x + (px - x) * factor + 1e-9);
        py = Math.round(y + (py - y) * factor + 1e-9);
        }
        const wrap = (v, n) => ((v % n) + n) % n;
        const reflect = (v, n) =>
          n - 1 - Math.abs(wrap(Math.round(v), 2 * n - 2 || 1) - (n - 1));
        let j = p.Wrap
          ? at(wrap(Math.round(px), w), wrap(Math.round(py), h))
          : at(reflect(px, w), reflect(py, h));
        let line =
          p.Guide === "Off"
            ? 0
            : clamp(
                (p.Stroke + (p.Guide === "Frames" ? p.Gap : 0)) / 2 +
                  0.5 -
                  edge,
              );
        const reveal =
          hidden &&
          (p.Reveal ||
            signal(p.BackgroundSource, 7) > p.BackgroundCutoff !==
              p.BackgroundInvert);
        const drawGuides = hidden ? (reveal&&tileSpace?p.ShowVisible:p.ShowHidden) : tileSpace || p.ShowVisible;
        if(tileSpace){
          if(!hidden){
            gridTexel(src,w,h,px,py,p.Wrap,sample);
            out.set(sample,i);
          }else if(!reveal)gridInk(out,i,background,1);
          if(!drawGuides)continue;
          const gap=p.Guide==="Frames"?p.Gap/2:0;
          if(gap&&edge<gap)out[i+3]=0;
          else if(p.Guide!=="Off"&&p.Stroke)gridInk(out,i,ink,gridCoverage(edge-gap-p.Stroke/2));
          if(p.Marker!=="Off"&&p.MarkerSize){
            let a=Math.abs(u),b=Math.abs(v);
            if(p.Marker==="Cross")[a,b]=[Math.abs(u+v)*Math.SQRT1_2,Math.abs(u-v)*Math.SQRT1_2];
            const r=p.MarkerSize,half=p.MarkerStroke/2,dist=
              p.Marker==="Circle"?Math.hypot(a,b)-r:
              p.Marker==="Square"?Math.max(a,b)-r:
              p.Marker==="Diamond"?(a+b-r)*Math.SQRT1_2:
              p.Marker==="Triangle"?Math.max(v,2*a-v)-r:
              p.Marker==="Ring"?Math.abs(Math.hypot(a,b)-r)-half:
              Math.max(Math.max(a,b)-r,Math.min(a,b)-half);
            gridInk(out,i,marker,gridCoverage(dist));
          }
          continue;
        }
        if (!drawGuides) line = 0;
        if (reveal) j = i;
        const solid = hidden && !reveal,
          A = solid ? 1 : src[j + 3] / 255,
          alpha = A * (1 - line) + line;
        for (let k = 0; k < 3; k++)
          out[i + k] = alpha
            ? ((solid ? background[k] : src[j + k]) * A * (1 - line) +
                line * ink[k]) /
              alpha
            : 0;
        out[i + 3] = 255 * alpha;
        if (drawGuides && p.Marker !== "Off") {
          let x = Math.abs(u),
            y = Math.abs(v),
            r = p.MarkerSize;
          if (
            p.Marker === "Circle"
              ? Math.hypot(x, y) <= r
              : p.Marker === "Square"
                ? Math.max(x, y) <= r
                : p.Marker === "Cross"
                  ? Math.max(x, y) <= r && Math.min(x, y) < 1
                  : p.Marker === "Diamond"
                    ? x + y <= r
                    : p.Marker === "Triangle"
                      ? Math.max(v, 2 * x - v) <= r
                      : Math.abs(Math.hypot(x, y) - r) < 1
          ) {
            out.set(marker, i);
            out[i + 3] = 255;
          }
        }
        if (drawGuides && p.Guide === "Frames" && edge < p.Gap / 2)
          out[i + 3] = 0;
      }
  } else if (id === 60) {
    let size = Math.min(w, h) / p.Frequency,
      paper = rgb(p.Paper);
    let plates = ["C", "M", "Y", "K"]
      .map((key, k) => ({
        k,
        on: p[key],
        c: Math.cos(rad * p[key + "Angle"]),
        s: Math.sin(rad * p[key + "Angle"]),
        color: rgb(p[key + "Ink"]),
        ox: p[key + "OffsetX"],
        oy: p[key + "OffsetY"],
        coverage: p[key + "Coverage"],
      }))
      .filter((q) => q.on);
    if (p.screenedKey) return screenedKey(src,out,w,h,p,plates[0],paper,h/p.Frequency);
    if (p.areaScreen)
      return areaScreen(src, out, w, h, p, plates, paper, h / p.Frequency);
    // Integrate plate separation over each rotated screen cell before drawing.
    // A transparent pixel contributes no ink and no residual RGB.
    const stride = 2 * Math.ceil((w + h) / size) + 5;

    // sparse cells on extreme panoramas, dense per-cell rows for normal artwork

    const shade = new Float32Array(w * h * 3);
    for (let i = 0; i < w * h; i++) shade.set(paper, i * 3);
    for (let q of plates) {
      const pitchX = q.c / size,
        pitchY = q.s / size;
      let capacity = Math.min(w * h, stride * stride),
        index = new Map(),
        sum = new Float64Array(capacity),
        weight = new Uint32Array(capacity);
      for (let y = 0, j = 0; y < h; y++)
        for (let x = 0; x < w; x++, j++) {
          let idx =
            Math.round(x * pitchX + y * pitchY) +
            stride * Math.round(y * pitchX - x * pitchY);
          let k = index.get(idx);
          if (k === undefined) {
            k = index.size;
            index.set(idx, k);
          }

          let i = j * 4,
            A = src[i + 3] / 255,
            black = 1 - Math.max(src[i], src[i + 1], src[i + 2]) / 255;
          let tone =
            q.k === 3
              ? black
              : (1 - src[i + q.k] / 255 - black * p.Black) /
                Math.max(0.001, 1 - black * p.Black);
          let total =
            (3 -
              (src[i] + src[i + 1] + src[i + 2]) / 255 -
              3 * black * p.Black) /
              Math.max(0.001, 1 - black * p.Black) +
            black;
          sum[k] +=
            clamp(tone) * A * Math.min(1, p.InkLimit / Math.max(0.001, total));
          weight[k]++;
        }
      for (let y = 0, j = 0; y < h; y++)
        for (let x = 0; x < w; x++, j++) {
          let xx = x - q.ox,
            yy = y - q.oy,
            u = xx * pitchX + yy * pitchY,
            v = yy * pitchX - xx * pitchY;
          let key = index.get(Math.round(u) + stride * Math.round(v));
          if (key === undefined) continue;
          u -= Math.round(u);
          v -= Math.round(v);
          let t = sum[key] / weight[key],
            coverage = clamp((t + p.Gain * 4 * t * (1 - t)) * q.coverage);
          let dist =
            p.Shape === "Line"
              ? Math.abs(u) * 2
              : p.Shape === "Square"
                ? Math.max(Math.abs(u), Math.abs(v)) * 2
                : p.Shape === "Diamond"
                  ? Math.abs(u) + Math.abs(v)
                  : p.Shape === "Elliptical"
                    ? Math.PI * (u * u * 0.5 + v * v * 2)
                    : p.Shape === "Euclidean"
                      ? 0.5 - 0.25 * (Math.cos(u * 6.283) + Math.cos(v * 6.283))
                      : p.Shape === "Hatch"
                        ? 1 - (1 - Math.min(Math.abs(u), Math.abs(v)) * 2) ** 2
                        : Math.PI * (u * u + v * v);
          if (p.Ragged) dist += (rand(x, y, p.Seed + q.k) - 0.5) * p.Ragged;
          let a =
            coverage === 0
              ? 0
              : coverage === 1
                ? 1
                : clamp(0.5 + (coverage - dist) * size * 0.65);
          for (let k = 0; k < 3; k++)
            shade[j * 3 + k] *= 1 - a * (1 - q.color[k] / 255);
        }
    }
    for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
      let A = src[i + 3] / 255;
      for (let k = 0; k < 3; k++) {
        let base = p.Opaque ? paper[k] * (1 - A) + src[i + k] * A : src[i + k];
        out[i + k] =
          A || p.Opaque ? base + (shade[j + k] - base) * p.InkMix : 0;
      }
      if (p.Opaque) out[i + 3] = 255;
    }
  } else throw Error("Unknown effect " + id);
  return out;
}
