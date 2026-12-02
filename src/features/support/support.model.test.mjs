import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeTicketDetail } from './support.model.ts';

const page = (start, end, before, ticketId = 'ticket') => ({
  ticket: { id: ticketId }, before,
  messages: Array.from({ length: end - start + 1 }, (_, index) => {
    const number = start + index;
    return { id: String(number).padStart(3, '0'), createdAt: new Date(number * 1000).toISOString(), body: `Message ${number}` };
  }),
});

test('live replies preserve loaded history and update delivery status without duplicates', () => {
  const current = page(1, 50, null), latest = page(26, 75, '026');
  latest.messages[0].emailStatus = 'SENT';
  const result = mergeTicketDetail(current, latest);
  assert.deepEqual(result.messages.map(message => message.id), page(1, 75, null).messages.map(message => message.id));
  assert.equal(result.messages[25].emailStatus, 'SENT');
  assert.equal(result.before, null);
});

test('reconnect after more than one page of missed replies preserves a cursor to the gap', () => {
  const result = mergeTicketDetail(page(1, 50, null), page(101, 150, '101'));
  assert.equal(result.messages[0].id, '101');
  assert.equal(result.messages.length, 50);
  assert.equal(result.before, '101');
});

test('opening another ticket never carries over the previous conversation', () => {
  const latest = page(1, 3, null, 'other-ticket');
  assert.equal(mergeTicketDetail(page(1, 50, null), latest), latest);
});
