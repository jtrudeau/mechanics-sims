// Shared canvas drawing utilities for mechanics simulations

// Fallback palette mapping for textbook scientific colors when CSS variables cannot be parsed directly in canvas
export const CSS_VAR_FALLBACKS: Record<string, string> = {
  '--color-force-app': '#1d4ed8',       // Royal Indigo
  '--color-friction': '#b91c1c',        // Deep Crimson
  '--color-normal': '#0f766e',          // Teal Forest
  '--color-gravity': '#581c87',         // Slate Royal Purple
  '--color-vel': '#047857',             // Emerald Green
  '--color-accel': '#5b21b6',           // Deep Violet
  '--color-accel-radial': '#9a3412',     // Ochre Orange
  '--color-accel-tangential': '#9f1239'  // Warm Vermillion
};

export const DARK_CSS_VAR_OVERRIDES: Record<string, string> = {
  '--color-force-app': '#7dd3fc',       // High-luminance sky cyan (11.8:1 on #0b0f17)
  '--color-friction': '#fda4af',        // Luminous coral-rose (9.6:1 on #0b0f17)
  '--color-normal': '#5eead4',          // Bright mint-teal (13.2:1 on #0b0f17)
  '--color-gravity': '#d8b4fe',         // Bright lavender-plum (10.6:1 on #0b0f17)
  '--color-vel': '#6ee7b7',             // Bright emerald (12.9:1 on #0b0f17)
  '--color-accel': '#fbbf24',           // Luminous amber-gold, distinct from gravity (12.2:1)
  '--color-accel-radial': '#fdba74',    // Bright apricot-orange (11.4:1)
  '--color-accel-tangential': '#f9a8d4' // Bright rose-magenta (10.5:1)
};

export interface CanvasTheme {
  isDark: boolean;
  paper: string;
  gridMajor: string;
  gridMinor: string;
  halo: string;
  ink: string;
  inkMuted: string;
  axis: string;
  zeroLine: string;
  surfaceFill: string;
  surfaceStroke: string;
  hatch: string;
  badgeBg: string;
  badgeBorder: string;
}

/**
 * Returns explicit hex colors for Canvas 2D rendering in light or dark mode.
 * Never pass CSS `light-dark(...)` strings directly to Canvas 2D fillStyle/strokeStyle.
 */
export function getCanvasTheme(): CanvasTheme {
  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme === 'dark';

  if (isDark) {
    return {
      isDark: true,
      paper: '#0b0f17',
      gridMajor: '#1e293b',
      gridMinor: '#131b29',
      halo: '#0b0f17',
      ink: '#f8fafc',
      inkMuted: '#cbd5e1',
      axis: '#94a3b8',
      zeroLine: '#475569',
      surfaceFill: '#1e293b',
      surfaceStroke: '#cbd5e1',
      hatch: '#475569',
      badgeBg: '#1e293b',
      badgeBorder: '#64748b',
    };
  }

  return {
    isDark: false,
    paper: '#fcfcfd',
    gridMajor: '#dfe5ec',
    gridMinor: '#eff2f6',
    halo: '#fcfcfd',
    ink: '#0f172a',
    inkMuted: '#475569',
    axis: '#94a3b8',
    zeroLine: '#cbd5e1',
    surfaceFill: '#f1f5f9',
    surfaceStroke: '#64748b',
    hatch: '#cbd5e1',
    badgeBg: '#f6f8fa',
    badgeBorder: '#cbd5e1',
  };
}

// Resolves a CSS variable color string like 'var(--color-gravity)' to its actual hex/rgb value.
// When adaptDark is false (light-paper canvas), always keep dark-ink fallbacks even if UI is in dark mode.
export function resolveColor(color: string, adaptDark = false): string {
  if (!color) return color;
  if (color.startsWith('var(')) {
    const match = color.match(/var\(([^)]+)\)/);
    if (match) {
      const varName = match[1].split(',')[0].trim();
      const uiDark =
        typeof document !== 'undefined' &&
        document.documentElement.dataset.theme === 'dark';
      if (uiDark) {
        if (adaptDark && DARK_CSS_VAR_OVERRIDES[varName]) {
          return DARK_CSS_VAR_OVERRIDES[varName];
        }
        if (!adaptDark && CSS_VAR_FALLBACKS[varName]) {
          return CSS_VAR_FALLBACKS[varName];
        }
      }
      if (typeof window !== 'undefined' && window.getComputedStyle) {
        const val = window.getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
        if (val && !val.startsWith('light-dark(')) return val;
      }
      return CSS_VAR_FALLBACKS[varName] || '#000000';
    }
  }
  return color;
}

