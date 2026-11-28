import { useState } from 'react';
import { Lightbulb, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Play, CheckCircle2, AlertCircle } from 'lucide-react';
import { MathText } from '../MathText';
import type { PredictionChallenge } from '../../content/predictionChallenges';

interface PredictionGateProps {
  challenges: PredictionChallenge[];
  onApplySetup?: (setup: Record<string, unknown>) => void;
  onRunSim?: () => void;
  defaultExpanded?: boolean;
}

export function PredictionGate({
  challenges,
  onApplySetup,
  onRunSim,
  defaultExpanded = false,
}: PredictionGateProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [appliedNotice, setAppliedNotice] = useState(false);

  if (!challenges || challenges.length === 0) return null;

  const current = challenges[challengeIdx] || challenges[0];
  const selectedOptId = selectedOptions[current.id];
  const selectedOpt = current.options.find((o) => o.id === selectedOptId);
  const explanationVisible = Boolean(revealed[current.id]);

  const handleSelect = (optId: string) => {
    setSelectedOptions((prev) => ({ ...prev, [current.id]: optId }));
    setRevealed((prev) => ({ ...prev, [current.id]: false }));
    setAppliedNotice(false);
  };

  const handleApply = () => {
    if (onApplySetup && current.testSetup) {
      onApplySetup(current.testSetup);
    }
    if (onRunSim) {
      onRunSim();
    }
    setRevealed((prev) => ({ ...prev, [current.id]: true }));
    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 3000);
  };

  const nextChallenge = () => {
    if (challengeIdx < challenges.length - 1) {
      setChallengeIdx((i) => i + 1);
      setAppliedNotice(false);
    }
  };

  const prevChallenge = () => {
    if (challengeIdx > 0) {
      setChallengeIdx((i) => i - 1);
      setAppliedNotice(false);
    }
  };

  if (!expanded) {
    return (
      <div className="sim-challenge-minimized" onClick={() => setExpanded(true)}>
        <div className="sim-challenge-min-left">
          <Lightbulb size={16} className="sim-challenge-bulb" />
          <span className="sim-challenge-min-badge">Prediction</span>
          <span className="sim-challenge-min-title">
            <MathText text={current.topicTitle} />
          </span>
        </div>
        <button
          type="button"
          className="sim-challenge-toggle-btn"
          aria-label="Expand prediction check"
        >
          <span>Predict &amp; test</span>
          <ChevronDown size={15} />
        </button>
      </div>
    );
  }

  return (
    <div className="sim-challenge-gate">
      <div className="sim-challenge-header">
        <div className="sim-challenge-header-left">
          <span className="sim-challenge-pill">Prediction check</span>
          <h3 className="sim-challenge-heading">
            <MathText text={current.topicTitle} />
          </h3>
        </div>

        <div className="sim-challenge-header-right">
          {challenges.length > 1 && (
            <div className="sim-challenge-pagination">
              <button
                type="button"
                className="sim-challenge-nav-btn"
                disabled={challengeIdx === 0}
                onClick={prevChallenge}
                title="Previous question"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="sim-challenge-page-num">
                {challengeIdx + 1} / {challenges.length}
              </span>
              <button
                type="button"
                className="sim-challenge-nav-btn"
                disabled={challengeIdx === challenges.length - 1}
                onClick={nextChallenge}
                title="Next question"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          <button
            type="button"
            className="sim-challenge-minimize-btn"
            onClick={() => setExpanded(false)}
            title="Collapse prediction check"
          >
            <span>Hide</span>
            <ChevronUp size={15} />
          </button>
        </div>
      </div>

      <div className="sim-challenge-body">
        <p className="sim-challenge-question">
          <MathText text={current.question} />
        </p>

        <div className="sim-challenge-options-grid">
          {current.options.map((opt) => {
            const isSelected = selectedOptId === opt.id;
            let statusClass = '';
            if (isSelected) {
              if (!explanationVisible) {
                statusClass = ' is-selected';
              } else {
                statusClass = opt.isCorrect ? ' selected-correct' : ' selected-incorrect';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                className={`sim-challenge-option${statusClass}`}
                onClick={() => handleSelect(opt.id)}
              >
                <span className="sim-challenge-option-letter">{opt.id}</span>
                <span className="sim-challenge-option-text">
                  <MathText text={opt.label} />
                </span>
              </button>
            );
          })}
        </div>

        {selectedOpt && (
          <div
            className={`sim-challenge-feedback ${
              explanationVisible
                ? selectedOpt.isCorrect
                  ? 'is-correct'
                  : 'is-review'
                : 'is-pending'
            }`}
          >
            {!explanationVisible ? (
              <div className="sim-challenge-pending-row">
                <span className="sim-challenge-pending-note">
                  Option <strong>{selectedOpt.id}</strong> selected — run the setup on the canvas above to test your prediction.
                </span>
                <button
                  type="button"
                  className="btn-apply-challenge-test"
                  onClick={handleApply}
                >
                  <Play size={15} />
                  <span>Apply Setup &amp; Run</span>
                </button>
              </div>
            ) : (
              <>
                <div className="sim-challenge-feedback-head">
                  {selectedOpt.isCorrect ? (
                    <>
                      <CheckCircle2 size={18} className="feedback-icon-correct" />
                      <span className="feedback-status-text correct">Matches the physical model</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={18} className="feedback-icon-review" />
                      <span className="feedback-status-text review">Compare with the simulation</span>
                    </>
                  )}
                </div>

                <p className="sim-challenge-explanation">
                  <MathText text={selectedOpt.explanation} />
                </p>

                <div className="sim-challenge-action-row">
                  <div className="sim-challenge-observe-hint">
                    <span>
                      <strong>On the canvas:</strong> <MathText text={current.observePrompt} />
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn-apply-challenge-test"
                    onClick={handleApply}
                  >
                    <Play size={15} />
                    <span>{appliedNotice ? 'Running setup' : 'Apply Setup & Run Again'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
