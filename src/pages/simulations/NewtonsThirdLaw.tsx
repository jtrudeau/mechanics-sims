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
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type DiagramFocus = 'both' | 'block1' | 'block2';

type Params = {
  m1: number;
  m2: number;
  F_app: number;
  focus: DiagramFocus;
  showValues: boolean;
};

const DEFAULT_PARAMS: Params = {
  m1: 5.0,
  m2: 3.0,
  F_app: 16.0,
  focus: 'both',
  showValues: false,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function normalizeFocus(raw: string): DiagramFocus {
  if (raw === 'block1' || raw === 'block2' || raw === 'both') return raw;
  return 'both';
}

function computeThirdLaw(m1Raw: number, m2Raw: number, fApp: number) {
  const m1 = Math.max(0.5, m1Raw);
  const m2 = Math.max(0.5, m2Raw);
  const totalMass = m1 + m2;
  const a = fApp / totalMass;

  // F_app >= 0 pushes rightward on outer left face of m1 -> m1 drives m2: F12 = +m2*a, F21 = -m2*a
  // F_app < 0 pushes leftward on outer right face of m2 -> m2 drives m1: F21 = m1*a (<0), F12 = -m1*a (>0)
  const F12 = fApp >= 0 ? m2 * a : -m1 * a;
  const F21 = -F12;
  return { m1, m2, totalMass, a, F12, F21 };
}

export default function NewtonsThirdLaw() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maxRunMRef = useRef(3.2);
  const dragOriginRef = useRef<{ startX: number; startForce: number } | null>(null);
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
    return {
      m1: clamp(p.m1, 0.5, 20),
      m2: clamp(p.m2, 0.5, 20),
      F_app: clamp(p.F_app, -50, 50),
      focus: normalizeFocus(p.focus),
      showValues: Boolean(p.showValues),
    };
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
    setParams({
      m1: clamp(p.m1, 0.5, 20),
      m2: clamp(p.m2, 0.5, 20),
      F_app: clamp(p.F_app, -50, 50),
      focus: normalizeFocus(p.focus),
      showValues: Boolean(p.showValues),
    });
  }

  const resetMotion = useCallback(() => {
    setState({ x: 0, v: 0, t: 0, strobe: [], atBumper: false });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.type === 'checkbox') {
      setParams((p) => ({ ...p, [e.target.name]: e.target.checked }));
      return;
    }
    const raw = Number.parseFloat(e.target.value);
    if (!Number.isFinite(raw)) return;

    resetMotion();
    setParams((p) => {
      if (e.target.name === 'm1') return { ...p, m1: clamp(raw, 0.5, 20) };
      if (e.target.name === 'm2') return { ...p, m2: clamp(raw, 0.5, 20) };
      if (e.target.name === 'F_app') return { ...p, F_app: clamp(raw, -50, 50) };
      return p;
    });
  };

  const physicsStep = useCallback(
    (rawDt: number) => {
      const dt = rawDt * playbackRate;
      if (dt <= 0) return;
      const { a } = computeThirdLaw(params.m1, params.m2, params.F_app);
      setState((prev) => {
        if (prev.atBumper || Math.abs(a) < 1e-6) return prev;
        const vNext = prev.v + a * dt;
        const xNext = prev.x + prev.v * dt + 0.5 * a * dt * dt;
        const tNext = prev.t + dt;
        let strobe = prev.strobe;
        if (Math.floor(tNext / 0.25) > Math.floor(prev.t / 0.25)) {
          strobe = [...prev.strobe.slice(-14), xNext];
        }
        const lim = maxRunMRef.current;
        if (xNext >= lim) return { x: lim, v: 0, t: tNext, strobe, atBumper: true };
        if (xNext <= -lim) return { x: -lim, v: 0, t: tNext, strobe, atBumper: true };
        return { x: xNext, v: vNext, t: tNext, strobe, atBumper: false };
      });
    },
    [params.F_app, params.m1, params.m2, playbackRate]
  );

  const { isRunning, toggle, pause, reset, stepForward, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: resetMotion,
    fixedDt: 0.01,
  });

  useEffect(() => {
    if (state.atBumper && isRunning) pause();
  }, [state.atBumper, isRunning, pause]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      pause();
      resetMotion();
      dragOriginRef.current = { startX: e.clientX, startForce: params.F_app };
      setIsDragging(true);
      canvas.setPointerCapture(e.pointerId);
    },
    [params.F_app, pause, resetMotion]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.startX;
    const nextF = Math.round(clamp(origin.startForce + dx * 0.35, -50, 50));
    setParams((prev) => ({ ...prev, F_app: nextF }));
  }, []);

  const clearDrag = useCallback(() => {
    dragOriginRef.current = null;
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
      challenges={predictionChallenges['newtons-third-law']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  const { m1, m2, a, F12, F21 } = computeThirdLaw(params.m1, params.m2, params.F_app);

  // ── Main Canvas ───────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { ctx, w, h, s } = fitStage(canvas, 420);
    const theme = getCanvasTheme();
    const lw = 4.2 * s;
    const fs = Math.round(17.5 * s);
    const scene = createSceneLayout(w, h, Math.round(10 * s));

    drawCoordinateGrid(ctx, w, h, {
      backgroundColor: theme.paper,
      gridColor: theme.gridMajor,
      subdivisionColor: theme.gridMinor,
    });

    const floorY = Math.round(h * 0.62);
    const benchH = 16 * s;

    // Cross-hatched floor band
    ctx.save();
    ctx.fillStyle = theme.surfaceFill;
    ctx.fillRect(18, floorY, w - 36, benchH);
    ctx.beginPath();
    ctx.rect(18, floorY, w - 36, benchH);
    ctx.clip();
    ctx.strokeStyle = theme.hatch;
    ctx.lineWidth = 1.1;
    for (let hx = 4; hx < w + 24; hx += 14) {
      ctx.beginPath();
      ctx.moveTo(hx, floorY);
      ctx.lineTo(hx - benchH, floorY + benchH);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = theme.surfaceStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(18, floorY);
    ctx.lineTo(w - 18, floorY);
    ctx.stroke();
    scene.addBox(18, floorY, w - 36, benchH, 3 * s);

    // Block geometry scaled gently with mass so extreme 20:1 ratios never crowd the stage
    const b1W = Math.round((56 + Math.sqrt(m1) * 14) * s);
    const b1H = Math.round((52 + Math.sqrt(m1) * 10) * s);
    const b2W = Math.round((56 + Math.sqrt(m2) * 14) * s);
    const b2H = Math.round((52 + Math.sqrt(m2) * 10) * s);
    const pairW = b1W + b2W;

    const bumperPad = Math.round(64 * s);
    const maxShiftPx = Math.max(40, w / 2 - pairW / 2 - bumperPad);
    const pxPerM = 30 * s;
    const maxRunM = Math.max(1.0, maxShiftPx / pxPerM);
    maxRunMRef.current = maxRunM;

    const shiftPx = clamp(state.x, -maxRunM, maxRunM) * (maxShiftPx / maxRunM);
    // Slight biased rest offset opposite push so blocks have a longer forward runway
    const restBias = params.F_app > 0.1 ? -maxShiftPx * 0.35 : params.F_app < -0.1 ? maxShiftPx * 0.35 : 0;
    const pairLeft = clamp(
      w / 2 - pairW / 2 + restBias + shiftPx,
      bumperPad,
      w - bumperPad - pairW
    );

    const x1Left = pairLeft;
    const contactX = x1Left + b1W;
    const x2Right = contactX + b2W;
    const b1Top = floorY - b1H;
    const b2Top = floorY - b2H;
    const b1Cx = x1Left + b1W / 2;
    const b2Cx = contactX + b2W / 2;
    const b1Cy = floorY - b1H / 2;
    const b2Cy = floorY - b2H / 2;
    const highestTop = Math.min(b1Top, b2Top);

    // Equal-Δt stroboscopic dots along the track at the contact seam
    if (state.strobe.length > 0) {
      ctx.save();
      ctx.fillStyle = theme.isDark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(91, 33, 182, 0.55)';
      for (const sx of state.strobe) {
        const dotShift = clamp(sx, -maxRunM, maxRunM) * (maxShiftPx / maxRunM);
        const dotPairLeft = clamp(
          w / 2 - pairW / 2 + restBias + dotShift,
          bumperPad,
          w - bumperPad - pairW
        );
        ctx.beginPath();
        ctx.arc(dotPairLeft + b1W, floorY - 4 * s, 2.7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Left & right bumper posts
    for (const bx of [bumperPad - 2, w - bumperPad + 2]) {
      ctx.save();
      ctx.strokeStyle = theme.axis;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, floorY);
      ctx.lineTo(bx, floorY - 20 * s);
      ctx.stroke();
      ctx.restore();
      scene.addBox(bx - 3 * s, floorY - 20 * s, 6 * s, 20 * s, 3 * s);
    }

    const dim1 = params.focus === 'block2';
    const dim2 = params.focus === 'block1';
    const colorF21 = theme.isDark ? '#38bdf8' : '#0284c7'; // Force on Block 1 (matches Block 1 blue)
    const colorF12 = theme.isDark ? '#f472b6' : '#be185d'; // Force on Block 2 (matches Block 2 rose)

    // Block 1 (m_1)
    ctx.save();
    if (dim1) ctx.globalAlpha = 0.25;
    ctx.fillStyle = theme.isDark ? 'rgba(0,0,0,0.4)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(x1Left + 3 * s, b1Top + 3 * s, b1W, b1H);
    ctx.fillStyle = theme.isDark ? '#173654' : '#e0f2fe';
    ctx.strokeStyle = colorF21;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(x1Left, b1Top, b1W, b1H, 2 * s);
    ctx.fill();
    ctx.stroke();

    drawMixedText(
      ctx,
      b1Cx,
      b1Cy,
      [
        { text: 'm', italic: true },
        { text: '1', subscript: true },
      ],
      {
        fontSize: Math.round(18.5 * s),
        color: theme.isDark ? '#e0f2fe' : '#0369a1',
        align: 'center',
        baseline: 'middle',
      }
    );
    ctx.restore();
    scene.addBox(x1Left, b1Top, b1W, b1H, 6 * s);

    // Block 2 (m_2)
    ctx.save();
    if (dim2) ctx.globalAlpha = 0.25;
    ctx.fillStyle = theme.isDark ? 'rgba(0,0,0,0.4)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(contactX + 3 * s, b2Top + 3 * s, b2W, b2H);
    ctx.fillStyle = theme.isDark ? '#4a1d35' : '#fce7f3';
    ctx.strokeStyle = colorF12;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(contactX, b2Top, b2W, b2H, 2 * s);
    ctx.fill();
    ctx.stroke();

    drawMixedText(
      ctx,
      b2Cx,
      b2Cy,
      [
        { text: 'm', italic: true },
        { text: '2', subscript: true },
      ],
      {
        fontSize: Math.round(18.5 * s),
        color: theme.isDark ? '#fce7f3' : '#9d174d',
        align: 'center',
        baseline: 'middle',
      }
    );
    ctx.restore();
    scene.addBox(contactX, b2Top, b2W, b2H, 6 * s);

    // Horizontal force scale (monotonic, uncramped)
    const refForce = Math.max(Math.abs(params.F_app), Math.abs(F12), 16);
    const hLen = (F: number, cap: number) =>
      Math.abs(F) < 0.1 ? 0 : Math.min(cap, 22 * s + (58 * s * Math.abs(F)) / refForce);

    const pairLen = hLen(F12, Math.min(84 * s, contactX - 24 * s, w - contactX - 24 * s));

    if (params.focus === 'both') {
      // Combined two-block view: F_app pushes on outer driven face; F_21 & F_12 sit in clean lane above interface
      if (params.F_app > 0.1) {
        const len = hLen(params.F_app, Math.max(26 * s, x1Left - 20 * s));
        scene.drawVectorWithLabel(ctx, {
          x: x1Left - len,
          y: b1Cy,
          len,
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
          minReach: 20 * s,
          preferredSide: -1,
        });
      } else if (params.F_app < -0.1) {
        const len = hLen(params.F_app, Math.max(26 * s, w - x2Right - 20 * s));
        scene.drawVectorWithLabel(ctx, {
          x: x2Right + len,
          y: b2Cy,
          len,
          angle: Math.PI,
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
          minReach: 20 * s,
          preferredSide: 1,
        });
      }

      if (pairLen > 0) {
        const yPair = highestTop - 26 * s;
        scene.drawVectorWithLabel(ctx, {
          x: contactX,
          y: yPair,
          len: pairLen,
          angle: F21 < 0 ? Math.PI : 0,
          color: colorF21,
          label: [
            { text: 'F', italic: true, vector: true },
            { text: '21', subscript: true },
          ],
          lineWidth: lw,
          fontSize: fs,
          halo: theme.halo,
          adaptDark: true,
          gap: 10 * s,
          minReach: 24 * s,
          preferredSide: 1,
        });
        scene.drawVectorWithLabel(ctx, {
          x: contactX,
          y: yPair,
          len: pairLen,
          angle: F12 >= 0 ? 0 : Math.PI,
          color: colorF12,
          label: [
            { text: 'F', italic: true, vector: true },
            { text: '12', subscript: true },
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
    } else if (params.focus === 'block1') {
      // Isolated Block 1 FBD: all vectors radiate outward from Block 1 faces so m_1 interior stays clear
      if (params.F_app > 0.1) {
        const len = hLen(params.F_app, Math.max(26 * s, w - contactX - 24 * s));
        scene.drawVectorWithLabel(ctx, {
          x: contactX,
          y: b1Cy,
          len,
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
          minReach: 24 * s,
          preferredSide: -1,
        });
      }
      if (pairLen > 0) {
        // F_21 is always leftward on Block 1 (since blocks push, never pull) -> extend left from x1Left
        const len21 = hLen(F21, Math.max(24 * s, x1Left - 22 * s));
        scene.drawVectorWithLabel(ctx, {
          x: x1Left,
          y: b1Cy,
          len: len21,
          angle: Math.PI,
          color: colorF21,
          label: [
            { text: 'F', italic: true, vector: true },
            { text: '21', subscript: true },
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
      const vLen = clamp((24 + Math.sqrt(m1) * 7) * s, 28 * s, 54 * s);
      scene.drawVectorWithLabel(ctx, {
        x: b1Cx,
        y: b1Top,
        len: Math.min(vLen, b1Top - 26 * s),
        angle: -Math.PI / 2,
        color: 'var(--color-normal)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'N,1', subscript: true, italic: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        preferredSide: 1,
      });
      scene.drawVectorWithLabel(ctx, {
        x: b1Cx,
        y: floorY,
        len: Math.min(vLen, h - floorY - 26 * s),
        angle: Math.PI / 2,
        color: 'var(--color-gravity)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'g,1', subscript: true, italic: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        preferredSide: 1,
      });
    } else {
      // Isolated Block 2 FBD: all vectors radiate outward from Block 2 faces so m_2 interior stays clear
      if (params.F_app < -0.1) {
        const len = hLen(params.F_app, Math.max(26 * s, contactX - 24 * s));
        scene.drawVectorWithLabel(ctx, {
          x: contactX,
          y: b2Cy,
          len,
          angle: Math.PI,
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
          minReach: 24 * s,
          preferredSide: 1,
        });
      }
      if (pairLen > 0) {
        // F_12 is always rightward on Block 2 -> extend right from x2Right
        const len12 = hLen(F12, Math.max(24 * s, w - x2Right - 22 * s));
        scene.drawVectorWithLabel(ctx, {
          x: x2Right,
          y: b2Cy,
          len: len12,
          angle: 0,
          color: colorF12,
          label: [
            { text: 'F', italic: true, vector: true },
            { text: '12', subscript: true },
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
      const vLen = clamp((24 + Math.sqrt(m2) * 7) * s, 28 * s, 54 * s);
      scene.drawVectorWithLabel(ctx, {
        x: b2Cx,
        y: b2Top,
        len: Math.min(vLen, b2Top - 26 * s),
        angle: -Math.PI / 2,
        color: 'var(--color-normal)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'N,2', subscript: true, italic: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        preferredSide: -1,
      });
      scene.drawVectorWithLabel(ctx, {
        x: b2Cx,
        y: floorY,
        len: Math.min(vLen, h - floorY - 26 * s),
        angle: Math.PI / 2,
        color: 'var(--color-gravity)',
        label: [
          { text: 'F', italic: true, vector: true },
          { text: 'g,2', subscript: true, italic: true },
        ],
        lineWidth: lw,
        fontSize: fs,
        halo: theme.halo,
        adaptDark: true,
        preferredSide: -1,
      });
    }

    // Shared Acceleration \vec{a} in clear upper sky lane, offset away from vertical \vec{F}_N
    if (Math.abs(a) > 0.02 && !state.atBumper) {
      const aLen = clamp((20 + Math.abs(a) * 8) * s, 24 * s, 52 * s);
      const aOriginX =
        params.focus === 'block1'
          ? b1Cx + (a >= 0 ? 18 * s : -18 * s)
          : params.focus === 'block2'
            ? b2Cx + (a >= 0 ? 18 * s : -18 * s)
            : contactX;
      const aOriginY =
        params.focus === 'both'
          ? Math.max(26 * s, highestTop - 68 * s)
          : Math.max(26 * s, (params.focus === 'block1' ? b1Top : b2Top) - 20 * s);
      scene.drawVectorWithLabel(ctx, {
        x: aOriginX,
        y: aOriginY,
        len: aLen,
        angle: a >= 0 ? 0 : Math.PI,
        color: 'var(--color-accel)',
        label: [{ text: 'a', italic: true, vector: true }],
        lineWidth: lw * 0.84,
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
        w / 2,
        h - 14 * s,
        [{ text: 'Stopped at bumper — click Play or Reset', sans: true }],
        {
          fontSize: Math.round(13 * s),
          color: theme.isDark ? '#fda4af' : '#991b1b',
          align: 'center',
          baseline: 'bottom',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }
  }, [F12, F21, a, fontsReady, m1, m2, params.F_app, params.focus, stageGen, state.atBumper, state.strobe, state.x, themeRevision]);

  return (
    <SimulationLayout
      title="Newton's 3rd Law"
      description="Compare the equal-and-opposite contact pair across unequal masses and on each isolated block."
      slug="newtons-third-law"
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
            <span className="sim-legend-item" style={{ color: '#db2777' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_{12}" /> (on 2)
            </span>
            <span className="sim-legend-item" style={{ color: '#0284c7' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}_{21}" /> (on 1)
            </span>
            {params.focus !== 'both' && (
              <>
                <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
                  <span className="sim-legend-swatch" aria-hidden="true" />
                  <InlineMath math="\vec{F}_N" />
                </span>
                <span className="sim-legend-item" style={{ color: 'var(--color-gravity)' }}>
                  <span className="sim-legend-swatch" aria-hidden="true" />
                  <InlineMath math="\vec{F}_g" />
                </span>
              </>
            )}
            <span className="sim-legend-item" style={{ color: 'var(--color-accel)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{a}" />
            </span>
            <span className="text-muted" style={{ marginLeft: 'auto', fontSize: 12 }}>
              Drag horizontally to vary <InlineMath math="\vec{F}_{\mathrm{app}}" />
            </span>
          </div>

          <div className="sim-stage" style={{ ['--sim-stage-h' as string]: '420px' }}>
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
                <InlineMath math="a" /> = <strong>{a.toFixed(2)} m/s²</strong>
              </span>
              <span>
                <InlineMath math="F_{12}" /> (on 2 by 1) ={' '}
                <strong>{F12 >= 0 ? `+${F12.toFixed(2)}` : F12.toFixed(2)} N</strong>
              </span>
              <span>
                <InlineMath math="F_{21}" /> (on 1 by 2) ={' '}
                <strong>{F21 >= 0 ? `+${F21.toFixed(2)}` : F21.toFixed(2)} N</strong>
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            At the interface between the two blocks, the contact forces form an interaction pair that
            is equal in magnitude and opposite in direction at every instant:
          </p>
          <BlockMath math="\vec{F}_{12} = -\vec{F}_{21}" />
          <p>
            Because <InlineMath math="\vec{F}_{12}" /> acts on Block 2 while{' '}
            <InlineMath math="\vec{F}_{21}" /> acts on Block 1, they belong to different free-body
            diagrams and never cancel on a single block. Together the blocks share acceleration{' '}
            <InlineMath math="a = F_{\text{app}} / (m_1 + m_2)" />:
          </p>
          <BlockMath math="|\vec{F}_{12}| = |\vec{F}_{21}| = \begin{cases} m_2 |a| & \text{if } F_{\text{app}} > 0 \text{ pushes } m_1 \text{ into } m_2 \\ m_1 |a| & \text{if } F_{\text{app}} < 0 \text{ pushes } m_2 \text{ into } m_1 \end{cases}" />
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="n3-focus">Diagram</label>
            <select
              id="n3-focus"
              value={params.focus}
              onChange={(e) => setParams((p) => ({ ...p, focus: normalizeFocus(e.target.value) }))}
            >
              <option value="both">Both blocks</option>
              <option value="block1">Block 1 only (m₁)</option>
              <option value="block2">Block 2 only (m₂)</option>
            </select>
          </div>

          <ControlRow
            label={
              <>
                Mass <InlineMath math="m_1" /> (kg)
              </>
            }
            name="m1"
            min="0.5"
            max="20"
            step="0.5"
            value={params.m1}
            onChange={handleChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, m1: DEFAULT_PARAMS.m1 }));
            }}
          />
          <ControlRow
            label={
              <>
                Mass <InlineMath math="m_2" /> (kg)
              </>
            }
            name="m2"
            min="0.5"
            max="20"
            step="0.5"
            value={params.m2}
            onChange={handleChange}
            onReset={() => {
              resetMotion();
              setParams((p) => ({ ...p, m2: DEFAULT_PARAMS.m2 }));
            }}
          />
          <ControlRow
            label={
              <>
                Applied <InlineMath math="F_{\text{app}}" /> (N)
              </>
            }
            name="F_app"
            min="-50"
            max="50"
            step="1"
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
    <label htmlFor={`n3-${name}`}>{label}</label>
    <input
      id={`n3-${name}`}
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
