import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { InlineMath, BlockMath } from 'react-katex';
import { usePhysicsEngine } from '../../hooks/usePhysicsEngine';
import {
  createSceneLayout,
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

const g = 9.8;

type Params = {
  mass: number;
  mu_s: number;
  mu_k: number;
  F_app: number;
  showValues: boolean;
};

const DEFAULT_PARAMS: Params = {
  mass: 5.0,
  mu_s: 0.5,
  mu_k: 0.3,
  F_app: 12.0,
  showValues: false,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function FrictionAppliedForce() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackSpanMRef = useRef<number>(4.2);
  const dragGeomRef = useRef({
    blockRight: 180,
    blockCy: 200,
    vecScalePxPerN: 1.5,
    plotX: 400,
    plotY: 28,
    plotW: 200,
    plotH: 300,
    fAxisMax: 60,
  });
  const dragModeRef = useRef<'none' | 'plot' | 'force'>('none');
  const [isDragging, setIsDragging] = useState(false);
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
  const [params, setParams] = useState<Params>(() => {
    const p = parseUrlParams(searchParams, DEFAULT_PARAMS);
    const mass = clamp(p.mass, 1, 10);
    const mu_s = clamp(p.mu_s, 0.05, 1.0);
    const mu_k = clamp(p.mu_k, 0, mu_s);
    const maxF = Math.max(60, Math.ceil((mu_s * mass * g * 1.4) / 10) * 10);
    return { ...p, mass, mu_s, mu_k, F_app: clamp(p.F_app, 0, maxF) };
  });
  const [state, setState] = useState<{
    x: number;
    v: number;
    t: number;
    strobe: number[];
    atBumper: boolean;
  }>({ x: 0, v: 0, t: 0, strobe: [], atBumper: false });

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setState({ x: 0, v: 0, t: 0, strobe: [], atBumper: false });
    const p = parseUrlParams(searchParams, params);
    const mass = clamp(p.mass, 1, 10);
    const mu_s = clamp(p.mu_s, 0.05, 1.0);
    const mu_k = clamp(p.mu_k, 0, mu_s);
    const maxF = Math.max(60, Math.ceil((mu_s * mass * g * 1.4) / 10) * 10);
    setParams({ ...p, mass, mu_s, mu_k, F_app: clamp(p.F_app, 0, maxF) });
  }

  const F_N = params.mass * g;
  const fs_max = params.mu_s * F_N;
  const fk = params.mu_k * F_N;
  const fAxisMax = Math.max(50, Math.ceil((fs_max * 1.38) / 10) * 10);

  // Instantaneous physical friction & acceleration (honest before bumper stop)
  const isSliding = state.v > 0.02 || params.F_app > fs_max + 1e-6;
  const fMag = isSliding ? fk : params.F_app;
  const aFree = isSliding ? Math.max(0, (params.F_app - fk) / params.mass) : 0;

  const resetMotion = useCallback(() => {
    setState({ x: 0, v: 0, t: 0, strobe: [], atBumper: false });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.type === 'checkbox') {
      setParams((prev) => ({ ...prev, [e.target.name]: e.target.checked }));
      return;
    }
    const raw = Number.parseFloat(e.target.value);
    if (!Number.isFinite(raw)) return;

    setParams((prev) => {
      const next = { ...prev };
      if (e.target.name === 'mass') next.mass = clamp(raw, 1, 10);
      if (e.target.name === 'mu_s') {
        next.mu_s = clamp(raw, 0.05, 1.0);
        next.mu_k = Math.min(next.mu_k, next.mu_s);
      }
      if (e.target.name === 'mu_k') next.mu_k = clamp(raw, 0, prev.mu_s);
      const nextMaxF = Math.max(50, Math.ceil((next.mu_s * next.mass * g * 1.38) / 10) * 10);
      if (e.target.name === 'F_app') {
        next.F_app = clamp(raw, 0, nextMaxF);
      } else {
        next.F_app = clamp(next.F_app, 0, nextMaxF);
      }
      return next;
    });

    if (e.target.name !== 'F_app') {
      resetMotion();
    } else if (state.atBumper && raw <= prevThreshold(params)) {
      resetMotion();
    }
  };

  const physicsStep = useCallback(
    (rawDt: number) => {
      const dt = rawDt * playbackRate;
      if (dt <= 0) return;
      setState((prev) => {
        if (prev.atBumper) return prev;

        const normal = params.mass * g;
        const staticCeil = params.mu_s * normal;
        const kineticF = params.mu_k * normal;

        let a: number;
        if (prev.v > 0.02 || params.F_app > staticCeil + 1e-6) {
          a = (params.F_app - kineticF) / params.mass;
        } else {
          return prev.v === 0 ? prev : { ...prev, v: 0 };
        }

        let vNext = prev.v + a * dt;
        const xNext = prev.x + prev.v * dt + 0.5 * a * dt * dt;
        const tNext = prev.t + dt;
        let strobe = prev.strobe;
        if (Math.floor(tNext / 0.25) > Math.floor(prev.t / 0.25)) {
          strobe = [...prev.strobe.slice(-14), xNext];
        }

        // If user lowered F_app below fk while sliding, block comes smoothly to rest
        if (vNext <= 0) {
          vNext = 0;
          if (params.F_app <= staticCeil) {
            return { x: xNext, v: 0, t: tNext, strobe, atBumper: false };
          }
        }

        const maxTravel = trackSpanMRef.current;
        if (xNext >= maxTravel) {
          return { x: maxTravel, v: 0, t: tNext, strobe, atBumper: true };
        }

        return { x: xNext, v: vNext, t: tNext, strobe, atBumper: false };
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
    if (state.atBumper && isRunning) {
      pause();
    }
  }, [state.atBumper, isRunning, pause]);

  const applyForceFromPointer = useCallback((clientX: number, mode: 'plot' | 'force') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const gRef = dragGeomRef.current;
    let nextF: number;
    if (mode === 'plot') {
      const frac = clamp((px - gRef.plotX) / Math.max(1, gRef.plotW), 0, 1);
      nextF = Math.round(frac * gRef.fAxisMax * 2) / 2;
    } else {
      const dx = Math.max(0, px - gRef.blockRight);
      nextF = Math.round(clamp(dx / Math.max(0.5, gRef.vecScalePxPerN), 0, gRef.fAxisMax) * 2) / 2;
    }
    setParams((prev) => ({ ...prev, F_app: nextF }));
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const gRef = dragGeomRef.current;

      const inPlot =
        px >= gRef.plotX - 14 &&
        px <= gRef.plotX + gRef.plotW + 14 &&
        py >= gRef.plotY - 10 &&
        py <= gRef.plotY + gRef.plotH + 14;
      const nearForce =
        px >= gRef.blockRight - 18 &&
        px <= gRef.plotX - 16 &&
        Math.abs(py - gRef.blockCy) <= 44;

      if (!inPlot && !nearForce) return;
      const mode = inPlot ? 'plot' : 'force';
      dragModeRef.current = mode;
      setIsDragging(true);
      canvas.setPointerCapture(e.pointerId);
      applyForceFromPointer(e.clientX, mode);
    },
    [applyForceFromPointer]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragModeRef.current === 'none') return;
      applyForceFromPointer(e.clientX, dragModeRef.current);
    },
    [applyForceFromPointer]
  );

  const clearDrag = useCallback(() => {
    dragModeRef.current = 'none';
    setIsDragging(false);
  }, []);

  const handlePlayToggle = () => {
    if (!isRunning && state.atBumper) {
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

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['friction']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  // ── Unified Side-by-Side Canvas: Block FBD + f(F_app) Curve ───────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sideBySide = (canvas.parentElement?.clientWidth ?? 680) >= 560;
    const { ctx, w, h, s } = fitStage(canvas, sideBySide ? 420 : 520);
    const theme = getCanvasTheme();

    drawCoordinateGrid(ctx, w, h, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const sceneBox = sideBySide
      ? { x: 0, y: 0, w: Math.round(w * 0.55), h }
      : { x: 0, y: 0, w, h: Math.round(h * 0.53) };
    const chartBox = sideBySide
      ? { x: sceneBox.w, y: 0, w: w - sceneBox.w, h }
      : { x: 0, y: sceneBox.h, w, h: h - sceneBox.h };

    // Subtle divider between apparatus panel and characteristic curve
    ctx.save();
    ctx.strokeStyle = theme.gridMajor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (sideBySide) {
      ctx.moveTo(sceneBox.w, 14);
      ctx.lineTo(sceneBox.w, h - 14);
    } else {
      ctx.moveTo(14, sceneBox.h);
      ctx.lineTo(w - 14, sceneBox.h);
    }
    ctx.stroke();
    ctx.restore();

    // ── Panel 1: Block & Free-Body Vectors ──
    ctx.save();
    ctx.beginPath();
    ctx.rect(sceneBox.x, sceneBox.y, sceneBox.w, sceneBox.h);
    ctx.clip();

    const scene = createSceneLayout(sceneBox.w, sceneBox.h, Math.round(10 * s));
    const lw = 4.2 * s;
    const fs = Math.round(17 * s);

    const floorY = Math.round(sceneBox.h * 0.56);
    const benchH = 16 * s;
    const bw = Math.round(86 * s);
    const bh = Math.round(58 * s);
    const startCx = Math.round(Math.max(88 * s, sceneBox.w * 0.28));
    const bumperRight = sceneBox.w - Math.round(28 * s);
    const maxTravelPx = Math.max(60, bumperRight - bw / 2 - startCx);
    const pxPerMeter = 36 * s;
    const maxTravelM = Math.max(1.8, maxTravelPx / pxPerMeter);
    trackSpanMRef.current = maxTravelM;

    const clampedX = Math.min(state.x, maxTravelM);
    const cx = startCx + clampedX * (maxTravelPx / maxTravelM);
    const blockLeft = cx - bw / 2;
    const blockRight = cx + bw / 2;
    const blockTop = floorY - bh;
    const blockCy = floorY - bh / 2;

    // Cross-hatched floor band
    ctx.save();
    ctx.fillStyle = theme.surfaceFill;
    ctx.fillRect(14, floorY, sceneBox.w - 28, benchH);
    ctx.beginPath();
    ctx.rect(14, floorY, sceneBox.w - 28, benchH);
    ctx.clip();
    ctx.strokeStyle = theme.hatch;
    ctx.lineWidth = 1.1;
    for (let hx = 0; hx < sceneBox.w + 24; hx += 14) {
      ctx.beginPath();
      ctx.moveTo(hx, floorY);
      ctx.lineTo(hx - benchH, floorY + benchH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(14, floorY);
    ctx.lineTo(sceneBox.w - 14, floorY);
    ctx.stroke();
    scene.addBox(14, floorY, sceneBox.w - 28, benchH, 3 * s);

    // Right bumper stop
    ctx.save();
    ctx.strokeStyle = state.atBumper ? (theme.isDark ? '#fda4af' : '#dc2626') : theme.axis;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bumperRight + 2, floorY);
    ctx.lineTo(bumperRight + 2, floorY - 22 * s);
    ctx.stroke();
    ctx.fillStyle = state.atBumper ? (theme.isDark ? '#fda4af' : '#dc2626') : theme.axis;
    ctx.fillRect(bumperRight - 2 * s, floorY - 20 * s, 4 * s, 10 * s);
    ctx.restore();
    scene.addBox(bumperRight - 4 * s, floorY - 22 * s, 8 * s, 22 * s, 4 * s);

    // Equal-Δt stroboscopic dots along the track when sliding
    if (state.strobe.length > 0) {
      ctx.save();
      ctx.fillStyle = theme.isDark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(91, 33, 182, 0.55)';
      for (const sx of state.strobe) {
        const dotX = startCx + Math.min(sx, maxTravelM) * (maxTravelPx / maxTravelM);
        ctx.beginPath();
        ctx.arc(dotX, floorY - 4 * s, 2.7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Block body + centered parameter label m
    ctx.save();
    ctx.fillStyle = theme.isDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.06)';
    ctx.fillRect(blockLeft + 3 * s, blockTop + 3 * s, bw, bh);

    ctx.fillStyle = theme.isDark ? '#1e2f48' : '#f8fafc';
    ctx.strokeStyle = theme.isDark ? '#cbd5e1' : '#475569';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(blockLeft, blockTop, bw, bh, 2 * s);
    ctx.fill();
    ctx.stroke();

    drawMixedText(ctx, cx, blockCy, [{ text: 'm', italic: true }], {
      fontSize: Math.round(19 * s),
      color: theme.ink,
      align: 'center',
      baseline: 'middle',
    });
    ctx.restore();
    scene.addBox(blockLeft, blockTop, bw, bh, 6 * s);

    // Monotonic vector scaling across both horizontal and vertical forces
    const refForce = Math.max(F_N * 0.75, fAxisMax * 0.65, 35);
    const vecLen = (F: number, cap: number) =>
      F <= 0.08 ? 0 : Math.min(cap, 18 * s + (52 * s * F) / refForce);

    // 1. Upward Normal Force \vec{F}_N from top center
    scene.drawVectorWithLabel(ctx, {
      x: cx,
      y: blockTop,
      len: vecLen(F_N, Math.max(26 * s, blockTop - 28 * s)),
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
      gap: 9 * s,
      minReach: 24 * s,
      preferredSide: 1,
    });

    // 2. Downward Gravitational Force \vec{F}_g from bottom center
    scene.drawVectorWithLabel(ctx, {
      x: cx,
      y: floorY,
      len: vecLen(F_N, Math.max(26 * s, sceneBox.h - floorY - 28 * s)),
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
      gap: 10 * s,
      minReach: 26 * s,
      preferredSide: 1,
    });

    // 3. Applied Force \vec{F}_{app} from right face (when nonzero)
    if (params.F_app > 0.1) {
      const maxRight = Math.max(24 * s, sceneBox.w - blockRight - 28 * s);
      scene.drawVectorWithLabel(ctx, {
        x: blockRight,
        y: blockCy,
        len: vecLen(params.F_app, maxRight),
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
        gap: 10 * s,
        minReach: 26 * s,
        preferredSide: -1,
      });
    }

    // 4. Friction Force \vec{f}_s or \vec{f}_k along contact surface
    if (fMag > 0.1) {
      const maxLeft = Math.max(24 * s, blockLeft - 24 * s);
      scene.drawVectorWithLabel(ctx, {
        x: blockLeft,
        y: floorY - 3 * s,
        len: vecLen(fMag, maxLeft),
        angle: Math.PI,
        color: 'var(--color-friction)',
        label: [
          { text: 'f', italic: true, vector: true },
          { text: isSliding ? 'k' : 's', subscript: true, italic: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        gap: 10 * s,
        minReach: 24 * s,
        preferredSide: -1,
      });
    }

    // 5. Acceleration \vec{a} in sky lane strictly to the right of \vec{F}_N
    if (aFree > 0.02 && !state.atBumper) {
      const ax = cx + 18 * s;
      const ay = blockTop - 18 * s;
      const aLen = clamp((18 + aFree * 8) * s, 22 * s, Math.max(24 * s, sceneBox.w - ax - 28 * s));
      scene.drawVectorWithLabel(ctx, {
        x: ax,
        y: ay,
        len: aLen,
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

    if (state.atBumper) {
      drawMixedText(
        ctx,
        sceneBox.w / 2,
        sceneBox.h - 14 * s,
        [{ text: 'Stopped at bumper — click Play or Reset', sans: true }],
        {
          fontSize: Math.round(12.5 * s),
          color: theme.isDark ? '#fda4af' : '#991b1b',
          align: 'center',
          baseline: 'bottom',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }
    ctx.restore();

    // ── Panel 2: Characteristic Friction Curve f vs F_app ──
    const padL = 52;
    const padR = 18;
    const padT = 28;
    const padB = 42;
    const plotX = chartBox.x + padL;
    const plotY = chartBox.y + padT;
    const plotW = Math.max(60, chartBox.w - padL - padR);
    const plotH = Math.max(60, chartBox.h - padT - padB);

    const mapX = (fVal: number) => plotX + (fVal / fAxisMax) * plotW;
    const mapY = (fVal: number) => plotY + plotH - (fVal / fAxisMax) * plotH;

    // Subtle static vs kinetic regime shading
    ctx.save();
    ctx.fillStyle = theme.isDark ? 'rgba(52, 211, 153, 0.06)' : 'rgba(22, 163, 74, 0.05)';
    ctx.fillRect(plotX, plotY, mapX(fs_max) - plotX, plotH);
    ctx.fillStyle = theme.isDark ? 'rgba(251, 191, 36, 0.05)' : 'rgba(217, 119, 6, 0.05)';
    ctx.fillRect(mapX(fs_max), plotY, plotX + plotW - mapX(fs_max), plotH);

    // Regime headers inside plot top
    if (mapX(fs_max) - plotX > 46) {
      drawMixedText(ctx, (plotX + mapX(fs_max)) / 2, plotY + 10, [{ text: 'static', sans: true }], {
        fontSize: 11.5,
        color: theme.isDark ? '#6ee7b7' : '#15803d',
        align: 'center',
        baseline: 'top',
      });
    }
    if (plotX + plotW - mapX(fs_max) > 46) {
      drawMixedText(
        ctx,
        (mapX(fs_max) + plotX + plotW) / 2,
        plotY + 10,
        [{ text: 'kinetic', sans: true }],
        {
          fontSize: 11.5,
          color: theme.isDark ? '#fcd34d' : '#b45309',
          align: 'center',
          baseline: 'top',
        }
      );
    }

    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(plotX, plotY, plotW, plotH);

    const tickStep = fAxisMax <= 60 ? 10 : fAxisMax <= 120 ? 20 : 25;
    for (let tv = 0; tv <= fAxisMax; tv += tickStep) {
      drawMixedText(ctx, mapX(tv), plotY + plotH + 12, [{ text: String(tv) }], {
        fontSize: 11.5,
        color: theme.inkMuted,
        align: 'center',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      });
      drawMixedText(ctx, plotX - 7, mapY(tv), [{ text: String(tv) }], {
        fontSize: 11.5,
        color: theme.inkMuted,
        align: 'right',
        baseline: 'middle',
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // Axis titles in KaTeX math
    drawMixedText(
      ctx,
      plotX + plotW / 2,
      chartBox.y + chartBox.h - 6,
      [
        { text: 'F', italic: true },
        { text: 'app', subscript: true },
        { text: ' (N)' },
      ],
      {
        fontSize: 13.5,
        color: theme.ink,
        align: 'center',
        baseline: 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    ctx.save();
    ctx.translate(chartBox.x + 15, plotY + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    drawMixedText(ctx, 0, 0, [{ text: 'f', italic: true }, { text: ' (N)' }], {
      fontSize: 13.5,
      color: theme.ink,
      align: 'center',
      baseline: 'middle',
      halo: theme.halo,
      adaptDark: true,
    });
    ctx.restore();

    // Dashed threshold guide at f_{s,max}
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX(fs_max), plotY + plotH);
    ctx.lineTo(mapX(fs_max), mapY(fs_max));
    ctx.stroke();
    ctx.setLineDash([]);

    // Characteristic piecewise curve
    const curveColor = theme.isDark ? '#7dd3fc' : '#0284c7';
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mapX(0), mapY(0));
    ctx.lineTo(mapX(fs_max), mapY(fs_max));
    ctx.lineTo(mapX(fs_max), mapY(fk));
    ctx.lineTo(mapX(fAxisMax), mapY(fk));
    ctx.stroke();

    // Peak & plateau math callouts (placed with clean clearance)
    drawMixedText(
      ctx,
      Math.max(plotX + 26, mapX(fs_max) - 6),
      Math.max(plotY + 24, mapY(fs_max) - 8),
      [
        { text: 'f', italic: true },
        { text: 's,max', subscript: true },
      ],
      {
        fontSize: 13,
        color: curveColor,
        align: 'right',
        baseline: 'bottom',
        halo: theme.halo,
        adaptDark: true,
      }
    );

    if (fs_max - fk > fAxisMax * 0.06) {
      drawMixedText(
        ctx,
        plotX + plotW - 6,
        mapY(fk) - 8,
        [
          { text: 'f', italic: true },
          { text: 'k', subscript: true, italic: true },
        ],
        {
          fontSize: 13,
          color: curveColor,
          align: 'right',
          baseline: 'bottom',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }

    // Live operating point
    const dotColor = resolveColor('var(--color-friction)', true);
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(mapX(Math.min(params.F_app, fAxisMax)), mapY(fMag), 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    dragGeomRef.current = {
      blockRight,
      blockCy,
      vecScalePxPerN: Math.max(0.8, (52 * s) / refForce),
      plotX,
      plotY,
      plotW,
      plotH,
      fAxisMax,
    };
  }, [F_N, aFree, fAxisMax, fMag, fk, fontsReady, fs_max, isSliding, params.F_app, stageGen, state.atBumper, state.strobe, state.x, themeRevision]);

  const regimeBadge = state.atBumper
    ? { label: 'Stopped at bumper', cls: 'is-stopped' }
    : isSliding
      ? { label: 'Sliding (kinetic)', cls: 'is-kinetic' }
      : { label: 'Static (at rest)', cls: 'is-static' };

  return (
    <SimulationLayout
      title="Static and Kinetic Friction"
      description="Raise the applied push to trace static grip up to break-away and the drop to kinetic friction."
      slug="friction"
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
        </>
      }
      running={isRunning}
      canvasContent={
        <>
          <div className="sim-canvas-legend">
            <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_{\text{app}}" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-friction)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math={isSliding ? '\\vec{f}_k' : '\\vec{f}_s'} />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_N" />
            </span>
            <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_g" />
            </span>
            {isSliding && !state.atBumper && (
              <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{a}" />
              </span>
            )}
            <span className="text-muted" style={{ fontSize: 12 }}>
              Drag <InlineMath math="\vec{F}_{\mathrm{app}}" /> or plot
            </span>
            <span className={`sim-regime-badge ${regimeBadge.cls}`}>{regimeBadge.label}</span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '424px' }}>
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={clearDrag}
              onPointerCancel={clearDrag}
              onLostPointerCapture={clearDrag}
              style={{
                display: 'block',
                width: '100%',
                height: '100%',
                cursor: isDragging ? 'grabbing' : 'ew-resize',
                touchAction: 'none',
              }}
            />
          </div>

          {params.showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="f_{s,\max}" /> = <strong>{fs_max.toFixed(1)} N</strong>
              </span>
              <span>
                <InlineMath math={isSliding ? 'f_k' : 'f_s'} /> ={' '}
                <strong>{fMag.toFixed(2)} N</strong>
              </span>
              <span>
                <InlineMath math="a" /> ={' '}
                <strong>{state.atBumper ? '0.00 m/s² (at bumper)' : `${aFree.toFixed(2)} m/s²`}</strong>
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            Below the slip threshold, static friction <InlineMath math="f_s" /> adjusts to match{' '}
            <InlineMath math="F_{\text{app}}" />, keeping <InlineMath math="\Sigma F_x = 0" />:
          </p>
          <BlockMath math="f_s = F_{\text{app}} \le f_{s,\max} = \mu_s F_N" />
          <p>
            Once <InlineMath math="F_{\text{app}} > f_{s,\max}" />, sliding begins and friction drops
            to a constant kinetic value <InlineMath math="f_k = \mu_k F_N" />, giving acceleration:
          </p>
          <BlockMath math="a = \frac{F_{\text{app}} - \mu_k F_N}{m}" />
        </div>
      }
      controlsContent={
        <>
          <ControlRow
            label={
              <>
                Mass <InlineMath math="m" /> (kg)
              </>
            }
            name="mass"
            min="1"
            max="10"
            step="0.5"
            value={params.mass}
            onChange={handleChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, mass: DEFAULT_PARAMS.mass }));
            }}
          />
          <ControlRow
            label={
              <>
                Static <InlineMath math="\mu_s" />
              </>
            }
            name="mu_s"
            min="0.05"
            max="1"
            step="0.01"
            value={params.mu_s}
            onChange={handleChange}
            onReset={() => setParams((p) => ({ ...p, mu_s: DEFAULT_PARAMS.mu_s, mu_k: Math.min(p.mu_k, DEFAULT_PARAMS.mu_s) }))}
          />
          <ControlRow
            label={
              <>
                Kinetic <InlineMath math="\mu_k" />
              </>
            }
            name="mu_k"
            min="0"
            max={params.mu_s.toFixed(2)}
            step="0.01"
            value={params.mu_k}
            onChange={handleChange}
            onReset={() => setParams((p) => ({ ...p, mu_k: Math.min(DEFAULT_PARAMS.mu_k, p.mu_s) }))}
          />
          <ControlRow
            label={
              <>
                Applied <InlineMath math="F_{\text{app}}" /> (N)
              </>
            }
            name="F_app"
            min="0"
            max={String(fAxisMax)}
            step="0.5"
            value={params.F_app}
            onChange={handleChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, F_app: DEFAULT_PARAMS.F_app }));
            }}
          />

          <div style={{ marginTop: '4px' }}>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                name="showValues"
                checked={params.showValues}
                onChange={handleChange}
              />
              <span>Show values</span>
            </label>
          </div>
        </>
      }
    />
  );
}

function prevThreshold(p: Params) {
  return p.mu_s * p.mass * g;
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
    <label htmlFor={`fr-${name}`}>{label}</label>
    <input
      id={`fr-${name}`}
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