// Proportional & crisp vector arrow drawing
export function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  ang: number,
  color: string,
  lineWidth: number = 4.5,
  halo?: boolean | string
) {
  const absLen = Math.abs(len);
  if (absLen < 1) return { hx: x, hy: y }; // Ignore negligible length vectors

  const resolvedColor = resolveColor(color);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);

  // Calculate dynamic arrowhead size
  // Shrinks for small vectors so the head never dominates or overflows the shaft
  const headLen = Math.min(absLen * 0.4, Math.max(10, lineWidth * 3.0));
  const headHalfWidth = headLen * 0.6;
  const direction = len >= 0 ? 1 : -1;
  const shaftEnd = len - direction * headLen;

  if (halo) {
    const haloColor = typeof halo === 'string' ? resolveColor(halo) : '#ffffff';
    const haloLineWidth = lineWidth + 2.5;
    ctx.save();
    ctx.strokeStyle = haloColor;
    ctx.fillStyle = haloColor;
    ctx.lineWidth = haloLineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(shaftEnd, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(len + direction * 1.5, 0);
    ctx.lineTo(len - direction * (headLen + 1), -(headHalfWidth + 1.5));
    ctx.lineTo(len - direction * (headLen + 1), (headHalfWidth + 1.5));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = resolvedColor;
  ctx.fillStyle = resolvedColor;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  
  // Draw shaft line (stops exactly where the head begins)
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(shaftEnd, 0);
  ctx.stroke();
  
  // Draw sharp, filled arrowhead
  ctx.beginPath();
  ctx.moveTo(len, 0);
  ctx.lineTo(len - direction * headLen, -headHalfWidth);
  ctx.lineTo(len - direction * headLen, headHalfWidth);
  ctx.closePath();
  ctx.fill();
  
  ctx.restore();
  
  return {
    hx: x + len * Math.cos(ang),
    hy: y + len * Math.sin(ang)
  };
}

export function drawLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  text: string,
  offset: number = 18,
  color: string = '#0f172a'
) {
  const resolvedColor = resolveColor(color);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = resolvedColor;
  ctx.font = 'italic 18px "KaTeX_Math", "KaTeX_Main", serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  
  ctx.fillText(text, nx * offset, ny * offset);
  ctx.restore();
}

// Device pixel ratio scaling for crisp canvas on Retina/high-res screens
export function scaleCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Scale drawing sizes with canvas min-dimension. 1 at ~420px, up to 1.5 when the stage is large. */
export function sceneScale(width: number, height: number) {
  const m = Math.min(width, height);
  return Math.min(1.7, Math.max(1, m / 420));
}

/** Size a canvas to its parent stage and return CSS-pixel dimensions plus a scene scale. */
export function fitStage(canvas: HTMLCanvasElement, fallbackH = 420) {
  const parent = canvas.parentElement;
  const w = Math.max(1, Math.round(parent?.clientWidth || 640));
  const h = Math.max(1, Math.round(parent?.clientHeight || fallbackH));
  const ctx = scaleCanvas(canvas, w, h);
  return { ctx, w, h, s: sceneScale(w, h) };
}

// ─── Mixed-font math label helper ─────────────────────────────────────────────
// Renders label segments with alternating italic math / upright unit fonts,
// and supports vector arrows over text and subscript positioning.
// E.g.  [{text:'F', italic:true, vector:true}, {text:'app', italic:false, subscript:true}]  → "F⃗_app"
export type TextSeg = { 
  text: string; 
  italic?: boolean; 
  vector?: boolean;      // Draws a proportional LaTeX harpoon accent above the glyph
  subscript?: boolean;   // Smaller downward-offset math subscript
  superscript?: boolean; // Smaller upward-offset math superscript
  sans?: boolean;        // Explicit UI prose opt-in; default upright uses KaTeX_Main serif
};

export interface Box2D {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MixedTextMetrics {
  width: number;
  ascent: number;
  descent: number;
}

function segFontSpec(seg: TextSeg, fontSize: number): { font: string; size: number } {
  const isScript = Boolean(seg.subscript || seg.superscript);
  const size = isScript ? Math.max(9.5, fontSize * 0.74) : fontSize;
  if (seg.italic) {
    return {
      font: `italic ${size}px "KaTeX_Math", "STIX Two Text", "Times New Roman", serif`,
      size,
    };
  }
  if (seg.sans) {
    return {
      font: `500 ${size}px "Inter", system-ui, -apple-system, sans-serif`,
      size,
    };
  }
  return {
    font: `${size}px "KaTeX_Main", "STIX Two Text", "Times New Roman", serif`,
    size,
  };
}

export function measureMixedText(
  ctx: CanvasRenderingContext2D,
  segments: TextSeg[],
  fontSize = 16,
): MixedTextMetrics {
  ctx.save();
  let width = 0;
  let hasVec = false;
  let hasSub = false;
  let hasSup = false;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const { font, size } = segFontSpec(seg, fontSize);
    ctx.font = font;
    const w = ctx.measureText(seg.text).width;
    // Small italic slant overhang pad when followed by non-italic or vector end
    const overhang = seg.italic ? size * 0.06 : 0;
    width += w + overhang;
    if (seg.vector) hasVec = true;
    if (seg.subscript) hasSub = true;
    if (seg.superscript) hasSup = true;
  }
  ctx.restore();

  const ascent = fontSize * (0.52 + (hasVec ? 0.34 : 0) + (hasSup ? 0.24 : 0));
  const descent = fontSize * (0.48 + (hasSub ? 0.26 : 0));
  return { width, ascent, descent };
}

export function mixedTextBounds(
  x: number,
  y: number,
  align: CanvasTextAlign,
  baseline: CanvasTextBaseline,
  metrics: MixedTextMetrics,
): Box2D {
  let left = x;
  if (align === 'center') left = x - metrics.width / 2;
  else if (align === 'right') left = x - metrics.width;

  let top = y - metrics.ascent;
  let bottom = y + metrics.descent;
  if (baseline === 'top' || baseline === 'hanging') {
    top = y - (metrics.ascent - metrics.descent) * 0.25;
    bottom = top + metrics.ascent + metrics.descent;
  } else if (baseline === 'bottom' || baseline === 'alphabetic' || baseline === 'ideographic') {
    bottom = y + Math.max(0, metrics.descent - metrics.ascent * 0.35);
    top = bottom - (metrics.ascent + metrics.descent);
  }

  return { left, top, right: left + metrics.width, bottom };
}

/**
 * Anchor a vector label just past an arrow tip.
 * Axis choice follows canvas_vector_guide.md §4; diagonal arrows use the larger component.
 * Canvas y grows downward, so a positive sine is a downward arrow.
 */
