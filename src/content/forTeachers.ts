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
          'Pose one question from the Suggested exercise panel, a Concept Challenge, or a revision problem. Students record a brief prediction before changing controls. In a Concept Challenge, the explanatory paragraph appears only after Apply setup.',
      },
      {
        name: 'Interact (5–7 min)',
        detail:
          'Open the simulation, set the indicated parameters, and compare the canvas and optional Show values readout with the prediction. Expand Theory & equations after the first attempt if needed.',
      },
      {
        name: 'Explain (3–5 min)',
        detail:
          'Students revise their account using Learning goals and Common difficulties on the Tips & practice tab. Address one misconception from that list.',
      },
    ],
  },
  revisionUse: [
    'Student hints are open on practice questions, while worked solutions stay hidden until you unlock them (passphrase on this page). Check grades an attempt without revealing the solution.',
    'Unlock lasts for this browser tab. Lock (or close the tab) before a student uses the same machine.',
    'For a closed warm-up on a projector, open Tips & practice with ?tab=practice&quiz=1 so hints and answers stay hidden even if this tab is unlocked.',
    'Matching problems use Load setup to open the simulation with matching control values, while paper problems use a Related check button that opens a related simulation and names a quantity the canvas shows, rather than loading the figure as drawn.',
    'The Problem sets page (/problems) pairs short checks and a multi-step homework / class problem with a live split-pane simulation. Unlock to see per-part solutions and a full teacher write-up. Progress is local only.',
    'Ask pairs to agree on an answer before you unlock and walk through the explanation.',
  ],
  suggestedSequence: [
    'Unit 1 — Kinematics: Instantaneous velocity via tangent, Kinematics graphs (slope and area on $x(t)$, $v(t)$, $a(t)$), then Uniform vs non-uniform circular motion.',
    'Unit 2 — Dynamics & Forces: Newton’s second law (cart and hanger), Friction (static limit vs kinetic), Newton’s third law (action-reaction pairs), and Force table (vector equilibrium $\\Sigma\\vec{F} = \\vec{0}$).',
    'Unit 3 — Work & Energy: Work and mechanical energy on a track (conservative exchange $K \\leftrightarrow U_g$ and frictional dissipation $W_f$).',
    'Unit 4 — Rotational Dynamics: Rotational kinematics graphs ($\\alpha(t)$, $\\omega(t)$, $\\theta(t)$), followed by Torque and fixed-axis rotation ($\\tau_{\\mathrm{net}} = I\\alpha$).',
    'Assign Problem sets as homework or exit tickets, using Open simulation to run matching setups directly in the split pane.',
  ],
  classroomLogistics: [
    'On a projector, collapse the sidebar or use Widen canvas to keep attention on the figure.',
    'On phones and small tablets, use the menu in the top bar (the desktop sidebar is hidden below 540 px width).',
    'Students may keep the simulation and Tips & practice open in two tabs, or use the header link.',
    'Do not put the solution passphrase in student handouts. It is a classroom deterrent, not an account system.',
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
    office: '7A.20',
    local: '4019',
    email: 'jtrudeau@dawsoncollege.qc.ca',
  },
  projectNotes: [
    'The simulations began as standalone HTML prototypes and were consolidated into a single React application so that layout, vector styling, and pedagogical scaffolding stay consistent across topics.',
    'Each simulation pairs a live canvas with a Tips & practice tab: learning goals, operating notes, common difficulties, and formative problems that can load a matching control setup.',
    'A Problem sets hub lets students check numeric and multiple-choice answers alongside an interactive simulation pane. Short hints are open during practice, while worked solutions stay locked until an instructor unlocks them on this device. Progress stays on the device.',
    'The For Teachers page describes a short classroom pattern and a suggested topic order. Hosting may use GitHub Pages or institutional servers as deployment decisions mature.',
  ],
  acknowledgements:
    'Course framing follows the Dawson College Mechanics (203-SN1-RE) syllabus. Colleagues teaching other sections of the same course share that curriculum context.',
  repoNote:
    'Source is at github.com/jtrudeau/mechanics-sims. Clone, install, and run from the repository root.',
};
