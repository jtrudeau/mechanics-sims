import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, FileText, FlaskConical, X } from 'lucide-react';
import { MathText } from '../MathText';
import { ProblemFigure } from '../figures/ProblemFigures';
import type { MultiStepProblem, StudentProblem } from '../../content/problemSets';
import { simPathWithParams } from '../../hooks/useQuerySeed';
import type { ClassroomMode } from '../../hooks/useTeacherUnlock';

export const STORAGE_KEY = 'sn1-problem-progress-v1';
export const NUMERIC_UNLOCK_ATTEMPTS = 3;
export const CHOICE_UNLOCK_ATTEMPTS = 2;

export type ProgressRecord = {
  status: 'correct' | 'wrong';
  attempts: number;
  /** Canonical keys of distinct valid submissions so repeated identical clicks only count once. */
  triedKeys?: string[];
};

export type ProgressMap = Record<string, ProgressRecord>;

export function loadProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as ProgressMap;
  } catch {
    return {};
  }
}

export function saveProgress(map: ProgressMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function updateProgressMap(
  prev: ProgressMap,
  id: string,
  ok: boolean,
  attemptKey?: string
): ProgressMap {
  const existing = prev[id];
  const prevKeys = existing?.triedKeys ?? [];
  const nextKeys =
    attemptKey && !prevKeys.includes(attemptKey) ? [...prevKeys, attemptKey] : prevKeys;
  const attempts =
    nextKeys.length > 0
      ? Math.max(nextKeys.length, existing?.attempts ?? 0)
      : (existing?.attempts ?? 0) + 1;

  return {
    ...prev,
    [id]: {
      status: ok || existing?.status === 'correct' ? 'correct' : 'wrong',
      attempts,
      triedKeys: nextKeys,
    },
  };
}

export function requiredAttemptsFor(problem: StudentProblem): number {
  return problem.kind === 'numeric' ? NUMERIC_UNLOCK_ATTEMPTS : CHOICE_UNLOCK_ATTEMPTS;
}

export function distinctAttemptCount(record?: ProgressRecord, localKeys?: string[]): number {
  const keyLen = Math.max(record?.triedKeys?.length ?? 0, localKeys?.length ?? 0);
  if (keyLen > 0) return keyLen;
  return record?.attempts ?? 0;
}

export function isProblemSolutionUnlocked(
  problem: StudentProblem,
  record: ProgressRecord | undefined,
  mode: ClassroomMode,
  localSolved = false,
  localKeys?: string[]
): boolean {
  if (mode === 'poll') return false;
  if (mode === 'review') return true;
  if (localSolved || record?.status === 'correct') return true;
  return distinctAttemptCount(record, localKeys) >= requiredAttemptsFor(problem);
}

function normalizeSingleNumToken(tok: string): number {
  let s = tok.trim();
  if (!s) return Number.NaN;
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length === 2) {
      s = `${parts[0]}.${parts[1]}`;
    } else {
      s = s.replace(/,/g, '');
    }
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) {
    return Number.NaN;
  }
  return Number(s);
}

export function parseStudentNumber(raw: string): number {
  const cleaned = raw
    .replace(/[−–—]/g, '-')
    .replace(/\s*(?:×|\*|x)\s*10\s*\^\s*([+-]?\d+)/i, 'e$1')
    .trim();
  if (!cleaned) return Number.NaN;

  const fracMatch = cleaned.match(
    /^([+-]?[\d.,]+(?:e[+-]?\d+)?)\s*\/\s*([+-]?[\d.,]+(?:e[+-]?\d+)?)(?:\s*(?:[a-zA-Z°%µμ²³].*)?)?$/i
  );
  if (fracMatch) {
    const num = normalizeSingleNumToken(fracMatch[1]);
    const den = normalizeSingleNumToken(fracMatch[2]);
    if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < 1e-12) {
      return Number.NaN;
    }
    return num / den;
  }

  // Also parse English thousands-comma numbers >= 1000 cleanly (e.g. "3,740 N")
  if (/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:\s*(?:[a-zA-Z°%µμ²³].*)?)?$/.test(cleaned)) {
    const head = cleaned.match(/^[+-]?[\d,.]+/);
    if (head) {
      const val = Number(head[0].replace(/,/g, ''));
      if (Number.isFinite(val) && Math.abs(val) >= 1000) {
        return val;
      }
    }
  }

  const singleMatch = cleaned.match(
    /^([+-]?[\d.,]+(?:e[+-]?\d+)?)(?:\s*(?:[a-zA-Z°%µμ²³].*)?)?$/i
  );
  if (!singleMatch) return Number.NaN;
  return normalizeSingleNumToken(singleMatch[1]);
}