export function placeTipLabel(
  tipX: number,
  tipY: number,
  angle: number,
  gap: number,
): { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = tipX + gap * c;
  const y = tipY + gap * s;
  if (Math.abs(c) >= Math.abs(s)) {
    return { x, y, align: c >= 0 ? 'left' : 'right', baseline: 'middle' };
  }
  return { x, y, align: 'center', baseline: s >= 0 ? 'top' : 'bottom' };
}

/**
 * Same tip rule as placeTipLabel, but a short arrow cannot leave the label on the body.
 * minReach is the smallest distance from origin to the label's near edge.
 * perp shifts the label along the arrow normal so parallel arrows stay in separate lanes.
 */
export function placeLabelBeyond(
  originX: number,
  originY: number,
  tipX: number,
  tipY: number,
  angle: number,
  gap: number,
  minReach: number,
  perp = 0,
): { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline } {
  const reach = Math.hypot(tipX - originX, tipY - originY);
  const dist = Math.max(reach + gap, minReach);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return placeTipLabel(
    originX + dist * Math.cos(angle) + perp * nx,
    originY + dist * Math.sin(angle) + perp * ny,
    angle,
    0,
  );
}

/**
 * Park a label beside an arrow shaft. The glyph grows along the normal,
 * so a short inward arrow does not run the symbol into the center of the figure.
 * lane is a signed pixel offset; positive and negative lanes sit on opposite sides.
 */
export function placeLabelBeside(
  originX: number,
  originY: number,
  tipX: number,
  tipY: number,
  angle: number,
  minReach: number,
  lane: number,
): { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline } {
  const reach = Math.hypot(tipX - originX, tipY - originY);
  const dist = Math.max(reach, minReach);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const side = Math.atan2(lane >= 0 ? ny : -ny, lane >= 0 ? nx : -nx);
  return placeTipLabel(
    originX + dist * Math.cos(angle) + lane * nx,
    originY + dist * Math.sin(angle) + lane * ny,
    side,
    0,
  );
}

