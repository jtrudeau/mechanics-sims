import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { GitCompareArrows, X } from 'lucide-react';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import {
  createSceneLayout,
  drawArrow,
  drawCoordinateGrid,
  drawMixedText,
  fitStage,
  getCanvasTheme,
  resolveColor,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useLayout } from '../../components/layout/LayoutContext';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

const EPS = 1e-9;
const MAX_TRAVEL_M = 2.4;

type DiagramView = 'objects' | 'system' | 'cart' | 'hanger';

type Params = {
  mCart: number;
  mHanger: number;
  g: number;
  frictionEnabled: boolean;
  muS: number;
  muK: number;
  showFbd: boolean;
  showValues: boolean;
  viewMode: DiagramView;
};

type MotionState = {
  x: number;
  v: number;
  t: number;
  atLimit: boolean;
};

type Dynamics = {
  a: number;
  tension: number;
  normal: number;
  fsMax: number;
  fk: number;
  friction: number;
  netExternal: number;
  cartWeight: number;
  hangerWeight: number;
  regime: 'frictionless' | 'static' | 'kinetic';
};

type ComparisonSetup = {
  params: Params;
  dynamics: Dynamics;
  summary: string;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const format = (value: number, places = 2) =>
  Number.isFinite(value) ? value.toFixed(places) : (0).toFixed(places);

function normalizeViewMode(raw: string): DiagramView {
  if (raw === 'system' || raw === 'cart' || raw === 'hanger' || raw === 'objects') {
    return raw;
  }
  return 'objects';
}

function computeDynamics(params: Params): Dynamics {
  const mCart = Math.max(params.mCart, EPS);
  const mHanger = Math.max(params.mHanger, EPS);
  const g = Math.max(params.g, EPS);
  const cartWeight = mCart * g;
  const hangerWeight = mHanger * g;
  const normal = cartWeight;
  const fsMax = params.frictionEnabled ? params.muS * normal : 0;
  const fk = params.frictionEnabled ? params.muK * normal : 0;

  if (!params.frictionEnabled) {
    const a = hangerWeight / (mCart + mHanger);
    return {
      a,
      tension: mCart * a,
      normal,
      fsMax,
      fk,
      friction: 0,
      netExternal: hangerWeight,
      cartWeight,
      hangerWeight,
      regime: 'frictionless',
    };
  }

  if (hangerWeight <= fsMax + EPS) {
    return {
      a: 0,
      tension: hangerWeight,
      normal,
      fsMax,
      fk,
      friction: hangerWeight,
      netExternal: 0,
      cartWeight,
      hangerWeight,
      regime: 'static',
    };
  }

  const netExternal = Math.max(0, hangerWeight - fk);
  const a = netExternal / (mCart + mHanger);

  return {
    a,
    tension: mCart * a + fk,
    normal,
    fsMax,
    fk,
    friction: fk,
    netExternal,
    cartWeight,
    hangerWeight,
    regime: 'kinetic',
  };
}

export default function NewtonsSecondLawCart() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageGen = useCanvasStage(canvasRef);
  const { hideValues } = useLayout();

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

  const DEFAULT_PARAMS: Params = {
    mCart: 4.0,
    mHanger: 1.2,
    g: 9.8,
    frictionEnabled: false,
    muS: 0.35,
    muK: 0.25,
    showFbd: true,
    showValues: false,
    viewMode: 'objects',
  };

  const [searchParams] = useSearchParams();
  const searchKey = searchParams.toString();
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey);
  const [playbackRate, setPlaybackRate] = useState<0.25 | 0.5 | 1>(1);
  const [params, setParams] = useState<Params>(() => {
    const parsed = parseUrlParams(searchParams, DEFAULT_PARAMS);
    return { ...parsed, viewMode: normalizeViewMode(parsed.viewMode) };
  });
  const [state, setState] = useState<MotionState>({ x: 0, v: 0, t: 0, atLimit: false });
  const [comparison, setComparison] = useState<ComparisonSetup | null>(null);

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setState({ x: 0, v: 0, t: 0, atLimit: false });
    const parsed = parseUrlParams(searchParams, params);
    setParams({ ...parsed, viewMode: normalizeViewMode(parsed.viewMode) });
  }

  const resetMotion = useCallback(() => {
    setState({ x: 0, v: 0, t: 0, atLimit: false });
  }, []);

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = Number(e.target.value);
    if (!Number.isFinite(rawValue)) return;

    resetMotion();
    setParams((prev) => {
      const next = { ...prev };
      if (e.target.name === 'mCart') next.mCart = clamp(rawValue, 0.5, 12);
      if (e.target.name === 'mHanger') next.mHanger = clamp(rawValue, 0.1, 6);
      if (e.target.name === 'g') next.g = clamp(rawValue, 1, 20);
      if (e.target.name === 'muS') {
        next.muS = clamp(rawValue, 0, 1.2);
        next.muK = Math.min(next.muK, next.muS);
      }
      if (e.target.name === 'muK') next.muK = clamp(rawValue, 0, prev.muS);
      return next;
    });
  };

  const handleToggleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    resetMotion();
    const { name, checked } = e.target;
    setParams((prev) => ({ ...prev, [name]: checked }));
  };

  const handleViewModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const mode = normalizeViewMode(e.target.value);
    setParams((prev) => ({ ...prev, viewMode: mode, showFbd: true }));
  };

  const physicsStep = useCallback(
    (rawDt: number) => {
      const dt = rawDt * playbackRate;
      const dynamics = computeDynamics(params);

      setState((prev) => {
        if (dt <= 0) return prev;

        const nextT = prev.t + dt;
        let nextX = prev.x;
        let nextV: number;
        let nextLimit = prev.atLimit;

        if (prev.atLimit) {
          nextX = MAX_TRAVEL_M;
          nextV = 0;
        } else if (dynamics.regime === 'static') {
          nextV = 0;
        } else {
          nextX = prev.x + prev.v * dt + 0.5 * dynamics.a * dt * dt;
          nextV = prev.v + dynamics.a * dt;
          if (nextX >= MAX_TRAVEL_M) {
            nextX = MAX_TRAVEL_M;
            nextV = 0;
            nextLimit = true;
          }
        }

        return { x: nextX, v: nextV, t: nextT, atLimit: nextLimit };
      });
    },
    [params, playbackRate]
  );

  const { isRunning, toggle, pause, reset, stepForward, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: resetMotion,
    fixedDt: 0.01,
  });

  useEffect(() => {
    if (state.atLimit && isRunning) {
      pause();
    }
  }, [state.atLimit, isRunning, pause]);

  const handlePlayToggle = () => {
    if (!isRunning && state.atLimit) {
      resetMotion();
      start();
      return;
    }
    toggle();
  };

  const handleApplyChallenge = useCallback(
    (setup: Record<string, unknown>) => {
      resetMotion();
      setParams((prev) => ({
        ...prev,
        ...(setup as Partial<Params>),
      }));
    },
    [resetMotion]
  );

  const toggleComparison = () => {
    if (comparison) {
      setComparison(null);
      return;
    }
    const dyn = computeDynamics(params);
    setComparison({
      params: { ...params },
      dynamics: dyn,
      summary: `mc = ${format(params.mCart, 1)} kg, mh = ${format(params.mHanger, 1)} kg`,
    });
    resetMotion();
  };

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['newtons-second-law-cart']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const dynamics = computeDynamics(params);

  // ── Main Apparatus & Free-Body Canvas ─────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { ctx, w: width, h: height, s } = fitStage(canvas, 440);
    const theme = getCanvasTheme();
    const lw = 4.2 * s;
    const fs = Math.round(17.5 * s);
    const scene = createSceneLayout(width, height, Math.round(10 * s));

    drawCoordinateGrid(ctx, width, height, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const trackY = Math.round(clamp(height * 0.31, 122 * Math.min(1, s), height - 220 * Math.min(1, s)));
    const cartW = (width < 520 ? 80 : 96) * s;
    const cartH = 48 * s;
    const wheelR = 8 * s;
    const cartBodyBottom = trackY - wheelR * 1.15;
    const cartTop = cartBodyBottom - cartH;
    const cartCenterY = cartTop + cartH / 2;

    const pulleyR = 22 * s;
    const pulleyX = Math.max(width - 96 * s, 250);
    const stringY = cartCenterY;
    const pulleyCy = stringY + pulleyR;

    const cartStartX = Math.round((width < 520 ? 82 : 118) * Math.min(1.12, s));
    const hangerW = 48 * s;
    const hangerH = 48 * s;
    const hangerX = pulleyX + pulleyR;
    const hangerStartY = pulleyCy + pulleyR + 54 * s;

    const maxHorizPx = Math.max(96, pulleyX - pulleyR - 34 * s - cartW / 2 - cartStartX);
    const maxVertPx = Math.max(96, height - 70 * s - hangerH / 2 - hangerStartY);
    const pxPerMeter = Math.min(maxHorizPx, maxVertPx) / MAX_TRAVEL_M;

    const cartCx = cartStartX + state.x * pxPerMeter;
    const hangerCy = hangerStartY + state.x * pxPerMeter;
    const cartLeft = cartCx - cartW / 2;
    const cartRight = cartCx + cartW / 2;
    const hangerLeft = hangerX - hangerW / 2;
    const hangerTop = hangerCy - hangerH / 2;
    const hangerBottom = hangerCy + hangerH / 2;
    const limitCartCx = cartStartX + MAX_TRAVEL_M * pxPerMeter;
    const limitCartRight = limitCartCx + cartW / 2;

    const cartDimmed = params.showFbd && params.viewMode === 'hanger';
    const hangerDimmed = params.showFbd && params.viewMode === 'cart';

    // 1. Bench / Table Structure
    const benchRight = pulleyX - 6 * s;
    const benchThickness = 16 * s;
    ctx.save();
    ctx.fillStyle = theme.surfaceFill;
    ctx.fillRect(18, trackY, benchRight - 18, benchThickness);
    ctx.fillRect(benchRight - 16 * s, trackY, 16 * s, height - trackY - 12);

    ctx.beginPath();
    ctx.rect(18, trackY, benchRight - 18, benchThickness);
    ctx.clip();
    ctx.strokeStyle = theme.hatch;
    ctx.lineWidth = 1.1;
    for (let hx = 4; hx < benchRight + 24; hx += 14) {
      ctx.beginPath();
      ctx.moveTo(hx, trackY);
      ctx.lineTo(hx - benchThickness, trackY + benchThickness);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(18, trackY);
    ctx.lineTo(benchRight, trackY);
    ctx.lineTo(benchRight, height - 12);
    ctx.stroke();

    scene.addBox(18, trackY, benchRight - 18, benchThickness, 3 * s);

    // Travel bumper post on track
    ctx.save();
    ctx.strokeStyle = state.atLimit ? (theme.isDark ? '#fda4af' : '#dc2626') : theme.axis;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(limitCartRight + 2, trackY);
    ctx.lineTo(limitCartRight + 2, trackY - 20 * s);
    ctx.stroke();
    ctx.fillStyle = state.atLimit ? (theme.isDark ? '#fda4af' : '#dc2626') : theme.axis;
    ctx.fillRect(limitCartRight - 2 * s, trackY - 18 * s, 4 * s, 9 * s);
    ctx.restore();
    scene.addBox(limitCartRight - 4 * s, trackY - 20 * s, 8 * s, 20 * s, 4 * s);

    // Dedicated horizontal x-displacement ruler at bottom-left (far below F_{g,c})
    const rulerY = height - 34 * s;
    ctx.save();
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cartStartX, rulerY);
    ctx.lineTo(limitCartCx, rulerY);
    ctx.stroke();

    for (const [tx, lbl] of [
      [cartStartX, '0'],
      [limitCartCx, hideValues ? 'x_max' : `${format(MAX_TRAVEL_M, 1)} m`],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(tx, rulerY - 4 * s);
      ctx.lineTo(tx, rulerY + 4 * s);
      ctx.stroke();
      drawMixedText(
        ctx,
        tx,
        rulerY + 8 * s,
        lbl === 'x_max'
          ? [{ text: 'x', italic: true }, { text: 'max', subscript: true }]
          : [{ text: lbl }],
        {
          fontSize: Math.round(12.5 * s),
          color: theme.inkMuted,
          align: 'center',
          baseline: 'top',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }

    ctx.fillStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.beginPath();
    ctx.arc(cartCx, rulerY, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();

    const dispLabel = state.atLimit
      ? [{ text: 'Stopped at bumper (', sans: true }, { text: 'x', italic: true }, { text: ` = ${format(state.x, 2)} m)` }]
      : hideValues
        ? [{ text: 'Position ', sans: true }, { text: 'x', italic: true }]
        : [{ text: 'x', italic: true }, { text: ` = ${format(state.x, 2)} m` }];
    drawMixedText(ctx, (cartStartX + limitCartCx) / 2, rulerY - 9 * s, dispLabel, {
      fontSize: Math.round(13.5 * s),
      color: state.atLimit ? (theme.isDark ? '#fda4af' : '#991b1b') : theme.ink,
      align: 'center',
      baseline: 'bottom',
      halo: theme.halo,
      adaptDark: true,
    });
    ctx.restore();
    scene.addBox(cartStartX - 24 * s, rulerY - 26 * s, limitCartCx - cartStartX + 48 * s, 44 * s, 4 * s);

    // 2. Dashed Comparison Setup Overlay (when Compare setup is active)
    if (comparison) {
      const ghostX = Math.min(MAX_TRAVEL_M, 0.5 * comparison.dynamics.a * state.t * state.t);
      const gCartCx = cartStartX + ghostX * pxPerMeter;
      const gHangerCy = hangerStartY + ghostX * pxPerMeter;

      ctx.save();
      ctx.globalAlpha = theme.isDark ? 0.55 : 0.42;
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = theme.inkMuted;
      ctx.lineWidth = 2;

      ctx.strokeRect(gCartCx - cartW / 2, cartTop, cartW, cartH);
      ctx.strokeRect(hangerLeft, gHangerCy - hangerH / 2, hangerW, hangerH);
      ctx.restore();
    }

    // 3. System Dashed Boundary (when Combined system is selected)
    if (params.showFbd && params.viewMode === 'system') {
      const sysPad = 14 * s;
      const sysLeft = cartLeft - sysPad;
      const sysTop = Math.min(cartTop, pulleyCy - pulleyR) - sysPad;
      const sysRight = hangerLeft + hangerW + sysPad;
      const sysBottom = hangerBottom + sysPad;

      ctx.save();
      ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
      ctx.fillStyle = theme.isDark ? 'rgba(125, 211, 252, 0.06)' : 'rgba(2, 132, 199, 0.04)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.roundRect(sysLeft, sysTop, sysRight - sysLeft, sysBottom - sysTop, 3 * s);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      const sysBadgeX = Math.max(sysLeft + 16 * s, (cartRight + benchRight) / 2 - 44 * s);
      const sysBadgeY = trackY + benchThickness + 24 * s;
      drawMixedText(
        ctx,
        sysBadgeX,
        sysBadgeY,
        [
          { text: 'System: ', sans: true },
          { text: 'm', italic: true },
          { text: 'c', subscript: true, italic: true },
          { text: ' + ' },
          { text: 'm', italic: true },
          { text: 'h', subscript: true, italic: true },
        ],
        {
          fontSize: Math.round(13.5 * s),
          color: theme.isDark ? '#bae6fd' : '#0369a1',
          align: 'left',
          baseline: 'middle',
          halo: theme.halo,
          adaptDark: true,
        }
      );
      scene.addBox(sysBadgeX - 4 * s, sysBadgeY - 11 * s, 118 * s, 22 * s, 4 * s);
      ctx.restore();
    }

    // 4. Pulley Bracket, Wheel & Connecting String
    ctx.save();
    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(benchRight - 6 * s, trackY + 4 * s);
    ctx.lineTo(pulleyX, pulleyCy);
    ctx.stroke();

    ctx.strokeStyle = theme.isDark ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cartRight, stringY);
    ctx.lineTo(pulleyX, stringY);
    ctx.arc(pulleyX, pulleyCy, pulleyR, -Math.PI / 2, 0);
    ctx.lineTo(hangerX, hangerTop);
    ctx.stroke();

    ctx.fillStyle = theme.isDark ? '#1e293b' : '#f8fafc';
    ctx.beginPath();
    ctx.arc(pulleyX, pulleyCy, pulleyR - 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.3;
    ctx.stroke();

    ctx.fillStyle = theme.surfaceStroke;
    ctx.beginPath();
    ctx.arc(pulleyX, pulleyCy, 4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    scene.addCircle(pulleyX, pulleyCy, pulleyR, 6 * s);
    scene.addSegment(cartRight, stringY, pulleyX, stringY, 5 * s);
    scene.addSegment(hangerX, pulleyCy, hangerX, hangerTop, 5 * s);

    // 5. Cart Body & Parameter Symbol m_c
    ctx.save();
    if (cartDimmed) ctx.globalAlpha = 0.32;
    ctx.fillStyle = theme.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.06)';
    ctx.fillRect(cartLeft + 3 * s, cartTop + 3 * s, cartW, cartH);

    ctx.fillStyle = theme.isDark ? '#1a3a5c' : '#e0f2fe';
    ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(cartLeft, cartTop, cartW, cartH, 2 * s);
    ctx.fill();
    ctx.stroke();

    for (const wx of [cartLeft + 19 * s, cartRight - 19 * s]) {
      ctx.fillStyle = theme.isDark ? '#cbd5e1' : '#334155';
      ctx.beginPath();
      ctx.arc(wx, trackY - wheelR, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.paper;
      ctx.beginPath();
      ctx.arc(wx, trackY - wheelR, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMixedText(
      ctx,
      cartCx,
      cartCenterY,
      [
        { text: 'm', italic: true },
        { text: 'c', subscript: true, italic: true },
      ],
      {
        fontSize: Math.round(18.5 * s),
        color: theme.isDark ? '#f0f9ff' : '#0369a1',
        align: 'center',
        baseline: 'middle',
      }
    );
    ctx.restore();
    scene.addBox(cartLeft, cartTop, cartW, cartH + wheelR, 6 * s);

    // 6. Hanging Mass Body & Parameter Symbol m_h
    ctx.save();
    if (hangerDimmed) ctx.globalAlpha = 0.32;
    ctx.fillStyle = theme.isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.06)';
    ctx.fillRect(hangerLeft + 3 * s, hangerTop + 3 * s, hangerW, hangerH);

    ctx.fillStyle = theme.isDark ? '#54360d' : '#fef3c7';
    ctx.strokeStyle = theme.isDark ? '#fcd34d' : '#b45309';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(hangerLeft, hangerTop, hangerW, hangerH, 2 * s);
    ctx.fill();
    ctx.stroke();

    drawMixedText(
      ctx,
      hangerX,
      hangerCy,
      [
        { text: 'm', italic: true },
        { text: 'h', subscript: true, italic: true },
      ],
      {
        fontSize: Math.round(18.5 * s),
        color: theme.isDark ? '#fef9c3' : '#92400e',
        align: 'center',
        baseline: 'middle',
      }
    );
    ctx.restore();
    scene.addBox(hangerLeft, hangerTop, hangerW, hangerH, 6 * s);

    // 7. Free-Body Force Vectors & Obstacle-Aware KaTeX Labels
    // Always use \vec{F}_g notation (\vec{F}_{g,c}, \vec{F}_{g,h}), never m\vec{g}.
    if (params.showFbd) {
      const refForce = Math.max(
        dynamics.hangerWeight,
        dynamics.tension,
        dynamics.friction,
        params.viewMode === 'system' ? 1 : dynamics.cartWeight * 0.55,
        1
      );
      const vecLen = (F: number, cap = 76 * s) =>
        F <= 0.02 ? 0 : Math.min(cap, 19 * s + (50 * s * F) / refForce);

      const showCartForces = params.viewMode === 'objects' || params.viewMode === 'cart';
      const showHangerForces = params.viewMode === 'objects' || params.viewMode === 'hanger';
      const isSystem = params.viewMode === 'system';

      if (showCartForces) {
        const maxNormalLen = Math.max(24 * s, cartTop - 28 * s);
        scene.drawVectorWithLabel(ctx, {
          x: cartCx,
          y: cartTop,
          len: vecLen(dynamics.normal, Math.min(54 * s, maxNormalLen)),
          angle: -Math.PI / 2,
          color: 'var(--color-normal)',
          label: [{ text: 'N', italic: true, vector: true }],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 9 * s,
          minReach: 24 * s,
          preferredSide: -1,
        });

        const maxCartWeightLen = Math.max(26 * s, rulerY - 38 * s - cartBodyBottom);
        scene.drawVectorWithLabel(ctx, {
          x: cartCx,
          y: cartBodyBottom,
          len: vecLen(dynamics.cartWeight, Math.min(58 * s, maxCartWeightLen)),
          angle: Math.PI / 2,
          color: 'var(--color-gravity)',
          label: [
            { text: 'F', italic: true, vector: true },
            { text: 'g,c', subscript: true, italic: true },
          ],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 10 * s,
          minReach: 26 * s,
          preferredSide: 1,
        });

        scene.drawVectorWithLabel(ctx, {
          x: cartRight,
          y: stringY,
          len: vecLen(dynamics.tension, Math.max(26 * s, pulleyX - pulleyR - cartRight - 10 * s)),
          angle: 0,
          color: 'var(--color-force-app)',
          label: [{ text: 'T', italic: true, vector: true }],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 10 * s,
          minReach: 26 * s,
          preferredSide: -1,
        });
      }

      if (
        (showCartForces || isSystem) &&
        params.frictionEnabled &&
        dynamics.friction > 0.05
      ) {
        scene.drawVectorWithLabel(ctx, {
          x: cartLeft,
          y: trackY - 3 * s,
          len: vecLen(dynamics.friction, Math.max(24 * s, cartLeft - 26 * s)),
          angle: Math.PI,
          color: 'var(--color-friction)',
          label: [
            { text: 'f', italic: true, vector: true },
            { text: dynamics.regime === 'static' ? 's' : 'k', subscript: true, italic: true },
          ],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 10 * s,
          minReach: 26 * s,
          preferredSide: -1,
        });
      }

      if (showHangerForces) {
        scene.drawVectorWithLabel(ctx, {
          x: hangerX,
          y: hangerTop,
          len: vecLen(dynamics.tension, Math.max(22 * s, hangerTop - (pulleyCy + pulleyR) - 8 * s)),
          angle: -Math.PI / 2,
          color: 'var(--color-force-app)',
          label: [{ text: 'T', italic: true, vector: true }],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 10 * s,
          minReach: 22 * s,
          preferredSide: 1,
        });
      }

      if (showHangerForces || isSystem) {
        scene.drawVectorWithLabel(ctx, {
          x: hangerX,
          y: hangerBottom,
          len: vecLen(dynamics.hangerWeight, Math.max(26 * s, height - hangerBottom - 28 * s)),
          angle: Math.PI / 2,
          color: 'var(--color-gravity)',
          label: [
            { text: 'F', italic: true, vector: true },
            { text: 'g,h', subscript: true, italic: true },
          ],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 10 * s,
          minReach: 26 * s,
          preferredSide: -1,
        });
      }

      if (isSystem && dynamics.tension > 0.05) {
        ctx.save();
        ctx.globalAlpha = 0.36;
        const internalLen = Math.min(36 * s, Math.max(20 * s, (pulleyX - pulleyR - cartRight) * 0.42));
        drawArrow(
          ctx,
          cartRight,
          stringY,
          internalLen,
          0,
          resolveColor('var(--color-force-app)', true),
          lw * 0.82
        );
        drawArrow(
          ctx,
          hangerX,
          hangerTop,
          Math.min(30 * s, hangerTop - (pulleyCy + pulleyR) - 8 * s),
          -Math.PI / 2,
          resolveColor('var(--color-force-app)', true),
          lw * 0.82
        );
        ctx.restore();

        const cancelX = (cartRight + pulleyX - pulleyR) / 2;
        const cancelY = stringY - 12 * s;
        drawMixedText(
          ctx,
          cancelX,
          cancelY,
          [
            { text: 'internal ±', sans: true },
            { text: 'T', italic: true, vector: true },
            { text: ' cancel', sans: true },
          ],
          {
            fontSize: Math.round(12.5 * s),
            color: theme.inkMuted,
            align: 'center',
            baseline: 'bottom',
            halo: theme.halo,
            adaptDark: true,
          }
        );
        scene.addBox(cancelX - 52 * s, cancelY - 16 * s, 104 * s, 18 * s, 3 * s);
      }
    }

    // 8. Shared Acceleration Indicators in non-crossing lanes
    if (dynamics.a > 0.01 && !state.atLimit) {
      const accelLen = clamp((18 + dynamics.a * 10) * s, 22 * s, 48 * s);

      if (params.viewMode !== 'hanger') {
        const ax = cartCx + 24 * s;
        const ay = cartTop - 18 * s;
        scene.drawVectorWithLabel(ctx, {
          x: ax,
          y: ay,
          len: Math.min(accelLen, Math.max(20 * s, pulleyX - pulleyR - ax - 24 * s)),
          angle: 0,
          color: 'var(--color-accel)',
          label: [{ text: 'a', italic: true, vector: true }],
          lineWidth: lw * 0.82,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 9 * s,
          minReach: 22 * s,
          preferredSide: -1,
        });
      }

      if (params.viewMode !== 'cart') {
        const rightCandidate = hangerLeft + hangerW + 18 * s;
        const useLeftWell = rightCandidate + 20 * s > width;
        const hax = useLeftWell ? hangerLeft - 16 * s : rightCandidate;
        const hay = hangerTop + 4 * s;
        scene.drawVectorWithLabel(ctx, {
          x: hax,
          y: hay,
          len: accelLen,
          angle: Math.PI / 2,
          color: 'var(--color-accel)',
          label: [{ text: 'a', italic: true, vector: true }],
          lineWidth: lw * 0.82,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 9 * s,
          minReach: 22 * s,
          preferredSide: useLeftWell ? 1 : -1,
        });
      }
    }
  }, [comparison, dynamics, fontsReady, hideValues, params.frictionEnabled, params.showFbd, params.viewMode, stageGen, state, themeRevision]);

  const regimeBadge = state.atLimit
    ? { label: 'Stopped at bumper', cls: 'is-stopped' }
    : dynamics.regime === 'frictionless'
      ? { label: 'Frictionless', cls: 'is-ideal' }
      : dynamics.regime === 'static'
        ? { label: 'Static (at rest)', cls: 'is-static' }
        : { label: 'Sliding (kinetic)', cls: 'is-kinetic' };

  const comparisonRatio =
    comparison && comparison.dynamics.a > EPS
      ? `${format(dynamics.a / comparison.dynamics.a, 2)}×`
      : null;

  return (
    <SimulationLayout
      title="Newton's 2nd Law: Cart and Hanging Mass"
      description="Compare individual free-body diagrams against the combined two-body system."
      slug="newtons-second-law-cart"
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
          <button
            type="button"
            className="secondary"
            onClick={() => stepForward(0.05)}
            title="Advance by 0.05 s"
          >
            Step
          </button>
          <button type="button" className="secondary" onClick={reset}>
            Reset
          </button>
          <button
            type="button"
            className={`btn-projector-toggle ${comparison ? 'active' : 'secondary'}`}
            onClick={toggleComparison}
            title={
              comparison
                ? `Clear comparison (${comparison.summary})`
                : 'Keep a dashed copy of this setup so you can change a mass and compare the two runs'
            }
          >
            {comparison ? <X size={15} /> : <GitCompareArrows size={15} />}
            <span>{comparison ? 'Clear comparison' : 'Compare setup'}</span>
          </button>
        </>
      }
      running={isRunning}
      canvasContent={
        <>
          <div className="sim-canvas-legend">
            <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{T}" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{N}" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_g" />
            </span>
            {params.frictionEnabled && (
              <span className="sim-legend-item" style={{ color: 'var(--color-friction)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{f}" />
              </span>
            )}
            <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{a}" />
            </span>
            {comparison && (
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                · dashed: {comparison.summary}
              </span>
            )}
            <span className={`sim-regime-badge ${regimeBadge.cls}`}>{regimeBadge.label}</span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '440px' }}>
            <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
          </div>

          {params.showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="a" /> = <strong>{format(dynamics.a)} m/s²</strong>
                {comparisonRatio ? ` (${comparisonRatio})` : ''}
              </span>
              <span>
                <InlineMath math="T" /> = <strong>{format(dynamics.tension)} N</strong>
              </span>
              <span>
                <InlineMath math="F_{g,h}" /> = <strong>{format(dynamics.hangerWeight)} N</strong>
              </span>
              {params.frictionEnabled && (
                <span>
                  <InlineMath math="f" /> = <strong>{format(dynamics.friction, 1)} N</strong>{' '}
                  (limit {format(dynamics.fsMax, 1)} N)
                </span>
              )}
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            An inextensible string constrains the cart and hanging mass to share the same speed and
            acceleration magnitude <InlineMath math="a" />. Treating both masses together makes
            string tension an internal pair that cancels, leaving only external forces along the
            path:
          </p>
          <BlockMath math="a = \frac{F_{g,h} - f}{m_c + m_h} = \frac{m_h g - f}{m_c + m_h}" />
          <p>
            Isolating either body exposes the internal string tension <InlineMath math="T" />:
          </p>
          <BlockMath math="T - f = m_c a \qquad F_{g,h} - T = m_h a \implies T = m_h(g - a)" />
          <p>
            Whenever the hanger accelerates downward (<InlineMath math="a > 0" />),{' '}
            <InlineMath math="T < F_{g,h}" />. With friction enabled, the system stays at rest while{' '}
            <InlineMath math="F_{g,h} \le f_{s,\max} = \mu_s m_c g" /> (so{' '}
            <InlineMath math="T = F_{g,h}" />), and slides with kinetic friction{' '}
            <InlineMath math="f_k = \mu_k m_c g" /> above that threshold.
          </p>
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="n2-view-mode">Diagram</label>
            <select
              id="n2-view-mode"
              value={params.showFbd ? params.viewMode : 'objects'}
              onChange={handleViewModeChange}
            >
              <option value="objects">Both free-body diagrams</option>
              <option value="system">Combined system (m_c + m_h)</option>
              <option value="cart">Cart only</option>
              <option value="hanger">Hanging mass only</option>
            </select>
          </div>

          <ControlRow
            label={
              <>
                Cart mass <InlineMath math="m_c" /> (kg)
              </>
            }
            name="mCart"
            min="0.5"
            max="12"
            step="0.1"
            value={params.mCart}
            onChange={handleNumberChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, mCart: DEFAULT_PARAMS.mCart }));
            }}
          />
          <ControlRow
            label={
              <>
                Hanging mass <InlineMath math="m_h" /> (kg)
              </>
            }
            name="mHanger"
            min="0.1"
            max="6"
            step="0.1"
            value={params.mHanger}
            onChange={handleNumberChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, mHanger: DEFAULT_PARAMS.mHanger }));
            }}
          />
          <ControlRow
            label={
              <>
                Gravity <InlineMath math="g" /> (<InlineMath math="\text{m/s}^2" />)
              </>
            }
            name="g"
            min="1"
            max="20"
            step="0.1"
            value={params.g}
            onChange={handleNumberChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, g: DEFAULT_PARAMS.g }));
            }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: '2px' }}>
            <ToggleRow
              label="Track friction"
              name="frictionEnabled"
              checked={params.frictionEnabled}
              onChange={handleToggleChange}
            />
            <ToggleRow
              label="Force vectors"
              name="showFbd"
              checked={params.showFbd}
              onChange={handleToggleChange}
            />
            <ToggleRow
              label="Show values"
              name="showValues"
              checked={params.showValues}
              onChange={handleToggleChange}
            />
          </div>

          {params.frictionEnabled && (
            <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
              <ControlRow
                label={
                  <>
                    Static <InlineMath math="\mu_s" />
                  </>
                }
                name="muS"
                min="0"
                max="1.2"
                step="0.01"
                value={params.muS}
                onChange={handleNumberChange}
                onReset={() => {
                  resetMotion();
                  setParams((p) => ({ ...p, muS: DEFAULT_PARAMS.muS }));
                }}
              />
              <ControlRow
                label={
                  <>
                    Kinetic <InlineMath math="\mu_k" />
                  </>
                }
                name="muK"
                min="0"
                max={params.muS.toString()}
                step="0.01"
                value={params.muK}
                onChange={handleNumberChange}
                onReset={() => {
                  resetMotion();
                  setParams((p) => ({ ...p, muK: DEFAULT_PARAMS.muK }));
                }}
              />
            </div>
          )}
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
    <label htmlFor={`ctrl-${name}`}>{label}</label>
    <input
      id={`ctrl-${name}`}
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
      value={value}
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

const ToggleRow = ({
  label,
  name,
  checked,
  onChange,
}: {
  label: string;
  name: string;
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) => (
  <label className="sim-toggle-row">
    <input type="checkbox" name={name} checked={checked} onChange={onChange} />
    <span>{label}</span>
  </label>
);
