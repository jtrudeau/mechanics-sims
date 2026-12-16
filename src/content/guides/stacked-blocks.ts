import type { SimGuideContent } from '../types';

export const stackedBlocksGuide: SimGuideContent = {
  learningGoals: [
    'Distinguish the normal third-law pair ($\\vec{F}_{N,21}$ on $m_1$ and $\\vec{F}_{N,12}$ downward on $m_2$) from gravitational forces, explaining why $F_{N,\\mathrm{fl}} = (m_1 + m_2)g$.',
    'Explain how static friction $\\vec{f}_{21}$ acts forward in the direction of motion on the unpulled block to accelerate it.',
    'Compute the maximum pull $F_{\\mathrm{crit}}$ before slipping when pulling $m_2$ vs. pulling $m_1$.',
    'Contrast relative slipping ($m_1$ drifting toward the rear of $m_2$) with lab-frame acceleration ($\\vec{a}_1$ still pointing forward at $+\\mu_k g$).',
  ],
  howToUse: [
    'Select **At rest: normal pair** ($F_{\\mathrm{app}} = 0$) and inspect the right-hand Exploded FBDs: $\\vec{F}_{N,21}$ and $\\vec{F}_{N,12}$ form the third-law normal pair, while $\\vec{F}_{N,21}$ and $\\vec{F}_{g,1}$ balance by Newton’s first law on $m_1$.',
    'Select **Pull bottom, locked together** and press **Play**: the only horizontal arrow on $m_1$ is $\\vec{f}_{21}$ pointing *rightward*, matching $\\vec{a}_1$.',
    'Select **Pull bottom, kinetic slip** ($F_{\\mathrm{app}} > F_{\\mathrm{crit}}$) and press **Play**: watch the seam alignment mark separate while *both* $\\vec{a}_1$ and $\\vec{a}_2$ point rightward in the lab frame ($a_2 > a_1$).',
    'Switch **Pull applied to** to **Top block $m_1$** and observe how $\\vec{f}_{21}$ and $\\vec{f}_{12}$ reverse roles: now $\\vec{f}_{12}$ pulls $m_2$ rightward.',
  ],
  watchFors: [
    '**Calling $\\vec{F}_{N,21}$ and $\\vec{F}_{g,1}$ a third-law pair:** Both act on $m_1$. The third-law partner of $\\vec{F}_{N,21}$ (from $m_2$ on $m_1$) is $\\vec{F}_{N,12}$ (from $m_1$ downward on $m_2$).',
    '**Drawing friction leftward on $m_1$ when $m_2$ is pulled right:** Relative to $m_2$, $m_1$ tends to lag leftward, so $m_2$ exerts a *rightward* friction force $\\vec{f}_{21}$ on $m_1$.',
    '**Using $(m_1 + m_2)g$ for interface friction:** Interface friction depends only on the normal force at that seam, $F_{N,21} = m_1 g$, never $(m_1 + m_2)g$.',
    '**Predicting $m_1$ moves backward in the room during slip:** When $m_2$ is yanked rightward on a level surface, $\\vec{f}_{21} = +\\mu_k m_1 g$ still points right, so $a_1 = +\\mu_k g > 0$ rightward relative to the floor.',
  ],
  canvasTips: [
    'The vertical tick mark across the $m_1/m_2$ seam stays aligned when the blocks move together and splits apart as soon as $F_{\\mathrm{app}} > F_{\\mathrm{crit}}$.',
    'In the Exploded FBDs on the right, downward forces on $m_2$ are separated onto left ($\\vec{F}_{g,2}$) and right ($\\vec{F}_{N,12}$) pins so you can see $F_{N,\\mathrm{fl}} = F_{g,2} + F_{N,12}$ visually.',
  ],
  tryThis:
    'With $m_1 = 2\\,\\mathrm{kg}$, $m_2 = 4\\,\\mathrm{kg}$, and $\\mu_s = 0.40$ on a smooth floor, calculate $F_{\\mathrm{crit}} = (m_1 + m_2)\\mu_s g$, then test $F_{\\mathrm{app}} = 22\\,\\mathrm{N}$ vs. $26\\,\\mathrm{N}$.',
  revisionProblems: [
    {
      id: 'sb-1',
      prompt:
        'Block $m_1 = 2.0\\,\\mathrm{kg}$ rests on $m_2 = 4.0\\,\\mathrm{kg}$ on a frictionless floor ($\\mu_s = 0.40, \\mu_k = 0.25$ between blocks, $g = 9.8\\,\\mathrm{m/s}^2$). What is the maximum rightward pull $F_{\\mathrm{app}}$ on $m_2$ so the blocks accelerate together without slipping?',
      hint: 'Top block max acceleration is $a_{\\max} = f_{s,\\max}/m_1 = \\mu_s g$. Multiply by $(m_1 + m_2)$.',
      checkWithSim: [
        'Set $m_1 = 2, m_2 = 4, \\mu_s = 0.40$, Rough floor unchecked, and read $F_{\\mathrm{crit}}$ in the top bar.',
      ],
      answer:
        '$a_{\\max} = \\mu_s g = 3.92\\,\\mathrm{m/s}^2$, so $F_{\\mathrm{crit}} = (2.0 + 4.0)(3.92) = 23.5\\,\\mathrm{N}$.',
      simParams: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 23, muS: 0.4, muK: 0.25, floorRough: false, showValues: true },
    },
    {
      id: 'sb-2',
      prompt:
        'Using the same stack ($m_1 = 2.0\\,\\mathrm{kg}$, $m_2 = 4.0\\,\\mathrm{kg}$, $\\mu_s = 0.40, \\mu_k = 0.25$, smooth floor), $m_2$ is yanked right with $F_{\\mathrm{app}} = 30\\,\\mathrm{N}$. Find the lab-frame accelerations $a_1$ and $a_2$.',
      hint: 'Since $30\\,\\mathrm{N} > 23.5\\,\\mathrm{N}$, the blocks slip: $f_{21} = +\\mu_k m_1 g$ on $m_1$ and $f_{12} = -\\mu_k m_1 g$ on $m_2$.',
      checkWithSim: [
        'Set $F_{\\mathrm{app}} = 30\\,\\mathrm{N}$, enable Show values, and press Play.',
      ],
      answer:
        '$f_k = 0.25(2.0)(9.8) = 4.90\\,\\mathrm{N}$. Thus $a_1 = 4.90/2.0 = +2.45\\,\\mathrm{m/s}^2$ (rightward) and $a_2 = (30 - 4.90)/4.0 = +6.28\\,\\mathrm{m/s}^2$ (rightward).',
      simParams: { pullTarget: 'bottom', m1: 2, m2: 4, fApp: 30, muS: 0.4, muK: 0.25, floorRough: false, showValues: true },
    },
  ],
};
