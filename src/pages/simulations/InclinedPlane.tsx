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
  measureMixedText,
  resolveColor,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

const G = 9.8;

type Params = {
  theta: number; // degrees [0, 60]
  mass: number; // kg [1, 10]
  muS: number; // [0, 1.0]
  muK: number; // [0, muS]
  fAppUp: number; // N [-30, 60], positive = up the plane
  showComponents: boolean;
  showValues: boolean;
};

const DEFAULT_PARAMS: Params = {
  theta: 20,
  mass: 4.0,
  muS: 0.4,
  muK: 0.3,
  fAppUp: 0,
  showComponents: true,
  showValues: false,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function sanitizeParams(raw: Partial<Params>, fallback: Params = DEFAULT_PARAMS): Params {
  const theta = clamp(Number.isFinite(Number(raw.theta)) ? Number(raw.theta) : fallback.theta, 0, 60);
  const mass = clamp(Number.isFinite(Number(raw.mass)) ? Number(raw.mass) : fallback.mass, 1, 10);
  const muS = clamp(Number.isFinite(Number(raw.muS)) ? Number(raw.muS) : fallback.muS, 0, 1.0);
  const muKRaw = Number.isFinite(Number(raw.muK)) ? Number(raw.muK) : fallback.muK;
  const muK = clamp(muKRaw, 0, muS);
  const fAppUp = clamp(Number.isFinite(Number(raw.fAppUp)) ? Number(raw.fAppUp) : fallback.fAppUp, -30, 60);
  return {
    theta,
    mass,
    muS,
    muK,
    fAppUp,
    showComponents: raw.showComponents !== undefined ? Boolean(raw.showComponents) : fallback.showComponents,
    showValues: raw.showValues !== undefined ? Boolean(raw.showValues) : fallback.showValues,
  };
}

export function evalInclineForces(p: Params, vDown: number) {
  const rad = (p.theta * Math.PI) / 180;
  const fg = p.mass * G;
  const fgPar = fg * Math.sin(rad); // down-slope (+x)
  const fgPerp = fg * Math.cos(rad); // into-slope (-y)
  const normal = fgPerp; // outward (+y)
  const fsMax = p.muS * normal;
  const fk = p.muK * normal;

  // Net non-frictional pull along +x (down-slope)
  const fDriveDown = fgPar - p.fAppUp;

  // Signed friction along -x (positive fUpSlope means friction points UP the ramp)
  let fUpSlope: number;
  let aDown: number;
  let regime: 'static' | 'slide-down' | 'slide-up';

  if (vDown > 0.015) {
    regime = 'slide-down';
    fUpSlope = fk;
    aDown = (fDriveDown - fk) / p.mass;
  } else if (vDown < -0.015) {
    regime = 'slide-up';
    fUpSlope = -fk;
    aDown = (fDriveDown + fk) / p.mass;
  } else if (Math.abs(fDriveDown) <= fsMax + 1e-6) {
    regime = 'static';
    fUpSlope = fDriveDown;
    aDown = 0;
  } else if (fDriveDown > fsMax) {
    regime = 'slide-down';
    fUpSlope = fk;
    aDown = (fDriveDown - fk) / p.mass;
  } else {
    regime = 'slide-up';
    fUpSlope = -fk;
    aDown = (fDriveDown + fk) / p.mass;
  }

  const thetaCritDeg = p.muS > 0 ? (Math.atan(p.muS) * 180) / Math.PI : 0;

  return {
    rad,
    fg,
    fgPar,
    fgPerp,
    normal,
    fsMax,
    fk,
    fDriveDown,
    fUpSlope,
    aDown,
    regime,
    thetaCritDeg,
  };
}

export default function InclinedPlane() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageGen = useCanvasStage(canvasRef);

  const dragTargetRef = useRef<'none' | 'ramp' | 'plot'>('none');
  const [isDragging, setIsDragging] = useState(false);
  const rampGeomRef = useRef({ toeX: 300, toeY: 320, apexX: 80, apexY: 180 });
  const plotGeomRef = useRef({ left: 420, right: 640, top: 24, bottom: 340 });
  const slopeSpanMRef = useRef({ min: -1.2, max: 2.6 });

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
    sDown: number;
    vDown: number;
    t: number;
    strobe: number[];
    atBumper: boolean;
  }>({ sDown: 0, vDown: 0, t: 0, strobe: [], atBumper: false });

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setMotion({ sDown: 0, vDown: 0, t: 0, strobe: [], atBumper: false });
    setParams(sanitizeParams(parseUrlParams(searchParams, params), params));
  }

  const resetMotion = useCallback(() => {
    setMotion({ sDown: 0, vDown: 0, t: 0, strobe: [], atBumper: false });
  }, []);

  const now = useMemo(() => evalInclineForces(params, motion.vDown), [params, motion.vDown]);

  const physicsStep = useCallback(
    (rawDt: number) => {
      const dt = rawDt * playbackRate;
      if (dt <= 0) return;
      setMotion((prev) => {
        if (prev.atBumper) return prev;
        const stepEval = evalInclineForces(params, prev.vDown);
        if (stepEval.regime === 'static' && Math.abs(prev.vDown) <= 0.015) {
          return prev.vDown === 0 ? prev : { ...prev, vDown: 0 };
        }

        const vNext = prev.vDown + stepEval.aDown * dt;
        // Check zero-crossing capture by static friction
        if (prev.vDown * vNext < 0) {
          if (Math.abs(stepEval.fDriveDown) <= stepEval.fsMax + 1e-6) {
            return { ...prev, vDown: 0 };
          }
        }

        const sNext = prev.sDown + prev.vDown * dt + 0.5 * stepEval.aDown * dt * dt;
        const tNext = prev.t + dt;
        const strobeInterval = 0.25;
        let strobe = prev.strobe;
        if (Math.floor(tNext / strobeInterval) > Math.floor(prev.t / strobeInterval)) {
          strobe = [...prev.strobe.slice(-14), sNext];
        }
        const { min, max } = slopeSpanMRef.current;
        if (sNext >= max) return { sDown: max, vDown: 0, t: tNext, strobe, atBumper: true };
        if (sNext <= min) return { sDown: min, vDown: 0, t: tNext, strobe, atBumper: true };
        return { sDown: sNext, vDown: vNext, t: tNext, strobe, atBumper: false };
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
    if (motion.atBumper && isRunning) pause();
  }, [motion.atBumper, isRunning, pause]);

  const handlePlayToggle = () => {
    if (!isRunning && motion.atBumper) {
      resetMotion();
      start();
      return;
    }
    toggle();
  };

  const updateParam = <K extends keyof Params>(key: K, val: Params[K]) => {
    if (key !== 'showComponents' && key !== 'showValues') {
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

  // Pointer dragging for ramp angle handle AND right-hand angle plot
  const applyThetaFromPointer = useCallback(
    (clientX: number, clientY: number, mode: 'ramp' | 'plot') => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      let nextTheta: number;
      if (mode === 'ramp') {
        const { toeX, toeY } = rampGeomRef.current;
        const dx = Math.max(8, toeX - px);
        const dy = toeY - py;
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        nextTheta = Math.round(clamp(deg, 0, 60) * 2) / 2;
      } else {
        const { left, right } = plotGeomRef.current;
        const frac = clamp((px - left) / Math.max(1, right - left), 0, 1);
        nextTheta = Math.round(frac * 60 * 2) / 2;
      }

      resetMotion();
      setParams((prev) => (prev.theta === nextTheta ? prev : { ...prev, theta: nextTheta }));
    },
    [resetMotion]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const { apexX, apexY, toeX, toeY } = rampGeomRef.current;
    const distApex = Math.hypot(px - apexX, py - apexY);
    const plot = plotGeomRef.current;

    if (distApex <= 28 || (px >= apexX - 18 && px <= toeX && Math.abs(py - apexY) <= 20 && px < apexX + 34)) {
      dragTargetRef.current = 'ramp';
      setIsDragging(true);
      canvas.setPointerCapture(e.pointerId);
      pause();
      applyThetaFromPointer(e.clientX, e.clientY, 'ramp');
    } else if (px >= plot.left - 8 && px <= plot.right + 8 && py >= plot.top && py <= plot.bottom) {
      dragTargetRef.current = 'plot';
      setIsDragging(true);
      canvas.setPointerCapture(e.pointerId);
      pause();
      applyThetaFromPointer(e.clientX, e.clientY, 'plot');
    }
    void toeY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.hasPointerCapture(e.pointerId)) return;
    if (dragTargetRef.current === 'none') return;
    applyThetaFromPointer(e.clientX, e.clientY, dragTargetRef.current);
  };

  const clearDrag = () => {
    dragTargetRef.current = 'none';
    setIsDragging(false);
  };

  // Draw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w, h, s } = fitStage(canvas, 424);
    if (w <= 0 || h <= 0) return;

    const theme = getCanvasTheme();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, w, h);

    const sideBySide = w >= 440;
    const leftW = sideBySide ? Math.round(w * 0.56) : w;
    const leftH = sideBySide ? h : Math.round(h * 0.55);
    const rightX = sideBySide ? leftW : 0;
    const rightY = sideBySide ? 0 : leftH;
    const rightW = sideBySide ? w - leftW : w;
    const rightH = sideBySide ? h : h - leftH;

    // 1. Left Stage: Inclined Plane, Rotated Axes, & Block FBD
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
    const isStatic = now.regime === 'static';
    const plateSegs = isStatic
      ? [
          { text: 'Static hold: ', sans: true },
          { text: '|f', italic: true },
          { text: 's', subscript: true, italic: true },
          { text: '| ≤ f', italic: true },
          { text: 's,max', subscript: true },
        ]
      : now.regime === 'slide-down'
        ? [
            { text: 'Sliding down: ', sans: true },
            { text: 'a', italic: true },
            { text: 'x', subscript: true, italic: true },
            { text: ` = +${now.aDown.toFixed(2)} m/s²`, sans: true },
          ]
        : [
            { text: 'Sliding up: ', sans: true },
            { text: 'a', italic: true },
            { text: 'x', subscript: true, italic: true },
            { text: ` = ${now.aDown.toFixed(2)} m/s²`, sans: true },
          ];

    const plateFontSize = Math.round(11.5 * s);
    const plateH = Math.round(22 * s);
    const platePadX = Math.round(8 * s);
    const plateW = measureMixedText(ctx, plateSegs, plateFontSize).width + platePadX * 2;
    const plateX = leftW - plateW - 10;
    const plateY = 10;

    ctx.save();
    ctx.fillStyle = isStatic
      ? theme.isDark
        ? 'rgba(16, 185, 129, 0.18)'
        : '#dcfce7'
      : theme.isDark
        ? 'rgba(245, 158, 11, 0.2)'
        : '#fef3c7';
    ctx.strokeStyle = isStatic
      ? theme.isDark
        ? 'rgba(74, 222, 128, 0.45)'
        : '#86efac'
      : theme.isDark
        ? 'rgba(251, 191, 36, 0.45)'
        : '#fcd34d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(plateX, plateY, plateW, plateH, 2);
    ctx.fill();
    ctx.stroke();
    drawMixedText(ctx, plateX + plateW / 2, plateY + plateH / 2, plateSegs, {
      fontSize: plateFontSize,
      color: isStatic ? (theme.isDark ? '#86efac' : '#166534') : theme.isDark ? '#fcd34d' : '#92400e',
      align: 'center',
      baseline: 'middle',
    });
    ctx.restore();

    // Rotated (+x, +y) Axis Badge (top-left of left pane)
    const rad = now.rad;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad); // down-slope (+x)
    const nx = Math.sin(rad);
    const ny = -Math.cos(rad); // outward normal (+y)

    const axOriginX = Math.round(28 * s);
    const axOriginY = Math.round(36 * s);
    const axLen = Math.round(22 * s);
    drawArrow(ctx, axOriginX, axOriginY, axLen, rad, theme.inkMuted, 1.8 * s, theme.halo);
    drawArrow(ctx, axOriginX, axOriginY, axLen, rad - Math.PI / 2, theme.inkMuted, 1.8 * s, theme.halo);
    drawMixedText(ctx, axOriginX + ux * (axLen + 9 * s), axOriginY + uy * (axLen + 9 * s), [{ text: '+x', italic: true }], {
      fontSize: Math.round(11 * s),
      color: theme.inkMuted,
      align: 'center',
      baseline: 'middle',
      halo: theme.halo,
      adaptDark: true,
    });
    drawMixedText(ctx, axOriginX + nx * (axLen + 9 * s), axOriginY + ny * (axLen + 9 * s), [{ text: '+y', italic: true }], {
      fontSize: Math.round(11 * s),
      color: theme.inkMuted,
      align: 'center',
      baseline: 'middle',
      halo: theme.halo,
      adaptDark: true,
    });

    // Wedge Geometry (high on left, descending down-right to toe)
    const baseY = Math.round(leftH * 0.77);
    const toeX = leftW - Math.round(26 * s);
    const toeY = baseY;
    const maxHorizSpan = leftW - Math.round(54 * s);
    const maxVertSpan = baseY - Math.round(68 * s);
    const slopeLenPx = Math.min(maxHorizSpan, maxVertSpan / 0.87);

    const apexX = toeX - slopeLenPx * ux;
    const apexY = toeY - slopeLenPx * uy;
    rampGeomRef.current = { toeX, toeY, apexX, apexY };

    // Bench baseline + hatch
    ctx.save();
    ctx.fillStyle = theme.surfaceFill;
    ctx.fillRect(16, baseY, leftW - 32, Math.round(10 * s));
    ctx.strokeStyle = theme.hatch;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let hx = 20; hx <= leftW - 18; hx += 12) {
      ctx.moveTo(hx, baseY + 1);
      ctx.lineTo(hx - 6, baseY + Math.round(10 * s));
    }
    ctx.stroke();

    // Wedge fill & outline
    if (params.theta > 0.2) {
      ctx.fillStyle = theme.isDark ? 'rgba(30, 41, 59, 0.55)' : 'rgba(241, 245, 249, 0.78)';
      ctx.beginPath();
      ctx.moveTo(apexX, apexY);
      ctx.lineTo(toeX, toeY);
      ctx.lineTo(apexX, toeY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = theme.zeroLine;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(apexX, apexY);
      ctx.lineTo(apexX, toeY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, baseY);
    ctx.lineTo(leftW - 16, baseY);
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(toeX, toeY);
    ctx.stroke();

    // Angle θ arc at toe
    if (params.theta >= 4) {
      const arcR = Math.round(36 * s);
      ctx.strokeStyle = theme.inkMuted;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(toeX, toeY, arcR, Math.PI, Math.PI + rad, false);
      ctx.stroke();

      const midAng = Math.PI + rad * 0.5;
      const lblR = arcR + Math.round(15 * s);
      drawMixedText(
        ctx,
        toeX + Math.cos(midAng) * lblR,
        toeY + Math.sin(midAng) * lblR,
        [
          { text: 'θ', italic: true },
          { text: ` = ${params.theta.toFixed(params.theta % 1 === 0 ? 0 : 1)}°` },
        ],
        {
          fontSize: Math.round(11.5 * s),
          color: theme.ink,
          align: 'right',
          baseline: 'middle',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }

    // Draggable Apex Handle
    ctx.fillStyle = theme.isDark ? '#38bdf8' : '#1e3a5f';
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(apexX, apexY, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const scene = createSceneLayout(leftW, leftH, Math.round(8 * s));
    scene.addBox(plateX - 4, plateY - 2, plateW + 8, plateH + 4, 3);
    scene.addBox(8, 8, 56 * s, 56 * s, 2);
    scene.addCircle(apexX, apexY, 9 * s, 4 * s);
    // Reserve angle-arc text zone near the toe so vectors never crowd θ = ...°
    if (params.theta >= 4) {
      scene.addBox(toeX - 94 * s, baseY - 26 * s, 72 * s, 24 * s, 2);
    }

    // Block Position along Slope
    const blockW = Math.round(50 * s);
    const blockH = Math.round(28 * s);
    const pxPerM = Math.max(26 * s, slopeLenPx / 4.2);
    const restAlongPx = slopeLenPx * 0.30;
    const minAlongPx = blockW * 0.65 + 14 * s;
    const maxAlongPx = slopeLenPx - blockW * 0.78 - 28 * s;
    slopeSpanMRef.current = {
      min: (minAlongPx - restAlongPx) / pxPerM,
      max: (maxAlongPx - restAlongPx) / pxPerM,
    };

    // Equal-Δt stroboscopic dots along the ramp surface when sliding
    if (motion.strobe.length > 0) {
      ctx.save();
      ctx.fillStyle = theme.isDark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(91, 33, 182, 0.55)';
      for (const sDot of motion.strobe) {
        const dotAlong = clamp(restAlongPx + sDot * pxPerM, minAlongPx, maxAlongPx);
        const dx = apexX + dotAlong * ux + 4 * nx;
        const dy = apexY + dotAlong * uy + 4 * ny;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const alongPx = clamp(restAlongPx + motion.sDown * pxPerM, minAlongPx, maxAlongPx);
    const contactX = apexX + alongPx * ux;
    const contactY = apexY + alongPx * uy;
    const blockCx = contactX + (blockH / 2 + 1.5) * nx;
    const blockCy = contactY + (blockH / 2 + 1.5) * ny;

    ctx.save();
    ctx.translate(blockCx, blockCy);
    ctx.rotate(rad);
    ctx.fillStyle = theme.isDark ? 'rgba(0,0,0,0.4)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(-blockW / 2 + 2, -blockH / 2 + 2, blockW, blockH);
    ctx.fillStyle = theme.isDark ? '#1a3654' : '#e0f2fe';
    ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-blockW / 2, -blockH / 2, blockW, blockH, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawMixedText(ctx, blockCx, blockCy, [{ text: 'm', italic: true }], {
      fontSize: Math.round(16 * s),
      color: theme.isDark ? '#f0f9ff' : '#0369a1',
      align: 'center',
      baseline: 'middle',
    });

    const boxSpan = Math.round(Math.hypot(blockW, blockH) * 0.52);
    scene.addBox(blockCx - boxSpan, blockCy - boxSpan, boxSpan * 2, boxSpan * 2, 4 * s);

    // Vector Scaling
    const lw = 3.8 * s;
    const fs = Math.round(14.5 * s);
    const refForce = Math.max(now.fg, Math.abs(params.fAppUp) + 10, 35);
    const fLen = (F: number, cap: number) =>
      Math.abs(F) <= 0.15 ? 0 : Math.min(cap, 18 * s + (52 * s * Math.abs(F)) / refForce);

    // 1. Gravitational Force \vec{F}_g (vertical downward from block center; strictly F_g, never mg)
    const maxFgDown = Math.max(28 * s, leftH - blockCy - 28 * s);
    const fgLen = fLen(now.fg, Math.min(62 * s, maxFgDown));

    // Pre-register \vec{F}_g shaft so component labels never sit on top of it
    scene.addSegment(blockCx, blockCy, blockCx, blockCy + fgLen, 6 * s);

    // Optional right-triangle components inside wedge interior BEFORE drawing \vec{F}_g
    if (params.showComponents && params.theta >= 3 && fgLen > 12 * s) {
      const perpLen = fgLen * Math.cos(rad);
      const parLen = fgLen * Math.sin(rad);
      const cornerX = blockCx - perpLen * nx; // inward normal (-y)
      const cornerY = blockCy - perpLen * ny;
      const tipX = blockCx;
      const tipY = blockCy + fgLen;

      const gravCol = resolveColor('var(--color-gravity)', true);
      ctx.save();
      ctx.strokeStyle = gravCol;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 2.0 * s;
      ctx.setLineDash([4 * s, 3 * s]);
      ctx.beginPath();
      ctx.moveTo(blockCx, blockCy);
      ctx.lineTo(cornerX, cornerY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Interior angle arc θ between \vec{F}_g (downward π/2) and inward normal (π/2 + rad)
      if (params.theta >= 12 && perpLen > 24 * s) {
        const innerR = Math.min(18 * s, perpLen * 0.36);
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.arc(blockCx, blockCy, innerR, Math.PI / 2, Math.PI / 2 + rad, false);
        ctx.stroke();
      }

      // Small right-angle marker at corner
      if (perpLen > 14 * s && parLen > 10 * s) {
        const rSz = 6 * s;
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.moveTo(cornerX + nx * rSz, cornerY + ny * rSz);
        ctx.lineTo(cornerX + nx * rSz + ux * rSz, cornerY + ny * rSz + uy * rSz);
        ctx.lineTo(cornerX + ux * rSz, cornerY + uy * rSz);
        ctx.stroke();
      }
      ctx.restore();

      scene.addSegment(blockCx, blockCy, cornerX, cornerY, 4 * s);
      scene.addSegment(cornerX, cornerY, tipX, tipY, 4 * s);

      if (perpLen > 16 * s) {
        scene.placeSideLabel(
          ctx,
          [
            { text: 'F', italic: true },
            { text: 'g⊥', subscript: true },
          ],
          {
            x1: blockCx,
            y1: blockCy,
            x2: cornerX,
            y2: cornerY,
            outwardNormal: { x: -ux, y: -uy },
            fontSize: Math.round(12.5 * s),
            color: 'var(--color-gravity)',
            halo: theme.halo,
            adaptDark: true,
            gap: 11 * s,
          }
        );
      }
      if (parLen > 12 * s) {
        scene.placeSideLabel(
          ctx,
          [
            { text: 'F', italic: true },
            { text: 'g∥', subscript: true },
          ],
          {
            x1: cornerX,
            y1: cornerY,
            x2: tipX,
            y2: tipY,
            outwardNormal: { x: -nx, y: -ny },
            fontSize: Math.round(12.5 * s),
            color: 'var(--color-gravity)',
            halo: theme.halo,
            adaptDark: true,
            gap: 9 * s,
          }
        );
      }
    }

    scene.drawVectorWithLabel(ctx, {
      x: blockCx,
      y: blockCy,
      len: fgLen,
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
      preferredSide: -1,
    });

    // 2. Normal Force \vec{F}_N (outward from top face)
    if (now.normal > 0.15) {
      const topFaceX = blockCx + (blockH / 2) * nx;
      const topFaceY = blockCy + (blockH / 2) * ny;
      const fnLen = fLen(now.normal, 62 * s);
      scene.drawVectorWithLabel(ctx, {
        x: topFaceX,
        y: topFaceY,
        len: fnLen,
        angle: rad - Math.PI / 2,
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
    }

    // 3. Friction \vec{f}_s or \vec{f}_k along contact surface
    if (Math.abs(now.fUpSlope) > 0.15) {
      const fDirAng = now.fUpSlope >= 0 ? rad + Math.PI : rad;
      const fStartOffset = now.fUpSlope >= 0 ? -blockW * 0.25 : blockW * 0.25;
      const fx0 = contactX + fStartOffset * ux + 2 * nx;
      const fy0 = contactY + fStartOffset * uy + 2 * ny;
      const fricLen = fLen(now.fUpSlope, 58 * s);
      scene.drawVectorWithLabel(ctx, {
        x: fx0,
        y: fy0,
        len: fricLen,
        angle: fDirAng,
        color: 'var(--color-friction)',
        label: [
          { text: 'f', italic: true, vector: true },
          { text: isStatic ? 's' : 'k', subscript: true, italic: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 9 * s,
        minReach: 20 * s,
        preferredSide: now.fUpSlope >= 0 ? 1 : -1,
      });
    }

    // 4. Optional External Force \vec{F}_app along ramp
    if (Math.abs(params.fAppUp) > 0.15) {
      const upDir = params.fAppUp > 0;
      const appAng = upDir ? rad + Math.PI : rad;
      const faceSign = upDir ? -1 : 1;
      const ax0 = blockCx + faceSign * (blockW / 2) * ux + 3 * nx;
      const ay0 = blockCy + faceSign * (blockW / 2) * uy + 3 * ny;
      const appLen = fLen(params.fAppUp, 58 * s);
      scene.drawVectorWithLabel(ctx, {
        x: ax0,
        y: ay0,
        len: appLen,
        angle: appAng,
        color: 'var(--color-force-app)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'app', subscript: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 9 * s,
        minReach: 20 * s,
        preferredSide: upDir ? 1 : -1,
      });
    }

    // 5. Kinematic Acceleration \vec{a} in upper lane parallel to slope
    if (Math.abs(now.aDown) > 0.04) {
      const aLaneDist = blockH * 0.5 + 32 * s;
      const axStart = blockCx + aLaneDist * nx + (now.aDown >= 0 ? 14 * s : -14 * s) * ux;
      const ayStart = blockCy + aLaneDist * ny + (now.aDown >= 0 ? 14 * s : -14 * s) * uy;
      const aLen = clamp((16 + Math.abs(now.aDown) * 5.2) * s, 18 * s, 54 * s);
      scene.drawVectorWithLabel(ctx, {
        x: axStart,
        y: ayStart,
        len: aLen,
        angle: now.aDown >= 0 ? rad : rad + Math.PI,
        color: 'var(--color-accel)',
        label: [{ text: 'a', italic: true, vector: true }],
        lineWidth: lw * 0.85,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 8 * s,
        minReach: 18 * s,
        preferredSide: now.aDown >= 0 ? -1 : 1,
      });
    }

    // 2. Right Stage: Angle-Sweep Characteristic Plot F(θ) vs θ ∈ [0°, 60°]
    const padL = Math.round(46 * s);
    const padR = Math.round(16 * s);
    const padT = Math.round(44 * s);
    const padB = Math.round(42 * s);
    const gx = rightX + padL;
    const gy = rightY + padT;
    const gw = Math.max(80, rightW - padL - padR);
    const gh = Math.max(80, rightH - padT - padB);
    plotGeomRef.current = { left: gx, right: gx + gw, top: gy, bottom: gy + gh };

    const yPeakRaw = Math.max(now.fg * 0.92, Math.abs(now.fg * Math.sin(Math.PI / 3) - params.fAppUp), 20);
    const yMax = Math.max(20, Math.ceil((yPeakRaw * 1.15) / 20) * 20);

    const mapTheta = (deg: number) => gx + (deg / 60) * gw;
    const mapForce = (fVal: number) => gy + gh - clamp(fVal / yMax, 0, 1) * gh;

    const fricCol = resolveColor('var(--color-friction)', true);
    const driveCol = resolveColor('var(--color-gravity)', true);

    ctx.save();
    ctx.fillStyle = theme.isDark ? '#0f1623' : '#ffffff';
    ctx.fillRect(gx, gy, gw, gh);

    // Plot Title + Dedicated Header Key (never collides with θ_c inside plot area)
    drawMixedText(
      ctx,
      gx,
      gy - Math.round(28 * s),
      [
        { text: 'Forces vs. ramp angle ', sans: true },
        { text: 'θ', italic: true },
      ],
      {
        fontSize: Math.round(11.5 * s),
        color: theme.ink,
        align: 'left',
        baseline: 'middle',
      }
    );
    drawMixedText(
      ctx,
      gx,
      gy - Math.round(11 * s),
      Math.abs(params.fAppUp) < 0.05
        ? [{ text: '— ', sans: true }, { text: 'mg', italic: true }, { text: ' sin ' }, { text: 'θ', italic: true }]
        : [{ text: '— |', sans: true }, { text: 'mg', italic: true }, { text: ' sin ' }, { text: 'θ − F', italic: true }, { text: 'app', subscript: true }, { text: '|' }],
      {
        fontSize: Math.round(10.5 * s),
        color: driveCol,
        align: 'left',
        baseline: 'middle',
      }
    );
    drawMixedText(
      ctx,
      gx + gw,
      gy - Math.round(11 * s),
      [
        { text: '— |', sans: true },
        { text: 'f', italic: true },
        { text: '(' },
        { text: 'θ', italic: true },
        { text: ')|, ┄ ' },
        { text: 'f', italic: true },
        { text: 's,max', subscript: true },
      ],
      {
        fontSize: Math.round(10.5 * s),
        color: fricCol,
        align: 'right',
        baseline: 'middle',
      }
    );

    // Grid & Axes
    const yTicks = 4;
    ctx.font = `${Math.round(10.5 * s)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    for (let i = 0; i <= yTicks; i++) {
      const fTick = (yMax * i) / yTicks;
      const py = mapForce(fTick);
      ctx.strokeStyle = i === 0 ? theme.axis : theme.gridMajor;
      ctx.lineWidth = i === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, py);
      ctx.lineTo(gx + gw, py);
      ctx.stroke();

      ctx.fillStyle = theme.inkMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(fTick)}`, gx - 6, py);
    }

    for (const degTick of [0, 15, 30, 45, 60]) {
      const px = mapTheta(degTick);
      ctx.strokeStyle = degTick === 0 ? theme.axis : theme.gridMajor;
      ctx.lineWidth = degTick === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.moveTo(px, gy);
      ctx.lineTo(px, gy + gh);
      ctx.stroke();

      ctx.fillStyle = theme.inkMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${degTick}°`, px, gy + gh + 6);
    }

    ctx.strokeStyle = theme.badgeBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(gx, gy, gw, gh);

    // Axis Labels
    drawMixedText(
      ctx,
      gx + gw / 2,
      gy + gh + Math.round(24 * s),
      [{ text: 'θ', italic: true }, { text: ' (degrees)' }],
      {
        fontSize: Math.round(11.5 * s),
        color: theme.inkMuted,
        align: 'center',
        baseline: 'top',
      }
    );
    ctx.save();
    ctx.translate(rightX + Math.round(13 * s), gy + gh / 2);
    ctx.rotate(-Math.PI / 2);
    drawMixedText(ctx, 0, 0, [{ text: 'Force (N)', sans: true }], {
      fontSize: Math.round(11 * s),
      color: theme.inkMuted,
      align: 'center',
      baseline: 'middle',
    });
    ctx.restore();

    // Critical angle marker θ_c (when fAppUp === 0 and muS > 0)
    if (Math.abs(params.fAppUp) < 0.05 && params.muS > 0 && now.thetaCritDeg <= 60) {
      const cxCrit = mapTheta(now.thetaCritDeg);
      ctx.strokeStyle = theme.isDark ? '#fbbf24' : '#b45309';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cxCrit, gy);
      ctx.lineTo(cxCrit, gy + gh);
      ctx.stroke();
      ctx.setLineDash([]);

      const critAlign: CanvasTextAlign = now.thetaCritDeg > 34 ? 'right' : 'left';
      const critDx = now.thetaCritDeg > 34 ? -5 : 5;
      drawMixedText(
        ctx,
        cxCrit + critDx,
        gy + Math.round(12 * s),
        [
          { text: 'θ', italic: true },
          { text: 'c', subscript: true, italic: true },
          { text: ` = ${now.thetaCritDeg.toFixed(1)}°` },
        ],
        {
          fontSize: Math.round(10.5 * s),
          color: theme.isDark ? '#fcd34d' : '#92400e',
          align: critAlign,
          baseline: 'middle',
          halo: theme.isDark ? '#0f1623' : '#ffffff',
          adaptDark: true,
        }
      );
    }

    // Curve 1: Dashed Static Limit f_{s,max}(θ) = μ_s mg cos θ

    if (params.muS > 0) {
      ctx.strokeStyle = fricCol;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.7;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let d = 0; d <= 60; d += 0.5) {
        const r = (d * Math.PI) / 180;
        const val = params.muS * now.fg * Math.cos(r);
        const px = mapTheta(d);
        const py = mapForce(val);
        if (d === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Curve 2: Driving Pull |mg sin θ - F_up|
    ctx.strokeStyle = driveCol;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let d = 0; d <= 60; d += 0.5) {
      const r = (d * Math.PI) / 180;
      const val = Math.abs(now.fg * Math.sin(r) - params.fAppUp);
      const px = mapTheta(d);
      const py = mapForce(val);
      if (d === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Curve 3: Actual Friction Magnitude |f(θ)| (from rest at each θ)
    ctx.strokeStyle = fricCol;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let d = 0; d <= 60; d += 0.25) {
      const ptEval = evalInclineForces({ ...params, theta: d }, 0);
      const px = mapTheta(d);
      const py = mapForce(Math.abs(ptEval.fUpSlope));
      if (d === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Current θ cursor & operating dot
    const curX = mapTheta(params.theta);
    const curFricY = mapForce(Math.abs(now.fUpSlope));
    const curDriveY = mapForce(Math.abs(now.fDriveDown));

    ctx.strokeStyle = theme.inkMuted;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(curX, gy);
    ctx.lineTo(curX, gy + gh);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = driveCol;
    ctx.beginPath();
    ctx.arc(curX, curDriveY, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fricCol;
    ctx.strokeStyle = theme.isDark ? '#0f1623' : '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(curX, curFricY, 4.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }, [stageGen, params, motion, now, themeRev]);

  const canvasContent = (
    <>
      <div className="sim-canvas-legend">
        <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_g" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{F}_N" />
        </span>
        <span className="sim-legend-item" style={{ color: 'var(--color-friction)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{f}_s,\vec{f}_k" />
        </span>
        {Math.abs(params.fAppUp) > 0.1 && (
          <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
            <span className="sim-legend-swatch" />
            <InlineMath math="\vec{F}_{\mathrm{app}}" />
          </span>
        )}
        <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
          <span className="sim-legend-swatch" />
          <InlineMath math="\vec{a}" />
        </span>
        <span className="text-muted" style={{ marginLeft: 'auto', fontSize: 12 }}>
          Drag ramp tip or graph to adjust <InlineMath math="\theta" />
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
          aria-label="Inclined plane free-body diagram and slipping-angle characteristic curve"
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            cursor: isDragging ? 'grabbing' : 'grab',
            touchAction: 'none',
            WebkitUserSelect: 'none',
            userSelect: 'none',
          }}
        />
      </div>

      {params.showValues && (
        <div className="sim-canvas-footer">
          <span>
            <InlineMath math="mg\sin\theta" /> = <strong>{now.fgPar.toFixed(2)} N</strong>
          </span>
          <span>
            <InlineMath math="F_N" /> = <strong>{now.normal.toFixed(2)} N</strong>
          </span>
          <span>
            <InlineMath math="f_{s,\max}" /> = <strong>{now.fsMax.toFixed(2)} N</strong>
          </span>
          <span>
            <InlineMath math="|f|" /> = <strong>{Math.abs(now.fUpSlope).toFixed(2)} N</strong>
          </span>
          {params.muS > 0 && Math.abs(params.fAppUp) < 0.05 && (
            <span>
              <InlineMath math="\theta_c" /> = <strong>{now.thetaCritDeg.toFixed(1)}°</strong>
            </span>
          )}
          <span>
            <InlineMath math="a_x" /> = <strong>{now.aDown.toFixed(2)} m/s²</strong>
          </span>
          <span className={`sim-regime-badge ${now.regime === 'static' ? 'is-static' : 'is-kinetic'}`}>
            {now.regime === 'static' ? 'Static hold' : 'Sliding'}
          </span>
        </div>
      )}
    </>
  );

  const controlsContent = (
    <div>
      <SliderRow
        id="inc-theta"
        name="theta"
        label={<>Ramp angle <InlineMath math="\theta" /> (°)</>}
        value={params.theta}
        min={0}
        max={60}
        step={0.5}
        onChange={(v) => updateParam('theta', v)}
        onReset={() => updateParam('theta', DEFAULT_PARAMS.theta)}
      />
      <SliderRow
        id="inc-mass"
        name="mass"
        label={<>Block mass <InlineMath math="m" /> (kg)</>}
        value={params.mass}
        min={1}
        max={10}
        step={0.5}
        onChange={(v) => updateParam('mass', v)}
        onReset={() => updateParam('mass', DEFAULT_PARAMS.mass)}
      />
      <SliderRow
        id="inc-mus"
        name="muS"
        label={<>Static coeff. <InlineMath math="\mu_s" /></>}
        value={params.muS}
        min={0}
        max={1.0}
        step={0.05}
        onChange={(v) => updateParam('muS', v)}
        onReset={() => updateParam('muS', DEFAULT_PARAMS.muS)}
      />
      <SliderRow
        id="inc-muk"
        name="muK"
        label={<>Kinetic coeff. <InlineMath math="\mu_k" /></>}
        value={params.muK}
        min={0}
        max={Math.max(0, params.muS)}
        step={0.05}
        onChange={(v) => updateParam('muK', v)}
        onReset={() => updateParam('muK', Math.min(DEFAULT_PARAMS.muK, params.muS))}
      />
      <SliderRow
        id="inc-fapp"
        name="fAppUp"
        label={<>Up-ramp pull <InlineMath math="F_{\mathrm{app}}" /> (N)</>}
        value={params.fAppUp}
        min={-30}
        max={60}
        step={1}
        onChange={(v) => updateParam('fAppUp', v)}
        onReset={() => updateParam('fAppUp', 0)}
      />

      <div style={{ marginTop: 6 }}>
        <label className="sim-toggle-row">
          <input
            type="checkbox"
            checked={params.showComponents}
            onChange={(e) => updateParam('showComponents', e.target.checked)}
          />
          <span>Components (<InlineMath math="F_{g\parallel}, F_{g\perp}" />)</span>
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
        Align <InlineMath math="+x" /> down the incline and <InlineMath math="+y" /> perpendicular outward so acceleration lies solely along <InlineMath math="x" />:
      </p>
      <BlockMath math="\Sigma F_y = F_N - mg\cos\theta = 0 \implies F_N = mg\cos\theta, \qquad f_{s,\max} = \mu_s mg\cos\theta" />
      <BlockMath math="\begin{aligned} \text{Free release }(F_{\mathrm{app}} = 0):\quad & mg\sin\theta_c = \mu_s mg\cos\theta_c \implies \tan\theta_c = \mu_s \\ \text{Sliding }(\theta > \theta_c):\quad & a_x = g(\sin\theta - \mu_k\cos\theta) \end{aligned}" />
    </div>
  );

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['inclined-plane']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  return (
    <SimulationLayout
      slug="inclined-plane"
      title="Inclined Plane & Slipping Angle"
      description="Rotate axes with the slope, resolve $\vec{F}_g$ into $mg\sin\theta$ and $mg\cos\theta$, and find the critical angle $\theta_c = \arctan\mu_s$ where static hold gives way to sliding."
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
