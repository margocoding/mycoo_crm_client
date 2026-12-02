import type { TicketDetail } from './support.api';

export function mergeTicketDetail(current: TicketDetail | undefined, latest: TicketDetail): TicketDetail {
  if (!current || current.ticket.id !== latest.ticket.id) return latest;
  const incoming = new Set(latest.messages.map(message => message.id));
  // After a long disconnect, start at the latest page so skipped messages remain reachable.
  if (!current.messages.some(message => incoming.has(message.id))) return latest;
  const first = latest.messages[0];
  const earlier = current.messages.filter(message => !incoming.has(message.id)
    && (message.createdAt < first.createdAt || (message.createdAt === first.createdAt && message.id < first.id)));
  return earlier.length ? { ...latest, messages: [...earlier, ...latest.messages], before: current.before } : latest;
}
