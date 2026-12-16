import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub;

afterEach(() => {
  cleanup();
});
import { PredictionGate } from '../src/components/pedagogy/PredictionGate';
import { MultiStepCard, ProblemCard, numericOk, parseStudentNumber } from '../src/components/problems/ProblemCards';
import { TopicGuideView } from '../src/components/layout/TopicGuideView';
import { forTeachers } from '../src/content/forTeachers';
import { newtonsThirdLawGuide } from '../src/content/guides/newtons-third-law';
import { rotationalKinematicsGuide } from '../src/content/guides/rotational-kinematics';
import { homeworkBySet } from '../src/content/multistepProblems';
import { problemSets } from '../src/content/problemSets';
import { predictionChallenges } from '../src/content/predictionChallenges';
import { simulations } from '../src/content/simulations';
import { LayoutContext } from '../src/components/layout/LayoutContext';
import { TeacherUnlockProvider } from '../src/hooks/useTeacherUnlock';
import ProblemSetsPage from '../src/pages/ProblemSetsPage';
import SimGuidePage from '../src/pages/SimGuidePage';
import NewtonsFirstLaw, { evalFirstLawAt } from '../src/pages/simulations/NewtonsFirstLaw';
import NewtonsThirdLaw from '../src/pages/simulations/NewtonsThirdLaw';
import InclinedPlane, { evalInclineForces } from '../src/pages/simulations/InclinedPlane';
import StackedBlocks, { evalStackedBlocks } from '../src/pages/simulations/StackedBlocks';
import type { PredictionChallenge } from '../src/content/predictionChallenges';

vi.mock('../src/components/physics/drawUtils', () => ({
  drawArrow: vi.fn(() => ({ hx: 0, hy: 0 })),
  drawMixedText: vi.fn(),
  drawSmoothLabel: vi.fn(),
  measureMixedText: vi.fn(() => ({ width: 20, ascent: 10, descent: 6 })),
  mixedTextBounds: vi.fn(() => ({ left: 0, top: 0, right: 20, bottom: 16 })),
  resolveColor: vi.fn((c: string) => c),
  scaleCanvas: vi.fn(() => new Proxy({}, { get: () => () => undefined, set: () => true })),
  getCanvasTheme: vi.fn(() => ({
    isDark: false,
    paper: '#fcfdfd',
    gridMajor: '#e2e8f0',
    gridMinor: '#f4f7fa',
    halo: '#fcfdfd',
    ink: '#0f172a',
    inkMuted: '#475569',
    axis: '#94a3b8',
    zeroLine: '#cbd5e1',
    surfaceFill: '#f1f5f9',
    surfaceStroke: '#64748b',
    hatch: '#cbd5e1',
    badgeBg: '#f8fafc',
    badgeBorder: '#cbd5e1',
  })),
  createSceneLayout: vi.fn(() => ({
    addBox: vi.fn(),
    addCircle: vi.fn(),
    addSegment: vi.fn(),
    placeVectorLabel: vi.fn(() => ({
      x: 0,
      y: 0,
      align: 'center',
      baseline: 'middle',
      box: { left: 0, top: 0, right: 20, bottom: 16 },
    })),
    placeSideLabel: vi.fn(() => ({
      x: 0,
      y: 0,
      align: 'center',
      baseline: 'middle',
      box: { left: 0, top: 0, right: 20, bottom: 16 },
    })),
    drawVectorWithLabel: vi.fn(() => ({
      hx: 0,
      hy: 0,
      labelBox: { left: 0, top: 0, right: 20, bottom: 16 },
    })),
  })),
  placeTipLabel: vi.fn((x: number, y: number) => ({ x, y, align: 'center', baseline: 'middle' })),
  placeLabelBeyond: vi.fn((x: number, y: number) => ({ x, y, align: 'center', baseline: 'middle' })),
  placeLabelBeside: vi.fn((x: number, y: number) => ({ x, y, align: 'center', baseline: 'middle' })),
  drawMotionGraph: vi.fn(() => ({ mapT: (t: number) => t, mapY: (y: number) => y })),
  sampleSeries: vi.fn((t0: number, t1: number, _n: number, fn: (t: number) => number) => [
    { t: t0, y: fn(t0) },
    { t: t1, y: fn(t1) },
  ]),
  drawCoordinateGrid: vi.fn(),
  fitStage: vi.fn(() => ({
    ctx: new Proxy(
      {},
      {
        get: () => () => undefined,
        set: () => true,
      }
    ),
    w: 640,
    h: 500,
    s: 1,
  })),
}));

