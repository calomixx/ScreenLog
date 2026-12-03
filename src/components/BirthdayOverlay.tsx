import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cake, Download, Gift, PartyPopper, Sparkles, Users, X } from 'lucide-react';
import { useMedia } from '../context/MediaContext';
import { useModalA11y } from '../hooks/useModalA11y';
import { downloadBirthdayPostcard } from '../lib/exportPassportPNG';
import {
  BIRTHDAY_GIFT,
  birthdayYear,
  claimBirthdayGift,
  ensureBirthdayGift,
  getBirthdaySettings,
  isBirthdayToday,
  markBirthdayGiftSeen,
  markBirthdaySeenLocally,
  wasBirthdaySeenLocally,
  type BirthdayGiftState,
  type BirthdaySettings,
} from '../lib/firestore/birthdays';

interface BirthdayOverlayProps {
  forceOpen?: boolean;
  onForceClose?: () => void;
  onOpenWall?: () => void;
}

export const BirthdayOverlay: React.FC<BirthdayOverlayProps> = ({
  forceOpen = false,
  onForceClose,
  onOpenWall,
}) => {
  const { currentUser, myListEntries, showToast } = useMedia();
  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState<BirthdaySettings | null>(null);
  const [gift, setGift] = useState<BirthdayGiftState | null>(null);
  const [isClaimed, setIsClaimed] = useState(false);
  const [isWorking, setIsWorking] = useState(false);

  const year = birthdayYear();

  const close = useCallback(() => {
    setIsOpen(false);
    onForceClose?.();
    markBirthdaySeenLocally(year);
    void markBirthdayGiftSeen(year);
  }, [year, onForceClose]);

  const containerRef = useModalA11y(close, { enabled: isOpen });

  useEffect(() => {
    let cancelled = false;
    if (!currentUser) return () => { cancelled = true; };

    void (async () => {
      const loaded = await getBirthdaySettings();
      if (cancelled) return;
      setSettings(loaded);
      if (!loaded || !isBirthdayToday(loaded)) return;
      if (wasBirthdaySeenLocally(year)) return;

      const currentGift = await ensureBirthdayGift(year);
      if (cancelled || !currentGift) return;
      if (currentGift.seenAt) {
        markBirthdaySeenLocally(year);
        return;
      }
      setGift(currentGift);
      setIsClaimed(Boolean(currentGift.claimedAt));
      setIsOpen(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser, year]);

  useEffect(() => {
    if (!isOpen) return;
    void import('canvas-confetti').then(({ default: confetti }) => {
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.3 },
        colors: ['#F43F5E', '#FBBF24', '#38BDF8', '#A78BFA'],
      });
    });
  }, [isOpen]);

  // Apertura manual desde el menú de perfil (aunque ya se haya visto hoy).
  useEffect(() => {
    if (!forceOpen || isOpen) return;
    let cancelled = false;
    void (async () => {
      let loaded = settings;
      if (!loaded) {
        loaded = await getBirthdaySettings();
        if (!cancelled) setSettings(loaded);
      }
      if (cancelled) return;
      if (!loaded) {
        onForceClose?.();
        return;
      }
      const currentGift = await ensureBirthdayGift(year);
      if (cancelled) return;
      setGift(currentGift);
      setIsClaimed(Boolean(currentGift?.claimedAt));
      setIsOpen(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [forceOpen, isOpen, settings, year, onForceClose]);

  const stats = useMemo(() => {
    const watched = myListEntries.filter((entry) => entry.review.status === 'terminada');
    const genreCounts = new Map<string, number>();
    watched.forEach((entry) => {
      (entry.review.genres || []).forEach((genre) => {
        genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
      });
    });
    const topGenre = [...genreCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'Variado';
    return { totalWatched: watched.length, topGenre };
  }, [myListEntries]);

  if (!isOpen || !settings) return null;

  const handleClaim = async () => {
    setIsWorking(true);
    const ok = await claimBirthdayGift(year);
    setIsWorking(false);
    if (!ok) {
      showToast('No se pudo reclamar el regalo. Inténtalo otra vez.', 'warning');
      return;
    }
    setIsClaimed(true);
    showToast('¡Regalo reclamado! Tu marco y fondo festivo están activos 30 días.', 'success');
    void import('canvas-confetti').then(({ default: confetti }) => {
      confetti({
        particleCount: 220,
        spread: 110,
        origin: { y: 0.45 },
        colors: ['#F43F5E', '#FBBF24', '#38BDF8'],
      });
    });
  };

  const handleDownload = () => {
    downloadBirthdayPostcard({
      userName: currentUser?.name || 'Cinéfilo',
      totalWatched: stats.totalWatched,
      topGenre: stats.topGenre,
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 animate-in fade-in duration-200">
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Feliz cumpleaños"
        tabIndex={-1}
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-rose-500/30 bg-gradient-to-b from-[#22101A] via-[#180C13] to-[#0B0709] shadow-[0_30px_120px_rgba(244,63,94,0.25)] outline-none"
      >
        <button
          type="button"
          onClick={close}
          className="absolute right-3 top-3 p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 transition-colors"
          aria-label="Cerrar felicitación"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="px-6 pt-10 pb-6 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-rose-500/15 ring-1 ring-rose-400/40">
            <PartyPopper className="h-10 w-10 text-amber-300" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-amber-300/80">
            Hoy es tu día
          </p>
          <h2 className="mt-2 font-display text-3xl font-black text-white">
            ¡Feliz cumpleaños, {currentUser?.name?.split(' ')[0] || 'cinéfilo'}!
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Todo el equipo de TakeVault te desea un año lleno de grandes historias.
          </p>
        </div>

        <div className="mx-5 mb-5 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5">
          <div className="flex items-center gap-2 text-amber-200">
            <Gift className="h-4 w-4" />
            <span className="text-[11px] font-bold uppercase tracking-widest">Tu regalo</span>
          </div>
          <h3 className="mt-2 text-lg font-bold text-white">{BIRTHDAY_GIFT.title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{BIRTHDAY_GIFT.description}</p>

          <ul className="mt-3 grid grid-cols-1 gap-2 text-[11px] text-slate-200 sm:grid-cols-3">
            <li className="rounded-xl bg-black/25 px-3 py-2 text-center">Marco festivo</li>
            <li className="rounded-xl bg-black/25 px-3 py-2 text-center">Fondo festivo</li>
            <li className="rounded-xl bg-black/25 px-3 py-2 text-center">Postal PNG</li>
          </ul>

          {isClaimed ? (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2.5 text-xs font-bold text-emerald-300">
              <Sparkles className="h-4 w-4" /> Regalo reclamado
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClaim}
              disabled={isWorking}
              className="mt-4 w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-60"
            >
              {isWorking ? 'Reclamando…' : 'Reclamar mi regalo'}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-100 transition-colors hover:bg-white/10"
          >
            <Download className="h-4 w-4" /> Descargar postal de cumpleaños
          </button>
        </div>

        {onOpenWall && (
          <button
            type="button"
            onClick={() => {
              close();
              onOpenWall();
            }}
            className="mx-5 mb-5 flex w-[calc(100%-2.5rem)] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-bold text-slate-200 transition-colors hover:bg-white/10"
          >
            <Users className="h-4 w-4 text-rose-400" /> Ver el muro de cumpleaños
          </button>
        )}

        <div className="border-t border-white/10 px-6 py-4 text-center">
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Cake className="h-3.5 w-3.5 text-rose-400" /> Que cumplas muchos más… y que el cine te acompañe.
          </p>
        </div>
      </div>
    </div>
  );
};