export function drawMixedText(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  segments: TextSeg[],
  opts: {
    fontSize?: number;
    color?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    halo?: boolean | string;
    haloWidth?: number;
    adaptDark?: boolean;
  } = {}
) {
  const {
    fontSize = 16,
    color = '#334155',
    align = 'left',
    baseline = 'middle',
    halo = false,
    haloWidth = 3.8,
    adaptDark = false,
  } = opts;
  const resolvedColor = resolveColor(color, adaptDark);
  const haloColor =
    typeof halo === 'string'
      ? resolveColor(halo, adaptDark)
      : adaptDark
        ? getCanvasTheme().halo
        : '#ffffff';

  ctx.save();
  ctx.fillStyle = resolvedColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = baseline;

  // Measure total width including slight italic slant overhang
  let totalW = 0;
  for (const seg of segments) {
    const { font, size } = segFontSpec(seg, fontSize);
    ctx.font = font;
    totalW += ctx.measureText(seg.text).width + (seg.italic ? size * 0.05 : 0);
  }

  let startX = x;
  if (align === 'center') startX = x - totalW / 2;
  else if (align === 'right') startX = x - totalW;

  let curX = startX;
  for (const seg of segments) {
    const { font, size: curFontSize } = segFontSpec(seg, fontSize);
    ctx.font = font;

    // Subscript / superscript vertical offsets matched to KaTeX ratios
    let curY = y;
    if (seg.subscript) curY = y + fontSize * 0.25;
    else if (seg.superscript) curY = y - fontSize * 0.34;

    if (halo) {
      ctx.save();
      ctx.strokeStyle = haloColor;
      ctx.lineWidth = haloWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeText(seg.text, curX, curY);
      ctx.restore();
    }
    ctx.fillText(seg.text, curX, curY);

    const textWidth = ctx.measureText(seg.text).width;

    // Draw proportional LaTeX harpoon vector accent above the character
    if (seg.vector) {
      const refY = seg.subscript || seg.superscript ? curY : y;
      let arrowY = refY - curFontSize * 0.5;
      if (baseline === 'middle') {
        arrowY = refY - curFontSize * 0.66;
      } else if (baseline === 'bottom' || baseline === 'alphabetic') {
        arrowY = refY - curFontSize * 1.06;
      } else if (baseline === 'top') {
        arrowY = refY - curFontSize * 0.2;
      }

      const arrowW = Math.max(8.5, textWidth * 0.74);
      let arrowX = curX + (textWidth - arrowW) / 2;
      if (seg.italic) {
        arrowX += curFontSize * 0.14;
      }
      const vecStroke = Math.max(1.15, curFontSize * 0.072);

      if (halo) {
        ctx.save();
        ctx.strokeStyle = haloColor;
        ctx.lineWidth = haloWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(arrowX, arrowY);
        ctx.lineTo(arrowX + arrowW, arrowY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(arrowX + arrowW - curFontSize * 0.19, arrowY - curFontSize * 0.14);
        ctx.lineTo(arrowX + arrowW, arrowY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = resolvedColor;
      ctx.lineWidth = vecStroke;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Shaft
      ctx.beginPath();
      ctx.moveTo(arrowX, arrowY);
      ctx.lineTo(arrowX + arrowW, arrowY);
      ctx.stroke();

      // Head (LaTeX open harpoon - single upper barb)
      ctx.beginPath();
      ctx.moveTo(arrowX + arrowW - curFontSize * 0.19, arrowY - curFontSize * 0.14);
      ctx.lineTo(arrowX + arrowW, arrowY);
      ctx.stroke();

      ctx.restore();
    }

    curX += textWidth + (seg.italic ? curFontSize * 0.05 : 0);
  }

  ctx.restore();
  return totalW;
}

/**
 * Draw a math-typeset label whose center follows a C^∞ smooth offset from (anchorX, anchorY)
 * along direction (dirX, dirY), with an optional perpendicular nudge (normalX, normalY).
 * Uses fixed center/middle alignment so continuously rotating vectors never jump across quadrants.
 */
export function drawSmoothLabel(
  ctx: CanvasRenderingContext2D,
  segments: TextSeg[],
  opts: {
    anchorX: number;
    anchorY: number;
    dirX: number;
    dirY: number;
    gap?: number;
    normalX?: number;
    normalY?: number;
    normalShift?: number;
    fontSize?: number;
    color?: string;
    halo?: boolean | string;
    adaptDark?: boolean;
  }
) {
  const {
    anchorX,
    anchorY,
    dirX,
    dirY,
    gap = 9,
    normalX = 0,
    normalY = 0,
    normalShift = 0,
    fontSize = 16,
    color = '#0f172a',
    halo = true,
    adaptDark = false,
  } = opts;

  const dNorm = Math.hypot(dirX, dirY);
  const ux = dNorm > 1e-5 ? dirX / dNorm : 1;
  const uy = dNorm > 1e-5 ? dirY / dNorm : 0;

  const metrics = measureMixedText(ctx, segments, fontSize);
  const hw = metrics.width * 0.5;
  const hh = (metrics.ascent + metrics.descent) * 0.5;
  const clearance = gap + Math.hypot(hw * ux, hh * uy);

  const cx = anchorX + ux * clearance + normalX * normalShift;
  const cy = anchorY + uy * clearance + normalY * normalShift;

  drawMixedText(ctx, cx, cy, segments, {
    fontSize,
    color,
    align: 'center',
    baseline: 'middle',
    halo,
    adaptDark,
  });
}

// ─── Obstacle-Aware Anti-Cramping Scene Layout Solver ─────────────────────────
// Prevents vector labels, parameter symbols, shafts, bodies, pulleys, and borders
// from colliding or crowding one another across dynamic parameter changes.

interface SegmentObstacle {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
}

function boxOverlapArea(a: Box2D, b: Box2D): number {
  const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return dx > 0 && dy > 0 ? dx * dy : 0;
}

function pointToSegmentDistSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const qx = x1 + t * vx;
  const qy = y1 + t * vy;
  return (px - qx) * (px - qx) + (py - qy) * (py - qy);
}

function boxIntersectsSegment(box: Box2D, seg: SegmentObstacle): boolean {
  const pad = seg.halfWidth;
  const expanded: Box2D = {
    left: box.left - pad,
    top: box.top - pad,
    right: box.right + pad,
    bottom: box.bottom + pad,
  };
  if (
    Math.max(seg.x1, seg.x2) < expanded.left ||
    Math.min(seg.x1, seg.x2) > expanded.right ||
    Math.max(seg.y1, seg.y2) < expanded.top ||
    Math.min(seg.y1, seg.y2) > expanded.bottom
  ) {
    return false;
  }
  // Sample points along segment for fast, exact-enough rectangle hit check
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const sx = seg.x1 + u * (seg.x2 - seg.x1);
    const sy = seg.y1 + u * (seg.y2 - seg.y1);
    if (sx >= expanded.left && sx <= expanded.right && sy >= expanded.top && sy <= expanded.bottom) {
      return true;
    }
  }
  // Also check box center distance to long segments
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const halfDiag = Math.hypot(box.right - box.left, box.bottom - box.top) * 0.35 + pad;
  return pointToSegmentDistSq(cx, cy, seg.x1, seg.y1, seg.x2, seg.y2) < halfDiag * halfDiag * 0.45;
}

export interface VectorLabelPlacementOpts {
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  angle: number;
  fontSize?: number;
  color?: string;
  halo?: boolean | string;
  adaptDark?: boolean;
  gap?: number;
  minReach?: number;
  preferredSide?: 1 | -1; // +1 or -1 normal preference when stepping beside shaft
}

export interface SideLabelPlacementOpts {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  outwardNormal?: { x: number; y: number };
  fontSize?: number;
  color?: string;
  halo?: boolean | string;
  adaptDark?: boolean;
  gap?: number;
}

export interface SceneLayout {
  addBox: (left: number, top: number, width: number, height: number, pad?: number) => void;
  addCircle: (cx: number, cy: number, radius: number, pad?: number) => void;
  addSegment: (x1: number, y1: number, x2: number, y2: number, halfWidth?: number) => void;
  placeVectorLabel: (
    ctx: CanvasRenderingContext2D,
    segments: TextSeg[],
    opts: VectorLabelPlacementOpts,
  ) => { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline; box: Box2D };
  placeSideLabel: (
    ctx: CanvasRenderingContext2D,
    segments: TextSeg[],
    opts: SideLabelPlacementOpts,
  ) => { x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline; box: Box2D };
  drawVectorWithLabel: (
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      len: number;
      angle: number;
      color: string;
      label: TextSeg[];
      lineWidth?: number;
      fontSize?: number;
      halo?: boolean | string;
      adaptDark?: boolean;
      gap?: number;
      minReach?: number;
      preferredSide?: 1 | -1;
    },
  ) => { hx: number; hy: number; labelBox: Box2D | null };
}

