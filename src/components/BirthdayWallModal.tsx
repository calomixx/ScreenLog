import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cake, Send, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { useMedia } from '../context/MediaContext';
import { useModalA11y } from '../hooks/useModalA11y';
import {
  BIRTHDAY_LIMITS,
  currentAuthUid,
  dateKey,
  deleteBirthdayGreeting,
  listBirthdayMessages,
  listTodayBirthdayPeople,
  sendBirthdayGreeting,
  type BirthdayMessage,
  type BirthdayPerson,
} from '../lib/firestore/birthdays';

interface BirthdayWallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BirthdayWallModal: React.FC<BirthdayWallModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, showToast } = useMedia();
  const [people, setPeople] = useState<BirthdayPerson[]>([]);
  const [messages, setMessages] = useState<BirthdayMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sendingTo, setSendingTo] = useState<string | null>(null);

  const containerRef = useModalA11y(onClose, { enabled: isOpen });
  const today = useMemo(() => dateKey(), []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [nextPeople, nextMessages] = await Promise.all([
      listTodayBirthdayPeople(),
      listBirthdayMessages(today),
    ]);
    setPeople(nextPeople);
    setMessages(nextMessages);
    setLoading(false);
  }, [today]);

  useEffect(() => {
    if (!isOpen) return;
    void refresh();
  }, [isOpen, refresh]);

  const myUid = currentAuthUid() || '';
  const messagesByRecipient = useMemo(() => {
    const grouped = new Map<string, BirthdayMessage[]>();
    messages.forEach((message) => {
      const list = grouped.get(message.toUid) || [];
      list.push(message);
      grouped.set(message.toUid, list);
    });
    return grouped;
  }, [messages]);

  const handleSend = async (person: BirthdayPerson) => {
    const text = (drafts[person.uid] || '').trim();
    if (!text) {
      showToast('Escribe una felicitación antes de enviarla.', 'warning');
      return;
    }
    setSendingTo(person.uid);
    const result = await sendBirthdayGreeting(person.uid, text, {
      name: currentUser?.name,
      avatar: currentUser?.avatar,
    });
    setSendingTo(null);
    if (!result.ok) {
      showToast(result.message || 'No se pudo enviar la felicitación.', 'warning');
      return;
    }
    showToast(`¡Felicitación enviada a ${person.name}!`, 'success');
    setDrafts((prev) => ({ ...prev, [person.uid]: '' }));
    void refresh();
  };

  const handleDelete = async (message: BirthdayMessage) => {
    const ok = await deleteBirthdayGreeting(message.id);
    if (!ok) {
      showToast('No se pudo borrar la felicitación.', 'warning');
      return;
    }
    setMessages((prev) => prev.filter((entry) => entry.id !== message.id));
  };

  if (!isOpen) return null;

  const isSelf = (uid: string) => Boolean(myUid) && uid === myUid;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 animate-in fade-in duration-200">
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Muro de cumpleaños"
        tabIndex={-1}
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-white/10 bg-[#121214] shadow-2xl outline-none"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0A0A0B]/95 px-5 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
              <Cake className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-display font-black text-white">Muro de cumpleaños</h2>
              <p className="text-[11px] text-slate-400">Solo aparecen quienes activaron las felicitaciones.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/5 p-2 text-slate-300 transition-colors hover:bg-white/10"
            aria-label="Cerrar muro"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {loading && (
            <p className="py-10 text-center text-sm text-slate-400">Cargando cumpleaños de hoy…</p>
          )}

          {!loading && people.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm font-bold text-slate-200">Hoy no hay cumpleaños públicos</p>
              <p className="mt-1 text-xs text-slate-400">
                Cuando alguien active “Que me feliciten” en su perfil, aparecerá aquí el día de su cumpleaños.
              </p>
            </div>
          )}

          {people.map((person) => {
            const greetings = messagesByRecipient.get(person.uid) || [];
            const mine = greetings.find((message) => message.fromUid === myUid);
            return (
              <section
                key={person.uid}
                className="rounded-2xl border border-rose-500/20 bg-gradient-to-br from-rose-500/10 via-transparent to-amber-400/5 p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-gradient-to-br from-rose-500 via-amber-400 to-rose-500 p-[2px]">
                    <img
                      src={person.avatar}
                      alt={person.name}
                      className="h-11 w-11 rounded-full border-2 border-[#121214] object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">
                      {person.name} {isSelf(person.uid) ? '(tú)' : ''}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {person.username ? `@${person.username}` : 'Cinéfilo'} · Hoy cumple años 🎂
                    </p>
                  </div>
                </div>

                {greetings.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {greetings.map((message) => (
                      <li
                        key={message.id}
                        className="flex items-start gap-2 rounded-xl border border-white/5 bg-black/25 px-3 py-2"
                      >
                        {message.fromAvatar ? (
                          <img
                            src={message.fromAvatar}
                            alt={message.fromName}
                            className="mt-0.5 h-6 w-6 rounded-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold text-rose-300">{message.fromName}</p>
                          <p className="break-words text-xs text-slate-200">{message.message}</p>
                        </div>
                        {(message.fromUid === myUid || isSelf(person.uid)) && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(message)}
                            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/10 hover:text-rose-300"
                            aria-label="Borrar felicitación"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {!mine && !isSelf(person.uid) && (
                  <div className="mt-3 flex items-end gap-2">
                    <textarea
                      value={drafts[person.uid] || ''}
                      onChange={(event) =>
                        setDrafts((prev) => ({ ...prev, [person.uid]: event.target.value }))
                      }
                      rows={2}
                      maxLength={BIRTHDAY_LIMITS.MESSAGE_MAX_LEN}
                      placeholder={`Felicita a ${person.name.split(' ')[0]}…`}
                      className="min-h-[42px] flex-1 resize-none rounded-xl border border-white/10 bg-[#0A0A0B] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSend(person)}
                      disabled={sendingTo === person.uid}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-rose-500 disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingTo === person.uid ? 'Enviando…' : 'Felicitar'}
                    </button>
                  </div>
                )}

                {mine && (
                  <p className="mt-3 text-[11px] text-emerald-300">
                    Ya felicitaste a {person.name.split(' ')[0]} hoy.
                  </p>
                )}
              </section>
            );
          })}

          <div className="flex items-start gap-2 rounded-2xl border border-white/5 bg-white/[0.02] p-3 text-[11px] text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p>
              Tu fecha completa nunca se muestra: solo el día y el mes, y únicamente si activas “Que me
              feliciten” en tu perfil. Puedes desactivarlo cuando quieras.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
