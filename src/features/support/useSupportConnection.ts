import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

export function useSupportConnection(admin: boolean, token: string | null, onChange: () => void) {
  const callback = useRef(onChange);
  callback.current = onChange;
  const current = useRef<Socket>();
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    setConnected(false);
    if (!token) return;
    const url = new URL(import.meta.env.VITE_API_URL || '/api', window.location.origin);
    const socket = io(url.origin, { path: `${url.pathname.replace(/\/$/, '')}/support/socket.io`,
      transports: ['websocket'], auth: { scope: admin ? 'admin' : 'user', token },
      reconnectionDelay: 1000, reconnectionDelayMax: 10000 });
    current.current = socket;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => callback.current(), 120); };
    socket.on('connect', () => { setConnected(true); refresh(); });
    socket.on('support:ready', refresh);
    socket.on('support:changed', refresh);
    socket.on('disconnect', reason => { setConnected(false); if (reason === 'io server disconnect') refresh(); });
    socket.on('connect_error', () => setConnected(false));
    window.addEventListener('focus', refresh);
    const visible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', visible);
    return () => { clearTimeout(timer); socket.disconnect(); current.current = undefined;
      window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', visible); };
  }, [admin, token]);
  return { connected, reconnect: () => { current.current?.connect(); callback.current(); } };
}
