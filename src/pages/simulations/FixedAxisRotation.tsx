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
  type CanvasTheme,
} from '../../components/physics/drawUtils';
import { SimulationLayout } from '../../components/layout/SimulationLayout';
import { useCanvasStage } from '../../hooks/useCanvasStage';
import { parseUrlParams } from '../../hooks/useUrlSync';
import { PredictionGate } from '../../components/pedagogy/PredictionGate';
import { predictionChallenges } from '../../content/predictionChallenges';

type BodyPreset = 'solid-disk' | 'hoop' | 'rod-center' | 'rod-end';
type NumericParam =
  | 'mass'
  | 'size'
  | 'force'
  | 'forceRadius'
  | 'forceAngleDeg'
  | 'brakeTorque'
  | 'omega0';

type Params = {
  preset: BodyPreset;
  mass: number;
  size: number;
  force: number;
  forceRadius: number;
  forceAngleDeg: number;
  brakeTorque: number;
  omega0: number;
  compareDiskHoop: boolean;
  showDecomposition: boolean;
  showTangentialSpeed: boolean;
};

type RotationState = {
  theta: number;
  omega: number;
  work: number;
  altTheta: number;
  altOmega: number;
  time: number;
};

type BodyModel = {
  label: string;
  dimensionLabel: string;
  dimensionSymbol: 'R' | 'L';
  inertia: number;
  forceRadiusMax: number;
  trackingRadius: number;
  visualExtent: number;
  shape: BodyPreset;
};

const OMEGA_EPS = 0.02;
const TWO_PI = Math.PI * 2;
const SPEED_OPTIONS = [0.25, 0.5, 1] as const;

const initialParams: Params = {
  preset: 'solid-disk',
  mass: 4,
  size: 1.6,
  force: 12,
  forceRadius: 1.2,
  forceAngleDeg: 65,
  brakeTorque: 0,
  omega0: 0,
  compareDiskHoop: false,
  showDecomposition: false,
  showTangentialSpeed: true,
};

