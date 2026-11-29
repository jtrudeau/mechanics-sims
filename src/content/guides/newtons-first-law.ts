import type { SimGuideContent } from '../types';

export const newtonsFirstLawGuide: SimGuideContent = {
  learningGoals: [
    'State Newton’s first law in inertial frames as $\\sum\\vec{F} = \\vec{0} \\iff \\vec{v} = \\text{constant}$, unifying rest ($\\vec{v} = \\vec{0}$) and steady straight-line motion ($\\vec{v} \\neq \\vec{0}$).',
    'Predict a glider’s motion at the exact instant an applied push drops to zero on a frictionless track.',
    'Explain why steady cruising against an opposing resistive force requires $F_{\\text{right}} = F_{\\text{left}}$ ($\\sum F_x = 0$), not $F_{\\text{right}} > F_{\\text{left}}$.',
    'Distinguish equal-time strobe spacing for uniform motion ($\\Delta x = v_x \\Delta t$ constant) from accelerated motion.',
  ],
  howToUse: [
    'Start with Cruising, balanced forces ($v_0 = 3\\,\\mathrm{m/s}$, $F_1 = F_2 = 10\\,\\mathrm{N}$) and press Play to observe constant velocity under nonzero balanced forces.',
    'Select 1 s push then coast to apply a $1.0\\,\\mathrm{s}$ rightward pulse on $\\vec{F}_1$ from rest, watching $\\vec{a}$ vanish and $v_x(t)$ flatten once the push ends.',
    'Drag horizontally across the $\\Sigma F_x(t)$ or $v_x(t)$ plots to freeze any instant before, during, or after a push.',
    'Compare Strobe marks along the track rail: equal spacing indicates $\\Sigma F_x = 0$, whereas widening or narrowing spacing indicates $\\Sigma F_x \\neq 0$.',
  ],
  watchFors: [
    'Drawing or expecting a forward “force of motion” in the direction of $\\vec{v}$ after a push ends.',
    'Assuming balanced forces ($\\sum\\vec{F} = \\vec{0}$) automatically mean the glider must be at rest ($v_x = 0$).',
    'Claiming that pulling a sled at steady speed against $10\\,\\mathrm{N}$ of friction requires a pull slightly greater than $10\\,\\mathrm{N}$.',
    'Confusing high constant speed (wide, uniform strobe spacing) with nonzero acceleration.',
  ],
  canvasTips: [
    'Forces ($\\vec{F}_1, \\vec{F}_2, \\vec{F}_N, \\vec{F}_g$) attach directly to the glider faces, while kinematic vectors ($\\vec{v}, \\vec{a}$) sit in a separate lane above the free-body diagram.',
    'In Pulse mode, the shaded area under $\\Sigma F_x(t)$ on $[0, 1.0]\\,\\mathrm{s}$ equals the impulse $J_x = m\\Delta v_x$.',
    'Green dots along the lower rail mark glider positions at equal $\\Delta t = 0.5\\,\\mathrm{s}$ intervals.',
  ],
  tryThis:
    'Set $v_0 = +3.0\\,\\mathrm{m/s}$ with $F_1 = 10\\,\\mathrm{N}$ and $F_2 = 10\\,\\mathrm{N}$, press Play, then raise $F_2$ to $12\\,\\mathrm{N}$ and compare the $v_x(t)$ slope and strobe spacing.',
  revisionProblems: [
    {
      id: 'n1-rev-1',
      prompt:
        'A $2.0\\,\\mathrm{kg}$ frictionless glider starts from rest ($v_0 = 0$) and receives a $+8.0\\,\\mathrm{N}$ rightward pulse for $1.0\\,\\mathrm{s}$ ($F_2 = 0$). What are $\\Sigma F_x$ and $v_x$ at $t = 3.0\\,\\mathrm{s}$?',
      hint: 'During $[0, 1.0]\\,\\mathrm{s}$, $a_x = F_1/m$. After $t = 1.0\\,\\mathrm{s}$, $F_1 = 0$.',
      checkWithSim: [
        'Switch Force mode to 1.0 s pulse on F₁, then release, with $m = 2.0\\,\\mathrm{kg}$, $v_0 = 0$, $F_1 = 8\\,\\mathrm{N}$, $F_2 = 0$.',
        'Play or scrub to $t = 3.0\\,\\mathrm{s}$ and enable Show values.',
      ],
      answer:
        'During the $1.0\\,\\mathrm{s}$ pulse, $a_x = 8.0/2.0 = 4.0\\,\\mathrm{m/s}^2$, reaching $v_x = 4.0\\,\\mathrm{m/s}$ at $t = 1.0\\,\\mathrm{s}$. At $t = 3.0\\,\\mathrm{s}$, $\\Sigma F_x = 0$ and the glider coasts at a steady $v_x = +4.0\\,\\mathrm{m/s}$.',
      simParams: { mode: 'pulse', mass: 2, v0: 0, F1: 8, F2: 0, tCursor: 3 },
    },
    {
      id: 'n1-rev-2',
      prompt:
        'A glider is already moving right at $v_0 = +4.0\\,\\mathrm{m/s}$ when opposing steady forces $F_1 = 12\\,\\mathrm{N}$ and $F_2 = 12\\,\\mathrm{N}$ act on it. Does it stop, slow down, or keep $+4.0\\,\\mathrm{m/s}$?',
      hint: 'Compute $\\Sigma F_x = F_1 - F_2$ and apply $\\Sigma F_x = m a_x$.',
      checkWithSim: [
        'Load Steady mode with $v_0 = 4\\,\\mathrm{m/s}$, $F_1 = 12\\,\\mathrm{N}$, $F_2 = 12\\,\\mathrm{N}$ and press Play.',
      ],
      answer:
        'It continues right at $+4.0\\,\\mathrm{m/s}$ indefinitely. Balanced forces give $a_x = 0$, which preserves whatever velocity the glider already had.',
      simParams: { mode: 'steady', mass: 2, v0: 4, F1: 12, F2: 12, tCursor: 0 },
    },
    {
      id: 'n1-rev-3',
      prompt:
        'Strobe marks recorded every $0.50\\,\\mathrm{s}$ sit at $x = 0, 1.75, 3.50, 5.25, 7.00\\,\\mathrm{m}$ while a leftward resistive force $F_2 = 6.0\\,\\mathrm{N}$ acts on the glider. Find the rightward pull $F_1$.',
      hint: 'Check whether $\\Delta x$ per $0.50\\,\\mathrm{s}$ interval is changing or constant.',
      checkWithSim: [
        'Set $v_0 = 3.5\\,\\mathrm{m/s}$, $F_2 = 6\\,\\mathrm{N}$, and adjust $F_1$ until $v_x(t)$ is horizontal.',
      ],
      answer:
        'Each $0.50\\,\\mathrm{s}$ interval covers $\\Delta x = 1.75\\,\\mathrm{m}$, so $v_x = 3.50\\,\\mathrm{m/s}$ is constant ($a_x = 0$). By Newton’s first law, $\\Sigma F_x = F_1 - F_2 = 0 \\implies F_1 = 6.0\\,\\mathrm{N}$.',
      simParams: { mode: 'steady', mass: 2, v0: 3.5, F1: 6, F2: 6, tCursor: 2 },
    },
  ],
};
