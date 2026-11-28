import type { SimulationEntry, TopicGroup } from './types';
import { TOPIC_GROUP_ORDER } from './types';
import { instantaneousVelocityGuide } from './guides/instantaneous-velocity';
import { frictionGuide } from './guides/friction';
import { circularMotionGuide } from './guides/circular-motion';
import { newtonsThirdLawGuide } from './guides/newtons-third-law';
import { newtonsSecondLawCartGuide } from './guides/newtons-second-law-cart';
import { forceTableGuide } from './guides/force-table-equilibrium';
import { workEnergyTrackGuide } from './guides/work-energy-track';
import { fixedAxisRotationGuide } from './guides/fixed-axis-rotation';
import { kinematicsGraphsGuide } from './guides/kinematics-graphs';
import { rotationalKinematicsGuide } from './guides/rotational-kinematics';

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
    guide: circularMotionGuide,
  },

  // ── Unit 2: Dynamics & Forces ──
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
    guide: newtonsSecondLawCartGuide,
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
    guide: frictionGuide,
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
    guide: newtonsThirdLawGuide,
  },
  {
    slug: 'force-table-equilibrium',
    title: 'Static Equilibrium: Force Table',
    shortTitle: 'Force Table Equilibrium',
    topicGroup: 'forces',
    blurb: 'Resolve forces into components and construct the resultant $\\vec{R}$ and equilibrant $\\vec{E}$.',
    icon: 'scale',
    simPath: '/simulations/force-table-equilibrium',
    guidePath: '/guides/force-table-equilibrium',
    learningGoalOneLiner: 'Apply $\\Sigma\\vec{F} = \\vec{0}$ with force-table vectors and components.',
    guide: forceTableGuide,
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
