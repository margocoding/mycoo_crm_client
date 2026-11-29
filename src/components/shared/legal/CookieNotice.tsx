import { useState } from 'react';

const key = 'mycoo:cookie-notice:v1';
export default function CookieNotice() {
  const [visible, setVisible] = useState(() => {
    try { return localStorage.getItem(key) !== 'accepted'; } catch { return true; }
  });
  if (!visible) return null;
  function accept() {
    try { localStorage.setItem(key, 'accepted'); } catch { /* The notice still closes for this visit. */ }
    setVisible(false);
  }
  return <section aria-label="Уведомление о файлах cookie" className="fixed inset-x-0 bottom-0 z-[120] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-5">
    <div className="mx-auto flex max-w-4xl flex-col gap-4 rounded-xl border border-line bg-[#0b1426] p-4 text-mist shadow-2xl sm:flex-row sm:items-center sm:px-5">
      <p className="min-w-0 flex-1 text-[13px] leading-relaxed">MyCOO использует файлы cookie и локальное хранилище, чтобы сохранять вход и настройки сайта. Подробнее — в <a href="/legal/privacy#cookies" target="_blank" rel="noopener noreferrer" className="text-flux underline underline-offset-4">политике конфиденциальности</a>.</p>
      <button type="button" onClick={accept} className="min-h-11 shrink-0 rounded-lg bg-flux px-8 py-2.5 text-sm font-semibold text-void transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-flux">ОК</button>
    </div>
  </section>;
}
