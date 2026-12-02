import { ConnectionState, RoomEvent, type Participant, type Room } from 'livekit-client';

export const MEETING_REACTIONS = [
  ['👍', 'Нравится'], ['👎', 'Не нравится'], ['👏', 'Аплодисменты'], ['❤️', 'Сердце'],
  ['😂', 'Смех'], ['🤔', 'Думаю'], ['❓', 'Вопрос'], ['🔥', 'Огонь'],
  ['🙏', 'Спасибо'], ['👀', 'Смотрю'], ['💪', 'Сила'], ['🤯', 'Потрясающе'],
  ['🤗', 'Обнимаю'], ['🙌', 'Ура'], ['🤩', 'Восхищение'], ['🥳', 'Праздник'],
  ['✍', 'Записываю'], ['🤝', 'Договорились'], ['🎯', 'В цель'], ['⏳', 'Нужно время'],
  ['✅', 'Готово'], ['⚠️', 'Внимание'],
] as const;
export type MeetingEmoji = typeof MEETING_REACTIONS[number][0];
export type MeetingReaction = { id: string; emoji: MeetingEmoji; identity: string; name: string };
export const REACTION_TOPIC = 'mycoo.reactions.v1';
export const REACTION_DURATION = 5000;
const COOLDOWN = 1000;
const allowed = new Set<string>(MEETING_REACTIONS.map(([emoji]) => emoji));

function decode(payload: Uint8Array): { id: string; emoji: MeetingEmoji } | null {
  if (payload.byteLength > 256) return null;
  try {
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payload));
    if (!data || data.v !== 1 || typeof data.id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(data.id)
      || typeof data.emoji !== 'string' || !allowed.has(data.emoji)) return null;
    return { id: data.id, emoji: data.emoji as MeetingEmoji };
  } catch { return null; }
}

export function connectMeetingReactions(room: Room, onChange: (items: MeetingReaction[]) => void) {
  const active = new Map<string, MeetingReaction>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const lastReceived = new Map<string, number>();
  const seen = new Set<string>();
  let sending = false, disposed = false, nextSend = 0, connectionEpoch = 0;
  const emit = () => onChange([...active.values()]);
  const remove = (participant: Participant) => {
    clearTimeout(timers.get(participant.identity)); timers.delete(participant.identity);
    lastReceived.delete(participant.identity);
    if (active.delete(participant.identity)) emit();
  };
  const show = (data: { id: string; emoji: MeetingEmoji }, participant: Participant) => {
    if (disposed || room.state !== ConnectionState.Connected) return;
    const key = participant.identity + ':' + data.id, now = Date.now();
    if (seen.has(key) || now - (lastReceived.get(participant.identity) ?? -Infinity) < COOLDOWN) return;
    seen.add(key);
    if (seen.size > 256) seen.delete(seen.values().next().value!);
    lastReceived.set(participant.identity, now);
    clearTimeout(timers.get(participant.identity));
    active.delete(participant.identity);
    active.set(participant.identity, { ...data, identity: participant.identity, name: participant.name || 'Участник' });
    timers.set(participant.identity, setTimeout(() => {
      timers.delete(participant.identity); active.delete(participant.identity); emit();
    }, REACTION_DURATION));
    emit();
  };
  const receive = (payload: Uint8Array, participant?: Participant, _kind?: unknown, topic?: string) => {
    if (topic !== REACTION_TOPIC || !participant || participant.isLocal
      || !room.remoteParticipants.has(participant.identity)) return;
    const data = decode(payload);
    if (data) show(data, participant);
  };
  const reset = () => {
    connectionEpoch += 1;
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear(); active.clear(); lastReceived.clear(); seen.clear(); emit();
  };
  const connectionChanged = (state: ConnectionState) => { if (state !== ConnectionState.Connected) reset(); };
  room.on(RoomEvent.DataReceived, receive);
  room.on(RoomEvent.ParticipantDisconnected, remove);
  room.on(RoomEvent.ConnectionStateChanged, connectionChanged);
  return {
    async send(emoji: MeetingEmoji) {
      if (disposed || room.state !== ConnectionState.Connected || room.localParticipant.permissions?.canPublishData === false)
        throw new Error('Дождитесь подключения к встрече.');
      if (!allowed.has(emoji)) throw new Error('Выберите реакцию из списка.');
      if (sending || Date.now() < nextSend) throw new Error('Подождите секунду перед следующей реакцией.');
      const data = { v: 1, id: crypto.randomUUID(), emoji };
      const epoch = connectionEpoch;
      sending = true;
      nextSend = Date.now() + COOLDOWN;
      try {
        await room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify(data)), { reliable: true, topic: REACTION_TOPIC });
        if (epoch === connectionEpoch) show(data, room.localParticipant);
      } catch {
        nextSend = 0;
        throw new Error('Не удалось отправить реакцию. Попробуйте ещё раз.');
      } finally { sending = false; }
    },
    dispose() {
      disposed = true;
      room.off(RoomEvent.DataReceived, receive);
      room.off(RoomEvent.ParticipantDisconnected, remove);
      room.off(RoomEvent.ConnectionStateChanged, connectionChanged);
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}
