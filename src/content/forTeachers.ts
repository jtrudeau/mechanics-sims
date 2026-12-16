import { simulations } from './simulations';

export const forTeachers = {
  suiteTitle: 'SN1 Mechanics Simulations',
  courseLine:
    'Interactive figures for Mechanics (203-SN1-RE) and related college classical mechanics courses.',
  purpose: [
    'Connect equations, free-body diagrams, and graphs to the motion shown on the canvas.',
    'Support a short cycle of prediction, interaction, and explanation in class or as homework.',
    'Provide a Tips & practice tab with formative problems tied to each simulation.',
  ],
  scopeNotes: [
    'These pages are formative tools. They are not an LMS, an auto-graded quiz system, or a replacement for laboratory measurement.',
    'Learning still depends on instructor framing and student explanation; the simulations alone do not certify understanding.',
  ],
  activityPattern: {
    title: 'Suggested 10–15 minute pattern',
    steps: [
      {
        name: 'Predict (2–3 min)',
        detail:
          'Pose one question from the Suggested exercise panel, a Prediction check, or a revision problem. Students record a brief prediction before changing controls. In a Prediction check, the explanatory paragraph appears only after Apply setup.',
      },
      {
        name: 'Interact (5–7 min)',
        detail:
          'Use Projector view (W) and the one-click Presets at the top of Parameters to step between physical regimes, comparing the figure and optional Show values readout with the prediction. Expand Theory & equations directly under the stage during board derivations.',
      },
      {
        name: 'Explain & Practice (5–10 min)',
        detail:
          'Open Split-view problems (?sim=...) so pairs or individuals work through checks and multi-step problems right beside the live figure. Use Poll mode during live voting and Review mode to pop open full board-style write-ups afterward.',
      },
    ],
  },
  revisionUse: [
    'In Practice mode (default), student hints stay open while short symbolic + numerical solutions unlock on a correct check or after repeated distinct attempts (3 numerical, 2 multiple-choice). Repeated clicks on the same value only count once.',
    'Multi-step homework problems unlock an Open full worked write-up pop-out sheet once every part of that problem has been solved or attempted, keeping the narrow split-pane column uncluttered while still modeling complete exam derivations.',
    'Switch the header bar to Poll (or append ?quiz=1) when projecting questions for a live vote to hide hints and solutions, or to Review to unlock every solution and pop-out write-up in your tab immediately.',
    'Use Copy setup link on any simulation to paste an exact parameter configuration directly into lecture slides, Omnivox, or Moodle.',
    'Matching problems use Open simulation or Load setup to apply matching control values, while paper problems use a Related check button that opens a related simulation and names a quantity the canvas shows, rather than loading the figure as drawn.',
    'The Problem sets page (/problems) filters by unit or by individual simulation (/problems?sim=...) alongside a live split-pane simulation. Progress stays on that device only.',
  ],
  suggestedSequence: [
    'Unit 1 — Kinematics: Instantaneous velocity via tangent, Kinematics graphs (slope and area on $x(t)$, $v(t)$, $a(t)$), then Uniform vs non-uniform circular motion.',
    'Unit 2 — Dynamics & Forces: single-body FBDs first — Newton’s first law (inertia and steady velocity under $\\Sigma\\vec{F} = \\vec{0}$), Static equilibrium on a force table ($\\Sigma\\vec{F} = \\vec{0}$ in 2D), Friction (horizontal static limit vs kinetic), and Inclined plane & slipping angle ($F_N = mg\\cos\\theta$, $\\theta_c = \\arctan\\mu_s$); then interacting bodies — Newton’s third law (side-by-side contact pairs), Newton’s second law (cart and hanging mass), and Stacked blocks (vertical normal pair, forward static traction, and kinetic slip).',
    'Unit 3 — Work & Energy: Work and mechanical energy on a track (conservative exchange $K \\leftrightarrow U_g$ and frictional dissipation $W_f$).',
    'Unit 4 — Rotational Dynamics: Rotational kinematics graphs ($\\alpha(t)$, $\\omega(t)$, $\\theta(t)$), followed by Torque and fixed-axis rotation ($\\tau_{\\mathrm{net}} = I\\alpha$).',
    'Assign single-topic Problem sets (/problems?sim=...) for studio groups or homework so students test each step directly in the split pane.',
  ],
  classroomLogistics: [
    'On a projector, press W (or click Projector view) to collapse the sidebar and widen the stage while keeping Presets, Parameters, and Theory & equations accessible.',
    'On phones and small tablets, use the menu in the top bar (the desktop sidebar is hidden below 540 px width).',
    'Use Split-view problems from any simulation header to keep the problem text and live simulation side by side without switching tabs.',
  ],
  simIndex: simulations.map((s) => ({
    title: s.shortTitle,
    goal: s.learningGoalOneLiner,
    simPath: s.simPath,
    guidePath: s.guidePath,
    topicGroup: s.topicGroup,
  })),
};

export const aboutPage = {
  title: 'About',
  eyebrow: 'Authorship · Contact',
  lead:
    'This suite was developed for college Mechanics instruction, with Dawson College’s 203-SN1-RE (Science Naturelles 1) as the primary course context.',
  author: {
    name: 'Joel Trudeau',
    role: 'Physics teacher, Dawson College',
    email: 'jtrudeau at dawsoncollege dot qc dot ca',
  },
  projectNotes: [
    'The simulations began as standalone HTML prototypes and were consolidated into a single React application so that layout, vector styling, and pedagogical scaffolding stay consistent across topics.',
    'Each simulation pairs a live canvas with a Tips & practice tab: learning goals, operating notes, common difficulties, and formative problems that can load a matching control setup.',
    'A Problem sets hub lets students check numeric and multiple-choice answers alongside an interactive simulation pane, filtered by unit or by topic. Short solutions unlock after a correct check or repeated distinct attempts, full multi-step write-ups open in a pop-out modal sheet, and a Poll / Review switch supports classroom projection. Progress stays on the device.',
    'The For Teachers page describes a short classroom pattern and a suggested topic order. Hosting may use GitHub Pages or institutional servers as deployment decisions mature.',
  ],
  acknowledgements:
    'Course framing follows the Dawson College Mechanics (203-SN1-RE) syllabus. Colleagues teaching other sections of the same course share that curriculum context.',
  repoNote:
    'Source is at github.com/jtrudeau/mechanics-sims. Clone, install, and run from the repository root.',
};
