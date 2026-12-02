import { useEffect, useId, useRef, useState } from 'react';
import { LuSmile, LuX } from 'react-icons/lu';
import { MEETING_REACTIONS, type MeetingEmoji, type MeetingReaction } from './meeting-reactions';

export function ReactionPicker({ disabled, onReact }: { disabled?: boolean; onReact: (emoji: MeetingEmoji) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const close = () => { setOpen(false); trigger.current?.focus(); };
  useEffect(() => { if (open && !busy) first.current?.focus(); }, [open, busy]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  async function choose(emoji: MeetingEmoji) {
    if (busy) return;
    setBusy(true); setError('');
    try { await onReact(emoji); close(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось отправить реакцию.'); }
    finally { setBusy(false); }
  }
  return <div ref={wrapper} className="meeting-reaction-control" onKeyDown={event => {
    if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
  }} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button ref={trigger} type="button" className={`meeting-toolbar-button ${open ? 'active' : ''}`}
      aria-label="Реакции" aria-expanded={open} aria-controls={open ? menuId : undefined} aria-haspopup="dialog"
      disabled={disabled} onClick={() => { setError(''); setOpen(value => !value); }}>
      <span><LuSmile /></span><small>Реакции</small>
    </button>
    {open && <div id={menuId} className="meeting-reaction-picker" role="dialog" aria-label="Реакции встречи">
      <div className="meeting-reaction-heading"><h2>Реакции</h2><button type="button" className="meeting-icon-button" aria-label="Закрыть реакции" onClick={close}><LuX /></button></div>
      <div className="meeting-reaction-grid">{MEETING_REACTIONS.map(([emoji, label], index) => <button key={emoji}
        ref={index === 0 ? first : undefined} type="button" disabled={busy || disabled} aria-label={label} title={label}
        onClick={() => void choose(emoji)}><span aria-hidden="true">{emoji}</span></button>)}</div>
      <p className="meeting-reaction-hint">Все участники увидят вашу реакцию.</p>
      {error && <p className="meeting-reaction-error" role="alert">{error}</p>}
    </div>}
  </div>;
}

export function ReactionBadge({ reaction }: { reaction?: MeetingReaction }) {
  if (!reaction) return null;
  const label = MEETING_REACTIONS.find(([emoji]) => emoji === reaction.emoji)?.[1];
  return <span key={reaction.id} className="meeting-tile-reaction" role="img" aria-label={`${reaction.name}: ${label}`}>
    {reaction.emoji}
  </span>;
}

export function ReactionFeed({ reactions }: { reactions: MeetingReaction[] }) {
  return <div className="meeting-reaction-feed" role="log" aria-label="Реакции участников" aria-live="polite" aria-relevant="additions">
    {reactions.slice(-4).map(reaction => <div key={reaction.identity + reaction.id} className="meeting-reaction-item">
      <span role="img" aria-label={MEETING_REACTIONS.find(([emoji]) => emoji === reaction.emoji)?.[1]}>{reaction.emoji}</span>
      <span>{reaction.name}</span>
    </div>)}
  </div>;
}
