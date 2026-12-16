# SN1 Mechanics Simulations

Interactive figures for college Mechanics (**203-SN1-RE**) and related classical mechanics courses. Each simulation pairs a live canvas with equations, free-body diagrams, and graphs so students can predict, interact, and explain.

**Live site:** https://jtrudeau.github.io/mechanics-sims/

**Author:** Joel Trudeau, Physics, Dawson College (`jtrudeau at dawsoncollege dot qc dot ca`).

MIT License. You are welcome to use and adapt the suite in your own classroom.

## For teachers

Share the site with students as you would any other web resource. There is no sign-in.

**Simulations** — open a topic, step between one-click physical **Presets** or adjust parameters, and use Play. Press **W** (or click **Projector view**) when projecting, and use **Copy setup link** to share an exact configuration.

**Tips & practice** — learning goals, operating notes, common difficulties, and formative problems.

**Problem sets** (`/problems`, or `/problems?sim=<slug>` for a single topic) — numeric and multiple-choice checks alongside an interactive split-pane simulation. Progress stays on that device only.

**For Teachers** (`/for-teachers`) — a short classroom pattern, suggested topic order, and the **Practice / Poll / Review** mode switch.

### Classroom & study modes

- **Practice** (default) — hints are open; short symbolic + numerical solutions unlock on a **correct check** or after **3 distinct numerical** (or **2 distinct multiple-choice**) attempts. On multi-step problems, a pop-out **Model exam write-up** sheet unlocks once all parts are solved or attempted.
- **Poll** (or `?quiz=1`) — hides hints and solutions in that browser tab while projecting a question for a live class vote.
- **Review** — unlocks all per-part solutions and pop-out model write-ups immediately in that browser tab for front-of-room walkthroughs.

## Run locally

You need [Node.js](https://nodejs.org/).

```bash
git clone https://github.com/jtrudeau/mechanics-sims.git
cd mechanics-sims
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm run build          # production build
npm run build:gh-pages # same, with base path /mechanics-sims/
```

## Simulations

Kinematics, forces, then energy and rotation:

1. Instantaneous velocity
2. Kinematics graphs
3. Circular motion
4. Newton’s first law (inertia & balanced forces)
5. Force table equilibrium ($\Sigma\vec{F} = \vec{0}$)
6. Friction (static limit vs kinetic)
7. Inclined plane & slipping angle ($\theta_c = \arctan\mu_s$)
8. Newton’s third law (side-by-side contact pairs)
9. Newton’s second law (cart & hanging mass)
10. Stacked blocks (friction & 3rd-law pairs)
11. Work–energy track
12. Rotational kinematics
13. Fixed-axis rotation

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Joel Trudeau.
