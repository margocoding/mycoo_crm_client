import assert from 'node:assert/strict';
import test from 'node:test';
import { ConnectionState, Room, RoomEvent } from 'livekit-client';
import { connectMeetingReactions, MEETING_REACTIONS, REACTION_DURATION, REACTION_TOPIC } from './meeting-reactions.ts';

const packet = (emoji = '👍', id = 'reaction-1', extra = {}) => new TextEncoder().encode(JSON.stringify({ v: 1, id, emoji, ...extra }));
function fixture(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const room = new Room(); room.state = ConnectionState.Connected;
  room.localParticipant.identity = 'owner'; room.localParticipant.name = 'Организатор';
  const guest = { identity: 'guest_external', name: 'Внешний гость', isLocal: false };
  room.remoteParticipants.set(guest.identity, guest);
  let items = [];
  const connection = connectMeetingReactions(room, next => { items = next; });
  const publish = t.mock.method(room.localParticipant, 'publishData', async () => {});
  t.after(() => connection.dispose());
  const receive = (payload, sender = guest, topic = REACTION_TOPIC) => room.emit(RoomEvent.DataReceived, payload, sender, 0, topic);
  return { room, guest, connection, publish, receive, items: () => items };
}
test('offers exactly the 22 agreed reactions', () => {
  assert.deepEqual(MEETING_REACTIONS.map(([emoji]) => emoji), ['👍', '👎', '👏', '❤️', '😂', '🤔', '❓', '🔥', '🙏', '👀', '💪', '🤯', '🤗', '🙌', '🤩', '🥳', '✍', '🤝', '🎯', '⏳', '✅', '⚠️']);
});
test('sends a separate room event and shows the local reaction only after successful publication', async t => {
  const f = fixture(t);
  await f.connection.send('❤️');
  const [payload, options] = f.publish.mock.calls[0].arguments;
  assert.equal(JSON.parse(new TextDecoder().decode(payload)).emoji, '❤️');
  assert.deepEqual(options, { reliable: true, topic: REACTION_TOPIC });
  assert.equal(f.items()[0].identity, 'owner');
  assert.equal(f.items()[0].name, 'Организатор');
});
test('accepts guest reactions and uses the authenticated participant instead of payload identity', t => {
  const f = fixture(t);
  f.receive(packet('🎯', 'guest-1', { identity: 'owner', name: 'Подменённое имя' }));
  assert.equal(f.items()[0].identity, f.guest.identity);
  assert.equal(f.items()[0].name, f.guest.name);
});
test('ignores chat, malformed packets, unsupported emoji and unknown senders', t => {
  const f = fixture(t);
  for (const payload of [new Uint8Array([255]), packet('💩'), packet('👍', ''), packet('👍', 'id', { v: 2 }), new Uint8Array(257)]) f.receive(payload);
  f.receive(packet(), f.guest, 'lk-chat-topic');
  f.room.emit(RoomEvent.DataReceived, packet(), undefined, 0, REACTION_TOPIC);
  f.receive(packet(), { identity: 'outsider', name: 'Незнакомый' });
  assert.equal(f.items().length, 0);
});

test('recovers a reaction that arrived before LiveKit identified its sender', t => {
  const f = fixture(t);
  const payload = packet('👏', 'early');
  f.room.remoteParticipants.delete(f.guest.identity);
  f.room.emit(RoomEvent.DataReceived, payload, undefined, 0, REACTION_TOPIC);
  assert.deepEqual(f.items(), []);
  f.room.remoteParticipants.set(f.guest.identity, f.guest);
  f.room.emit(RoomEvent.ParticipantConnected, f.guest);
  const [request, options] = f.publish.mock.calls[0].arguments;
  assert.deepEqual(request, new Uint8Array());
  assert.deepEqual(options, { reliable: true, topic: REACTION_TOPIC + '.ready', destinationIdentities: [f.guest.identity] });
  f.receive(payload);
  f.receive(payload);
  assert.deepEqual(f.items(), [{ id: 'early', emoji: '👏', identity: f.guest.identity, name: f.guest.name }]);
});

test('resends only the current reaction once to each original recipient that requests it', async t => {
  const f = fixture(t);
  const ready = sender => f.receive(new Uint8Array(), sender, REACTION_TOPIC + '.ready');
  await f.connection.send('👍');
  t.mock.timers.tick(1000);
  await f.connection.send('🎯');
  const sent = f.publish.mock.calls[1].arguments[0];
  const late = { identity: 'late', isLocal: false };
  f.room.remoteParticipants.set(late.identity, late);
  ready(late);
  f.room.emit(RoomEvent.DataReceived, new Uint8Array(), undefined, 0, REACTION_TOPIC + '.ready');
  f.receive(new Uint8Array([1]), f.guest, REACTION_TOPIC + '.ready');
  assert.equal(f.publish.mock.callCount(), 2);
  ready(f.guest);
  ready(f.guest);
  assert.equal(f.publish.mock.callCount(), 3);
  assert.deepEqual(f.publish.mock.calls[2].arguments, [sent, {
    reliable: true, topic: REACTION_TOPIC, destinationIdentities: [f.guest.identity],
  }]);
});

