import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { Shuffle, Target } from 'lucide-react';
import {
  createSceneLayout,
  drawArrow,
  drawCoordinateGrid,
  drawMixedText,
  fitStage,
  getCanvasTheme,
  type CanvasTheme,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type ForceConfig = {
  magnitude: number;
  angleDeg: number;
};

type ForceVector = ForceConfig & {
  index: number;
  angleRad: number;
  fx: number;
  fy: number;
  color: string;
};

type ForceSummary = {
  sumFx: number;
  sumFy: number;
  resultantMagnitude: number;
  resultantAngleDeg: number;
  equilibrantAngleDeg: number;
};

const DEFAULT_ACTIVE_COUNT = 3;
const EPSILON_FORCE = 0.15;
const SCENE_HEIGHT = 440;

const LIGHT_FORCE_COLORS = ['#1d4ed8', '#7c3aed', '#0f766e', '#b45309'];
const DARK_FORCE_COLORS = ['#7dd3fc', '#d8b4fe', '#5eead4', '#fcd34d'];

const DEFAULT_FORCES: ForceConfig[] = [
  { magnitude: 10.0, angleDeg: 0 },
  { magnitude: 8.0, angleDeg: 125 },
  { magnitude: 7.5, angleDeg: 240 },
  { magnitude: 4.0, angleDeg: 300 },
];

const createDefaultForces = () => DEFAULT_FORCES.map((f) => ({ ...f }));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const degToRad = (deg: number) => (deg * Math.PI) / 180;
const radToDeg = (rad: number) => (rad * 180) / Math.PI;
const normalizeDeg = (deg: number) => ((deg % 360) + 360) % 360;

const parseClampedNumber = (rawValue: string, fallback: number, min: number, max: number) => {
  const parsed = Number.parseFloat(rawValue);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
};

export default function ForceTableEquilibrium() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const geomRef = useRef({ cx: 320, cy: 220, radius: 165 });
  const dragIdxRef = useRef<number | null>(null);
  const stageGen = useCanvasStage(canvasRef);

  const [fontsReady, setFontsReady] = useState(false);
  const [themeRevision, setThemeRevision] = useState(0);
  const [hoverPulley, setHoverPulley] = useState<number | null>(null);
  const [draggingPulley, setDraggingPulley] = useState<number | null>(null);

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
  const [activeCount, setActiveCount] = useState(() => {
    const ac = searchParams.get('activeCount');
    return ac ? clamp(Number.parseInt(ac, 10), 2, 4) : DEFAULT_ACTIVE_COUNT;
  });
  const [forces, setForces] = useState<ForceConfig[]>(() => {
    const next = createDefaultForces();
    for (let i = 0; i < 4; i++) {
      const mag = searchParams.get(`f${i + 1}`);
      const ang = searchParams.get(`a${i + 1}`);
      if (mag !== null && Number.isFinite(Number(mag))) {
        next[i] = { ...next[i], magnitude: clamp(Number(mag), 0, 20) };
      }
      if (ang !== null && Number.isFinite(Number(ang))) {
        next[i] = { ...next[i], angleDeg: normalizeDeg(Number(ang)) };
      }
    }
    return next;
  });
  const [pinReleased, setPinReleased] = useState(false);

  // Calm low-cognitive-load defaults: only the physical applied forces show initially
  const [showResultant, setShowResultant] = useState(false);
  const [showEquilibrant, setShowEquilibrant] = useState(false);
  const [showComponents, setShowComponents] = useState(false);
  const [showValues, setShowValues] = useState(false);

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    const ac = searchParams.get('activeCount');
    if (ac) setActiveCount(clamp(Number.parseInt(ac, 10), 2, 4));
    const next = [...forces];
    for (let i = 0; i < 4; i++) {
      const mag = searchParams.get(`f${i + 1}`);
      const ang = searchParams.get(`a${i + 1}`);
      if (mag !== null && Number.isFinite(Number(mag))) {
        next[i] = { ...next[i], magnitude: clamp(Number(mag), 0, 20) };
      }
      if (ang !== null && Number.isFinite(Number(ang))) {
        next[i] = { ...next[i], angleDeg: normalizeDeg(Number(ang)) };
      }
    }
    setForces(next);
  }

  const isDark =
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
  const palette = isDark ? DARK_FORCE_COLORS : LIGHT_FORCE_COLORS;
  const resultantColor = isDark ? '#fda4af' : '#dc2626';
  const equilibrantColor = isDark ? '#6ee7b7' : '#15803d';

  const shareParams = useMemo(() => {
    const p: Record<string, unknown> = { activeCount };
    forces.slice(0, activeCount).forEach((f, i) => {
      p[`f${i + 1}`] = f.magnitude;
      p[`a${i + 1}`] = f.angleDeg;
    });
    return p;
  }, [activeCount, forces]);

  const handleApplyChallenge = useCallback((setup: Record<string, unknown>) => {
    setPinReleased(true);
    if (setup.activeCount) setActiveCount(Number(setup.activeCount));
    setForces((prev) => {
      const next = [...prev];
      for (let i = 0; i < 4; i++) {
        if (setup[`f${i + 1}`] !== undefined) {
          next[i] = { ...next[i], magnitude: Number(setup[`f${i + 1}`]) };
        }
        if (setup[`a${i + 1}`] !== undefined) {
          next[i] = { ...next[i], angleDeg: normalizeDeg(Number(setup[`a${i + 1}`])) };
        }
      }
      return next;
    });
  }, []);

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['force-table-equilibrium']}
      onApplySetup={handleApplyChallenge}
    />
  );

  const activeForces = useMemo<ForceVector[]>(
    () =>
      forces.slice(0, activeCount).map((force, index) => {
        const angleRad = degToRad(force.angleDeg);
        return {
          ...force,
          index,
          angleRad,
          fx: force.magnitude * Math.cos(angleRad),
          fy: force.magnitude * Math.sin(angleRad),
          color: palette[index],
        };
      }),
    [activeCount, forces, palette]
  );

  const summary = useMemo<ForceSummary>(() => {
    const sumFx = activeForces.reduce((sum, f) => sum + f.fx, 0);
    const sumFy = activeForces.reduce((sum, f) => sum + f.fy, 0);
    const resultantMagnitude = Math.hypot(sumFx, sumFy);
    const resultantAngleDeg =
      resultantMagnitude < EPSILON_FORCE ? 0 : normalizeDeg(radToDeg(Math.atan2(sumFy, sumFx)));
    return {
      sumFx,
      sumFy,
      resultantMagnitude,
      resultantAngleDeg,
      equilibrantAngleDeg: normalizeDeg(resultantAngleDeg + 180),
    };
  }, [activeForces]);

  const isEquilibrium = summary.resultantMagnitude < EPSILON_FORCE;

  // Apply equilibrant onto an additional (or final) force so sum F = 0
  const handleApplyEquilibrant = () => {
    // Compute resultant of first (targetIdx) forces so setting force[targetIdx] balances them
    const targetIdx = activeCount < 4 ? activeCount : 3;
    const nextCount = Math.max(activeCount, targetIdx + 1);
    const baseForces = forces.slice(0, targetIdx);
    const sFx = baseForces.reduce((acc, f) => acc + f.magnitude * Math.cos(degToRad(f.angleDeg)), 0);
    const sFy = baseForces.reduce((acc, f) => acc + f.magnitude * Math.sin(degToRad(f.angleDeg)), 0);
    const mag = clamp(Number(Math.hypot(sFx, sFy).toFixed(2)), 0, 20);
    const eqDeg = mag < 0.05 ? 0 : Number(normalizeDeg(radToDeg(Math.atan2(sFy, sFx)) + 180).toFixed(1));

    setActiveCount(nextCount);
    setForces((prev) =>
      prev.map((f, idx) => (idx === targetIdx ? { magnitude: mag, angleDeg: eqDeg } : f))
    );
    setPinReleased(true);
  };

  // Random 3-force equilibrium challenge: randomizes F1 & F2, resets F3 for student to balance
  const handleRandomChallenge = () => {
    const f1 = Math.floor(4 + Math.random() * 8); // 4..11 N
    const f2 = Math.floor(4 + Math.random() * 8);
    const a1 = Math.floor(Math.random() * 12) * 15; // 0..165 deg
    const a2 = normalizeDeg(a1 + 75 + Math.floor(Math.random() * 9) * 15);
    const eqMag = Number(
      Math.hypot(
        f1 * Math.cos(degToRad(a1)) + f2 * Math.cos(degToRad(a2)),
        f1 * Math.sin(degToRad(a1)) + f2 * Math.sin(degToRad(a2))
      ).toFixed(1)
    );
    setActiveCount(3);
    setPinReleased(false);
    setShowResultant(false);
    setShowEquilibrant(false);
    setForces((prev) => [
      { magnitude: f1, angleDeg: a1 },
      { magnitude: f2, angleDeg: a2 },
      { magnitude: clamp(eqMag, 0, 20), angleDeg: normalizeDeg(a1 + 180) }, // Magnitude pre-matched or adjustable; student finds angle!
      prev[3],
    ]);
  };

  const reset = () => {
    setActiveCount(DEFAULT_ACTIVE_COUNT);
    setForces(createDefaultForces());
    setPinReleased(false);
    setShowResultant(false);
    setShowEquilibrant(false);
    setShowComponents(false);
  };

  const updateForce = (index: number, field: keyof ForceConfig, rawValue: string) => {
    setForces((prev) =>
      prev.map((force, forceIndex) => {
        if (forceIndex !== index) return force;
        const max = field === 'magnitude' ? 20 : 360;
        const nextValue = parseClampedNumber(rawValue, force[field], 0, max);
        return {
          ...force,
          [field]: field === 'angleDeg' ? (nextValue === 360 ? 0 : nextValue) : nextValue,
        };
      })
    );
  };

  // ── Direct Pointer Dragging on Rim Pulleys ────────────────────────────────
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const hitPulleyIndex = (px: number, py: number) => {
    const { cx, cy, radius } = geomRef.current;
    let bestIdx: number | null = null;
    let bestDist = 24;
    for (let i = 0; i < activeCount; i++) {
      const ang = -degToRad(forces[i].angleDeg);
      const kx = cx + radius * Math.cos(ang);
      const ky = cy + radius * Math.sin(ang);
      const d = Math.hypot(px - kx, py - ky);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const hit = hitPulleyIndex(pt.x, pt.y);
    if (hit !== null) {
      dragIdxRef.current = hit;
      setDraggingPulley(hit);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (dragIdxRef.current !== null) {
      const { cx, cy } = geomRef.current;
      const rawDeg = normalizeDeg(radToDeg(Math.atan2(-(pt.y - cy), pt.x - cx)));
      const snap = e.shiftKey ? 5 : 1;
      const snapped = normalizeDeg(Math.round(rawDeg / snap) * snap);
      const idx = dragIdxRef.current;
      setForces((prev) =>
        prev.map((f, i) => (i === idx ? { ...f, angleDeg: snapped } : f))
      );
    } else {
      setHoverPulley(hitPulleyIndex(pt.x, pt.y));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragIdxRef.current !== null) {
      dragIdxRef.current = null;
      setDraggingPulley(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // ── Draw Force Table Canvas ───────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: width, h: height, s } = fitStage(canvas, SCENE_HEIGHT);
    const theme = getCanvasTheme();

    const cx = width / 2;
    const cy = height / 2 + 2;
    const tableRadius = Math.max(115, Math.min(width * 0.39, height * 0.38));
    geomRef.current = { cx, cy, radius: tableRadius };

    drawForceTableScene(ctx, width, height, cx, cy, tableRadius, activeForces, summary, theme, {
      showComponents,
      showEquilibrant,
      showResultant,
      pinReleased,
      activePulley: draggingPulley ?? hoverPulley,
      resultantColor,
      equilibrantColor,
      s,
    });
  }, [
    activeForces,
    draggingPulley,
    equilibrantColor,
    fontsReady,
    hoverPulley,
    pinReleased,
    resultantColor,
    showComponents,
    showEquilibrant,
    showResultant,
    stageGen,
    summary,
    themeRevision,
  ]);

  const statusBadge = isEquilibrium
    ? { label: 'Balanced (ΣF ≈ 0)', cls: 'is-static' }
    : pinReleased
      ? { label: 'Pin released — ring off-center', cls: 'is-stopped' }
      : { label: 'Pin holding ring', cls: 'is-kinetic' };

  return (
    <SimulationLayout
      title="Static Equilibrium: Force Table"
      description="Drag pulleys around the rim or adjust magnitudes until releasing the center pin leaves the ring balanced."
      slug="force-table-equilibrium"
      shareParams={shareParams}
      challengeContent={challengeContent}
      actionsContent={
        <>
          <button type="button" onClick={() => setPinReleased((p) => !p)}>
            {pinReleased ? 'Hold pin' : 'Release pin'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={handleApplyEquilibrant}
            title="Set a balancing force equal and opposite to the current resultant"
          >
            <Target size={14} />
            <span>Apply equilibrant</span>
          </button>
          <button
            type="button"
            className="secondary"
            onClick={handleRandomChallenge}
            title="Generate two random forces and balance the ring with Force 3"
          >
            <Shuffle size={14} />
            <span>Random challenge</span>
          </button>
          <button type="button" className="secondary" onClick={reset}>
            Reset
          </button>
        </>
      }
      canvasContent={
        <>
          <div className="sim-canvas-legend">
            {activeForces.map((f) => (
              <span key={f.index} className="sim-legend-item" style={{ color: f.color }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math={`\\vec{F}_${f.index + 1}`} />
              </span>
            ))}
            {showResultant && (
              <span className="sim-legend-item" style={{ color: resultantColor }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{R}" />
              </span>
            )}
            {showEquilibrant && (
              <span className="sim-legend-item" style={{ color: equilibrantColor }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{E}" />
              </span>
            )}
            <span className={`sim-regime-badge ${statusBadge.cls}`}>{statusBadge.label}</span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: `${SCENE_HEIGHT}px` }}>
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
                cursor:
                  draggingPulley !== null
                    ? 'grabbing'
                    : hoverPulley !== null
                      ? 'grab'
                      : 'default',
                touchAction: 'none',
              }}
            />
          </div>

          {showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="\sum F_x" /> ={' '}
                <strong>{summary.sumFx >= 0 ? `+${summary.sumFx.toFixed(2)}` : summary.sumFx.toFixed(2)} N</strong>
              </span>
              <span>
                <InlineMath math="\sum F_y" /> ={' '}
                <strong>{summary.sumFy >= 0 ? `+${summary.sumFy.toFixed(2)}` : summary.sumFy.toFixed(2)} N</strong>
              </span>
              <span>
                <InlineMath math="R" /> = <strong>{summary.resultantMagnitude.toFixed(2)} N</strong>
                {summary.resultantMagnitude >= EPSILON_FORCE
                  ? ` at ${summary.resultantAngleDeg.toFixed(1)}°`
                  : ''}
              </span>
              {summary.resultantMagnitude >= EPSILON_FORCE && (
                <span>
                  <InlineMath math="\theta_E" /> ={' '}
                  <strong>{summary.equilibrantAngleDeg.toFixed(1)}°</strong>
                </span>
              )}
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            Measuring each string angle <InlineMath math="\theta_i" /> counterclockwise from{' '}
            <InlineMath math="+x" /> resolves every tension force into rectangular components:
          </p>
          <BlockMath math="F_{x,i} = F_i\cos\theta_i \qquad F_{y,i} = F_i\sin\theta_i" />
          <p>
            The resultant <InlineMath math="\vec{R} = \sum \vec{F}_i" /> has magnitude and direction:
          </p>
          <BlockMath math="R = \sqrt{(\Sigma F_x)^2 + (\Sigma F_y)^2} \qquad \theta_R = \operatorname{atan2}(\Sigma F_y, \Sigma F_x)" />
          <p>
            Static equilibrium (<InlineMath math="\Sigma\vec{F} = \vec{0}" />) holds when an
            equilibrant force <InlineMath math="\vec{E} = -\vec{R}" /> of magnitude{' '}
            <InlineMath math="R" /> is applied at <InlineMath math="\theta_E = \theta_R + 180^\circ" />.
          </p>
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group" style={{ marginBottom: '8px' }}>
            <label>Forces</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px', flex: 1 }}>
              {[2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  className={activeCount === count ? undefined : 'secondary'}
                  onClick={() => setActiveCount(count)}
                  style={{ padding: '4px 8px', fontSize: '12.5px', whiteSpace: 'nowrap' }}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {forces.slice(0, activeCount).map((force, index) => (
            <div
              key={index}
              style={{
                padding: '7px 9px',
                marginBottom: '6px',
                borderRadius: '2px',
                border: '1px solid var(--border-color)',
                background: 'var(--surface)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '4px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: palette[index],
                }}
              >
                <span>
                  <InlineMath math={`\\vec{F}_${index + 1}`} />
                </span>
                <span style={{ fontWeight: 600, color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                  {force.magnitude.toFixed(1)} N @ {force.angleDeg.toFixed(0)}°
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '1px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  <span>Magnitude (N)</span>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={0.5}
                    value={force.magnitude}
                    aria-label={`Force ${index + 1} magnitude`}
                    onChange={(e) => updateForce(index, 'magnitude', e.target.value)}
                    style={{ height: '16px' }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '1px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  <span>Angle (°)</span>
                  <input
                    type="range"
                    min={0}
                    max={359}
                    step={1}
                    value={force.angleDeg}
                    aria-label={`Force ${index + 1} angle`}
                    onChange={(e) => updateForce(index, 'angleDeg', e.target.value)}
                    style={{ height: '16px' }}
                  />
                </label>
              </div>
            </div>
          ))}

          <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border-color)' }}>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={showResultant}
                onChange={(e) => setShowResultant(e.target.checked)}
              />
              <span>
                Resultant <InlineMath math="\vec{R}" />
              </span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={showEquilibrant}
                onChange={(e) => setShowEquilibrant(e.target.checked)}
              />
              <span>
                Equilibrant <InlineMath math="\vec{E}" />
              </span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={showComponents}
                onChange={(e) => setShowComponents(e.target.checked)}
              />
              <span>Components</span>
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

function drawForceTableScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cx: number,
  cy: number,
  tableRadius: number,
  forces: ForceVector[],
  summary: ForceSummary,
  theme: CanvasTheme,
  options: {
    showComponents: boolean;
    showEquilibrant: boolean;
    showResultant: boolean;
    pinReleased: boolean;
    activePulley: number | null;
    resultantColor: string;
    equilibrantColor: string;
    s: number;
  }
) {
  const { s } = options;
  const scene = createSceneLayout(width, height, Math.round(10 * s));

  drawCoordinateGrid(ctx, width, height, {
    backgroundColor: theme.paper,
    gridColor: theme.gridMajor,
    subdivisionColor: theme.gridMinor,
  });

  // Ring offset: tiny contact lean when pin holds it, large excursion when pin is released
  const isBal = summary.resultantMagnitude < EPSILON_FORCE;
  const maxDisp = options.pinReleased ? 34 * s : 5 * s;
  const dispScale = options.pinReleased ? 3.8 * s : 0.6 * s;
  const disp = isBal ? 0 : Math.min(maxDisp, summary.resultantMagnitude * dispScale);
  const resRad = degToRad(summary.resultantAngleDeg);
  const ringX = cx + disp * Math.cos(resRad);
  const ringY = cy - disp * Math.sin(resRad);
  const ringR = 16 * s;

  // 1. Circular Force Table Disc & Degree Rim
  ctx.save();
  ctx.fillStyle = theme.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.05)';
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 4, tableRadius + 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.isDark ? '#121b2b' : '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, tableRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = theme.surfaceStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, tableRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle concentric reference circles
  ctx.strokeStyle = theme.gridMajor;
  ctx.lineWidth = 1;
  for (const frac of [0.33, 0.66]) {
    ctx.beginPath();
    ctx.arc(cx, cy, tableRadius * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Orthogonal axes
  ctx.strokeStyle = theme.axis;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - tableRadius, cy);
  ctx.lineTo(cx + tableRadius, cy);
  ctx.moveTo(cx, cy - tableRadius);
  ctx.lineTo(cx, cy + tableRadius);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rim ticks
  for (let deg = 0; deg < 360; deg += 15) {
    const ang = -degToRad(deg);
    const tickLen = deg % 30 === 0 ? 9 : 4.5;
    ctx.strokeStyle = deg % 30 === 0 ? theme.surfaceStroke : theme.axis;
    ctx.lineWidth = deg % 30 === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + (tableRadius - tickLen) * Math.cos(ang), cy + (tableRadius - tickLen) * Math.sin(ang));
    ctx.lineTo(cx + tableRadius * Math.cos(ang), cy + tableRadius * Math.sin(ang));
    ctx.stroke();
  }

  // Degree labels placed cleanly outside the pulley knob radius (tableRadius + 24*s)
  // so every 30° mark remains visible without ever colliding with a rim pulley.
  for (let deg = 0; deg < 360; deg += 30) {
    const ang = -degToRad(deg);
    const isCard = deg % 90 === 0;
    const lx = cx + (tableRadius + 24 * s) * Math.cos(ang);
    const ly = cy + (tableRadius + 24 * s) * Math.sin(ang);
    const labelSegs =
      deg === 0
        ? [{ text: '0° (+' }, { text: 'x', italic: true }, { text: ')' }]
        : deg === 90
          ? [{ text: '90° (+' }, { text: 'y', italic: true }, { text: ')' }]
          : [{ text: `${deg}°` }];
    drawMixedText(ctx, lx, ly, labelSegs, {
      fontSize: Math.round((isCard ? 11.8 : 10.6) * s),
      color: isCard ? theme.ink : theme.inkMuted,
      align: deg === 0 ? 'left' : deg === 180 ? 'right' : 'center',
      baseline: 'middle',
      halo: theme.halo,
      adaptDark: true,
    });
    scene.addCircle(lx, ly, (isCard ? 18 : 12) * s, 2);
  }
  ctx.restore();

  scene.addCircle(ringX, ringY, ringR, 6 * s);

  const maxApplied = forces.reduce((m, f) => Math.max(m, f.magnitude), 0);
  const maxVec = Math.max(maxApplied, options.showResultant || options.showEquilibrant ? summary.resultantMagnitude : 0, 10);
  const forceScale = (tableRadius - 42 * s) / maxVec;

  // 2. Strings & Interactive Rim Pulleys
  for (const f of forces) {
    const ang = -f.angleRad;
    const px = cx + tableRadius * Math.cos(ang);
    const py = cy + tableRadius * Math.sin(ang);

    // Taut string from central ring to rim pulley
    const sStartX = ringX + ringR * Math.cos(ang);
    const sStartY = ringY + ringR * Math.sin(ang);
    ctx.save();
    ctx.strokeStyle = theme.isDark ? 'rgba(226, 232, 240, 0.35)' : 'rgba(71, 85, 105, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sStartX, sStartY);
    ctx.lineTo(px, py);
    ctx.stroke();

    // Rim pulley knob (draggable!)
    const isActive = options.activePulley === f.index;
    const knobR = (isActive ? 9.5 : 8) * s;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(px, py, knobR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    scene.addSegment(sStartX, sStartY, px, py, 2.5 * s);
    scene.addCircle(px, py, knobR, 5 * s);
  }

  // Register orthogonal reference axes so labels stay clear of the dashed crosshairs
  scene.addSegment(cx - tableRadius, cy, cx + tableRadius, cy, 2.5 * s);
  scene.addSegment(cx, cy - tableRadius, cx, cy + tableRadius, 2.5 * s);

  const lw = 4.2 * s;
  const fs = Math.round(16.5 * s);

  // Pre-compute main force vector geometry and register all shafts BEFORE placing any labels
  const drawnForces = forces
    .filter((f) => f.magnitude * forceScale >= 2)
    .map((f) => {
      const len = f.magnitude * forceScale;
      const screenAngle = -f.angleRad;
      const startX = ringX + ringR * 0.45 * Math.cos(screenAngle);
      const startY = ringY + ringR * 0.45 * Math.sin(screenAngle);
      const arrowLen = Math.max(18 * s, len - ringR * 0.45);
      const tipX = startX + arrowLen * Math.cos(screenAngle);
      const tipY = startY + arrowLen * Math.sin(screenAngle);
      scene.addSegment(startX, startY, tipX, tipY, lw * 0.9 + 3 * s);
      return { f, screenAngle, startX, startY, arrowLen, tipX, tipY };
    });

  // 3. Optional Rectangular Component Projections (arrows drawn underneath main vectors)
  const pendingComponentLabels: Array<{
    segs: Array<{ text: string; italic?: boolean; subscript?: boolean }>;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    outwardNormal: { x: number; y: number };
    color: string;
  }> = [];

  if (options.showComponents) {
    for (const f of forces) {
      if (f.magnitude < EPSILON_FORCE) continue;
      const xEnd = cx + f.fx * forceScale;
      const yEnd = cy - f.fy * forceScale;
      const fxLen = Math.abs(f.fx) * forceScale;
      const fyLen = Math.abs(f.fy) * forceScale;

      ctx.save();
      ctx.strokeStyle = f.color;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(xEnd, cy);
      ctx.lineTo(xEnd, yEnd);
      ctx.stroke();
      ctx.restore();

      if (fxLen >= 18 * s) {
        const xAng = f.fx >= 0 ? 0 : Math.PI;
        ctx.save();
        ctx.globalAlpha = 0.78;
        drawArrow(ctx, cx, cy, fxLen, xAng, f.color, 2.5 * s, theme.halo);
        ctx.restore();
        scene.addSegment(cx, cy, xEnd, cy, 4 * s);
        pendingComponentLabels.push({
          segs: [
            { text: 'F', italic: true },
            { text: `${f.index + 1}x`, subscript: true, italic: true },
          ],
          x1: cx,
          y1: cy,
          x2: xEnd,
          y2: cy,
          // Step outside the right triangle (screen +y is downward)
          outwardNormal: { x: 0, y: f.fy > 0.05 ? 1 : f.fy < -0.05 ? -1 : 1 },
          color: f.color,
        });
      }

      if (fyLen >= 18 * s) {
        const yAng = f.fy >= 0 ? -Math.PI / 2 : Math.PI / 2;
        ctx.save();
        ctx.globalAlpha = 0.78;
        drawArrow(ctx, xEnd, cy, fyLen, yAng, f.color, 2.5 * s, theme.halo);
        ctx.restore();
        scene.addSegment(xEnd, cy, xEnd, yEnd, 4 * s);
        pendingComponentLabels.push({
          segs: [
            { text: 'F', italic: true },
            { text: `${f.index + 1}y`, subscript: true, italic: true },
          ],
          x1: xEnd,
          y1: cy,
          x2: xEnd,
          y2: yEnd,
          // Step outward horizontally away from the origin & diagonal hypotenuse
          outwardNormal: { x: f.fx >= 0 ? 1 : -1, y: 0 },
          color: f.color,
        });
      }
    }
  }

  // 4. Force Vectors & Obstacle-Aware KaTeX Labels
  for (const item of drawnForces) {
    const { f, screenAngle, startX, startY, arrowLen } = item;
    const tip = drawArrow(ctx, startX, startY, arrowLen, screenAngle, f.color, lw, theme.halo);
    scene.placeVectorLabel(
      ctx,
      [
        { text: 'F', italic: true, vector: true },
        { text: String(f.index + 1), subscript: true },
      ],
      {
        originX: startX,
        originY: startY,
        tipX: tip.hx,
        tipY: tip.hy,
        angle: screenAngle,
        fontSize: fs,
        color: f.color,
        halo: theme.halo,
        adaptDark: true,
        gap: 10 * s,
        minReach: 24 * s,
        preferredSide: f.index % 2 === 0 ? 1 : -1,
      }
    );
  }

  // 5. Optional Resultant \vec{R} & Equilibrant \vec{E}
  if (options.showResultant && summary.resultantMagnitude >= EPSILON_FORCE) {
    const ang = -degToRad(summary.resultantAngleDeg);
    scene.drawVectorWithLabel(ctx, {
      x: cx,
      y: cy,
      len: Math.max(22 * s, summary.resultantMagnitude * forceScale),
      angle: ang,
      color: options.resultantColor,
      label: [{ text: 'R', italic: true, vector: true }],
      lineWidth: 4.8 * s,
      fontSize: Math.round(17.5 * s),
      halo: theme.halo,
      adaptDark: true,
      gap: 11 * s,
      minReach: 26 * s,
      preferredSide: 1,
    });
  }

  if (options.showEquilibrant && summary.resultantMagnitude >= EPSILON_FORCE) {
    const ang = -degToRad(summary.equilibrantAngleDeg);
    ctx.save();
    ctx.setLineDash([7, 5]);
    const tip = drawArrow(
      ctx,
      cx,
      cy,
      Math.max(22 * s, summary.resultantMagnitude * forceScale),
      ang,
      options.equilibrantColor,
      4.5 * s,
      theme.halo
    );
    ctx.restore();
    scene.addSegment(cx, cy, tip.hx, tip.hy, 6 * s);
    scene.placeVectorLabel(ctx, [{ text: 'E', italic: true, vector: true }], {
      originX: cx,
      originY: cy,
      tipX: tip.hx,
      tipY: tip.hy,
      angle: ang,
      fontSize: Math.round(17.5 * s),
      color: options.equilibrantColor,
      halo: theme.halo,
      adaptDark: true,
      gap: 11 * s,
      minReach: 26 * s,
      preferredSide: -1,
    });
  }

  // Place component labels on top with full awareness of all diagonal shafts, axes, and \vec{F}_i labels
  if (pendingComponentLabels.length > 0) {
    const compFs = Math.round(13.5 * s);
    for (const item of pendingComponentLabels) {
      scene.placeSideLabel(ctx, item.segs, {
        x1: item.x1,
        y1: item.y1,
        x2: item.x2,
        y2: item.y2,
        outwardNormal: item.outwardNormal,
        fontSize: compFs,
        color: item.color,
        halo: theme.halo,
        adaptDark: true,
        gap: Math.round(7.5 * s),
      });
    }
  }

  // 6. Central Ring & Center Pin
  ctx.save();
  // Ring
  ctx.fillStyle = theme.isDark ? 'rgba(18, 27, 43, 0.78)' : 'rgba(255, 255, 255, 0.88)';
  ctx.strokeStyle = isBal
    ? options.equilibrantColor
    : options.pinReleased
      ? options.resultantColor
      : theme.ink;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.arc(ringX, ringY, ringR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fixed center pin (drawn solid when holding, hollow outline when pin released)
  if (!options.pinReleased) {
    ctx.fillStyle = theme.isDark ? '#e2e8f0' : '#334155';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