export function createSceneLayout(width: number, height: number, margin = 10): SceneLayout {
  const boxes: Box2D[] = [];
  const segments: SegmentObstacle[] = [];

  const addBox = (left: number, top: number, w: number, h: number, pad = 4) => {
    boxes.push({
      left: left - pad,
      top: top - pad,
      right: left + w + pad,
      bottom: top + h + pad,
    });
  };

  const addCircle = (cx: number, cy: number, radius: number, pad = 4) => {
    const r = radius + pad;
    boxes.push({ left: cx - r, top: cy - r, right: cx + r, bottom: cy + r });
  };

  const addSegment = (x1: number, y1: number, x2: number, y2: number, halfWidth = 5) => {
    segments.push({ x1, y1, x2, y2, halfWidth });
  };

  const scoreCandidate = (box: Box2D, rank: number): number => {
    let penalty = rank * 3.5;

    // Keep strictly inside canvas margin
    const outL = Math.max(0, margin - box.left);
    const outT = Math.max(0, margin - box.top);
    const outR = Math.max(0, box.right - (width - margin));
    const outB = Math.max(0, box.bottom - (height - margin));
    const outSum = outL + outT + outR + outB;
    if (outSum > 0) {
      penalty += 5000 + outSum * 120;
    }

    for (const obs of boxes) {
      const area = boxOverlapArea(box, obs);
      if (area > 0) {
        penalty += 600 + area * 12;
      }
    }

    for (const seg of segments) {
      if (boxIntersectsSegment(box, seg)) {
        penalty += 420;
      }
    }

    return penalty;
  };

  const placeVectorLabel: SceneLayout['placeVectorLabel'] = (ctx, textSegs, opts) => {
    const {
      originX,
      originY,
      tipX,
      tipY,
      angle,
      fontSize = 17,
      color = '#0f172a',
      halo = true,
      adaptDark = false,
      gap = 12,
      minReach = 28,
      preferredSide = 1,
    } = opts;

    const metrics = measureMixedText(ctx, textSegs, fontSize);
    const reach = Math.hypot(tipX - originX, tipY - originY);
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const s1 = preferredSide;
    const s2 = -preferredSide;

    const candidates: Array<{ x: number; y: number; align: CanvasTextAlign; baseline: CanvasTextBaseline }> = [
      // 1. Clean textbook placement right past the arrow tip
      placeLabelBeyond(originX, originY, tipX, tipY, angle, gap, minReach, 0),
      // 2. Near tip, stepped onto preferred normal lane
      placeLabelBeside(originX, originY, tipX, tipY, angle, Math.max(minReach * 0.85, reach * 0.82), s1 * (gap + 4)),
      // 3. Near tip, opposite normal lane
      placeLabelBeside(originX, originY, tipX, tipY, angle, Math.max(minReach * 0.85, reach * 0.82), s2 * (gap + 4)),
      // 4. Mid-shaft normal lanes (ideal when tip approaches a pulley, wall, or border)
      placeLabelBeside(originX, originY, originX + reach * 0.55 * ux, originY + reach * 0.55 * uy, angle, Math.max(18, reach * 0.52), s1 * (gap + 6)),
      placeLabelBeside(originX, originY, originX + reach * 0.55 * ux, originY + reach * 0.55 * uy, angle, Math.max(18, reach * 0.52), s2 * (gap + 6)),
      // 5. Further beyond tip or wider normal lane for parallel vector bundles
      placeLabelBeyond(originX, originY, tipX, tipY, angle, gap + 14, minReach + 12, s1 * 14),
      placeLabelBeyond(originX, originY, tipX, tipY, angle, gap + 14, minReach + 12, s2 * 14),
      placeLabelBeside(originX, originY, tipX, tipY, angle, Math.max(minReach, reach * 0.72), s1 * (gap + 16)),
      placeLabelBeside(originX, originY, tipX, tipY, angle, Math.max(minReach, reach * 0.72), s2 * (gap + 16)),
    ];

    let best = candidates[0];
    let bestBox = mixedTextBounds(best.x, best.y, best.align, best.baseline, metrics);
    let bestScore = scoreCandidate(bestBox, 0);

    for (let i = 1; i < candidates.length; i++) {
      if (bestScore <= 4) break; // Candidate 0 is already completely unobstructed
      const cand = candidates[i];
      const cBox = mixedTextBounds(cand.x, cand.y, cand.align, cand.baseline, metrics);
      const sc = scoreCandidate(cBox, i);
      if (sc < bestScore) {
        best = cand;
        bestBox = cBox;
        bestScore = sc;
      }
    }

    // Clamp final box softly into viewport if every candidate touched an edge
    let dx = 0;
    let dy = 0;
    if (bestBox.left < margin) dx = margin - bestBox.left;
    else if (bestBox.right > width - margin) dx = width - margin - bestBox.right;
    if (bestBox.top < margin) dy = margin - bestBox.top;
    else if (bestBox.bottom > height - margin) dy = height - margin - bestBox.bottom;

    const finalX = best.x + dx;
    const finalY = best.y + dy;
    const finalBox: Box2D = {
      left: bestBox.left + dx,
      top: bestBox.top + dy,
      right: bestBox.right + dx,
      bottom: bestBox.bottom + dy,
    };

    // Reserve placed label space with breathing pad so subsequent labels never crowd it
    boxes.push({
      left: finalBox.left - 5,
      top: finalBox.top - 4,
      right: finalBox.right + 5,
      bottom: finalBox.bottom + 4,
    });

    drawMixedText(ctx, finalX, finalY, textSegs, {
      fontSize,
      color,
      align: best.align,
      baseline: best.baseline,
      halo,
      adaptDark,
    });

    return { x: finalX, y: finalY, align: best.align, baseline: best.baseline, box: finalBox };
  };

  const drawVectorWithLabel: SceneLayout['drawVectorWithLabel'] = (ctx, opts) => {
    const {
      x,
      y,
      len,
      angle,
      color,
      label,
      lineWidth = 4.5,
      fontSize = 17,
      halo = true,
      adaptDark = false,
      gap = 12,
      minReach = 28,
      preferredSide = 1,
    } = opts;

    if (Math.abs(len) < 1) {
      return { hx: x, hy: y, labelBox: null };
    }

    const resolved = resolveColor(color, adaptDark);
    const resolvedHalo =
      typeof halo === 'string'
        ? resolveColor(halo, adaptDark)
        : halo
          ? adaptDark
            ? getCanvasTheme().halo
            : '#ffffff'
          : false;

    const tip = drawArrow(ctx, x, y, len, angle, resolved, lineWidth, resolvedHalo);
    const actualAngle = len >= 0 ? angle : angle + Math.PI;
    addSegment(x, y, tip.hx, tip.hy, lineWidth * 0.9 + 3);

    const placed = placeVectorLabel(ctx, label, {
      originX: x,
      originY: y,
      tipX: tip.hx,
      tipY: tip.hy,
      angle: actualAngle,
      fontSize,
      color: resolved,
      halo: resolvedHalo,
      adaptDark,
      gap,
      minReach,
      preferredSide,
    });

    return { hx: tip.hx, hy: tip.hy, labelBox: placed.box };
  };

  const placeSideLabel: SceneLayout['placeSideLabel'] = (ctx, textSegs, opts) => {
    const {
      x1,
      y1,
      x2,
      y2,
      outwardNormal,
      fontSize = 14,
      color = '#0f172a',
      halo = true,
      adaptDark = false,
      gap = 8,
    } = opts;

    const metrics = measureMixedText(ctx, textSegs, fontSize);
    const dxSeg = x2 - x1;
    const dySeg = y2 - y1;
    const segLen = Math.hypot(dxSeg, dySeg);
    const tx = segLen > 1e-4 ? dxSeg / segLen : 1;
    const ty = segLen > 1e-4 ? dySeg / segLen : 0;
    let nx = -ty;
    let ny = tx;
    if (outwardNormal && nx * outwardNormal.x + ny * outwardNormal.y < 0) {
      nx = -nx;
      ny = -ny;
    }

    const buildCand = (u: number, signedDist: number) => {
      const ax = x1 + u * dxSeg;
      const ay = y1 + u * dySeg;
      const ox = signedDist >= 0 ? nx : -nx;
      const oy = signedDist >= 0 ? ny : -ny;
      const d = Math.abs(signedDist);
      const px = ax + ox * d;
      const py = ay + oy * d;
      const align: CanvasTextAlign = ox > 0.38 ? 'left' : ox < -0.38 ? 'right' : 'center';
      const baseline: CanvasTextBaseline = oy > 0.38 ? 'top' : oy < -0.38 ? 'bottom' : 'middle';
      return { x: px, y: py, align, baseline };
    };

    const candidates = [
      buildCand(0.58, gap),
      buildCand(0.42, gap),
      buildCand(0.72, gap),
      buildCand(0.58, gap + 10),
      buildCand(0.42, gap + 10),
      buildCand(0.62, -gap),
      buildCand(0.45, -gap),
      buildCand(0.74, -gap),
      buildCand(0.58, gap + 20),
      buildCand(0.62, -(gap + 10)),
    ];

    let best = candidates[0];
    let bestBox = mixedTextBounds(best.x, best.y, best.align, best.baseline, metrics);
    let bestScore = scoreCandidate(bestBox, 0);

    for (let i = 1; i < candidates.length; i++) {
      if (bestScore <= 4) break;
      const cand = candidates[i];
      const cBox = mixedTextBounds(cand.x, cand.y, cand.align, cand.baseline, metrics);
      const sc = scoreCandidate(cBox, i);
      if (sc < bestScore) {
        best = cand;
        bestBox = cBox;
        bestScore = sc;
      }
    }

    let dx = 0;
    let dy = 0;
    if (bestBox.left < margin) dx = margin - bestBox.left;
    else if (bestBox.right > width - margin) dx = width - margin - bestBox.right;
    if (bestBox.top < margin) dy = margin - bestBox.top;
    else if (bestBox.bottom > height - margin) dy = height - margin - bestBox.bottom;

    const finalX = best.x + dx;
    const finalY = best.y + dy;
    const finalBox: Box2D = {
      left: bestBox.left + dx,
      top: bestBox.top + dy,
      right: bestBox.right + dx,
      bottom: bestBox.bottom + dy,
    };

    boxes.push({
      left: finalBox.left - 4,
      top: finalBox.top - 3,
      right: finalBox.right + 4,
      bottom: finalBox.bottom + 3,
    });

    drawMixedText(ctx, finalX, finalY, textSegs, {
      fontSize,
      color,
      align: best.align,
      baseline: best.baseline,
      halo,
      adaptDark,
    });

    return { x: finalX, y: finalY, align: best.align, baseline: best.baseline, box: finalBox };
  };

  return { addBox, addCircle, addSegment, placeVectorLabel, placeSideLabel, drawVectorWithLabel };
}

