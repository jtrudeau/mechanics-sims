import type { SimGuideContent } from '../types';

export const rotationalKinematicsGuide: SimGuideContent = {
  learningGoals: [
    'Use the rotational analogues: $\\theta \\leftrightarrow x$, $\\omega \\leftrightarrow v$, $\\alpha \\leftrightarrow a$.',
    'Read slope of $\\theta$–$t$ as $\\omega$ and slope of $\\omega$–$t$ as $\\alpha$.',
    'Read signed area under $\\omega$–$t$ as $\\Delta\\theta$ and under $\\alpha$–$t$ as $\\Delta\\omega$.',
    'Connect a spinning wheel’s kinematics graphs to $v_t = \\omega R$ at the rim.',
    'Classify a rim point as UCM ($\\alpha = 0$, $a_t = 0$) or non-UCM (both $a_r$ and $a_t$).',
    'Compute $a_r = \\omega^2 R$ and $a_t = \\alpha R$ from the same $\\omega(t)$ and $\\alpha(t)$ shown on the graphs.',
  ],
  howToUse: [
    'Pick a profile: constant $\\omega$, constant $\\alpha$, or spin-up then coast.',
    'Use $0.25\\times$ or $0.5\\times$ playback speed (or drag across the right-hand graphs) to inspect fast spin rates clearly.',
    'Watch the equal-$\\Delta t$ strobe marks on the rim: uniform spacing indicates constant $\\omega$, whereas expanding spacing shows $\\alpha$ increasing speed.',
    'Set $[t_A, t_B]$, shade $\\omega$–$t$, and enable Show values to verify $\\Delta\\theta$ and $\\omega_{\\mathrm{avg}}$.',
    'Change $R$ and confirm that $\\theta,\\omega,\\alpha$ graphs stay unchanged while rim vectors scale.',
  ],
  watchFors: [
    'Mixing degrees and radians — the graphs use radians.',
    'Thinking a horizontal $\\omega$–$t$ graph means the wheel has stopped rather than spinning at constant rate.',
    'Confusing $\\alpha$ (how fast $\\omega$ changes) with $\\omega$ (how fast $\\theta$ changes).',
    'Forgetting that $\\Delta\\theta$ from area can exceed $2\\pi$ across multiple revolutions.',
    'Calling constant $\\omega$ “no acceleration”: a rim point still has inward $a_r$.',
    'Mixing $a_t = \\alpha R$ (changes speed) with $a_r = \\omega^2 R$ (changes direction).',
  ],
  canvasTips: [
    'The wheel sits beside the stacked $\\alpha(t), \\omega(t), \\theta(t)$ graphs so you can compare vector changes with slopes and areas simultaneously.',
    'Use the Rim vectors selector to inspect Velocity ($\\vec{v}$), Acceleration ($\\vec{a}$), or both, and check Components ($\\vec{a}_r, \\vec{a}_t$) to resolve $\\vec{a}$ separately.',
    'Equal-$\\Delta t$ rim strobe marks show angular displacement per $0.25\\,\\mathrm{s}$ interval.',
    'Green shading on $\\omega$–$t$ is $\\Delta\\theta$, and purple/amber shading on $\\alpha$–$t$ is $\\Delta\\omega$.',
    'Enable Show values below the canvas when you want exact numerical readouts.',
  ],
  tryThis:
    'On Constant $\\alpha$, freeze at a time when $\\omega \\neq 0$. Compare $a_r$ and $a_t$. Then switch to Constant $\\omega$ with the same $\\omega$ and $R$: which vector disappears, and why?',
  revisionProblems: [
    {
      id: 'rk-1',
      prompt:
        'Constant $\\alpha = 1.5\\,\\mathrm{rad/s}^2$, $\\omega_0 = 0$. Find $\\omega$ and $\\theta$ at $t = 4\\,\\mathrm{s}$.',
      hint: '$\\omega = \\omega_0 + \\alpha t$ and $\\theta = \\omega_0 t + \\tfrac{1}{2}\\alpha t^2$ (radians).',
      checkWithSim: [
        'Choose Constant $\\alpha$, set $\\alpha = 1.5$, $\\omega_0 = 0$.',
        'Set cursor $t = 4\\,\\mathrm{s}$ and enable Show values.',
      ],
      answer: '$\\omega(4) = 6\\,\\mathrm{rad/s}$. $\\theta(4) = \\tfrac{1}{2}(1.5)(16) = 12\\,\\mathrm{rad}$.',
      simParams: { profile: 'const-alpha', alpha: 1.5, w0: 0, tMax: 8, tCursor: 4 },
    },
    {
      id: 'rk-2',
      prompt:
        'Same motion. Area under $\\omega$–$t$ from $0$ to $4\\,\\mathrm{s}$ should equal $\\Delta\\theta$. Compute the triangle.',
      hint: '$\\omega$ goes from $0$ to $6\\,\\mathrm{rad/s}$ in $4\\,\\mathrm{s}$.',
      checkWithSim: [
        'Set $t_A = 0$, $t_B = 4$ and enable $\\omega$–$t$ area.',
        'Compare with $\\theta(4) - \\theta(0)$ using Show values.',
      ],
      answer: '$\\tfrac{1}{2}(4)(6) = 12\\,\\mathrm{rad} = \\Delta\\theta$.',
      simParams: { profile: 'const-alpha', alpha: 1.5, w0: 0, tA: 0, tB: 4, tCursor: 4 },
    },
    {
      id: 'rk-3',
      prompt:
        'Spin-up then coast. After $\\alpha$ drops to zero, what happens to $\\theta$–$t$ and to $\\omega$–$t$?',
      hint: 'Coast means constant $\\omega$, so $\\theta$ grows linearly.',
      checkWithSim: [
        'Choose Spin-up then coast.',
        'Watch the $\\alpha$–$t$ step down, then inspect the other two graphs and the rim strobe spacing.',
      ],
      answer:
        '$\\omega$–$t$ becomes horizontal (constant spin). $\\theta$–$t$ becomes a straight line with that slope. $\\alpha = 0$. The wheel continues spinning steadily.',
      simParams: { profile: 'spin-coast', tCursor: 5 },
    },
    {
      id: 'rk-4',
      prompt:
        'A disk of radius $R = 0.40\\,\\mathrm{m}$ has $\\omega = 5.0\\,\\mathrm{rad/s}$. What is the rim speed $v_t$? If $R$ doubles at the same $\\omega$, what happens to $v_t$?',
      hint: '$v_t = \\omega R$. Angular graphs do not depend on $R$.',
      checkWithSim: [
        'Choose Constant $\\omega$, set $\\omega_0 = 5$, $R = 0.4$, and enable Show values.',
        'Read $v_t$, then double $R$.',
      ],
      answer: '$v_t = 5.0 \\times 0.40 = 2.0\\,\\mathrm{m/s}$. Doubling $R$ doubles $v_t$ to $4.0\\,\\mathrm{m/s}$, while $\\omega$ is unchanged.',
      simParams: { profile: 'const-omega', w0: 5, R: 0.4, tCursor: 2 },
    },
    {
      id: 'rk-5',
      prompt:
        'Constant $\\omega = 4.0\\,\\mathrm{rad/s}$, $R = 0.50\\,\\mathrm{m}$. Is a rim point in UCM or non-UCM? Find $a_r$ and $a_t$.',
      hint: 'UCM means constant speed on a circle: $\\alpha = 0$ so $a_t = 0$, while $a_r = \\omega^2 R$ is nonzero.',
      checkWithSim: [
        'Choose Constant $\\omega$ (UCM at rim), set $\\omega_0 = 4$, $R = 0.5$.',
        'Keep Rim vectors on and check $a_r$ and $a_t$ in Show values.',
      ],
      answer:
        'UCM. $a_t = 0$. $a_r = (4)^2(0.50) = 8.0\\,\\mathrm{m/s}^2$ toward the axis. Speed is constant while velocity changes direction.',
      simParams: { profile: 'const-omega', w0: 4, R: 0.5, tCursor: 1 },
    },
    {
      id: 'rk-6',
      prompt:
        'Same $R = 0.50\\,\\mathrm{m}$, now constant $\\alpha = 2.0\\,\\mathrm{rad/s}^2$ from rest. At $t = 2.0\\,\\mathrm{s}$, find $\\omega$, $a_t$, $a_r$, and $|\\vec{a}|$ at the rim.',
      hint: '$\\omega = \\alpha t$, $a_t = \\alpha R$, $a_r = \\omega^2 R$, $|a| = \\sqrt{a_r^2+a_t^2}$.',
      checkWithSim: [
        'Choose Constant $\\alpha$, $\\alpha = 2$, $\\omega_0 = 0$, $R = 0.5$, cursor at $t = 2$.',
        'Enable Show values and compare with the Non-UCM status badge.',
      ],
      answer:
        '$\\omega = 4.0\\,\\mathrm{rad/s}$, $a_t = 1.0\\,\\mathrm{m/s}^2$, $a_r = 8.0\\,\\mathrm{m/s}^2$, $|a| = \\sqrt{65} \\approx 8.06\\,\\mathrm{m/s}^2$. Non-UCM: both components act.',
      simParams: { profile: 'const-alpha', alpha: 2, w0: 0, R: 0.5, tCursor: 2 },
    },
  ],
};
