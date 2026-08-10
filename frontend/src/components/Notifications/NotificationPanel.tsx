import { useEffect } from 'react';
import { X, Bell, CheckCheck } from 'lucide-react';
import { useMeetingStore } from '../../store/meetingStore';
import { usersApi } from '../../api/client';
import { formatDistanceToNow } from 'date-fns';

const TYPE_STYLES = {
  success: 'bg-green-500/20 text-green-400 border-green-500/30',
  warning: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  error:   'bg-red-500/20 text-red-400 border-red-500/30',
  info:    'bg-blue-500/20 text-blue-400 border-blue-500/30',
  meeting: 'bg-primary-500/20 text-primary-400 border-primary-500/30',
};

export default function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { notifications, markRead, markAllRead } = useMeetingStore();

  const handleMarkRead = async (id: string) => {
    markRead(id);
    await usersApi.markNotificationRead(id).catch(() => {});
  };

  const handleMarkAll = async () => {
    markAllRead();
    await usersApi.markAllRead().catch(() => {});
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('#notif-panel') && !target.closest('#notif-btn')) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div
      id="notif-panel"
      className="fixed right-0 top-0 h-full w-96 bg-slate-900 border-l border-slate-800 shadow-2xl z-50 flex flex-col animate-slide-up"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Bell size={18} className="text-primary-400" />
          <h2 className="font-semibold text-slate-100">Notifications</h2>
          {notifications.filter(n => !n.is_read).length > 0 && (
            <span className="badge bg-primary-500/20 text-primary-300">
              {notifications.filter(n => !n.is_read).length} new
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleMarkAll}
            className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 transition-colors"
          >
            <CheckCheck size={14} /> Mark all read
          </button>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            <X size={18} />
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
            <Bell size={32} className="opacity-30" />
            <p className="text-sm">No notifications yet</p>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && handleMarkRead(n.id)}
                className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                  n.is_read
                    ? 'bg-slate-800/40 border-slate-800 opacity-60'
                    : `${TYPE_STYLES[n.type] || TYPE_STYLES.info} border`
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-slate-200 leading-snug">{n.title}</p>
                  {!n.is_read && (
                    <span className="w-2 h-2 rounded-full bg-primary-400 shrink-0 mt-1" />
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{n.message}</p>
                <p className="text-xs text-slate-600 mt-2">
                  {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
