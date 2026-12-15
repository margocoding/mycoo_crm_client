import { Component, Suspense, useEffect, type ReactNode } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import SessionBootstrap from "./components/layout/SessionBootstrap";
import { useModalRouter } from "./hooks/useModalRouter";
import { captureReferral } from './lib/referral';
import {
  AIChatPage, AuthOverlay, CallsPage, DashboardLayout, DashboardPage, DiagnosticsOverlay, GuestMeetingPage,
  InvitationPage, LegalPage, NotificationsPage, OAuthCallbackPage, OnboardingOverlay, PartnerApp, ProtectedRoute,
  SharedMeetingRecordingPage, SubscriptionModal, SubscriptionPage, SupportPage, TasksPage, TeamPage,
} from "./routes";

/** Фон на время загрузки чанка страницы — совпадает с фоном приложения. */
const pageFallback = <div className="min-h-screen bg-void" />;
const Page = ({ children }: { children: ReactNode }) => <Suspense fallback={pageFallback}>{children}</Suspense>;
/** Модальное окно не смогло загрузиться — страница продолжает работать без него. */
class OverlayBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}
const Overlay = ({ children }: { children: ReactNode }) => <OverlayBoundary><Suspense fallback={null}>{children}</Suspense></OverlayBoundary>;

export default function App() {
  const { state, closeModal } = useModalRouter();
  const location = useLocation();
  useEffect(() => { captureReferral(location.search); }, [location.search]);
  if (location.pathname.startsWith('/legal/')) return <Suspense fallback={<p role="status" className="p-6 text-fog">Загружаем документ…</p>}><LegalPage /></Suspense>;
  if (location.pathname === '/auth/oauth/callback') return <Page><OAuthCallbackPage /></Page>;
  if (location.pathname.startsWith('/meetings/recordings/')) {
    return <Page><Routes><Route path="/meetings/recordings/:token" element={<SharedMeetingRecordingPage />} /></Routes></Page>;
  }
  if (location.pathname === '/partner' || location.pathname.startsWith('/partner/') || location.pathname === '/admin' || location.pathname.startsWith('/admin/')) {
    return <Suspense fallback={<div className="min-h-screen bg-void p-8 text-fog" role="status">Загружаем страницу…</div>}><PartnerApp /></Suspense>;
  }
  if (location.pathname.startsWith("/meetings/join/")) {
    return <Page><Routes><Route path="/meetings/join/:token" element={<GuestMeetingPage />} /></Routes></Page>;
  }
  if (import.meta.env.DEV && location.pathname === "/preview/meetings") {
    return (
      <main className="min-h-screen bg-void px-4 py-6 md:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
            <span className="font-display text-sm font-bold tracking-widest text-snow">
              MYCOO <span className="ml-3 text-fog">/ ВСТРЕЧИ</span>
            </span>
            <span className="text-xs text-fog">Локальный просмотр</span>
          </div>
          <Page><CallsPage preview /></Page>
        </div>
      </main>
    );
  }
  return (
    <div>
      <SessionBootstrap />
      <Overlay><SubscriptionModal isOpen={state.modal === "subscription"} onClose={closeModal} /></Overlay>
      <Overlay><AuthOverlay /></Overlay>
      <Overlay><OnboardingOverlay /></Overlay>
      <Overlay><DiagnosticsOverlay /></Overlay>
      <Page><Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/support/:ticketId?" element={<Suspense fallback={<p role="status" className="p-6 text-fog">Загружаем поддержку…</p>}><SupportPage /></Suspense>} />
        <Route path="/invite/:token" element={<InvitationPage />} />
        <Route path="/dashboard/notifications" element={
          <ProtectedRoute><DashboardLayout><NotificationsPage /></DashboardLayout></ProtectedRoute>
        } />
        <Route path="/dashboard/team/:departmentId?" element={
          <ProtectedRoute><DashboardLayout><TeamPage /></DashboardLayout></ProtectedRoute>
        } />
        <Route
          path="/dashboard/main"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <DashboardPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/tasks/:departmentId?"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <TasksPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/ai"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <AIChatPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/calls"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <CallsPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
      </Routes></Page>
    </div>
  );
}
