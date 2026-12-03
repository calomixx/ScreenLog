import { useEffect, useState } from 'react';
import {
  getBirthdaySettings,
  isBirthdayFrameActive,
  isBirthdayToday,
  type BirthdaySettings,
} from '../lib/firestore/birthdays';

/**
 * Estado de cumpleaños del usuario actual. Se lee una vez al montar; el
 * overlay y el muro vuelven a consultar Firestore cuando hace falta.
 */
export function useBirthdayStatus(enabled = true) {
  const [settings, setSettings] = useState<BirthdaySettings | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void getBirthdaySettings().then((next) => {
      if (!cancelled) setSettings(next);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return {
    settings,
    isToday: isBirthdayToday(settings),
    isFrameActive: isBirthdayFrameActive(settings),
  };
}