test('expires recovery requests and clears pending recovery on disconnect', async t => {
  const f = fixture(t);
  const miss = () => f.room.emit(RoomEvent.DataReceived, packet(), undefined, 0, REACTION_TOPIC);
  const request = () => f.receive(new Uint8Array(), f.guest, REACTION_TOPIC + '.ready');
  f.room.emit(RoomEvent.ParticipantConnected, f.guest);
  assert.equal(f.publish.mock.callCount(), 0);
  await f.connection.send('🔥');
  miss();
  t.mock.timers.tick(REACTION_DURATION);
  f.room.emit(RoomEvent.ParticipantConnected, f.guest);
  request();
  assert.equal(f.publish.mock.callCount(), 1);
  await f.connection.send('🎯');
  miss();
  f.room.state = ConnectionState.Reconnecting;
  f.room.emit(RoomEvent.ConnectionStateChanged, f.room.state);
  f.room.state = ConnectionState.Connected;
  f.room.emit(RoomEvent.ParticipantConnected, f.guest);
  request();
  assert.equal(f.publish.mock.callCount(), 2);
});
test('duplicates do not extend the reaction; a new reaction replaces it for another five seconds', t => {
  const f = fixture(t);
  f.receive(packet());
  t.mock.timers.tick(1000);
  f.receive(packet());
  f.receive(packet('👏', 'reaction-2'));
  assert.equal(f.items().length, 1);
  assert.equal(f.items()[0].emoji, '👏');
  t.mock.timers.tick(REACTION_DURATION - 1);
  assert.equal(f.items().length, 1);
  t.mock.timers.tick(1);
  assert.equal(f.items().length, 0);
});

test('keeps the latest reaction when network delay brings distinct packets close together', t => {
  const f = fixture(t);
  f.receive(packet('👍', 'delayed-first'));
  t.mock.timers.tick(100);
  f.receive(packet('👏', 'latest'));
  assert.equal(f.items()[0].emoji, '👏');
  f.receive(packet('👍', 'delayed-first'));
  assert.equal(f.items()[0].emoji, '👏');
});

test('a slow first publication does not hide the next allowed local reaction', async t => {
  const f = fixture(t);
  let finish;
  f.publish.mock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const first = f.connection.send('👍');
  t.mock.timers.tick(800);
  finish(); await first;
  t.mock.timers.tick(200);
  await f.connection.send('👏');
  assert.equal(f.items()[0].emoji, '👏');
});
test('limits repeated sends and allows retry after a publish failure', async t => {
  const f = fixture(t);
  f.publish.mock.mockImplementationOnce(async () => { throw new Error('offline'); });
  await assert.rejects(f.connection.send('👍'), /Не удалось/);
  assert.equal(f.items().length, 0);
  await f.connection.send('👍');
  await assert.rejects(f.connection.send('👏'), /секунду/);
  t.mock.timers.tick(1000);
  await f.connection.send('👏');
  assert.equal(f.items()[0].emoji, '👏');
});
test('shows received reactions during signal recovery and keeps their expiry after it', async t => {
  const f = fixture(t);
  f.receive(packet('👍', 'before'));
  f.room.state = ConnectionState.SignalReconnecting;
  f.room.emit(RoomEvent.ConnectionStateChanged, f.room.state);
  assert.equal(f.items()[0]?.emoji, '👍');
  await assert.rejects(f.connection.send('👍'), /подключения/);

  const during = packet('🎯', 'during');
  f.receive(during);
  assert.equal(f.items()[0]?.emoji, '🎯');
  t.mock.timers.tick(REACTION_DURATION - 1);
  f.room.state = ConnectionState.Connected;
  f.room.emit(RoomEvent.ConnectionStateChanged, f.room.state);
  f.receive(during);
  t.mock.timers.tick(1);
  assert.deepEqual(f.items(), []);
});

test('disconnect clears reactions and an old send cannot reappear after reconnect', async t => {
  const f = fixture(t);
  f.receive(packet());
  let finish;
  f.publish.mock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const pending = f.connection.send('🔥');
  f.room.state = ConnectionState.Reconnecting; f.room.emit(RoomEvent.ConnectionStateChanged, f.room.state);
  assert.equal(f.items().length, 0);
  await assert.rejects(f.connection.send('👍'), /подключения/);
  f.room.state = ConnectionState.Connected; f.room.emit(RoomEvent.ConnectionStateChanged, f.room.state);
  finish(); await pending;
  assert.equal(f.items().length, 0);
});
test('leaving and unmounting remove reactions, timers and event listeners', t => {
  const f = fixture(t);
  f.receive(packet()); f.room.emit(RoomEvent.ParticipantDisconnected, f.guest);
  assert.equal(f.items().length, 0);
  f.connection.dispose();
  f.receive(packet('🔥', 'after-dispose'));
  t.mock.timers.tick(REACTION_DURATION);
  assert.equal(f.items().length, 0);
  assert.equal(f.room.listenerCount(RoomEvent.DataReceived), 0);
  assert.equal(f.room.listenerCount(RoomEvent.ParticipantConnected), 0);
});
