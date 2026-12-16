import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import {
  createSceneLayout,
  drawArrow,
  drawCoordinateGrid,
  drawMixedText,
  fitStage,
  getCanvasTheme,
  resolveColor,
  type CanvasTheme,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

const g = 9.8;
const TURN_NUDGE = 0.006;
const SPEED_OPTIONS = [0.25, 0.5, 1] as const;

type TrackPresetId = 'ramp' | 'valley' | 'hill';

type TrackPreset = {
  id: TrackPresetId;
  label: string;
  xMin: number;
  xMax: number;
  defaultStartX: number;
  startDirection: 1 | -1;
  y: (x: number) => number;
  dy: (x: number) => number;
  d2y: (x: number) => number;
};

type Params = {
  mass: number;
  initialSpeed: number;
  preset: TrackPresetId;
  startX: number;
  frictionEnabled: boolean;
  muK: number;
  showEnergyBars: boolean;
  showComponents: boolean;
};

type SimState = {
  x: number;
  direction: 1 | -1;
  energyPerMass: number;
  dissipatedPerMass: number;
  elapsed: number;
  strobe: number[];
};

type Metrics = {
  height: number;
  speed: number;
  normalForce: number;
  frictionForce: number;
  kinetic: number;
  potential: number;
  mechanical: number;
  initialMechanical: number;
  workGravity: number;
  workFriction: number;
  dissipated: number;
};

const TRACK_PRESETS: Record<TrackPresetId, TrackPreset> = {
  ramp: {
    id: 'ramp',
    label: 'Straight ramp',
    xMin: -6,
    xMax: 6,
    defaultStartX: -5.4,
    startDirection: 1,
    y: (x) => 1.72 - 0.22 * x,
    dy: () => -0.22,
    d2y: () => 0,
  },
  valley: {
    id: 'valley',
    label: 'Parabolic valley',
    xMin: -6,
    xMax: 6,
    defaultStartX: -5.15,
    startDirection: 1,
    y: (x) => 0.34 + 0.062 * x * x,
    dy: (x) => 0.124 * x,
    d2y: () => 0.124,
  },
  hill: {
    id: 'hill',
    label: 'Hill / turning point',
    xMin: -6,
    xMax: 6,
    defaultStartX: -5.25,
    startDirection: 1,
    y: (x) => 0.58 + 2.18 * Math.exp(-(x * x) / 3.9),
    dy: (x) => 2.18 * Math.exp(-(x * x) / 3.9) * ((-2 * x) / 3.9),
    d2y: (x) => {
      const ex = 2.18 * Math.exp(-(x * x) / 3.9);
      return ex * ((4 * x * x) / (3.9 * 3.9) - 2 / 3.9);
    },
  },
};

const PRESET_ORDER: TrackPresetId[] = ['valley', 'hill', 'ramp'];

const DEFAULT_PARAMS: Params = {
  mass: 2.0,
  initialSpeed: 3.6,
  preset: 'hill',
  startX: -5.25,
  frictionEnabled: false,
  muK: 0.08,
  showEnergyBars: true,
  showComponents: false,
};

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function sanitizeParams(raw: Partial<Params>): Params {
  const presetId: TrackPresetId =
    raw.preset === 'ramp' || raw.preset === 'valley' || raw.preset === 'hill'
      ? raw.preset
      : DEFAULT_PARAMS.preset;
  const preset = TRACK_PRESETS[presetId];
  const startX = Number.isFinite(raw.startX)
    ? clamp(raw.startX as number, preset.xMin + 0.3, preset.xMax - 0.3)
    : preset.defaultStartX;
  return {
    mass: clamp(Number.isFinite(raw.mass) ? (raw.mass as number) : DEFAULT_PARAMS.mass, 0.5, 8),
    initialSpeed: clamp(
      Number.isFinite(raw.initialSpeed) ? (raw.initialSpeed as number) : DEFAULT_PARAMS.initialSpeed,
      0,
      9
    ),
    preset: presetId,
    startX,
    frictionEnabled: Boolean(raw.frictionEnabled),
    muK: clamp(Number.isFinite(raw.muK) ? (raw.muK as number) : DEFAULT_PARAMS.muK, 0, 0.35),
    showEnergyBars: raw.showEnergyBars ?? true,
    showComponents: Boolean(raw.showComponents),
  };
}

/** Specific normal force N/m = g cos(θ) + v^2 κ along a constrained track rail y(x). */
function specificNormalLoad(preset: TrackPreset, x: number, speedSq: number): number {
  const slope = preset.dy(x);
  const sec = Math.sqrt(1 + slope * slope);
  const cosTheta = 1 / sec;
  const kappa = preset.d2y(x) / (sec * sec * sec);
  return g * cosTheta + speedSq * kappa;
}

export default function WorkEnergyTrack() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackGeomRef = useRef({
    boxX: 48,
    boxW: 360,
    xMin: -6,
    xMax: 6,
    cartPx: 120,
    cartPy: 220,
  });
  const draggingCartRef = useRef(false);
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
  const [playbackRate, setPlaybackRate] = useState<number>(0.5);
  const [showValues, setShowValues] = useState<boolean>(false);
  const [hoverCart, setHoverCart] = useState<boolean>(false);
  const [isDraggingCart, setIsDraggingCart] = useState<boolean>(false);
  const [state, setState] = useState<SimState>(() => createInitialState(params));

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    const parsed = parseUrlParams(searchParams, params);
    const nextPreset =
      parsed.preset === 'ramp' || parsed.preset === 'valley' || parsed.preset === 'hill'
        ? parsed.preset
        : params.preset;
    const hasStartParam = searchParams.has('startX');
    const next = sanitizeParams({
      ...parsed,
      preset: nextPreset,
      startX: hasStartParam ? parsed.startX : TRACK_PRESETS[nextPreset].defaultStartX,
    });
    setParams(next);
    setState(createInitialState(next));
  }

  const preset = TRACK_PRESETS[params.preset];
  const metrics = useMemo(() => computeMetrics(params, state), [params, state]);
  const turningPoints = useMemo(
    () => findTurningPoints(preset, state.energyPerMass),
    [preset, state.energyPerMass]
  );

  const physicsStep = useCallback(
    (dt: number) => {
      const effDt = dt * playbackRate;
      if (effDt <= 0) return;
      setState((prev) => advanceState(prev, effDt, params));
    },
    [params, playbackRate]
  );

  const resetToInitial = useCallback(() => {
    setState(createInitialState(params));
  }, [params]);

  const { isRunning, toggle, pause, reset, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: resetToInitial,
    maxDt: 0.035,
    fixedDt: 0.008,
  });

  const handleStep = () => {
    if (isRunning) pause();
    setState((prev) => advanceState(prev, 0.05, params));
  };

  const handleApplyChallenge = useCallback((setup: Record<string, unknown>) => {
    setParams((prev) => {
      const nextPreset =
        typeof setup.preset === 'string' && setup.preset in TRACK_PRESETS
          ? (setup.preset as TrackPresetId)
          : prev.preset;
      const next = sanitizeParams({
        ...prev,
        ...(setup as Partial<Params>),
        preset: nextPreset,
        startX:
          typeof setup.startX === 'number'
            ? setup.startX
            : TRACK_PRESETS[nextPreset].defaultStartX,
      });
      setState(createInitialState(next));
      return next;
    });
  }, []);

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['work-energy-track']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number.parseFloat(e.target.value);
    if (!Number.isFinite(value)) return;
    const name = e.target.name;
    if (name === 'mass') {
      setParams((prev) => sanitizeParams({ ...prev, mass: value }));
      return;
    }
    if (name === 'initialSpeed') {
      const next = sanitizeParams({ ...params, initialSpeed: value });
      setParams(next);
      setState(createInitialState(next));
      return;
    }
    if (name === 'startX') {
      if (isRunning) pause();
      const next = sanitizeParams({ ...params, startX: value });
      setParams(next);
      setState(createInitialState(next));
      return;
    }
    if (name === 'muK') {
      setParams((prev) => sanitizeParams({ ...prev, muK: value }));
    }
  };

  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextPreset = e.target.value as TrackPresetId;
    if (TRACK_PRESETS[nextPreset]) {
      if (isRunning) pause();
      const next = sanitizeParams({
        ...params,
        preset: nextPreset,
        startX: TRACK_PRESETS[nextPreset].defaultStartX,
      });
      setParams(next);
      setState(createInitialState(next));
    }
  };

  // ── Direct Pointer Dragging of Cart Along Track ───────────────────────────
  const updateStartFromPx = (px: number) => {
    const { boxX, boxW, xMin, xMax } = trackGeomRef.current;
    const rawX = xMin + ((px - boxX) / Math.max(20, boxW)) * (xMax - xMin);
    const snapped = Math.round(clamp(rawX, xMin + 0.3, xMax - 0.3) * 20) / 20;
    const dir: 1 | -1 = snapped <= 0 ? 1 : -1;
    setParams((prev) => {
      const next = { ...prev, startX: snapped };
      const energyPerMass = 0.5 * next.initialSpeed * next.initialSpeed + g * TRACK_PRESETS[next.preset].y(snapped);
      setState({
        x: snapped,
        direction: next.preset === 'ramp' ? 1 : dir,
        energyPerMass,
        dissipatedPerMass: 0,
        elapsed: 0,
        strobe: [],
      });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { cartPx, cartPy, boxX, boxW } = trackGeomRef.current;
    if (Math.hypot(px - cartPx, py - cartPy) < 40 || (px >= boxX && px <= boxX + boxW && py < 390)) {
      if (isRunning) pause();
      draggingCartRef.current = true;
      setIsDraggingCart(true);
      updateStartFromPx(px);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (draggingCartRef.current) {
      updateStartFromPx(px);
    } else {
      const { cartPx, cartPy } = trackGeomRef.current;
      setHoverCart(Math.hypot(px - cartPx, py - cartPy) < 36);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingCartRef.current) {
      draggingCartRef.current = false;
      setIsDraggingCart(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // ── Side-by-Side Render: Track + Cart FBD (Left) & Sticky Energy Ledger (Right)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: width, h: height, s } = fitStage(canvas, 440);
    if (width < 20 || height < 20) return;

    const theme = getCanvasTheme();

    drawCoordinateGrid(ctx, width, height, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const showBars = params.showEnergyBars;
    const sideBySide = showBars && width >= 520;
    const ledgerW = sideBySide ? Math.round(clamp(width * 0.33, 196, 236)) : 0;
    const trackPaneW = sideBySide ? width - ledgerW - 10 : width;
    const trackPaneH = !showBars || sideBySide ? height : Math.round(height * 0.62);

    const trackBox = {
      x: 44,
      y: 26,
      w: Math.max(80, trackPaneW - 64),
      h: Math.max(80, trackPaneH - 88),
    };

    const profile = sampleTrack(preset, 200);
    const yMinRaw = Math.min(...profile.map((pt) => pt.y));
    const yMaxRaw = Math.max(...profile.map((pt) => pt.y), state.energyPerMass / g);
    const yPad = Math.max(0.22, (yMaxRaw - yMinRaw) * 0.18);
    const yMin = Math.max(0, yMinRaw - yPad);
    const yMax = yMaxRaw + yPad;
    const mapX = (x: number) =>
      trackBox.x + ((x - preset.xMin) / (preset.xMax - preset.xMin)) * trackBox.w;
    const mapY = (y: number) =>
      trackBox.y + ((yMax - y) / Math.max(0.1, yMax - yMin)) * trackBox.h;

    const cartPos = drawTrackScene(ctx, {
      preset,
      profile,
      state,
      params,
      metrics,
      turningPoints,
      mapX,
      mapY,
      trackBox,
      paneW: trackPaneW,
      paneH: trackPaneH,
      theme,
      s,
    });

    trackGeomRef.current = {
      boxX: trackBox.x,
      boxW: trackBox.w,
      xMin: preset.xMin,
      xMax: preset.xMax,
      cartPx: cartPos.cartCx,
      cartPy: cartPos.cartCy,
    };

    if (showBars) {
      const barRect = sideBySide
        ? { x: trackPaneW + 2, y: 14, w: ledgerW - 14, h: height - 28 }
        : { x: 16, y: trackPaneH + 8, w: width - 32, h: height - trackPaneH - 18 };
      drawEnergyBars(ctx, barRect, metrics, theme, s);
    }
  }, [params, preset, state, metrics, turningPoints, fontsReady, stageGen, themeRevision]);

  const nearTurningPoint =
    state.elapsed > 0.08 &&
    metrics.speed < 0.28 &&
    Math.abs(preset.dy(state.x)) > 0.04 &&
    state.x > preset.xMin + 0.15 &&
    state.x < preset.xMax - 0.15;

  return (
    <SimulationLayout
      title="Work and Mechanical Energy on a Track"
      description="Drag the cart along the track to set release height $y_0$, watching $K$ and $U_g$ trade against total mechanical energy $E_{\text{mech}}$."
      slug="work-energy-track"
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
          <button type="button" className="secondary" onClick={handleStep} title="Advance by +0.05 s">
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
            <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{v},\,K" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_g,\,U_g" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_N" />
            </span>
            {params.frictionEnabled && (
              <span className="sim-legend-item" style={{ color: 'var(--color-friction)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{f}_k,\,E_{\text{diss}}" />
              </span>
            )}
            <span
              className={`sim-regime-badge ${
                nearTurningPoint
                  ? 'is-kinetic'
                  : params.frictionEnabled
                    ? 'is-kinetic'
                    : 'is-static'
              }`}
            >
              {nearTurningPoint
                ? 'Turning point (K ≈ 0)'
                : params.frictionEnabled
                  ? 'Friction active'
                  : 'Conservative'}
            </span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '440px' }}>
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
                cursor: isDraggingCart ? 'grabbing' : hoverCart ? 'grab' : 'pointer',
                touchAction: 'none',
              }}
            />
          </div>

          {showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="K" /> = <strong>{metrics.kinetic.toFixed(1)} J</strong>,{' '}
                <InlineMath math="U_g" /> = <strong>{metrics.potential.toFixed(1)} J</strong>,{' '}
                <InlineMath math="E_{\text{mech}}" /> ={' '}
                <strong>{metrics.mechanical.toFixed(1)} J</strong>
                {params.frictionEnabled && (
                  <>
                    , <InlineMath math="E_{\text{diss}}" /> ={' '}
                    <strong>{metrics.dissipated.toFixed(1)} J</strong>
                  </>
                )}
              </span>
              <span style={{ marginLeft: 'auto' }}>
                <InlineMath math="v" /> = <strong>{metrics.speed.toFixed(2)} m/s</strong>,{' '}
                <InlineMath math="y" /> = <strong>{metrics.height.toFixed(2)} m</strong>,{' '}
                <InlineMath math="W_g" /> = <strong>{metrics.workGravity.toFixed(1)} J</strong>
                {params.frictionEnabled && (
                  <>
                    , <InlineMath math="W_f" /> ={' '}
                    <strong>{metrics.workFriction.toFixed(1)} J</strong>
                  </>
                )}
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            Along a constrained profile <InlineMath math="y(x)" />, kinetic and gravitational
            potential energy sum to mechanical energy:
          </p>
          <BlockMath math="K = \frac{1}{2}mv^2, \qquad U_g = mgy(x), \qquad E_{\text{mech}} = K + U_g" />
          <p>
            The track normal load combines slope angle <InlineMath math="\theta" /> and path
            curvature <InlineMath math="\kappa" />:
          </p>
          <BlockMath math="F_N = mg\cos\theta + mv^2\kappa" />
          <p>
            With friction off, <InlineMath math="W_N = 0" /> and{' '}
            <InlineMath math="E_{\text{mech}}" /> stays constant. With kinetic friction on,{' '}
            <InlineMath math="f_k = \mu_k |F_N|" /> performs negative work{' '}
            <InlineMath math="W_f = -\int f_k\,\mathrm{d}s" />, converting mechanical energy into{' '}
            <InlineMath math="E_{\text{diss}} = -W_f" />.
          </p>
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="we-preset">Track profile</label>
            <select id="we-preset" value={params.preset} onChange={handlePresetChange}>
              {PRESET_ORDER.map((presetId) => (
                <option key={presetId} value={presetId}>
                  {TRACK_PRESETS[presetId].label}
                </option>
              ))}
            </select>
          </div>

          <ControlRow
            label={
              <>
                Mass <InlineMath math="m" /> (kg)
              </>
            }
            name="mass"
            min={0.5}
            max={8}
            step={0.1}
            value={params.mass}
            onChange={handleNumberChange}
            onReset={() => setParams((p) => sanitizeParams({ ...p, mass: DEFAULT_PARAMS.mass }))}
          />
          <ControlRow
            label={
              <>
                Initial <InlineMath math="v_0" /> (m/s)
              </>
            }
            name="initialSpeed"
            min={0}
            max={9}
            step={0.1}
            value={params.initialSpeed}
            onChange={handleNumberChange}
            onReset={() => {
              const next = sanitizeParams({ ...params, initialSpeed: DEFAULT_PARAMS.initialSpeed });
              setParams(next);
              setState(createInitialState(next));
            }}
          />
          <ControlRow
            label={
              <>
                Release <InlineMath math="x_0" /> (m)
              </>
            }
            name="startX"
            min={preset.xMin + 0.3}
            max={preset.xMax - 0.3}
            step={0.05}
            value={params.startX}
            onChange={handleNumberChange}
            onReset={() => {
              const next = sanitizeParams({ ...params, startX: preset.defaultStartX });
              setParams(next);
              setState(createInitialState(next));
            }}
          />
          {params.frictionEnabled && (
            <ControlRow
              label={
                <>
                  Kinetic <InlineMath math="\mu_k" />
                </>
              }
              name="muK"
              min={0}
              max={0.35}
              step={0.01}
              value={params.muK}
              onChange={handleNumberChange}
              onReset={() => setParams((p) => sanitizeParams({ ...p, muK: DEFAULT_PARAMS.muK }))}
            />
          )}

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
                checked={params.frictionEnabled}
                onChange={(e) =>
                  setParams((p) => ({ ...p, frictionEnabled: e.target.checked }))
                }
              />
              <span>Kinetic friction</span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={params.showComponents}
                onChange={(e) =>
                  setParams((p) => ({ ...p, showComponents: e.target.checked }))
                }
              />
              <span>
                Components (<InlineMath math="\vec{F}_{g,\parallel}, \vec{F}_{g,\perp}" />)
              </span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={params.showEnergyBars}
                onChange={(e) =>
                  setParams((p) => ({ ...p, showEnergyBars: e.target.checked }))
                }
              />
              <span>Energy bars</span>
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

function createInitialState(params: Params): SimState {
  const preset = TRACK_PRESETS[params.preset];
  const x0 = clamp(params.startX, preset.xMin + 0.3, preset.xMax - 0.3);
  const energyPerMass = 0.5 * params.initialSpeed * params.initialSpeed + g * preset.y(x0);
  const dir: 1 | -1 = preset.id === 'ramp' ? 1 : x0 <= 0 ? 1 : -1;
  return {
    x: x0,
    direction: dir,
    energyPerMass,
    dissipatedPerMass: 0,
    elapsed: 0,
    strobe: [],
  };
}

function advanceState(prev: SimState, dt: number, params: Params): SimState {
  if (!Number.isFinite(dt) || dt <= 0) return prev;

  const preset = TRACK_PRESETS[params.preset];
  const steps = Math.max(1, Math.ceil(dt / 0.006));
  const subDt = dt / steps;

  let x = clamp(prev.x, preset.xMin, preset.xMax);
  let direction: 1 | -1 = prev.direction >= 0 ? 1 : -1;
  let energyPerMass = Math.max(prev.energyPerMass, potentialPerMass(preset, x));
  let dissipatedPerMass = Math.max(0, prev.dissipatedPerMass);

  for (let i = 0; i < steps; i += 1) {
    const kineticPerMass = Math.max(0, energyPerMass - potentialPerMass(preset, x));
    const speedSq = 2 * kineticPerMass;
    const speed = Math.sqrt(speedSq);

    const lossRateAt = (pos: number, vSq: number) =>
      params.frictionEnabled ? params.muK * Math.abs(specificNormalLoad(preset, pos, vSq)) : 0;

    if (speed < 0.012) {
      // Static/low-speed hold if slope is gentler than kinetic friction angle on the rail
      const slope = Math.abs(preset.dy(x));
      if (params.frictionEnabled && slope <= params.muK * 1.02) {
        break;
      }
      const downhill = downhillDirection(preset, x, direction);
      const nudged = nudgeWithinEnergySurface(preset, x, downhill, energyPerMass);
      if (Math.abs(nudged - x) < 1e-6) break;
      direction = downhill;
      x = nudged;
      continue;
    }

    const slope = preset.dy(x);
    const dsDx = Math.sqrt(1 + slope * slope);
    const proposedX = x + (direction * speed * subDt) / dsDx;
    const targetX = clamp(proposedX, preset.xMin, preset.xMax);
    const boundaryHit = targetX !== proposedX;
    const ds = arcLength(preset, x, targetX, 6);
    const midX = 0.5 * (x + targetX);
    const lossPerMeter = lossRateAt(midX, speedSq);
    const targetEnergy = energyPerMass - lossPerMeter * ds;
    const targetKineticPerMass = targetEnergy - potentialPerMass(preset, targetX);

    if (targetKineticPerMass < -1e-5) {
      const turnX = findReachableLimit(preset, x, targetX, energyPerMass, lossPerMeter);
      const traveled = arcLength(preset, x, turnX, 6);
      const loss = lossPerMeter * traveled;
      energyPerMass = Math.max(potentialPerMass(preset, turnX), energyPerMass - loss);
      dissipatedPerMass += loss;
      direction = downhillDirection(preset, turnX, direction);
      x = nudgeWithinEnergySurface(preset, turnX, direction, energyPerMass);
    } else {
      x = targetX;
      energyPerMass = Math.max(targetEnergy, potentialPerMass(preset, x));
      dissipatedPerMass += lossPerMeter * ds;

      if (boundaryHit) {
        direction = direction === 1 ? -1 : 1;
        x = nudgeWithinEnergySurface(preset, x, direction, energyPerMass);
      }
    }
  }

  const nextElapsed = prev.elapsed + dt;
  let strobe = prev.strobe;
  if (Math.floor(nextElapsed / 0.25) > Math.floor(prev.elapsed / 0.25)) {
    strobe = [...prev.strobe.slice(-16), x];
  }

  return {
    x,
    direction,
    energyPerMass,
    dissipatedPerMass,
    elapsed: nextElapsed,
    strobe,
  };
}

function computeMetrics(params: Params, state: SimState): Metrics {
  const preset = TRACK_PRESETS[params.preset];
  const height = preset.y(state.x);
  const initialHeight = preset.y(params.startX);
  const kineticPerMass = Math.max(0, state.energyPerMass - g * height);
  const speedSq = 2 * kineticPerMass;
  const speed = Math.sqrt(speedSq);
  const specN = specificNormalLoad(preset, state.x, speedSq);
  const normalForce = params.mass * specN;
  const frictionForce = params.frictionEnabled && speed > 0.03 ? params.muK * Math.abs(normalForce) : 0;

  const kinetic = params.mass * kineticPerMass;
  const potential = params.mass * g * height;
  const mechanical = kinetic + potential;
  const initialMechanical =
    params.mass * (0.5 * params.initialSpeed * params.initialSpeed + g * initialHeight);
  const workGravity = params.mass * g * (initialHeight - height);
  const dissipated = params.mass * state.dissipatedPerMass;
  const workFriction = -dissipated;

  return {
    height,
    speed,
    normalForce,
    frictionForce,
    kinetic,
    potential,
    mechanical,
    initialMechanical,
    workGravity,
    workFriction,
    dissipated,
  };
}

function drawTrackScene(
  ctx: CanvasRenderingContext2D,
  opts: {
    preset: TrackPreset;
    profile: { x: number; y: number }[];
    state: SimState;
    params: Params;
    metrics: Metrics;
    turningPoints: number[];
    mapX: (x: number) => number;
    mapY: (y: number) => number;
    trackBox: { x: number; y: number; w: number; h: number };
    paneW: number;
    paneH: number;
    theme: CanvasTheme;
    s: number;
  }
): { cartCx: number; cartCy: number } {
  const { preset, profile, state, params, metrics, turningPoints, mapX, mapY, trackBox, paneW, paneH, theme, s } =
    opts;
  const scene = createSceneLayout(paneW, paneH, Math.round(10 * s));
  const axisY = trackBox.y + trackBox.h + 16;

  ctx.save();
  // Horizontal position ruler x (m)
  ctx.strokeStyle = theme.axis;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(trackBox.x, axisY);
  ctx.lineTo(trackBox.x + trackBox.w, axisY);
  ctx.stroke();

  for (let tick = Math.ceil(preset.xMin / 2) * 2; tick <= preset.xMax; tick += 2) {
    const px = mapX(tick);
    ctx.beginPath();
    ctx.moveTo(px, axisY - 4);
    ctx.lineTo(px, axisY + 4);
    ctx.stroke();
    drawMixedText(ctx, px, axisY + 8, [{ text: tick.toFixed(0) }], {
      fontSize: 12,
      color: theme.inkMuted,
      align: 'center',
      baseline: 'top',
      halo: theme.halo,
      adaptDark: true,
    });
  }
  drawMixedText(
    ctx,
    trackBox.x + trackBox.w / 2,
    axisY + 25,
    [{ text: 'Position ', sans: true }, { text: 'x', italic: true }, { text: ' (m)', sans: true }],
    {
      fontSize: 12.5,
      color: theme.inkMuted,
      align: 'center',
      baseline: 'top',
      halo: theme.halo,
      adaptDark: true,
    }
  );
  scene.addBox(trackBox.x, axisY - 6, trackBox.w, 40, 2);

  // Dashed mechanical-energy ceiling line y_max = E_mech / (mg)
  const energyHeight = state.energyPerMass / g;
  const energyY = mapY(energyHeight);
  if (energyY > trackBox.y - 8 && energyY < axisY - 8) {
    ctx.strokeStyle = theme.isDark ? '#93c5fd' : '#1d4ed8';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(trackBox.x, energyY);
    ctx.lineTo(trackBox.x + trackBox.w, energyY);
    ctx.stroke();
    ctx.setLineDash([]);
    drawMixedText(
      ctx,
      trackBox.x + trackBox.w - 4,
      energyY - 6,
      [
        { text: 'E', italic: true },
        { text: 'mech', subscript: true },
        { text: ' / (' },
        { text: 'mg', italic: true },
        { text: ')' },
      ],
      {
        fontSize: 12.5,
        color: theme.isDark ? '#93c5fd' : '#1d4ed8',
        align: 'right',
        baseline: 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );
    scene.addBox(trackBox.x + trackBox.w - 95, energyY - 22, 95, 20, 2);
  }

  // Track rail curve
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = theme.isDark ? '#334155' : '#cbd5e1';
  ctx.lineWidth = 8 * s;
  ctx.beginPath();
  profile.forEach((pt, i) => {
    const px = mapX(pt.x);
    const py = mapY(pt.y);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.strokeStyle = theme.surfaceStroke;
  ctx.lineWidth = 3.2 * s;
  ctx.beginPath();
  profile.forEach((pt, i) => {
    const px = mapX(pt.x);
    const py = mapY(pt.y);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  drawEndStop(ctx, mapX(preset.xMin), mapY(preset.y(preset.xMin)), -1, theme);
  drawEndStop(ctx, mapX(preset.xMax), mapY(preset.y(preset.xMax)), 1, theme);

  // Equal-Δt stroboscopic dots along the track rail (bunching at turning points, wide in valleys)
  if (state.strobe.length > 0) {
    ctx.save();
    ctx.fillStyle = theme.isDark ? 'rgba(110, 231, 183, 0.72)' : 'rgba(4, 120, 87, 0.55)';
    for (const sx of state.strobe) {
      ctx.beginPath();
      ctx.arc(mapX(sx), mapY(preset.y(sx)), 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Turning point markers where E_mech = U_g (K = 0)
  turningPoints.forEach((turnX) => {
    if (turnX <= preset.xMin + 0.08 || turnX >= preset.xMax - 0.08) return;
    const px = mapX(turnX);
    const py = mapY(preset.y(turnX));
    ctx.strokeStyle = theme.isDark ? '#fbbf24' : '#b45309';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(px, py - 38 * s);
    ctx.lineTo(px, py + 16 * s);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = theme.isDark ? '#fbbf24' : '#b45309';
    ctx.beginPath();
    ctx.arc(px, py, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();

    drawMixedText(
      ctx,
      px,
      py - 42 * s,
      [{ text: 'K', italic: true }, { text: ' = 0' }],
      {
        fontSize: 12,
        color: theme.isDark ? '#fbbf24' : '#b45309',
        align: 'center',
        baseline: 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );
    scene.addBox(px - 22, py - 56 * s, 44, 18, 2);
  });

  // Cart position & orientation
  const x = state.x;
  const y = preset.y(x);
  const slope = preset.dy(x);
  const dsDx = Math.sqrt(1 + slope * slope);
  const tangentAngle = Math.atan2(-slope / dsDx, 1 / dsDx);
  const velocityAngle = state.direction === 1 ? tangentAngle : tangentAngle + Math.PI;
  const normalX = -slope / dsDx;
  const normalY = 1 / dsDx;
  const upwardNormalAngle = Math.atan2(-normalY, normalX);

  const trackPx = mapX(x);
  const trackPy = mapY(y);
  const cartCx = trackPx + normalX * 18 * s;
  const cartCy = trackPy - normalY * 18 * s;

  ctx.save();
  ctx.translate(cartCx, cartCy);
  ctx.rotate(tangentAngle);
  ctx.fillStyle = theme.surfaceFill;
  ctx.strokeStyle = theme.surfaceStroke;
  ctx.lineWidth = 2 * s;
  ctx.fillRect(-25 * s, -14 * s, 50 * s, 26 * s);
  ctx.strokeRect(-25 * s, -14 * s, 50 * s, 26 * s);

  drawMixedText(ctx, 0, -1 * s, [{ text: 'm', italic: true }], {
    fontSize: Math.round(14.5 * s),
    color: theme.ink,
    align: 'center',
    baseline: 'middle',
    halo: false,
    adaptDark: true,
  });

  ctx.fillStyle = theme.inkMuted;
  ctx.beginPath();
  ctx.arc(-14 * s, 13 * s, 4.8 * s, 0, Math.PI * 2);
  ctx.arc(14 * s, 13 * s, 4.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  scene.addCircle(cartCx, cartCy, 26 * s, 4);

  // Force & Velocity Vectors: radiate from outward cart faces so shafts never cross 'm' inside the cart
  const lw = 3.8 * s;
  const fs = Math.round(15.5 * s);
  const fgMag = params.mass * g;
  const fgLen = clamp(32 * s + fgMag * 1.15 * s, 44 * s, 86 * s);
  const fnRatio = metrics.normalForce / Math.max(fgMag, 1e-6);
  const fnLen =
    Math.abs(fnRatio) > 0.04 ? clamp(Math.abs(fnRatio) * fgLen, 20 * s, 96 * s) : 0;
  const fnAngle = fnRatio >= 0 ? upwardNormalAngle : upwardNormalAngle + Math.PI;

  // Outward anchor points on cart perimeter
  const gStartX = cartCx;
  const gStartY = cartCy + 13 * s;
  const nStartX = cartCx + normalX * 14 * s;
  const nStartY = cartCy - normalY * 14 * s;
  const vStartX = cartCx + Math.cos(velocityAngle) * 25 * s;
  const vStartY = cartCy + Math.sin(velocityAngle) * 25 * s;
  const fStartX = trackPx - Math.cos(velocityAngle) * 14 * s;
  const fStartY = trackPy - Math.sin(velocityAngle) * 14 * s;

  // Pre-register vertical \vec{F}_g shaft so component labels stay strictly clear of it
  const gTipX = gStartX;
  const gTipY = gStartY + fgLen;
  scene.addSegment(gStartX, gStartY, gTipX, gTipY, 5 * s);

  // Optional rectangular decomposition of \vec{F}_g into \vec{F}_{g,\perp} and \vec{F}_{g,\parallel}
  if (params.showComponents) {
    const cosTh = 1 / dsDx;
    const sinTh = Math.abs(slope) / dsDx;
    const fgPerpLen = fgLen * cosTh;
    const fgParLen = fgLen * sinTh;
    const intoTrackAngle = upwardNormalAngle + Math.PI;
    const downSlopeAngle = slope >= 0 ? tangentAngle + Math.PI : tangentAngle;

    const perpEndX = gStartX + fgPerpLen * Math.cos(intoTrackAngle);
    const perpEndY = gStartY + fgPerpLen * Math.sin(intoTrackAngle);
    const gColor = resolveColor('var(--color-gravity)', true);

    ctx.save();
    ctx.strokeStyle = gColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(perpEndX, perpEndY);
    ctx.lineTo(gTipX, gTipY);
    ctx.stroke();
    ctx.restore();

    if (fgPerpLen >= 16 * s) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.setLineDash([5, 4]);
      const tipPerp = drawArrow(ctx, gStartX, gStartY, fgPerpLen, intoTrackAngle, gColor, 2.6 * s, theme.halo);
      ctx.restore();
      scene.addSegment(gStartX, gStartY, tipPerp.hx, tipPerp.hy, 4 * s);
      // Step outward horizontally away from vertical \vec{F}_g
      const perpOutX = Math.cos(intoTrackAngle) >= 0 ? 1 : -1;
      scene.placeSideLabel(
        ctx,
        [
          { text: 'F', italic: true, vector: true },
          { text: 'g,⊥', subscript: true },
        ],
        {
          x1: gStartX,
          y1: gStartY,
          x2: tipPerp.hx,
          y2: tipPerp.hy,
          outwardNormal: { x: perpOutX, y: 0.2 },
          fontSize: Math.round(13.5 * s),
          color: gColor,
          halo: theme.halo,
          adaptDark: true,
          gap: Math.round(8 * s),
        }
      );
    }

    if (fgParLen >= 3 * s) {
      const parStartX = cartCx + Math.cos(downSlopeAngle) * 25 * s;
      const parStartY = cartCy + Math.sin(downSlopeAngle) * 25 * s;
      const drawnParLen = Math.max(20 * s, fgParLen * 1.35);
      ctx.save();
      ctx.globalAlpha = 0.88;
      const tipPar = drawArrow(ctx, parStartX, parStartY, drawnParLen, downSlopeAngle, gColor, 2.8 * s, theme.halo);
      ctx.restore();
      scene.addSegment(parStartX, parStartY, tipPar.hx, tipPar.hy, 4 * s);
      scene.placeVectorLabel(
        ctx,
        [
          { text: 'F', italic: true, vector: true },
          { text: 'g,∥', subscript: true },
        ],
        {
          originX: parStartX,
          originY: parStartY,
          tipX: tipPar.hx,
          tipY: tipPar.hy,
          angle: downSlopeAngle,
          fontSize: Math.round(13.5 * s),
          color: gColor,
          halo: theme.halo,
          adaptDark: true,
          gap: 8 * s,
          minReach: 18 * s,
          preferredSide: -1,
        }
      );
    }
  }

  // Gravitational force \vec{F}_g (vertical downward from bottom edge of cart)
  const gColorMain = resolveColor('var(--color-gravity)', true);
  const tipG = drawArrow(ctx, gStartX, gStartY, fgLen, Math.PI / 2, gColorMain, lw, theme.halo);
  scene.placeVectorLabel(
    ctx,
    [
      { text: 'F', italic: true, vector: true },
      { text: 'g', subscript: true },
    ],
    {
      originX: gStartX,
      originY: gStartY,
      tipX: tipG.hx,
      tipY: tipG.hy,
      angle: Math.PI / 2,
      fontSize: fs,
      color: gColorMain,
      halo: theme.halo,
      adaptDark: true,
      gap: 9 * s,
      minReach: 22 * s,
      preferredSide: slope <= 0 ? -1 : 1, // Step opposite \vec{F}_{g,\perp} when components are shown
    }
  );

  // Track normal force \vec{F}_N (outward from cart roof)
  if (fnLen > 0) {
    scene.drawVectorWithLabel(ctx, {
      x: nStartX,
      y: nStartY,
      len: fnLen,
      angle: fnAngle,
      color: 'var(--color-normal)',
      label: [
        { text: 'F', italic: true, vector: true },
        { text: 'N', subscript: true },
      ],
      lineWidth: lw,
      fontSize: fs,
      halo: theme.halo,
      adaptDark: true,
      gap: 9 * s,
      minReach: 22 * s,
      preferredSide: -1,
    });
  }

  // Velocity \vec{v} (from front nose of cart)
  if (metrics.speed > 0.06) {
    const vLen = clamp(metrics.speed * 9.5 * s, 22 * s, 74 * s);
    scene.drawVectorWithLabel(ctx, {
      x: vStartX,
      y: vStartY,
      len: vLen,
      angle: velocityAngle,
      color: 'var(--color-vel)',
      label: [{ text: 'v', italic: true, vector: true }],
      lineWidth: lw,
      fontSize: fs,
      halo: theme.halo,
      adaptDark: true,
      gap: 9 * s,
      minReach: 20 * s,
      preferredSide: 1,
    });
  }

  // Kinetic friction \vec{f}_k along the rail contact surface opposing motion
  if (params.frictionEnabled && metrics.frictionForce > 0.05) {
    const fAngle = velocityAngle + Math.PI;
    const fkLen = clamp((metrics.frictionForce / Math.max(fgMag, 1e-6)) * fgLen * 2.2, 20 * s, 68 * s);
    scene.drawVectorWithLabel(ctx, {
      x: fStartX,
      y: fStartY,
      len: fkLen,
      angle: fAngle,
      color: 'var(--color-friction)',
      label: [
        { text: 'f', italic: true, vector: true },
        { text: 'k', subscript: true },
      ],
      lineWidth: 3.4 * s,
      fontSize: fs,
      halo: theme.halo,
      adaptDark: true,
      gap: 8 * s,
      minReach: 18 * s,
      preferredSide: -1,
    });
  }

  return { cartCx, cartCy };
}

function drawEnergyBars(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  metrics: Metrics,
  theme: CanvasTheme,
  s: number
) {
  ctx.save();
  ctx.fillStyle = theme.badgeBg;
  ctx.strokeStyle = theme.badgeBorder;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 2);
  ctx.fill();
  ctx.stroke();

  drawMixedText(ctx, rect.x + 12, rect.y + 12, [{ text: 'Energy ledger (J)', sans: true }], {
    fontSize: Math.round(13 * s),
    color: theme.ink,
    align: 'left',
    baseline: 'top',
    halo: false,
    adaptDark: true,
  });

  const entries = [
    {
      label: [{ text: 'K', italic: true }],
      value: metrics.kinetic,
      color: resolveColor('var(--color-vel)', true),
    },
    {
      label: [
        { text: 'U', italic: true },
        { text: 'g', subscript: true },
      ],
      value: metrics.potential,
      color: resolveColor('var(--color-gravity)', true),
    },
    {
      label: [
        { text: 'E', italic: true },
        { text: 'mech', subscript: true },
      ],
      value: metrics.mechanical,
      color: resolveColor('var(--color-force-app)', true),
    },
    {
      label: [
        { text: 'E', italic: true },
        { text: 'diss', subscript: true },
      ],
      value: metrics.dissipated,
      color: resolveColor('var(--color-friction)', true),
    },
  ];

  const maxEnergy =
    Math.max(1, metrics.initialMechanical, ...entries.map((entry) => entry.value)) * 1.18;
  const chart = {
    x: rect.x + 14,
    y: rect.y + 42,
    w: rect.w - 28,
    h: Math.max(60, rect.h - 76),
  };
  const baseY = chart.y + chart.h;
  const slot = chart.w / entries.length;

  ctx.strokeStyle = theme.axis;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(chart.x, baseY);
  ctx.lineTo(chart.x + chart.w, baseY);
  ctx.stroke();

  // Initial mechanical energy reference line E_0
  const initialY = baseY - (metrics.initialMechanical / maxEnergy) * chart.h;
  ctx.strokeStyle = theme.inkMuted;
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(chart.x, initialY);
  ctx.lineTo(chart.x + chart.w, initialY);
  ctx.stroke();
  ctx.setLineDash([]);

  drawMixedText(
    ctx,
    chart.x + chart.w,
    initialY - 4,
    [
      { text: 'E', italic: true },
      { text: '0', subscript: true },
    ],
    {
      fontSize: 12,
      color: theme.inkMuted,
      align: 'right',
      baseline: 'bottom',
      halo: theme.badgeBg,
      adaptDark: true,
    }
  );

  entries.forEach((entry, i) => {
    const barW = Math.min(34, slot * 0.54);
    const cx = chart.x + slot * (i + 0.5);
    const barH = Math.max(0, (entry.value / maxEnergy) * chart.h);

    ctx.fillStyle = entry.color;
    ctx.fillRect(cx - barW / 2, baseY - barH, barW, barH);
    ctx.strokeStyle = theme.isDark ? 'rgba(248, 250, 252, 0.4)' : 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - barW / 2, baseY - barH, barW, barH);

    drawMixedText(ctx, cx, baseY + 8, entry.label, {
      fontSize: 13.5,
      color: theme.ink,
      align: 'center',
      baseline: 'top',
      halo: false,
      adaptDark: true,
    });
    drawMixedText(ctx, cx, baseY - barH - 4, [{ text: entry.value.toFixed(0) }], {
      fontSize: 11.5,
      color: theme.inkMuted,
      align: 'center',
      baseline: 'bottom',
      halo: theme.badgeBg,
      adaptDark: true,
    });
  });

  ctx.restore();
}

function drawEndStop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  direction: 1 | -1,
  theme: CanvasTheme
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction === 1 ? -0.25 : 0.25);
  ctx.strokeStyle = theme.inkMuted;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, 10);
  ctx.stroke();
  ctx.restore();
}

function sampleTrack(preset: TrackPreset, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const x = preset.xMin + (preset.xMax - preset.xMin) * t;
    return { x, y: preset.y(x) };
  });
}

function findTurningPoints(preset: TrackPreset, energyPerMass: number) {
  const roots: number[] = [];
  const samples = 260;
  let prevX = preset.xMin;
  let prevValue = potentialPerMass(preset, prevX) - energyPerMass;

  for (let i = 1; i <= samples; i += 1) {
    const x = preset.xMin + (preset.xMax - preset.xMin) * (i / samples);
    const value = potentialPerMass(preset, x) - energyPerMass;

    if (prevValue * value < 0) {
      roots.push(bisectRoot(preset, prevX, x, energyPerMass));
    } else if (Math.abs(value) < 0.004) {
      roots.push(x);
    }

    prevX = x;
    prevValue = value;
  }

  return roots
    .sort((a, b) => a - b)
    .filter((root, index, list) => index === 0 || Math.abs(root - list[index - 1]) > 0.08);
}

function bisectRoot(preset: TrackPreset, a: number, b: number, energyPerMass: number) {
  let lo = a;
  let hi = b;
  let loValue = potentialPerMass(preset, lo) - energyPerMass;

  for (let i = 0; i < 30; i += 1) {
    const mid = (lo + hi) / 2;
    const midValue = potentialPerMass(preset, mid) - energyPerMass;
    if (loValue * midValue <= 0) {
      hi = mid;
    } else {
      lo = mid;
      loValue = midValue;
    }
  }

  return (lo + hi) / 2;
}

function findReachableLimit(
  preset: TrackPreset,
  x0: number,
  x1: number,
  energyPerMass: number,
  lossPerMeter: number
) {
  let lo = 0;
  let hi = 1;

  for (let i = 0; i < 30; i += 1) {
    const mid = (lo + hi) / 2;
    const x = x0 + (x1 - x0) * mid;
    const remaining =
      energyPerMass - lossPerMeter * arcLength(preset, x0, x, 6) - potentialPerMass(preset, x);
    if (remaining >= 0) lo = mid;
    else hi = mid;
  }

  return x0 + (x1 - x0) * lo;
}

function nudgeWithinEnergySurface(
  preset: TrackPreset,
  x: number,
  direction: 1 | -1,
  energyPerMass: number
) {
  const distances = [TURN_NUDGE, TURN_NUDGE * 3, TURN_NUDGE * 8];
  for (const distance of distances) {
    const candidate = clamp(x + direction * distance, preset.xMin, preset.xMax);
    if (candidate !== x && potentialPerMass(preset, candidate) <= energyPerMass + 1e-6) {
      return candidate;
    }
  }
  return x;
}

function downhillDirection(preset: TrackPreset, x: number, fallbackDirection: 1 | -1): 1 | -1 {
  const slope = preset.dy(x);
  if (Math.abs(slope) < 0.015) return fallbackDirection === 1 ? -1 : 1;
  return slope > 0 ? -1 : 1;
}

function arcLength(preset: TrackPreset, a: number, b: number, segments: number) {
  if (Math.abs(a - b) < 1e-9) return 0;
  const n = Math.max(2, segments);
  const dx = (b - a) / n;
  let length = 0;
  let prev = Math.sqrt(1 + preset.dy(a) * preset.dy(a));

  for (let i = 1; i <= n; i += 1) {
    const x = a + dx * i;
    const current = Math.sqrt(1 + preset.dy(x) * preset.dy(x));
    length += (prev + current) * 0.5 * Math.abs(dx);
    prev = current;
  }

  return length;
}

function potentialPerMass(preset: TrackPreset, x: number) {
  return g * preset.y(clamp(x, preset.xMin, preset.xMax));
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
      <label htmlFor={`we-${name}`}>{label}</label>
      <input
        id={`we-${name}`}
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
