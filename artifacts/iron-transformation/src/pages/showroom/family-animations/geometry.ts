import type { AnimationPart, FamilyAnimation } from "@workspace/showroom-animations";

/** Pure, declarative visual geometry shared by the 3D scene and the SVG fallback. Units are visual ratios only. */
export type ElementKind = "bar" | "glass" | "round";
export type Element = {
  part: AnimationPart;
  kind: ElementKind;
  c: [number, number, number];
  s: [number, number, number];
  rz?: number;
  leaf?: number;
};
export type Leaf = { pivotX: number; dir: 1 | -1 };
export type Beam = { y: number; dir: 1 | -1; width: number; length: number };
export type Model = { els: Element[]; leaves: Leaf[]; beams: Beam[]; W: number; H: number; D: number };

const bar = (part: AnimationPart, x: number, y: number, z: number, w: number, h: number, d: number, extra: Partial<Element> = {}): Element =>
  ({ part, kind: "bar", c: [x, y, z], s: [w, h, d], ...extra });

/** Bar from (x1,y1) to (x2,y2) in the XY plane. */
const seg = (part: AnimationPart, x1: number, y1: number, x2: number, y2: number, t: number, d: number, extra: Partial<Element> = {}): Element =>
  bar(part, (x1 + x2) / 2, (y1 + y2) / 2, 0, Math.hypot(x2 - x1, y2 - y1) + t * 0.2, t, d, { rz: Math.atan2(y2 - y1, x2 - x1), ...extra });

function arc(part: AnimationPart, x0: number, x1: number, yBase: number, rise: number, t: number, d: number, extra: Partial<Element> = {}) {
  const out: Element[] = [];
  const f = (x: number) => yBase + rise * Math.sin((Math.PI * (x - x0)) / (x1 - x0));
  for (let i = 0; i < 12; i++) {
    const a = x0 + ((x1 - x0) * i) / 12, b = x0 + ((x1 - x0) * (i + 1)) / 12;
    out.push(seg(part, a, f(a), b, f(b), t, d, extra));
  }
  return out;
}

function door(c: Extract<FamilyAnimation, { family: "door" }>): Model {
  const { leafCount, topShape, infill, paneCount } = c.parameters;
  const W = c.widthRatio, H = c.heightRatio, D = c.depthRatio, t = Math.min(W, H) * 0.06;
  const arched = topShape === "arched", rise = arched ? Math.min(W * 0.25, H * 0.2) : 0;
  const top = H / 2 - rise;
  const els: Element[] = [
    bar("frame", -W / 2 + t / 2, -rise / 2, 0, t, H - rise, D), bar("frame", W / 2 - t / 2, -rise / 2, 0, t, H - rise, D),
    bar("frame", 0, -H / 2 + t / 4, 0, W, t / 2, D),
    ...(arched ? arc("frame", -W / 2, W / 2, top - t / 2, rise, t, D) : [bar("frame", 0, H / 2 - t / 2, 0, W, t, D)]),
  ];
  const innerW = W - 2 * t, lw = innerW / leafCount, lt = t * 0.75, ld = D * 0.7;
  const leaves: Leaf[] = [];
  const bottom = -H / 2 + t / 2, leafTop = top - t;
  for (let L = 0; L < leafCount; L++) {
    const x0 = -innerW / 2 + L * lw, x1 = x0 + lw;
    const dir: 1 | -1 = L === 0 ? 1 : -1;
    leaves.push({ pivotX: dir === 1 ? x0 : x1, dir });
    const leaf = { leaf: L };
    const centerX = -innerW / 2 + innerW / 2; // arch is centred on the opening
    const archY = (x: number) => (arched ? leafTop + rise * Math.cos((Math.PI * (x - centerX)) / innerW) : leafTop);
    els.push(
      bar("infill", x0 + lt / 2, (bottom + archY(x0)) / 2, 0, lt, archY(x0) - bottom, ld, leaf),
      bar("infill", x1 - lt / 2, (bottom + archY(x1)) / 2, 0, lt, archY(x1) - bottom, ld, leaf),
      bar("infill", (x0 + x1) / 2, bottom + lt / 2, 0, lw, lt, ld, leaf),
    );
    if (arched) {
      for (let i = 0; i < 6; i++) {
        const a = x0 + (lw * i) / 6, b = x0 + (lw * (i + 1)) / 6;
        els.push(seg("infill", a, archY(a) - lt / 2, b, archY(b) - lt / 2, lt, ld, leaf));
      }
    } else els.push(bar("infill", (x0 + x1) / 2, leafTop - lt / 2, 0, lw, lt, ld, leaf));
    const gx0 = x0 + lt, gx1 = x1 - lt, gy0 = bottom + lt, gy1 = Math.min(archY(x0), archY(x1)) - lt;
    const gw = gx1 - gx0, gh = gy1 - gy0, mx = (gx0 + gx1) / 2;
    if (infill === "solid") {
      els.push(bar("detail", mx, (gy0 + gy1) / 2, 0, gw, gh, ld * 0.4, leaf));
      for (let i = 0; i < paneCount; i++) {
        const ph = gh / paneCount, cy = gy0 + ph * (i + 0.5);
        els.push(bar("detail", mx, cy, ld * 0.3, gw * 0.7, lt * 0.25, ld * 0.2, leaf), bar("detail", mx, cy + ph * 0.3, ld * 0.3, gw * 0.7, lt * 0.25, ld * 0.2, leaf));
      }
    } else {
      els.push({ part: "detail", kind: "glass", c: [mx, (gy0 + gy1) / 2, 0], s: [gw, gh, ld * 0.15], leaf: L });
      for (let i = 1; i < paneCount; i++) els.push(bar("detail", mx, gy0 + (gh * i) / paneCount, 0, gw, lt * 0.55, ld * 0.6, leaf));
      if (infill === "scroll") {
        for (let i = 0; i < paneCount; i++) {
          const r = Math.min(gw, gh / paneCount) * 0.3;
          els.push({ part: "detail", kind: "round", c: [mx, gy0 + (gh * (i + 0.5)) / paneCount, ld * 0.3], s: [r * 2, r * 2, lt * 0.3], leaf: L });
        }
      }
    }
    const hx = dir === 1 ? x0 : x1;
    for (let i = 0; i < 3; i++) {
      const y = bottom + gh * (0.1 + i * 0.4);
      els.push({ part: "hardware", kind: "round", c: [hx, y, ld / 2], s: [lt * 0.6, lt * 2.2, lt * 0.6], leaf: L });
    }
    els.push(bar("hardware", dir === 1 ? x1 - lt * 1.5 : x0 + lt * 1.5, -H * 0.02, ld * 0.8, lt * 0.4, lt * 2.4, lt * 0.4, leaf));
  }
  return { els, leaves, beams: [], W, H, D };
}