// ─── Textbook Graph/Ledger Grid Helper ─────────────────────────────────────────
// Renders a high-quality grid paper coordinate system as background
export function drawCoordinateGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: {
    gridSize?: number;
    subdivisions?: number;
    gridColor?: string;
    subdivisionColor?: string;
    backgroundColor?: string;
  } = {}
) {
  const {
    gridSize = 40,
    subdivisions = 4,
    gridColor = '#e2e8f0',
    subdivisionColor = '#f1f5f9',
    backgroundColor = '#ffffff'
  } = opts;

  ctx.save();

  // Background base
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);

  const subGridSize = gridSize / subdivisions;

  // 1. Draw sub-grid lines (very thin, subtle)
  ctx.strokeStyle = subdivisionColor;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let gx = subGridSize; gx < width; gx += subGridSize) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = subGridSize; gy < height; gy += subGridSize) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  // 2. Draw major grid lines (slightly thicker, stronger color)
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = gridSize; gx < width; gx += gridSize) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = gridSize; gy < height; gy += gridSize) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  ctx.restore();
}

// ─── Motion graph (x–t, v–t, a–t and rotational analogues) ───────────────────

export type MotionSample = { t: number; y: number };

export type MotionGraphBox = { x: number; y: number; w: number; h: number };

export type MotionGraphResult = {
  mapT: (t: number) => number;
  mapY: (y: number) => number;
  tMin: number;
  tMax: number;
  yMin: number;
  yMax: number;
  /** Signed trapezoid area of the series between fillFrom and fillTo, if those were set. */
  shadedArea: number | null;
};

