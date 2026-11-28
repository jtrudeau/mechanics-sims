import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Unlock } from 'lucide-react';
import { useTeacherUnlock } from '../hooks/useTeacherUnlock';

export function SolutionUnlock({ compact = false }: { compact?: boolean }) {
  const { unlocked, error, unlock, lock } = useTeacherUnlock();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const inputId = useId();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await unlock(value);
    setBusy(false);
    if (ok) setValue('');
  };

  if (unlocked) {
    return (
      <div className={`solution-unlock${compact ? ' compact' : ''}`}>
        <p>
          <Unlock size={15} />
          Worked solutions are visible in this tab.
        </p>
        <button type="button" className="secondary" onClick={lock}>
          <Lock size={14} />
          Lock solutions
        </button>
      </div>
    );
  }

  if (compact) {
    return (
      <form className="solution-unlock compact" onSubmit={submit}>
        <label className="sr-only" htmlFor={inputId}>
          Teacher passphrase
        </label>
        <input
          id={inputId}
          type="password"
          autoComplete="current-password"
          placeholder="Teacher passphrase"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" disabled={busy || !value.trim()}>
          Unlock
        </button>
        {error && <span className="solution-unlock-error">{error}</span>}
        <Link to="/for-teachers" className="guide-back" style={{ marginLeft: 4 }}>
          For Teachers
        </Link>
      </form>
    );
  }

  return (
    <form className="solution-unlock glass-panel" onSubmit={submit}>
      <h2>Unlock worked solutions</h2>
      <p className="text-muted">
        Student hints remain available on practice problems, while full worked solutions require the
        instructor passphrase in this browser tab. Close the tab or lock before a student uses this
        machine.
      </p>
      <div className="solution-unlock-row">
        <label className="sr-only" htmlFor={inputId}>
          Teacher passphrase
        </label>
        <input
          id={inputId}
          type="password"
          autoComplete="current-password"
          placeholder="Passphrase"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" disabled={busy || !value.trim()}>
          <Unlock size={15} />
          Unlock
        </button>
      </div>
      {error && <p className="solution-unlock-error">{error}</p>}
    </form>
  );
}

export function SolutionsLockedNote() {
  return (
    <p className="solutions-locked-note">
      Hints are open to students. Worked solutions stay hidden until{' '}
      <Link to="/for-teachers">unlocked by a teacher</Link>.
    </p>
  );
}
