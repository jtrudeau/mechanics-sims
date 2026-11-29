import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const MODE_STORAGE_KEY = 'sn1-classroom-mode';

export type ClassroomMode = 'practice' | 'poll' | 'review';

type TeacherUnlockContextValue = {
  /** Active mode in this browser tab: 'practice' (attempt-gated), 'poll' (hide all), or 'review' (unlock all). */
  mode: ClassroomMode;
  setMode: (next: ClassroomMode) => void;
  /** True when hints & scaffolded solutions are permitted (false in 'poll' mode). */
  unlocked: boolean;
  /** True in 'poll' mode (hides hints & solutions for classroom voting). */
  classMode: boolean;
  /** True in 'review' mode (unlocks all solutions & full write-ups immediately for walkthroughs). */
  reviewMode: boolean;
  setClassMode: (active: boolean) => void;
  toggleClassMode: () => void;
};

const TeacherUnlockContext = createContext<TeacherUnlockContextValue | null>(null);

function readStoredMode(): ClassroomMode {
  try {
    const raw = sessionStorage.getItem(MODE_STORAGE_KEY);
    if (raw === 'poll' || raw === 'review' || raw === 'practice') return raw;
  } catch {
    /* ignore */
  }
  return 'practice';
}

export function TeacherUnlockProvider({ children }: { children: ReactNode }) {
  const [mode, setStoredMode] = useState<ClassroomMode>(readStoredMode);

  const setMode = useCallback((next: ClassroomMode) => {
    try {
      if (next === 'practice') {
        sessionStorage.removeItem(MODE_STORAGE_KEY);
      } else {
        sessionStorage.setItem(MODE_STORAGE_KEY, next);
      }
    } catch {
      /* ignore private / quota errors */
    }
    setStoredMode(next);
  }, []);

  const setClassMode = useCallback(
    (active: boolean) => {
      setMode(active ? 'poll' : 'practice');
    },
    [setMode]
  );

  const toggleClassMode = useCallback(() => {
    setMode(mode === 'poll' ? 'practice' : 'poll');
  }, [mode, setMode]);

  const classMode = mode === 'poll';
  const reviewMode = mode === 'review';
  const unlocked = mode !== 'poll';

  const value = useMemo(
    () => ({
      mode,
      setMode,
      unlocked,
      classMode,
      reviewMode,
      setClassMode,
      toggleClassMode,
    }),
    [mode, setMode, unlocked, classMode, reviewMode, setClassMode, toggleClassMode]
  );

  return (
    <TeacherUnlockContext.Provider value={value}>{children}</TeacherUnlockContext.Provider>
  );
}

export function useTeacherUnlock(): TeacherUnlockContextValue {
  const ctx = useContext(TeacherUnlockContext);
  if (!ctx) {
    throw new Error('useTeacherUnlock must be used within TeacherUnlockProvider');
  }
  return ctx;
}