function niceRange(min: number, max: number, padFrac = 0.14) {
  let lo = min;
  let hi = max;
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo < 1e-9) {
    const mid = Number.isFinite(lo) ? lo : 0;
    lo = mid - 1;
    hi = mid + 1;
  }
  const span = hi - lo;
  lo -= span * padFrac;
  hi += span * padFrac;
  if (lo < 0 && hi > 0) {
    // Keep zero visible when the data straddles it.
    return { lo, hi };
  }
  return { lo, hi };
}

function trapArea(samples: MotionSample[], tA: number, tB: number) {
  if (samples.length < 2) return 0;
  const a = Math.min(tA, tB);
  const b = Math.max(tA, tB);
  let area = 0;
  for (let i = 1; i < samples.length; i++) {
    const t0 = samples[i - 1].t;
    const t1 = samples[i].t;
    const y0 = samples[i - 1].y;
    const y1 = samples[i].y;
    if (t1 <= a || t0 >= b) continue;
    const u0 = Math.max(t0, a);
    const u1 = Math.min(t1, b);
    if (u1 <= u0) continue;
    const f0 = t1 === t0 ? y0 : y0 + ((y1 - y0) * (u0 - t0)) / (t1 - t0);
    const f1 = t1 === t0 ? y1 : y0 + ((y1 - y0) * (u1 - t0)) / (t1 - t0);
    area += 0.5 * (f0 + f1) * (u1 - u0);
  }
  return area;
}

function interpY(samples: MotionSample[], t: number) {
  if (samples.length === 0) return 0;
  if (t <= samples[0].t) return samples[0].y;
  const last = samples[samples.length - 1];
  if (t >= last.t) return last.y;
  for (let i = 1; i < samples.length; i++) {
    if (t <= samples[i].t) {
      const t0 = samples[i - 1].t;
      const t1 = samples[i].t;
      const y0 = samples[i - 1].y;
      const y1 = samples[i].y;
      const u = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
      return y0 + u * (y1 - y0);
    }
  }
  return last.y;
}

/**
 * Draw one kinematics-style graph in a box: series, axes, optional cursor,
 * slope secant, and signed area shading. Used by the graphical-analysis sims
 * and as a compact strip under circular / rotational canvases.
 */