const bodyOptions: { value: BodyPreset; label: string }[] = [
  { value: 'solid-disk', label: 'Solid disk (½MR²)' },
  { value: 'hoop', label: 'Thin hoop (MR²)' },
  { value: 'rod-center', label: 'Rod about center (¹⁄₁₂ML²)' },
  { value: 'rod-end', label: 'Rod about end (⅓ML²)' },
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getForceRadiusMax(preset: BodyPreset, size: number) {
  return preset === 'rod-center' ? Math.max(size / 2, 0.1) : Math.max(size, 0.1);
}

function sanitizeParams(p: Params): Params {
  const preset: BodyPreset =
    p.preset === 'solid-disk' || p.preset === 'hoop' || p.preset === 'rod-center' || p.preset === 'rod-end'
      ? p.preset
      : 'solid-disk';
  const size = clamp(Number.isFinite(p.size) ? p.size : initialParams.size, 0.2, 4.0);
  const rMax = getForceRadiusMax(preset, size);
  return {
    preset,
    mass: clamp(Number.isFinite(p.mass) ? p.mass : initialParams.mass, 0.5, 12),
    size,
    force: clamp(Number.isFinite(p.force) ? p.force : initialParams.force, 0, 30),
    forceRadius: clamp(Number.isFinite(p.forceRadius) ? p.forceRadius : Math.min(initialParams.forceRadius, rMax), 0, rMax),
    forceAngleDeg: clamp(Number.isFinite(p.forceAngleDeg) ? p.forceAngleDeg : initialParams.forceAngleDeg, -180, 180),
    brakeTorque: clamp(Number.isFinite(p.brakeTorque) ? p.brakeTorque : 0, 0, 12),
    omega0: clamp(Number.isFinite(p.omega0) ? p.omega0 : 0, -6, 6),
    compareDiskHoop: Boolean(p.compareDiskHoop),
    showDecomposition: p.showDecomposition ?? false,
    showTangentialSpeed: p.showTangentialSpeed ?? true,
  };
}

export default function FixedAxisRotation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const geomRef = useRef({ pivotX: 320, pivotY: 220, forceX: 400, forceY: 220, theta: 0 });
  const draggingAngleRef = useRef(false);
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
    sanitizeParams(parseUrlParams(searchParams, initialParams))
  );

  const [playbackRate, setPlaybackRate] = useState<number>(0.5);
  const [showValues, setShowValues] = useState<boolean>(false);
  const [hoverForceTip, setHoverForceTip] = useState<boolean>(false);
  const [isDraggingAngle, setIsDraggingAngle] = useState<boolean>(false);

  const [state, setState] = useState<RotationState>(() => ({
    theta: 0,
    omega: params.omega0,
    work: 0,
    altTheta: 0,
    altOmega: params.omega0,
    time: 0,
  }));

  const resetSig = `${params.preset}|${params.mass}|${params.size}|${params.omega0}|${params.compareDiskHoop}`;
  const [prevResetSig, setPrevResetSig] = useState(resetSig);

  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    const next = sanitizeParams(parseUrlParams(searchParams, params));
    setParams(next);
    const nextSig = `${next.preset}|${next.mass}|${next.size}|${next.omega0}|${next.compareDiskHoop}`;
    if (nextSig !== prevResetSig) {
      setPrevResetSig(nextSig);
      setState({
        theta: 0,
        omega: next.omega0,
        work: 0,
        altTheta: 0,
        altOmega: next.omega0,
        time: 0,
      });
    }
  } else if (resetSig !== prevResetSig) {
    setPrevResetSig(resetSig);
    setState({
      theta: 0,
      omega: params.omega0,
      work: 0,
      altTheta: 0,
      altOmega: params.omega0,
      time: 0,
    });
  }

  const resetState = useCallback(
    (omega0 = params.omega0) => {
      setState({
        theta: 0,
        omega: omega0,
        work: 0,
        altTheta: 0,
        altOmega: omega0,
        time: 0,
      });
    },
    [params.omega0]
  );

  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const preset = e.target.value as BodyPreset;
    setParams((prev) =>
      sanitizeParams({
        ...prev,
        preset,
        compareDiskHoop: preset === 'solid-disk' || preset === 'hoop' ? prev.compareDiskHoop : false,
      })
    );
  };

  const handleNumericChange = (name: NumericParam, rawValue: number) => {
    if (!Number.isFinite(rawValue)) return;
    setParams((prev) => sanitizeParams({ ...prev, [name]: rawValue }));
  };

  const stepSingleBody = (
    theta: number,
    omega: number,
    inertia: number,
    p: Params,
    dt: number
  ): { theta: number; omega: number; dTheta: number; netTorque: number } => {
    const torques = getTorques(p, omega);
    const alpha = torques.netTorque / Math.max(inertia, 1e-6);
    let stepDt = dt;
    let dTheta = omega * stepDt + 0.5 * alpha * stepDt * stepDt;
    let nextOmega = omega + alpha * stepDt;

    const brakeCanHold = p.brakeTorque > 0 && Math.abs(torques.appliedTorque) <= p.brakeTorque;
    const crossesRest = Math.abs(omega) > OMEGA_EPS && omega * nextOmega < 0;
    if (brakeCanHold && crossesRest && Math.abs(alpha) > 1e-9) {
      stepDt = clamp(-omega / alpha, 0, dt);
      dTheta = omega * stepDt + 0.5 * alpha * stepDt * stepDt;
      nextOmega = 0;
    }

    return {
      theta: theta + dTheta,
      omega: Math.abs(nextOmega) < OMEGA_EPS && brakeCanHold ? 0 : nextOmega,
      dTheta,
      netTorque: torques.netTorque,
    };
  };

  const physicsStep = useCallback(
    (dt: number) => {
      const effDt = dt * playbackRate;
      if (effDt <= 0) return;
      setState((prev) => {
        const model = getBodyModel(params);
        const primary = stepSingleBody(prev.theta, prev.omega, model.inertia, params, effDt);

        const altPreset: BodyPreset = params.preset === 'hoop' ? 'solid-disk' : 'hoop';
        const altModel = getBodyModel({ ...params, preset: altPreset });
        const alt = stepSingleBody(prev.altTheta, prev.altOmega, altModel.inertia, params, effDt);

        const nextWork = prev.work + primary.netTorque * primary.dTheta;
        if (!Number.isFinite(primary.theta) || !Number.isFinite(primary.omega)) {
          return {
            theta: 0,
            omega: params.omega0,
            work: 0,
            altTheta: 0,
            altOmega: params.omega0,
            time: 0,
          };
        }

        return {
          theta: primary.theta,
          omega: primary.omega,
          work: nextWork,
          altTheta: alt.theta,
          altOmega: alt.omega,
          time: prev.time + effDt,
        };
      });
    },
    [params, playbackRate]
  );

  const { isRunning, toggle, pause, reset, start } = usePhysicsEngine({
    onStep: physicsStep,
    onReset: () => resetState(params.omega0),
    maxDt: 0.035,
    fixedDt: 0.01,
  });

  const handleStep = () => {
    if (isRunning) pause();
    const dt = 0.08;
    setState((prev) => {
      const model = getBodyModel(params);
      const primary = stepSingleBody(prev.theta, prev.omega, model.inertia, params, dt);
      const altPreset: BodyPreset = params.preset === 'hoop' ? 'solid-disk' : 'hoop';
      const altModel = getBodyModel({ ...params, preset: altPreset });
      const alt = stepSingleBody(prev.altTheta, prev.altOmega, altModel.inertia, params, dt);
      return {
        theta: primary.theta,
        omega: primary.omega,
        work: prev.work + primary.netTorque * primary.dTheta,
        altTheta: alt.theta,
        altOmega: alt.omega,
        time: prev.time + dt,
      };
    });
  };

  const handleApplyChallenge = useCallback(
    (setup: Record<string, unknown>) => {
      setParams((prev) => {
        const next = sanitizeParams({ ...prev, ...(setup as Partial<Params>) });
        resetState(next.omega0);
        return next;
      });
    },
    [resetState]
  );

  const challengeContent = (
    <PredictionGate
      challenges={predictionChallenges['fixed-axis-rotation']}
      onApplySetup={handleApplyChallenge}
      onRunSim={start}
    />
  );

  // ── Direct Pointer Dragging on Force Vector Tip to Adjust φ ───────────────
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (params.force < 0.2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { forceX, forceY } = geomRef.current;
    if (Math.hypot(px - forceX, py - forceY) < 42) {
      if (isRunning) pause();
      draggingAngleRef.current = true;
      setIsDraggingAngle(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const { forceX, forceY, theta } = geomRef.current;
    if (draggingAngleRef.current) {
      const worldAng = Math.atan2(-(py - forceY), px - forceX);
      let phiDeg = Math.round(((worldAng - theta) * 180) / Math.PI);
      while (phiDeg > 180) phiDeg -= 360;
      while (phiDeg < -180) phiDeg += 360;
      setParams((prev) => ({ ...prev, forceAngleDeg: phiDeg }));
    } else {
      setHoverForceTip(params.force >= 0.2 && Math.hypot(px - forceX, py - forceY) < 36);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingAngleRef.current) {
      draggingAngleRef.current = false;
      setIsDraggingAngle(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const model = getBodyModel(params);
  const torques = getTorques(params, state.omega);
  const alpha = torques.netTorque / Math.max(model.inertia, 1e-6);
  const kineticEnergy = 0.5 * model.inertia * state.omega * state.omega;
  const tangentialSpeed = state.omega * model.trackingRadius;
  const thetaWrapped = wrapSigned(state.theta);
  const radiusMax = getForceRadiusMax(params.preset, params.size);

  const canCompareDiskHoop = params.preset === 'solid-disk' || params.preset === 'hoop';
  const compareActive = params.compareDiskHoop && canCompareDiskHoop;
  const diskInertia = 0.5 * params.mass * params.size * params.size;
  const hoopInertia = params.mass * params.size * params.size;
  const diskAlpha = torques.netTorque / Math.max(diskInertia, 1e-6);
  const hoopAlpha = torques.netTorque / Math.max(hoopInertia, 1e-6);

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

    const pivotX = width / 2;
    const pivotY = height / 2 + 4;
    const maxBodyR = Math.max(46, Math.min(width, height) * 0.31);
    const minBodyR = Math.max(36, maxBodyR * 0.48);
    const bodyExtentPx =
      minBodyR + ((clamp(model.visualExtent, 0.1, 4) - 0.1) / 3.9) * (maxBodyR - minBodyR);
    const pxPerMeter = bodyExtentPx / Math.max(model.visualExtent, 1e-4);

    const theta = wrapUnsigned(state.theta);
    const screenTheta = -theta;
    const radOutX = Math.cos(screenTheta);
    const radOutY = Math.sin(screenTheta);
    const forcePoint = pointFromPivot(pivotX, pivotY, params.forceRadius * pxPerMeter, theta);
    geomRef.current = {
      pivotX,
      pivotY,
      forceX: forcePoint.x,
      forceY: forcePoint.y,
      theta,
    };

    // 1. Reference horizontal line (θ = 0)
    ctx.save();
    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(pivotX - bodyExtentPx - 28 * s, pivotY);
    ctx.lineTo(pivotX + bodyExtentPx + 28 * s, pivotY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Primary rotating rigid body
    drawBody(ctx, model, pivotX, pivotY, theta, bodyExtentPx, theme, s);

    // 3. Optional Ghost Comparison Wheel (Compare disk vs hoop)
    if (compareActive) {
      const ghostTheta = wrapUnsigned(state.altTheta);
      const isPrimaryDisk = params.preset === 'solid-disk';
      drawGhostComparisonWheel(ctx, pivotX, pivotY, ghostTheta, bodyExtentPx, isPrimaryDisk, theme, s);

      const cmpText = isPrimaryDisk
        ? `Disk α = ${diskAlpha.toFixed(2)} rad/s²  |  Ghost hoop α = ${hoopAlpha.toFixed(2)} rad/s²`
        : `Hoop α = ${hoopAlpha.toFixed(2)} rad/s²  |  Ghost disk α = ${diskAlpha.toFixed(2)} rad/s²`;
      drawMixedText(ctx, 14, 14, [{ text: cmpText, sans: true }], {
        fontSize: Math.round(12 * s),
        color: theme.ink,
        align: 'left',
        baseline: 'top',
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // 4. Fixed pivot axle
    ctx.save();
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 6.5 * s, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = theme.paper;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // 5. Lever-arm vector \vec{r} from pivot to force application point (smooth body-frame label)
    if (params.forceRadius > 0.02) {
      const rLenPx = params.forceRadius * pxPerMeter;
      const rColor = theme.isDark ? '#cbd5e1' : '#334155';
      drawArrow(ctx, pivotX, pivotY, rLenPx, screenTheta, rColor, 2.8 * s, theme.halo);

      ctx.save();
      ctx.fillStyle = resolveColor('var(--color-force-app)', true);
      ctx.beginPath();
      ctx.arc(forcePoint.x, forcePoint.y, 4.8 * s, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      if (rLenPx >= 26 * s) {
        const phiSign = Math.sin(torques.phi) >= 0 ? 1 : -1;
        // Place \vec{r} smoothly on the side of the lever arm opposite \vec{F}_t
        const rSideX = -phiSign * Math.sin(screenTheta);
        const rSideY = phiSign * Math.cos(screenTheta);
        drawSmoothLabel(ctx, [{ text: 'r', italic: true, vector: true }], {
          anchorX: pivotX + radOutX * (rLenPx * 0.52),
          anchorY: pivotY + radOutY * (rLenPx * 0.52),
          dirX: rSideX,
          dirY: rSideY,
          gap: 8 * s,
          fontSize: Math.round(15 * s),
          color: rColor,
          halo: theme.halo,
          adaptDark: true,
        });
      }
    }

    // 6. Torque curved sense indicator outside the rim
    const torqueArcR = bodyExtentPx + 22 * s;
    if (Math.abs(torques.netTorque) > 0.02) {
      const startA = torques.netTorque > 0 ? 2.15 : -2.15;
      const sweepA = Math.sign(torques.netTorque) * 0.85;
      const tauColor = theme.isDark ? '#fdba74' : '#9a3412';
      drawCurvedArrow(ctx, pivotX, pivotY, torqueArcR, startA, sweepA, tauColor, 2.8 * s, true);
      const tauLbl = pointFromPivot(pivotX, pivotY, torqueArcR + 16 * s, startA + sweepA * 0.5);
      drawMixedText(
        ctx,
        tauLbl.x,
        tauLbl.y,
        [
          { text: 'τ', italic: true },
          { text: 'net', subscript: true },
        ],
        {
          fontSize: Math.round(14.5 * s),
          color: tauColor,
          align: 'center',
          baseline: 'middle',
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }

    // 7. Force vector \vec{F} and optional resolved components \vec{F}_r, \vec{F}_t (smooth C^∞ labels!)
    if (params.force >= 0.05) {
      const forceScale = 3.0 * s;
      const forceAngle = -(theta + torques.phi);
      const forceLen = clamp(params.force * forceScale, 20 * s, 92 * s);
      const fEndX = forcePoint.x + forceLen * Math.cos(forceAngle);
      const fEndY = forcePoint.y + forceLen * Math.sin(forceAngle);

      const radialDir = -(theta + (torques.radialForce >= 0 ? 0 : Math.PI));
      const radialLen =
        params.showDecomposition && Math.abs(torques.radialForce) > 0.08
          ? Math.max(12 * s, Math.abs(torques.radialForce) * forceScale)
          : 0;
      const tangentDir = -(theta + Math.sign(torques.tangentialForce || 1) * (Math.PI / 2));
      const tangentLen =
        params.showDecomposition && Math.abs(torques.tangentialForce) > 0.08
          ? Math.max(12 * s, Math.abs(torques.tangentialForce) * forceScale)
          : 0;

      if (radialLen > 0 && tangentLen > 0) {
        const rTipX = forcePoint.x + radialLen * Math.cos(radialDir);
        const rTipY = forcePoint.y + radialLen * Math.sin(radialDir);
        const tTipX = forcePoint.x + tangentLen * Math.cos(tangentDir);
        const tTipY = forcePoint.y + tangentLen * Math.sin(tangentDir);
        ctx.save();
        ctx.strokeStyle = theme.axis;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(rTipX, rTipY);
        ctx.lineTo(fEndX, fEndY);
        ctx.lineTo(tTipX, tTipY);
        ctx.stroke();
        ctx.restore();
      }

      if (radialLen > 0) {
        const frColor = resolveColor('var(--color-normal)', true);
        ctx.save();
        ctx.setLineDash([5, 4]);
        const tipFr = drawArrow(ctx, forcePoint.x, forcePoint.y, radialLen, radialDir, frColor, 3.0 * s, theme.halo);
        ctx.restore();
        const tUx = Math.cos(tangentDir);
        const tUy = Math.sin(tangentDir);
        drawSmoothLabel(
          ctx,
          [
            { text: 'F', italic: true, vector: true },
            { text: 'r', italic: true, subscript: true },
          ],
          {
            anchorX: tipFr.hx,
            anchorY: tipFr.hy,
            dirX: Math.cos(radialDir),
            dirY: Math.sin(radialDir),
            normalX: -tUx,
            normalY: -tUy,
            normalShift: 6 * s,
            gap: 8 * s,
            fontSize: Math.round(15.5 * s),
            color: frColor,
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }

      if (tangentLen > 0) {
        const ftColor = resolveColor('var(--color-accel-tangential)', true);
        const tipFt = drawArrow(ctx, forcePoint.x, forcePoint.y, tangentLen, tangentDir, ftColor, 3.6 * s, theme.halo);
        drawSmoothLabel(
          ctx,
          [
            { text: 'F', italic: true, vector: true },
            { text: 't', italic: true, subscript: true },
          ],
          {
            anchorX: tipFt.hx,
            anchorY: tipFt.hy,
            dirX: Math.cos(tangentDir),
            dirY: Math.sin(tangentDir),
            gap: 8 * s,
            fontSize: Math.round(16 * s),
            color: ftColor,
            halo: theme.halo,
            adaptDark: true,
          }
        );
      }

      const fColor = resolveColor('var(--color-force-app)', true);
      const tipF = drawArrow(ctx, forcePoint.x, forcePoint.y, forceLen, forceAngle, fColor, 4.2 * s, theme.halo);
      drawSmoothLabel(ctx, [{ text: 'F', italic: true, vector: true }], {
        anchorX: tipF.hx,
        anchorY: tipF.hy,
        dirX: Math.cos(forceAngle),
        dirY: Math.sin(forceAngle),
        gap: 9 * s,
        fontSize: Math.round(17 * s),
        color: fColor,
        halo: theme.halo,
        adaptDark: true,
      });
    }

    // 8. Antipodal rim tracking marker and smoothly growing tangential speed vector \vec{v}_t
    const placeAntipodal =
      (model.shape === 'solid-disk' || model.shape === 'hoop' || model.shape === 'rod-center') &&
      params.force >= 0.05 &&
      params.forceRadius > 0.08;
    const speedTheta = placeAntipodal ? theta + Math.PI : theta;
    const speedOrigin = pointFromPivot(pivotX, pivotY, model.trackingRadius * pxPerMeter, speedTheta);

    ctx.save();
    ctx.fillStyle = theme.paper;
    ctx.strokeStyle = resolveColor('var(--color-vel)', true);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(speedOrigin.x, speedOrigin.y, 5.2 * s, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const vLen = Math.abs(tangentialSpeed) <= 0.03 ? 0 : 84 * s * Math.tanh(Math.abs(tangentialSpeed) / 10);
    if (params.showTangentialSpeed && vLen >= 3) {
      const vDir = -(speedTheta + Math.sign(tangentialSpeed) * (Math.PI / 2));
      const vColor = resolveColor('var(--color-vel)', true);
      const tipV = drawArrow(ctx, speedOrigin.x, speedOrigin.y, vLen, vDir, vColor, 3.6 * s, theme.halo);
      const spOutX = Math.cos(-speedTheta);
      const spOutY = Math.sin(-speedTheta);
      drawSmoothLabel(
        ctx,
        [
          { text: 'v', italic: true, vector: true },
          { text: 't', italic: true, subscript: true },
        ],
        {
          anchorX: tipV.hx,
          anchorY: tipV.hy,
          dirX: Math.cos(vDir),
          dirY: Math.sin(vDir),
          normalX: spOutX,
          normalY: spOutY,
          normalShift: 5 * s,
          gap: 8 * s,
          fontSize: Math.round(15.5 * s),
          color: vColor,
          halo: theme.halo,
          adaptDark: true,
        }
      );
    }
  }, [
    alpha,
    compareActive,
    diskAlpha,
    fontsReady,
    hoopAlpha,
    model,
    params,
    stageGen,
    state,
    tangentialSpeed,
    thetaWrapped,
    themeRevision,
    torques,
  ]);

  const torqueBadge =
    Math.abs(torques.netTorque) < 0.01
      ? { label: 'Zero net torque', cls: 'is-static' }
      : torques.netTorque > 0
        ? { label: 'CCW torque (+τ)', cls: 'is-static' }
        : { label: 'CW torque (−τ)', cls: 'is-kinetic' };

  return (
    <SimulationLayout
      title="Torque and Fixed-Axis Rotation"
      description="Explore how lever arm $\vec{r}$, force angle $\phi$, and moment of inertia $I$ govern angular acceleration $\alpha = \tau_{\text{net}} / I$."
      slug="fixed-axis-rotation"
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
            <span className="sim-legend-item" style={{ color: 'var(--color-force-app)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{F}" />
            </span>
            {params.showDecomposition && (
              <>
                <span className="sim-legend-item" style={{ color: 'var(--color-accel-tangential)' }}>
                  <span className="sim-legend-swatch" aria-hidden="true" />
                  <InlineMath math="\vec{F}_t" />
                </span>
                <span className="sim-legend-item" style={{ color: 'var(--color-normal)' }}>
                  <span className="sim-legend-swatch" aria-hidden="true" />
                  <InlineMath math="\vec{F}_r" />
                </span>
              </>
            )}
            <span className="sim-legend-item" style={{ color: 'var(--text-secondary)' }}>
              <span className="sim-legend-swatch" aria-hidden="true" />
              <InlineMath math="\vec{r}" />
            </span>
            {params.showTangentialSpeed && (
              <span className="sim-legend-item" style={{ color: 'var(--color-vel)' }}>
                <span className="sim-legend-swatch" aria-hidden="true" />
                <InlineMath math="\vec{v}_t" />
              </span>
            )}
            <span className={`sim-regime-badge ${torqueBadge.cls}`}>{torqueBadge.label}</span>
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
                cursor: isDraggingAngle ? 'grabbing' : hoverForceTip ? 'grab' : 'default',
                touchAction: 'none',
              }}
            />
          </div>

          {showValues && (
            <div className="sim-canvas-footer">
              <span>
                <InlineMath math="I" /> = <strong>{formatNumber(model.inertia)} kg·m²</strong>,{' '}
                <InlineMath math="\tau_{\text{net}}" /> ={' '}
                <strong>{formatNumber(torques.netTorque)} N·m</strong>,{' '}
                <InlineMath math="\alpha" /> = <strong>{formatNumber(alpha)} rad/s²</strong>
              </span>
              <span style={{ marginLeft: 'auto' }}>
                <InlineMath math="\omega" /> = <strong>{formatNumber(state.omega)} rad/s</strong>,{' '}
                <InlineMath math="v_t" /> = <strong>{formatNumber(tangentialSpeed)} m/s</strong>,{' '}
                <InlineMath math="K_{\text{rot}}" /> = <strong>{formatNumber(kineticEnergy)} J</strong>
              </span>
            </div>
          )}
        </>
      }
      theoryContent={
        <div style={{ padding: '12px 4px 4px', fontSize: '15px', lineHeight: '1.6' }}>
          <p>
            Torque depends on the lever arm <InlineMath math="r" />, force magnitude{' '}
            <InlineMath math="F" />, and angle <InlineMath math="\phi" /> between{' '}
            <InlineMath math="\vec{r}" /> and <InlineMath math="\vec{F}" />. Only the tangential
            component <InlineMath math="F_t = F\sin\phi" /> produces torque about the axle:
          </p>
          <BlockMath math="\tau = rF\sin\phi = rF_t, \qquad \tau_{\text{net}} = I\alpha" />
          <p>
            Rotational kinetic energy and rim speed mirror translational dynamics (
            <InlineMath math="F \leftrightarrow \tau" />, <InlineMath math="m \leftrightarrow I" />,{' '}
            <InlineMath math="a \leftrightarrow \alpha" />):
          </p>
          <BlockMath math="K_{\text{rot}} = \frac{1}{2}I\omega^2, \qquad v_t = \omega R" />
        </div>
      }
      controlsContent={
        <>
          <div className="sim-select-group">
            <label htmlFor="far-preset">Rigid body</label>
            <select id="far-preset" value={params.preset} onChange={handlePresetChange}>
              {bodyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <ControlRow
            label={
              <>
                Mass <InlineMath math="M" /> (kg)
              </>
            }
            name="mass"
            min={0.5}
            max={12}
            step={0.5}
            value={params.mass}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('mass', initialParams.mass)}
          />
          <ControlRow
            label={
              <>
                {model.dimensionLabel} <InlineMath math={model.dimensionSymbol} /> (m)
              </>
            }
            name="size"
            min={0.2}
            max={4.0}
            step={0.1}
            value={params.size}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('size', initialParams.size)}
          />
          <ControlRow
            label={
              <>
                Force <InlineMath math="F" /> (N)
              </>
            }
            name="force"
            min={0}
            max={30}
            step={0.5}
            value={params.force}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('force', initialParams.force)}
          />
          <ControlRow
            label={
              <>
                Lever arm <InlineMath math="r" /> (m)
              </>
            }
            name="forceRadius"
            min={0}
            max={radiusMax}
            step={0.05}
            value={params.forceRadius}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('forceRadius', Math.min(initialParams.forceRadius, radiusMax))}
          />
          <ControlRow
            label={
              <>
                Angle <InlineMath math="\phi" /> (°)
              </>
            }
            name="forceAngleDeg"
            min={-180}
            max={180}
            step={5}
            value={params.forceAngleDeg}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('forceAngleDeg', initialParams.forceAngleDeg)}
          />
          <ControlRow
            label={<>Brake τ (N·m)</>}
            name="brakeTorque"
            min={0}
            max={12}
            step={0.2}
            value={params.brakeTorque}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('brakeTorque', initialParams.brakeTorque)}
          />
          <ControlRow
            label={
              <>
                Initial <InlineMath math="\omega_0" /> (rad/s)
              </>
            }
            name="omega0"
            min={-6}
            max={6}
            step={0.2}
            value={params.omega0}
            onChange={handleNumericChange}
            onReset={() => handleNumericChange('omega0', initialParams.omega0)}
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
            {canCompareDiskHoop && (
              <label className="sim-toggle-row">
                <input
                  type="checkbox"
                  checked={params.compareDiskHoop}
                  onChange={(e) =>
                    setParams((prev) => ({ ...prev, compareDiskHoop: e.target.checked }))
                  }
                />
                <span>Compare disk vs hoop</span>
              </label>
            )}
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={params.showDecomposition}
                onChange={(e) =>
                  setParams((prev) => ({ ...prev, showDecomposition: e.target.checked }))
                }
              />
              <span>
                Components (<InlineMath math="\vec{F}_t, \vec{F}_r" />)
              </span>
            </label>
            <label className="sim-toggle-row">
              <input
                type="checkbox"
                checked={params.showTangentialSpeed}
                onChange={(e) =>
                  setParams((prev) => ({ ...prev, showTangentialSpeed: e.target.checked }))
                }
              />
              <span>
                Rim <InlineMath math="\vec{v}_t" />
              </span>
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

function getBodyModel(params: Params): BodyModel {
  const mass = Math.max(params.mass, 1e-6);
  const size = Math.max(params.size, 1e-6);

  switch (params.preset) {
    case 'solid-disk':
      return {
        label: 'solid disk',
        dimensionLabel: 'Radius',
        dimensionSymbol: 'R',
        inertia: 0.5 * mass * size * size,
        forceRadiusMax: size,
        trackingRadius: size,
        visualExtent: size,
        shape: params.preset,
      };
    case 'hoop':
      return {
        label: 'hoop',
        dimensionLabel: 'Radius',
        dimensionSymbol: 'R',
        inertia: mass * size * size,
        forceRadiusMax: size,
        trackingRadius: size,
        visualExtent: size,
        shape: params.preset,
      };
    case 'rod-center':
      return {
        label: 'rod about center',
        dimensionLabel: 'Length',
        dimensionSymbol: 'L',
        inertia: (1 / 12) * mass * size * size,
        forceRadiusMax: size / 2,
        trackingRadius: size / 2,
        visualExtent: size / 2,
        shape: params.preset,
      };
    case 'rod-end':
      return {
        label: 'rod about end',
        dimensionLabel: 'Length',
        dimensionSymbol: 'L',
        inertia: (1 / 3) * mass * size * size,
        forceRadiusMax: size,
        trackingRadius: size,
        visualExtent: size,
        shape: params.preset,
      };
  }
}

function getTorques(params: Params, omega: number) {
  const phi = (params.forceAngleDeg * Math.PI) / 180;
  const tangentialForce = params.force * Math.sin(phi);
  const radialForce = params.force * Math.cos(phi);
  const appliedTorque = params.forceRadius * tangentialForce;

  let brakeTorque = 0;
  if (params.brakeTorque > 0) {
    if (Math.abs(omega) < OMEGA_EPS && Math.abs(appliedTorque) <= params.brakeTorque) {
      brakeTorque = -appliedTorque;
    } else {
      const brakeSignSource = Math.abs(omega) >= OMEGA_EPS ? omega : appliedTorque;
      brakeTorque = brakeSignSource === 0 ? 0 : -Math.sign(brakeSignSource) * params.brakeTorque;
    }
  }

  return {
    phi,
    tangentialForce,
    radialForce,
    appliedTorque,
    brakeTorque,
    netTorque: appliedTorque + brakeTorque,
  };
}

function drawBody(
  ctx: CanvasRenderingContext2D,
  model: BodyModel,
  cx: number,
  cy: number,
  theta: number,
  extentPx: number,
  theme: CanvasTheme,
  s: number
) {
  ctx.save();
  if (model.shape === 'solid-disk' || model.shape === 'hoop') {
    if (model.shape === 'solid-disk') {
      ctx.fillStyle = theme.isDark ? '#152942' : '#e0f2fe';
      ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#0284c7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, extentPx, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = theme.isDark ? '#38bdf8' : '#0369a1';
      ctx.lineWidth = 14 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, extentPx, 0, TWO_PI);
      ctx.stroke();
      ctx.strokeStyle = theme.isDark ? '#bae6fd' : '#e0f2fe';
      ctx.lineWidth = 7 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, extentPx, 0, TWO_PI);
      ctx.stroke();
    }

    ctx.strokeStyle = theme.isDark ? 'rgba(203, 213, 225, 0.28)' : 'rgba(71, 85, 105, 0.28)';
    ctx.lineWidth = 1.4;
    for (const angle of [theta, theta + Math.PI / 2]) {
      const a = -angle;
      ctx.beginPath();
      ctx.moveTo(cx - extentPx * Math.cos(a), cy - extentPx * Math.sin(a));
      ctx.lineTo(cx + extentPx * Math.cos(a), cy + extentPx * Math.sin(a));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const startPx = model.shape === 'rod-center' ? -extentPx : 0;
  const endPx = extentPx;
  const start = pointFromPivot(cx, cy, startPx, theta);
  const end = pointFromPivot(cx, cy, endPx, theta);

  ctx.lineCap = 'round';
  ctx.strokeStyle = theme.isDark ? '#7dd3fc' : '#1e293b';
  ctx.lineWidth = 15 * s;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();

  ctx.strokeStyle = theme.isDark ? '#1e3a5f' : '#bfdbfe';
  ctx.lineWidth = 9.5 * s;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.restore();
}

function drawGhostComparisonWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ghostTheta: number,
  extentPx: number,
  ghostIsHoop: boolean,
  theme: CanvasTheme,
  s: number
) {
  const ghostR = extentPx + (ghostIsHoop ? 9 * s : -9 * s);
  const ghostColor = theme.isDark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(180, 83, 9, 0.68)';

  ctx.save();
  ctx.strokeStyle = ghostColor;
  ctx.lineWidth = ghostIsHoop ? 3.2 * s : 2 * s;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(20, ghostR), 0, TWO_PI);
  ctx.stroke();

  // Ghost spoke tracking ghostTheta so learner sees disk rotate 2x faster than hoop
  const ga = -ghostTheta;
  const gx = cx + Math.max(20, ghostR) * Math.cos(ga);
  const gy = cy + Math.max(20, ghostR) * Math.sin(ga);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = ghostColor;
  ctx.beginPath();
  ctx.arc(gx, gy, 4.8 * s, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawCurvedArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startMathAngle: number,
  sweepMathAngle: number,
  color: string,
  lineWidth: number,
  adaptDark = false
) {
  if (Math.abs(sweepMathAngle) < 0.03 || radius < 4) return;
  const resolved = resolveColor(color, adaptDark);
  const steps = 28;
  const direction = Math.sign(sweepMathAngle);

  ctx.save();
  ctx.strokeStyle = resolved;
  ctx.fillStyle = resolved;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = startMathAngle + sweepMathAngle * (i / steps);
    const x = cx + radius * Math.cos(a);
    const y = cy - radius * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const end = startMathAngle + sweepMathAngle;
  const tipX = cx + radius * Math.cos(end);
  const tipY = cy - radius * Math.sin(end);
  const tangentX = -Math.sin(end) * direction;
  const tangentY = -Math.cos(end) * direction;
  const tangentAngle = Math.atan2(tangentY, tangentX);
  const headLen = 9;
  const headWidth = 5.2;

  ctx.translate(tipX, tipY);
  ctx.rotate(tangentAngle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-headLen, -headWidth);
  ctx.lineTo(-headLen, headWidth);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function pointFromPivot(cx: number, cy: number, radiusPx: number, theta: number) {
  return {
    x: cx + radiusPx * Math.cos(theta),
    y: cy - radiusPx * Math.sin(theta),
  };
}

function wrapUnsigned(theta: number) {
  const wrapped = theta % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

function wrapSigned(theta: number) {
  const wrapped = wrapUnsigned(theta);
  return wrapped > Math.PI ? wrapped - TWO_PI : wrapped;
}

function formatNumber(value: number) {
  if (!Number.isFinite(value)) return '0.00';
  if (Math.abs(value) >= 1000) return value.toExponential(2);
  return value.toFixed(2);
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
  name: NumericParam;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (name: NumericParam, value: number) => void;
  onReset?: () => void;
}) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(name, Number.parseFloat(e.target.value));
  };

  return (
    <div className="sim-control-row">
      <label htmlFor={`far-${name}`}>{label}</label>
      <input
        id={`far-${name}`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={handleChange}
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number(value.toFixed(2))}
        aria-label={`${name} numeric value`}
        onChange={handleChange}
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
