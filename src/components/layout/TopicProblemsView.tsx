import { useState } from 'react';
import { MathText } from '../MathText';
import { problemSets, isMultiStep } from '../../content/problemSets';
import { useTeacherUnlock } from '../../hooks/useTeacherUnlock';
import {
  loadProgress,
  saveProgress,
  updateProgressMap,
  ProblemCard,
  MultiStepCard,
  type ProgressMap,
} from '../problems/ProblemCards';
import { useQuizMode } from '../../hooks/useQuerySeed';

export function TopicProblemsView({
  slug,
  onLoadSetup,
}: {
  slug: string;
  onLoadSetup?: (params?: Record<string, string | number | boolean>) => void;
}) {
  const set = problemSets.find((s) => s.simSlug === slug);
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress());
  const quiz = useQuizMode();
  const { mode: tabMode, unlocked: tabUnlocked } = useTeacherUnlock();
  const effectiveMode = quiz ? 'poll' : tabMode;
  const unlocked = tabUnlocked && !quiz;

  if (!set) {
    return (
      <div className="glass-panel" style={{ padding: 24, textAlign: 'center' }}>
        <p className="text-muted">No dedicated problem set configured for this simulation yet.</p>
      </div>
    );
  }

  const record = (id: string, ok: boolean, attemptKey?: string) => {
    setProgress((prev) => {
      const next = updateProgressMap(prev, id, ok, attemptKey);
      saveProgress(next);
      return next;
    });
  };

  return (
    <div className="problems-page in-topic-hub" style={{ padding: 0 }}>
      <header className="glass-panel problems-hero" style={{ marginTop: 24 }}>
        <p className="home-eyebrow">Practice &amp; Homework</p>
        <h2>
          <MathText text={set.title} />
        </h2>
        <p className="home-lede textbook-font">
          <MathText text={set.blurb} /> Check your numerical or multiple-choice attempt first, then
          expand a hint or worked solution when needed.
        </p>
      </header>

      <section className="problem-set-block" style={{ marginTop: 20 }}>
        <ol className="problems-list">
          {set.problems.map((problem, index) =>
            isMultiStep(problem) ? (
              <MultiStepCard
                key={problem.id}
                index={index + 1}
                problem={problem}
                progress={progress}
                onCheck={record}
                unlocked={unlocked}
                mode={effectiveMode}
                onLoadSetup={onLoadSetup}
              />
            ) : (
              <ProblemCard
                key={problem.id}
                index={index + 1}
                problem={problem}
                record={progress[problem.id]}
                onCheck={record}
                unlocked={unlocked}
                mode={effectiveMode}
                onLoadSetup={onLoadSetup}
              />
            )
          )}
        </ol>
      </section>
    </div>
  );
}