export function drawMotionGraph(
  ctx: CanvasRenderingContext2D,
  box: MotionGraphBox,
  samples: MotionSample[],
  opts: {
    yLabel: TextSeg[];
    xLabel?: TextSeg[];
    color?: string;
    tMin?: number;
    tMax?: number;
    yMin?: number;
    yMax?: number;
    tCursor?: number;
    fillFrom?: number;
    fillTo?: number;
    fillColor?: string;
    slopeFrom?: number;
    slopeTo?: number;
    showXAxis?: boolean;
    tickCount?: number;
  } = { yLabel: [{ text: 'y' }] }
): MotionGraphResult {
  const padL = 58;
  const padR = 14;
  const padT = 12;
  const padB = opts.xLabel ? 34 : 16;
  const plotX = box.x + padL;
  const plotY = box.y + padT;
  const plotW = Math.max(20, box.w - padL - padR);
  const plotH = Math.max(20, box.h - padT - padB);

  const tMin = opts.tMin ?? (samples[0]?.t ?? 0);
  const tMax = opts.tMax ?? (samples[samples.length - 1]?.t ?? 1);
  const tSpan = Math.max(1e-6, tMax - tMin);

  let yLo = opts.yMin;
  let yHi = opts.yMax;
  if (yLo == null || yHi == null) {
    let mn = 0;
    let mx = 0;
    if (samples.length) {
      mn = samples[0].y;
      mx = samples[0].y;
      for (const s of samples) {
        if (s.y < mn) mn = s.y;
        if (s.y > mx) mx = s.y;
      }
    }
    // Always include y = 0 when shading signed definite integrals or plotting constant functions
    if ((opts.fillFrom != null && opts.fillTo != null) || Math.abs(mx - mn) < 1e-6) {
      mn = Math.min(mn, 0);
      mx = Math.max(mx, 0);
    }
    const ranged = niceRange(mn, mx);
    yLo = yLo ?? ranged.lo;
    yHi = yHi ?? ranged.hi;
  }
  const ySpan = Math.max(1e-6, yHi - yLo);

  const mapT = (t: number) => plotX + ((t - tMin) / tSpan) * plotW;
  const mapY = (y: number) => plotY + plotH - ((y - yLo) / ySpan) * plotH;
  const theme = getCanvasTheme();

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  ctx.fillStyle = theme.paper;
  ctx.fillRect(box.x, box.y, box.w, box.h);

  ctx.strokeStyle = theme.gridMajor;
  ctx.lineWidth = 1;
  const ticks = opts.tickCount ?? 4;
  ctx.beginPath();
  for (let i = 0; i <= ticks; i++) {
    const ty = plotY + (i / ticks) * plotH;
    ctx.moveTo(plotX, ty);
    ctx.lineTo(plotX + plotW, ty);
  }
  const tTicks = Math.min(8, Math.max(3, Math.round(tSpan)));
  for (let i = 0; i <= tTicks; i++) {
    const tx = plotX + (i / tTicks) * plotW;
    ctx.moveTo(tx, plotY);
    ctx.lineTo(tx, plotY + plotH);
  }
  ctx.stroke();

  ctx.strokeStyle = theme.axis;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(plotX, plotY, plotW, plotH);

  if (yLo <= 0 && yHi >= 0) {
    ctx.strokeStyle = theme.zeroLine;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(plotX, mapY(0));
    ctx.lineTo(plotX + plotW, mapY(0));
    ctx.stroke();
  }

  let shadedArea: number | null = null;
  ctx.save();
  ctx.beginPath();
  ctx.rect(plotX, plotY, plotW, plotH);
  ctx.clip();

  if (opts.fillFrom != null && opts.fillTo != null && samples.length > 1) {
    const a = Math.min(opts.fillFrom, opts.fillTo);
    const b = Math.max(opts.fillFrom, opts.fillTo);
    shadedArea = trapArea(samples, a, b);
    const fill = opts.fillColor ?? (theme.isDark ? 'rgba(52, 211, 153, 0.22)' : 'rgba(5, 150, 105, 0.18)');
    ctx.fillStyle = fill;
    ctx.beginPath();
    const y0 = Math.max(plotY, Math.min(plotY + plotH, mapY(0)));
    let started = false;
    for (let i = 0; i < samples.length; i++) {
      const t = samples[i].t;
      if (t < a || t > b) continue;
      const px = mapT(t);
      const py = mapY(samples[i].y);
      if (!started) {
        ctx.moveTo(px, y0);
        ctx.lineTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    if (started) {
      ctx.lineTo(mapT(Math.min(b, samples[samples.length - 1].t)), y0);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (samples.length > 1) {
    ctx.strokeStyle = resolveColor(opts.color ?? theme.ink, true);
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    samples.forEach((s, i) => {
      const px = mapT(s.t);
      const py = mapY(s.y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  if (opts.slopeFrom != null && opts.slopeTo != null && samples.length > 1) {
    const t1 = opts.slopeFrom;
    const t2 = opts.slopeTo;
    const y1 = interpY(samples, t1);
    const y2 = interpY(samples, t2);
    const secColor = theme.isDark ? '#7dd3fc' : '#1d4ed8';
    ctx.strokeStyle = secColor;
    ctx.lineWidth = 1.9;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(mapT(t1), mapY(y1));
    ctx.lineTo(mapT(t2), mapY(y2));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = secColor;
    ctx.beginPath();
    ctx.arc(mapT(t1), mapY(y1), 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mapT(t2), mapY(y2), 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (opts.tCursor != null) {
    const tc = Math.min(tMax, Math.max(tMin, opts.tCursor));
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(mapT(tc), plotY);
    ctx.lineTo(mapT(tc), plotY + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    if (samples.length) {
      const yc = interpY(samples, tc);
      ctx.fillStyle = resolveColor(opts.color ?? theme.ink, true);
      ctx.beginPath();
      ctx.arc(mapT(tc), mapY(yc), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.paper;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  for (let i = 0; i <= ticks; i++) {
    const yVal = yHi - (i / ticks) * ySpan;
    drawMixedText(ctx, plotX - 8, mapY(yVal), [{ text: yVal.toFixed(Math.abs(yVal) >= 10 ? 0 : 1) }], {
      fontSize: 12.5,
      color: theme.inkMuted,
      align: 'right',
      baseline: 'middle',
      halo: theme.halo,
      adaptDark: true,
    });
  }

  ctx.save();
  ctx.translate(box.x + 16, plotY + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  drawMixedText(ctx, 0, 0, opts.yLabel, {
    fontSize: 13.5,
    color: theme.ink,
    align: 'center',
    baseline: 'middle',
    halo: theme.halo,
    adaptDark: true,
  });
  ctx.restore();

  if (opts.xLabel) {
    for (let i = 0; i <= tTicks; i++) {
      const tVal = tMin + (i / tTicks) * tSpan;
      drawMixedText(ctx, mapT(tVal), plotY + plotH + 13, [{ text: tVal.toFixed(tSpan > 8 ? 0 : 1) }], {
        fontSize: 12.5,
        color: theme.inkMuted,
        align: 'center',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      });
    }
    drawMixedText(ctx, plotX + plotW / 2, box.y + box.h - 3, opts.xLabel, {
      fontSize: 13.5,
      color: theme.ink,
      align: 'center',
      baseline: 'bottom',
      halo: theme.halo,
      adaptDark: true,
    });
  }

  ctx.restore();

  return { mapT, mapY, tMin, tMax, yMin: yLo, yMax: yHi, shadedArea };
}

export function sampleSeries(
  tMin: number,
  tMax: number,
  n: number,
  yOfT: (t: number) => number
): MotionSample[] {
  const samples: MotionSample[] = [];
  const steps = Math.max(2, n);
  for (let i = 0; i <= steps; i++) {
    const t = tMin + (i / steps) * (tMax - tMin);
    samples.push({ t, y: yOfT(t) });
  }
  return samples;
}

export { interpY as interpMotionY };

