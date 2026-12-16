import type { SimulationEntry, TopicGroup } from './types';
import { TOPIC_GROUP_ORDER } from './types';
import { instantaneousVelocityGuide } from './guides/instantaneous-velocity';
import { frictionGuide } from './guides/friction';
import { circularMotionGuide } from './guides/circular-motion';
import { newtonsThirdLawGuide } from './guides/newtons-third-law';
import { newtonsSecondLawCartGuide } from './guides/newtons-second-law-cart';
import { newtonsFirstLawGuide } from './guides/newtons-first-law';
import { forceTableGuide } from './guides/force-table-equilibrium';
import { workEnergyTrackGuide } from './guides/work-energy-track';
import { fixedAxisRotationGuide } from './guides/fixed-axis-rotation';
import { kinematicsGraphsGuide } from './guides/kinematics-graphs';
import { rotationalKinematicsGuide } from './guides/rotational-kinematics';
import { inclinedPlaneGuide } from './guides/inclined-plane';
import { stackedBlocksGuide } from './guides/stacked-blocks';

export const simulations: SimulationEntry[] = [
  // ── Unit 1: Kinematics ──
  {
    slug: 'instantaneous-velocity',
    title: 'Instantaneous Velocity via Tangent',
    shortTitle: 'Instantaneous Velocity',
    topicGroup: 'kinematics',
    blurb: 'Relate the secant slope to the tangent as $\\Delta t$ shrinks on an $x(t)$ graph.',
    icon: 'activity',
    simPath: '/simulations/instantaneous-velocity',
    guidePath: '/guides/instantaneous-velocity',
    learningGoalOneLiner: 'Distinguish average and instantaneous velocity on position–time graphs.',
    presets: [
      { id: 'secant-wide', label: 'Wide secant ($\\Delta t = 3\\,\\mathrm{s}$)', params: { x0: 0, v0: 1, a: 1.5, t1: 2, dt: 3, tMax: 8 } },
      { id: 'tangent-limit', label: 'Near tangent ($\\Delta t = 0.15\\,\\mathrm{s}$)', params: { x0: 0, v0: 1, a: 1.5, t1: 2, dt: 0.15, tMax: 8 } },
      { id: 'apex', label: 'Turnaround apex ($v = 0$)', params: { x0: 0, v0: 6, a: -2, t1: 3, dt: 1.5, tMax: 8 } },
    ],
    guide: instantaneousVelocityGuide,
  },
  {
    slug: 'kinematics-graphs',
    title: 'Kinematics Graphs',
    shortTitle: 'Kinematics Graphs',
    topicGroup: 'kinematics',
    blurb: 'Stacked $x(t)$, $v(t)$, and $a(t)$ graphs connecting curve slopes with signed areas $\\Delta x$ and $\\Delta v$.',
    icon: 'chart',
    simPath: '/simulations/kinematics-graphs',
    guidePath: '/guides/kinematics-graphs',
    learningGoalOneLiner: 'Read slope and signed area on the three standard 1D kinematics graphs.',
    presets: [
      { id: 'const-pos-a', label: 'Constant $+a$', params: { profile: 'const-a', x0: 0, v0: 0, a: 2, tA: 0, tB: 4, tCursor: 2 } },
      { id: 'turnaround', label: 'Turnaround ($v = 0$ at $4\\,\\mathrm{s}$)', params: { profile: 'turnaround', x0: 0, v0: 8, a: -2, tA: 0, tB: 8, tCursor: 4 } },
      { id: 'cruise', label: 'Two-stage cruise', params: { profile: 'cruise', tA: 0, tB: 6, tCursor: 3 } },
      { id: 'braking', label: 'Braking to rest', params: { profile: 'stop', tA: 0, tB: 5, tCursor: 2.5 } },
    ],
    guide: kinematicsGraphsGuide,
  },
  {
    slug: 'circular-motion',
    title: 'Uniform vs Non-Uniform Circular Motion',
    shortTitle: 'Circular Motion',
    topicGroup: 'kinematics',
    blurb: 'Compare velocity $\\vec{v}$ and net acceleration $\\vec{a}$, with optional $\\vec{a}_r$ and $\\vec{a}_t$ components.',
    icon: 'circle',
    simPath: '/simulations/circular-motion',
    guidePath: '/guides/circular-motion',
    learningGoalOneLiner: 'Relate $a_r$ and $a_t$ to changes in direction and speed.',
    presets: [
      { id: 'ucm', label: 'Uniform ($\\alpha = 0$)', params: { R: 4, w0: 1.5, alpha: 0 } },
      { id: 'speeding-up', label: 'Speeding up ($\\alpha > 0$)', params: { R: 4, w0: 1.0, alpha: 0.6 } },
      { id: 'braking', label: 'Slowing down ($\\omega > 0, \\alpha < 0$)', params: { R: 4, w0: 2.4, alpha: -0.6 } },
    ],
    guide: circularMotionGuide,
  },

  // ── Unit 2: Dynamics & Forces (single-body FBDs, then interacting bodies) ──
  {
    slug: 'newtons-first-law',
    title: "Newton's 1st Law: Inertia and Balanced Forces",
    shortTitle: "Newton's 1st Law",
    topicGroup: 'forces',
    blurb: 'Compare rest and steady velocity under $\\Sigma\\vec{F} = \\vec{0}$, or apply a brief push to watch acceleration give way to coasting.',
    icon: 'move-horizontal',
    simPath: '/simulations/newtons-first-law',
    guidePath: '/guides/newtons-first-law',
    learningGoalOneLiner: 'Connect $\\Sigma\\vec{F} = \\vec{0}$ to both rest and constant nonzero velocity.',
    presets: [
      { id: 'cruise-balanced', label: 'Cruising, balanced (10 N = 10 N)', params: { mode: 'steady', mass: 2, v0: 3, F1: 10, F2: 10, tCursor: 0 } },
      { id: 'cruise-free', label: 'Cruising, zero horizontal force', params: { mode: 'steady', mass: 2, v0: 3.5, F1: 0, F2: 0, tCursor: 0 } },
      { id: 'pulse-coast', label: '1 s push then coast', params: { mode: 'pulse', mass: 2, v0: 0, F1: 12, F2: 0, tCursor: 0 } },
      { id: 'rest-balanced', label: 'At rest, balanced', params: { mode: 'steady', mass: 2, v0: 0, F1: 8, F2: 8, tCursor: 0 } },
    ],
    guide: newtonsFirstLawGuide,
  },
  {
    slug: 'force-table-equilibrium',
    title: 'Static Equilibrium: Force Table',
    shortTitle: 'Force Table Equilibrium',
    topicGroup: 'forces',
    blurb: 'Resolve forces into components and construct the resultant $\\vec{R}$ and equilibrant $\\vec{E}$ ($\\Sigma\\vec{F} = \\vec{0}$).',
    icon: 'scale',
    simPath: '/simulations/force-table-equilibrium',
    guidePath: '/guides/force-table-equilibrium',
    learningGoalOneLiner: 'Apply $\\Sigma\\vec{F} = \\vec{0}$ with force-table vectors and components.',
    presets: [
      { id: 'sym-120', label: 'Symmetric 120° balance', params: { activeCount: 3, f1: 8, a1: 0, f2: 8, a2: 120, f3: 8, a3: 240 } },
      { id: 'right-345', label: '3–4–5 equilibrium', params: { activeCount: 3, f1: 6, a1: 0, f2: 8, a2: 90, f3: 10, a3: 233.13 } },
      { id: 'unbalanced-90', label: 'Unbalanced 90° pair', params: { activeCount: 2, f1: 7, a1: 0, f2: 7, a2: 90 } },
    ],
    guide: forceTableGuide,
  },
  {
    slug: 'friction',
    title: 'Friction vs Applied Force',
    shortTitle: 'Friction vs Applied Force',
    topicGroup: 'forces',
    blurb: 'Identify the static friction threshold $f_{s,\\max}$ and the transition to kinetic friction $f_k$.',
    icon: 'box',
    simPath: '/simulations/friction',
    guidePath: '/guides/friction',
    learningGoalOneLiner: 'Relate static and kinetic friction to the free-body diagram.',
    presets: [
      { id: 'below-limit', label: 'Static hold (below limit)', params: { mass: 4, mu_s: 0.5, mu_k: 0.3, F_app: 12 } },
      { id: 'at-threshold', label: 'At static limit', params: { mass: 4, mu_s: 0.5, mu_k: 0.3, F_app: 19.6 } },
      { id: 'sliding', label: 'Kinetic sliding', params: { mass: 4, mu_s: 0.5, mu_k: 0.3, F_app: 28 } },
    ],
    guide: frictionGuide,
  },
  {
    slug: 'inclined-plane',
    title: 'Inclined Plane & Slipping Angle',
    shortTitle: 'Inclined Plane',
    topicGroup: 'forces',
    blurb: 'Tilted axes, $F_N = mg\\cos\\theta$, and the critical angle $\\theta_c = \\arctan\\mu_s$ where static hold gives way to sliding.',
    icon: 'triangle',
    simPath: '/simulations/inclined-plane',
    guidePath: '/guides/inclined-plane',
    learningGoalOneLiner: 'Resolve $\\vec{F}_g$ along a tilted axis and find the slipping angle $\\theta_c = \\arctan\\mu_s$.',
    presets: [
      { id: 'below-slip', label: 'Static hold (20°)', params: { theta: 20, mass: 4, muS: 0.4, muK: 0.3, fAppUp: 0 } },
      { id: 'near-critical', label: 'Just below $\\theta_c$ (26.5°, $\\mu_s = 0.5$)', params: { theta: 26.5, mass: 4, muS: 0.5, muK: 0.3, fAppUp: 0 } },
      { id: 'sliding-down', label: 'Sliding down (35°)', params: { theta: 35, mass: 4, muS: 0.4, muK: 0.3, fAppUp: 0 } },
      { id: 'frictionless', label: 'Frictionless ramp (30°)', params: { theta: 30, mass: 4, muS: 0, muK: 0, fAppUp: 0 } },
    ],
    guide: inclinedPlaneGuide,
  },
  {
    slug: 'newtons-third-law',
    title: "Newton's 3rd Law",
    shortTitle: "Newton's 3rd Law",
    topicGroup: 'forces',
    blurb: 'Equal-and-opposite contact pairs $\\vec{F}_{12} = -\\vec{F}_{21}$ for two blocks pushed side by side.',
    icon: 'arrow-right',
    simPath: '/simulations/newtons-third-law',
    guidePath: '/guides/newtons-third-law',
    learningGoalOneLiner: 'Distinguish a third-law pair from the net force that produces $\\vec{a}$.',
    presets: [
      { id: 'light-pushes-heavy', label: 'Light pushes heavy (1 : 4)', params: { m1: 1, m2: 4, F_app: 20, focus: 'both' } },
      { id: 'heavy-pushes-light', label: 'Heavy pushes light (4 : 1)', params: { m1: 4, m2: 1, F_app: 20, focus: 'both' } },
      { id: 'equal-masses', label: 'Equal masses', params: { m1: 2.5, m2: 2.5, F_app: 20, focus: 'both' } },
    ],
    guide: newtonsThirdLawGuide,
  },
  {
    slug: 'newtons-second-law-cart',
    title: "Newton's 2nd Law: Cart and Hanging Mass",
    shortTitle: "Newton's 2nd Law Cart",
    topicGroup: 'forces',
    blurb: 'Acceleration, tension, and optional friction for a cart and hanging mass.',
    icon: 'gauge',
    simPath: '/simulations/newtons-second-law-cart',
    guidePath: '/guides/newtons-second-law-cart',
    learningGoalOneLiner: 'Apply $\\Sigma\\vec{F} = m\\vec{a}$ to the combined system and to each free-body diagram.',
    presets: [
      { id: 'light-hanger', label: 'Light hanger (0.4 kg)', params: { mCart: 4, mHanger: 0.4, g: 9.8, frictionEnabled: false, viewMode: 'objects' } },
      { id: 'heavy-hanger', label: 'Heavy hanger (4 kg)', params: { mCart: 1, mHanger: 4, g: 9.8, frictionEnabled: false, viewMode: 'objects' } },
      { id: 'static-hold', label: 'Static friction hold', params: { mCart: 3, mHanger: 0.8, g: 9.8, frictionEnabled: true, muS: 0.4, muK: 0.25, viewMode: 'objects' } },
      { id: 'system-view', label: 'Combined system FBD', params: { mCart: 2, mHanger: 1, g: 9.8, frictionEnabled: false, viewMode: 'system' } },
    ],
    guide: newtonsSecondLawCartGuide,
  },
  {
    slug: 'stacked-blocks',
    title: 'Stacked Blocks: Friction & 3rd-Law Pairs',
    shortTitle: 'Stacked Blocks',
    topicGroup: 'forces',
    blurb: 'Normal and friction pairs between stacked blocks, forward static friction on the top block, and the slipping threshold.',
    icon: 'layers',
    simPath: '/simulations/stacked-blocks',
    guidePath: '/guides/stacked-blocks',
    learningGoalOneLiner: 'Identify both third-law pairs at the interface and find the pull at which the blocks start to slip.',
    presets: [
      { id: 'bottom-locked', label: 'Pull bottom, locked together', params: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 15, muS: 0.4, muK: 0.25, floorRough: false } },
      { id: 'bottom-slip', label: 'Pull bottom, slipping', params: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 33, muS: 0.4, muK: 0.25, floorRough: false } },
      { id: 'top-locked', label: 'Pull top, locked together', params: { pullTarget: 'top', m1: 2, m2: 4, fApp: 9, muS: 0.4, muK: 0.25, floorRough: false } },
      { id: 'rest-pairs', label: 'At rest: normal pair', params: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 0, muS: 0.4, muK: 0.25, floorRough: false } },
    ],
    guide: stackedBlocksGuide,
  },

  // ── Unit 3: Work & Energy ──
  {
    slug: 'work-energy-track',
    title: 'Work and Mechanical Energy on a Track',
    shortTitle: 'Work-Energy Track',
    topicGroup: 'energy',
    blurb: 'Exchange between $K$ and $U_g$ on a track, including turning points and frictional dissipation.',
    icon: 'mountain',
    simPath: '/simulations/work-energy-track',
    guidePath: '/guides/work-energy-track',
    learningGoalOneLiner: 'Account for mechanical energy and turning points on a constrained track.',
    presets: [
      { id: 'valley-ideal', label: 'Frictionless valley', params: { preset: 'valley', mass: 2, startX: -3.2, v0: 0, frictionEnabled: false } },
      { id: 'hill-turn', label: 'Hill turning point', params: { preset: 'hill', mass: 2, startX: -3.4, v0: 3.2, frictionEnabled: false } },
      { id: 'valley-damped', label: 'Damped valley ($\\mu_k = 0.12$)', params: { preset: 'valley', mass: 2, startX: -3.2, v0: 0, frictionEnabled: true, muK: 0.12 } },
    ],
    guide: workEnergyTrackGuide,
  },

  // ── Unit 4: Rotational Dynamics ──
  {
    slug: 'rotational-kinematics',
    title: 'Rotational Kinematics Graphs',
    shortTitle: 'Rotational Kinematics',
    topicGroup: 'rotation',
    blurb: 'Side-by-side wheel and $\\alpha(t), \\omega(t), \\theta(t)$ graphs linking angular rates to rim vectors.',
    icon: 'orbit',
    simPath: '/simulations/rotational-kinematics',
    guidePath: '/guides/rotational-kinematics',
    learningGoalOneLiner: 'Read $\\theta$, $\\omega$, and $\\alpha$ graphs as the rotational analogues of $x$, $v$, and $a$.',
    presets: [
      { id: 'spin-up', label: 'Spin-up from rest', params: { profile: 'const-alpha', R: 0.4, theta0: 0, w0: 0, alpha: 1.5, tA: 0, tB: 4, tCursor: 0 } },
      { id: 'reversal', label: 'Angular reversal ($\\omega = 0$ at $2\\,\\mathrm{s}$)', params: { profile: 'reversal', R: 0.4, theta0: 0, w0: 4, alpha: -2, tA: 0, tB: 4, tCursor: 2 } },
      { id: 'steady-spin', label: 'Steady spin ($\\alpha = 0$)', params: { profile: 'const-omega', R: 0.4, theta0: 0, w0: 3, alpha: 0, tA: 0, tB: 4, tCursor: 0 } },
    ],
    guide: rotationalKinematicsGuide,
  },
  {
    slug: 'fixed-axis-rotation',
    title: 'Torque and Fixed-Axis Rotation',
    shortTitle: 'Fixed-Axis Rotation',
    topicGroup: 'rotation',
    blurb: 'Relate torque $\\tau = rF\\sin\\phi$, moment of inertia $I$, and angular acceleration $\\alpha$.',
    icon: 'rotate-cw',
    simPath: '/simulations/fixed-axis-rotation',
    guidePath: '/guides/fixed-axis-rotation',
    learningGoalOneLiner: 'Use the rotational analogues $\\tau \\leftrightarrow F$, $I \\leftrightarrow m$, and $\\alpha \\leftrightarrow a$.',
    presets: [
      { id: 'tangential', label: 'Tangential pull ($\\phi = 90^\\circ$)', params: { preset: 'solid-disk', mass: 3, size: 0.5, forceMag: 12, leverRatio: 1, forceAngleDeg: 90, brakeTorque: 0, omega0: 0, compareDiskHoop: false } },
      { id: 'radial-zero', label: 'Radial pull ($\\phi = 0^\\circ, \\tau = 0$)', params: { preset: 'solid-disk', mass: 3, size: 0.5, forceMag: 12, leverRatio: 1, forceAngleDeg: 0, brakeTorque: 0, omega0: 0, compareDiskHoop: false } },
      { id: 'disk-vs-hoop', label: 'Disk vs hoop race', params: { preset: 'solid-disk', mass: 3, size: 0.5, forceMag: 12, leverRatio: 1, forceAngleDeg: 90, brakeTorque: 0, omega0: 0, compareDiskHoop: true } },
    ],
    guide: fixedAxisRotationGuide,
  },
];

export function getSimulation(slug: string): SimulationEntry | undefined {
  return simulations.find((s) => s.slug === slug);
}

export function simulationsByTopic(): { group: TopicGroup; items: SimulationEntry[] }[] {
  return TOPIC_GROUP_ORDER.map((group) => ({
    group,
    items: simulations.filter((s) => s.topicGroup === group),
  }));
}

export { TOPIC_GROUP_LABELS, TOPIC_GROUP_ORDER } from './types';
