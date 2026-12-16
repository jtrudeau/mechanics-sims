export interface PredictionOption {
  id: string;
  label: string;
  isCorrect: boolean;
  explanation: string;
}

export interface PredictionChallenge {
  id: string;
  simSlug: string;
  topicTitle: string;
  question: string;
  options: PredictionOption[];
  testSetup: Record<string, unknown>;
  observePrompt: string;
}

export const predictionChallenges: Record<string, PredictionChallenge[]> = {
  'newtons-first-law': [
    {
      id: 'n1-pulse-release',
      simSlug: 'newtons-first-law',
      topicTitle: 'Motion After a Push Ends',
      question:
        'A $2.0\\text{ kg}$ glider starts from rest on a frictionless air track, receives a constant $+12\\text{ N}$ rightward push for $1.0\\text{ s}$, and then the push drops to zero. How does the glider move after $t = 1.0\\text{ s}$?',
      options: [
        {
          id: 'A',
          label: 'It comes to rest as soon as the $+12\\text{ N}$ push is removed',
          isCorrect: false,
          explanation:
            'Stopping requires a leftward net force ($\\Sigma F_x < 0$) to remove the rightward velocity acquired during the push. With $\\Sigma F_x = 0$, acceleration is zero.',
        },
        {
          id: 'B',
          label: 'It gradually slows down because no forward force sustains the motion',
          isCorrect: false,
          explanation:
            'Gradual slowing requires an opposing resistive force ($F_2 > 0$). On a frictionless track with $\\Sigma F_x = 0$, velocity does not decay.',
        },
        {
          id: 'C',
          label: 'It coasts rightward at a constant $+6.0\\text{ m/s}$ with $\\Sigma\\vec{F} = \\vec{0}$',
          isCorrect: true,
          explanation:
            'During the $1.0\\text{ s}$ pulse, $a_x = 12/2.0 = +6.0\\text{ m/s}^2$, bringing the glider to $v_x = +6.0\\text{ m/s}$. Once $F_1$ drops to zero, $\\Sigma\\vec{F} = \\vec{0}$, so $a_x = 0$ and $v_x$ stays at $+6.0\\text{ m/s}$.',
        },
        {
          id: 'D',
          label: 'It keeps accelerating rightward, at a smaller rate',
          isCorrect: false,
          explanation:
            'Acceleration is instantaneous: $a_x(t) = \\Sigma F_x(t)/m$. The moment $\\Sigma F_x$ drops to zero, $a_x$ drops to zero.',
        },
      ],
      testSetup: { mode: 'pulse', mass: 2.0, v0: 0, F1: 12, F2: 0 },
      observePrompt:
        'Watch $\\vec{F}_1$ and $\\vec{a}$ disappear at $t = 1.0\\text{ s}$ while $v_x(t)$ stays flat at $+6.0\\text{ m/s}$ and strobe spacing stays uniform.',
    },
    {
      id: 'n1-balanced-moving',
      simSlug: 'newtons-first-law',
      topicTitle: 'Balanced Forces on a Moving Glider',
      question:
        'The glider is already sliding rightward at $v_0 = +3.0\\text{ m/s}$ while two steady horizontal forces pull in opposite directions with equal magnitude: $F_1 = 10\\text{ N}$ right and $F_2 = 10\\text{ N}$ left. What happens?',
      options: [
        {
          id: 'A',
          label: 'It stops immediately because the horizontal forces cancel',
          isCorrect: false,
          explanation:
            'Force cancellation ($\\Sigma F_x = 0$) makes acceleration zero ($a_x = 0$), not velocity zero ($v_x = 0$).',
        },
        {
          id: 'B',
          label: 'It continues rightward at a constant $+3.0\\text{ m/s}$',
          isCorrect: true,
          explanation:
            'Since $\\Sigma F_x = 10 - 10 = 0$, $a_x = 0$ and $\\Delta v_x = 0$. Newton’s first law applies identically to steady motion and to rest.',
        },
        {
          id: 'C',
          label: '$F_1$ must exceed $10\\text{ N}$ to keep the glider moving rightward',
          isCorrect: false,
          explanation:
            'If $F_1 > F_2$, then $\\Sigma F_x > 0$ and the glider speeds up continuously rather than cruising at $+3.0\\text{ m/s}$.',
        },
      ],
      testSetup: { mode: 'steady', mass: 2.0, v0: 3.0, F1: 10, F2: 10 },
      observePrompt:
        'Confirm $\\vec{F}_1$ and $\\vec{F}_2$ balance on the glider while $v_x(t) = +3.0\\text{ m/s}$ remains horizontal.',
    },
    {
      id: 'n1-towing-drag',
      simSlug: 'newtons-first-law',
      topicTitle: 'Cruising Against Resistance',
      question:
        'A sled moves rightward at steady velocity $v_0 = +2.5\\text{ m/s}$ against a constant $8\\text{ N}$ leftward drag ($F_2 = 8\\text{ N}$). What rightward pull $F_1$ keeps $v_x$ constant at $+2.5\\text{ m/s}$?',
      options: [
        {
          id: 'A',
          label: '$F_1 = 8\\text{ N}$',
          isCorrect: true,
          explanation:
            'Constant velocity requires $a_x = 0$, so $\\Sigma F_x = F_1 - F_2 = 0 \\implies F_1 = 8\\text{ N}$. A larger pull was only needed earlier to bring it up to speed.',
        },
        {
          id: 'B',
          label: '$F_1 = 10.5\\text{ N}$ ($8\\text{ N}$ plus $2.5\\text{ N}$ for the speed)',
          isCorrect: false,
          explanation:
            'Force (N) and velocity (m/s) have different physical dimensions and cannot be added; any $F_1 > 8\\text{ N}$ produces positive acceleration.',
        },
        {
          id: 'C',
          label: '$F_1 > 8\\text{ N}$ by an amount proportional to mass $m$',
          isCorrect: false,
          explanation:
            'At constant velocity $a_x = 0$, so $m a_x = 0$ regardless of mass $m$.',
        },
      ],
      testSetup: { mode: 'steady', mass: 4.0, v0: 2.5, F1: 8, F2: 8 },
      observePrompt:
        'Compare $F_1 = 8\\text{ N}$ (flat $v_x(t)$) against $F_1 = 10\\text{ N}$ (rising $v_x(t)$).',
    },
  ],
  'newtons-second-law-cart': [
    {
      id: 'cart-double-hanging-mass',
      simSlug: 'newtons-second-law-cart',
      topicTitle: 'System Mass & Acceleration',
      question:
        'If you double the hanging mass (from $m_h = 0.5\\text{ kg}$ to $1.0\\text{ kg}$) while keeping cart mass $m_c = 2.0\\text{ kg}$ fixed, what happens to acceleration $a$?',
      options: [
        {
          id: 'A',
          label: 'Acceleration doubles ($2\\times$)',
          isCorrect: false,
          explanation:
            'For the coupled system, $a = \\frac{m_h g}{m_c + m_h}$. Doubling $m_h$ doubles the driving weight $m_h g$, yet also raises total system mass from $2.5\\text{ kg}$ to $3.0\\text{ kg}$, so $a$ increases by less than $2\\times$.',
        },
        {
          id: 'B',
          label: 'Acceleration increases, by less than $2\\times$',
          isCorrect: true,
          explanation:
            'From $a = \\frac{m_h g}{m_c + m_h}$, raising $m_h$ from $0.5\\text{ kg}$ to $1.0\\text{ kg}$ takes $a$ from $1.96\\text{ m/s}^2$ to $3.27\\text{ m/s}^2$ — a factor of $\\frac{5}{3} \\approx 1.67\\times$ rather than $2\\times$.',
        },
        {
          id: 'C',
          label: 'Acceleration remains unchanged',
          isCorrect: false,
          explanation:
            'The external driving force along the motion is $m_h g$, so increasing $m_h$ increases the acceleration.',
        },
        {
          id: 'D',
          label: 'Acceleration decreases because total mass is larger',
          isCorrect: false,
          explanation:
            'Total inertia rises from $2.5\\text{ kg}$ to $3.0\\text{ kg}$ ($1.2\\times$), while the driving force $m_h g$ doubles ($2.0\\times$), so $a$ increases.',
        },
      ],
      testSetup: { mCart: 2.0, mHanger: 1.0, frictionEnabled: false },
      observePrompt:
        'Compare the acceleration readout $a = 3.27\\text{ m/s}^2$ against $2 \\times 1.96 = 3.92\\text{ m/s}^2$.',
    },
    {
      id: 'cart-tension-vs-weight',
      simSlug: 'newtons-second-law-cart',
      topicTitle: 'String Tension vs Hanging Weight',
      question:
        'While the cart accelerates to the right without friction, how does string tension $T$ compare to the hanging weight $m_h g$?',
      options: [
        {
          id: 'A',
          label: '$T = m_h g$ because the string supports the hanging mass',
          isCorrect: false,
          explanation:
            'If $T = m_h g$, the net vertical force on the hanger is $\\Sigma F_y = m_h g - T = 0$, which only holds when $a = 0$.',
        },
        {
          id: 'B',
          label: '$T < m_h g$ because the hanging mass accelerates downward',
          isCorrect: true,
          explanation:
            'Writing $\\Sigma F_{\\text{down}} = m_h g - T = m_h a$ gives $T = m_h(g - a) < m_h g$ whenever $a > 0$. Tension equals $m_h g$ only at rest or constant velocity.',
        },
        {
          id: 'C',
          label: '$T > m_h g$ to pull the cart forward',
          isCorrect: false,
          explanation:
            'If $T > m_h g$, the net force on the hanging mass would point upward and accelerate the hanger upward.',
        },
      ],
      testSetup: { mCart: 2.0, mHanger: 0.5, frictionEnabled: false },
      observePrompt:
        'Compare $m_h g = 4.90\\text{ N}$ against the tension readout $T = 3.92\\text{ N}$ and the hanger free-body arrows.',
    },
  ],

  'friction': [
    {
      id: 'friction-static-magnitude',
      simSlug: 'friction',
      topicTitle: 'Static Friction Below Breakaway',
      question:
        'A $2.0\\text{ kg}$ block ($\\mu_s = 0.50$, $\\mu_k = 0.30$) rests on a horizontal floor under an applied push $F_{\\text{app}} = 4.0\\text{ N}$. What is the friction force $f$?',
      options: [
        {
          id: 'A',
          label: '$f = 9.8\\text{ N}$ (equal to $\\mu_s N$)',
          isCorrect: false,
          explanation:
            '$f_{s,\\max} = \\mu_s N = 9.8\\text{ N}$ is the slip ceiling, not the force at every push. A $9.8\\text{ N}$ leftward force against a $4.0\\text{ N}$ push would accelerate a resting block backward.',
        },
        {
          id: 'B',
          label: '$f = 4.0\\text{ N}$ (matches $F_{\\text{app}}$)',
          isCorrect: true,
          explanation:
            'Static friction is a constraint force satisfying $f_s \\le \\mu_s N$. Since $F_{\\text{app}} = 4.0\\text{ N} < f_{s,\\max} = 9.8\\text{ N}$, the block stays at rest with $f_s = F_{\\text{app}} = 4.0\\text{ N}$.',
        },
        {
          id: 'C',
          label: '$f = 5.88\\text{ N}$ (equal to $\\mu_k N$)',
          isCorrect: false,
          explanation:
            'Kinetic friction acts only once the surfaces slide relative to one another. Below $f_{s,\\max}$, the block remains at rest.',
        },
        {
          id: 'D',
          label: '$f = 0\\text{ N}$ because the block is at rest',
          isCorrect: false,
          explanation:
            'With $f = 0\\text{ N}$, a $4.0\\text{ N}$ horizontal push would give $a = 2.0\\text{ m/s}^2$ immediately.',
        },
      ],
      testSetup: { mass: 2.0, mu_s: 0.5, mu_k: 0.3, F_app: 4.0 },
      observePrompt:
        'Check the horizontal arrows and Live Dynamics: $f = 4.00\\text{ N}$ balances $F_{\\text{app}}$, keeping $\\Sigma F_x = 0$ and $a = 0\\text{ m/s}^2$.',
    },
    {
      id: 'friction-kinetic-drop',
      simSlug: 'friction',
      topicTitle: 'Slip Threshold & Kinetic Drop',
      question:
        'If $F_{\\text{app}}$ is raised to $11.0\\text{ N}$ (above $f_{s,\\max} = 9.8\\text{ N}$), what happens to friction $f$ once sliding starts?',
      options: [
        {
          id: 'A',
          label: 'It drops to kinetic friction $f_k = \\mu_k N = 5.88\\text{ N}$',
          isCorrect: true,
          explanation:
            'Once sliding begins, kinetic friction governs contact: $f_k = \\mu_k m g = 0.30 \\times 19.6 = 5.88\\text{ N}$, leaving a net forward force $\\Sigma F_x = 11.0 - 5.88 = 5.12\\text{ N}$.',
        },
        {
          id: 'B',
          label: 'It remains at the static ceiling $9.8\\text{ N}$',
          isCorrect: false,
          explanation:
            '$f_{s,\\max}$ marks the onset of slip; sliding surfaces experience $\\mu_k N$ rather than $\\mu_s N$.',
        },
        {
          id: 'C',
          label: 'It rises to $11.0\\text{ N}$ to match the push',
          isCorrect: false,
          explanation:
            'Static friction cannot exceed $f_{s,\\max} = 9.8\\text{ N}$, so equilibrium fails above that threshold.',
        },
      ],
      testSetup: { mass: 2.0, mu_s: 0.5, mu_k: 0.3, F_app: 11.0 },
      observePrompt:
        'Check the $f$ vs $F_{\\text{app}}$ graph: past the $9.8\\text{ N}$ peak, the operating point sits on the horizontal kinetic line at $5.88\\text{ N}$.',
    },
  ],

  'newtons-third-law': [
    {
      id: 'third-law-mass-disparity',
      simSlug: 'newtons-third-law',
      topicTitle: 'Contact Force Pair Between Unequal Masses',
      question:
        'Block 1 ($m_1 = 5.0\\text{ kg}$) pushes Block 2 ($m_2 = 1.0\\text{ kg}$) across a frictionless floor under an external push $F_{\\text{app}} = 12.0\\text{ N}$ on Block 1. How do $|\\vec{F}_{12}|$ and $|\\vec{F}_{21}|$ compare?',
      options: [
        {
          id: 'A',
          label: '$|\\vec{F}_{12}| > |\\vec{F}_{21}|$ because Block 1 is heavier and driven directly',
          isCorrect: false,
          explanation:
            'Mass ratio sets how $F_{\\text{app}}$ divides between accelerating $m_1$ and $m_2$, yet the contact interaction across their boundary always obeys $\\vec{F}_{12} = -\\vec{F}_{21}$.',
        },
        {
          id: 'B',
          label: '$|\\vec{F}_{12}| = |\\vec{F}_{21}|$ by Newton’s third law',
          isCorrect: true,
          explanation:
            'At the contact surface, $\\vec{F}_{12} = -\\vec{F}_{21}$ at every instant. Here $a = \\frac{12.0}{5.0 + 1.0} = 2.0\\text{ m/s}^2$, so $|\\vec{F}_{12}| = |\\vec{F}_{21}| = m_2 a = 2.00\\text{ N}$.',
        },
        {
          id: 'C',
          label: '$|\\vec{F}_{12}| < |\\vec{F}_{21}|$ because Block 2 resists the push',
          isCorrect: false,
          explanation:
            'Block 2’s smaller inertia gives a $2.00\\text{ N}$ contact force on both blocks, equal in magnitude and opposite in direction.',
        },
      ],
      testSetup: { m1: 5.0, m2: 1.0, F_app: 12.0 },
      observePrompt:
        'Compare the two opposing vectors at the interface and verify that $|F_{12}| = |F_{21}| = 2.00\\text{ N}$.',
    },
  ],

  'work-energy-track': [
    {
      id: 'energy-mass-independence',
      simSlug: 'work-energy-track',
      topicTitle: 'Valley Speed & Mass Scaling',
      question:
        'A cart is released from rest at height $h$ on a frictionless track. If you quadruple the cart mass $m$, how does its speed $v$ at the bottom change?',
      options: [
        {
          id: 'A',
          label: 'Speed is $4\\times$ larger',
          isCorrect: false,
          explanation:
            'Gravitational pull quadruples, and the cart inertia quadruples alongside it, leaving acceleration and speed along the track unchanged.',
        },
        {
          id: 'B',
          label: 'Speed is $2\\times$ larger',
          isCorrect: false,
          explanation:
            'Both $U_g = mgy$ and $K = \\frac{1}{2}mv^2$ scale linearly with $m$, so $m$ cancels before taking the square root.',
        },
        {
          id: 'C',
          label: 'Speed is unchanged ($v = \\sqrt{2gh}$)',
          isCorrect: true,
          explanation:
            'From $mgh = \\frac{1}{2}mv^2$, mass cancels to give $v = \\sqrt{2gh}$. Quadrupling $m$ quadruples $K$, $U_g$, and $E$ in joules while leaving speed at each height unchanged.',
        },
      ],
      testSetup: { mass: 8.0, initialSpeed: 0, preset: 'valley', frictionEnabled: false },
      observePrompt:
        'Compare the valley speed at $m = 8.0\\text{ kg}$ against $m = 2.0\\text{ kg}$, then notice how $E$ in joules scales by $4\\times$.',
    },
  ],

  'circular-motion': [
    {
      id: 'circular-centripetal-speed',
      simSlug: 'circular-motion',
      topicTitle: 'Radial Acceleration vs Speed',
      question:
        'A particle moves around a circle of fixed radius $R$. Doubling its speed $v$ changes the radial acceleration magnitude $a_r$ by what factor?',
      options: [
        {
          id: 'A',
          label: 'Doubles ($2\\times$)',
          isCorrect: false,
          explanation:
            'Both the magnitude of $\\vec{v}$ and the rate at which its direction rotates double, multiplying to a factor of $4$ rather than $2$.',
        },
        {
          id: 'B',
          label: 'Quadruples ($4\\times$)',
          isCorrect: true,
          explanation:
            'Because $a_r = \\frac{v^2}{R} = \\omega^2 R$, doubling $v$ at fixed $R$ multiplies $a_r$ by $2^2 = 4$.',
        },
        {
          id: 'C',
          label: 'Stays the same because $R$ is constant',
          isCorrect: false,
          explanation:
            'Bending a faster velocity vector around the same circle requires a larger inward acceleration $v^2/R$.',
        },
      ],
      testSetup: { R: 4.0, w0: 2.0, alpha: 0 },
      observePrompt:
        'At $R = 4.0\\text{ m}$ and $\\omega = 2.0\\text{ rad/s}$, read $a_r = 16.0\\text{ m/s}^2$, compared with $4.0\\text{ m/s}^2$ at $\\omega = 1.0\\text{ rad/s}$.',
    },
  ],

  'kinematics-graphs': [
    {
      id: 'kinematics-turnaround-point',
      simSlug: 'kinematics-graphs',
      topicTitle: 'Velocity & Acceleration at a Turnaround',
      question:
        'At the instant a 1D cart reaches its turnaround point (maximum $x$ before reversing direction), what are $v$ and $a$?',
      options: [
        {
          id: 'A',
          label: '$v = 0$ and $a = 0$',
          isCorrect: false,
          explanation:
            'If both $v = 0$ and $a = 0$, velocity cannot change sign and the cart stays at rest.',
        },
        {
          id: 'B',
          label: '$v = 0$ and $a \\ne 0$',
          isCorrect: true,
          explanation:
            'At the apex of $x(t)$, the slope $v = dx/dt$ crosses zero while the slope of $v(t)$ remains nonzero ($a = dv/dt \\ne 0$), carrying $v$ from positive to negative.',
        },
        {
          id: 'C',
          label: '$v > 0$ and $a = 0$',
          isCorrect: false,
          explanation:
            'Reversing direction requires $v(t)$ to pass through zero.',
        },
      ],
      testSetup: { profile: 'turnaround', tCursor: 4.0 },
      observePrompt:
        'At $t = 4.0\\text{ s}$, check that $v(t)$ crosses $0.00\\text{ m/s}$ with constant nonzero slope $a = -2.00\\text{ m/s}^2$.',
    },
  ],

  'rotational-kinematics': [
    {
      id: 'rotational-tangential-accel',
      simSlug: 'rotational-kinematics',
      topicTitle: 'Tangential vs Angular Acceleration',
      question:
        'On a rigid wheel spinning up with constant angular acceleration $\\alpha$, how does tangential acceleration $a_t$ at rim radius $2r$ compare with radius $r$?',
      options: [
        {
          id: 'A',
          label: 'Equal at both radii because $\\alpha$ is uniform across the wheel',
          isCorrect: false,
          explanation:
            'Every point shares the same angular acceleration $\\alpha$, whereas linear tangential acceleration scales with radius: $a_t = \\alpha r$.',
        },
        {
          id: 'B',
          label: 'Twice as large at $2r$ ($a_t = \\alpha r$)',
          isCorrect: true,
          explanation:
            'Since arc length is $s = r\\theta$, differentiating twice gives $a_t = r\\alpha$. Doubling the radial distance doubles $a_t$.',
        },
        {
          id: 'C',
          label: 'Half as large at $2r$',
          isCorrect: false,
          explanation:
            'Tangential acceleration increases linearly with $r$ rather than decreasing.',
        },
      ],
      testSetup: { profile: 'const-alpha', alpha: 2.0, w0: 0, R: 0.5, tCursor: 2.0 },
      observePrompt:
        'Read $a_t = 1.00\\text{ m/s}^2$ at $R = 0.50\\text{ m}$, then halve $R$ to $0.25\\text{ m}$ to see $a_t = 0.50\\text{ m/s}^2$.',
    },
  ],

  'fixed-axis-rotation': [
    {
      id: 'inertia-mass-distribution',
      simSlug: 'fixed-axis-rotation',
      topicTitle: 'Mass Distribution & Moment of Inertia',
      question:
        'A uniform solid disk and a thin hoop have the same mass $M$ and outer radius $R$. Under the same tangential rim force, which has the smaller moment of inertia $I$ (and larger $\\alpha$)?',
      options: [
        {
          id: 'A',
          label: 'The solid disk ($I = \\frac{1}{2}MR^2 < MR^2$)',
          isCorrect: true,
          explanation:
            'Because $I = \\int r^2\\,dm$ weights mass by the square of its distance from the axis, interior mass in the solid disk gives $I = \\frac{1}{2}MR^2$, half that of the thin hoop ($MR^2$) and therefore twice the angular acceleration under equal torque.',
        },
        {
          id: 'B',
          label: 'The thin hoop ($I = MR^2$)',
          isCorrect: false,
          explanation:
            'Concentrating all mass $M$ at the outer radius $R$ maximizes $r^2$ for every mass element, giving the larger moment of inertia.',
        },
        {
          id: 'C',
          label: 'Both have equal $I$ because $M$ and $R$ match',
          isCorrect: false,
          explanation:
            'Rotational inertia depends on radial mass distribution $\\int r^2\\,dm$ as well as $M$ and $R$.',
        },
      ],
      testSetup: { preset: 'solid-disk' },
      observePrompt:
        'Compare $I_{\\text{disk}} = \\frac{1}{2}MR^2$ against $I_{\\text{hoop}} = MR^2$ under the same applied rim torque.',
    },
  ],

  'force-table-equilibrium': [
    {
      id: 'force-table-equilibrant',
      simSlug: 'force-table-equilibrium',
      topicTitle: 'Resultant vs Equilibrant Vector',
      question:
        'Two strings pull the central ring with $\\vec{F}_1 = 5.0\\text{ N}$ at $0^\\circ$ and $\\vec{F}_2 = 5.0\\text{ N}$ at $90^\\circ$. Which third force $\\vec{F}_3$ places the ring in static equilibrium ($\\Sigma \\vec{F} = \\vec{0}$)?',
      options: [
        {
          id: 'A',
          label: '$7.07\\text{ N}$ at $45^\\circ$',
          isCorrect: false,
          explanation:
            '$7.07\\text{ N}$ at $45^\\circ$ is the resultant $\\vec{F}_1 + \\vec{F}_2$. Pulling there doubles the net force instead of cancelling it.',
        },
        {
          id: 'B',
          label: '$7.07\\text{ N}$ at $225^\\circ$ (opposite the resultant)',
          isCorrect: true,
          explanation:
            'Equilibrium requires $\\vec{F}_3 = -(\\vec{F}_1 + \\vec{F}_2)$, with magnitude $\\sqrt{5.0^2 + 5.0^2} \\approx 7.07\\text{ N}$ at $45^\\circ + 180^\\circ = 225^\\circ$.',
        },
        {
          id: 'C',
          label: '$10.0\\text{ N}$ at $180^\\circ$',
          isCorrect: false,
          explanation:
            'Perpendicular components add by Pythagoras, and a $180^\\circ$ pull leaves the $+y$ component unbalanced.',
        },
      ],
      testSetup: { activeCount: 3, f1: 5, a1: 0, f2: 5, a2: 90, f3: 7.07, a3: 225 },
      observePrompt:
        'Verify that $|\\Sigma\\vec{F}| \\approx 0.00\\text{ N}$ with $\\vec{F}_3$ opposite the resultant of $\\vec{F}_1$ and $\\vec{F}_2$.',
    },
  ],

  'instantaneous-velocity': [
    {
      id: 'secant-to-tangent',
      simSlug: 'instantaneous-velocity',
      topicTitle: 'Secant Slope as $\\Delta t \\to 0$',
      question:
        'On a smooth position–time curve $x(t)$, what happens to the secant slope $\\Delta x / \\Delta t$ between $t_1$ and $t_2 = t_1 + \\Delta t$ as $\\Delta t \\to 0$?',
      options: [
        {
          id: 'A',
          label: 'It approaches zero because $\\Delta x \\to 0$',
          isCorrect: false,
          explanation:
            'Both $\\Delta x$ and $\\Delta t$ shrink together; their ratio approaches the local slope $dx/dt$ at $t_1$.',
        },
        {
          id: 'B',
          label: 'It approaches the tangent slope $v(t_1) = dx/dt$ at $t_1$',
          isCorrect: true,
          explanation:
            'By definition, $v(t_1) = \\lim_{\\Delta t \\to 0} \\frac{x(t_1 + \\Delta t) - x(t_1)}{\\Delta t}$. As $t_2 \\to t_1$, the secant line rotates onto the local tangent.',
        },
        {
          id: 'C',
          label: 'It diverges because $\\Delta t$ is in the denominator',
          isCorrect: false,
          explanation:
            'For any continuous differentiable motion, $\\Delta x$ is proportional to $\\Delta t$ at small intervals, keeping $\\Delta x/\\Delta t$ finite.',
        },
      ],
      testSetup: { dt: 0.1, t1: 2.0 },
      observePrompt:
        'Compare the dashed secant line against the tangent line at $t_1 = 2.0\\text{ s}$ when $\\Delta t = 0.1\\text{ s}$.',
    },
  ],

  'inclined-plane': [
    {
      id: 'inc-mass-repose',
      simSlug: 'inclined-plane',
      topicTitle: 'Mass and the Critical Slipping Angle',
      question:
        'A $2.0\\text{ kg}$ wooden block begins to slip from rest when the ramp angle reaches $\\theta_c = 21.8^\\circ$ ($\\mu_s = 0.40$). You replace it with an $8.0\\text{ kg}$ block of the same wood on the same ramp. At what angle does the heavier block begin to slip?',
      options: [
        {
          id: 'A',
          label: 'At a smaller angle, because $mg\\sin\\theta$ is four times larger',
          isCorrect: false,
          explanation:
            'Down-slope weight $mg\\sin\\theta$ quadruples, and the normal force $F_N = mg\\cos\\theta$ quadruples too, raising $f_{s,\\max} = \\mu_s mg\\cos\\theta$ by the exact same factor.',
        },
        {
          id: 'B',
          label: 'At a larger angle, because quadruple weight presses it harder into the ramp',
          isCorrect: false,
          explanation:
            'Although $f_{s,\\max} = \\mu_s mg\\cos\\theta$ quadruples, the down-slope pull $mg\\sin\\theta$ also quadruples.',
        },
        {
          id: 'C',
          label: 'At the same angle $\\theta_c = 21.8^\\circ$, because $m$ cancels in $\\tan\\theta_c = \\mu_s$',
          isCorrect: true,
          explanation:
            'Setting $mg\\sin\\theta_c = \\mu_s mg\\cos\\theta_c$ divides out $mg$, giving $\\tan\\theta_c = \\mu_s = 0.40 \\implies \\theta_c = 21.8^\\circ$ regardless of mass.',
        },
      ],
      testSetup: { theta: 21.5, mass: 8, muS: 0.4, muK: 0.3, fAppUp: 0 },
      observePrompt:
        'Check the $\\theta_c$ vertical marker on the right-hand plot, then vary $m$ between $1\\text{ kg}$ and $10\\text{ kg}$ to verify $\\theta_c$ does not move.',
    },
    {
      id: 'inc-normal-tilt',
      simSlug: 'inclined-plane',
      topicTitle: 'Static Friction vs. Static Limit While Tilting',
      question:
        'A block remains at rest while the ramp is slowly tilted from $\\theta = 10^\\circ$ to $\\theta = 20^\\circ$ (still below $\\theta_c$, with $F_{\\mathrm{app}} = 0$). How do actual static friction $f_s$ and the maximum available static friction $f_{s,\\max}$ change?',
      options: [
        {
          id: 'A',
          label: 'Both $f_s$ and $f_{s,\\max}$ stay constant because the block has not moved',
          isCorrect: false,
          explanation:
            'Equilibrium requires $f_s = mg\\sin\\theta$, which grows with $\\theta$, while $F_N = mg\\cos\\theta$ shrinks.',
        },
        {
          id: 'B',
          label: '$f_s = mg\\sin\\theta$ increases while $f_{s,\\max} = \\mu_s mg\\cos\\theta$ decreases',
          isCorrect: true,
          explanation:
            'Increasing $\\theta$ raises $\\sin\\theta$ (more down-slope pull to balance) and lowers $\\cos\\theta$ (smaller normal force $F_N$, reducing the static ceiling). Slipping occurs where the rising and falling curves meet.',
        },
        {
          id: 'C',
          label: 'Both $f_s$ and $f_{s,\\max}$ increase together until $\\theta = 45^\\circ$',
          isCorrect: false,
          explanation:
            '$f_{s,\\max} = \\mu_s F_N = \\mu_s mg\\cos\\theta$ decreases monotonically as $\\theta$ increases from $0^\\circ$.',
        },
      ],
      testSetup: { theta: 20, mass: 4, muS: 0.5, muK: 0.3, fAppUp: 0 },
      observePrompt:
        'Compare the rising solid curve $mg\\sin\\theta$ against the falling dashed curve $f_{s,\\max}(\\theta)$ on $[10^\\circ, 20^\\circ]$.',
    },
    {
      id: 'inc-upward-pull',
      simSlug: 'inclined-plane',
      topicTitle: 'Friction Direction Under an Up-Ramp Pull',
      question:
        'A $4.0\\text{ kg}$ block sits on a $30^\\circ$ ramp ($mg\\sin 30^\\circ = 19.6\\text{ N}$, $\\mu_s = 0.50 \\implies f_{s,\\max} = 17.0\\text{ N}$). An external rope pulls UP the ramp with $F_{\\mathrm{app}} = 30.0\\text{ N}$. Which way does friction act on the block?',
      options: [
        {
          id: 'A',
          label: 'Up the ramp, because gravity always pulls the block down the slope',
          isCorrect: false,
          explanation:
            'Because $F_{\\mathrm{app}} = 30.0\\text{ N}$ exceeds $mg\\sin 30^\\circ = 19.6\\text{ N}$, the block tends to slip UP the ramp relative to the surface.',
        },
        {
          id: 'B',
          label: 'Down the ramp with magnitude $10.4\\text{ N}$, holding the block at rest',
          isCorrect: true,
          explanation:
            'Net upward tendency is $30.0 - 19.6 = 10.4\\text{ N} \\le f_{s,\\max} = 17.0\\text{ N}$. Static friction therefore points down the ramp at $10.4\\text{ N}$ and keeps $a_x = 0$.',
        },
        {
          id: 'C',
          label: 'Down the ramp at kinetic value $f_k$, while the block accelerates up the slope',
          isCorrect: false,
          explanation:
            'Upward break-away requires $F_{\\mathrm{app}} > 19.6 + 17.0 = 36.6\\text{ N}$; at $30.0\\text{ N}$, static friction holds.',
        },
      ],
      testSetup: { theta: 30, mass: 4, muS: 0.5, muK: 0.3, fAppUp: 30 },
      observePrompt:
        'Observe $\\vec{f}_s$ pointing down the slope along the contact surface while the status plate confirms Static hold.',
    },
  ],

  'stacked-blocks': [
    {
      id: 'sb-traction-direction',
      simSlug: 'stacked-blocks',
      topicTitle: 'What Accelerates the Top Block?',
      question:
        'Block $m_1 = 2.0\\text{ kg}$ rests on $m_2 = 4.0\\text{ kg}$ on a frictionless floor ($\\mu_s = 0.40$). A $12\\text{ N}$ rightward pull is applied to the bottom block $m_2$ only, and the two blocks accelerate rightward together at $2.0\\text{ m/s}^2$. What horizontal force acts on $m_1$?',
      options: [
        {
          id: 'A',
          label: 'Leftward friction of $4.0\\text{ N}$, because friction opposes rightward motion',
          isCorrect: false,
          explanation:
            'Friction opposes *relative* slipping between surfaces, not lab-frame motion. A leftward force on $m_1$ would accelerate $m_1$ to the left.',
        },
        {
          id: 'B',
          label: 'Rightward static friction $\\vec{f}_{21} = +4.0\\text{ N}$ exerted by $m_2$ on $m_1$',
          isCorrect: true,
          explanation:
            'No external rope touches $m_1$. By $\\Sigma F_x = m_1 a_1$, the only horizontal force available to accelerate $m_1$ rightward at $2.0\\text{ m/s}^2$ is rightward static friction $f_{21} = (2.0)(2.0) = +4.0\\text{ N}$ from $m_2$.',
        },
        {
          id: 'C',
          label: 'The $12\\text{ N}$ pull acts directly on both blocks equally',
          isCorrect: false,
          explanation:
            '$\\vec{F}_{\\mathrm{app}}$ is a contact force applied to $m_2$ alone; $m_1$ feels only forces from objects touching $m_1$ ($m_2$ and gravity).',
        },
      ],
      testSetup: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 12, muS: 0.4, muK: 0.25, floorRough: false },
      observePrompt:
        'Check the isolated FBD of $m_1$ on the right: $\\vec{f}_{21}$ points rightward while its partner $\\vec{f}_{12}$ points leftward on $m_2$.',
    },
    {
      id: 'sb-slip-lab-frame',
      simSlug: 'stacked-blocks',
      topicTitle: 'Slipping Above the Threshold (Lab Frame vs. Truck Bed)',
      question:
        'On the same stack ($m_1 = 2.0\\text{ kg}$ on $m_2 = 4.0\\text{ kg}$, $\\mu_s = 0.40, \\mu_k = 0.25$, smooth floor), $m_2$ is yanked rightward with $F_{\\mathrm{app}} = 33\\text{ N}$, exceeding $F_{\\mathrm{crit}} = 23.5\\text{ N}$ so the blocks slip. While $m_1$ is still on top of $m_2$, which way does $m_1$ accelerate relative to the room?',
      options: [
        {
          id: 'A',
          label: 'Leftward, because $m_1$ slides toward the back edge of $m_2$',
          isCorrect: false,
          explanation:
            '$m_1$ moves leftward *relative to $m_2$* only because $m_2$ accelerates rightward faster than $m_1$ does.',
        },
        {
          id: 'B',
          label: 'Zero acceleration—it stays stationary in the room while $m_2$ pulls out from under it',
          isCorrect: false,
          explanation:
            'Zero acceleration would require $\\mu_k = 0$ (a frictionless interface). With $\\mu_k = 0.25$, kinetic friction pulls $m_1$ forward.',
        },
        {
          id: 'C',
          label: 'Rightward at $a_1 = +\\mu_k g = +2.45\\text{ m/s}^2$ (slower than $a_2 = +7.03\\text{ m/s}^2$)',
          isCorrect: true,
          explanation:
            'As $m_2$ slides rightward beneath $m_1$, kinetic friction from $m_2$ on $m_1$ points *rightward* ($f_{21} = +\\mu_k m_1 g = +4.90\\text{ N}$), giving $a_1 = +2.45\\text{ m/s}^2$ in the lab frame while $a_2 = (33 - 4.90)/4.0 = +7.03\\text{ m/s}^2$.',
        },
      ],
      testSetup: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 33, muS: 0.4, muK: 0.25, floorRough: false },
      observePrompt:
        'Press Play and compare $\\vec{a}_1$ and $\\vec{a}_2$ in the upper kinematic lane: both point right while the seam mark separates.',
    },
    {
      id: 'sb-normal-pair',
      simSlug: 'stacked-blocks',
      topicTitle: 'Normal Force Third-Law Partner',
      question:
        'Block $m_1 = 2.0\\text{ kg}$ rests on $m_2 = 4.0\\text{ kg}$ ($F_{\\mathrm{app}} = 0$). Which force is the Newton’s third-law partner of the upward normal force $\\vec{F}_{N,21}$ ($19.6\\text{ N}$) exerted by $m_2$ on $m_1$?',
      options: [
        {
          id: 'A',
          label: 'The downward gravitational force $\\vec{F}_{g,1}$ ($19.6\\text{ N}$) on $m_1$',
          isCorrect: false,
          explanation:
            '$\\vec{F}_{N,21}$ and $\\vec{F}_{g,1}$ both act on $m_1$ and have different physical natures (contact vs. gravitational). Their equality is Newton’s first law on $m_1$, not Newton’s third law.',
        },
        {
          id: 'B',
          label: 'The downward normal force $\\vec{F}_{N,12}$ ($19.6\\text{ N}$) exerted by $m_1$ on $m_2$',
          isCorrect: true,
          explanation:
            'Swapping agent and object (“normal from $m_2$ on $m_1$” $\\leftrightarrow$ “normal from $m_1$ on $m_2$”) gives $\\vec{F}_{N,12}$ downward on $m_2$, which is why the floor must supply $F_{N,\\mathrm{fl}} = F_{g,2} + F_{N,12} = 58.8\\text{ N}$.',
        },
        {
          id: 'C',
          label: 'The upward floor normal force $\\vec{F}_{N,\\mathrm{fl}}$ ($58.8\\text{ N}$) on $m_2$',
          isCorrect: false,
          explanation:
            '$\\vec{F}_{N,\\mathrm{fl}}$ is an interaction between the floor and $m_2$, with magnitude $(m_1 + m_2)g = 58.8\\text{ N} \\neq 19.6\\text{ N}$.',
        },
      ],
      testSetup: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 0, muS: 0.4, muK: 0.25, floorRough: false, showPairs: true },
      observePrompt:
        'Inspect the teal normal pair $\\vec{F}_{N,21}$ (up on $m_1$) and $\\vec{F}_{N,12}$ (down on $m_2$) in the Exploded FBDs.',
    },
  ],
};
