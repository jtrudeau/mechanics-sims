import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BlockMath, InlineMath } from 'react-katex';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import {
  createSceneLayout,
  drawCoordinateGrid,
  drawMixedText,
  fitStage,
  getCanvasTheme,
  measureMixedText,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

const G = 9.8;
const MU_FLOOR_ROUGH = 0.12;

type PullTarget = 'bottom' | 'top';

type Params = {
  pullTarget: PullTarget;
  m1: number; // top block [0.5, 10] kg
  m2: number; // bottom block [1, 12] kg
  fApp: number; // rightward pull [0, maxF] N
  muS: number; // interface static [0.1, 1.0]
  muK: number; // interface kinetic [0.05, muS]
  floorRough: boolean;
  showPairs: boolean;
  showValues: boolean;
};

const DEFAULT_PARAMS: Params = {
  pullTarget: 'bottom',
  m1: 2.0,
  m2: 4.0,
  fApp: 15.0,
  muS: 0.4,
  muK: 0.25,
  floorRough: false,
  showPairs: true,
  showValues: false,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function computeMaxPullSlider(m1: number, m2: number, muS: number, floorRough: boolean): number {
  const muF = floorRough ? MU_FLOOR_ROUGH : 0;
  const critBottom = (muF + muS) * (m1 + m2) * G;
  const critTop = muS * m1 * G * (1 + m1 / m2) + muF * (m1 + m2) * G;
  return Math.max(50, Math.ceil((Math.max(critBottom, critTop) * 1.45) / 10) * 10);
}

function sanitizeParams(raw: Partial<Params>, fallback: Params = DEFAULT_PARAMS): Params {
  const pullTarget: PullTarget = raw.pullTarget === 'top' ? 'top' : raw.pullTarget === 'bottom' ? 'bottom' : fallback.pullTarget;
  const m1 = clamp(Number.isFinite(Number(raw.m1)) ? Number(raw.m1) : fallback.m1, 0.5, 10);
  const m2 = clamp(Number.isFinite(Number(raw.m2)) ? Number(raw.m2) : fallback.m2, 1, 12);
  const muS = clamp(Number.isFinite(Number(raw.muS)) ? Number(raw.muS) : fallback.muS, 0.1, 1.0);
  const muKRaw = Number.isFinite(Number(raw.muK)) ? Number(raw.muK) : fallback.muK;
  const muK = clamp(muKRaw, 0.05, muS);
  const floorRough = raw.floorRough !== undefined ? Boolean(raw.floorRough) : fallback.floorRough;
  const maxF = computeMaxPullSlider(m1, m2, muS, floorRough);
  const fApp = clamp(Number.isFinite(Number(raw.fApp)) ? Number(raw.fApp) : fallback.fApp, 0, maxF);
  return {
    pullTarget,
    m1,
    m2,
    fApp,
    muS,
    muK,
    floorRough,
    showPairs: raw.showPairs !== undefined ? Boolean(raw.showPairs) : fallback.showPairs,
    showValues: raw.showValues !== undefined ? Boolean(raw.showValues) : fallback.showValues,
  };
}

export function evalStackedBlocks(p: Params, v1: number, v2: number) {
  const fg1 = p.m1 * G;
  const fg2 = p.m2 * G;
  const fn21 = fg1; // upward normal from m2 on m1
  const fn12 = fg1; // downward normal from m1 on m2 (3rd-law partner of fn21)
  const fnFloor = (p.m1 + p.m2) * G; // upward normal from floor on m2

  const fsMax = p.muS * fn21;
  const fk = p.muK * fn21;
  const muFloor = p.floorRough ? MU_FLOOR_ROUGH : 0;
  const fFloorMax = muFloor * fnFloor;

  const relV = v1 - v2;
  let regime: 'rest' | 'locked' | 'slip';
  let f21 = 0; // signed horizontal friction on m1 from m2 (+ = rightward)
  let f12 = 0; // signed horizontal friction on m2 from m1 (+ = rightward; always -f21)
  let fFloor: number; // signed horizontal friction on m2 from floor (<= 0)
  let a1 = 0;
  let a2 = 0;
  let fCrit: number;

  if (p.pullTarget === 'bottom') {
    fCrit = fFloorMax + (p.m1 + p.m2) * p.muS * G;
    if (v2 <= 0.01 && p.fApp <= fFloorMax + 1e-6) {
      regime = 'rest';
      fFloor = -p.fApp;
    } else if (Math.abs(relV) <= 0.015 && p.fApp <= fCrit + 1e-6) {
      regime = 'locked';
      fFloor = -fFloorMax;
      const aCom = Math.max(0, (p.fApp - fFloorMax) / (p.m1 + p.m2));
      a1 = aCom;
      a2 = aCom;
      f21 = p.m1 * aCom; // rightward traction driving m1 forward
      f12 = -f21;
    } else {
      regime = 'slip';
      fFloor = -fFloorMax;
      f21 = fk; // rightward kinetic friction on m1
      f12 = -fk; // leftward kinetic friction on m2
      a1 = fk / p.m1; // +muK * g > 0 (still rightward in lab frame)
      a2 = Math.max(0, (p.fApp - fFloorMax - fk) / p.m2);
    }
  } else {
    // Pull applied rightward on top block m1
    if (fsMax <= fFloorMax + 1e-6) {
      // Interface slips before m2 can overcome floor static friction
      fCrit = fsMax;
      if (v1 <= 0.01 && p.fApp <= fsMax + 1e-6) {
        regime = 'rest';
        f21 = -p.fApp;
        f12 = p.fApp;
        fFloor = -p.fApp;
      } else {
        regime = 'slip';
        f21 = -fk;
        f12 = fk;
        fFloor = -fk;
        a1 = Math.max(0, (p.fApp - fk) / p.m1);
        a2 = 0;
      }
    } else {
      fCrit = ((p.m1 + p.m2) / p.m2) * (fsMax - fFloorMax) + fFloorMax;
      if (v1 <= 0.01 && p.fApp <= fFloorMax + 1e-6) {
        regime = 'rest';
        f21 = -p.fApp;
        f12 = p.fApp;
        fFloor = -p.fApp;
      } else if (Math.abs(relV) <= 0.015 && p.fApp <= fCrit + 1e-6) {
        regime = 'locked';
        fFloor = -fFloorMax;
        const aCom = Math.max(0, (p.fApp - fFloorMax) / (p.m1 + p.m2));
        a1 = aCom;
        a2 = aCom;
        f12 = fFloorMax + p.m2 * aCom; // rightward static friction dragging m2 forward
        f21 = -f12;
      } else {
        regime = 'slip';
        f21 = -fk;
        f12 = fk;
        a1 = Math.max(0, (p.fApp - fk) / p.m1);
        if (fk > fFloorMax + 1e-6) {
          fFloor = -fFloorMax;
          a2 = (fk - fFloorMax) / p.m2;
        } else {
          fFloor = -fk;
          a2 = 0;
        }
      }
    }
  }

  return {
    fg1,
    fg2,
    fn21,
    fn12,
    fnFloor,
    fsMax,
    fk,
    fFloorMax,
    f21,
    f12,
    fFloor,
    a1,
    a2,
    fCrit,
    regime,
  };
}

export default function StackedBlocks() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageGen = useCanvasStage(canvasRef);
  const trackMaxMRef = useRef(2.8);
  const maxSlipMRef = useRef(0.55);
  const dragGeomRef = useRef({ targetRight: 160, targetCy: 260, pxPerN: 1.5, leftW: 320, maxPull: 60 });
  const draggingForceRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const [, setFontsReady] = useState(false);
  const [themeRev, setThemeRev] = useState(0);

  useEffect(() => {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => setFontsReady(true));
    }
    if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(() => setThemeRev((r) => r + 1));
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
  const [playbackRate, setPlaybackRate] = useState<0.25 | 0.5 | 1>(1);
  const [motion, setMotion] = useState<{
    x1: number;
    x2: number;
    v1: number;
    v2: number;
    t: number;
    strobe: { x1: number; x2: number }[];
    stoppedAtLimit: boolean;
  }>({ x1: 0, x2: 0, v1: 0, v2: 0, t: 0, strobe: [], stoppedAtLimit: false });

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setMotion({ x1: 0, x2: 0, v1: 0, v2: 0, t: 0, strobe: [], stoppedAtLimit: false });
    setParams(sanitizeParams(parseUrlParams(searchParams, params), params));
  }

  const resetMotion = useCallback(() => {
    setMotion({ x1: 0, x2: 0, v1: 0, v2: 0, t: 0, strobe: [], stoppedAtLimit: false });
  }, []);

  const now = useMemo(
    () => evalStackedBlocks(params, motion.v1, motion.v2),
    [params, motion.v1, motion.v2]
  );

  const physicsStep = useCallback(
    (rawDt: number) => {
      const dt = rawDt * playbackRate;
      if (dt <= 0) return;
      setMotion((prev) => {
        if (prev.stoppedAtLimit) return prev;
        const ev = evalStackedBlocks(params, prev.v1, prev.v2);
        if (ev.regime === 'rest' && prev.v1 <= 0.005 && prev.v2 <= 0.005) {
          return prev;
        }

        const v1Next = Math.max(0, prev.v1 + ev.a1 * dt);
        const v2Next = Math.max(0, prev.v2 + ev.a2 * dt);
        const x1Next = prev.x1 + prev.v1 * dt + 0.5 * ev.a1 * dt * dt;
        const x2Next = prev.x2 + prev.v2 * dt + 0.5 * ev.a2 * dt * dt;
        const tNext = prev.t + dt;
        let strobe = prev.strobe;
        if (Math.floor(tNext / 0.2) > Math.floor(prev.t / 0.2)) {
          strobe = [...prev.strobe.slice(-12), { x1: x1Next, x2: x2Next }];
        }

        const maxTrack = trackMaxMRef.current;
        const maxSlip = maxSlipMRef.current;

        if (Math.max(x1Next, x2Next) >= maxTrack || Math.abs(x1Next - x2Next) >= maxSlip) {
          return {
            x1: x1Next,
            x2: x2Next,
            v1: 0,
            v2: 0,
            t: tNext,
            strobe,
            stoppedAtLimit: true,
          };
        }

        return {
          x1: x1Next,
          x2: x2Next,
          v1: v1Next,
          v2: v2Next,
          t: tNext,
          strobe,
          stoppedAtLimit: false,
        };
      });
    },
    [params, playbackRate]
  );

  const { isRunning, toggle, pause, reset, stepForward, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: resetMotion,
    fixedDt: 1 / 120,
  });

  useEffect(() => {
    if (motion.stoppedAtLimit && isRunning) pause();
  }, [motion.stoppedAtLimit, isRunning, pause]);

  const applyPullFromPointer = useCallback((clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const gRef = dragGeomRef.current;
    const dx = Math.max(0, px - gRef.targetRight);
    const nextF = Math.round(clamp(dx / Math.max(0.5, gRef.pxPerN), 0, gRef.maxPull));
    setParams((prev) => sanitizeParams({ ...prev, fApp: nextF }, prev));
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const gRef = dragGeomRef.current;
      if (px > gRef.leftW || px < gRef.targetRight - 28 || Math.abs(py - gRef.targetCy) > 54) return;
      pause();
      resetMotion();
      draggingForceRef.current = true;
      setIsDragging(true);
      canvas.setPointerCapture(e.pointerId);
      applyPullFromPointer(e.clientX);
    },
    [applyPullFromPointer, pause, resetMotion]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!draggingForceRef.current) return;
      applyPullFromPointer(e.clientX);
    },
    [applyPullFromPointer]
  );

  const clearDrag = useCallback(() => {
    draggingForceRef.current = false;
    setIsDragging(false);
  }, []);

  const handlePlayToggle = () => {
    if (!isRunning && motion.stoppedAtLimit) {
      resetMotion();
      start();
      return;
    }
    toggle();
  };

  const updateParam = <K extends keyof Params>(key: K, val: Params[K]) => {
    if (key !== 'showPairs' && key !== 'showValues') {
      resetMotion();
    }
    setParams((prev) => sanitizeParams({ ...prev, [key]: val }, prev));
  };

  const handleApplyChallenge = useCallback(
    (setup: Record<string, unknown>) => {
      pause();
      resetMotion();
      setParams((prev) => sanitizeParams(setup as Partial<Params>, prev));
    },
    [pause, resetMotion]
  );

  const maxPullSlider = useMemo(
    () => computeMaxPullSlider(params.m1, params.m2, params.muS, params.floorRough),
    [params.m1, params.m2, params.muS, params.floorRough]
  );

  // Draw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w, h, s } = fitStage(canvas, 430);
    if (w <= 0 || h <= 0) return;

    const theme = getCanvasTheme();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, w, h);

    const sideBySide = w >= 460;
    const leftW = sideBySide ? Math.round(w * 0.51) : w;
    const leftH = sideBySide ? h : Math.round(h * 0.48);
    const rightX = sideBySide ? leftW : 0;
    const rightY = sideBySide ? 0 : leftH;
    const rightW = sideBySide ? w - leftW : w;
    const rightH = sideBySide ? h : h - leftH;

    // 1. Left Pane: Physical Moving Stack, Seam Fiducial, & Lab-Frame Kinematics
    drawCoordinateGrid(ctx, leftW, leftH, {
      gridSize: 28,
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    ctx.strokeStyle = theme.badgeBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (sideBySide) {
      ctx.moveTo(leftW + 0.5, 0);
      ctx.lineTo(leftW + 0.5, h);
    } else {
      ctx.moveTo(0, leftH + 0.5);
      ctx.lineTo(w, leftH + 0.5);
    }
    ctx.stroke();

    // Status Plate (top-right of left pane)
    const plateSegs =
      now.regime === 'rest'
        ? [{ text: 'At rest (static)', sans: true }]
        : now.regime === 'locked'
          ? [
              { text: 'Locked together: ', sans: true },
              { text: 'a', italic: true },
              { text: '1', subscript: true },
              { text: ' = ' },
              { text: 'a', italic: true },
              { text: '2', subscript: true },
            ]
          : [
              { text: 'Relative slip: ', sans: true },
              { text: '|f', italic: true },
              { text: '21', subscript: true },
              { text: '| = f', italic: true },
              { text: 'k', subscript: true, italic: true },
            ];

    const plateFont = Math.round(11.5 * s);
    const plateH = Math.round(22 * s);
    const plateW = measureMixedText(ctx, plateSegs, plateFont).width + Math.round(16 * s);
    const plateX = leftW - plateW - 10;
    const plateY = 10;

    ctx.save();
    const isSlip = now.regime === 'slip';
    ctx.fillStyle = isSlip
      ? theme.isDark
        ? 'rgba(245, 158, 11, 0.2)'
        : '#fef3c7'
      : theme.isDark
        ? 'rgba(16, 185, 129, 0.18)'
        : '#dcfce7';
    ctx.strokeStyle = isSlip
      ? theme.isDark
        ? 'rgba(251, 191, 36, 0.45)'
        : '#fcd34d'
      : theme.isDark
        ? 'rgba(74, 222, 128, 0.45)'
        : '#86efac';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(plateX, plateY, plateW, plateH, 2);
    ctx.fill();
    ctx.stroke();
    drawMixedText(ctx, plateX + plateW / 2, plateY + plateH / 2, plateSegs, {
      fontSize: plateFont,
      color: isSlip ? (theme.isDark ? '#fcd34d' : '#92400e') : theme.isDark ? '#86efac' : '#166534',
      align: 'center',
      baseline: 'middle',
    });
    ctx.restore();

    drawMixedText(ctx, 12, 10 + plateH / 2, [{ text: 'Lab frame', sans: true }], {
      fontSize: Math.round(11.5 * s),
      color: theme.inkMuted,
      align: 'left',
      baseline: 'middle',
    });

    // Floor & Ruler
    const floorY = Math.round(leftH * 0.72);
    const marginX = Math.round(24 * s);
    const trackLeft = marginX;
    const trackRight = leftW - marginX;
    const trackW = Math.max(90, trackRight - trackLeft);

    ctx.save();
    ctx.fillStyle = theme.surfaceFill;
    ctx.fillRect(trackLeft - 8, floorY, trackW + 16, Math.round(11 * s));
    ctx.strokeStyle = theme.hatch;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const hatchSpacing = params.floorRough ? 8 : 16;
    for (let hx = trackLeft - 4; hx <= trackRight + 8; hx += hatchSpacing) {
      ctx.moveTo(hx, floorY + 1);
      ctx.lineTo(hx - 6, floorY + Math.round(11 * s));
    }
    ctx.stroke();
    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(trackLeft - 8, floorY);
    ctx.lineTo(trackRight + 8, floorY);
    ctx.stroke();

    // Lab ruler below floor
    const b2W = Math.round((78 + Math.sqrt(params.m2) * 8) * s);
    const b2H = Math.round(32 * s);
    const b1W = Math.round(Math.min(b2W * 0.68, (50 + Math.sqrt(params.m1) * 6) * s));
    const b1H = Math.round(26 * s);

    const startCx = trackLeft + b2W * 0.5 + 14 * s;
    const maxShiftPx = Math.max(40, trackRight - 46 * s - (startCx + b2W * 0.5));
    const pxPerM = 46 * s;
    trackMaxMRef.current = Math.max(1.2, maxShiftPx / pxPerM);
    maxSlipMRef.current = Math.max(0.25, (b2W - b1W) * 0.48 / pxPerM);

    const rulerY = floorY + Math.round(24 * s);
    ctx.strokeStyle = theme.zeroLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(startCx, rulerY);
    ctx.lineTo(trackRight - 10, rulerY);
    ctx.stroke();

    const maxTickM = Math.floor((trackRight - 14 - startCx) / pxPerM);
    for (let mTick = 0; mTick <= maxTickM; mTick++) {
      const tx = startCx + mTick * pxPerM;
      ctx.strokeStyle = theme.axis;
      ctx.beginPath();
      ctx.moveTo(tx, rulerY - 3.5);
      ctx.lineTo(tx, rulerY + 3.5);
      ctx.stroke();
      drawMixedText(ctx, tx, rulerY + 6, [{ text: `${mTick} m` }], {
        fontSize: Math.round(10 * s),
        color: theme.inkMuted,
        align: 'center',
        baseline: 'top',
      });
    }
    ctx.restore();

    // Lab-frame initial position reference line (x = 0) so lab-frame motion is unmistakable
    if (motion.x1 > 0.015 || motion.x2 > 0.015) {
      ctx.save();
      ctx.strokeStyle = theme.zeroLine;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(startCx, floorY - b2H - b1H - 18 * s);
      ctx.lineTo(startCx, rulerY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Physical Block Positions
    const cx2 = startCx + motion.x2 * pxPerM;
    const cx1 = startCx + motion.x1 * pxPerM;
    const b2Left = cx2 - b2W / 2;
    const b2Top = floorY - b2H - 1.5;
    const b1Left = cx1 - b1W / 2;
    const b1Top = b2Top - b1H - 1;

    const col1Border = theme.isDark ? '#38bdf8' : '#0284c7';
    const col2Border = theme.isDark ? '#f472b6' : '#be185d';

    // Live lab-frame center markers on the meter ruler (proves both move right even during slip)
    if (motion.x1 > 0.015 || motion.x2 > 0.015) {
      ctx.save();
      ctx.fillStyle = col1Border;
      ctx.beginPath();
      ctx.arc(cx1, rulerY, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col2Border;
      ctx.beginPath();
      ctx.arc(cx2, rulerY, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Equal-Δt stroboscopic dots along the lab-frame track (blue for m1, rose for m2)
    if (motion.strobe.length > 0) {
      ctx.save();
      for (const pt of motion.strobe) {
        ctx.fillStyle = col1Border;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.arc(startCx + pt.x1 * pxPerM, b1Top - 5 * s, 2.3 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col2Border;
        ctx.beginPath();
        ctx.arc(startCx + pt.x2 * pxPerM, floorY - 4 * s, 2.3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Bottom Block m2
    ctx.save();
    ctx.fillStyle = theme.isDark ? '#4a1d35' : '#fce7f3';
    ctx.strokeStyle = col2Border;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(b2Left, b2Top, b2W, b2H, 2);
    ctx.fill();
    ctx.stroke();
    drawMixedText(
      ctx,
      cx2,
      b2Top + b2H / 2,
      [
        { text: 'm', italic: true },
        { text: '2', subscript: true },
      ],
      {
        fontSize: Math.round(16 * s),
        color: theme.isDark ? '#fce7f3' : '#9d174d',
        align: 'center',
        baseline: 'middle',
      }
    );

    // Top Block m1
    ctx.fillStyle = theme.isDark ? '#173654' : '#e0f2fe';
    ctx.strokeStyle = col1Border;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(b1Left, b1Top, b1W, b1H, 2);
    ctx.fill();
    ctx.stroke();
    drawMixedText(
      ctx,
      cx1,
      b1Top + b1H / 2,
      [
        { text: 'm', italic: true },
        { text: '1', subscript: true },
      ],
      {
        fontSize: Math.round(15.5 * s),
        color: theme.isDark ? '#e0f2fe' : '#0369a1',
        align: 'center',
        baseline: 'middle',
      }
    );

    // Seam Alignment Fiducial Ticks (shows zero slip vs relative slip immediately)
    const fidCol = isSlip ? (theme.isDark ? '#fbbf24' : '#d97706') : theme.inkMuted;
    ctx.strokeStyle = fidCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx1 - b1W * 0.34, b1Top + b1H - 6 * s);
    ctx.lineTo(cx1 - b1W * 0.34, b1Top + b1H);
    ctx.moveTo(cx2 - b1W * 0.34, b2Top);
    ctx.lineTo(cx2 - b1W * 0.34, b2Top + 6 * s);
    ctx.stroke();
    ctx.restore();

    const leftScene = createSceneLayout(leftW, leftH, Math.round(8 * s));
    leftScene.addBox(b2Left, b2Top, b2W, b2H, 4 * s);
    leftScene.addBox(b1Left, b1Top, b1W, b1H, 4 * s);
    leftScene.addBox(plateX - 4, plateY - 2, plateW + 8, plateH + 4, 2);

    const lw = 3.6 * s;
    const fs = Math.round(14 * s);

    // External F_app on Physical Stack
    const targetRight = params.pullTarget === 'bottom' ? b2Left + b2W : b1Left + b1W;
    const targetCy = params.pullTarget === 'bottom' ? b2Top + b2H / 2 : b1Top + b1H / 2;
    dragGeomRef.current = {
      targetRight,
      targetCy,
      pxPerN: Math.max(0.8, (52 * s) / Math.max(maxPullSlider, 40)),
      leftW,
      maxPull: maxPullSlider,
    };

    if (params.fApp > 0.15) {
      const appCap = Math.max(20 * s, leftW - targetRight - 18 * s);
      const appLen = Math.min(appCap, clamp((18 + (params.fApp / Math.max(maxPullSlider, 40)) * 52) * s, 20 * s, 60 * s));
      leftScene.drawVectorWithLabel(ctx, {
        x: targetRight,
        y: targetCy,
        len: appLen,
        angle: 0,
        color: 'var(--color-force-app)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'app', subscript: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 8 * s,
        minReach: 20 * s,
        preferredSide: -1,
      });
    }

    // Upper Kinematic Lane: Lab-Frame Accelerations \vec{a}_1 and \vec{a}_2
    const aScale = (aVal: number) => clamp((16 + aVal * 5.2) * s, 18 * s, 56 * s);
    if (now.a1 > 0.03) {
      const yA1 = Math.round(58 * s);
      const cap1 = Math.max(18 * s, leftW - cx1 - 22 * s);
      leftScene.drawVectorWithLabel(ctx, {
        x: cx1,
        y: yA1,
        len: Math.min(aScale(now.a1), cap1),
        angle: 0,
        color: 'var(--color-accel)',
        label: [
          { text: 'a', italic: true, vector: true },
          { text: '1', subscript: true },
        ],
        lineWidth: lw * 0.85,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: -1,
      });
    }
    if (now.a2 > 0.03) {
      const yA2 = Math.round(84 * s);
      const cap2 = Math.max(18 * s, leftW - cx2 - 22 * s);
      leftScene.drawVectorWithLabel(ctx, {
        x: cx2,
        y: yA2,
        len: Math.min(aScale(now.a2), cap2),
        angle: 0,
        color: 'var(--color-accel)',
        label: [
          { text: 'a', italic: true, vector: true },
          { text: '2', subscript: true },
        ],
        lineWidth: lw * 0.85,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: 1,
      });
    }

    // 2. Right Pane: Exploded Isolated Free-Body Diagrams (m1 top bay, m2 bottom bay)
    ctx.save();
    ctx.fillStyle = theme.isDark ? '#0e1522' : '#f8fafc';
    ctx.fillRect(rightX + 1, rightY, rightW - 1, rightH);

    const midBayY = rightY + Math.round(rightH * 0.45);
    ctx.strokeStyle = theme.zeroLine;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(rightX + 12, midBayY + 0.5);
    ctx.lineTo(rightX + rightW - 12, midBayY + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pair Legend Pill on Divider when showPairs is active
    if (params.showPairs) {
      const pairSegs = [
        { text: 'Pairs: ', sans: true },
        { text: '① ', sans: true },
        { text: '|F', italic: true },
        { text: 'N,21', subscript: true },
        { text: '| = |F', italic: true },
        { text: 'N,12', subscript: true },
        { text: '|  ·  ② ', sans: true },
        { text: '|f', italic: true },
        { text: '21', subscript: true },
        { text: '| = |f', italic: true },
        { text: '12', subscript: true },
        { text: '|' },
      ];
      const pFont = Math.round(10.5 * s);
      const pW = measureMixedText(ctx, pairSegs, pFont).width + Math.round(14 * s);
      const pH = Math.round(19 * s);
      const pX = rightX + (rightW - pW) / 2;
      const pY = midBayY - pH / 2;

      ctx.fillStyle = theme.isDark ? '#172133' : '#ffffff';
      ctx.strokeStyle = theme.badgeBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pX, pY, pW, pH, 2);
      ctx.fill();
      ctx.stroke();
      drawMixedText(ctx, pX + pW / 2, pY + pH / 2, pairSegs, {
        fontSize: pFont,
        color: theme.inkMuted,
        align: 'center',
        baseline: 'middle',
      });
    }

    // Bay Headers
    drawMixedText(
      ctx,
      rightX + 12,
      rightY + Math.round(16 * s),
      [
        { text: 'Isolated FBD: ', sans: true },
        { text: 'm', italic: true },
        { text: '1', subscript: true },
        { text: ' (top)', sans: true },
      ],
      { fontSize: Math.round(11.5 * s), color: theme.inkMuted, align: 'left', baseline: 'middle' }
    );
    drawMixedText(
      ctx,
      rightX + 12,
      midBayY + Math.round(20 * s),
      [
        { text: 'Isolated FBD: ', sans: true },
        { text: 'm', italic: true },
        { text: '2', subscript: true },
        { text: ' (bottom)', sans: true },
      ],
      { fontSize: Math.round(11.5 * s), color: theme.inkMuted, align: 'left', baseline: 'middle' }
    );
    ctx.restore();

    const rightScene = createSceneLayout(w, h, Math.round(8 * s));
    rightScene.addBox(rightX, rightY, Math.min(rightW, 152 * s), 26 * s, 2);
    rightScene.addBox(rightX, midBayY - 12 * s, rightW, 38 * s, 2);

    const fbdCx = rightX + Math.round(rightW * 0.5);
    const topCy = rightY + Math.round((midBayY - rightY) * 0.52);
    const botCy = midBayY + Math.round((rightY + rightH - midBayY) * 0.53);

    const fbd1W = Math.round(46 * s);
    const fbd1H = Math.round(22 * s);
    const fbd2W = Math.round(62 * s);
    const fbd2H = Math.round(24 * s);

    // Draw Isolated Block m1
    ctx.save();
    ctx.fillStyle = theme.isDark ? '#173654' : '#e0f2fe';
    ctx.strokeStyle = col1Border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(fbdCx - fbd1W / 2, topCy - fbd1H / 2, fbd1W, fbd1H, 2);
    ctx.fill();
    ctx.stroke();
    drawMixedText(
      ctx,
      fbdCx,
      topCy,
      [
        { text: 'm', italic: true },
        { text: '1', subscript: true },
      ],
      {
        fontSize: Math.round(14 * s),
        color: theme.isDark ? '#e0f2fe' : '#0369a1',
        align: 'center',
        baseline: 'middle',
      }
    );

    // Draw Isolated Block m2
    ctx.fillStyle = theme.isDark ? '#4a1d35' : '#fce7f3';
    ctx.strokeStyle = col2Border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(fbdCx - fbd2W / 2, botCy - fbd2H / 2, fbd2W, fbd2H, 2);
    ctx.fill();
    ctx.stroke();
    drawMixedText(
      ctx,
      fbdCx,
      botCy,
      [
        { text: 'm', italic: true },
        { text: '2', subscript: true },
      ],
      {
        fontSize: Math.round(14 * s),
        color: theme.isDark ? '#fce7f3' : '#9d174d',
        align: 'center',
        baseline: 'middle',
      }
    );
    ctx.restore();

    rightScene.addBox(fbdCx - fbd1W / 2, topCy - fbd1H / 2, fbd1W, fbd1H, 4 * s);
    rightScene.addBox(fbdCx - fbd2W / 2, botCy - fbd2H / 2, fbd2W, fbd2H, 4 * s);

    // Force Vector Scaling inside Exploded FBDs
    const fbdFs = Math.round(13.5 * s);
    const fbdLw = 3.4 * s;
    const fbdHalo = theme.isDark ? '#0e1522' : '#f8fafc';
    const vertCapTop = Math.max(20 * s, Math.min(topCy - rightY - 30 * s, midBayY - topCy - 30 * s, 42 * s));
    const vertCapBotUp = Math.max(22 * s, Math.min(botCy - midBayY - 34 * s, 48 * s));
    const vertCapBotDn = Math.max(20 * s, Math.min(rightY + rightH - botCy - 30 * s, 42 * s));
    const horizCap = Math.max(20 * s, Math.min(rightW * 0.34, 58 * s));

    const vRef = Math.max(now.fnFloor, 40);
    const vLen = (F: number, cap: number) =>
      F <= 0.1 ? 0 : Math.min(cap, 18 * s + (34 * s * F) / vRef);

    const hRef = Math.max(params.fApp, Math.abs(now.f21), now.fsMax, 18);
    const hLen = (F: number) =>
      Math.abs(F) <= 0.12 ? 0 : Math.min(horizCap, 18 * s + (42 * s * Math.abs(F)) / hRef);

    const pairNormalColor = params.showPairs
      ? theme.isDark
        ? '#2dd4bf'
        : '#0d9488'
      : 'var(--color-normal)';
    const pairFricColor = params.showPairs
      ? theme.isDark
        ? '#fda4af'
        : '#be123c'
      : 'var(--color-friction)';

    // --- Upper FBD (m1) ---
    // F_{N,21} upward
    rightScene.drawVectorWithLabel(ctx, {
      x: fbdCx,
      y: topCy - fbd1H / 2,
      len: vLen(now.fn21, vertCapTop),
      angle: -Math.PI / 2,
      color: pairNormalColor,
      label: [
        ...(params.showPairs ? [{ text: '① ', sans: true }] : []),
        { text: 'F', italic: true, vector: true },
        { text: 'N,21', subscript: true },
      ],
      lineWidth: fbdLw,
      fontSize: fbdFs,
      halo: fbdHalo,
      adaptDark: true,
      gap: 7 * s,
      minReach: 18 * s,
      preferredSide: -1,
    });

    // F_{g,1} downward
    rightScene.drawVectorWithLabel(ctx, {
      x: fbdCx,
      y: topCy + fbd1H / 2,
      len: vLen(now.fg1, vertCapTop),
      angle: Math.PI / 2,
      color: 'var(--color-gravity)',
      label: [
        { text: 'F', italic: true, vector: true },
        { text: 'g,1', subscript: true },
      ],
      lineWidth: fbdLw,
      fontSize: fbdFs,
      halo: fbdHalo,
      adaptDark: true,
      gap: 7 * s,
      minReach: 18 * s,
      preferredSide: 1,
    });

    // Horizontal forces on m1: f_{21} and (if pullTarget === 'top') F_app
    if (Math.abs(now.f21) > 0.12) {
      const rightDir = now.f21 > 0;
      rightScene.drawVectorWithLabel(ctx, {
        x: rightDir ? fbdCx + fbd1W / 2 : fbdCx - fbd1W / 2,
        y: topCy + 3 * s,
        len: hLen(now.f21),
        angle: rightDir ? 0 : Math.PI,
        color: pairFricColor,
        label: [
          ...(params.showPairs ? [{ text: '② ', sans: true }] : []),
          { text: 'f', italic: true, vector: true },
          { text: '21', subscript: true },
        ],
        lineWidth: fbdLw,
        fontSize: fbdFs,
        halo: fbdHalo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: rightDir ? 1 : -1,
      });
    }
    if (params.pullTarget === 'top' && params.fApp > 0.12) {
      rightScene.drawVectorWithLabel(ctx, {
        x: fbdCx + fbd1W / 2,
        y: topCy - 3 * s,
        len: hLen(params.fApp),
        angle: 0,
        color: 'var(--color-force-app)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'app', subscript: true },
        ],
        lineWidth: fbdLw,
        fontSize: fbdFs,
        halo: fbdHalo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: -1,
      });
    }

    // --- Lower FBD (m2) ---
    // F_{N,floor} upward
    rightScene.drawVectorWithLabel(ctx, {
      x: fbdCx,
      y: botCy - fbd2H / 2,
      len: vLen(now.fnFloor, vertCapBotUp),
      angle: -Math.PI / 2,
      color: 'var(--color-normal)',
      label: [
        { text: 'F', italic: true, vector: true },
        { text: 'N,fl', subscript: true },
      ],
      lineWidth: fbdLw,
      fontSize: fbdFs,
      halo: fbdHalo,
      adaptDark: true,
      gap: 7 * s,
      minReach: 18 * s,
      preferredSide: -1,
    });

    // Two separated downward pins on m2: F_{g,2} (left pin, label left) & F_{N,12} (right pin, label right)
    rightScene.drawVectorWithLabel(ctx, {
      x: fbdCx - 14 * s,
      y: botCy + fbd2H / 2,
      len: vLen(now.fg2, vertCapBotDn),
      angle: Math.PI / 2,
      color: 'var(--color-gravity)',
      label: [
        { text: 'F', italic: true, vector: true },
        { text: 'g,2', subscript: true },
      ],
      lineWidth: fbdLw,
      fontSize: fbdFs,
      halo: fbdHalo,
      adaptDark: true,
      gap: 7 * s,
      minReach: 18 * s,
      preferredSide: 1, // left flank
    });

    rightScene.drawVectorWithLabel(ctx, {
      x: fbdCx + 14 * s,
      y: botCy + fbd2H / 2,
      len: vLen(now.fn12, vertCapBotDn),
      angle: Math.PI / 2,
      color: pairNormalColor,
      label: [
        ...(params.showPairs ? [{ text: '① ', sans: true }] : []),
        { text: 'F', italic: true, vector: true },
        { text: 'N,12', subscript: true },
      ],
      lineWidth: fbdLw,
      fontSize: fbdFs,
      halo: fbdHalo,
      adaptDark: true,
      gap: 7 * s,
      minReach: 18 * s,
      preferredSide: -1, // right flank
    });

    // Horizontal forces on m2: f_{12}, optional f_{floor}, and (if pullTarget === 'bottom') F_app
    if (Math.abs(now.f12) > 0.12) {
      const rightDir = now.f12 > 0;
      rightScene.drawVectorWithLabel(ctx, {
        x: rightDir ? fbdCx + fbd2W / 2 : fbdCx - fbd2W / 2,
        y: botCy - 5 * s,
        len: hLen(now.f12),
        angle: rightDir ? 0 : Math.PI,
        color: pairFricColor,
        label: [
          ...(params.showPairs ? [{ text: '② ', sans: true }] : []),
          { text: 'f', italic: true, vector: true },
          { text: '12', subscript: true },
        ],
        lineWidth: fbdLw,
        fontSize: fbdFs,
        halo: fbdHalo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: rightDir ? -1 : 1,
      });
    }

    if (Math.abs(now.fFloor) > 0.12) {
      rightScene.drawVectorWithLabel(ctx, {
        x: fbdCx - fbd2W / 2,
        y: botCy + 7 * s,
        len: hLen(now.fFloor),
        angle: Math.PI,
        color: 'var(--color-friction)',
        label: [
          { text: 'f', italic: true, vector: true },
          { text: 'fl', subscript: true },
        ],
        lineWidth: fbdLw * 0.9,
        fontSize: fbdFs,
        halo: fbdHalo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: -1,
      });
    }

    if (params.pullTarget === 'bottom' && params.fApp > 0.12) {
      rightScene.drawVectorWithLabel(ctx, {
        x: fbdCx + fbd2W / 2,
        y: botCy,
        len: hLen(params.fApp),
        angle: 0,
        color: 'var(--color-force-app)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'app', subscript: true },
        ],
        lineWidth: fbdLw,
        fontSize: fbdFs,
        halo: fbdHalo,
        adaptDark: true,
        gap: 7 * s,
        minReach: 18 * s,
        preferredSide: -1,
      });
    }
  }, [stageGen, params, motion, now, maxPullSlider, themeRev]);

  const canvasContent = (
    <>
      <div className="sim-canvas-legend">
        <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_{\mathrm{app}}" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-friction)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{f}_{21}, \vec{f}_{12}" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_{N,21}, \vec{F}_{N,12}, \vec{F}_{N,\mathrm{fl}}" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_{g,1}, \vec{F}_{g,2}" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{a}_1, \vec{a}_2" />
        </span>
        <span className="text-muted" style={{ marginLeft: 'auto', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
          Drag <InlineMath math="\vec{F}_{\mathrm{app}}" /> · <InlineMath math="F_{\mathrm{crit}}" /> = {now.fCrit.toFixed(1)} N
        </span>
      </div>

      <div className="sim-stage" style={{ '--sim-stage-h': '440px' } as React.CSSProperties}>
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={clearDrag}
          onPointerCancel={clearDrag}
          onLostPointerCapture={clearDrag}
          aria-label="Stacked blocks motion and exploded free-body diagrams showing normal and friction third-law pairs"
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            cursor: isDragging ? 'grabbing' : 'ew-resize',
            touchAction: 'none',
          }}
        />
      </div>

      {params.showValues && (
        <div className="sim-canvas-footer">
          <span>
            <InlineMath math="F_{N,21}" /> = <strong>{now.fn21.toFixed(1)} N</strong>
          </span>
          <span>
            <InlineMath math="F_{N,\mathrm{fl}}" /> = <strong>{now.fnFloor.toFixed(1)} N</strong>
          </span>
          <span>
            <InlineMath math="f_{21}" /> = <strong>{now.f21 >= 0 ? '+' : ''}{now.f21.toFixed(2)} N</strong>
          </span>
          <span>
            <InlineMath math="f_{s,\max}" /> = <strong>{now.fsMax.toFixed(2)} N</strong>
          </span>
          <span>
            <InlineMath math="a_1" /> = <strong>+{now.a1.toFixed(2)} m/s²</strong>
          </span>
          <span>
            <InlineMath math="a_2" /> = <strong>+{now.a2.toFixed(2)} m/s²</strong>
          </span>
          <span
            className={`sim-regime-badge ${
              now.regime === 'locked' ? 'is-static' : now.regime === 'slip' ? 'is-kinetic' : 'is-ideal'
            }`}
          >
            {now.regime === 'locked' ? 'Locked' : now.regime === 'slip' ? 'Slipping' : 'At rest'}
          </span>
        </div>
      )}
    </>
  );

  const controlsContent = (
    <div>
      <div className="sim-select-group">
        <label htmlFor="stacked-pull-target">Pull applied to</label>
        <select
          id="stacked-pull-target"
          value={params.pullTarget}
          onChange={(e) => updateParam('pullTarget', e.target.value as PullTarget)}
        >
          <option value="bottom">Bottom block m₂</option>
          <option value="top">Top block m₁</option>
        </select>
      </div>

      <SliderRow
        id="sb-m1"
        name="m1"
        label={<>Top mass <InlineMath math="m_1" /> (kg)</>}
        value={params.m1}
        min={0.5}
        max={10}
        step={0.5}
        onChange={(v) => updateParam('m1', v)}
        onReset={() => updateParam('m1', DEFAULT_PARAMS.m1)}
      />
      <SliderRow
        id="sb-m2"
        name="m2"
        label={<>Bottom mass <InlineMath math="m_2" /> (kg)</>}
        value={params.m2}
        min={1}
        max={12}
        step={0.5}
        onChange={(v) => updateParam('m2', v)}
        onReset={() => updateParam('m2', DEFAULT_PARAMS.m2)}
      />
      <SliderRow
        id="sb-fapp"
        name="fApp"
        label={<>Applied pull <InlineMath math="F_{\mathrm{app}}" /> (N)</>}
        value={params.fApp}
        min={0}
        max={maxPullSlider}
        step={1}
        onChange={(v) => updateParam('fApp', v)}
        onReset={() => updateParam('fApp', DEFAULT_PARAMS.fApp)}
      />
      <SliderRow
        id="sb-mus"
        name="muS"
        label={<>Interface <InlineMath math="\mu_s" /></>}
        value={params.muS}
        min={0.1}
        max={1.0}
        step={0.05}
        onChange={(v) => updateParam('muS', v)}
        onReset={() => updateParam('muS', DEFAULT_PARAMS.muS)}
      />
      <SliderRow
        id="sb-muk"
        name="muK"
        label={<>Interface <InlineMath math="\mu_k" /></>}
        value={params.muK}
        min={0.05}
        max={Math.max(0.05, params.muS)}
        step={0.05}
        onChange={(v) => updateParam('muK', v)}
        onReset={() => updateParam('muK', Math.min(DEFAULT_PARAMS.muK, params.muS))}
      />

      <div style={{ marginTop: 6 }}>
        <label className="sim-toggle-row">
          <input
            type="checkbox"
            checked={params.floorRough}
            onChange={(e) => updateParam('floorRough', e.target.checked)}
          />
          <span>Rough floor (<InlineMath math="\mu_f = 0.12" />)</span>
        </label>
        <label className="sim-toggle-row">
          <input
            type="checkbox"
            checked={params.showPairs}
            onChange={(e) => updateParam('showPairs', e.target.checked)}
          />
          <span>3rd-law pairs</span>
        </label>
        <label className="sim-toggle-row">
          <input
            type="checkbox"
            checked={params.showValues}
            onChange={(e) => updateParam('showValues', e.target.checked)}
          />
          <span>Show values</span>
        </label>
      </div>
    </div>
  );

  const theoryContent = (
    <div className="textbook-font" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
      <p style={{ margin: 0 }}>
        Two action–reaction pairs act at the <InlineMath math="m_1/m_2" /> contact surface—normal forces <InlineMath math="\vec{F}_{N,21} = -\vec{F}_{N,12}" /> (<InlineMath math="|\vec{F}_{N,21}| = m_1 g" />) and friction <InlineMath math="\vec{f}_{21} = -\vec{f}_{12}" />:
      </p>
      <BlockMath math="F_{N,\mathrm{fl}} = F_{g,2} + F_{N,12} = (m_1 + m_2)g, \qquad f_{s,\max} = \mu_s m_1 g, \qquad f_k = \mu_k m_1 g" />
      <BlockMath math="\begin{aligned} \text{Locked (pulling }m_2\text{, smooth floor):}\quad & a_1 = a_2 = \frac{F_{\mathrm{app}}}{m_1+m_2}, \quad F_{\mathrm{crit}} = (m_1+m_2)\mu_s g \\ \text{Slipping }(F_{\mathrm{app}} > F_{\mathrm{crit}}):\quad & a_1 = +\mu_k g, \quad a_2 = \frac{F_{\mathrm{app}}-\mu_k m_1 g}{m_2} \end{aligned}" />
    </div>
  );

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['stacked-blocks']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  return (
    <SimulationLayout
      slug="stacked-blocks"
      title="Stacked Blocks: Friction & 3rd-Law Pairs"
      description="Trace the vertical normal pair and horizontal friction pair between stacked blocks, and compare locked traction against kinetic slipping."
      running={isRunning}
      shareParams={params as unknown as Record<string, unknown>}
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
            onClick={() => {
              pause();
              stepForward(0.05);
            }}
          >
            Step
          </button>
          <button type="button" className="secondary" onClick={reset}>
            Reset
          </button>
        </>
      }
      canvasContent={canvasContent}
      controlsContent={controlsContent}
      theoryContent={theoryContent}
      challengeContent={challengeContent}
    />
  );
}

function SliderRow({
  id,
  name,
  label,
  value,
  min,
  max,
  step,
  onChange,
  onReset,
}: {
  id: string;
  name: string;
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  onReset: () => void;
}) {
  return (
    <div className="sim-control-row">
      <label htmlFor={id}>{label}</label>
      <input
        id={`${id}-num`}
        name={name}
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
      />
      <button
        type="button"
        className="sim-param-reset"
        onClick={onReset}
        title="Reset parameter"
        aria-label="Reset parameter"
      >
        ↺
      </button>
      <input
        id={id}
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
