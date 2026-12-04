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
const READY_TOPIC = REACTION_TOPIC + '.ready';
export const REACTION_DURATION = 5000;
const COOLDOWN = 1000;
const allowed = new Set<string>(MEETING_REACTIONS.map(([emoji]) => emoji));

function canDisplayReactions(state: ConnectionState) {
  // При восстановлении сигнализации WebRTC всё ещё может доставлять реакции.
  return state === ConnectionState.Connected || state === ConnectionState.SignalReconnecting;
}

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
  const seen = new Set<string>();
  let awaitingSenderUntil = 0;
  let lastPublication: { payload: Uint8Array<ArrayBuffer>; expiresAt: number; recipients: Set<string> } | undefined;
  let sending = false, disposed = false, nextSend = 0, connectionEpoch = 0;
  const emit = () => onChange([...active.values()]);
  const remove = (participant: Participant) => {
    clearTimeout(timers.get(participant.identity)); timers.delete(participant.identity);
    if (active.delete(participant.identity)) emit();
  };
  const show = (data: { id: string; emoji: MeetingEmoji }, participant: Participant) => {
    if (disposed || !canDisplayReactions(room.state)) return;
    const key = participant.identity + ':' + data.id;
    // Задержка сети может сблизить разные реакции; отсекаем только дубликаты.
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 256) seen.delete(seen.values().next().value!);
    clearTimeout(timers.get(participant.identity));
    active.delete(participant.identity);
    active.set(participant.identity, { ...data, identity: participant.identity, name: participant.name || 'Участник' });
    timers.set(participant.identity, setTimeout(() => {
      timers.delete(participant.identity); active.delete(participant.identity); emit();
    }, REACTION_DURATION));
    emit();
  };
  const publishTo = (identity: string, topic: string, payload: Uint8Array<ArrayBuffer>) => {
    if (disposed || room.state !== ConnectionState.Connected || room.localParticipant.permissions?.canPublishData === false) return;
    void room.localParticipant.publishData(payload, { reliable: true, topic, destinationIdentities: [identity] }).catch(() => {});
  };
  // Данные могут прийти раньше, чем LiveKit сообщит о новом участнике.
  const participantConnected = (participant: Participant) => {
    if (Date.now() < awaitingSenderUntil) publishTo(participant.identity, READY_TOPIC, new Uint8Array());
  };
  const receive = (payload: Uint8Array, participant?: Participant, _kind?: unknown, topic?: string) => {
    if (topic !== REACTION_TOPIC && topic !== READY_TOPIC) return;
    if (participant && (participant.isLocal || !room.remoteParticipants.has(participant.identity))) return;
    if (topic === READY_TOPIC) {
      if (participant && !payload.length && lastPublication && Date.now() < lastPublication.expiresAt
        && lastPublication.recipients.delete(participant.identity)) {
        publishTo(participant.identity, REACTION_TOPIC, lastPublication.payload);
      }
      return;
    }
    const data = decode(payload);
    if (!data) return;
    if (participant) show(data, participant);
    else awaitingSenderUntil = Date.now() + REACTION_DURATION;
  };
  const reset = () => {
    connectionEpoch += 1;
    awaitingSenderUntil = 0;
    lastPublication = undefined;
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear(); active.clear(); seen.clear(); emit();
  };
  const connectionChanged = (state: ConnectionState) => { if (!canDisplayReactions(state)) reset(); };
  room.on(RoomEvent.DataReceived, receive);
  room.on(RoomEvent.ParticipantConnected, participantConnected);
  room.on(RoomEvent.ParticipantDisconnected, remove);
  room.on(RoomEvent.ConnectionStateChanged, connectionChanged);
  return {
    async send(emoji: MeetingEmoji) {
      if (disposed || room.state !== ConnectionState.Connected || room.localParticipant.permissions?.canPublishData === false)
        throw new Error('Дождитесь подключения к встрече.');
      if (!allowed.has(emoji)) throw new Error('Выберите реакцию из списка.');
      if (sending || Date.now() < nextSend) throw new Error('Подождите секунду перед следующей реакцией.');
      const data = { v: 1, id: crypto.randomUUID(), emoji };
      const payload = new TextEncoder().encode(JSON.stringify(data));
      const epoch = connectionEpoch;
      sending = true;
      nextSend = Date.now() + COOLDOWN;
      lastPublication = { payload, expiresAt: Date.now() + REACTION_DURATION, recipients: new Set(room.remoteParticipants.keys()) };
      try {
        await room.localParticipant.publishData(payload, { reliable: true, topic: REACTION_TOPIC });
        if (epoch === connectionEpoch) show(data, room.localParticipant);
      } catch {
        lastPublication = undefined;
        nextSend = 0;
        throw new Error('Не удалось отправить реакцию. Попробуйте ещё раз.');
      } finally { sending = false; }
    },
    dispose() {
      disposed = true;
      room.off(RoomEvent.DataReceived, receive);
      room.off(RoomEvent.ParticipantConnected, participantConnected);
      room.off(RoomEvent.ParticipantDisconnected, remove);
      room.off(RoomEvent.ConnectionStateChanged, connectionChanged);
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}
