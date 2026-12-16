import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import {
  drawArrow,
  drawCoordinateGrid,
  drawMixedText,
  drawMotionGraph,
  drawSmoothLabel,
  fitStage,
  getCanvasTheme,
  resolveColor,
  sampleSeries,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type Profile = 'const-omega' | 'const-alpha' | 'spin-coast';
type VectorView = 'both' | 'velocity' | 'acceleration' | 'none';

type Params = {
  profile: Profile;
  w0: number;
  alpha: number;
  R: number;
  tMax: number;
  tCursor: number;
  tA: number;
  tB: number;
};

const DEFAULT: Params = {
  profile: 'const-alpha',
  w0: 0,
  alpha: 1.5,
  R: 0.8,
  tMax: 8,
  tCursor: 2,
  tA: 1,
  tB: 4,
};

const PROFILE_OPTIONS: { value: Profile; label: string }[] = [
  { value: 'const-omega', label: 'Constant ω (UCM at rim)' },
  { value: 'const-alpha', label: 'Constant α (non-UCM)' },
  { value: 'spin-coast', label: 'Spin-up then coast' },
];

const SPEED_OPTIONS = [0.25, 0.5, 1] as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function normalizeProfile(raw: string): Profile {
  if (raw === 'const-omega' || raw === 'const-alpha' || raw === 'spin-coast') return raw;
  return 'const-alpha';
}

function sanitizeParams(p: Params): Params {
  const tMax = clamp(p.tMax || 8, 2, 20);
  return {
    profile: normalizeProfile(p.profile),
    w0: clamp(p.w0, -8, 8),
    alpha: clamp(p.alpha, -3, 3),
    R: clamp(p.R, 0.2, 2.0),
    tMax,
    tCursor: clamp(p.tCursor, 0, tMax),
    tA: clamp(p.tA, 0, tMax),
    tB: clamp(p.tB, 0, tMax),
  };
}

function rotAt(profile: Profile, t: number, p: Params): { th: number; w: number; al: number } {
  if (profile === 'const-omega') {
    return { al: 0, w: p.w0, th: p.w0 * t };
  }
  if (profile === 'const-alpha') {
    const al = p.alpha;
    const w = p.w0 + al * t;
    const th = p.w0 * t + 0.5 * al * t * t;
    return { th, w, al };
  }
  const alSpin = 2;
  const tSpin = 3;
  const wCoast = alSpin * tSpin;
  const thSpin = 0.5 * alSpin * tSpin * tSpin;
  if (t <= tSpin) {
    return { al: alSpin, w: alSpin * t, th: 0.5 * alSpin * t * t };
  }
  return { al: 0, w: wCoast, th: thSpin + wCoast * (t - tSpin) };
}

export default function RotationalKinematics() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graphGeomRef = useRef({ plotX: 360, plotW: 260, plotTop: 0, plotBottom: 456 });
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
  const [params, setParams] = useState<Params>(() =>
    sanitizeParams(parseUrlParams(searchParams, DEFAULT))
  );

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setParams(sanitizeParams(parseUrlParams(searchParams, params)));
  }

  const [playbackRate, setPlaybackRate] = useState<number>(0.5);
  const [vectorView, setVectorView] = useState<VectorView>('both');
  const [showComponents, setShowComponents] = useState<boolean>(false);
  const [showSlope, setShowSlope] = useState(true);
  const [showAreaW, setShowAreaW] = useState(true);
  const [showAreaA, setShowAreaA] = useState(false);
  const [showStrobe, setShowStrobe] = useState(true);
  const [showValues, setShowValues] = useState(false);
  const [isDraggingCursor, setIsDraggingCursor] = useState(false);

  const physicsStep = useCallback(
    (dt: number) => {
      if (dt <= 0) return;
      setParams((prev) => {
        const nextT = Math.min(prev.tMax, prev.tCursor + dt * playbackRate);
        return { ...prev, tCursor: nextT };
      });
    },
    [playbackRate]
  );

  const { isRunning, toggle, pause, reset, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: () => setParams((p) => ({ ...p, tCursor: 0 })),
  });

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
    setParams((prev) => ({ ...prev, tCursor: Math.min(prev.tMax, prev.tCursor + 0.1) }));
  };

  const handleApplyChallenge = useCallback((setup: Record<string, unknown>) => {
    setParams((prev) => sanitizeParams({ ...prev, ...(setup as Partial<Params>) }));
  }, []);

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['rotational-kinematics']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const tCursor = params.tCursor;
  const now = useMemo(() => rotAt(params.profile, tCursor, params), [params, tCursor]);
  const tLo = Math.min(params.tA, params.tB);
  const tHi = Math.max(params.tA, params.tB);
  const atA = useMemo(() => rotAt(params.profile, tLo, params), [params, tLo]);
  const atB = useMemo(() => rotAt(params.profile, tHi, params), [params, tHi]);
  const dtAB = Math.max(1e-6, tHi - tLo);
  const wAvg = (atB.th - atA.th) / dtAB;
  const dTh = atB.th - atA.th;
  const vt = now.w * params.R;
  const ar = now.w * now.w * params.R;
  const at = now.al * params.R;
  const aTot = Math.hypot(ar, at);
  const isUcm = Math.abs(now.al) < 1e-6;

  // Peak angular speed over [0, tMax] (independent of R so changing R visibly scales rim vectors!)
  const wPeak = useMemo(() => {
    const c0 = Math.abs(rotAt(params.profile, 0, params).w);
    const cMid = Math.abs(rotAt(params.profile, 3, params).w);
    const cEnd = Math.abs(rotAt(params.profile, params.tMax, params).w);
    return Math.max(3.0, c0, cMid, cEnd);
  }, [params]);

  // ── Direct Pointer Scrubbing on Graphs ────────────────────────────────────
  const updateCursorFromX = (px: number) => {
    const { plotX, plotW } = graphGeomRef.current;
    const rawT = ((px - plotX) / Math.max(20, plotW)) * params.tMax;
    const snapped = clamp(Math.round(rawT * 20) / 20, 0, params.tMax);
    setParams((p) => ({ ...p, tCursor: snapped }));
  };

  const [hoverGraph, setHoverGraph] = useState(false);

  const isInsideGraph = (px: number, py: number) => {
    const { plotX, plotW, plotTop, plotBottom } = graphGeomRef.current;
    return px >= plotX - 18 && px <= plotX + plotW + 12 && py >= plotTop && py <= plotBottom;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (isInsideGraph(px, py)) {
      if (isRunning) pause();
      draggingCursorRef.current = true;
      setIsDraggingCursor(true);
      updateCursorFromX(px);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (draggingCursorRef.current) {
      updateCursorFromX(px);
    } else {
      setHoverGraph(isInsideGraph(px, py));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingCursorRef.current) {
      draggingCursorRef.current = false;
      setIsDraggingCursor(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const showVel = vectorView === 'both' || vectorView === 'velocity';
  const showAcc = vectorView === 'both' || vectorView === 'acceleration';
  const componentsActive = showAcc && showComponents;

  // ── Side-by-Side Render: Uncluttered Wheel (Left) + Narrow Stacked Plots (Right)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w: width, h, s } = fitStage(canvas, 456);
    if (width < 20 || h < 20) return;
    const theme = getCanvasTheme();

    const sideBySide = width >= 500;
    const wheelBox = sideBySide
      ? { x: 0, y: 0, w: Math.round(width * 0.5), h }
      : { x: 0, y: 0, w: width, h: Math.round(h * 0.46) };
    const graphsBox = sideBySide
      ? { x: wheelBox.w, y: 0, w: width - wheelBox.w, h }
      : { x: 0, y: wheelBox.h, w: width, h: h - wheelBox.h };

    const graphH1 = Math.floor((graphsBox.h - 14) / 3);
    const graphH2 = graphH1;
    const graphH3 = graphsBox.h - 2 * graphH1;

    graphGeomRef.current = {
      plotX: graphsBox.x + 58,
      plotW: Math.max(20, graphsBox.w - 58 - 14),
      plotTop: graphsBox.y,
      plotBottom: graphsBox.y + graphsBox.h,
    };

    // 1. Spacious Wheel Stage
    drawCoordinateGrid(ctx, wheelBox.w, wheelBox.h, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const cx = wheelBox.w / 2;
    const cy = wheelBox.h / 2 + 8;
    const maxDiskR = Math.max(46, Math.min(wheelBox.w, wheelBox.h) * 0.35);
    const minDiskR = maxDiskR * 0.68;
    const diskR = minDiskR + ((params.R - 0.2) / 1.8) * (maxDiskR - minDiskR);

    const markAng = -now.th;
    const radOutX = Math.cos(markAng);
    const radOutY = Math.sin(markAng);
    const rimX = cx + diskR * radOutX;
    const rimY = cy + diskR * radOutY;

    ctx.save();
    // Subtle wheel shadow
    ctx.beginPath();
    ctx.arc(cx + 2, cy + 3, diskR, 0, Math.PI * 2);
    ctx.fillStyle = theme.isDark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(15, 23, 42, 0.05)';
    ctx.fill();

    // Wheel body
    ctx.beginPath();
    ctx.arc(cx, cy, diskR, 0, Math.PI * 2);
    ctx.fillStyle = theme.isDark ? '#14263d' : '#e8f4fd';
    ctx.fill();
    ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Faint rotating cross-lines so angular turn is easy to track without cluttering vectors
    ctx.strokeStyle = theme.isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(71, 85, 105, 0.14)';
    ctx.lineWidth = 1.1;
    for (const offset of [0, Math.PI / 2]) {
      const a = markAng + offset;
      ctx.beginPath();
      ctx.moveTo(cx - diskR * Math.cos(a), cy - diskR * Math.sin(a));
      ctx.lineTo(cx + diskR * Math.cos(a), cy + diskR * Math.sin(a));
      ctx.stroke();
    }

    // Equal-Δt stroboscopic rim ghosts
    if (showStrobe && tCursor > 0.05) {
      const dtStrobe = 0.25;
      const maxGhosts = 7;
      const firstStep = Math.floor((tCursor - 0.04) / dtStrobe);
      let drawn = 0;
      for (let k = firstStep; k >= 0 && drawn < maxGhosts; k--) {
        const tk = k * dtStrobe;
        const ghostTh = rotAt(params.profile, tk, params).th;
        if (Math.abs(now.th - ghostTh) > Math.PI * 1.92) break;
        const ga = -ghostTh;
        const gx = cx + diskR * Math.cos(ga);
        const gy = cy + diskR * Math.sin(ga);
        const alphaFade = Math.max(0.15, 0.56 - drawn * 0.068);
        ctx.beginPath();
        ctx.arc(gx, gy, 3.6 * s, 0, Math.PI * 2);
        ctx.fillStyle = theme.isDark
          ? `rgba(253, 164, 175, ${alphaFade})`
          : `rgba(185, 28, 28, ${alphaFade})`;
        ctx.fill();
        drawn++;
      }
    }

    // Single clean radius arm from hub to tracked rim dot
    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(rimX, rimY);
    ctx.stroke();

    // Hub axle
    ctx.beginPath();
    ctx.arc(cx, cy, 5.2 * s, 0, Math.PI * 2);
    ctx.fillStyle = theme.ink;
    ctx.fill();
    ctx.restore();

    // Calm top-left unwrapped angle / revolution counter
    const turns = now.th / (Math.PI * 2);
    drawMixedText(
      ctx,
      14,
      14,
      [
        { text: 'θ', italic: true },
        { text: ` = ${now.th.toFixed(1)} rad  (${turns >= 0 ? '+' : ''}${turns.toFixed(2)} rev)`, sans: true },
      ],
      {
        fontSize: Math.round(12 * s),
        color: theme.inkMuted,
        align: 'left',
        baseline: 'top',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    // 2. Smoothly Growing, Non-Jumping Rim Vectors (C^∞ body-frame label orbits)
    const lw = 3.8 * s;
    const fs = Math.round(16 * s);

    // Smooth linear velocity length starting at 0 (scales visibly with both ω and R!)
    const maxVLen = Math.min(88 * s, Math.min(wheelBox.w, wheelBox.h) * 0.27);
    const vRef = Math.max(4.5, wPeak * 1.1);
    const vLen = Math.min(maxVLen * 1.08, (Math.abs(vt) / vRef) * maxVLen);
    const vAngle = markAng - Math.sign(now.w || 1) * (Math.PI / 2);
    const vUx = Math.cos(vAngle);
    const vUy = Math.sin(vAngle);

    // Smooth component acceleration lengths: constant α => constant a_t length; growing ω => growing a_r stopping 30% short of hub!
    const maxAccLen = Math.max(32 * s, diskR * 0.7);
    const mapAcc = (mag: number) =>
      mag <= 0.02 ? 0 : maxAccLen * Math.tanh(Math.pow(mag / 11.5, 0.68));

    const arLen = mapAcc(ar);
    const atLen = mapAcc(Math.abs(at));
    const arAngle = markAng + Math.PI; // inward (-radOut)
    const atSign = Math.abs(at) > 1e-5 ? Math.sign(at) : Math.sign(now.w || 1);
    const atAngle = markAng - atSign * (Math.PI / 2);
    const atUx = Math.cos(atAngle);
    const atUy = Math.sin(atAngle);

    const arVecX = arLen * Math.cos(arAngle);
    const arVecY = arLen * Math.sin(arAngle);
    const atVecX = atLen * atUx;
    const atVecY = atLen * atUy;
    const aNetVecX = arVecX + atVecX;
    const aNetVecY = arVecY + atVecY;
    const aNetLen = Math.hypot(aNetVecX, aNetVecY);
    const aNetAngle = Math.atan2(aNetVecY, aNetVecX);

    // Optional dashed rectangle when acceleration components are revealed
    if (componentsActive && arLen >= 3 && atLen >= 3) {
      ctx.save();
      ctx.strokeStyle = theme.axis;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rimX + arVecX, rimY + arVecY);
      ctx.lineTo(rimX + aNetVecX, rimY + aNetVecY);
      ctx.lineTo(rimX + atVecX, rimY + atVecY);
      ctx.stroke();
      ctx.restore();
    }

    // Velocity vector \vec{v} (strictly tangent; label smoothly outside the rim)
    if (showVel && vLen >= 3) {
      const vColor = resolveColor('var(--color-vel)', true);
      const tipV = drawArrow(ctx, rimX, rimY, vLen, vAngle, vColor, lw, theme.halo);
      drawSmoothLabel(ctx, [{ text: 'v', italic: true, vector: true }], {
        anchorX: tipV.hx,
        anchorY: tipV.hy,
        dirX: vUx,
        dirY: vUy,
        normalX: radOutX,
        normalY: radOutY,
        normalShift: showAcc ? 8 * s : 4 * s,
        gap: 8 * s,
        fontSize: fs,
        color: vColor,
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // Acceleration components \vec{a}_r and \vec{a}_t (optional reveal!)
    if (componentsActive) {
      if (arLen >= 3) {
        const arColor = resolveColor('var(--color-accel-radial)', true);
        drawArrow(ctx, rimX, rimY, arLen, arAngle, arColor, 3.4 * s, theme.halo);
        // Smoothly place \vec{a}_r on the exterior side of the spoke opposite the \vec{a}_t rectangle!
        const midR = Math.min(arLen * 0.62, diskR * 0.54);
        drawSmoothLabel(
          ctx,
          [
            { text: 'a', italic: true, vector: true },
            { text: 'r', italic: true, subscript: true },
          ],
          {
            anchorX: rimX - radOutX * midR,
            anchorY: rimY - radOutY * midR,
            dirX: -atUx,
            dirY: -atUy,
            gap: 8 * s,
            fontSize: Math.round(15 * s),
            color: arColor,
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }

      if (atLen >= 3) {
        const atColor = resolveColor('var(--color-accel-tangential)', true);
        const tipAt = drawArrow(ctx, rimX, rimY, atLen, atAngle, atColor, 3.4 * s, theme.halo);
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
            gap: 8 * s,
            fontSize: Math.round(15 * s),
            color: atColor,
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }
    }

    // Net acceleration \vec{a} (always shown when Acceleration is on, except in pure UCM with components on where \vec{a} == \vec{a}_r)
    if (showAcc && aNetLen >= 3 && !(componentsActive && atLen < 3)) {
      const aColor = resolveColor('var(--color-accel)', true);
      const tipA = drawArrow(ctx, rimX, rimY, aNetLen, aNetAngle, aColor, lw, theme.halo);
      const aUx = Math.cos(aNetAngle);
      const aUy = Math.sin(aNetAngle);
      const inShift = showVel && !componentsActive ? -8 * s : 0;
      drawSmoothLabel(ctx, [{ text: 'a', italic: true, vector: true }], {
        anchorX: tipA.hx,
        anchorY: tipA.hy,
        dirX: componentsActive ? aUx + 0.35 * atUx : aUx,
        dirY: componentsActive ? aUy + 0.35 * atUy : aUy,
        normalX: radOutX,
        normalY: radOutY,
        normalShift: inShift,
        gap: 8 * s,
        fontSize: fs,
        color: aColor,
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // Tracked rim marker drawn crisp on top of vector tails
    ctx.save();
    ctx.fillStyle = theme.isDark ? '#fda4af' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(rimX, rimY, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Subtle divider between wheel pane and stacked graphs pane
    ctx.save();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (sideBySide) {
      ctx.moveTo(graphsBox.x + 0.5, 8);
      ctx.lineTo(graphsBox.x + 0.5, h - 8);
    } else {
      ctx.moveTo(8, graphsBox.y + 0.5);
      ctx.lineTo(width - 8, graphsBox.y + 0.5);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Stacked Graphs on the Right
    const tMax = params.tMax;
    const ths = sampleSeries(0, tMax, 240, (t) => rotAt(params.profile, t, params).th);
    const ws = sampleSeries(0, tMax, 240, (t) => rotAt(params.profile, t, params).w);
    const als = sampleSeries(0, tMax, 240, (t) => rotAt(params.profile, t, params).al);

    const common = {
      tMin: 0,
      tMax,
      tCursor,
      slopeFrom: showSlope ? tLo : undefined,
      slopeTo: showSlope ? tHi : undefined,
      tickCount: 3,
    };

    drawMotionGraph(ctx, { x: graphsBox.x, y: graphsBox.y, w: graphsBox.w, h: graphH1 }, als, {
      ...common,
      yLabel: [{ text: 'α', italic: true }, { text: ' (rad/s²)' }],
      color: 'var(--color-accel)',
      fillFrom: showAreaA ? tLo : undefined,
      fillTo: showAreaA ? tHi : undefined,
      fillColor: theme.isDark ? 'rgba(251, 191, 36, 0.2)' : 'rgba(91, 33, 182, 0.16)',
    });
    drawMotionGraph(ctx, { x: graphsBox.x, y: graphsBox.y + graphH1, w: graphsBox.w, h: graphH2 }, ws, {
      ...common,
      yLabel: [{ text: 'ω', italic: true }, { text: ' (rad/s)' }],
      color: 'var(--color-vel)',
      fillFrom: showAreaW ? tLo : undefined,
      fillTo: showAreaW ? tHi : undefined,
      fillColor: theme.isDark ? 'rgba(110, 231, 183, 0.2)' : 'rgba(4, 120, 87, 0.18)',
    });
    drawMotionGraph(
      ctx,
      { x: graphsBox.x, y: graphsBox.y + graphH1 + graphH2, w: graphsBox.w, h: graphH3 },
      ths,
      {
        ...common,
        yLabel: [{ text: 'θ', italic: true }, { text: ' (rad)' }],
        xLabel: [{ text: 't', italic: true }, { text: ' (s)' }],
        color: 'var(--color-gravity)',
      }
    );
  }, [
    ar,
    at,
    componentsActive,
    fontsReady,
    now,
    params,
    showAcc,
    showAreaA,
    showAreaW,
    showSlope,
    showStrobe,
    showVel,
    stageGen,
    tCursor,
    tHi,
    tLo,
    themeRevision,
    vt,
    wPeak,
  ]);

  const handleNum = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.name as keyof Params;
    const value = Number.parseFloat(e.target.value);
    if (!Number.isFinite(value)) return;
    setParams((p) => sanitizeParams({ ...p, [name]: value }));
  };

  const showConstA = params.profile === 'const-alpha';
  const showConstW = params.profile === 'const-omega';

  const handleVectorViewChange = (nextView: VectorView) => {
    setVectorView(nextView);
    if (nextView !== 'acceleration') {
      setShowComponents(false);
    }
  };

  const handleComponentsToggle = (checked: boolean) => {
    setShowComponents(checked);
    if (checked) {
      // Show acceleration separately when revealing components so \vec{v} never crowds \vec{a}_t
      setVectorView('acceleration');
    }
  };

  return (
    <SimulationLayout
      title="Rotational Kinematics Graphs"
      description="Unwrapped $\theta$, $\omega$, and $\alpha$ versus time beside the rotating wheel, linked to rim velocity $\vec{v}$ and acceleration $\vec{a}$."
      slug="rotational-kinematics"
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
                className={playbackRate === rate ? 'is-active' : undefined}
                aria-pressed={playbackRate === rate}
                onClick={() => setPlaybackRate(rate)}
                title={`Playback rate ${rate}x`}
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
              <InlineMath math={showAcc ? '\\alpha(t),\\,\\vec{a}' : '\\alpha(t)'} />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math={showVel ? '\\omega(t),\\,\\vec{v}' : '\\omega(t)'} />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\theta(t)" />
            </span>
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
              {isUcm ? 'UCM at rim (α = 0)' : 'Non-UCM'}
            </span>
            <span
              style={{
                fontSize: '12.5px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <InlineMath math="t" /> = {tCursor.toFixed(2)} s
            </span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '456px' }}>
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
                cursor: hoverGraph || isDraggingCursor ? 'ew-resize' : 'default',
                touchAction: 'none',
              }}
            />
          </div>

          {showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="\theta" /> = <strong>{now.th.toFixed(2)} rad</strong>,{' '}
                <InlineMath math="\omega" /> = <strong>{now.w.toFixed(2)} rad/s</strong>,{' '}
                <InlineMath math="\alpha" /> = <strong>{now.al.toFixed(2)} rad/s²</strong>
              </span>
              <span>
                Rim: <InlineMath math="v_t" /> = <strong>{vt.toFixed(2)} m/s</strong>,{' '}
                <InlineMath math="|\vec{a}|" /> = <strong>{aTot.toFixed(2)} m/s²</strong> (
                <InlineMath math="a_r" /> = <strong>{ar.toFixed(2)}</strong>,{' '}
                <InlineMath math="a_t" /> = <strong>{at.toFixed(2)}</strong>)
              </span>
              <span style={{ marginLeft: 'auto' }}>
                <InlineMath math="\omega_{\text{avg}}" /> = <strong>{wAvg.toFixed(2)} rad/s</strong>,{' '}
                <InlineMath math="\Delta\theta" /> = <strong>{dTh.toFixed(2)} rad</strong>
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>Fixed-axis rotation obeys the exact angular analogues of 1D translational calculus:</p>
          <BlockMath math="\omega = \frac{\mathrm{d}\theta}{\mathrm{d}t}, \qquad \alpha = \frac{\mathrm{d}\omega}{\mathrm{d}t}, \qquad \Delta\theta = \int_{t_A}^{t_B} \omega\,\mathrm{d}t" />
          <p>
            At rim radius <InlineMath math="R" />, tangential speed and acceleration components are:
          </p>
          <BlockMath math="v_t = \omega R, \qquad a_r = \omega^2 R = \frac{v_t^2}{R}, \qquad a_t = \alpha R" />
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="rk-profile">Profile</label>
            <select
              id="rk-profile"
              value={params.profile}
              onChange={(e) => {
                const profile = normalizeProfile(e.target.value);
                setParams((p) => ({
                  ...p,
                  profile,
                  w0: profile === 'const-omega' && p.profile !== 'const-omega' && p.w0 === 0 ? 2 : p.w0,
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

          <div className="sim-select-group">
            <label htmlFor="rk-vec">Rim vectors</label>
            <select
              id="rk-vec"
              value={vectorView}
              onChange={(e) => handleVectorViewChange(e.target.value as VectorView)}
            >
              <option value="both">Velocity &amp; acceleration</option>
              <option value="velocity">Velocity only (v)</option>
              <option value="acceleration">Acceleration only (a)</option>
              <option value="none">None</option>
            </select>
          </div>

          {showConstW && (
            <ControlRow
              label={
                <>
                  Angular <InlineMath math="\omega_0" /> (rad/s)
                </>
              }
              name="w0"
              min={-8}
              max={8}
              step={0.1}
              value={params.w0}
              onChange={handleNum}
              onReset={() => setParams((p) => ({ ...p, w0: 2 }))}
            />
          )}

          {showConstA && (
            <>
              <ControlRow
                label={
                  <>
                    Initial <InlineMath math="\omega_0" /> (rad/s)
                  </>
                }
                name="w0"
                min={-6}
                max={6}
                step={0.2}
                value={params.w0}
                onChange={handleNum}
                onReset={() => setParams((p) => ({ ...p, w0: DEFAULT.w0 }))}
              />
              <ControlRow
                label={
                  <>
                    Angular <InlineMath math="\alpha" /> (rad/s²)
                  </>
                }
                name="alpha"
                min={-3}
                max={3}
                step={0.1}
                value={params.alpha}
                onChange={handleNum}
                onReset={() => setParams((p) => ({ ...p, alpha: DEFAULT.alpha }))}
              />
            </>
          )}

          <ControlRow
            label={
              <>
                Radius <InlineMath math="R" /> (m)
              </>
            }
            name="R"
            min={0.2}
            max={2}
            step={0.05}
            value={params.R}
            onChange={handleNum}
            onReset={() => setParams((p) => ({ ...p, R: DEFAULT.R }))}
          />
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

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              marginTop: '4px',
              paddingTop: '6px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <ToggleRow
              label={
                <>
                  Components (<InlineMath math="\vec{a}_r, \vec{a}_t" />)
                </>
              }
              checked={componentsActive}
              onChange={handleComponentsToggle}
            />
            <ToggleRow label="Strobe marks" checked={showStrobe} onChange={setShowStrobe} />
            <ToggleRow label="Secant slope" checked={showSlope} onChange={setShowSlope} />
            <ToggleRow label="Area ω–t (Δθ)" checked={showAreaW} onChange={setShowAreaW} />
            <ToggleRow label="Area α–t (Δω)" checked={showAreaA} onChange={setShowAreaA} />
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
      <label htmlFor={`rk-${name}`}>{label}</label>
      <input
        id={`rk-${name}`}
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
  label: React.ReactNode;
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
