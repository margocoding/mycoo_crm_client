import { api } from '@/api/base.api';
import { adminApi } from '@/api/partner.api';

export type TicketStatus = 'OPEN' | 'WAITING_USER' | 'CLOSED';
export type TicketCategory = 'GENERAL' | 'BILLING' | 'MEETINGS' | 'TECHNICAL';
export interface Ticket {
  id: string; number: number; subject: string; category: TicketCategory; status: TicketStatus;
  userUnread: boolean; adminUnread: boolean; lastMessageId: string | null; createdAt: string; updatedAt: string;
  user?: { email: string; name: string | null };
}
export interface TicketMessage {
  id: string; body: string; fromSupport: boolean; createdAt: string; emailStatus?: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
}
export interface TicketDetail { ticket: Ticket; messages: TicketMessage[]; before: string | null; }
export interface TicketList { items: Ticket[]; total: number; page: number; pages: number; }
export const statusLabels: Record<TicketStatus, string> = { OPEN: 'Открыто', WAITING_USER: 'Есть ответ', CLOSED: 'Закрыто' };
export const categoryLabels: Record<TicketCategory, string> = { GENERAL: 'Общий вопрос', BILLING: 'Подписка и оплата', MEETINGS: 'Встречи', TECHNICAL: 'Техническая проблема' };

export function supportApi(admin: boolean) {
  const client = admin ? adminApi : api;
  const root = admin ? '/support/admin/tickets' : '/support/tickets';
  return {
    list: (status: TicketStatus | '', page: number, signal?: AbortSignal) => client.get<TicketList>(root, { params: { page, ...(status ? { status } : {}) }, signal }).then(r => r.data),
    detail: (id: string, before?: string, signal?: AbortSignal) => client.get<TicketDetail>(`${root}/${encodeURIComponent(id)}`, { params: { before }, signal }).then(r => r.data),
    create: (input: { subject: string; category: TicketCategory; body: string; requestId: string }) => client.post<TicketDetail>(root, input).then(r => r.data),
    reply: (id: string, body: string, requestId: string) => client.post<TicketDetail>(`${root}/${encodeURIComponent(id)}/messages`, { body, requestId }).then(r => r.data),
    status: (id: string, status: TicketStatus) => client.post<TicketDetail>(`${root}/${encodeURIComponent(id)}/status`, { status }).then(r => r.data),
    read: (id: string, messageId: string) => client.post(`${root}/${encodeURIComponent(id)}/read`, { messageId }),
    retryEmail: (id: string, messageId: string) => client.post(`${root}/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/retry-email`),
  };
}
