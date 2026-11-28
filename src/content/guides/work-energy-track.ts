import type { SimGuideContent } from '../types';

export const workEnergyTrackGuide: SimGuideContent = {
  learningGoals: [
    'Track kinetic and gravitational potential energy along a constrained curved or inclined track.',
    'Apply $W_\\mathrm{net} = \\Delta K$ and verify when $E_\\mathrm{mech} = K + U_g$ is conserved.',
    'Identify turning points where $K \\to 0$ and $U_g = E_\\mathrm{mech}$.',
    'Account for kinetic friction dissipation along curved paths ($f_k = \\mu_k |F_N|$).',
  ],
  howToUse: [
    'Drag the cart directly along the track (or use the Release $x_0$ slider) to set its starting position and height.',
    'Start on Parabolic valley with friction off: watch $K$ and $U_g$ trade in the Energy ledger beside the track while $E_\\mathrm{mech}$ stays pinned at $E_0$.',
    'Switch to Hill / turning point and lower $v_0$ until the cart reaches the $K = 0$ turning-point marker before the crest.',
    'Enable Kinetic friction to see $E_\\mathrm{mech}$ fall and $E_\\mathrm{diss}$ rise by the exact same amount.',
    'Toggle Components to resolve $\\vec{F}_g$ into $\\vec{F}_{g,\\parallel}$ and $\\vec{F}_{g,\\perp}$ along the slope.',
  ],
  watchFors: [
    'Claiming energy is “lost” when friction is off rather than transformed between $K$ and $U_g$.',
    'Assuming normal force equals $mg$ on an incline or curved valley ($F_N = mg\\cos\\theta + mv^2\\kappa$).',
    'Thinking a turning point ($K = 0$) means zero net force rather than a momentary reversal.',
    'Assuming mechanical energy stays constant when kinetic friction is active.',
  ],
  canvasTips: [
    'The Energy ledger sits directly beside the track so you can compare height $y(x)$ and energy bars without scrolling.',
    'The dashed $E_\\mathrm{mech}/(mg)$ line marks the maximum height the cart can reach.',
    'Notice how $\\vec{F}_N$ lengthens at the bottom of the valley (centripetal normal load) and shortens over the hill crest.',
    'Enable Show values below the canvas to inspect $K$, $U_g$, $E_\\mathrm{mech}$, $W_g$, and $W_f$ in joules.',
  ],
  tryThis:
    'With friction off, compare $E_\\mathrm{mech}$ at a high point on the track with $E_\\mathrm{mech}$ at a low point using the energy bars.',
  revisionProblems: [
    {
      id: 'we-1',
      prompt:
        'Friction off. At the bottom, $K = 40\\,\\mathrm{J}$ and $U_g = 10\\,\\mathrm{J}$. At a later height, $U_g = 35\\,\\mathrm{J}$. What is $K$ there?',
      hint: '$E_\\mathrm{mech} = K + U_g$ stays constant when only conservative gravity does work.',
      checkWithSim: [
        'Run friction-off on the valley profile.',
        'Pause at two different heights and check $K + U_g$ using the Energy ledger or Show values.',
      ],
      answer:
        '$E_\\mathrm{mech} = 50\\,\\mathrm{J}$ everywhere. At $U_g = 35\\,\\mathrm{J}$, $K = 15\\,\\mathrm{J}$.',
      simParams: { mass: 2, initialSpeed: 4.2, preset: 'valley', frictionEnabled: false },
    },
    {
      id: 'we-2',
      prompt:
        'Same start as above, with friction dissipates $8\\,\\mathrm{J}$ by the time $U_g = 35\\,\\mathrm{J}$. What is $K$?',
      hint: '$E_\\mathrm{mech}^\\mathrm{final} = E_\\mathrm{mech}^\\mathrm{initial} - E_\\mathrm{diss}$.',
      checkWithSim: [
        'Enable Kinetic friction and compare $E_\\mathrm{mech} + E_\\mathrm{diss}$ against $E_0$.',
      ],
      answer:
        'Remaining mechanical energy is $50 - 8 = 42\\,\\mathrm{J}$. With $U_g = 35\\,\\mathrm{J}$, $K = 7\\,\\mathrm{J}$.',
      simParams: { mass: 2, initialSpeed: 4.2, preset: 'valley', frictionEnabled: true, muK: 0.08 },
    },
    {
      id: 'we-3',
      prompt:
        'What condition defines a turning point on the track? How do you create one on the hill profile?',
      hint: '$K = 0$ ($v = 0$) while the tangential component of gravity pulls the cart back downhill.',
      checkWithSim: [
        'Choose Hill / turning point and lower $v_0$ until the $E_\\mathrm{mech}/(mg)$ line intersects the slope below the crest.',
        'Watch the status badge report Turning point ($K \\approx 0$) at reversal.',
      ],
      answer:
        'A turning point occurs where speed and $K$ reach zero ($U_g = E_\\mathrm{mech}$) and motion reverses.',
      simParams: { mass: 2, initialSpeed: 2.5, preset: 'hill', frictionEnabled: false },
    },
    {
      id: 'we-4',
      prompt:
        'Does gravitational work change $E_\\mathrm{mech}$? Does kinetic friction work?',
      hint: 'Distinguish internal conservative potential energy from nonconservative dissipation.',
      checkWithSim: [
        'With friction off, watch $E_\\mathrm{mech}$ remain constant while $W_g$ changes sign in Show values.',
        'With friction on, watch $E_\\mathrm{mech}$ decrease as $E_\\mathrm{diss}$ increases.',
      ],
      answer:
        'Gravity is conservative, trading $W_g$ directly between $U_g$ and $K$ at constant $E_\\mathrm{mech}$. Kinetic friction is nonconservative, reducing $E_\\mathrm{mech}$ by $|W_f| = E_\\mathrm{diss}$.',
      simParams: { mass: 2, initialSpeed: 4.2, preset: 'valley', frictionEnabled: false },
    },
  ],
};
