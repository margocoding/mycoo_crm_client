import { ReactNode, useState } from 'react';
import {
  LuGlobe,
  LuLayoutDashboard,
  LuListChecks,
  LuMenu,
  LuBot,
  LuCreditCard,
  LuCalendar,
  LuBell,
  LuLogOut,
  LuBuilding2,
  LuLifeBuoy,
  LuUsers
} from 'react-icons/lu';
import { NavLink, useNavigate } from 'react-router-dom';
import { Logo } from '../icons';
import { useLaunch, useLaunchStore } from '@/store/launch.store';
import { useAuthStore } from '@/store/auth.store';
import { TeamProvider, useTeam } from '@/components/shared/team/TeamProvider';
import { NotificationsProvider, useNotifications } from '@/components/shared/notifications/NotificationsProvider';
import DashboardBackground from './DashboardBackground';
import WorkspaceExitModal from '@/components/shared/WorkspaceExitModal';

interface SidebarProps {
  children: ReactNode;
}

const navItems = [
  { id: 'dashboard', label: 'Дашборд', icon: LuLayoutDashboard, path: '/dashboard/main' },
  { id: 'tasks', label: 'Задачи', icon: LuListChecks, path: '/dashboard/tasks' },
  { id: 'notifications', label: 'Уведомления', icon: LuBell, path: '/dashboard/notifications' },
  { id: 'calls', label: 'Встречи', icon: LuCalendar, path: '/dashboard/calls' },
  { id: 'ai', label: 'AI COO', icon: LuBot, path: '/dashboard/ai' },
  { id: 'team', label: 'Команда', icon: LuUsers, path: '/dashboard/team' },
  { id: 'support', label: 'Поддержка', icon: LuLifeBuoy, path: '/support' }
];

export default function DashboardLayout({ children }: SidebarProps) {
  const workspace = useLaunchStore((s) => s.workspace);
  const user = useAuthStore((s) => s.user);
  if (!workspace || !user) return null;
  return <TeamProvider key={workspace.id + ':' + user.id} workspaceId={workspace.id}>
    <NotificationsProvider workspaceId={workspace.id}><DashboardShell>{children}</DashboardShell></NotificationsProvider>
  </TeamProvider>;
}

function DashboardShell({ children }: SidebarProps) {
  const { exitToSite, openSubscription, workspace, resetDemo } = useLaunch();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { data } = useTeam();
  const { data: notifications } = useNotifications();
  const displayName = user?.name || (workspace?.ownerId === user?.id ? workspace?.ownerName : null) || user?.email || 'Пользователь';
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [exitWorkspace, setExitWorkspace] = useState(false);
  const isOwner = workspace?.ownerId === user?.id;

  return (
    <div className="relative isolate min-h-screen font-body text-mist">
      <DashboardBackground />
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-void/80 backdrop-blur-sm lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-50 flex h-dvh w-64 flex-col glass border-r border-line/50 transform transition-transform duration-300 lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line/40 px-5">
          <Logo className="h-7 w-7 shrink-0" />
          <span className="font-display text-[14px] font-bold tracking-[0.22em] text-snow">MYCOO</span>
        </div>

        <nav className="my-4 min-h-0 flex-1 overflow-y-auto px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                onClick={() => setIsSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-flux/10 text-snow border border-flux/20'
                      : 'text-fog/70 hover:text-mist hover:bg-hull/40'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                {item.label}
                {item.id === 'notifications' && Boolean(notifications?.unreadCount) && <span
                  aria-label={`Непрочитанных: ${notifications?.unreadCount}`}
                  className="ml-auto rounded-full bg-flux/15 px-2 py-0.5 text-[10px] text-flux">{Math.min(notifications!.unreadCount, 99)}{notifications!.unreadCount > 99 ? '+' : ''}</span>}
              </NavLink>
            );
          })}
          {data?.departments.map((department) => <NavLink key={department.id}
            to={'/dashboard/team/' + department.id} onClick={() => setIsSidebarOpen(false)}
            className={({ isActive }) => 'ml-5 block truncate rounded-md border-l px-4 py-2 text-xs ' +
              (isActive ? 'border-flux text-flux bg-flux/5' : 'border-line text-fog/70 hover:text-snow')}>
            {department.name}
          </NavLink>)}
        </nav>

        <div className="shrink-0 p-3 border-t border-line/40 space-y-1">
          <button
            onClick={openSubscription}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-flux/80 hover:text-flux hover:bg-flux/10 transition-all border border-flux/20"
          >
            <LuCreditCard className="w-5 h-5 shrink-0" />
            Подписка
          </button>
          <button onClick={() => { setIsSidebarOpen(false); setExitWorkspace(true); }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs text-fog/70 transition-colors hover:bg-crit/5 hover:text-crit">
            <LuBuilding2 className="h-4 w-4 shrink-0" />{isOwner ? 'Удалить компанию' : 'Выйти из компании'}
          </button>
          <button onClick={resetDemo} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs text-fog/70 transition-colors hover:bg-hull/40 hover:text-snow">
            <LuLogOut className="h-4 w-4 shrink-0" />Выйти из аккаунта
          </button>
          
          <button
            onClick={exitToSite}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-fog/70 hover:text-mist hover:bg-hull/40 transition-all"
          >
            <LuGlobe className="w-5 h-5 shrink-0" />
            На сайт
          </button>
          
          <div className="flex items-center gap-3 rounded-lg bg-hull/30 px-3 py-2.5 mt-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-flux to-ion flex items-center justify-center text-xs font-bold text-void">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-snow truncate">{displayName}</p>
              <p className="mono-label text-[9px] text-fog/50">{workspace?.subscription?.planName || (workspace?.subscription?.status === 'PAID' ? 'Подписка' : 'Пробный период')}</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line/40 bg-void/80 px-4 backdrop-blur-md lg:hidden">
          <button
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Открыть меню"
            aria-expanded={isSidebarOpen}
            className="p-2 text-fog/70 hover:text-snow transition-colors"
          >
            <LuMenu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2">
            <Logo className="h-6 w-6" />
            <span className="font-display text-sm font-bold tracking-wider text-snow">MYCOO</span>
          </div>
          <button onClick={resetDemo} aria-label="Выйти из аккаунта" title="Выйти из аккаунта" className="rounded-md p-2.5 text-fog transition-colors hover:bg-hull/40 hover:text-snow">
            <LuLogOut className="h-5 w-5" />
          </button>
        </header>

        <main className="min-w-0 p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
      </div>
      {exitWorkspace && workspace && <WorkspaceExitModal workspace={{ id: workspace.id, company: workspace.company ?? null, isOwner }}
        onClose={() => setExitWorkspace(false)} onComplete={() => { navigate('/', { replace: true }); }} />}
    </div>
  );
}
