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
  measureMixedText,
  resolveColor,
  sampleSeries,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type ForceMode = 'steady' | 'pulse';

type Params = {
  mode: ForceMode;
  mass: number;
  v0: number;
  F1: number;
  F2: number;
  tCursor: number;
};

const T_MAX = 6.0;
const PULSE_DURATION = 1.0;
const STROBE_DT = 0.5;
const G = 9.8;
const SPEED_OPTIONS = [0.5, 1] as const;

const DEFAULT_PARAMS: Params = {
  mode: 'steady',
  mass: 2.0,
  v0: 3.0,
  F1: 10,
  F2: 10,
  tCursor: 0,
};

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function normalizeMode(raw: unknown): ForceMode {
  return raw === 'pulse' ? 'pulse' : 'steady';
}

function sanitizeParams(p: Params): Params {
  return {
    mode: normalizeMode(p.mode),
    mass: clamp(Number.isFinite(p.mass) ? p.mass : DEFAULT_PARAMS.mass, 0.5, 10),
    v0: clamp(Number.isFinite(p.v0) ? p.v0 : DEFAULT_PARAMS.v0, -5, 5),
    F1: clamp(Number.isFinite(p.F1) ? p.F1 : DEFAULT_PARAMS.F1, 0, 20),
    F2: clamp(Number.isFinite(p.F2) ? p.F2 : DEFAULT_PARAMS.F2, 0, 20),
    tCursor: clamp(Number.isFinite(p.tCursor) ? p.tCursor : 0, 0, T_MAX),
  };
}

export function evalFirstLawAt(p: Params, tRaw: number) {
  const t = clamp(tRaw, 0, T_MAX);
  const m = Math.max(0.5, p.mass);

  if (p.mode === 'steady') {
    const fRight = p.F1;
    const fLeft = p.F2;
    const netFx = fRight - fLeft;
    const ax = netFx / m;
    const vx = p.v0 + ax * t;
    const x = p.v0 * t + 0.5 * ax * t * t;
    return { t, x, vx, ax, fRight, fLeft, netFx };
  }

  // Pulse mode: F1 acts on [0, PULSE_DURATION), then drops to 0 while F2 continues
  const a1 = (p.F1 - p.F2) / m;
  if (t < PULSE_DURATION - 1e-9) {
    const fRight = p.F1;
    const fLeft = p.F2;
    const netFx = fRight - fLeft;
    const vx = p.v0 + a1 * t;
    const x = p.v0 * t + 0.5 * a1 * t * t;
    return { t, x, vx, ax: a1, fRight, fLeft, netFx };
  }

  const vAfterPulse = p.v0 + a1 * PULSE_DURATION;
  const xAfterPulse = p.v0 * PULSE_DURATION + 0.5 * a1 * PULSE_DURATION * PULSE_DURATION;
  const dtCoast = t - PULSE_DURATION;
  const fRight = 0;
  const fLeft = p.F2;
  const netFx = -fLeft;
  const a2 = netFx / m;
  const vx = vAfterPulse + a2 * dtCoast;
  const x = xAfterPulse + vAfterPulse * dtCoast + 0.5 * a2 * dtCoast * dtCoast;
  return { t, x, vx, ax: a2, fRight, fLeft, netFx };
}