function railing(c: Extract<FamilyAnimation, { family: "railing" }>): Model {
  const { slopeDegrees, balusterCount, infill, railCount } = c.parameters;
  const W = c.widthRatio, H = c.heightRatio, D = c.depthRatio, t = Math.min(W, H) * 0.04;
  const rise = Math.tan((slopeDegrees * Math.PI) / 180) * W;
  const base = (x: number) => -(H + rise) / 2 + ((x + W / 2) / W) * rise;
  const rh = H - t * 2;
  const els: Element[] = [];
  const posts = [-W / 2 + t, W / 2 - t];
  if (W > 2.5) posts.splice(1, 0, 0);
  for (const x of posts) {
    els.push(bar("frame", x, base(x) + rh / 2, 0, t * 1.6, rh, t * 1.6));
    els.push(bar("hardware", x, base(x) - t * 0.2, 0, t * 4, t * 0.4, t * 4));
  }
  const x0 = posts[0], x1 = posts[posts.length - 1];
  els.push(seg("detail", x0 - t, base(x0 - t) + rh + t * 0.6, x1 + t, base(x1 + t) + rh + t * 0.6, t * 1.4, t * 2.2));
  const extraRails = infill === "vertical" ? railCount : railCount + 1;
  for (let i = 1; i <= extraRails; i++) {
    const y = infill === "vertical" ? t * 3 + (rh * 0.12 * (i - 1)) : (rh * i) / (extraRails + 1);
    els.push(seg(infill === "vertical" ? "detail" : "infill", x0, base(x0) + y, x1, base(x1) + y, t * 0.7, t * 0.7));
  }
  if (infill === "vertical") {
    for (let i = 1; i <= balusterCount; i++) {
      const x = x0 + ((x1 - x0) * i) / (balusterCount + 1);
      els.push(bar("infill", x, base(x) + t * 3 + (rh - t * 3) / 2, 0, t * 0.5, rh - t * 3, t * 0.5));
    }
  }
  return { els, leaves: [], beams: [], W, H: H + rise, D };
}