export function numericOk(input: string, answer: number, tol = 0.08) {
  const abs = Math.max(tol, 0.02 * Math.abs(answer), 0.04);
  const n = parseStudentNumber(input);
  if (Number.isFinite(n) && Math.abs(n - answer) <= abs) {
    return true;
  }
  const cleaned = input.replace(/[−–—]/g, '-').trim();
  if (Math.abs(answer) >= 100 && /^[+-]?\d{1,3}(?:,\d{3})+(?:\s*(?:[a-zA-Z°%µμ²³].*)?)?$/.test(cleaned)) {
    const head = cleaned.match(/^[+-]?[\d,]+/);
    if (head) {
      const thousandsN = Number(head[0].replace(/,/g, ''));
      if (Number.isFinite(thousandsN) && Math.abs(thousandsN - answer) <= abs) {
        return true;
      }
    }
  }
  return false;
}

function resolveEffectiveMode(unlocked: boolean, mode?: ClassroomMode): ClassroomMode {
  if (mode) return unlocked ? mode : 'poll';
  return unlocked ? 'practice' : 'poll';
}

export function ProblemCard({
  index,
  problem,
  record,
  onCheck,
  unlocked,
  mode,
  nested = false,
  onLoadSetup,
  onOpenInPane,
}: {
  index?: number;
  problem: StudentProblem;
  record?: ProgressRecord;
  onCheck: (id: string, ok: boolean, attemptKey?: string) => void;
  unlocked: boolean;
  mode?: ClassroomMode;
  nested?: boolean;
  onLoadSetup?: (params?: Record<string, string | number | boolean>) => void;
  onOpenInPane?: (slug: string, params?: Record<string, string | number | boolean>) => void;
}) {
  const effectiveMode = resolveEffectiveMode(unlocked, mode);
  const [input, setInput] = useState('');
  const [choice, setChoice] = useState('');
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong' | 'invalid'>(
    record?.status ?? 'idle'
  );
  const [localTriedKeys, setLocalTriedKeys] = useState<string[]>(() => record?.triedKeys ?? []);
  const [signHint, setSignHint] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'' | 'Copied' | 'Copy failed'>('');

  const [prevHasRecord, setPrevHasRecord] = useState(Boolean(record));
  if (Boolean(record) !== prevHasRecord) {
    setPrevHasRecord(Boolean(record));
    if (!record) {
      setFeedback('idle');
      setLocalTriedKeys([]);
      setSignHint(false);
    }
  }

  const copyPrompt = async () => {
    let text = problem.prompt;
    if (problem.choices && problem.choices.length > 0) {
      text += '\n' + problem.choices.map((c, i) => `(${String.fromCharCode(97 + i)}) ${c.label}`).join('\n');
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Copied');
    } catch {
      setCopyStatus('Copy failed');
    }
    setTimeout(() => setCopyStatus(''), 2000);
  };

  const submit = () => {
    let ok: boolean;
    let oppositeSign = false;
    let attemptKey = '';

    if (problem.kind === 'numeric') {
      const parsed = parseStudentNumber(input);
      if (!Number.isFinite(parsed)) {
        setFeedback('invalid');
        setSignHint(false);
        return;
      }
      const target = Number(problem.answer);
      ok = numericOk(input, target, problem.tolerance);
      attemptKey = `n:${Number(parsed.toPrecision(8))}`;
      if (!ok && Math.abs(target) > 0.1) {
        if (numericOk(String(-parsed), target, problem.tolerance)) {
          oppositeSign = true;
        }
      }
    } else {
      if (!choice) return;
      ok = choice === problem.answer;
      attemptKey = `c:${choice}`;
    }

    setLocalTriedKeys((prev) => (prev.includes(attemptKey) ? prev : [...prev, attemptKey]));
    setSignHint(oppositeSign);
    setFeedback(ok ? 'correct' : 'wrong');
    onCheck(problem.id, ok, attemptKey);
  };

  const needed = requiredAttemptsFor(problem);
  const triedCount = distinctAttemptCount(record, localTriedKeys);
  const remaining = Math.max(0, needed - triedCount);
  const solutionReady = isProblemSolutionUnlocked(
    problem,
    record,
    effectiveMode,
    feedback === 'correct',
    localTriedKeys
  );

  const simPath = problem.simSlug
    ? simPathWithParams(`/simulations/${problem.simSlug}`, problem.simParams)
    : null;

  return (
    <li
      className={`problems-card${nested ? ' is-part' : ''}${feedback === 'correct' ? ' is-correct' : ''}${
        feedback === 'wrong' ? ' is-wrong' : ''
      }`}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
        <h3 style={{ margin: 0, flex: 1 }}>
          {!nested && index != null && <span className="guide-problem-num">{index}</span>}
          <span className="guide-problem-prompt">
            <MathText text={problem.prompt} />
          </span>
        </h3>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={copyPrompt}
            title="Copy problem text"
            aria-label="Copy problem text"
            style={{
              padding: '4px 6px',
              background: 'transparent',
              border: '1px solid transparent',
              borderRadius: '2px',
              cursor: 'pointer',
              color: copyStatus === 'Copied' ? 'var(--color-vel, #047857)' : 'var(--text-muted, #64748b)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '12px',
            }}
          >
            {copyStatus === 'Copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          </button>
          <span role="status" style={{ fontSize: '11.5px', color: 'var(--text-muted)', opacity: copyStatus ? 1 : 0 }}>
            {copyStatus}
          </span>
        </span>
      </div>

      {problem.kind === 'numeric' ? (
        <div className="problems-answer-row">
          <input
            type="text"
            inputMode="decimal"
            placeholder="Your value"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
            aria-label="Numeric answer"
          />
          {problem.units && <span className="text-muted">{problem.units}</span>}
          <button type="button" onClick={submit}>
            Check
          </button>
        </div>
      ) : (
        <div className="problems-choices">
          {problem.choices?.map((c) => (
            <label key={c.id} className={`problems-choice${choice === c.id ? ' selected' : ''}`}>
              <input
                type="radio"
                name={problem.id}
                value={c.id}
                checked={choice === c.id}
                onChange={() => setChoice(c.id)}
              />
              <MathText text={c.label} />
            </label>
          ))}
          <button type="button" onClick={submit} disabled={!choice}>
            Check
          </button>
        </div>
      )}

      {feedback === 'invalid' && (
        <p className="problems-feedback" style={{ color: 'var(--text-secondary)' }}>
          Enter a numerical value (for example 2.5, 2,5, or 5/2) before checking.
        </p>
      )}
      {feedback === 'correct' && (
        <p className="problems-feedback ok">
          <Check size={15} aria-hidden="true" /> Correct
          {triedCount > 0 ? ` · ${triedCount} attempt${triedCount === 1 ? '' : 's'}` : ''}
        </p>
      )}
      {feedback === 'wrong' && (
        <p className="problems-feedback bad">
          <X size={15} aria-hidden="true" />{' '}
          {signHint
            ? 'Magnitude matches, with the opposite sign — check your coordinate axis (+ vs −).'
            : 'Not yet — check units and sign, then try again.'}
        </p>
      )}

      {effectiveMode !== 'poll' && problem.hint && (
        <details className="guide-reveal">
          <summary>Hint</summary>
          <p>
            <MathText text={problem.hint} />
          </p>
        </details>
      )}

      {solutionReady ? (
        <details className="guide-reveal answer">
          <summary>Solution</summary>
          <p>
            <MathText text={problem.solution} />
          </p>
        </details>
      ) : (
        effectiveMode === 'practice' && (
          <p className="solution-gate-note">
            {triedCount === 0
              ? `Solution unlocks on a correct check or after ${needed} distinct attempts.`
              : `Solution unlocks on a correct check or after ${remaining} more distinct attempt${
                  remaining === 1 ? '' : 's'
                }.`}
          </p>
        )
      )}

      {onLoadSetup && problem.simParams ? (
        <div style={{ marginTop: 8 }}>
          {problem.relatedCheckNote && (
            <p className="text-muted textbook-font" style={{ margin: '0 0 8px', fontSize: 13 }}>
              <MathText text={problem.relatedCheckNote} />
            </p>
          )}
          <button
            type="button"
            onClick={() => onLoadSetup(problem.simParams)}
            className="btn-link secondary"
          >
            <FlaskConical size={15} aria-hidden="true" />
            {problem.simButtonLabel ? (
              <MathText text={problem.simButtonLabel} />
            ) : (
              'Load setup into simulation'
            )}
          </button>
        </div>
      ) : onOpenInPane && problem.simSlug ? (
        <div style={{ marginTop: 8 }}>
          {problem.relatedCheckNote && (
            <p className="text-muted textbook-font" style={{ margin: '0 0 8px', fontSize: 13 }}>
              <MathText text={problem.relatedCheckNote} />
            </p>
          )}
          <button
            type="button"
            className="btn-link secondary"
            onClick={() => onOpenInPane(problem.simSlug as string, problem.simParams)}
          >
            <FlaskConical size={15} aria-hidden="true" />
            {problem.simButtonLabel ? <MathText text={problem.simButtonLabel} /> : 'Open simulation'}
          </button>
        </div>
      ) : simPath ? (
        <div style={{ marginTop: 8 }}>
          {problem.relatedCheckNote && (
            <p className="text-muted textbook-font" style={{ margin: '0 0 8px', fontSize: 13 }}>
              <MathText text={problem.relatedCheckNote} />
            </p>
          )}
          <Link to={simPath} className="btn-link secondary">
            <FlaskConical size={15} aria-hidden="true" />
            {problem.simButtonLabel ? (
              <MathText text={problem.simButtonLabel} />
            ) : (
              'Load setup'
            )}
          </Link>
        </div>
      ) : null}
    </li>
  );
}

