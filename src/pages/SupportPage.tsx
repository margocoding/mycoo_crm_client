import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/icons';
import DashboardBackground from '@/components/layout/DashboardBackground';
import { useAuthStore } from '@/store/auth.store';
import { useModalRouter } from '@/hooks/useModalRouter';
import SupportDesk from '@/features/support/SupportDesk';

export default function SupportPage() {
  const { user, isLoading } = useAuthStore();
  const { state, openModal, closeModal } = useModalRouter();
  useEffect(() => {
    if (user && state.modal === 'auth' && state.authStep === 'complete') closeModal();
  }, [user, state.modal, state.authStep, closeModal]);
  return <main className="relative isolate min-h-screen px-4 py-6 text-mist sm:px-7">
    <DashboardBackground />
    <div className="mx-auto max-w-[1280px]">
      <header className="mb-9 flex flex-wrap items-center justify-between gap-5 border-b border-line pb-5">
        <Link to="/" className="inline-flex items-center gap-3"><Logo className="h-8 w-8" /><span className="font-display text-sm font-bold tracking-widest">MYCOO</span></Link>
        <Link to="/dashboard/main" className="text-sm text-flux">Вернуться в кабинет</Link>
      </header>
      {isLoading ? <p role="status">Проверяем вход…</p> : user ? <SupportDesk key={user.id} />
        : <section className="glass mx-auto max-w-md rounded-xl border border-line p-7"><h1 className="font-display text-2xl font-bold">Поддержка MyCOO</h1><p className="my-5 text-sm leading-relaxed text-fog">Войдите в аккаунт, чтобы создать обращение и видеть ответы поддержки. Подписка для этого не нужна.</p><button className="min-h-11 rounded-lg bg-flux px-6 py-3 text-sm font-semibold text-void" onClick={() => openModal('auth', { step: 'email' })}>Войти в аккаунт</button></section>}
    </div>
  </main>;
}
