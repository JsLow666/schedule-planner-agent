import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Sparkles, Users, Zap } from 'lucide-react';
import { authApi } from '../api/client';
import { useAuthStore } from '../store/authStore';

export default function LoginPage() {
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard');
  }, [isAuthenticated]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const res = await authApi.getGoogleLoginUrl();
      window.location.href = res.data.auth_url;
    } catch {
      setLoading(false);
      alert('Failed to initiate login. Make sure the backend is running.');
    }
  };

  const features = [
    { icon: Sparkles, title: 'AI-Powered Scheduling', desc: 'Gemini analyzes everyone\'s calendar and picks the perfect time' },
    { icon: Users, title: 'Smart Priority Weights', desc: 'Client absent? Auto-reschedule. Intern absent? Meeting proceeds.' },
    { icon: Zap, title: 'Instant Decisions', desc: 'No more group chat chaos. One click, meeting arranged.' },
    { icon: Calendar, title: 'Google Calendar Sync', desc: 'Real-time sync with your Google Calendar and Gmail notifications' },
  ];

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Left: Branding */}
      <div className="hidden lg:flex flex-col w-1/2 bg-gradient-to-br from-slate-900 via-primary-900/20 to-slate-900 p-12 border-r border-slate-800">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">S</div>
          <span className="text-xl font-bold text-slate-100">Schedulo</span>
        </div>

        <div className="flex-1 flex flex-col justify-center">
          <h1 className="text-4xl font-bold text-white mb-4 leading-tight">
            Stop wasting days<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 to-purple-400">
              arranging meetings
            </span>
          </h1>
          <p className="text-slate-400 text-lg mb-12">
            AI Agent automatically coordinates everyone's schedule and finds the perfect meeting time in seconds.
          </p>

          <div className="space-y-5">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary-600/20 border border-primary-600/30 flex items-center justify-center shrink-0">
                  <Icon size={18} className="text-primary-400" />
                </div>
                <div>
                  <p className="font-medium text-slate-200">{title}</p>
                  <p className="text-sm text-slate-500">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mock team */}
        <div className="mt-8 p-4 bg-slate-800/50 rounded-xl border border-slate-700">
          <p className="text-xs text-slate-500 mb-3">Demo team members included</p>
          <div className="flex -space-x-2">
            {[
              { label: 'SC', color: '#6366f1', role: 'Manager' },
              { label: 'DL', color: '#10b981', role: 'Senior' },
              { label: 'EW', color: '#f59e0b', role: 'Designer' },
              { label: 'MT', color: '#ef4444', role: 'Intern' },
              { label: 'TC', color: '#8b5cf6', role: 'Client' },
            ].map(({ label, color, role }) => (
              <div
                key={label}
                className="w-8 h-8 rounded-full border-2 border-slate-900 flex items-center justify-center text-white text-xs font-bold"
                style={{ backgroundColor: color }}
                title={role}
              >
                {label}
              </div>
            ))}
            <div className="w-8 h-8 rounded-full border-2 border-slate-900 bg-slate-700 flex items-center justify-center text-slate-400 text-xs">+you</div>
          </div>
        </div>
      </div>

      {/* Right: Login */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">S</div>
            <span className="text-xl font-bold text-slate-100">Schedulo</span>
          </div>

          <div>
            <h2 className="text-3xl font-bold text-white">Welcome back</h2>
            <p className="text-slate-400 mt-2">Sign in with your Google account to get started</p>
          </div>

          <div className="card p-8 space-y-6">
            <button
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-100 text-slate-800 font-semibold py-3.5 px-6 rounded-xl transition-colors disabled:opacity-60"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-slate-400 border-t-slate-800 rounded-full animate-spin" />
              ) : (
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
              )}
              Continue with Google
            </button>

            <div className="text-center">
              <p className="text-xs text-slate-600">
                By signing in, you grant access to Google Calendar and Gmail for meeting coordination.
              </p>
            </div>
          </div>

          <div className="p-4 bg-primary-500/10 border border-primary-500/20 rounded-xl">
            <p className="text-xs font-semibold text-primary-400 mb-1">Demo mode</p>
            <p className="text-xs text-slate-500">
              5 pre-loaded team members with mock schedules are ready to demonstrate AI scheduling. Your real Google Calendar is used for your own availability.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