function fence(c: Extract<FamilyAnimation, { family: "fence" }>): Model {
  const { picketCount, panelCount, infill, topStyle } = c.parameters;
  const W = c.widthRatio, H = c.heightRatio, D = c.depthRatio, t = Math.min(W, H) * 0.045;
  const pw = W / panelCount, ph = H * 0.82, bottom = -H / 2 + H * 0.08;
  const els: Element[] = [];
  for (let p = 0; p <= panelCount; p++) {
    const x = -W / 2 + p * pw;
    els.push(bar("frame", x, -H / 2 + (H * 0.96) / 2, 0, t * 1.8, H * 0.96, t * 1.8));
    els.push(bar("hardware", x, -H / 2 + H * 0.96 + t * 0.3, 0, t * 2.4, t * 0.6, t * 2.4));
  }
  for (let p = 0; p < panelCount; p++) {
    const x0 = -W / 2 + p * pw + t, x1 = x0 + pw - 2 * t, cx = (x0 + x1) / 2;
    for (const y of [bottom + ph * 0.1, bottom + ph * 0.85]) {
      els.push(bar("detail", cx, y, t * 0.6, x1 - x0, t * 0.8, t * 0.6));
      els.push(bar("hardware", x0 - t * 0.2, y, t * 0.6, t * 0.6, t * 1.4, t * 1.2), bar("hardware", x1 + t * 0.2, y, t * 0.6, t * 0.6, t * 1.4, t * 1.2));
    }
    for (let i = 0; i < picketCount; i++) {
      if (infill === "vertical") {
        const x = x0 + ((x1 - x0) * (i + 0.5)) / picketCount;
        els.push(bar("infill", x, bottom + ph / 2, 0, t * 0.5, ph, t * 0.5));
        if (topStyle === "spear") els.push(bar("infill", x, bottom + ph + t * 0.3, 0, t * 0.9, t * 0.9, t * 0.5, { rz: Math.PI / 4 }));
      } else {
        const y = bottom + (ph * (i + 0.5)) / picketCount;
        els.push(bar("infill", cx, y, 0, x1 - x0, Math.min(t * 0.8, (ph / picketCount) * 0.6), t * 0.5));
      }
    }
    if (infill === "horizontal" && topStyle === "spear") {
      for (let i = 0; i <= 4; i++) els.push(bar("infill", x0 + ((x1 - x0) * i) / 4, bottom + ph + t * 0.3, 0, t * 0.9, t * 0.9, t * 0.5, { rz: Math.PI / 4 }));
    }
  }
  return { els, leaves: [], beams: [], W, H, D };
}

function lighting(c: Extract<FamilyAnimation, { family: "lighting" }>): Model {
  const { shape, slatCount, beam } = c.parameters;
  const W = c.widthRatio, H = c.heightRatio, D = c.depthRatio, t = Math.min(W, H) * 0.08;
  const hw = W * 0.7, hh = H * 0.62;
  const kind: ElementKind = shape === "cylindrical" ? "round" : "bar";
  const els: Element[] = [
    bar("hardware", 0, 0, -D * 0.6, W, H * 0.8, t * 0.6),
    bar("hardware", 0, 0, -D * 0.25, t * 1.4, t * 1.4, D * 0.5),
    { part: "frame", kind, c: [0, hh / 2 - t / 2, 0], s: [hw, t, D] },
    { part: "frame", kind, c: [0, -hh / 2 + t / 2, 0], s: [hw, t, D] },
    { part: "frame", kind: "bar", c: [-hw / 2 + t / 4, 0, 0], s: [t / 2, hh, D * (shape === "cylindrical" ? 0.3 : 1)] },
    { part: "frame", kind: "bar", c: [hw / 2 - t / 4, 0, 0], s: [t / 2, hh, D * (shape === "cylindrical" ? 0.3 : 1)] },
    { part: "infill", kind: "glass", c: [0, 0, 0], s: [hw - t, hh - 2 * t, D * 0.8] },
  ];
  for (let i = 1; i <= slatCount; i++) els.push(bar("detail", 0, -hh / 2 + t + ((hh - 2 * t) * i) / (slatCount + 1), D * 0.5, hw - t, t * 0.35, t * 0.3));
  const beams: Beam[] = [{ y: -hh / 2, dir: -1, width: hw * 0.7, length: H * 0.9 }];
  if (beam === "up-down") beams.push({ y: hh / 2, dir: 1, width: hw * 0.7, length: H * 0.9 });
  return { els, leaves: [], beams, W, H: H + (H * 0.9) * 0.6, D };
}

export function buildModel(config: FamilyAnimation): Model {
  switch (config.family) {
    case "door": return door(config);
    case "railing": return railing(config);
    case "fence": return fence(config);
    case "lighting": return lighting(config);
  }
}

export function explodeOffset(config: FamilyAnimation, part: AnimationPart, explode: number): [number, number, number] {
  const k = (explode / 100) * config.explodeDistance * config.partOffsets[part];
  // Four deliberately distinct directions avoid the old stacking effect:
  // the frame recedes, infill moves left, detail moves up, and hardware moves right.
  const directions: Record<AnimationPart, [number, number, number]> = {
    frame: [-config.widthRatio * 0.18, -config.heightRatio * 0.08, -config.depthRatio * 0.3],
    infill: [-config.widthRatio * 0.22, 0, config.depthRatio * 0.18],
    detail: [0, config.heightRatio * 0.2, config.depthRatio * 0.22],
    hardware: [config.widthRatio * 0.22, -config.heightRatio * 0.12, -config.depthRatio * 0.08],
  };
  return directions[part].map((v) => v * k) as [number, number, number];
}