const challenge: PredictionChallenge = {
  id: 'gate-1',
  simSlug: 'friction',
  topicTitle: 'Friction',
  question: 'What is the friction force?',
  options: [
    {
      id: 'A',
      label: 'It matches the push',
      isCorrect: true,
      explanation: 'EXPLANATION_SECRET about static friction',
    },
  ],
  testSetup: { F_app: 4 },
  observePrompt: 'OBSERVE_SECRET on the readout',
};

function withRouter(ui: ReactNode, path = '/') {
  return render(
    <LayoutContext.Provider
      value={{
        sidebarCollapsed: false,
        setSidebarCollapsed: () => {},
        wideCanvas: false,
        setWideCanvas: () => {},
        hideValues: false,
        setHideValues: () => {},
      }}
    >
      <TeacherUnlockProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/guides/:slug" element={<SimGuidePage />} />
            <Route path="/problems" element={<ProblemSetsPage />} />
            <Route path="/simulations/newtons-first-law" element={<NewtonsFirstLaw />} />
            <Route path="/simulations/newtons-third-law" element={<NewtonsThirdLaw />} />
            <Route path="/" element={<div>home marker</div>} />
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </TeacherUnlockProvider>
    </LayoutContext.Provider>
  );
}

describe('predict then observe', () => {
  it('withholds correctness styling and explanation until Apply, then reveals both', () => {
    const onApply = vi.fn();
    render(<PredictionGate challenges={[challenge]} onApplySetup={onApply} defaultExpanded />);

    const optBtn = screen.getByRole('button', { name: /It matches the push/ });
    fireEvent.click(optBtn);
    expect(screen.queryByText(/EXPLANATION_SECRET/)).toBeNull();
    expect(screen.queryByText(/OBSERVE_SECRET/)).toBeNull();
    expect(optBtn.className).toContain('is-selected');
    expect(optBtn.className).not.toContain('selected-correct');
    expect(optBtn.className).not.toContain('selected-incorrect');

    fireEvent.click(screen.getByRole('button', { name: /Apply Setup/ }));
    expect(onApply).toHaveBeenCalledWith({ F_app: 4 });
    expect(optBtn.className).toContain('selected-correct');
    expect(screen.getByText(/EXPLANATION_SECRET/)).toBeTruthy();
    expect(screen.getByText(/OBSERVE_SECRET/)).toBeTruthy();
  });

  it('still reveals the explanation when testSetup is missing', () => {
    const onApply = vi.fn();
    const bare = { ...challenge, id: 'gate-bare', testSetup: undefined as unknown as PredictionChallenge['testSetup'] };
    render(<PredictionGate challenges={[bare]} onApplySetup={onApply} defaultExpanded />);
    fireEvent.click(screen.getByRole('button', { name: /It matches the push/ }));
    fireEvent.click(screen.getByRole('button', { name: /Apply Setup/ }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText(/EXPLANATION_SECRET/)).toBeTruthy();
  });
});

describe('tips page', () => {
  it('shows the suggested exercise on the guide route and the in-sim tips view', () => {
    withRouter(null, '/guides/instantaneous-velocity');
    expect(document.body.textContent).toContain('Suggested exercise');
    expect(document.body.textContent).toContain('Convergence reading');
  });

  it('shows the suggested exercise inside the topic tips tab', () => {
    const sim = simulations.find((s) => s.slug === 'instantaneous-velocity');
    if (!sim) throw new Error('missing instantaneous-velocity');
    render(
      <TeacherUnlockProvider>
        <MemoryRouter>
          <TopicGuideView sim={sim} />
        </MemoryRouter>
      </TeacherUnlockProvider>
    );
    expect(document.body.textContent).toContain('Suggested exercise');
    expect(document.body.textContent).toContain('Convergence reading');
  });

  it('sends an unknown guide slug home', () => {
    withRouter(null, '/guides/not-a-sim');
    expect(screen.getByText('home marker')).toBeTruthy();
  });
});

describe('paper homework and flywheel typesetting', () => {
  it('labels crest, loop, and unwinding as related checks', () => {
    const ids = ['hw-cm-1', 'hw-we-1', 'hw-tx-1'] as const;
    const sets = [homeworkBySet.circular, homeworkBySet.energy, homeworkBySet.torque];
    for (const [id, set] of ids.map((id, i) => [id, sets[i]] as const)) {
      const problem = set.find((p) => p.id === id);
      if (!problem) throw new Error(`missing ${id}`);
      expect(problem.simButtonLabel ?? '').toMatch(/^Related check:/);
      expect(problem.relatedCheckNote ?? '').toMatch(/Related check:/);
      expect(problem.relatedCheckNote ?? '').toMatch(/paper problem/);
    }
  });

  it('renders the crest parent related-check note (not only a nested part)', () => {
    const crest = homeworkBySet.circular.find((p) => p.id === 'hw-cm-1');
    if (!crest) throw new Error('missing crest');
    const parentNote = crest.relatedCheckNote ?? '';
    expect(parentNote).toMatch(/canvas radius is not/);
    render(
      <MemoryRouter>
        <ol>
          <MultiStepCard index={1} problem={crest} progress={{}} onCheck={() => {}} unlocked={false} />
        </ol>
      </MemoryRouter>
    );
    expect(document.body.textContent).toContain('canvas radius is not');
    expect(document.body.textContent).toContain('Related check: compare');
    expect(document.body.textContent).not.toContain('Load setup');
  });

  it('links hw-fr-1 live to the inclined-plane simulation without a paper-problem fallback', () => {
    const incline = homeworkBySet.incline.find((p) => p.id === 'hw-fr-1');
    if (!incline) throw new Error('missing hw-fr-1 in incline set');
    expect(incline.simSlug).toBe('inclined-plane');
    expect(incline.relatedCheckNote).toBeUndefined();
    expect(incline.simButtonLabel).toBeUndefined();
    expect(incline.parts.every((p) => !p.relatedCheckNote && !p.simButtonLabel)).toBe(true);
    render(
      <MemoryRouter>
        <ol>
          <MultiStepCard index={1} problem={incline} progress={{}} onCheck={() => {}} unlocked={false} />
        </ol>
      </MemoryRouter>
    );
    expect(document.body.textContent).not.toContain('paper problem');
    expect(document.body.textContent).not.toMatch(/Related check:/);
  });

  it('shows related-check label and note on the onLoadSetup button branch', () => {
    const crest = homeworkBySet.circular.find((p) => p.id === 'hw-cm-1');
    const part = crest?.parts.find((p) => p.id === 'hw-cm-1a');
    if (!part?.simParams || !part.relatedCheckNote || !part.simButtonLabel) {
      throw new Error('missing crest part with related-check fields');
    }
    const onLoadSetup = vi.fn();
    render(
      <MemoryRouter>
        <ol>
          <ProblemCard
            problem={part}
            onCheck={() => {}}
            unlocked={false}
            onLoadSetup={onLoadSetup}
            nested
          />
        </ol>
      </MemoryRouter>
    );
    expect(document.body.textContent).toContain('paper problem');
    expect(document.body.textContent).toContain('Related check: compare');
    expect(document.body.textContent).not.toContain('Load setup');
    const btn = document.body.querySelector('button.btn-link.secondary') as HTMLButtonElement | null;
    expect(btn).toBeTruthy();
    fireEvent.click(btn!);
    expect(onLoadSetup).toHaveBeenCalledWith(part.simParams);
  });

  it('keeps a real backslash before alpha in the flywheel part (f) solution', () => {
    const flywheel = homeworkBySet['rot-kin'].find((p) => p.id === 'hw-rk-1');
    const part = flywheel?.parts.find((p) => p.id === 'hw-rk-1f');
    if (!part || typeof part.solution !== 'string') throw new Error('missing hw-rk-1f');
    expect(part.solution).toContain('\\alpha = 0');
    expect(part.solution).not.toContain('$lpha');
  });
});

describe("Newton's third law text and canvas", () => {
  it('uses side-by-side contact only', () => {
    const blob = JSON.stringify(newtonsThirdLawGuide);
    expect(blob.toLowerCase()).not.toContain('stacked');
    expect(blob.toLowerCase()).not.toContain('incline');
    expect(blob).not.toContain('scenario');
    const meta = simulations.find((s) => s.slug === 'newtons-third-law');
    expect(meta?.blurb.toLowerCase()).not.toContain('stacked');
    expect(meta?.blurb.toLowerCase()).not.toContain('incline');
    const setup = predictionChallenges['newtons-third-law'][0].testSetup;
    expect(setup).not.toHaveProperty('scenario');
  });

  it('does not render a velocity chart or Live Dynamics panel', () => {
    withRouter(<NewtonsThirdLaw />, '/simulations/newtons-third-law');
    expect(document.body.textContent).not.toContain('vs time');
    expect(document.body.textContent).not.toContain('Collapse Graph');
    expect(document.body.textContent).not.toContain('Live Dynamics');
    expect(document.querySelector('input[name="m1"]')).toBeTruthy();
  });

  it('computes |F12| = m1 |a| for leftward push (F_app < 0) and guards zero-mass URLs', () => {
    withRouter(
      <NewtonsThirdLaw />,
      '/simulations/newtons-third-law?m1=5&m2=3&F_app=-16&showValues=true'
    );
    expect(document.body.textContent).toContain('-2.00 m/s²');
    expect(document.body.textContent).toContain('+10.00 N');
    expect(document.body.textContent).toContain('-10.00 N');

    cleanup();
    withRouter(
      <NewtonsThirdLaw />,
      '/simulations/newtons-third-law?m1=0&m2=0&F_app=10&showValues=true'
    );
    expect(document.body.textContent).not.toContain('NaN');
    expect(document.body.textContent).not.toContain('Infinity');
  });
});

describe('teacher notes and rotational difficulties', () => {
  it('tells teachers when the explanation appears and which homework is a paper problem', () => {
    const text = JSON.stringify(forTeachers);
    expect(text).toContain('explanatory paragraph appears only after Apply setup');
    expect(text).toContain('paper problems');
  });

  it('does not put torque in the rotational kinematics difficulties', () => {
    const text = rotationalKinematicsGuide.watchFors.join(' ');
    expect(text).not.toContain('\\tau');
    expect(text).not.toContain('I\\alpha');
  });
});

describe('student numeric parser, unlocked hints, and split-pane embed', () => {
  it('accepts French decimal commas, fractions, scientific notation, Unicode minus, and trailing units', () => {
    expect(parseStudentNumber('2,67')).toBeCloseTo(2.67, 5);
    expect(numericOk('2,67', 2.67, 0.08)).toBe(true);
    expect(numericOk('8/3', 2.67, 0.08)).toBe(true);
    expect(numericOk('8/3 s', 2.67, 0.08)).toBe(true);
    expect(numericOk('−8.0 N', -8, 0.08)).toBe(true);
    expect(numericOk('3,740', 3740, 40)).toBe(true);
    expect(numericOk('3.74e3 N', 3740, 40)).toBe(true);
    expect(numericOk('3,74 × 10^3', 3740, 40)).toBe(true);
    expect(numericOk('1.96 m/s²', 1.96, 0.08)).toBe(true);
    expect(numericOk('12 34', 12, 0.5)).toBe(false);
    expect(numericOk('8/0', 0, 0.5)).toBe(false);
  });

  it('gates short Solution on correct check or distinct attempts (3 numeric / 2 MC) and pops out full write-up', () => {
    const crest = homeworkBySet.circular.find((p) => p.id === 'hw-cm-1');
    const numPart = crest?.parts.find((p) => p.id === 'hw-cm-1a');
    const mcPart = crest?.parts.find((p) => p.id === 'hw-cm-1d');
    if (!crest || !numPart || !mcPart) throw new Error('missing crest parts');
    const crestWithWriteup = { ...crest, teacherSolution: ['Board synthesis line 1.'] };

    // 1. Numeric part: 0 attempts -> Hint visible, Solution locked, duplicate values count once
    const { unmount } = render(
      <MemoryRouter>
        <ol>
          <ProblemCard problem={numPart} onCheck={() => {}} unlocked={true} mode="practice" />
        </ol>
      </MemoryRouter>
    );
    expect(screen.getByText('Hint')).toBeTruthy();
    expect(screen.queryByText('Solution')).toBeNull();
    expect(document.body.textContent).toContain('3 distinct attempts');

    const input = screen.getByLabelText('Numeric answer');
    const checkBtn = screen.getByRole('button', { name: 'Check' });

    // Empty / non-numeric submission does not burn an attempt
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(checkBtn);
    expect(document.body.textContent).toContain('3 distinct attempts');

    // Duplicate equivalent values ("1", "1.0", "1,00") count as 1 distinct attempt
    fireEvent.change(input, { target: { value: '1' } });
    fireEvent.click(checkBtn);
    fireEvent.change(input, { target: { value: '1.0' } });
    fireEvent.click(checkBtn);
    fireEvent.change(input, { target: { value: '1,00' } });
    fireEvent.click(checkBtn);
    expect(screen.queryByText('Solution')).toBeNull();
    expect(document.body.textContent).toContain('2 more distinct attempts');

    // 2nd and 3rd distinct wrong values unlock Solution
    fireEvent.change(input, { target: { value: '2' } });
    fireEvent.click(checkBtn);
    expect(screen.queryByText('Solution')).toBeNull();
    expect(document.body.textContent).toContain('1 more distinct attempt.');

    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.click(checkBtn);
    expect(screen.getByText('Solution')).toBeTruthy();
    unmount();

    // 2. Numeric correct on 1st try unlocks Solution immediately
    const { unmount: unmountCorrect } = render(
      <MemoryRouter>
        <ol>
          <ProblemCard problem={numPart} onCheck={() => {}} unlocked={true} mode="practice" />
        </ol>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText('Numeric answer'), { target: { value: '5.12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Solution')).toBeTruthy();
    unmountCorrect();

    // 3. Multiple-choice part unlocks after 2 distinct wrong choices
    const { unmount: unmountMc } = render(
      <MemoryRouter>
        <ol>
          <ProblemCard problem={mcPart} onCheck={() => {}} unlocked={true} mode="practice" />
        </ol>
      </MemoryRouter>
    );
    expect(document.body.textContent).toContain('2 distinct attempts');
    const radios = document.querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>;
    fireEvent.click(radios[0]); // 'equal' (wrong)
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    fireEvent.click(screen.getByRole('button', { name: 'Check' })); // repeat same choice -> still 1 left
    expect(screen.queryByText('Solution')).toBeNull();
    fireEvent.click(radios[1]); // 'larger' (2nd distinct wrong)
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Solution')).toBeTruthy();
    unmountMc();

    // 4. MultiStepCard gates full write-up until all parts unlocked in Practice, opens dialog in Review, hides in Poll
    const { unmount: unmountMulti } = render(
      <MemoryRouter>
        <ol>
          <MultiStepCard
            index={1}
            problem={crestWithWriteup}
            progress={{}}
            onCheck={() => {}}
            unlocked={true}
            mode="practice"
          />
        </ol>
      </MemoryRouter>
    );
    expect(document.body.textContent).toContain('0 / 4 unlocked');
    expect(screen.queryByRole('button', { name: /Open full worked write-up/ })).toBeNull();
    unmountMulti();

    const { unmount: unmountReview } = render(
      <MemoryRouter>
        <ol>
          <MultiStepCard
            index={1}
            problem={crestWithWriteup}
            progress={{}}
            onCheck={() => {}}
            unlocked={true}
            mode="review"
          />
        </ol>
      </MemoryRouter>
    );
    const openBtn = screen.getByRole('button', { name: /Open full worked write-up/ });
    fireEvent.click(openBtn);
    expect(document.body.textContent).toContain('Model exam write-up');
    expect(document.body.textContent).toContain('Board synthesis line 1.');
    unmountReview();

    render(
      <MemoryRouter>
        <ol>
          <ProblemCard problem={numPart} onCheck={() => {}} unlocked={false} mode="poll" />
        </ol>
      </MemoryRouter>
    );
    expect(screen.queryByText('Hint')).toBeNull();
    expect(screen.queryByText('Solution')).toBeNull();
  });

  it('orders Unit 2 as Sequence A (single-body FBDs before interacting bodies) with presets on all 13 sims', () => {
    expect(simulations.length).toBe(13);
    const forceSlugs = simulations.filter((s) => s.topicGroup === 'forces').map((s) => s.slug);
    expect(forceSlugs).toEqual([
      'newtons-first-law',
      'force-table-equilibrium',
      'friction',
      'inclined-plane',
      'newtons-third-law',
      'newtons-second-law-cart',
      'stacked-blocks',
    ]);

    // Problem sets follow the same order as the simulations they belong to
    const forceSetSims = problemSets.filter((s) => s.topicGroup === 'forces').map((s) => s.simSlug);
    expect(forceSetSims).toEqual(forceSlugs);

    for (const sim of simulations) {
      expect((sim.presets ?? []).length).toBeGreaterThanOrEqual(3);
      expect((predictionChallenges[sim.slug] ?? []).length).toBeGreaterThan(0);
    }
  });

  it('links every problem and homework part to a registered simulation', () => {
    const slugs = new Set(simulations.map((s) => s.slug));
    for (const set of problemSets) {
      expect(slugs.has(set.simSlug)).toBe(true);
      for (const p of set.problems) {
        const items = 'parts' in p ? [p, ...p.parts] : [p];
        for (const item of items) {
          if ('simSlug' in item && item.simSlug) expect(slugs.has(item.simSlug)).toBe(true);
        }
      }
    }
    // The rough-incline homework now runs on the incline sim, not as a paper-only check
    const incline = homeworkBySet['incline']?.[0];
    expect(incline?.id).toBe('hw-fr-1');
    expect(incline?.simSlug).toBe('inclined-plane');
  });

  it('models the incline: F_N = mg cos θ, θc = arctan μs independent of m, and friction reversal under an up-ramp pull', () => {
    const base = { theta: 30, mass: 4, muS: 0.4, muK: 0.3, fAppUp: 0, showComponents: true, showValues: false };
    const slide = evalInclineForces(base, 0);
    expect(slide.normal).toBeCloseTo(4 * 9.8 * Math.cos(Math.PI / 6), 6);
    expect(slide.regime).toBe('slide-down');
    expect(slide.aDown).toBeCloseTo(9.8 * (0.5 - 0.3 * Math.cos(Math.PI / 6)), 6); // hw-fr-1d: 2.35 m/s²

    const crit = (Math.atan(0.4) * 180) / Math.PI;
    expect(evalInclineForces({ ...base, mass: 1 }, 0).thetaCritDeg).toBeCloseTo(crit, 6);
    expect(evalInclineForces({ ...base, mass: 10 }, 0).thetaCritDeg).toBeCloseTo(crit, 6);
    expect(evalInclineForces({ ...base, theta: crit - 0.5 }, 0).regime).toBe('static');
    expect(evalInclineForces({ ...base, theta: crit + 0.5 }, 0).regime).toBe('slide-down');

    // 4 kg on 30°, μs = 0.5, 30 N up-ramp pull: static friction points DOWN the ramp at 10.4 N
    const pulled = evalInclineForces({ ...base, muS: 0.5, fAppUp: 30 }, 0);
    expect(pulled.regime).toBe('static');
    expect(pulled.fUpSlope).toBeCloseTo(-(30 - 19.6), 6);

    withRouter(<InclinedPlane />, '/simulations/inclined-plane?showValues=true');
    expect(document.body.textContent).not.toContain('NaN');
    expect(screen.getByText('Presets')).toBeTruthy();
  });

  it('models stacked blocks: normal pair, forward static friction on m1, and lab-frame slip above F_crit', () => {
    const base = {
      pullTarget: 'bottom' as const,
      m1: 2,
      m2: 4,
      fApp: 15,
      muS: 0.4,
      muK: 0.25,
      floorRough: false,
      showPairs: true,
      showValues: false,
    };
    const locked = evalStackedBlocks(base, 0, 0);
    expect(locked.regime).toBe('locked');
    expect(locked.fn21).toBeCloseTo(19.6, 6);
    expect(locked.fnFloor).toBeCloseTo(58.8, 6);
    expect(locked.a1).toBeCloseTo(2.5, 6);
    expect(locked.f21).toBeCloseTo(5, 6); // rightward on m1 (hw-sb-1b)
    expect(locked.f12).toBeCloseTo(-5, 6);
    expect(locked.fCrit).toBeCloseTo(23.52, 6); // hw-sb-1c

    const slip = evalStackedBlocks({ ...base, fApp: 33 }, 0, 0);
    expect(slip.regime).toBe('slip');
    expect(slip.a1).toBeCloseTo(0.25 * 9.8, 6); // still rightward in the lab frame
    expect(slip.a2).toBeCloseTo((33 - 4.9) / 4, 6); // hw-sb-1d: 7.03 m/s²

    // Pull on the top block: no-slip limit is μs m1 g (1 + m1/m2) on a smooth floor
    const top = evalStackedBlocks({ ...base, pullTarget: 'top', fApp: 9 }, 0, 0);
    expect(top.regime).toBe('locked');
    expect(top.fCrit).toBeCloseTo(0.4 * 2 * 9.8 * 1.5, 6);
    expect(top.f12).toBeGreaterThan(0); // friction drags m2 forward

    withRouter(<StackedBlocks />, '/simulations/stacked-blocks?showValues=true');
    expect(document.body.textContent).not.toContain('NaN');
    expect(screen.getByText('Presets')).toBeTruthy();
  });

  it('models Newtons 1st Law steady balance and 1.0 s pulse-then-coast accurately and renders cleanly', () => {
    // Steady opposing forces on an already moving glider preserve v0
    const steady = evalFirstLawAt(
      { mode: 'steady', mass: 2, v0: 3.5, F1: 10, F2: 10, tCursor: 4 },
      4
    );
    expect(steady.netFx).toBeCloseTo(0, 6);
    expect(steady.ax).toBeCloseTo(0, 6);
    expect(steady.vx).toBeCloseTo(3.5, 6);
    expect(steady.x).toBeCloseTo(14, 5);

    // 1.0 s pulse accelerates during [0, 1) and coasts at constant velocity afterward
    const midPulse = evalFirstLawAt(
      { mode: 'pulse', mass: 2, v0: 0, F1: 12, F2: 0, tCursor: 0.5 },
      0.5
    );
    expect(midPulse.ax).toBeCloseTo(6, 6);
    expect(midPulse.vx).toBeCloseTo(3, 6);

    const coast = evalFirstLawAt(
      { mode: 'pulse', mass: 2, v0: 0, F1: 12, F2: 0, tCursor: 4 },
      4
    );
    expect(coast.netFx).toBeCloseTo(0, 6);
    expect(coast.ax).toBeCloseTo(0, 6);
    expect(coast.vx).toBeCloseTo(6, 6);
    expect(coast.x).toBeCloseTo(3 + 6 * 3, 5);

    withRouter(<NewtonsFirstLaw />, '/simulations/newtons-first-law?showValues=true');
    expect(document.body.textContent).not.toContain('NaN');
    expect(screen.getByText('Presets')).toBeTruthy();
  });

  it('filters /problems by ?sim=<slug> and renders Presets inside ?embed=1 split-pane mode', () => {
    withRouter(null, '/problems?sim=friction');
    expect(document.body.textContent).toContain('Static and kinetic friction');
    expect(document.body.textContent).toContain('Maximum static friction?');
    expect(document.body.textContent).not.toContain('Uniform circular motion:');
    cleanup();

    withRouter(
      <NewtonsThirdLaw />,
      '/simulations/newtons-third-law?embed=1'
    );
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(screen.getByText('Parameters')).toBeTruthy();
    expect(screen.getByText('Presets')).toBeTruthy();
    expect(document.querySelector('input[name="m1"]')).toBeTruthy();
  });
});