const NewtonsFirstLaw: React.FC = () => {
  const [themeRev, setThemeRev] = useState(0);
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => setThemeRev((r) => r + 1));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const [searchParams] = useSearchParams();
  const searchKey = searchParams.toString();
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey);
  const [params, setParams] = useState<Params>(() =>
    sanitizeParams(parseUrlParams(searchParams, DEFAULT_PARAMS))
  );

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setParams(sanitizeParams(parseUrlParams(searchParams, params)));
  }

  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showStrobe, setShowStrobe] = useState<boolean>(true);
  const [showValues, setShowValues] = useState<boolean>(false);
  const [scrubbing, setScrubbing] = useState<boolean>(false);
  const plotBoundsRef = useRef<{ left: number; right: number }>({ left: 0, right: 1 });

  const pauseRef = useRef<() => void>(() => {});

  const { isRunning, toggle, pause, reset, start } = usePhysicsEngine({
    onStep: (dt) => {
      const effDt = dt * playbackRate;
      if (effDt <= 0) return;
      setParams((prev) => {
        const nextT = prev.tCursor + effDt;
        if (nextT >= T_MAX) {
          pauseRef.current();
          return { ...prev, tCursor: T_MAX };
        }
        return { ...prev, tCursor: nextT };
      });
    },
    onReset: () => {
      setParams((prev) => ({ ...prev, tCursor: 0 }));
    },
    fixedDt: 0.01,
  });

  useEffect(() => {
    pauseRef.current = pause;
  }, [pause]);

  const handlePlayToggle = () => {
    if (!isRunning && params.tCursor >= T_MAX - 1e-3) {
      setParams((prev) => ({ ...prev, tCursor: 0 }));
      start();
      return;
    }
    toggle();
  };

  const handleStep = () => {
    if (isRunning) pause();
    setParams((prev) => ({ ...prev, tCursor: clamp(prev.tCursor + 0.25, 0, T_MAX) }));
  };

  const handleApplyChallenge = useCallback(
    (setup: Record<string, unknown>) => {
      pause();
      setParams((prev) => sanitizeParams({ ...prev, tCursor: 0, ...(setup as Partial<Params>) }));
    },
    [pause]
  );

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['newtons-first-law']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const now = useMemo(() => evalFirstLawAt(params, params.tCursor), [params]);
  const normalMag = params.mass * G;
  const isBalanced = Math.abs(now.netFx) < 1e-4;

  // Sample trajectories for graphs and track camera bounds
  const { fSeries, vSeries, trackBounds } = useMemo(() => {
    const fS = sampleSeries(0, T_MAX, 240, (t) => evalFirstLawAt(params, t).netFx);
    const vS = sampleSeries(0, T_MAX, 240, (t) => evalFirstLawAt(params, t).vx);
    let xLo = 0;
    let xHi = 0;
    for (let i = 0; i <= 120; i++) {
      const x = evalFirstLawAt(params, (i / 120) * T_MAX).x;
      if (x < xLo) xLo = x;
      if (x > xHi) xHi = x;
    }
    const span = Math.max(16, (xHi - xLo) * 1.18);
    const mid = 0.5 * (xLo + xHi);
    return {
      fSeries: fS,
      vSeries: vS,
      trackBounds: { min: mid - span / 2, max: mid + span / 2 },
    };
  }, [params]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageGen = useCanvasStage(canvasRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: width, h: height, s } = fitStage(canvas, 440);
    const theme = getCanvasTheme();

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, width, height);

    const sideBySide = width >= 440;
    const leftW = sideBySide ? Math.round(width * 0.56) : width;
    const leftH = sideBySide ? height : Math.round(height * 0.54);
    const rightX = sideBySide ? leftW : 0;
    const rightY = sideBySide ? 0 : leftH;
    const rightW = sideBySide ? width - leftW : width;
    const rightH = sideBySide ? height : height - leftH;

    // 1. Left Stage: Air-Track Glider, FBD, Kinematic Lane & Strobe Rail
    drawCoordinateGrid(ctx, leftW, leftH, {
      gridSize: 28,
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    // Divider line
    ctx.strokeStyle = theme.badgeBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (sideBySide) {
      ctx.moveTo(leftW + 0.5, 0);
      ctx.lineTo(leftW + 0.5, height);
    } else {
      ctx.moveTo(0, leftH + 0.5);
      ctx.lineTo(width, leftH + 0.5);
    }
    ctx.stroke();

    // Status Plate (Top-right of left stage)
    const plateSegs = isBalanced
      ? Math.abs(now.vx) < 0.03
        ? [
            { text: 'Balanced: ', sans: true },
            { text: 'ΣF', italic: false },
            { text: 'x', subscript: true, italic: true },
            { text: ' = 0 (at rest)', sans: true },
          ]
        : [
            { text: 'Balanced: ', sans: true },
            { text: 'ΣF', italic: false },
            { text: 'x', subscript: true, italic: true },
            { text: ' = 0 (steady ', sans: true },
            { text: 'v', italic: true, vector: true },
            { text: ')', sans: true },
          ]
      : [
          { text: 'Unbalanced: ', sans: true },
          { text: 'ΣF', italic: false },
          { text: 'x', subscript: true, italic: true },
          { text: ' ≠ 0', sans: true },
        ];
    ctx.save();
    const plateFontSize = Math.round(11.5 * s);
    const plateH = Math.round(22 * s);
    const platePadX = Math.round(9 * s);
    const textW = measureMixedText(ctx, plateSegs, plateFontSize).width + platePadX * 2;
    const plateX = leftW - textW - 12;
    const plateY = 10;
    ctx.fillStyle = isBalanced
      ? theme.isDark
        ? 'rgba(16, 185, 129, 0.18)'
        : '#dcfce7'
      : theme.isDark
        ? 'rgba(245, 158, 11, 0.2)'
        : '#fef3c7';
    ctx.strokeStyle = isBalanced
      ? theme.isDark
        ? 'rgba(74, 222, 128, 0.45)'
        : '#86efac'
      : theme.isDark
        ? 'rgba(251, 191, 36, 0.45)'
        : '#fcd34d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(plateX, plateY, textW, plateH, 2);
    ctx.fill();
    ctx.stroke();

    const plateInk = isBalanced
      ? theme.isDark
        ? '#86efac'
        : '#166534'
      : theme.isDark
        ? '#fcd34d'
        : '#92400e';
    drawMixedText(ctx, plateX + textW / 2, plateY + plateH / 2, plateSegs, {
      fontSize: plateFontSize,
      color: plateInk,
      align: 'center',
      baseline: 'middle',
    });
    ctx.restore();

    // Time readout top-left
    drawMixedText(
      ctx,
      14,
      10 + plateH / 2,
      [
        { text: 't', italic: true },
        { text: ` = ${now.t.toFixed(2)} s` },
      ],
      {
        fontSize: Math.round(13 * s),
        color: theme.ink,
        align: 'left',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    const trackMargin = Math.round(38 * s);
    const railLeft = trackMargin;
    const railRight = leftW - trackMargin;
    const railW = Math.max(80, railRight - railLeft);
    const trackY = Math.round(leftH * 0.54);

    const mapX = (xVal: number) =>
      railLeft + ((xVal - trackBounds.min) / (trackBounds.max - trackBounds.min)) * railW;

    // Air-track bench + hatch
    ctx.save();
    ctx.fillStyle = theme.surfaceFill;
    ctx.fillRect(railLeft - 14, trackY, railW + 28, Math.round(10 * s));
    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(railLeft - 14, trackY);
    ctx.lineTo(railRight + 14, trackY);
    ctx.stroke();

    ctx.strokeStyle = theme.hatch;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let hx = railLeft - 10; hx <= railRight + 10; hx += 12) {
      ctx.moveTo(hx, trackY + 1);
      ctx.lineTo(hx - 6, trackY + Math.round(10 * s));
    }
    ctx.stroke();

    // Dedicated position & strobe rail strictly below downward \vec{F}_g vector + label
    const strobeY = Math.min(leftH - Math.round(24 * s), trackY + Math.round(86 * s));
    ctx.strokeStyle = theme.zeroLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(railLeft, strobeY);
    ctx.lineTo(railRight, strobeY);
    ctx.stroke();

    const rawSpan = trackBounds.max - trackBounds.min;
    const stepM = rawSpan <= 20 ? 5 : rawSpan <= 45 ? 10 : 20;
    const firstTick = Math.ceil(trackBounds.min / stepM) * stepM;
    for (let xm = firstTick; xm <= trackBounds.max + 1e-6; xm += stepM) {
      const tx = mapX(xm);
      ctx.strokeStyle = Math.abs(xm) < 1e-6 ? theme.inkMuted : theme.axis;
      ctx.lineWidth = Math.abs(xm) < 1e-6 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(tx, strobeY - 4);
      ctx.lineTo(tx, strobeY + 4);
      ctx.stroke();
      drawMixedText(ctx, tx, strobeY + 7, [{ text: `${xm} m` }], {
        fontSize: Math.round(10.5 * s),
        color: theme.inkMuted,
        align: 'center',
        baseline: 'top',
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // Equal-Δt Strobe Dots along strobeY
    if (showStrobe) {
      const count = Math.floor((now.t + 1e-6) / STROBE_DT);
      for (let k = 0; k <= count; k++) {
        const tk = k * STROBE_DT;
        const pos = mapX(evalFirstLawAt(params, tk).x);
        ctx.fillStyle = theme.isDark ? '#6ee7b7' : '#047857';
        ctx.globalAlpha = k === count ? 0.95 : 0.45 + 0.4 * (k / Math.max(1, count));
        ctx.beginPath();
        ctx.arc(pos, strobeY, 3.3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const scene = createSceneLayout(leftW, leftH, 8);
    scene.addBox(plateX - 4, plateY - 2, textW + 8, plateH + 4, 3);
    scene.addBox(railLeft - 14, strobeY - 6, railW + 28, 26 * s, 2);

    // Glider Geometry
    const gliderW = Math.round(58 * s);
    const gliderH = Math.round(30 * s);
    const gliderCx = clamp(mapX(now.x), railLeft + gliderW * 0.4, railRight - gliderW * 0.4);
    const gliderLeft = gliderCx - gliderW / 2;
    const gliderRight = gliderCx + gliderW / 2;
    const gliderBottom = trackY - 3;
    const gliderTop = gliderBottom - gliderH;
    const gliderCy = (gliderTop + gliderBottom) / 2;

    ctx.save();
    ctx.fillStyle = theme.isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(15, 23, 42, 0.06)';
    ctx.fillRect(gliderLeft + 2, gliderTop + 2, gliderW, gliderH);

    ctx.fillStyle = theme.isDark ? '#1a3654' : '#e0f2fe';
    ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(gliderLeft, gliderTop, gliderW, gliderH, 2);
    ctx.fill();
    ctx.stroke();

    drawMixedText(ctx, gliderCx, gliderCy, [{ text: 'm', italic: true }], {
      fontSize: Math.round(17 * s),
      color: theme.isDark ? '#f0f9ff' : '#0369a1',
      align: 'center',
      baseline: 'middle',
    });
    ctx.restore();
    scene.addBox(gliderLeft, gliderTop, gliderW, gliderH, 5 * s);

    // Vector Styling & Disjoint Lanes
    const lw = 3.8 * s;
    const fs = Math.round(15 * s);
    const refForce = Math.max(normalMag * 0.85, 22);
    const forceLen = (F: number, cap: number) =>
      F <= 0.05 ? 0 : Math.min(cap, 18 * s + (44 * s * F) / refForce);

    // 1. Normal Force \vec{F}_N (upward from top center)
    const maxVertUp = Math.max(22 * s, gliderTop - Math.round(92 * s));
    scene.drawVectorWithLabel(ctx, {
      x: gliderCx,
      y: gliderTop,
      len: forceLen(normalMag, Math.min(44 * s, maxVertUp)),
      angle: -Math.PI / 2,
      color: 'var(--color-normal)',
      label: [
        { text: 'F', italic: true, vector: true },
        { text: 'N', subscript: true, italic: true },
      ],
      lineWidth: lw,
      fontSize: fs,
      halo: theme.halo,
      adaptDark: true,
      gap: 8 * s,
      minReach: 22 * s,
      preferredSide: -1,
    });

    // 2. Gravitational Force \vec{F}_g (strictly F_g, never mg; downward from bottom center)
    const maxVertDown = Math.max(22 * s, strobeY - gliderBottom - Math.round(28 * s));
    scene.drawVectorWithLabel(ctx, {
      x: gliderCx,
      y: gliderBottom,
      len: forceLen(normalMag, Math.min(44 * s, maxVertDown)),
      angle: Math.PI / 2,
      color: 'var(--color-gravity)',
      label: [
        { text: 'F', italic: true, vector: true },
        { text: 'g', subscript: true, italic: true },
      ],
      lineWidth: lw,
      fontSize: fs,
      halo: theme.halo,
      adaptDark: true,
      gap: 8 * s,
      minReach: 22 * s,
      preferredSide: 1,
    });

    // 3. Rightward Force \vec{F}_1 (from right face)
    if (now.fRight > 0.05) {
      const capRight = Math.max(20 * s, leftW - gliderRight - 22 * s);
      scene.drawVectorWithLabel(ctx, {
        x: gliderRight,
        y: gliderCy,
        len: forceLen(now.fRight, Math.min(64 * s, capRight)),
        angle: 0,
        color: 'var(--color-force-app)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: '1', subscript: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 8 * s,
        minReach: 22 * s,
        preferredSide: -1,
      });
    }

    // 4. Leftward Force \vec{F}_2 (from left face)
    if (now.fLeft > 0.05) {
      const capLeft = Math.max(20 * s, gliderLeft - 22 * s);
      scene.drawVectorWithLabel(ctx, {
        x: gliderLeft,
        y: gliderCy,
        len: forceLen(now.fLeft, Math.min(64 * s, capLeft)),
        angle: Math.PI,
        color: 'var(--color-friction)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: '2', subscript: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 8 * s,
        minReach: 22 * s,
        preferredSide: 1,
      });
    }

    // 5. Dedicated Kinematic Lane (high above \vec{F}_N so kinematic vectors never mix with FBD pins)
    const kinVelY = Math.round(50 * s);
    const kinAccY = Math.round(74 * s);
    if (Math.abs(now.vx) > 0.04) {
      const vSign = now.vx >= 0 ? 1 : -1;
      const vLenRaw = clamp((16 + Math.abs(now.vx) * 8.5) * s, 18 * s, 66 * s);
      const maxReach =
        vSign > 0 ? Math.max(18 * s, leftW - gliderCx - 24 * s) : Math.max(18 * s, gliderCx - 24 * s);
      scene.drawVectorWithLabel(ctx, {
        x: gliderCx,
        y: kinVelY,
        len: Math.min(vLenRaw, maxReach),
        angle: vSign > 0 ? 0 : Math.PI,
        color: 'var(--color-vel)',
        label: [{ text: 'v', italic: true, vector: true }],
        lineWidth: lw * 0.86,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: vSign > 0 ? -1 : 1,
      });
    }

    if (Math.abs(now.ax) > 0.04) {
      const aSign = now.ax >= 0 ? 1 : -1;
      const aLenRaw = clamp((15 + Math.abs(now.ax) * 5.5) * s, 18 * s, 56 * s);
      const maxReach =
        aSign > 0 ? Math.max(18 * s, leftW - gliderCx - 24 * s) : Math.max(18 * s, gliderCx - 24 * s);
      scene.drawVectorWithLabel(ctx, {
        x: gliderCx,
        y: kinAccY,
        len: Math.min(aLenRaw, maxReach),
        angle: aSign > 0 ? 0 : Math.PI,
        color: 'var(--color-accel)',
        label: [{ text: 'a', italic: true, vector: true }],
        lineWidth: lw * 0.82,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: aSign > 0 ? -1 : 1,
      });
    }

    // 2. Right Stage: Stacked Net Horizontal Force ΣF_x(t) & Velocity v_x(t)
    const graphGap = 8;
    const topGraphH = Math.round((rightH - graphGap - 8) * 0.46);
    const botGraphH = rightH - topGraphH - graphGap - 8;
    const rawF = Math.max(Math.abs(params.F1 - params.F2), params.F2, 1);
    const fPeak = Math.max(4, Math.ceil((rawF + 1.5) / 4) * 4);
    const vVals = vSeries.map((pt) => pt.y);
    const vMinData = Math.min(...vVals);
    const vMaxData = Math.max(...vVals);
    const hasNegV = vMinData < -0.02;
    const vTop = hasNegV
      ? Math.max(4, Math.ceil((Math.max(Math.abs(vMinData), Math.abs(vMaxData), 1) + 0.4) / 2) * 2)
      : Math.max(4, Math.ceil((Math.max(vMaxData, 0.5) + 0.4) / 4) * 4);
    const vBot = hasNegV ? -vTop : 0;

    const g1 = drawMotionGraph(
      ctx,
      { x: rightX + 4, y: rightY + 4, w: rightW - 8, h: topGraphH },
      fSeries,
      {
        yLabel: [
          { text: 'ΣF', italic: false },
          { text: 'x', subscript: true, italic: true },
          { text: ' (N)' },
        ],
        color: resolveColor('var(--color-force-app)', true),
        tMin: 0,
        tMax: T_MAX,
        yMin: -fPeak,
        yMax: fPeak,
        tCursor: now.t,
        fillFrom: params.mode === 'pulse' ? 0 : undefined,
        fillTo: params.mode === 'pulse' ? Math.min(now.t, PULSE_DURATION) : undefined,
        showXAxis: false,
        tickCount: topGraphH < 130 ? 2 : 4,
      }
    );

    drawMotionGraph(
      ctx,
      { x: rightX + 4, y: rightY + 4 + topGraphH + graphGap, w: rightW - 8, h: botGraphH },
      vSeries,
      {
        yLabel: [
          { text: 'v', italic: true },
          { text: 'x', subscript: true, italic: true },
          { text: ' (m/s)' },
        ],
        xLabel: [{ text: 't', italic: true }, { text: ' (s)' }],
        color: resolveColor('var(--color-vel)', true),
        tMin: 0,
        tMax: T_MAX,
        yMin: vBot,
        yMax: vTop,
        tCursor: now.t,
        showXAxis: true,
        tickCount: botGraphH < 140 ? 2 : 4,
      }
    );

    plotBoundsRef.current = {
      left: rightX + 4 + 58,
      right: Math.max(rightX + 64, rightX + rightW - 18),
    };
    void g1;
  }, [
    stageGen,
    params,
    now,
    normalMag,
    isBalanced,
    fSeries,
    vSeries,
    trackBounds,
    showStrobe,
    themeRev,
  ]);

  const scrubAtClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const { left, right } = plotBoundsRef.current;
    if (x < left - 18) return false;
    const ratio = clamp((x - left) / Math.max(1, right - left), 0, 1);
    if (isRunning) pause();
    setParams((prev) => ({ ...prev, tCursor: ratio * T_MAX }));
    return true;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (scrubAtClientX(e.clientX)) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setScrubbing(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!scrubbing) return;
    scrubAtClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (scrubbing) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setScrubbing(false);
    }
  };

  const handleNumeric = (key: 'mass' | 'v0' | 'F1' | 'F2', raw: string) => {
    const val = Number.parseFloat(raw);
    if (!Number.isFinite(val)) return;
    setParams((prev) => sanitizeParams({ ...prev, [key]: val }));
  };

  const controlsContent = (
    <div>
      <div className="sim-select-group">
        <label htmlFor="n1-mode">Force mode</label>
        <select
          id="n1-mode"
          value={params.mode}
          onChange={(e) =>
            setParams((prev) => ({
              ...prev,
              mode: normalizeMode(e.target.value),
              tCursor: 0,
            }))
          }
        >
          <option value="steady">Steady horizontal forces</option>
          <option value="pulse">1.0 s pulse on F₁, then release</option>
        </select>
      </div>

      <div className="sim-control-row">
        <label htmlFor="n1-mass">
          Glider mass <InlineMath math="m" /> (kg)
        </label>
        <input
          id="n1-mass-num"
          name="mass"
          type="number"
          min={0.5}
          max={10}
          step={0.5}
          value={params.mass}
          onChange={(e) => handleNumeric('mass', e.target.value)}
        />
        <button
          type="button"
          className="sim-param-reset"
          title="Reset mass"
          onClick={() => setParams((p) => ({ ...p, mass: DEFAULT_PARAMS.mass }))}
        >
          ↺
        </button>
        <input
          id="n1-mass"
          type="range"
          min={0.5}
          max={10}
          step={0.5}
          value={params.mass}
          onChange={(e) => handleNumeric('mass', e.target.value)}
        />
      </div>

      <div className="sim-control-row">
        <label htmlFor="n1-v0">
          Initial velocity <InlineMath math="v_0" /> (m/s)
        </label>
        <input
          id="n1-v0-num"
          name="v0"
          type="number"
          min={-5}
          max={5}
          step={0.5}
          value={params.v0}
          onChange={(e) => handleNumeric('v0', e.target.value)}
        />
        <button
          type="button"
          className="sim-param-reset"
          title="Reset v₀"
          onClick={() => setParams((p) => ({ ...p, v0: DEFAULT_PARAMS.v0 }))}
        >
          ↺
        </button>
        <input
          id="n1-v0"
          type="range"
          min={-5}
          max={5}
          step={0.5}
          value={params.v0}
          onChange={(e) => handleNumeric('v0', e.target.value)}
        />
      </div>

      <div className="sim-control-row">
        <label htmlFor="n1-f1">
          Rightward force <InlineMath math="F_1" /> (N)
        </label>
        <input
          id="n1-f1-num"
          name="F1"
          type="number"
          min={0}
          max={20}
          step={1}
          value={params.F1}
          onChange={(e) => handleNumeric('F1', e.target.value)}
        />
        <button
          type="button"
          className="sim-param-reset"
          title="Reset F₁"
          onClick={() => setParams((p) => ({ ...p, F1: DEFAULT_PARAMS.F1 }))}
        >
          ↺
        </button>
        <input
          id="n1-f1"
          type="range"
          min={0}
          max={20}
          step={1}
          value={params.F1}
          onChange={(e) => handleNumeric('F1', e.target.value)}
        />
      </div>

      <div className="sim-control-row">
        <label htmlFor="n1-f2">
          Leftward force <InlineMath math="F_2" /> (N)
        </label>
        <input
          id="n1-f2-num"
          name="F2"
          type="number"
          min={0}
          max={20}
          step={1}
          value={params.F2}
          onChange={(e) => handleNumeric('F2', e.target.value)}
        />
        <button
          type="button"
          className="sim-param-reset"
          title="Reset F₂"
          onClick={() => setParams((p) => ({ ...p, F2: DEFAULT_PARAMS.F2 }))}
        >
          ↺
        </button>
        <input
          id="n1-f2"
          type="range"
          min={0}
          max={20}
          step={1}
          value={params.F2}
          onChange={(e) => handleNumeric('F2', e.target.value)}
        />
      </div>

      <div style={{ marginTop: 6 }}>
        <label className="sim-toggle-row">
          <input
            type="checkbox"
            checked={showStrobe}
            onChange={(e) => setShowStrobe(e.target.checked)}
          />
          <span>Strobe marks (Δt = 0.5 s)</span>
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
    </div>
  );

  const canvasContent = (
    <>
      <div className="sim-canvas-legend">
        <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_1" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-friction)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_2" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_N" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_g" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{v}" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{a}" />
        </span>
        <span className="text-muted" style={{ marginLeft: 'auto', fontSize: 12 }}>
          Drag on graphs to scrub <InlineMath math="t" />
        </span>
      </div>

      <div className="sim-stage" style={{ '--sim-stage-h': '440px' } as React.CSSProperties}>
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ display: 'block', cursor: scrubbing ? 'grabbing' : 'default' }}
          aria-label="Newton's First Law air-track glider, free-body diagram, and net force and velocity graphs"
        />
      </div>

      {showValues && (
        <div className="sim-canvas-footer">
          <span>
            <InlineMath math="x" /> = {now.x.toFixed(2)} m
          </span>
          <span>
            <InlineMath math="v_x" /> = {now.vx >= 0 ? '+' : ''}
            {now.vx.toFixed(2)} m/s
          </span>
          <span>
            <InlineMath math="\Sigma F_x" /> = {now.netFx >= 0 ? '+' : ''}
            {now.netFx.toFixed(1)} N
          </span>
          <span>
            <InlineMath math="a_x" /> = {now.ax >= 0 ? '+' : ''}
            {now.ax.toFixed(2)} m/s²
          </span>
          <span className={`sim-regime-badge ${isBalanced ? 'is-static' : 'is-kinetic'}`}>
            {isBalanced ? 'ΣF = 0' : 'ΣF ≠ 0'}
          </span>
        </div>
      )}
    </>
  );

  const theoryContent = (
    <div>
      <p>
        In an inertial reference frame, an object’s velocity remains constant — either at rest (
        <InlineMath math="\vec{v} = \vec{0}" />) or moving in a straight line at steady speed (
        <InlineMath math="\vec{v} = \text{constant} \neq \vec{0}" />) — if and only if the vector
        sum of all external forces acting on it is zero:
      </p>
      <BlockMath math="\sum \vec{F} = \vec{0} \iff \vec{a} = \vec{0} \iff \vec{v} = \text{constant}" />
      <p style={{ marginTop: 8 }}>
        Along the horizontal air track (<InlineMath math="\sum F_y = F_N - F_g = 0" />):
      </p>
      <BlockMath math="\sum F_x = F_1 - F_2 = m a_x, \qquad \Delta v_x = \frac{1}{m}\int_{t_1}^{t_2} \sum F_x(t)\,dt" />
      <p style={{ marginTop: 8 }}>
        No forward force is needed to sustain <InlineMath math="\vec{v}" />. Once a brief push ends
        on a frictionless track (<InlineMath math="\sum F_x = 0" />), the glider coasts indefinitely
        at the velocity it had when the push ceased, leaving equally spaced strobe marks every{' '}
        <InlineMath math="\Delta t" />.
      </p>
    </div>
  );

  return (
    <SimulationLayout
      title="Newton's 1st Law: Inertia and Balanced Forces"
      description="Compare rest and steady nonzero velocity under $\Sigma\vec{F} = \vec{0}$, or apply a $1.0\,\mathrm{s}$ push to watch acceleration give way to coasting."
      slug="newtons-first-law"
      running={isRunning}
      shareParams={params as unknown as Record<string, unknown>}
      challengeContent={challengeContent}
      actionsContent={
        <>
          <div className="sim-speed-seg" role="group" aria-label="Playback speed">
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                className={playbackRate === rate ? 'is-active' : ''}
                aria-pressed={playbackRate === rate}
                onClick={() => setPlaybackRate(rate)}
              >
                {rate}×
              </button>
            ))}
          </div>
          <button type="button" onClick={handlePlayToggle}>
            {isRunning ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="secondary" onClick={handleStep}>
            Step
          </button>
          <button type="button" className="secondary" onClick={reset}>
            Reset
          </button>
        </>
      }
      canvasContent={canvasContent}
      theoryContent={theoryContent}
      controlsContent={controlsContent}
    />
  );
};

export default NewtonsFirstLaw;
