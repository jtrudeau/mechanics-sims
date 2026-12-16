import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import {
  createSceneLayout,
  drawCoordinateGrid,
  drawMixedText,
  drawMotionGraph,
  fitStage,
  getCanvasTheme,
  sampleSeries,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type Profile = 'const-v' | 'const-a' | 'cruise' | 'turnaround';

type Params = {
  profile: Profile;
  x0: number;
  v0: number;
  a: number;
  tMax: number;
  tCursor: number;
  tA: number;
  tB: number;
};

const DEFAULT: Params = {
  profile: 'const-a',
  x0: 0,
  v0: 0,
  a: 2,
  tMax: 8,
  tCursor: 2,
  tA: 1,
  tB: 4,
};

const PROFILE_OPTIONS: { value: Profile; label: string }[] = [
  { value: 'const-v', label: 'Constant v' },
  { value: 'const-a', label: 'Constant a' },
  { value: 'cruise', label: 'Accelerate · cruise · brake' },
  { value: 'turnaround', label: 'Turnaround (v changes sign)' },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function normalizeProfile(raw: string): Profile {
  if (raw === 'const-v' || raw === 'const-a' || raw === 'cruise' || raw === 'turnaround') {
    return raw;
  }
  return 'const-a';
}

function sanitizeParams(p: Params): Params {
  const tMax = clamp(p.tMax || 8, 2, 20);
  return {
    profile: normalizeProfile(p.profile),
    x0: clamp(p.x0, -10, 10),
    v0: clamp(p.v0, -8, 8),
    a: clamp(p.a, -4, 4),
    tMax,
    tCursor: clamp(p.tCursor, 0, tMax),
    tA: clamp(p.tA, 0, tMax),
    tB: clamp(p.tB, 0, tMax),
  };
}

function motionAt(profile: Profile, t: number, p: Params): { x: number; v: number; a: number } {
  if (profile === 'const-v') {
    // Honor p.v0 directly — including v0 = 0 (at rest)
    return { a: 0, v: p.v0, x: p.x0 + p.v0 * t };
  }
  if (profile === 'const-a') {
    const a = p.a;
    const v = p.v0 + a * t;
    const x = p.x0 + p.v0 * t + 0.5 * a * t * t;
    return { x, v, a };
  }
  if (profile === 'turnaround') {
    const a = -2;
    const v0 = 8;
    const v = v0 + a * t;
    const x = v0 * t + 0.5 * a * t * t;
    return { x, v, a };
  }
  // accelerate 0–2 s, cruise 2–5 s, brake 5–7 s, rest after
  const aMag = 2;
  const tAcc = 2;
  const tCruiseEnd = 5;
  const tStop = 7;
  const vCruise = aMag * tAcc;
  const xAcc = 0.5 * aMag * tAcc * tAcc;
  const xCruise = xAcc + vCruise * (tCruiseEnd - tAcc);
  if (t <= tAcc) {
    return { a: aMag, v: aMag * t, x: 0.5 * aMag * t * t };
  }
  if (t <= tCruiseEnd) {
    return { a: 0, v: vCruise, x: xAcc + vCruise * (t - tAcc) };
  }
  if (t <= tStop) {
    const dt = t - tCruiseEnd;
    return { a: -aMag, v: vCruise - aMag * dt, x: xCruise + vCruise * dt - 0.5 * aMag * dt * dt };
  }
  const xStop = xCruise + vCruise * (tStop - tCruiseEnd) - 0.5 * aMag * (tStop - tCruiseEnd) ** 2;
  return { a: 0, v: 0, x: xStop };
}

export default function KinematicsGraphs() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graphGeomRef = useRef({ plotX: 58, plotW: 540, sceneH: 112, H: 472 });
  const draggingCursorRef = useRef(false);
  const stageGen = useCanvasStage(canvasRef);

  const [fontsReady, setFontsReady] = useState(false);
  const [themeRevision, setThemeRevision] = useState(0);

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
  const [playbackRate, setPlaybackRate] = useState<0.25 | 0.5 | 1>(1);
  const [params, setParams] = useState<Params>(() =>
    sanitizeParams(parseUrlParams(searchParams, DEFAULT))
  );

  // Reactive URL sync so "Load setup into simulation" from Tips & practice works even while mounted
  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setParams(sanitizeParams(parseUrlParams(searchParams, params)));
  }

  const [showSlope, setShowSlope] = useState(true);
  const [showAreaV, setShowAreaV] = useState(true);
  const [showAreaA, setShowAreaA] = useState(false);
  const [showValues, setShowValues] = useState(false);

  const physicsStep = useCallback(
    (rawDt: number) => {
      const dt = rawDt * playbackRate;
      if (dt <= 0) return;
      setParams((prev) => {
        const nextT = Math.min(prev.tMax, prev.tCursor + dt);
        return { ...prev, tCursor: nextT };
      });
    },
    [playbackRate]
  );

  const { isRunning, toggle, pause, reset, stepForward, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: () => setParams((p) => ({ ...p, tCursor: 0 })),
  });

  // Auto-pause cleanly at end of time window
  useEffect(() => {
    if (isRunning && params.tCursor >= params.tMax - 1e-6) {
      pause();
    }
  }, [isRunning, params.tCursor, params.tMax, pause]);

  const handlePlayToggle = () => {
    if (!isRunning && params.tCursor >= params.tMax - 1e-3) {
      setParams((p) => ({ ...p, tCursor: 0 }));
      start();
      return;
    }
    toggle();
  };

  const handleStep = () => {
    if (isRunning) pause();
    stepForward(0.1);
  };

  const handleApplyChallenge = useCallback((setup: Record<string, unknown>) => {
    setParams((prev) => sanitizeParams({ ...prev, ...(setup as Partial<Params>) }));
  }, []);

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['kinematics-graphs']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const tCursor = params.tCursor;
  const now = useMemo(() => motionAt(params.profile, tCursor, params), [params, tCursor]);
  const tLo = Math.min(params.tA, params.tB);
  const tHi = Math.max(params.tA, params.tB);
  const atA = useMemo(() => motionAt(params.profile, tLo, params), [params, tLo]);
  const atB = useMemo(() => motionAt(params.profile, tHi, params), [params, tHi]);
  const dtAB = Math.max(1e-6, tHi - tLo);
  const vAvg = (atB.x - atA.x) / dtAB;
  const dx = atB.x - atA.x;
  const dv = atB.v - atA.v;

  // ── Direct Pointer Scrubbing of Time Cursor on Any Graph ──────────────────
  const updateCursorFromX = (px: number) => {
    const { plotX, plotW } = graphGeomRef.current;
    const rawT = ((px - plotX) / Math.max(20, plotW)) * params.tMax;
    const snapped = clamp(Math.round(rawT * 20) / 20, 0, params.tMax);
    setParams((p) => ({ ...p, tCursor: snapped }));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const py = e.clientY - rect.top;
    if (py >= graphGeomRef.current.sceneH - 6) {
      if (isRunning) pause();
      draggingCursorRef.current = true;
      updateCursorFromX(e.clientX - rect.left);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingCursorRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    updateCursorFromX(e.clientX - rect.left);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingCursorRef.current) {
      draggingCursorRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // ── Render Cart Track + Stacked a(t), v(t), x(t) Graphs ───────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: width, h, s } = fitStage(canvas, 472);
    const theme = getCanvasTheme();
    const sceneH = Math.round(h * 0.23);
    const graphH = Math.floor((h - sceneH) / 3);

    graphGeomRef.current = {
      plotX: 58,
      plotW: Math.max(20, width - 58 - 14),
      sceneH,
      H: h,
    };

    drawCoordinateGrid(ctx, width, sceneH, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const tMax = params.tMax;
    const xs = sampleSeries(0, tMax, 240, (t) => motionAt(params.profile, t, params).x);
    const vs = sampleSeries(0, tMax, 240, (t) => motionAt(params.profile, t, params).v);
    const as = sampleSeries(0, tMax, 240, (t) => motionAt(params.profile, t, params).a);

    let xMin = xs[0].y;
    let xMax = xs[0].y;
    for (const sample of xs) {
      if (sample.y < xMin) xMin = sample.y;
      if (sample.y > xMax) xMax = sample.y;
    }
    const xSpan = Math.max(4, xMax - xMin);
    const trackPad = 58;
    const mapSceneX = (x: number) =>
      trackPad + ((x - (xMin - 0.08 * xSpan)) / (xSpan * 1.16)) * (width - 2 * trackPad);

    const cartW = 54 * Math.min(s, 1.15);
    const cartH = 30 * Math.min(s, 1.15);
    const wheelR = 5.5 * Math.min(s, 1.15);
    const trackY = sceneH - 18;
    const cartTop = trackY - wheelR * 1.1 - cartH;

    // Top 1D track
    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(24, trackY);
    ctx.lineTo(width - 24, trackY);
    ctx.stroke();

    const scene = createSceneLayout(width, sceneH, 8);
    const cartX = mapSceneX(now.x);

    ctx.fillStyle = theme.isDark ? '#173654' : '#e0f2fe';
    ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cartX - cartW / 2, cartTop, cartW, cartH, 2);
    ctx.fill();
    ctx.stroke();

    drawMixedText(ctx, cartX, cartTop + cartH / 2, [{ text: 'm', italic: true }], {
      fontSize: 15,
      color: theme.isDark ? '#e0f2fe' : '#0369a1',
      align: 'center',
      baseline: 'middle',
    });

    for (const wx of [cartX - cartW * 0.28, cartX + cartW * 0.28]) {
      ctx.fillStyle = theme.isDark ? '#cbd5e1' : '#334155';
      ctx.beginPath();
      ctx.arc(wx, trackY - wheelR, wheelR, 0, Math.PI * 2);
      ctx.fill();
    }
    scene.addBox(cartX - cartW / 2, cartTop, cartW, cartH + wheelR, 5);

    if (Math.abs(now.v) > 0.06) {
      const vAng = now.v >= 0 ? 0 : Math.PI;
      const vOriginX = now.v >= 0 ? cartX + cartW / 2 : cartX - cartW / 2;
      const maxReach =
        now.v >= 0 ? Math.max(20, width - vOriginX - 24) : Math.max(20, vOriginX - 24);
      const vLen = Math.min(maxReach, Math.max(22, Math.abs(now.v) * 10));
      scene.drawVectorWithLabel(ctx, {
        x: vOriginX,
        y: cartTop + cartH / 2,
        len: vLen,
        angle: vAng,
        color: 'var(--color-vel)',
        label: [{ text: 'v', italic: true, vector: true }],
        lineWidth: 3.4,
        fontSize: 15.5,
        halo: theme.halo,
        adaptDark: true,
        gap: 8,
        minReach: 20,
        preferredSide: -1,
      });
    }

    // Stacked graphs share the exact same time axis and cursor
    const common = {
      tMin: 0,
      tMax,
      tCursor,
      slopeFrom: showSlope ? tLo : undefined,
      slopeTo: showSlope ? tHi : undefined,
    };

    drawMotionGraph(ctx, { x: 0, y: sceneH, w: width, h: graphH }, as, {
      ...common,
      yLabel: [{ text: 'a', italic: true }, { text: ' (m/s²)' }],
      color: 'var(--color-accel)',
      fillFrom: showAreaA ? tLo : undefined,
      fillTo: showAreaA ? tHi : undefined,
      fillColor: theme.isDark ? 'rgba(251, 191, 36, 0.2)' : 'rgba(91, 33, 182, 0.16)',
    });
    drawMotionGraph(ctx, { x: 0, y: sceneH + graphH, w: width, h: graphH }, vs, {
      ...common,
      yLabel: [{ text: 'v', italic: true }, { text: ' (m/s)' }],
      color: 'var(--color-vel)',
      fillFrom: showAreaV ? tLo : undefined,
      fillTo: showAreaV ? tHi : undefined,
      fillColor: theme.isDark ? 'rgba(110, 231, 183, 0.2)' : 'rgba(4, 120, 87, 0.18)',
    });
    drawMotionGraph(ctx, { x: 0, y: sceneH + 2 * graphH, w: width, h: h - sceneH - 2 * graphH }, xs, {
      ...common,
      yLabel: [{ text: 'x', italic: true }, { text: ' (m)' }],
      xLabel: [{ text: 't', italic: true }, { text: ' (s)' }],
      color: 'var(--color-gravity)',
    });
  }, [fontsReady, now, params, showAreaA, showAreaV, showSlope, stageGen, tCursor, tHi, tLo, themeRevision]);

  const handleNum = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.name as keyof Params;
    const value = Number.parseFloat(e.target.value);
    if (!Number.isFinite(value)) return;
    setParams((p) => sanitizeParams({ ...p, [name]: value }));
  };

  const showConstA = params.profile === 'const-a';
  const showConstV = params.profile === 'const-v';

  return (
    <SimulationLayout
      title="Kinematics Graphs"
      description="Drag across the graphs to scrub time $t$, comparing $x(t)$ slope with $v(t)$ and $v(t)$ area with $\Delta x$."
      slug="kinematics-graphs"
      running={isRunning}
      shareParams={params as unknown as Record<string, unknown>}
      challengeContent={challengeContent}
      actionsContent={
        <>
          <div className="sim-speed-seg" role="group" aria-label="Playback speed">
            {([0.25, 0.5, 1] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                className={playbackRate === rate ? 'is-active' : undefined}
                aria-pressed={playbackRate === rate}
                onClick={() => setPlaybackRate(rate)}
                title={`Playback rate ${rate}×`}
              >
                {rate}×
              </button>
            ))}
          </div>
          <button type="button" onClick={handlePlayToggle}>
            {isRunning ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="secondary" onClick={handleStep} title="Advance cursor by +0.10 s">
            Step
          </button>
          <button type="button" className="secondary" onClick={reset}>
            Reset
          </button>
        </>
      }
      canvasContent={
        <>
          <div className="sim-canvas-legend">
            <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="a(t)" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="v(t)" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="x(t)" />
            </span>
            {showSlope && (
              <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                Secant on <InlineMath math="[t_A, t_B]" />
              </span>
            )}
            <span style={{ marginLeft: 'auto', fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              <InlineMath math="t" /> = {tCursor.toFixed(2)} s
            </span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '472px' }}>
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
                cursor: 'ew-resize',
                touchAction: 'none',
              }}
            />
          </div>

          {showValues && (
            <div className="sim-canvas-footer">
              <span>
                At <InlineMath math={`t = ${tCursor.toFixed(2)}\\text{ s}`} />:{' '}
                <InlineMath math="x" /> = <strong>{now.x.toFixed(2)} m</strong>,{' '}
                <InlineMath math="v" /> = <strong>{now.v.toFixed(2)} m/s</strong>,{' '}
                <InlineMath math="a" /> = <strong>{now.a.toFixed(2)} m/s²</strong>
              </span>
              <span style={{ marginLeft: 'auto' }}>
                On <InlineMath math={`[${tLo.toFixed(1)}, ${tHi.toFixed(1)}]\\text{ s}`} />:{' '}
                <InlineMath math="v_{\text{avg}}" /> = <strong>{vAvg.toFixed(2)} m/s</strong>,{' '}
                <InlineMath math="\Delta x" /> = <strong>{dx.toFixed(2)} m</strong>,{' '}
                <InlineMath math="\Delta v" /> = <strong>{dv.toFixed(2)} m/s</strong>
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            The three one-dimensional motion curves are linked by differentiation downward and signed
            integration upward:
          </p>
          <BlockMath math="v(t) = \frac{\mathrm{d}x}{\mathrm{d}t}, \qquad a(t) = \frac{\mathrm{d}v}{\mathrm{d}t}" />
          <BlockMath math="\Delta x = \int_{t_A}^{t_B} v(t)\,\mathrm{d}t, \qquad \Delta v = \int_{t_A}^{t_B} a(t)\,\mathrm{d}t" />
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="kg-profile">Profile</label>
            <select
              id="kg-profile"
              value={params.profile}
              onChange={(e) => {
                const profile = normalizeProfile(e.target.value);
                setParams((p) => ({
                  ...p,
                  profile,
                  v0: profile === 'const-v' && p.profile !== 'const-v' && p.v0 === 0 ? 3 : p.v0,
                  tCursor: 0,
                }));
              }}
            >
              {PROFILE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {showConstV && (
            <ControlRow
              label={
                <>
                  Velocity <InlineMath math="v_0" /> (m/s)
                </>
              }
              name="v0"
              min={-8}
              max={8}
              step={0.1}
              value={params.v0}
              onChange={handleNum}
              onReset={() => setParams((p) => ({ ...p, v0: 3 }))}
            />
          )}

          {showConstA && (
            <>
              <ControlRow
                label={
                  <>
                    Initial <InlineMath math="x_0" /> (m)
                  </>
                }
                name="x0"
                min={-10}
                max={10}
                step={0.5}
                value={params.x0}
                onChange={handleNum}
                onReset={() => setParams((p) => ({ ...p, x0: DEFAULT.x0 }))}
              />
              <ControlRow
                label={
                  <>
                    Initial <InlineMath math="v_0" /> (m/s)
                  </>
                }
                name="v0"
                min={-8}
                max={8}
                step={0.2}
                value={params.v0}
                onChange={handleNum}
                onReset={() => setParams((p) => ({ ...p, v0: DEFAULT.v0 }))}
              />
              <ControlRow
                label={
                  <>
                    Accel <InlineMath math="a" /> (m/s²)
                  </>
                }
                name="a"
                min={-4}
                max={4}
                step={0.1}
                value={params.a}
                onChange={handleNum}
                onReset={() => setParams((p) => ({ ...p, a: DEFAULT.a }))}
              />
            </>
          )}

          <ControlRow
            label={
              <>
                Start <InlineMath math="t_A" /> (s)
              </>
            }
            name="tA"
            min={0}
            max={params.tMax}
            step={0.1}
            value={params.tA}
            onChange={handleNum}
          />
          <ControlRow
            label={
              <>
                End <InlineMath math="t_B" /> (s)
              </>
            }
            name="tB"
            min={0}
            max={params.tMax}
            step={0.1}
            value={params.tB}
            onChange={handleNum}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: '4px', paddingTop: '6px', borderTop: '1px solid var(--border-color)' }}>
            <ToggleRow label="Secant slope" checked={showSlope} onChange={setShowSlope} />
            <ToggleRow label="Area v–t (Δx)" checked={showAreaV} onChange={setShowAreaV} />
            <ToggleRow label="Area a–t (Δv)" checked={showAreaA} onChange={setShowAreaA} />
            <ToggleRow label="Show values" checked={showValues} onChange={setShowValues} />
          </div>
        </>
      }
    />
  );
}

function ControlRow({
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
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onReset?: () => void;
}) {
  return (
    <div className="sim-control-row">
      <label htmlFor={`kg-${name}`}>{label}</label>
      <input
        id={`kg-${name}`}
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
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="sim-toggle-row">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