export function MultiStepCard({
  index,
  problem,
  progress,
  onCheck,
  unlocked,
  mode,
  onLoadSetup,
  onOpenInPane,
}: {
  index: number;
  problem: MultiStepProblem;
  progress: ProgressMap;
  onCheck: (id: string, ok: boolean, attemptKey?: string) => void;
  unlocked: boolean;
  mode?: ClassroomMode;
  onLoadSetup?: (params?: Record<string, string | number | boolean>) => void;
  onOpenInPane?: (slug: string, params?: Record<string, string | number | boolean>) => void;
}) {
  const effectiveMode = resolveEffectiveMode(unlocked, mode);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();

  const simPath = problem.simSlug
    ? simPathWithParams(`/simulations/${problem.simSlug}`, problem.simParams)
    : null;
  const partCorrect = problem.parts.filter((p) => progress[p.id]?.status === 'correct').length;
  const unlockedPartCount = problem.parts.filter((p) =>
    isProblemSolutionUnlocked(p, progress[p.id], effectiveMode)
  ).length;
  const allPartsUnlocked =
    effectiveMode === 'review' ||
    (effectiveMode !== 'poll' && unlockedPartCount === problem.parts.length);

  const [copyStatus, setCopyStatus] = useState<'' | 'Copied' | 'Copy failed'>('');

  // Fallback for browsers without native <dialog closedby="any"> light-dismiss support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === 'undefined') return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== dialog) {
        pressedOutside = false;
        return;
      }
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && e.target === dialog && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [allPartsUnlocked]);

  const openWriteup = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  };

  const copyMultiStep = async () => {
    const text =
      `${problem.title}\n\n${problem.stem}\n\n` +
      problem.parts.map((p, idx) => `(${String.fromCharCode(97 + idx)}) ${p.prompt}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Copied');
    } catch {
      setCopyStatus('Copy failed');
    }
    setTimeout(() => setCopyStatus(''), 2000);
  };

  return (
    <li className="problems-card problems-multistep">
      <div className="problems-multistep-head">
        <span className="guide-problem-num">{index}</span>
        <div>
          <span className="topic-chip">Homework / class</span>
          <h3>
            <MathText text={problem.title} />
          </h3>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="text-muted" style={{ fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
            {partCorrect} / {problem.parts.length} parts
          </span>
          <button
            type="button"
            onClick={copyMultiStep}
            title="Copy homework problem text"
            aria-label="Copy homework problem text"
            style={{
              padding: '4px 6px',
              background: 'transparent',
              border: '1px solid transparent',
              borderRadius: '2px',
              cursor: 'pointer',
              color: copyStatus === 'Copied' ? 'var(--color-vel, #047857)' : 'var(--text-muted, #64748b)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '12px',
            }}
          >
            {copyStatus === 'Copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          </button>
          <span role="status" style={{ fontSize: '11.5px', color: 'var(--text-muted)', opacity: copyStatus ? 1 : 0 }}>
            {copyStatus}
          </span>
        </div>
      </div>

      {problem.figure && <ProblemFigure id={problem.figure} />}

      <div className="problems-stem textbook-font">
        <MathText text={problem.stem} />
      </div>

      {problem.source && (
        <p className="problem-source">
          {problem.source.url ? (
            <a href={problem.source.url} target="_blank" rel="noreferrer">
              <MathText text={problem.source.credit} />
            </a>
          ) : (
            <MathText text={problem.source.credit} />
          )}
        </p>
      )}

      {onLoadSetup && problem.simParams ? (
        <div style={{ marginBottom: 12 }}>
          {problem.relatedCheckNote && (
            <p className="text-muted textbook-font" style={{ margin: '0 0 8px', fontSize: 13 }}>
              <MathText text={problem.relatedCheckNote} />
            </p>
          )}
          <button
            type="button"
            onClick={() => onLoadSetup(problem.simParams)}
            className="btn-link secondary"
          >
            <FlaskConical size={15} aria-hidden="true" />
            {problem.simButtonLabel ? (
              <MathText text={problem.simButtonLabel} />
            ) : (
              'Open related simulation'
            )}
          </button>
        </div>
      ) : onOpenInPane && problem.simSlug ? (
        <div style={{ marginBottom: 12 }}>
          {problem.relatedCheckNote && (
            <p className="text-muted textbook-font" style={{ margin: '0 0 8px', fontSize: 13 }}>
              <MathText text={problem.relatedCheckNote} />
            </p>
          )}
          <button
            type="button"
            className="btn-link secondary"
            onClick={() => onOpenInPane(problem.simSlug as string, problem.simParams)}
          >
            <FlaskConical size={15} aria-hidden="true" />
            {problem.simButtonLabel ? <MathText text={problem.simButtonLabel} /> : 'Open simulation'}
          </button>
        </div>
      ) : simPath ? (
        <div style={{ marginBottom: 12 }}>
          {problem.relatedCheckNote && (
            <p className="text-muted textbook-font" style={{ margin: '0 0 8px', fontSize: 13 }}>
              <MathText text={problem.relatedCheckNote} />
            </p>
          )}
          <Link to={simPath} className="btn-link secondary">
            <FlaskConical size={15} aria-hidden="true" />
            {problem.simButtonLabel ? (
              <MathText text={problem.simButtonLabel} />
            ) : (
              'Open related simulation'
            )}
          </Link>
        </div>
      ) : null}

      <ol className="problems-parts">
        {problem.parts.map((part) => (
          <ProblemCard
            key={part.id}
            problem={part}
            record={progress[part.id]}
            onCheck={onCheck}
            unlocked={unlocked}
            mode={effectiveMode}
            onLoadSetup={onLoadSetup}
            onOpenInPane={onOpenInPane}
            nested
          />
        ))}
      </ol>

      {effectiveMode !== 'poll' && problem.teacherSolution && problem.teacherSolution.length > 0 && (
        <div className="writeup-footer">
          {allPartsUnlocked ? (
            <>
              <button
                type="button"
                className="secondary btn-open-writeup"
                onClick={openWriteup}
              >
                <FileText size={15} aria-hidden="true" />
                <span>Open full worked write-up</span>
              </button>

              <dialog
                ref={dialogRef}
                className="writeup-dialog"
                aria-labelledby={dialogTitleId}
                {...({ closedby: 'any' } as Record<string, string>)}
              >
                <div className="writeup-dialog-head">
                  <div>
                    <span className="topic-chip">Model exam write-up</span>
                    <h1 id={dialogTitleId} className="writeup-dialog-title">
                      <MathText text={problem.title} />
                    </h1>
                  </div>
                  <form method="dialog">
                    <button type="submit" className="secondary" autoFocus>
                      Close
                    </button>
                  </form>
                </div>

                <div className="writeup-dialog-body">
                  <div className="writeup-stem-box textbook-font">
                    {problem.figure && <ProblemFigure id={problem.figure} />}
                    <p style={{ margin: 0 }}>
                      <MathText text={problem.stem} />
                    </p>
                  </div>

                  <div className="writeup-derivation textbook-font">
                    {problem.teacherSolution.map((para, i) => (
                      <p key={i}>
                        <MathText text={para} />
                      </p>
                    ))}
                  </div>
                </div>
              </dialog>
            </>
          ) : (
            <p className="solution-gate-note" style={{ margin: 0 }}>
              Full worked write-up unlocks once all {problem.parts.length} parts are solved or
              attempted ({unlockedPartCount} / {problem.parts.length} unlocked).
            </p>
          )}
        </div>
      )}
    </li>
  );
}
