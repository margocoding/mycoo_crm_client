import { lazyNamed, lazyPage } from "./lib/lazy-page";

/* Страницы и оверлеи загружаются отдельными чанками: лендинг не тянет код кабинета. */

export const LegalPage = lazyPage(() => import("./pages/LegalPage"));
export const SupportPage = lazyPage(() => import("./pages/SupportPage"));
export const PartnerApp = lazyPage(() => import("./features/partner/PartnerApp"));
export const OAuthCallbackPage = lazyPage(() => import("./pages/OAuthCallbackPage"));
export const SharedMeetingRecordingPage = lazyPage(() => import("./pages/SharedMeetingRecordingPage"));
export const GuestMeetingPage = lazyPage(() => import("./pages/GuestMeetingPage"));
export const InvitationPage = lazyPage(() => import("./pages/InvitationPage"));
export const SubscriptionPage = lazyPage(() => import("./pages/SubscriptionPage"));

export const ProtectedRoute = lazyPage(() => import("./components/layout/ProtectedRoute"));
export const DashboardLayout = lazyPage(() => import("./components/layout/DashboardLayout"));
export const DashboardPage = lazyPage(() => import("./pages/DashboardPage"));
export const TasksPage = lazyPage(() => import("./pages/TasksPage"));
export const AIChatPage = lazyPage(() => import("./components/shared/dashboard/ai/AIChatPage"));
export const CallsPage = lazyPage(() => import("./pages/CallsPage"));
export const TeamPage = lazyPage(() => import("./pages/TeamPage"));
export const NotificationsPage = lazyPage(() => import("./pages/NotificationsPage"));

export const AuthOverlay = lazyNamed(() => import("./components/shared/auth/register/AuthOverlay"), "AuthOverlay");
export const OnboardingOverlay = lazyNamed(() => import("./components/shared/auth/register/Onboarding/Onboarding"), "OnboardingOverlay");
export const DiagnosticsOverlay = lazyNamed(() => import("./components/shared/auth/register/Diagnostics"), "DiagnosticsOverlay");
export const SubscriptionModal = lazyPage(() => import("./components/ui/SubscriptionModal"));
/** Текст оферты (модальное окно в подвале лендинга). */
export const PublicOfferContent = lazyNamed(() => import("./components/shared/landing/PublicOfferContent"), "PublicOfferContent");

type Preloadable = { preload: () => Promise<unknown> };

const overlays: Preloadable[] = [AuthOverlay, OnboardingOverlay, DiagnosticsOverlay, SubscriptionModal, PublicOfferContent];
const dashboardShell: Preloadable[] = [ProtectedRoute, DashboardLayout];

const MODAL_PARAMS = ["auth", "onboarding", "diagnostics", "subscription"];

/** Есть ли в адресе параметры, открывающие модальное окно. */
export function hasModalParams(search: string) {
  const params = new URLSearchParams(search);
  return MODAL_PARAMS.some((key) => params.has(key));
}

/** Чанки, без которых маршрут не может отрисоваться. */
function routeModules(pathname: string): Preloadable[] {
  if (pathname.startsWith("/legal/")) return [LegalPage];
  if (pathname === "/auth/oauth/callback") return [OAuthCallbackPage];
  if (pathname.startsWith("/meetings/recordings/")) return [SharedMeetingRecordingPage];
  if (pathname === "/partner" || pathname.startsWith("/partner/") || pathname === "/admin" || pathname.startsWith("/admin/")) return [PartnerApp];
  if (pathname.startsWith("/meetings/join/")) return [GuestMeetingPage];
  if (import.meta.env.DEV && pathname === "/preview/meetings") return [CallsPage];
  if (pathname === "/subscription") return [SubscriptionPage];
  if (pathname === "/support" || pathname.startsWith("/support/")) return [SupportPage];
  if (pathname.startsWith("/invite/")) return [InvitationPage];
  if (pathname === "/dashboard/main") return [...dashboardShell, DashboardPage];
  if (pathname.startsWith("/dashboard/tasks")) return [...dashboardShell, TasksPage];
  if (pathname === "/dashboard/ai") return [...dashboardShell, AIChatPage];
  if (pathname === "/dashboard/calls") return [...dashboardShell, CallsPage];
  if (pathname.startsWith("/dashboard/team")) return [...dashboardShell, TeamPage];
  if (pathname === "/dashboard/notifications") return [...dashboardShell, NotificationsPage];
  return [];
}

/** Использует ли маршрут общий каркас приложения с оверлеями авторизации. */
export function usesAppShell(pathname: string) {
  return !(
    pathname.startsWith("/legal/") ||
    pathname === "/auth/oauth/callback" ||
    pathname.startsWith("/meetings/") ||
    pathname === "/partner" || pathname.startsWith("/partner/") ||
    pathname === "/admin" || pathname.startsWith("/admin/") ||
    (import.meta.env.DEV && pathname === "/preview/meetings")
  );
}

/**
 * Загружает всё, что нужно для первой отрисовки адреса.
 * withOverlays — дождаться и модальных окон (нужно для серверного рендера и открытых модалок).
 */
export function preloadRoute(pathname: string, withOverlays: boolean) {
  const modules = routeModules(pathname);
  if (withOverlays && usesAppShell(pathname)) modules.push(...overlays);
  return Promise.all(modules.map((module) => module.preload()));
}

/** Фоновая загрузка оверлеев — кнопка «Запустить MyCOO» откроет их без задержки. */
export function preloadOverlays() {
  return Promise.all(overlays.map((module) => module.preload()));
}

/** Фоновая загрузка каркаса кабинета, пока браузер простаивает. */
export function preloadDashboard() {
  return Promise.all([...dashboardShell, DashboardPage as Preloadable].map((module) => module.preload()));
}
