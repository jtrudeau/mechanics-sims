import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, FlaskConical } from 'lucide-react';
import { MathText } from '../components/MathText';
import { SolutionUnlock, SolutionsLockedNote } from '../components/SolutionUnlock';
import { getSimulation, TOPIC_GROUP_LABELS } from '../content/simulations';
import { usePageTitle } from '../hooks/usePageTitle';
import { simPathWithParams, useQuizMode } from '../hooks/useQuerySeed';
import { useTeacherUnlock } from '../hooks/useTeacherUnlock';

export default function SimGuidePage() {
  const { slug = '' } = useParams();
  const sim = getSimulation(slug);
  const quiz = useQuizMode();
  const { mode, unlocked } = useTeacherUnlock();
  const effectiveMode = quiz ? 'poll' : mode;
  const showHints = unlocked && !quiz;
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  usePageTitle(sim ? `Tips: ${sim.shortTitle} · SN1 Mechanics` : 'Tips & practice · SN1 Mechanics');

  if (!sim) {
    return <Navigate to="/" replace />;
  }

  const { guide } = sim;

  return (
    <div className="guide-page">
      <div className="guide-topbar">
        <Link to="/" className="guide-back">
          <ArrowLeft size={16} />
          All simulations
        </Link>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {quiz && <span className="topic-chip quiz-chip">Quiz mode</span>}
          <span className="topic-chip">{TOPIC_GROUP_LABELS[sim.topicGroup]}</span>
        </div>
      </div>

      <header className="guide-header">
        <h1>Tips &amp; practice</h1>
        <p className="guide-sim-title">
          <MathText text={sim.title} />
        </p>
        <p className="text-muted textbook-font" style={{ maxWidth: 640 }}>
          <MathText text={sim.blurb} />
        </p>
        <div className="guide-cta-row">
          <Link to={sim.simPath} className="btn-link">
            <ExternalLink size={16} />
            Open simulation
          </Link>
          {!quiz && (
            <Link to={`${sim.guidePath}?quiz=1`} className="btn-link secondary">
              Quiz mode
            </Link>
          )}
          {quiz && (
            <Link to={sim.guidePath} className="btn-link secondary">
              Exit quiz mode
            </Link>
          )}
        </div>
      </header>

      <div className="guide-grid">
        <section className="glass-panel guide-section">
          <h2>Learning goals</h2>
          <ul className="guide-list">
            {guide.learningGoals.map((g) => (
              <li key={g}>
                <MathText text={g} />
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-panel guide-section">
          <h2>Operating notes</h2>
          <ol className="guide-list numbered">
            {guide.howToUse.map((step) => (
              <li key={step}>
                <MathText text={step} />
              </li>
            ))}
          </ol>
        </section>

        <section className="glass-panel guide-section">
          <h2>Common difficulties</h2>
          <ul className="guide-list watch">
            {guide.watchFors.map((w) => (
              <li key={w}>
                <MathText text={w} />
              </li>
            ))}
          </ul>
        </section>

        <section className="glass-panel guide-section">
          <h2>Reading the figure</h2>
          <ul className="guide-list">
            {guide.canvasTips.map((t) => (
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

      <section className="guide-problems">
        <div className="home-section-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <h2>Revision problems</h2>
            {!quiz && <SolutionUnlock compact />}
          </div>
          <p className="text-muted">
            {effectiveMode === 'poll'
              ? 'Poll mode keeps hints and solutions hidden on this page for projection.'
              : effectiveMode === 'review'
                ? 'Review mode is active — all revision solutions are unlocked.'
                : 'Test your prediction on the simulation first, then unlock each revision solution.'}
          </p>
        </div>
        <SolutionsLockedNote />

        <div className="guide-problem-list">
          {guide.revisionProblems.map((problem, index) => {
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
                    {problem.checkWithSim.map((c) => (
                      <li key={c}>
                        <MathText text={c} />
                      </li>
                    ))}
                  </ol>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: 10 }}>
                    {problem.simParams && (
                      <Link
                        to={simPathWithParams(sim.simPath, problem.simParams)}
                        className="btn-link secondary"
                      >
                        <FlaskConical size={15} aria-hidden="true" />
                        <span>Load setup</span>
                      </Link>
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

      <div className="guide-footer-cta glass-panel">
        <p className="textbook-font" style={{ margin: 0 }}>
          Return to the live figure when ready.
        </p>
        <Link to={sim.simPath} className="btn-link">
          {sim.shortTitle}
        </Link>
      </div>
    </div>
  );
}
