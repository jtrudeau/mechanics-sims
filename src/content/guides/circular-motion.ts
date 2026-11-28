import type { SimGuideContent } from '../types';

export const circularMotionGuide: SimGuideContent = {
  learningGoals: [
    'Identify radial (centripetal) acceleration as always pointing toward the center.',
    'Distinguish tangential acceleration (changing speed) from radial acceleration (changing direction).',
    'Relate $a_r = v^2/R$ and $a_t = \\alpha R$ to the orthogonal vector diagram.',
    'Explain when circular motion is uniform vs non-uniform.',
  ],
  howToUse: [
    'Start with $\\alpha = 0$ (uniform circular motion) and observe that only $\\vec{a}_r$ and $\\vec{v}$ act.',
    'Set a nonzero angular acceleration $\\alpha$ and watch $\\vec{a}_t$ appear tangent to the circle.',
    'Use Pause, Step, or $0.25\\times$ slow motion (or drag the particle around the circle) to inspect the $\\vec{a} = \\vec{a}_r + \\vec{a}_t$ rectangle.',
    'Change $R$ or $\\omega_0$, predict how $a_r$ scales, and check your prediction with Show values.',
  ],
  watchFors: [
    'Thinking centripetal acceleration exists only when speed is changing.',
    'Drawing $\\vec{a}_r$ opposite the velocity instead of radially inward.',
    'Confusing “centrifugal force” with the inward $\\vec{a}_r$ required to curve the path.',
    'Assuming $\\vec{a}_t$ must be nonzero whenever an object moves in a circle.',
  ],
  canvasTips: [
    'Green $= \\vec{v}$ (tangent), orange $= \\vec{a}_r$ (inward), rose/vermillion $= \\vec{a}_t$ (tangent), and violet/amber $= \\vec{a}$ (net acceleration).',
    'When $\\alpha = 0$, $\\vec{a}_t = \\vec{0}$ and $\\vec{a} = \\vec{a}_r$ points straight to the center.',
    'Equal-$\\Delta t$ strobe marks show uniform arc spacing when $\\alpha = 0$ and changing spacing when $\\alpha \\neq 0$.',
    'Toggle Components to test yourself on decomposing $\\vec{a}$ into $\\vec{a}_r$ and $\\vec{a}_t$.',
  ],
  tryThis:
    'With $\\alpha = 0$, double the speed at fixed $R$. By what factor does $a_r$ change?',
  revisionProblems: [
    {
      id: 'cm-1',
      prompt:
        'For uniform circular motion with $R = 2\\,\\mathrm{m}$ and $v = 4\\,\\mathrm{m/s}$, what is $a_r$? What is $a_t$?',
      hint: '$a_r = v^2/R$. Uniform circular motion has $\\alpha = 0$, so $a_t = 0$.',
      checkWithSim: [
        'Set $\\alpha = 0$, $R = 2\\,\\mathrm{m}$, and $\\omega_0 = 2\\,\\mathrm{rad/s}$ so $v = 4\\,\\mathrm{m/s}$.',
        'Enable Show values to check $a_r$ and $a_t$.',
      ],
      answer:
        '$a_r = 16/2 = 8\\,\\mathrm{m/s}^2$ toward the center. $a_t = 0$ because speed is constant.',
      simParams: { R: 2, w0: 2, alpha: 0 },
    },
    {
      id: 'cm-2',
      prompt:
        'Same $R$ and $v$ as above, now speeding up with $a_t = 3\\,\\mathrm{m/s}^2$. What is the magnitude of total acceleration?',
      hint: '$\\vec{a}_r \\perp \\vec{a}_t$, so $|\\vec{a}| = \\sqrt{a_r^2 + a_t^2}$.',
      checkWithSim: [
        'Set $\\alpha = 1.5\\,\\mathrm{rad/s}^2$ at $R = 2\\,\\mathrm{m}$ so $a_t = 3\\,\\mathrm{m/s}^2$.',
        'Compare the vector rectangle on canvas with $\\sqrt{8^2 + 3^2}$ in Show values.',
      ],
      answer:
        '$|\\vec{a}| = \\sqrt{64 + 9} = \\sqrt{73} \\approx 8.54\\,\\mathrm{m/s}^2$, directed between inward radial and forward tangential.',
      simParams: { R: 2, w0: 2, alpha: 1.5 },
    },
    {
      id: 'cm-3',
      prompt:
        'If radius doubles while $\\omega$ stays fixed, how do $v$ and $a_r$ change?',
      hint: '$v = \\omega R$ and $a_r = \\omega^2 R$.',
      checkWithSim: [
        'Hold $\\omega_0$ fixed with $\\alpha = 0$, double $R$, and compare Show values.',
      ],
      answer:
        '$v$ doubles ($\\propto R$) and $a_r$ doubles ($\\propto R$) at fixed $\\omega$. Holding $v$ fixed while doubling $R$ halves $a_r$ instead.',
      simParams: { R: 2, w0: 1.5, alpha: 0 },
    },
    {
      id: 'cm-4',
      prompt:
        'A peer says “no acceleration in uniform circular motion because speed is constant.” Rewrite the claim accurately.',
      hint: 'Acceleration measures rate of change of the velocity vector, including direction.',
      checkWithSim: [
        'Run with $\\alpha = 0$ and watch $\\vec{v}$ rotate continuously while $|\\vec{v}|$ stays constant.',
      ],
      answer:
        'Speed is constant, so tangential acceleration is zero ($a_t = 0$), while changing direction requires inward centripetal acceleration $a_r = v^2/R$.',
      simParams: { R: 5, w0: 1, alpha: 0 },
    },
  ],
};
