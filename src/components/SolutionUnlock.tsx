import { BookOpenCheck, EyeOff, SlidersHorizontal } from 'lucide-react';
import { useTeacherUnlock, type ClassroomMode } from '../hooks/useTeacherUnlock';

const MODES: { id: ClassroomMode; label: string; title: string }[] = [
  {
    id: 'practice',
    label: 'Practice',
    title: 'Hints open; solutions unlock on a correct check or after 3 numeric / 2 multiple-choice attempts',
  },
  {
    id: 'poll',
    label: 'Poll',
    title: 'Hide hints and solutions while polling a class on a projector',
  },
  {
    id: 'review',
    label: 'Review',
    title: 'Unlock all per-part solutions and pop-out write-ups in this browser tab',
  },
];

function ModeSwitch() {
  const { mode, setMode } = useTeacherUnlock();

  return (
    <div className="classroom-mode-seg" role="group" aria-label="Solution display mode">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          className="classroom-mode-btn"
          aria-pressed={mode === m.id}
          title={m.title}
          onClick={() => setMode(m.id)}
        >
          {m.id === 'practice' && <SlidersHorizontal size={13} aria-hidden="true" />}
          {m.id === 'poll' && <EyeOff size={13} aria-hidden="true" />}
          {m.id === 'review' && <BookOpenCheck size={13} aria-hidden="true" />}
          <span>{m.label}</span>
        </button>
      ))}
    </div>
  );
}

export function SolutionUnlock({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return <ModeSwitch />;
  }

  return (
    <div className="solution-unlock glass-panel">
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: '1 1 360px' }}>
          <h2 style={{ marginBottom: 6 }}>Classroom &amp; study modes</h2>
          <p className="text-muted" style={{ fontSize: '14.5px' }}>
            In <strong>Practice</strong> mode (default), hints stay open while short solutions unlock
            after a correct check or repeated distinct attempts (3 numerical, 2 multiple-choice), and
            multi-step problems unlock a pop-out model write-up once all parts are completed. Switch
            this tab to <strong>Poll</strong> to hide hints and solutions during live voting, or{' '}
            <strong>Review</strong> to unlock every solution and write-up immediately at the board.
          </p>
        </div>
        <ModeSwitch />
      </div>
    </div>
  );
}

export function SolutionsLockedNote() {
  const { mode } = useTeacherUnlock();
  if (mode === 'review') {
    return (
      <p className="solutions-locked-note">
        Review mode is active in this tab — all per-part solutions and full worked write-ups are unlocked.
      </p>
    );
  }
  if (mode === 'poll') {
    return (
      <p className="solutions-locked-note">
        Poll mode is active in this tab — hints and solutions stay hidden for live classroom voting.
      </p>
    );
  }
  return null;
}
