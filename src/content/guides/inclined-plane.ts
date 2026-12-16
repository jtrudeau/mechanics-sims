import type { SimGuideContent } from '../types';

export const inclinedPlaneGuide: SimGuideContent = {
  learningGoals: [
    'Orient rotated axes ($+x$ along the slope, $+y$ perpendicular outward) so acceleration lies along a single coordinate axis.',
    'Resolve gravitational force $\\vec{F}_g$ into $F_{g\\parallel} = mg\\sin\\theta$ and $F_{g\\perp} = mg\\cos\\theta$, verifying why $F_N = mg\\cos\\theta < mg$ for $\\theta > 0^\\circ$.',
    'Determine the critical angle of repose $\\theta_c = \\arctan\\mu_s$ and explain why $m$ cancels out.',
    'Predict the direction and magnitude of static friction $\\vec{f}_s$ when an external force $F_{\\mathrm{app}}$ pulls up or pushes down the incline.',
  ],
  howToUse: [
    'Start with **Frictionless ramp** ($\\mu_s = \\mu_k = 0$) and press **Play** to observe pure gravitational ramp acceleration $a_x = g\\sin\\theta$.',
    'Select **Below slip (20°, static)** and drag the ramp tip upward (or scrub the right-hand plot) until $mg\\sin\\theta$ crosses $f_{s,\\max}(\\theta) = \\mu_s mg\\cos\\theta$ at $\\theta_c$.',
    'While at $\\theta_c$, change **Block mass $m$**: both curves scale by the same factor, leaving the intersection angle $\\theta_c = \\arctan\\mu_s$ unchanged.',
    'Increase **Up-ramp pull $F_{\\mathrm{app}}$** at fixed $\\theta$: watch $\\vec{f}_s$ shrink to zero at $F_{\\mathrm{app}} = mg\\sin\\theta$ and reverse to point *down* the slope when $F_{\\mathrm{app}} > mg\\sin\\theta$.',
  ],
  watchFors: [
    '**Swapping $\\sin\\theta$ and $\\cos\\theta$:** Check the flat limit $\\theta \\to 0^\\circ$. At $\\theta = 0^\\circ$, normal force must equal $mg$ ($\\cos 0^\\circ = 1$) and down-slope gravity must vanish ($\\sin 0^\\circ = 0$).',
    '**Writing $F_N = mg$ on a slope:** Tilting the plane reduces $F_N = mg\\cos\\theta$, which simultaneously lowers the static ceiling $f_{s,\\max} = \\mu_s mg\\cos\\theta$.',
    '**Using $\\mu_s$ after break-away:** Once $\\theta > \\theta_c$ and the block slides, friction drops to $f_k = \\mu_k mg\\cos\\theta$, so $a_x = g(\\sin\\theta - \\mu_k\\cos\\theta)$.',
  ],
  canvasTips: [
    'The dashed right triangle under the block shows $\\vec{F}_g$ as the hypotenuse, $F_{g\\perp}$ perpendicular to the ramp, and $F_{g\\parallel}$ parallel to the ramp.',
    'On the right-hand plot, the dashed crimson curve is the available static ceiling $f_{s,\\max}(\\theta)$, while the solid crimson curve is the actual friction $|f(\\theta)|$.',
  ],
  tryThis:
    'Set $\\mu_s = 0.50$ and $\\mu_k = 0.30$ ($F_{\\mathrm{app}} = 0$), predict $\\theta_c = \\arctan(0.50)$, then drag the ramp past $\\theta_c$ and press Play.',
  revisionProblems: [
    {
      id: 'inc-1',
      prompt:
        'A wooden crate rests on an adjustable plank with $\\mu_s = 0.50$ and $\\mu_k = 0.35$. At what ramp angle $\\theta_c$ does the crate begin to slip from rest, and how does $\\theta_c$ change if the crate’s mass is doubled?',
      hint: 'Set $mg\\sin\\theta_c = \\mu_s mg\\cos\\theta_c$ and divide by $mg\\cos\\theta_c$.',
      checkWithSim: [
        'Set $\\mu_s = 0.50$, $\\mu_k = 0.35$, $F_{\\mathrm{app}} = 0$, and read the $\\theta_c$ marker on the plot.',
        'Change $m$ from $2\\,\\mathrm{kg}$ to $8\\,\\mathrm{kg}$ and verify that $\\theta_c$ stays fixed.',
      ],
      answer:
        '$\\tan\\theta_c = \\mu_s = 0.50 \\implies \\theta_c = 26.6^\\circ$. Doubling $m$ doubles both $mg\\sin\\theta$ and $\\mu_s mg\\cos\\theta$, so $\\theta_c$ is unchanged.',
      simParams: { theta: 26.5, mass: 4, muS: 0.5, muK: 0.35, fAppUp: 0, showValues: true },
    },
    {
      id: 'inc-2',
      prompt:
        'A $5.0\\,\\mathrm{kg}$ block sits on a $30^\\circ$ ramp with $\\mu_s = 0.40, \\mu_k = 0.25$ ($g = 9.8\\,\\mathrm{m/s}^2$). What upward force $F_{\\mathrm{app}}$ parallel to the ramp reduces static friction to zero, and what is the maximum $F_{\\mathrm{app}}$ before the block slips *up* the ramp?',
      hint: 'Static friction is zero when $F_{\\mathrm{app}} = mg\\sin\\theta$. Impending upward slip occurs when $\\vec{f}_s$ points *down* the ramp at $f_{s,\\max}$.',
      checkWithSim: [
        'Load $\\theta = 30^\\circ, m = 5\\,\\mathrm{kg}, \\mu_s = 0.40, \\mu_k = 0.25$ and raise $F_{\\mathrm{app}}$ to $24.5\\,\\mathrm{N}$, then toward $41.5\\,\\mathrm{N}$.',
      ],
      answer:
        'Zero friction at $F_{\\mathrm{app}} = mg\\sin 30^\\circ = 24.5\\,\\mathrm{N}$. With $f_{s,\\max} = 0.40(49\\cos 30^\\circ) = 17.0\\,\\mathrm{N}$ pointing down-slope, upward break-away occurs above $24.5 + 17.0 = 41.5\\,\\mathrm{N}$.',
      simParams: { theta: 30, mass: 5, muS: 0.4, muK: 0.25, fAppUp: 25, showValues: true },
    },
  ],
};
