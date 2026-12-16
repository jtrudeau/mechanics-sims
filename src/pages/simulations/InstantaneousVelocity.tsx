import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { InlineMath, BlockMath } from 'react-katex';
import {
  drawCoordinateGrid,
  drawMixedText,
  fitStage,
  getCanvasTheme,
  resolveColor,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type Params = {
  x0: number;
  v0: number;
  a: number;
  t1: number;
  dt: number;
  tMax: number;
};

const DEFAULT_PARAMS: Params = {
  x0: 0,
  v0: 2,
  a: 1,
  t1: 2.0,
  dt: 2.0,
  tMax: 8,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function sanitize(p: Params): Params {
  const tMax = clamp(p.tMax || 8, 2, 24);
  const dt = clamp(p.dt, 0.02, Math.max(0.5, tMax - 0.2));
  const t1 = clamp(p.t1, 0, Math.max(0, tMax - 0.05));
  return {
    x0: clamp(p.x0, -20, 20),
    v0: clamp(p.v0, -10, 10),
    a: clamp(p.a, -5, 5),
    t1,
    dt: Math.min(dt, Math.max(0.02, tMax - t1)),
    tMax,
  };
}

export default function InstantaneousVelocity() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartGeomRef = useRef({
    padL: 68,
    padR: 22,
    padT: 22,
    padB: 48,
    W: 640,
    H: 420,
    xMin: -2,
    xMax: 50,
  });
  const dragModeRef = useRef<'t1' | 't2' | null>(null);
  const stageGen = useCanvasStage(canvasRef);

  const [fontsReady, setFontsReady] = useState(false);
  const [themeRevision, setThemeRevision] = useState(0);
  const [hoverHandle, setHoverHandle] = useState<'t1' | 't2' | null>(null);
  const [activeHandle, setActiveHandle] = useState<'t1' | 't2' | null>(null);

  useEffect(() => {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => setFontsReady(true));
    }
    if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(() => setThemeRevision((r) => r + 1));
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      return () => obs.disconnect();
    }
  }, []);

  const [searchParams] = useSearchParams();
  const searchKey = searchParams.toString();
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey);
  const [params, setParams] = useState<Params>(() =>
    sanitize(parseUrlParams(searchParams, DEFAULT_PARAMS))
  );

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setParams(sanitize(parseUrlParams(searchParams, params)));
  }

  const handleApplyChallenge = useCallback((setup: Record<string, unknown>) => {
    setParams((prev) => sanitize({ ...prev, ...(setup as Partial<Params>) }));
  }, []);

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['instantaneous-velocity']}
      onApplySetup={handleApplyChallenge}
    />
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number.parseFloat(e.target.value);
    if (!Number.isFinite(val)) return;
    setParams((prev) => sanitize({ ...prev, [e.target.name]: val }));
  };

  const reset = () => setParams(DEFAULT_PARAMS);

  const xOfT = useCallback(
    (t: number) => params.x0 + params.v0 * t + 0.5 * params.a * t * t,
    [params.a, params.v0, params.x0]
  );
  const vOfT = useCallback((t: number) => params.v0 + params.a * t, [params.a, params.v0]);

  // ── Direct Pointer Dragging on Points t1 & t2 ─────────────────────────────
  const hitTestHandle = (px: number, py: number): 't1' | 't2' | null => {
    const { padL, padR, padT, padB, W, H, xMin, xMax } = chartGeomRef.current;
    const mapT = (t: number) => padL + (t / params.tMax) * (W - padL - padR);
    const mapX = (x: number) => H - padB - ((x - xMin) / Math.max(1e-6, xMax - xMin)) * (H - padT - padB);

    const t2 = params.t1 + params.dt;
    const p1x = mapT(params.t1);
    const p1y = mapX(xOfT(params.t1));
    const p2x = mapT(t2);
    const p2y = mapX(xOfT(t2));

    const d2 = Math.hypot(px - p2x, py - p2y);
    const d1 = Math.hypot(px - p1x, py - p1y);
    // Prefer t2 when both points sit very close together so user can always pull t2 away
    if (d2 < 20 && d2 <= d1 + 4) return 't2';
    if (d1 < 20) return 't1';
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const hit = hitTestHandle(px, py);
    if (hit) {
      dragModeRef.current = hit;
      setActiveHandle(hit);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const mode = dragModeRef.current;

    if (mode) {
      const { padL, padR, W } = chartGeomRef.current;
      const plotW = Math.max(20, W - padL - padR);
      const rawT = ((px - padL) / plotW) * params.tMax;
      const snappedT = Math.round(rawT * 20) / 20;

      setParams((prev) => {
        if (mode === 't1') {
          const nextT1 = clamp(snappedT, 0, prev.tMax - 0.1);
          return sanitize({ ...prev, t1: nextT1 });
        }
        const nextDt = clamp(Math.round((rawT - prev.t1) * 50) / 50, 0.02, prev.tMax - prev.t1);
        return sanitize({ ...prev, dt: nextDt });
      });
    } else {
      setHoverHandle(hitTestHandle(px, py));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragModeRef.current) {
      dragModeRef.current = null;
      setActiveHandle(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // ── Render Position–Time Curve, Secant, and Tangent ───────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: W, h: H, s } = fitStage(canvas, 424);
    const theme = getCanvasTheme();

    const padL = Math.round(68 * Math.min(s, 1.18));
    const padR = 24;
    const padT = 22;
    const padB = Math.round(46 * Math.min(s, 1.18));
    const fs = Math.round(15.5 * s);

    drawCoordinateGrid(ctx, W, H, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const tMin = 0;
    const tMax = params.tMax;

    let xMin = xOfT(tMin);
    let xMax = xOfT(tMin);
    for (let t = 0; t <= tMax + 1e-6; t += tMax / 160) {
      const xv = xOfT(t);
      if (xv < xMin) xMin = xv;
      if (xv > xMax) xMax = xv;
    }
    const xRange = Math.max(2, xMax - xMin);
    xMin -= xRange * 0.14;
    xMax += xRange * 0.14;

    chartGeomRef.current = { padL, padR, padT, padB, W, H, xMin, xMax };

    const plotW = Math.max(40, W - padL - padR);
    const plotH = Math.max(40, H - padT - padB);
    const mapT = (t: number) => padL + ((t - tMin) / (tMax - tMin)) * plotW;
    const mapX = (x: number) => padT + plotH - ((x - xMin) / (xMax - xMin)) * plotH;

    // Plot frame & zero line
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(padL, padT, plotW, plotH);

    if (xMin < 0 && xMax > 0) {
      ctx.strokeStyle = theme.zeroLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, mapX(0));
      ctx.lineTo(padL + plotW, mapX(0));
      ctx.stroke();
    }

    // Tick marks & numbers
    const numTTicks = Math.min(8, Math.max(4, Math.round(tMax)));
    for (let i = 0; i <= numTTicks; i++) {
      const tVal = tMin + (i / numTTicks) * (tMax - tMin);
      drawMixedText(ctx, mapT(tVal), padT + plotH + 14, [{ text: tVal.toFixed(tMax % 1 === 0 ? 0 : 1) }], {
        fontSize: 12.5,
        color: theme.inkMuted,
        align: 'center',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      });
    }

    const numXTicks = 5;
    for (let i = 0; i <= numXTicks; i++) {
      const xVal = xMin + (i / numXTicks) * (xMax - xMin);
      drawMixedText(ctx, padL - 9, mapX(xVal), [{ text: xVal.toFixed(Math.abs(xRange) >= 25 ? 0 : 1) }], {
        fontSize: 12.5,
        color: theme.inkMuted,
        align: 'right',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // Axis titles
    drawMixedText(
      ctx,
      padL + plotW / 2,
      H - 6,
      [{ text: 't', italic: true }, { text: ' (s)' }],
      {
        fontSize: fs,
        color: theme.ink,
        align: 'center',
        baseline: 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    ctx.save();
    ctx.translate(15, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    drawMixedText(
      ctx,
      0,
      0,
      [{ text: 'x', italic: true }, { text: ' (m)' }],
      {
        fontSize: fs,
        color: theme.ink,
        align: 'center',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      }
    );
    ctx.restore();

    // Clip curves and lines strictly inside the plot box so secants/tangents never spill over labels
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // 1. Position curve x(t)
    const curveColor = resolveColor('var(--color-gravity)', true);
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    const steps = 200;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * tMax;
      const px = mapT(t);
      const py = mapX(xOfT(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const t2 = params.t1 + params.dt;
    const x1 = xOfT(params.t1);
    const x2 = xOfT(t2);
    const secantSlope = params.dt > 1e-6 ? (x2 - x1) / params.dt : vOfT(params.t1);
    const tangentSlope = vOfT(params.t1);
    const secColor = theme.isDark ? '#7dd3fc' : '#0284c7';
    const tanColor = resolveColor('var(--color-vel)', true);

    // 2. Tangent line at t1 (drawn first so dashed secant remains visible as it rotates onto it)
    const tanY = (t: number) => x1 + tangentSlope * (t - params.t1);
    ctx.strokeStyle = tanColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(mapT(tMin), mapX(tanY(tMin)));
    ctx.lineTo(mapT(tMax), mapX(tanY(tMax)));
    ctx.stroke();

    // 3. Secant line through (t1, x1) and (t2, x2)
    const secY = (t: number) => x1 + secantSlope * (t - params.t1);
    ctx.strokeStyle = secColor;
    ctx.lineWidth = 2.1;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(mapT(tMin), mapX(secY(tMin)));
    ctx.lineTo(mapT(tMax), mapX(secY(tMax)));
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Rise-over-run Δt / Δx right triangle (labels shown only when triangle legs aren't cramped)
    const ptA = { x: mapT(params.t1), y: mapX(x1) };
    const ptB = { x: mapT(t2), y: mapX(x1) };
    const ptC = { x: mapT(t2), y: mapX(x2) };
    const legW = Math.abs(ptB.x - ptA.x);
    const legH = Math.abs(ptC.y - ptB.y);
    const xGoesUp = x2 >= x1;

    if (legW > 6) {
      ctx.strokeStyle = secColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(ptA.x, ptA.y);
      ctx.lineTo(ptB.x, ptB.y);
      ctx.lineTo(ptC.x, ptC.y);
      ctx.stroke();
      ctx.setLineDash([]);

      if (legW > 18 && legH > 18) {
        const box = 7;
        const byDir = xGoesUp ? -1 : 1; // ptC.y is smaller when x2 > x1
        ctx.beginPath();
        ctx.moveTo(ptB.x - box, ptB.y);
        ctx.lineTo(ptB.x - box, ptB.y + byDir * box);
        ctx.lineTo(ptB.x, ptB.y + byDir * box);
        ctx.stroke();
      }

      if (legW >= 34) {
        const dtY = ptA.y + (xGoesUp ? 16 * s : -14 * s);
        drawMixedText(
          ctx,
          (ptA.x + ptB.x) / 2,
          clamp(dtY, padT + 14, padT + plotH - 12),
          [{ text: 'Δ' }, { text: 't', italic: true }],
          {
            fontSize: Math.round(14.5 * s),
            color: secColor,
            align: 'center',
            baseline: 'middle',
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }

      if (legH >= 28 && ptB.x + 34 < padL + plotW) {
        drawMixedText(
          ctx,
          ptB.x + 10 * s,
          (ptB.y + ptC.y) / 2,
          [{ text: 'Δ' }, { text: 'x', italic: true }],
          {
            fontSize: Math.round(14.5 * s),
            color: secColor,
            align: 'left',
            baseline: 'middle',
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }
    }

    // Drop lines to time axis
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ptA.x, padT + plotH);
    ctx.lineTo(ptA.x, ptA.y);
    if (legW > 8) {
      ctx.moveTo(ptC.x, padT + plotH);
      ctx.lineTo(ptC.x, ptC.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. Draggable Anchor Points t1 & t2 with Non-Colliding Labels
    const active = activeHandle ?? hoverHandle;
    const r1 = (active === 't1' ? 7.5 : 6) * Math.min(s, 1.15);
    const r2 = (active === 't2' ? 7.5 : 6) * Math.min(s, 1.15);

    ctx.fillStyle = tanColor;
    ctx.beginPath();
    ctx.arc(ptA.x, ptA.y, r1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = secColor;
    ctx.beginPath();
    ctx.arc(ptC.x, ptC.y, r2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Place t1 to the upper-left of ptA and t2 to the opposite quadrant of ptC so they never collide as dt -> 0
    const t1X = clamp(ptA.x - 10 * s, padL + 22, padL + plotW - 22);
    const t1Y = clamp(ptA.y - 14 * s, padT + 16, padT + plotH - 16);
    drawMixedText(
      ctx,
      t1X,
      t1Y,
      [{ text: 't', italic: true }, { text: '1', subscript: true }],
      {
        fontSize: fs,
        color: tanColor,
        align: 'right',
        baseline: 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    const closePoints = Math.hypot(ptC.x - ptA.x, ptC.y - ptA.y) < 34 * s;
    const t2X = clamp(ptC.x + 11 * s, padL + 22, padL + plotW - 24);
    const t2Y = clamp(
      closePoints ? ptC.y + 16 * s : ptC.y - 12 * s,
      padT + 16,
      padT + plotH - 16
    );
    drawMixedText(
      ctx,
      t2X,
      t2Y,
      [{ text: 't', italic: true }, { text: '2', subscript: true }],
      {
        fontSize: fs,
        color: secColor,
        align: 'left',
        baseline: closePoints ? 'top' : 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    ctx.restore();
  }, [activeHandle, fontsReady, hoverHandle, params, stageGen, themeRevision, vOfT, xOfT]);

  const secantSlope =
    params.dt > 1e-6 ? (xOfT(params.t1 + params.dt) - xOfT(params.t1)) / params.dt : vOfT(params.t1);
  const tangentSlope = vOfT(params.t1);
  const slopeErr = Math.abs(secantSlope - tangentSlope);
  // Smooth, singularity-free denominator so v(t1) = 0 at a turnaround never falsely reports 100%
  const refSlope = Math.max(Math.abs(tangentSlope), Math.abs(params.a) * 0.5 * params.tMax, 1.0);
  const convergencePct = clamp((1 - slopeErr / refSlope) * 100, 0, 100);

  return (
    <SimulationLayout
      title="Instantaneous Velocity via Tangent"
      description="Drag $t_1$ or $t_2$ along $x(t)$ (or shrink $\Delta t$) to watch the secant slope approach the tangent slope."
      slug="instantaneous-velocity"
      shareParams={params as unknown as Record<string, unknown>}
      challengeContent={challengeContent}
      actionsContent={
        <button type="button" className="secondary" onClick={reset}>
          Reset
        </button>
      }
      canvasContent={
        <>
          <div className="sim-canvas-legend">
            <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              Position <InlineMath math="x(t)" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              Secant <InlineMath math="\Delta x/\Delta t" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              Tangent <InlineMath math="v(t_1)" />
            </span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '424px' }}>
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                display: 'block',
                width: '100%',
                height: '100%',
                cursor: activeHandle ? 'grabbing' : hoverHandle ? 'grab' : 'default',
                touchAction: 'none',
              }}
            />
          </div>

          <div className="sim-canvas-footer">
            <span>
              Secant <InlineMath math="\Delta x/\Delta t" /> ={' '}
              <strong style={{ color: 'var(--color-force-app)' }}>{secantSlope.toFixed(2)} m/s</strong>
            </span>
            <span>
              Tangent <InlineMath math="v(t_1)" /> ={' '}
              <strong style={{ color: 'var(--color-vel)' }}>{tangentSlope.toFixed(2)} m/s</strong>
            </span>
            <span style={{ marginLeft: 'auto' }}>
              Convergence: <strong>{convergencePct.toFixed(1)}%</strong>
            </span>
          </div>
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            Average velocity over <InlineMath math="[t_1, t_1 + \Delta t]" /> equals the slope of
            the dashed secant line connecting the two points on <InlineMath math="x(t)" />:
          </p>
          <BlockMath math="v_{\text{avg}} = \frac{\Delta x}{\Delta t} = \frac{x(t_1 + \Delta t) - x(t_1)}{\Delta t}" />
          <p>
            As <InlineMath math="\Delta t \to 0" />, point <InlineMath math="t_2" /> slides onto{' '}
            <InlineMath math="t_1" /> and the blue secant rotates onto the green tangent line whose
            slope is the instantaneous velocity:
          </p>
          <BlockMath math="v(t_1) = \lim_{\Delta t \to 0} \frac{\Delta x}{\Delta t} = \left.\frac{\mathrm{d}x}{\mathrm{d}t}\right|_{t_1}" />
        </div>
      }
      controlsContent={
        <>
          <ControlRow
            label={
              <>
                Initial <InlineMath math="x_0" /> (m)
              </>
            }
            name="x0"
            min="-20"
            max="20"
            step="0.5"
            value={params.x0}
            onChange={handleChange}
            onReset={() => setParams((p) => sanitize({ ...p, x0: DEFAULT_PARAMS.x0 }))}
          />
          <ControlRow
            label={
              <>
                Initial <InlineMath math="v_0" /> (m/s)
              </>
            }
            name="v0"
            min="-10"
            max="10"
            step="0.2"
            value={params.v0}
            onChange={handleChange}
            onReset={() => setParams((p) => sanitize({ ...p, v0: DEFAULT_PARAMS.v0 }))}
          />
          <ControlRow
            label={
              <>
                Accel <InlineMath math="a" /> (m/s²)
              </>
            }
            name="a"
            min="-5"
            max="5"
            step="0.1"
            value={params.a}
            onChange={handleChange}
            onReset={() => setParams((p) => sanitize({ ...p, a: DEFAULT_PARAMS.a }))}
          />
          <ControlRow
            label={
              <>
                Point <InlineMath math="t_1" /> (s)
              </>
            }
            name="t1"
            min="0"
            max={(params.tMax - 0.1).toFixed(1)}
            step="0.05"
            value={params.t1}
            onChange={handleChange}
            onReset={() => setParams((p) => sanitize({ ...p, t1: DEFAULT_PARAMS.t1 }))}
          />
          <ControlRow
            label={
              <>
                Interval <InlineMath math="\Delta t" /> (s)
              </>
            }
            name="dt"
            min="0.02"
            max={Math.max(0.1, params.tMax - params.t1).toFixed(2)}
            step="0.02"
            value={params.dt}
            onChange={handleChange}
            onReset={() => setParams((p) => sanitize({ ...p, dt: DEFAULT_PARAMS.dt }))}
          />
        </>
      }
    />
  );
}

const ControlRow = ({
  label,
  name,
  min,
  max,
  step,
  value,
  onChange,
  onReset,
}: {
  label: React.ReactNode;
  name: string;
  min: string;
  max: string;
  step: string;
  value: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReset?: () => void;
}) => (
  <div className="sim-control-row">
    <label htmlFor={`iv-${name}`}>{label}</label>
    <input
      id={`iv-${name}`}
      type="range"
      name={name}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={onChange}
    />
    <input
      type="number"
      name={name}
      min={min}
      max={max}
      step={step}
      value={Number(value.toFixed(2))}
      aria-label={`${name} numeric value`}
      onChange={onChange}
    />
    {onReset && (
      <button
        type="button"
        className="sim-param-reset"
        onClick={onReset}
        title="Reset parameter to default"
        aria-label={`Reset ${name}`}
      >
        ↺
      </button>
    )}
  </div>
);
