import type { SimGuideContent } from '../types';

export const fixedAxisRotationGuide: SimGuideContent = {
  learningGoals: [
    'Compute torque from force, lever arm, and angle: $\\tau = r F \\sin\\phi$.',
    'Relate net torque to angular acceleration via $\\tau_\\mathrm{net} = I\\alpha$.',
    'Compare how radial mass distribution ($I$ presets) changes $\\alpha$ under identical torque.',
    'Connect rotational kinetic energy and rim speed to translational dynamics.',
  ],
  howToUse: [
    'Pick a rigid body (disk, hoop, or rod) and check $I$ via Show values.',
    'Adjust lever arm $r$ and force angle $\\phi$ (or drag near the force arrow on the canvas) to observe $\\vec{F}_t$ and $\\vec{F}_r$.',
    'Enable Compare disk vs hoop to watch both bodies accelerate simultaneously at the same $M$, $R$, $F$, $r$, and $\\phi$.',
    'Use $0.25\\times$ or $0.5\\times$ speed when $\\omega$ grows large, or add brake torque to reverse $\\alpha$.',
  ],
  watchFors: [
    'Thinking a large force magnitude always produces a large torque regardless of $r$ and $\\phi$.',
    'Confusing total mass $M$ with moment of inertia $I$.',
    'Assuming a thin hoop and a solid disk of equal $M$ and $R$ share the same $\\alpha$.',
    'Mixing up the radial force component $\\vec{F}_r$ (supported by the axle) with the torque-producing component $\\vec{F}_t$.',
  ],
  canvasTips: [
    'Only the tangential component $\\vec{F}_t$ contributes to $\\tau = r F_t$, while $\\vec{F}_r$ pulls against the fixed pivot.',
    'Compare disk vs hoop overlays a dashed ghost wheel so you can see $\\theta_\\mathrm{disk}(t) = 2\\theta_\\mathrm{hoop}(t)$ directly.',
    'Use Show values below the canvas to read $I$, $\\tau_\\mathrm{net}$, $\\alpha$, $\\omega$, $v_t$, and $K_\\mathrm{rot}$.',
  ],
  tryThis:
    'For equal $M$, $R$, and applied force, compare $\\alpha$ for a solid disk and a hoop (Compare disk vs hoop).',
  revisionProblems: [
    {
      id: 'far-1',
      prompt:
        'A force $F = 10\\,\\mathrm{N}$ acts at $r = 0.5\\,\\mathrm{m}$ with $\\phi = 90^\\circ$ on a body with $I = 2\\,\\mathrm{kg\\cdot m^{2}}$. Find $\\tau$ and $\\alpha$.',
      hint: '$\\tau = r F \\sin\\phi$ and $\\alpha = \\tau / I$.',
      checkWithSim: [
        'Set $M = 4\\,\\mathrm{kg}$, $R = 1.0\\,\\mathrm{m}$ (solid disk, $I = 2\\,\\mathrm{kg\\cdot m^2}$), $F = 10\\,\\mathrm{N}$, $r = 0.5\\,\\mathrm{m}$, and $\\phi = 90^\\circ$.',
        'Enable Show values to check $\\tau_\\mathrm{net}$ and $\\alpha$.',
      ],
      answer:
        '$\\tau = 0.5 \\times 10 \\times 1 = 5\\,\\mathrm{N\\cdot m}$ and $\\alpha = 5/2 = 2.5\\,\\mathrm{rad/s}^2$.',
      simParams: { mass: 4, size: 1, force: 10, forceRadius: 0.5, forceAngleDeg: 90, preset: 'solid-disk' },
    },
    {
      id: 'far-2',
      prompt:
        'Same $F$ and $r$ as above, with $\\phi = 30^\\circ$. How does $\\tau$ change?',
      hint: '$\\sin 30^\\circ = 1/2$.',
      checkWithSim: [
        'Change the angle $\\phi$ to $30^\\circ$ and compare $\\vec{F}_t$ and $\\tau_\\mathrm{net}$ against $\\phi = 90^\\circ$.',
      ],
      answer:
        '$\\tau = 0.5 \\times 10 \\times 0.5 = 2.5\\,\\mathrm{N\\cdot m}$, half the perpendicular value.',
      simParams: { mass: 4, size: 1, force: 10, forceRadius: 0.5, forceAngleDeg: 30, preset: 'solid-disk' },
    },
    {
      id: 'far-3',
      prompt:
        'Solid disk vs hoop: both $M = 4\\,\\mathrm{kg}$, $R = 0.5\\,\\mathrm{m}$, under equal torque $\\tau$. Which has larger $\\alpha$, and by what factor?',
      hint: '$I_\\mathrm{disk} = \\tfrac{1}{2}MR^2$ and $I_\\mathrm{hoop} = MR^2$.',
      checkWithSim: [
        'Set $M = 4\\,\\mathrm{kg}$, $R = 0.5\\,\\mathrm{m}$, and enable Compare disk vs hoop.',
        'Compare $\\alpha_\\mathrm{disk}$ and $\\alpha_\\mathrm{hoop}$ on the canvas.',
      ],
      answer:
        '$I_\\mathrm{hoop} = 2 I_\\mathrm{disk}$, so $\\alpha_\\mathrm{disk} = 2\\alpha_\\mathrm{hoop}$ for the same torque.',
      simParams: {
        mass: 4,
        size: 0.5,
        force: 12,
        forceRadius: 0.5,
        forceAngleDeg: 90,
        preset: 'solid-disk',
        compareDiskHoop: true,
      },
    },
    {
      id: 'far-4',
      prompt:
        'If $\\omega = 4\\,\\mathrm{rad/s}$ and $R = 1\\,\\mathrm{m}$, what is rim tangential speed? How does $K_\\mathrm{rot}$ scale if $\\omega$ doubles at fixed $I$?',
      hint: '$v_t = \\omega R$ and $K_\\mathrm{rot} = \\tfrac{1}{2} I \\omega^2$.',
      checkWithSim: [
        'Set $\\omega_0 = 4\\,\\mathrm{rad/s}$, $R = 1\\,\\mathrm{m}$, $F = 0$, and enable Show values.',
        'Compare $K_\\mathrm{rot}$ against $\\omega_0 = 2\\,\\mathrm{rad/s}$.',
      ],
      answer:
        '$v_t = 4 \\times 1 = 4\\,\\mathrm{m/s}$. Doubling $\\omega$ multiplies $K_\\mathrm{rot}$ by $4$.',
      simParams: { mass: 4, size: 1, force: 0, forceRadius: 1, omega0: 4, preset: 'solid-disk' },
    },
  ],
};
