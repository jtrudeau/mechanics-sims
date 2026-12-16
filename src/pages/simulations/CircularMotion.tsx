import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import {
  drawArrow,
  drawCoordinateGrid,
  drawMixedText,
  drawSmoothLabel,
  fitStage,
  getCanvasTheme,
  resolveColor,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

const MAX_OMEGA = 12;
const SPEED_OPTIONS = [0.25, 0.5, 1] as const;
type VectorView = 'both' | 'velocity' | 'acceleration';

type Params = {
  R: number;
  w0: number;
  alpha: number;
};

const DEFAULT_PARAMS: Params = {
  R: 4.0,
  w0: 1.2,
  alpha: 0.8,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function sanitizeParams(p: Params): Params {
  return {
    R: clamp(Number.isFinite(p.R) ? p.R : DEFAULT_PARAMS.R, 1, 10),
    w0: clamp(Number.isFinite(p.w0) ? p.w0 : DEFAULT_PARAMS.w0, -8, 8),
    alpha: clamp(Number.isFinite(p.alpha) ? p.alpha : DEFAULT_PARAMS.alpha, -2, 2),
  };
}

export default function CircularMotion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const geomRef = useRef({ cx: 320, cy: 220, orbitR: 135 });
  const draggingPuckRef = useRef(false);
  const strobeRef = useRef<{ theta: number; accDt: number; list: number[] }>({
    theta: 0,
    accDt: 0,
    list: [],
  });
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
  const [params, setParams] = useState<Params>(() =>
    sanitizeParams(parseUrlParams(searchParams, DEFAULT_PARAMS))
  );
  const [prevW0, setPrevW0] = useState(params.w0);

  const [state, setState] = useState(() => ({ theta: 0.55, w: params.w0 }));
  const [playbackRate, setPlaybackRate] = useState<number>(0.5);
  const [vectorView, setVectorView] = useState<VectorView>('both');
  const [showComponents, setShowComponents] = useState(false);
  const [showStrobe, setShowStrobe] = useState(true);
  const [showValues, setShowValues] = useState(false);
  const [hoverPuck, setHoverPuck] = useState(false);
  const [isDraggingPuck, setIsDraggingPuck] = useState(false);

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    const next = sanitizeParams(parseUrlParams(searchParams, params));
    setParams(next);
    if (next.w0 !== prevW0) {
      setPrevW0(next.w0);
      setState((prev) => ({ ...prev, w: next.w0 }));
    }
  } else if (params.w0 !== prevW0) {
    setPrevW0(params.w0);
    setState((prev) => ({ ...prev, w: params.w0 }));
  }

  useEffect(() => {
    strobeRef.current = { theta: 0, accDt: 0, list: [] };
  }, [params.w0]);

  const physicsStep = useCallback(
    (dt: number) => {
      const effDt = dt * playbackRate;
      if (effDt <= 0) return;
      setState((prev) => {
        const wNew = clamp(prev.w + params.alpha * effDt, -MAX_OMEGA, MAX_OMEGA);
        let thetaNew = prev.theta + prev.w * effDt + 0.5 * params.alpha * effDt * effDt;
        thetaNew = ((thetaNew % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

        const strobe = strobeRef.current;
        strobe.accDt += effDt;
        if (strobe.accDt >= 0.22) {
          strobe.accDt %= 0.22;
          strobe.list = [...strobe.list.slice(-9), thetaNew];
        }
        return { theta: thetaNew, w: wNew };
      });
    },
    [params.alpha, playbackRate]
  );

  const { isRunning, toggle, pause, reset, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: () => {
      strobeRef.current = { theta: 0.55, accDt: 0, list: [] };
      setState({ theta: 0.55, w: params.w0 });
    },
    fixedDt: 0.01,
  });

  const handleStep = () => {
    if (isRunning) pause();
    const dt = 0.08;
    setState((prev) => {
      const wNew = clamp(prev.w + params.alpha * dt, -MAX_OMEGA, MAX_OMEGA);
      const thetaNew =
        (((prev.theta + prev.w * dt + 0.5 * params.alpha * dt * dt) % (Math.PI * 2)) +
          Math.PI * 2) %
        (Math.PI * 2);
      strobeRef.current.list = [...strobeRef.current.list.slice(-9), thetaNew];
      return { theta: thetaNew, w: wNew };
    });
  };

  const handleApplyChallenge = useCallback((setup: Record<string, unknown>) => {
    strobeRef.current = { theta: 0.55, accDt: 0, list: [] };
    setParams((prev) => {
      const next = sanitizeParams({ ...prev, ...(setup as Partial<Params>) });
      setState({ theta: 0.55, w: next.w0 });
      return next;
    });
  }, []);

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['circular-motion']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number.parseFloat(e.target.value);
    if (!Number.isFinite(val)) return;
    const name = e.target.name as keyof Params;
    strobeRef.current = { theta: state.theta, accDt: 0, list: [] };
    setParams((prev) => sanitizeParams({ ...prev, [name]: val }));
  };

  const handleVectorViewChange = (next: VectorView) => {
    setVectorView(next);
    if (next !== 'acceleration') {
      setShowComponents(false);
    }
  };

  const handleComponentsToggle = (checked: boolean) => {
    setShowComponents(checked);
    if (checked) {
      setVectorView('acceleration');
    }
  };

  // ── Direct Pointer Dragging Around the Orbit Circle ───────────────────────
  const isNearPuckOrRing = (px: number, py: number) => {
    const { cx, cy, orbitR } = geomRef.current;
    const puckX = cx + orbitR * Math.cos(state.theta);
    const puckY = cy - orbitR * Math.sin(state.theta);
    return Math.hypot(px - puckX, py - puckY) < 26 || Math.abs(Math.hypot(px - cx, py - cy) - orbitR) < 16;
  };

  const updateAngleFromPoint = (px: number, py: number) => {
    const { cx, cy } = geomRef.current;
    const raw = Math.atan2(-(py - cy), px - cx);
    const wrapped = ((raw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    setState((prev) => ({ ...prev, theta: wrapped }));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (isNearPuckOrRing(px, py)) {
      if (isRunning) pause();
      draggingPuckRef.current = true;
      setIsDraggingPuck(true);
      updateAngleFromPoint(px, py);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (draggingPuckRef.current) {
      updateAngleFromPoint(px, py);
    } else {
      setHoverPuck(isNearPuckOrRing(px, py));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingPuckRef.current) {
      draggingPuckRef.current = false;
      setIsDraggingPuck(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const showVel = vectorView === 'both' || vectorView === 'velocity';
  const showAcc = vectorView === 'both' || vectorView === 'acceleration';
  const componentsActive = showAcc && showComponents;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: width, h: height, s } = fitStage(canvas, 444);
    if (width < 20 || height < 20) return;

    const theme = getCanvasTheme();

    drawCoordinateGrid(ctx, width, height, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const cx = width / 2;
    const cy = height / 2;
    const maxOrbitR = Math.max(54, Math.min(width, height) * 0.37);
    const minOrbitR = Math.max(42, maxOrbitR * 0.52);
    const orbitR = minOrbitR + ((params.R - 1) / 9) * (maxOrbitR - minOrbitR);
    geomRef.current = { cx, cy, orbitR };

    const screenTheta = -state.theta;
    const radOutX = Math.cos(screenTheta);
    const radOutY = Math.sin(screenTheta);
    const objX = cx + orbitR * radOutX;
    const objY = cy + orbitR * radOutY;

    // 1. Dashed circular orbit & spoke
    ctx.save();
    ctx.strokeStyle = theme.axis;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (showStrobe && strobeRef.current.list.length > 0) {
      const list = strobeRef.current.list;
      for (let i = 0; i < list.length; i++) {
        const ga = -list[i];
        const gx = cx + orbitR * Math.cos(ga);
        const gy = cy + orbitR * Math.sin(ga);
        const fade = 0.14 + ((i + 1) / list.length) * 0.38;
        ctx.beginPath();
        ctx.arc(gx, gy, 3.8 * s, 0, Math.PI * 2);
        ctx.fillStyle = theme.isDark
          ? `rgba(148, 163, 184, ${fade})`
          : `rgba(71, 85, 105, ${fade})`;
        ctx.fill();
      }
    }

    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(objX, objY);
    ctx.stroke();

    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    ctx.arc(cx, cy, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Smoothly Scaled, Non-Jumping Vectors (C^∞ body-frame label orbits)
    const vMag = params.R * state.w;
    const arMag = params.R * state.w * state.w;
    const atMag = params.R * params.alpha;

    const lw = 4.0 * s;
    const fs = Math.round(16.5 * s);

    // Smooth velocity length starting from 0 (doubles cleanly when ω or R doubles at moderate speeds)
    const maxVLen = Math.min(96 * s, orbitR * 0.78);
    const vLen = Math.abs(vMag) <= 0.02 ? 0 : maxVLen * Math.tanh(Math.abs(vMag) / 14);
    const vDir = screenTheta - Math.sign(state.w || 1) * (Math.PI / 2);
    const vUx = Math.cos(vDir);
    const vUy = Math.sin(vDir);

    // Smooth component acceleration lengths stopping 30% short of axle so labels never crowd the center dot
    const maxAccLen = Math.max(36 * s, orbitR * 0.7);
    const mapAcc = (mag: number) =>
      mag <= 0.02 ? 0 : maxAccLen * Math.tanh(Math.pow(mag / 18, 0.72));

    const dirAr = screenTheta + Math.PI;
    const atSign = Math.abs(atMag) > 1e-5 ? Math.sign(atMag) : Math.sign(state.w || 1);
    const dirAt = screenTheta - atSign * (Math.PI / 2);
    const atUx = Math.cos(dirAt);
    const atUy = Math.sin(dirAt);

    const arLen = mapAcc(arMag);
    const atLen = mapAcc(Math.abs(atMag));
    const arVecX = arLen * Math.cos(dirAr);
    const arVecY = arLen * Math.sin(dirAr);
    const atVecX = atLen * atUx;
    const atVecY = atLen * atUy;
    const aTotVecX = arVecX + atVecX;
    const aTotVecY = arVecY + atVecY;
    const aTotLen = Math.hypot(aTotVecX, aTotVecY);
    const dirATot = Math.atan2(aTotVecY, aTotVecX);

    if (componentsActive && arLen >= 3 && atLen >= 3) {
      ctx.save();
      ctx.strokeStyle = theme.axis;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(objX + arVecX, objY + arVecY);
      ctx.lineTo(objX + aTotVecX, objY + aTotVecY);
      ctx.lineTo(objX + atVecX, objY + atVecY);
      ctx.stroke();
      ctx.restore();
    }

    if (showVel && vLen >= 3) {
      const vColor = resolveColor('var(--color-vel)', true);
      const tipV = drawArrow(ctx, objX, objY, vLen, vDir, vColor, lw, theme.halo);
      drawSmoothLabel(ctx, [{ text: 'v', italic: true, vector: true }], {
        anchorX: tipV.hx,
        anchorY: tipV.hy,
        dirX: vUx,
        dirY: vUy,
        normalX: radOutX,
        normalY: radOutY,
        normalShift: showAcc ? 8 * s : 4 * s,
        gap: 9 * s,
        fontSize: fs,
        color: vColor,
        halo: theme.halo,
        adaptDark: true,
      });
    }

    if (componentsActive) {
      if (arLen >= 3) {
        const arColor = resolveColor('var(--color-accel-radial)', true);
        drawArrow(ctx, objX, objY, arLen, dirAr, arColor, 3.6 * s, theme.halo);
        const midR = Math.min(arLen * 0.62, orbitR * 0.56);
        drawSmoothLabel(
          ctx,
          [
            { text: 'a', italic: true, vector: true },
            { text: 'r', italic: true, subscript: true },
          ],
          {
            anchorX: objX - radOutX * midR,
            anchorY: objY - radOutY * midR,
            dirX: -atUx,
            dirY: -atUy,
            gap: 9 * s,
            fontSize: Math.round(15.5 * s),
            color: arColor,
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }

      if (atLen >= 3) {
        const atColor = resolveColor('var(--color-accel-tangential)', true);
        const tipAt = drawArrow(ctx, objX, objY, atLen, dirAt, atColor, 3.6 * s, theme.halo);
        drawSmoothLabel(
          ctx,
          [
            { text: 'a', italic: true, vector: true },
            { text: 't', italic: true, subscript: true },
          ],
          {
            anchorX: tipAt.hx,
            anchorY: tipAt.hy,
            dirX: atUx,
            dirY: atUy,
            normalX: radOutX,
            normalY: radOutY,
            normalShift: 7 * s,
            gap: 9 * s,
            fontSize: Math.round(15.5 * s),
            color: atColor,
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }
    }

    if (showAcc && aTotLen >= 3 && !(componentsActive && atLen < 3)) {
      const aColor = resolveColor('var(--color-accel)', true);
      const tipA = drawArrow(ctx, objX, objY, aTotLen, dirATot, aColor, 4.2 * s, theme.halo);
      const aUx = Math.cos(dirATot);
      const aUy = Math.sin(dirATot);
      drawSmoothLabel(ctx, [{ text: 'a', italic: true, vector: true }], {
        anchorX: tipA.hx,
        anchorY: tipA.hy,
        dirX: componentsActive ? aUx + 0.35 * atUx : aUx,
        dirY: componentsActive ? aUy + 0.35 * atUy : aUy,
        normalX: radOutX,
        normalY: radOutY,
        normalShift: showVel && !componentsActive ? -8 * s : 0,
        gap: 9 * s,
        fontSize: fs,
        color: aColor,
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // Crisp particle puck on top of arrow origins
    ctx.save();
    ctx.fillStyle = theme.isDark ? '#f8fafc' : '#1e293b';
    ctx.beginPath();
    ctx.arc(objX, objY, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    if (Math.abs(state.w) >= MAX_OMEGA - 0.05) {
      drawMixedText(
        ctx,
        cx,
        14,
        [{ text: 'ω', italic: true }, { text: ' capped at ±12 rad/s', sans: true }],
        {
          fontSize: Math.round(12 * s),
          color: resolveColor('var(--color-friction)', true),
          align: 'center',
          baseline: 'top',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }
  }, [
    componentsActive,
    fontsReady,
    params,
    showAcc,
    showStrobe,
    showVel,
    stageGen,
    state,
    themeRevision,
  ]);

  const at = params.R * params.alpha;
  const ar = params.R * state.w * state.w;
  const aTot = Math.hypot(at, ar);
  const v = params.R * state.w;
  const isUcm = Math.abs(params.alpha) < 1e-6;
  const period = Math.abs(state.w) > 0.01 ? (2 * Math.PI) / Math.abs(state.w) : Infinity;

  return (
    <SimulationLayout
      title="Uniform vs Non-Uniform Circular Motion"
      description="Compare velocity $\vec{v}$ and net acceleration $\vec{a}$ around a circle, with optional resolution into $\vec{a}_r$ and $\vec{a}_t$."
      slug="circular-motion"
      shareParams={params as unknown as Record<string, unknown>}
      challengeContent={challengeContent}
      actionsContent={
        <>
          <div className="sim-speed-seg" role="group" aria-label="Playback speed">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                className={playbackRate === rate ? 'is-active' : undefined}
                aria-pressed={playbackRate === rate}
                onClick={() => setPlaybackRate(rate)}
                title={`Playback rate ${rate}x`}
              >
                {rate}×
              </button>
            ))}
          </div>
          <button type="button" onClick={toggle}>
            {isRunning ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="secondary" onClick={handleStep} title="Advance by +0.08 s">
            Step
          </button>
          <button type="button" className="secondary" onClick={reset}>
            Reset
          </button>
        </>
      }
      running={isRunning}
      canvasContent={
        <>
          <div className="sim-canvas-legend">
            {showVel && (
              <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{v}" />
              </span>
            )}
            {showAcc && (
              <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{a}" />
              </span>
            )}
            {componentsActive && (
              <>
                <span className="sim-legend-item" style={{ color: 'var(--color-accel-radial)' }}>
                  <span className="sim-legend-swatch" aria-hidden="true" />
                  <InlineMath math="\vec{a}_r" />
                </span>
                <span className="sim-legend-item" style={{ color: 'var(--color-accel-tangential)' }}>
                  <span className="sim-legend-swatch" aria-hidden="true" />
                  <InlineMath math="\vec{a}_t" />
                </span>
              </>
            )}
            <span className={`sim-regime-badge ${isUcm ? 'is-static' : 'is-kinetic'}`}>
              {isUcm ? 'Uniform (α = 0)' : 'Non-uniform'}
            </span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '444px' }}>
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
                cursor: isDraggingPuck ? 'grabbing' : hoverPuck ? 'grab' : 'default',
                touchAction: 'none',
              }}
            />
          </div>

          {showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="\omega" /> = <strong>{state.w.toFixed(2)} rad/s</strong>,{' '}
                <InlineMath math="|v|" /> = <strong>{Math.abs(v).toFixed(2)} m/s</strong>,{' '}
                <InlineMath math="T" /> ={' '}
                <strong>{Number.isFinite(period) ? `${period.toFixed(2)} s` : '∞'}</strong>
              </span>
              <span style={{ marginLeft: 'auto' }}>
                <InlineMath math="a_r" /> = <strong>{ar.toFixed(2)} m/s²</strong>,{' '}
                <InlineMath math="|a_t|" /> = <strong>{Math.abs(at).toFixed(2)} m/s²</strong>,{' '}
                <InlineMath math="|\vec{a}|" /> = <strong>{aTot.toFixed(2)} m/s²</strong>
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            Circular motion always requires inward <strong>radial (centripetal) acceleration</strong>{' '}
            <InlineMath math="\vec{a}_r" /> to bend the direction of <InlineMath math="\vec{v}" />:
          </p>
          <BlockMath math="a_r = \frac{v^2}{R} = \omega^2 R" />
          <p>
            When angular velocity changes (<InlineMath math="\alpha \neq 0" />),{' '}
            <strong>tangential acceleration</strong> <InlineMath math="\vec{a}_t" /> changes the speed,
            and total acceleration is the orthogonal vector sum <InlineMath math="\vec{a} = \vec{a}_r + \vec{a}_t" />:
          </p>
          <BlockMath math="a_t = \alpha R, \qquad |\vec{a}| = \sqrt{a_r^2 + a_t^2}" />
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="cm-vec">Vectors</label>
            <select
              id="cm-vec"
              value={vectorView}
              onChange={(e) => handleVectorViewChange(e.target.value as VectorView)}
            >
              <option value="both">Velocity &amp; acceleration</option>
              <option value="velocity">Velocity only (v)</option>
              <option value="acceleration">Acceleration only (a)</option>
            </select>
          </div>

          <ControlRow
            label={
              <>
                Radius <InlineMath math="R" /> (m)
              </>
            }
            name="R"
            min={1}
            max={10}
            step={0.5}
            value={params.R}
            onChange={handleChange}
            onReset={() => setParams((p) => ({ ...p, R: DEFAULT_PARAMS.R }))}
          />
          <ControlRow
            label={
              <>
                Initial <InlineMath math="\omega_0" /> (rad/s)
              </>
            }
            name="w0"
            min={-8}
            max={8}
            step={0.1}
            value={params.w0}
            onChange={handleChange}
            onReset={() => setParams((p) => ({ ...p, w0: DEFAULT_PARAMS.w0 }))}
          />
          <ControlRow
            label={
              <>
                Angular <InlineMath math="\alpha" /> (rad/s²)
              </>
            }
            name="alpha"
            min={-2}
            max={2}
            step={0.1}
            value={params.alpha}
            onChange={handleChange}
            onReset={() => setParams((p) => ({ ...p, alpha: DEFAULT_PARAMS.alpha }))}
          />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              marginTop: '6px',
              paddingTop: '6px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={componentsActive}
                onChange={(e) => handleComponentsToggle(e.target.checked)}
              />
              <span>
                Components (<InlineMath math="\vec{a}_r, \vec{a}_t" />)
              </span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={showStrobe}
                onChange={(e) => setShowStrobe(e.target.checked)}
              />
              <span>Strobe marks</span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={showValues}
                onChange={(e) => setShowValues(e.target.checked)}
              />
              <span>Show values</span>
            </label>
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
      <label htmlFor={`cm-${name}`}>{label}</label>
      <input
        id={`cm-${name}`}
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
