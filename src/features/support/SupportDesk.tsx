import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, MessageSquare, Plus, Send } from 'lucide-react';
import { errorMessage } from '@/api/base.api';
import { getAdminToken } from '@/api/partner.api';
import { useAuthStore } from '@/store/auth.store';
import { categoryLabels, statusLabels, supportApi, type TicketCategory, type TicketDetail, type TicketList, type TicketStatus } from './support.api';
import { useSupportConnection } from './useSupportConnection';
import { mergeTicketDetail } from './support.model';
import './support.css';

const date = (value: string) => new Date(value).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const badge = (status: TicketStatus) => <span className={`support-badge support-${status.toLowerCase()}`}>{statusLabels[status]}</span>;

export default function SupportDesk({ admin = false }: { admin?: boolean }) {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const root = admin ? '/admin/support' : '/support';
  const client = useMemo(() => supportApi(admin), [admin]);
  const session = useAuthStore(s => s.accessToken);
  const token = admin ? getAdminToken() : session;
  const [list, setList] = useState<TicketList>();
  const [detail, setDetail] = useState<TicketDetail>();
  const [filter, setFilter] = useState<TicketStatus | ''>('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('GENERAL');
  const [description, setDescription] = useState('');
  const [reply, setReply] = useState('');
  const [pending, setPending] = useState(false);
  const [olderPending, setOlderPending] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [detailError, setDetailError] = useState('');
  const busy = useRef(false);
  const operation = useRef({ fingerprint: '', key: '' });
  const selected = useRef(ticketId);
  const messageList = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  selected.current = ticketId;
  const refresh = () => setRevision(v => v + 1);
  const connection = useSupportConnection(admin, token, refresh);
  const requestId = (fingerprint: string) => {
    if (operation.current.fingerprint !== fingerprint) operation.current = { fingerprint, key: crypto.randomUUID() };
    return operation.current.key;
  };
  useEffect(() => {
    const abort = new AbortController();
    setListError('');
    client.list(filter, page, abort.signal).then(result => {
      if (abort.signal.aborted) return;
      if (page > result.pages) setPage(result.pages);
      else setList(result);
    })
      .catch(cause => { if (!abort.signal.aborted) setListError(errorMessage(cause)); });
    return () => abort.abort();
  }, [client, filter, page, revision]);
  useEffect(() => { setDetail(undefined); setReply(''); setError(''); setDetailError(''); followLatest.current = true; }, [ticketId]);
  useEffect(() => {
    const element = messageList.current;
    if (element && followLatest.current) element.scrollTop = element.scrollHeight;
  }, [detail]);
  useEffect(() => {
    if (!ticketId) return;
    const abort = new AbortController();
    client.detail(ticketId, undefined, abort.signal).then(result => {
      if (abort.signal.aborted) return;
      setDetailError('');
      setDetail(current => mergeTicketDetail(current, result));
      if (result.ticket.lastMessageId) void client.read(ticketId, result.ticket.lastMessageId).then(() => {
        if (!abort.signal.aborted) setList(previous => previous && ({ ...previous, items: previous.items.map(item => item.id === ticketId && item.lastMessageId === result.ticket.lastMessageId ? { ...item, [admin ? 'adminUnread' : 'userUnread']: false } : item) }));
      }).catch(() => { /* An unread badge can safely remain until the next successful read. */ });
    }).catch(cause => { if (!abort.signal.aborted) setDetailError(errorMessage(cause)); });
    return () => abort.abort();
  }, [ticketId, client, revision, admin]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    const target = ticketId;
    const body = target ? reply.trim() : description.trim();
    if (!body || (!target && subject.trim().length < 3)) return;
    busy.current = true; setPending(true); setError('');
    try {
      const key = requestId(JSON.stringify([target, subject.trim(), category, body]));
      const result = target ? await client.reply(target, body, key) : await client.create({ subject: subject.trim(), category, body, requestId: key });
      operation.current = { fingerprint: '', key: '' };
      if (target === selected.current) { followLatest.current = true; setDetail(result); setReply(''); }
      if (!target) { setDescription(''); setSubject(''); setCreating(false); navigate(`${root}/${result.ticket.id}`); }
      refresh();
    } catch (cause) { if (target === selected.current) setError(errorMessage(cause)); }
    finally { busy.current = false; setPending(false); }
  }
  async function changeStatus(status: TicketStatus) {
    if (!ticketId || busy.current) return;
    busy.current = true; setPending(true); setError('');
    const target = ticketId;
    try { const result = await client.status(target, status); if (selected.current === target) setDetail(result); refresh(); }
    catch (cause) { if (selected.current === target) setError(errorMessage(cause)); }
    finally { busy.current = false; setPending(false); }
  }
  async function loadOlder() {
    if (!detail?.before || !ticketId || olderPending) return;
    const target = ticketId; setOlderPending(true);
    try {
      const result = await client.detail(target, detail.before);
      if (selected.current === target) {
        followLatest.current = false;
        setDetail(current => current && ({ ...current, before: result.before,
          messages: [...result.messages, ...current.messages.filter(message => !result.messages.some(old => old.id === message.id))] }));
      }
    } catch (cause) { if (selected.current === target) setError(errorMessage(cause)); }
    finally { setOlderPending(false); }
  }
  return <section className="support-ui">
    <header className="support-heading">
      <div><p className="support-eyebrow">MYCOO · ПОМОЩЬ</p><h1>{admin ? 'Обращения пользователей' : 'Поддержка'}</h1>
        <p>{admin ? 'Отвечайте на вопросы и следите за открытыми обращениями.' : 'Опишите вопрос. Ответ появится здесь и придёт на вашу почту.'}</p></div>
      {!admin && <button className="support-btn support-primary" onClick={() => { navigate(root); setCreating(true); setError(''); }}><Plus size={18} />Новое обращение</button>}
    </header>
    <div className="support-connection"><span className={connection.connected ? 'support-online' : ''} aria-hidden="true" />
      <span role="status">{connection.connected ? 'Обновляется автоматически' : 'Нет подключения к обновлениям'}</span>
      <button onClick={connection.reconnect}>{connection.connected ? 'Обновить' : 'Переподключиться'}</button></div>
    <div className={`support-workspace ${ticketId || creating ? 'support-selected' : ''}`}>
      <aside className="support-inbox" aria-label="Список обращений">
        <div className="support-inbox-top"><h2>{admin ? 'Все обращения' : 'Мои обращения'} {list && <span>{list.total}</span>}</h2>
          <label className="support-sr-only" htmlFor="support-filter">Статус обращения</label>
          <select id="support-filter" value={filter} onChange={event => { setFilter(event.target.value as TicketStatus | ''); setPage(1); }}>
            <option value="">Все статусы</option>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></div>
        {listError ? <div className="support-empty"><p role="alert">{listError}</p><button className="support-btn" onClick={refresh}>Повторить</button></div>
          : !list ? <p className="support-empty" role="status">Загружаем обращения…</p>
          : !list.items.length ? <div className="support-empty"><MessageSquare size={25} /><h3>{filter ? 'Нет обращений с таким статусом' : 'Обращений пока нет'}</h3><p>{admin ? 'Здесь появятся вопросы пользователей.' : 'Создайте обращение, и мы поможем разобраться.'}</p></div>
          : <ul className="support-ticket-list">{list.items.map(ticket => <li key={ticket.id}><Link to={`${root}/${ticket.id}`} onClick={() => setCreating(false)} aria-current={ticket.id === ticketId ? 'page' : undefined}>
            <div className="support-ticket-meta"><span>№{ticket.number}</span><time dateTime={ticket.updatedAt}>{date(ticket.updatedAt)}</time></div>
            <h3>{ticket.subject}{(admin ? ticket.adminUnread : ticket.userUnread) && <span className="support-unread" aria-label="Непрочитанное" />}</h3>
            {admin && <p className="support-author-preview">{ticket.user?.name || ticket.user?.email}</p>}
            {badge(ticket.status)}
          </Link></li>)}</ul>}
        {list && list.pages > 1 && <nav className="support-pagination" aria-label="Страницы обращений"><button disabled={page === 1} onClick={() => setPage(v => v - 1)}>Назад</button><span>{page} / {list.pages}</span><button disabled={page >= list.pages} onClick={() => setPage(v => v + 1)}>Далее</button></nav>}
      </aside>
      <div className="support-conversation">
        {(ticketId || creating) && <Link className="support-back" to={root} onClick={() => setCreating(false)}><ArrowLeft size={16} />Все обращения</Link>}
        {(error || detailError) && <div className="support-error" role="alert">{error || detailError}<button onClick={() => { setError(''); setDetailError(''); refresh(); }}>Обновить</button></div>}
        {!ticketId && creating && !admin ? <form className="support-create" onSubmit={submit}>
          <h2>Новое обращение</h2><p>Расскажите, что произошло и с чем нужна помощь.</p>
          <label>Тема<input autoFocus required minLength={3} maxLength={160} value={subject} onChange={e => setSubject(e.target.value)} disabled={pending} placeholder="Например, не получается подключиться к встрече" /></label>
          <label>Категория<select value={category} onChange={e => setCategory(e.target.value as TicketCategory)} disabled={pending}>{Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Сообщение<textarea required maxLength={10000} rows={7} value={description} onChange={e => setDescription(e.target.value)} disabled={pending} placeholder="Что вы пытались сделать? Что увидели вместо ожидаемого результата?" /></label>
          <p className="support-hint">Не отправляйте пароли, коды входа и данные банковских карт.</p>
          <div className="support-form-actions"><button type="button" className="support-btn" onClick={() => setCreating(false)} disabled={pending}>Отмена</button><button className="support-btn support-primary" disabled={pending || !description.trim() || subject.trim().length < 3}>{pending ? 'Отправляем…' : 'Отправить обращение'}<ArrowUpRight size={17} /></button></div>
        </form> : ticketId ? detail ? <>
          <header className="support-thread-heading"><div><p className="support-ticket-meta">Обращение №{detail.ticket.number} · {categoryLabels[detail.ticket.category]}</p><h2>{detail.ticket.subject}</h2>
            {admin && <p className="support-contact">{detail.ticket.user?.name} · {detail.ticket.user?.email}</p>}<div className="support-thread-status">{badge(detail.ticket.status)}<time dateTime={detail.ticket.createdAt}>Создано {date(detail.ticket.createdAt)}</time></div></div>
            <button className="support-btn" disabled={pending} onClick={() => void changeStatus(detail.ticket.status === 'CLOSED' ? 'OPEN' : 'CLOSED')}>{detail.ticket.status === 'CLOSED' ? 'Открыть снова' : 'Закрыть обращение'}</button></header>
          <div className="support-messages" ref={messageList} aria-label="Переписка" onScroll={event => {
            const element = event.currentTarget;
            followLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 60;
          }}>
            {detail.before && <button className="support-load-older" disabled={olderPending} onClick={() => void loadOlder()}>{olderPending ? 'Загружаем…' : 'Предыдущие сообщения'}</button>}
            {detail.messages.map(message => <article key={message.id} className={`support-message ${message.fromSupport ? 'support-answer' : ''}`}>
              <header><strong>{message.fromSupport ? 'Поддержка MyCOO' : admin ? detail.ticket.user?.name || 'Пользователь' : 'Вы'}</strong><time dateTime={message.createdAt}>{date(message.createdAt)}</time></header>
              <p>{message.body}</p>
              {admin && message.fromSupport && <div className="support-email-status">{message.emailStatus === 'SENT' ? 'Письмо отправлено' : message.emailStatus === 'FAILED' ? <><span>Письмо не отправлено</span><button disabled={pending} onClick={() => { void client.retryEmail(ticketId, message.id).then(refresh).catch(cause => setError(errorMessage(cause))); }}>Повторить отправку</button></> : 'Письмо в очереди'}</div>}
            </article>)}
          </div>
          {detail.ticket.status === 'CLOSED' ? <div className="support-closed"><p>Обращение закрыто. Если вопрос остался, откройте его снова.</p></div>
            : <form className="support-reply" onSubmit={submit}><label htmlFor="support-reply">{admin ? 'Ответ пользователю' : 'Ваше сообщение'}</label><textarea id="support-reply" required maxLength={10000} rows={4} value={reply} onChange={e => setReply(e.target.value)} disabled={pending} placeholder={admin ? 'Напишите ответ — он также придёт пользователю на почту' : 'Добавьте подробности или задайте вопрос'} />
              <div className="support-form-actions"><span className="support-hint">{reply.length.toLocaleString('ru-RU')} / 10 000</span><button className="support-btn support-primary" disabled={pending || !reply.trim()}>{pending ? 'Отправляем…' : 'Отправить'}<Send size={16} /></button></div>
            </form>}
        </> : !error && !detailError && <p className="support-empty" role="status">Загружаем переписку…</p>
          : <div className="support-welcome"><MessageSquare size={34} /><h2>{admin ? 'Выберите обращение' : 'Чем можем помочь?'}</h2><p>{admin ? 'Переписка откроется здесь. Ответ будет отправлен и на почту пользователя.' : 'Выберите вопрос из списка или создайте новое обращение.'}</p>{!admin && <button className="support-btn support-primary" onClick={() => setCreating(true)}>Написать в поддержку</button>}</div>}
      </div>
    </div>
  </section>;
}
