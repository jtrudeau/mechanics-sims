import { useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { simPathWithParams, useQuizMode } from '../hooks/useQuerySeed';
import { SolutionUnlock, SolutionsLockedNote } from '../components/SolutionUnlock';
import {
  isMultiStep,
  problemCount,
  problemSets,
} from '../content/problemSets';
import {
  getSimulation,
  simulations,
  simulationsByTopic,
  TOPIC_GROUP_LABELS,
  TOPIC_GROUP_ORDER,
} from '../content/simulations';
import { MathText } from '../components/MathText';
import type { TopicGroup } from '../content/types';
import { usePageTitle } from '../hooks/usePageTitle';
import { useTeacherUnlock } from '../hooks/useTeacherUnlock';

import {
  loadProgress,
  saveProgress,
  updateProgressMap,
  STORAGE_KEY,
  ProblemCard,
  MultiStepCard,
  type ProgressMap,
} from '../components/problems/ProblemCards';

export default function ProblemSetsPage() {
  usePageTitle('Problem sets · SN1 Mechanics');
  const [searchParams, setSearchParams] = useSearchParams();
  const topic = (searchParams.get('topic') ?? 'all') as TopicGroup | 'all';
  const simFilter = searchParams.get('sim') ?? 'all';
  const simSelectId = useId();
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress());
  const quiz = useQuizMode();
  const { mode: tabMode, unlocked: tabUnlocked } = useTeacherUnlock();
  const effectiveMode = quiz ? 'poll' : tabMode;
  const unlocked = tabUnlocked && !quiz;
  const [pane, setPane] = useState<{
    slug: string;
    params?: Record<string, string | number | boolean>;
  } | null>(null);

  const openPane = (slug: string, params?: Record<string, string | number | boolean>) => {
    setPane({ slug, params });
  };

  const sets = useMemo(() => {
    if (simFilter !== 'all') {
      const match = problemSets.filter((s) => s.simSlug === simFilter);
      if (match.length > 0) return match;
    }
    return topic === 'all' ? problemSets : problemSets.filter((s) => s.topicGroup === topic);
  }, [topic, simFilter]);

  const total = problemCount();
  const correctCount = Object.values(progress).filter((p) => p.status === 'correct').length;

  const setTopic = (next: string) => {
    const sp = new URLSearchParams(searchParams);
    sp.delete('sim');
    if (next === 'all') sp.delete('topic');
    else sp.set('topic', next);
    setPane(null);
    setSearchParams(sp, { replace: true });
  };

  const setSim = (nextSlug: string) => {
    const sp = new URLSearchParams(searchParams);
    sp.delete('topic');
    if (nextSlug === 'all') {
      sp.delete('sim');
      setPane(null);
    } else {
      sp.set('sim', nextSlug);
      setPane({ slug: nextSlug });
    }
    setSearchParams(sp, { replace: true });
  };

  const record = (id: string, ok: boolean, attemptKey?: string) => {
    setProgress((prev) => {
      const next = updateProgressMap(prev, id, ok, attemptKey);
      saveProgress(next);
      return next;
    });
  };

  const clearProgress = () => {
    localStorage.removeItem(STORAGE_KEY);
    setProgress({});
  };

  const paneTarget =
    pane && (simFilter === 'all' || pane.slug === simFilter)
      ? pane
      : sets[0]?.simSlug
        ? { slug: sets[0].simSlug }
        : null;
  const paneSim = paneTarget ? getSimulation(paneTarget.slug) : undefined;
  const basePrefix = import.meta.env.BASE_URL.replace(/\/$/, '');
  const fullSimHref = paneTarget
    ? simPathWithParams(`/simulations/${paneTarget.slug}`, paneTarget.params)
    : '';
  const paneSrc = paneTarget
    ? `${basePrefix}${simPathWithParams(`/simulations/${paneTarget.slug}`, { ...(paneTarget.params ?? {}), embed: 1 })}`
    : '';

  const groupedSims = useMemo(() => simulationsByTopic(), []);

  return (
    <div className="problems-page">
      <header className="glass-panel problems-hero">
        <p className="home-eyebrow">Student &amp; studio practice</p>
        <h1>Problem sets</h1>
        <p className="home-lede textbook-font">
          Work numerically or by multiple choice alongside the live simulation (decimals, fractions
          such as <MathText text="$8/3$" />, or French decimal commas such as <MathText text="$2{,}67$" />{' '}
          are accepted). Hints stay open; short solutions unlock after a correct check or repeated
          attempts, and multi-step problems open a full model write-up once all parts are completed.
        </p>
        <div className="problems-progress-row">
          <span className="topic-chip">
            {correctCount} / {total} correct
          </span>
          <button type="button" className="secondary" onClick={clearProgress}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset progress</span>
          </button>
          {!quiz && <SolutionUnlock compact />}
        </div>
        <SolutionsLockedNote />
      </header>

      <div className="problems-filter-bar">
        <div className="problems-filters">
          <button
            type="button"
            className={topic === 'all' && simFilter === 'all' ? '' : 'secondary'}
            onClick={() => setTopic('all')}
          >
            All units
          </button>
          {TOPIC_GROUP_ORDER.map((g) => (
            <button
              key={g}
              type="button"
              className={simFilter === 'all' && topic === g ? '' : 'secondary'}
              onClick={() => setTopic(g)}
            >
              {TOPIC_GROUP_LABELS[g]}
            </button>
          ))}
        </div>

        <label className="problems-sim-select" htmlFor={simSelectId}>
          <span>Topic set</span>
          <select
            id={simSelectId}
            value={simFilter}
            onChange={(e) => setSim(e.target.value)}
          >
            <option value="all">All {simulations.length} simulation sets</option>
            {groupedSims.map(({ group, items }) => (
              <optgroup key={group} label={TOPIC_GROUP_LABELS[group]}>
                {items.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.shortTitle}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      <div className="problems-workspace">
        <div className="problems-questions">
          <div className="problems-sets">
            {sets.map((set) => (
              <section key={set.id} className="glass-panel problems-set">
                <div className="problems-set-head">
                  <div>
                    <span className="topic-chip">{TOPIC_GROUP_LABELS[set.topicGroup]}</span>
                    <h2>
                      <MathText text={set.title} />
                    </h2>
                    <p className="text-muted textbook-font">
                      <MathText text={set.blurb} />
                    </p>
                  </div>
                  {set.simSlug && paneTarget?.slug !== set.simSlug && (
                    <button type="button" className="secondary" onClick={() => openPane(set.simSlug as string)}>
                      Open simulation
                    </button>
                  )}
                </div>
                <ol className="problems-list">
                  {set.problems.map((problem, i) =>
                    isMultiStep(problem) ? (
                      <MultiStepCard
                        key={problem.id}
                        index={i + 1}
                        problem={problem}
                        progress={progress}
                        onCheck={record}
                        unlocked={unlocked}
                        mode={effectiveMode}
                        onOpenInPane={openPane}
                      />
                    ) : (
                      <ProblemCard
                        key={problem.id}
                        index={i + 1}
                        problem={problem}
                        record={progress[problem.id]}
                        onCheck={record}
                        unlocked={unlocked}
                        mode={effectiveMode}
                        onOpenInPane={openPane}
                      />
                    )
                  )}
                </ol>
              </section>
            ))}
          </div>
        </div>
        {paneTarget && (
          <aside className="problems-sim-pane glass-panel">
            <div className="problems-sim-pane-head">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <h2>{paneSim?.shortTitle ?? 'Simulation'}</h2>
                <Link to={fullSimHref} className="btn-link secondary" style={{ padding: '5px 10px', fontSize: '12.5px' }}>
                  <ExternalLink size={13} aria-hidden="true" />
                  <span>Full page</span>
                </Link>
              </div>
              <p className="text-muted">
                Run or adjust parameters directly here, or click Open simulation on any question to load its setup.
              </p>
            </div>
            <iframe
              key={paneSrc}
              className="problems-sim-frame"
              title={`${paneSim?.shortTitle ?? 'Simulation'} canvas`}
              src={paneSrc}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
