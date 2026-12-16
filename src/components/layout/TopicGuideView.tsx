import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { MathText } from '../MathText';
import { SolutionUnlock, SolutionsLockedNote } from '../SolutionUnlock';
import type { SimulationEntry, RevisionProblem } from '../../content/types';
import { useQuizMode } from '../../hooks/useQuerySeed';
import { useTeacherUnlock } from '../../hooks/useTeacherUnlock';

export function TopicGuideView({
  sim,
  onLoadSetup,
}: {
  sim: SimulationEntry;
  onLoadSetup?: (params?: Record<string, string | number | boolean>) => void;
}) {
  const quiz = useQuizMode();
  const { mode, unlocked } = useTeacherUnlock();
  const effectiveMode = quiz ? 'poll' : mode;
  const showHints = unlocked && !quiz;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const { guide } = sim;

  return (
    <div className="guide-page in-topic-hub" style={{ padding: 0 }}>
      <header className="guide-header glass-panel" style={{ marginTop: 0 }}>
        <p className="home-eyebrow">Tips &amp; practice</p>
        <h2>
          <MathText text={sim.title} />
        </h2>
        <p className="text-muted textbook-font">
          <MathText text={sim.blurb} />
        </p>
      </header>

      <div className="guide-grid">
        <section className="glass-panel guide-section">
          <h2>Learning goals</h2>
          <ul className="guide-list">
            {guide.learningGoals.map((g: string) => (
              <li key={g}>
                <MathText text={g} />
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-panel guide-section">
          <h2>Operating notes</h2>
          <ol className="guide-list numbered">
            {guide.howToUse.map((step: string) => (
              <li key={step}>
                <MathText text={step} />
              </li>
            ))}
          </ol>
        </section>

        <section className="glass-panel guide-section">
          <h2>Common difficulties</h2>
          <ul className="guide-list watch">
            {guide.watchFors.map((w: string) => (
              <li key={w}>
                <MathText text={w} />
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-panel guide-section">
          <h2>Reading the figure</h2>
          <ul className="guide-list">
            {guide.canvasTips.map((t: string) => (
              <li key={t}>
                <MathText text={t} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      {guide.tryThis && (
        <section className="glass-panel guide-section" style={{ marginTop: 24 }}>
          <h2>Suggested exercise</h2>
          <p className="textbook-font" style={{ margin: 0 }}>
            <MathText text={guide.tryThis} />
          </p>
        </section>
      )}

      <section className="guide-problems" style={{ marginTop: 24 }}>
        <div className="home-section-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <h2>Formative Revision Problems</h2>
            {!quiz && <SolutionUnlock compact />}
          </div>
          <p className="text-muted">
            {effectiveMode === 'poll'
              ? 'Poll mode is active — hints and solutions stay hidden for live classroom voting.'
              : effectiveMode === 'review'
                ? 'Review mode is active — all revision solutions are unlocked.'
                : 'Test your prediction on the simulation first, then unlock each revision solution.'}
          </p>
        </div>
        <SolutionsLockedNote />

        <div className="guide-problem-list">
          {guide.revisionProblems.map((problem: RevisionProblem, index: number) => {
            const revUnlocked =
              effectiveMode === 'review' || (showHints && Boolean(checkedIds[problem.id]));
            return (
              <article key={problem.id} className="glass-panel guide-problem">
                <h3>
                  <span className="guide-problem-num">{index + 1}</span>
                  <span className="guide-problem-prompt">
                    <MathText text={problem.prompt} />
                  </span>
                </h3>

                <div className="guide-check">
                  <strong>With the simulation</strong>
                  <ol>
                    {problem.checkWithSim.map((c: string) => (
                      <li key={c}>
                        <MathText text={c} />
                      </li>
                    ))}
                  </ol>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: 10 }}>
                    {problem.simParams && (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckedIds((prev) => ({ ...prev, [problem.id]: true }));
                          onLoadSetup?.(problem.simParams);
                        }}
                        className="btn-link secondary"
                      >
                        <FlaskConical size={15} aria-hidden="true" />
                        <span>Load setup into simulation</span>
                      </button>
                    )}
                    {showHints && !revUnlocked && (
                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '6px 11px', fontSize: '12.5px' }}
                        onClick={() => setCheckedIds((prev) => ({ ...prev, [problem.id]: true }))}
                      >
                        I tried this — unlock solution
                      </button>
                    )}
                  </div>
                </div>

                {showHints && (
                  <details className="guide-reveal">
                    <summary>Hint</summary>
                    <p>
                      <MathText text={problem.hint} />
                    </p>
                  </details>
                )}

                {revUnlocked && (
                  <details className="guide-reveal answer">
                    <summary>Solution</summary>
                    <p>
                      <MathText text={problem.answer} />
                    </p>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
