import { useEffect, useState } from 'react';
import type { WorkMode, WorkShiftOption } from '../../../engine/jobEngine';

const STORAGE_KEY = 'fastlane_selected_work_mode';
const WORK_MODES: WorkMode[] = ['work_work', 'look_busy', 'face_time', 'show_initiative', 'innovate'];

function loadSavedMode(): WorkMode {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return WORK_MODES.find(mode => mode === saved) ?? 'work_work';
  } catch {
    return 'work_work';
  }
}

/** The chosen way of working: set by the parent if it wants to, and remembered for the session. */
export function useSelectedWorkMode(modes: WorkShiftOption[], controlled?: WorkMode, onSelect?: (mode: WorkMode) => void) {
  const [internal, setInternal] = useState<WorkMode>(() => controlled ?? loadSavedMode());
  const selected = controlled ?? internal;

  const select = (mode: WorkMode) => {
    setInternal(mode);
    try {
      sessionStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Storage is unavailable: the choice lasts until the console closes.
    }
    onSelect?.(mode);
  };

  // Another job may not offer the mode that was chosen before.
  const isAvailable = modes.some(mode => mode.id === selected);
  useEffect(() => {
    if (!isAvailable) select('work_work');
  }, [isAvailable, selected]);

  return [selected, select] as const;
}
