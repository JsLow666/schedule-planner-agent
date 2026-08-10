import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useMeetingStore } from './store/meetingStore';
import { usersApi, meetingsApi } from './api/client';

import LoginPage from './pages/LoginPage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import DashboardPage from './pages/DashboardPage';
import CalendarPage from './pages/CalendarPage';
import MeetingsPage from './pages/MeetingsPage';
import TeamPage from './pages/TeamPage';
import SettingsPage from './pages/SettingsPage';
import Layout from './components/Layout';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

function AppRoutes() {
  const { isAuthenticated, user, setAuth, token } = useAuthStore();
  const { setNotifications, setTeamMembers, addNotification, setWsConnected } = useMeetingStore();

  // Restore session & load initial data
  useEffect(() => {
    if (isAuthenticated && token) {
      usersApi.getNotifications(30).then((r) => setNotifications(r.data)).catch(() => {});
      meetingsApi.getTeamMembers().then((r) => setTeamMembers(r.data)).catch(() => {});
    }
  }, [isAuthenticated]);

  // WebSocket connection
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const wsUrl = `ws://localhost:8000/ws/${user.id}`;
    let ws: WebSocket;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let pingInterval: ReturnType<typeof setInterval>;

    const connect = () => {
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        setWsConnected(true);
        pingInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'notification') {
            addNotification({
              id: msg.data.id,
              title: msg.data.title,
              message: msg.data.message,
              type: msg.data.notif_type || 'info',
              is_read: false,
              meeting_id: msg.data.meeting_id,
              created_at: msg.data.created_at,
            });
          }
        } catch {}
      };

      ws.onclose = () => {
        setWsConnected(false);
        clearInterval(pingInterval);
        reconnectTimer = setTimeout(connect, 3000);
      };

      ws.onerror = () => ws.close();
    };

    connect();
    return () => {
      clearTimeout(reconnectTimer);
      clearInterval(pingInterval);
      ws?.close();
    };
  }, [isAuthenticated, user?.id]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="meetings" element={<MeetingsPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
