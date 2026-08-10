import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Video, Clock, Users, TrendingUp, Plus, CalendarClock, AlertTriangle } from 'lucide-react';
import { meetingsApi } from '../api/client';
import { useMeetingStore } from '../store/meetingStore';
import { useAuthStore } from '../store/authStore';
import { Meeting, STATUS_COLORS } from '../types';
import { format, isToday, isTomorrow, isPast } from 'date-fns';
import ScheduleMeetingModal from '../components/Meeting/ScheduleMeetingModal';
import ConflictModal from '../components/Meeting/ConflictModal';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { meetings, setMeetings, teamMembers } = useMeetingStore();
  const [loading, setLoading] = useState(true);
  const [showSchedule, setShowSchedule] = useState(false);
  const [conflictMeeting, setConflictMeeting] = useState<Meeting | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    meetingsApi.list().then(r => {
      setMeetings(r.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const upcoming = meetings
    .filter(m => m.start_time && !isPast(new Date(m.start_time)) && m.status !== 'cancelled')
    .sort((a, b) => new Date(a.start_time!).getTime() - new Date(b.start_time!).getTime())
    .slice(0, 5);

  const today = meetings.filter(m => m.start_time && isToday(new Date(m.start_time)));
  const total = meetings.length;
  const scheduled = meetings.filter(m => m.status === 'scheduled' || m.status === 'confirmed').length;
  const rescheduled = meetings.filter(m => m.status === 'rescheduled').length;

  const formatMeetingTime = (m: Meeting) => {
    if (!m.start_time) return 'TBD';
    const d = new Date(m.start_time);
    if (isToday(d)) return `Today, ${format(d, 'h:mm a')}`;
    if (isTomorrow(d)) return `Tomorrow, ${format(d, 'h:mm a')}`;
    return format(d, 'EEE, MMM d · h:mm a');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            <span className="text-primary-400">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="text-slate-400 mt-1">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <button
          onClick={() => setShowSchedule(true)}
          className="btn-primary flex items-center gap-2 py-2.5 px-5"
        >
          <Sparkles size={16} />
          Schedule Meeting
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Today's Meetings", value: today.length, icon: CalendarClock, color: 'text-blue-400', bg: 'bg-blue-500/10' },
          { label: 'Upcoming', value: scheduled, icon: Clock, color: 'text-primary-400', bg: 'bg-primary-500/10' },
          { label: 'Team Members', value: teamMembers.length, icon: Users, color: 'text-green-400', bg: 'bg-green-500/10' },
          { label: 'Rescheduled', value: rescheduled, icon: TrendingUp, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{label}</p>
              <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center`}>
                <Icon size={16} className={color} />
              </div>
            </div>
            <p className={`text-3xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Upcoming meetings */}
        <div className="lg:col-span-2 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-100 flex items-center gap-2">
              <Video size={18} className="text-primary-400" /> Upcoming Meetings
            </h2>
            <button onClick={() => navigate('/meetings')} className="text-xs text-primary-400 hover:text-primary-300">
              View all →
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <div key={i} className="h-16 bg-slate-800 rounded-lg animate-pulse" />)}
            </div>
          ) : upcoming.length === 0 ? (
            <div className="text-center py-10 text-slate-500">
              <CalendarClock size={32} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">No upcoming meetings</p>
              <button onClick={() => setShowSchedule(true)} className="text-primary-400 text-sm mt-2 hover:text-primary-300">
                Schedule one now →
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {upcoming.map(m => (
                <div
                  key={m.id}
                  className="flex items-center gap-4 p-3.5 bg-slate-800/60 hover:bg-slate-800 rounded-xl transition-colors group cursor-pointer"
                  onClick={() => navigate('/meetings')}
                >
                  <div className="w-1 h-10 rounded-full bg-primary-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-200 truncate">{m.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{formatMeetingTime(m)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge text-xs ${STATUS_COLORS[m.status]}`}>{m.status}</span>
                    <button
                      onClick={e => { e.stopPropagation(); setConflictMeeting(m); }}
                      className="opacity-0 group-hover:opacity-100 text-xs text-yellow-400 hover:text-yellow-300 flex items-center gap-1 transition-all"
                      title="Report conflict"
                    >
                      <AlertTriangle size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Team panel */}
        <div className="card p-5">
          <h2 className="font-semibold text-slate-100 flex items-center gap-2 mb-4">
            <Users size={18} className="text-primary-400" /> Team Members
          </h2>
          <div className="space-y-3">
            {teamMembers.map(m => (
              <div key={m.id} className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                  style={{ backgroundColor: m.color }}
                >
                  {m.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">{m.name}</p>
                  <p className="text-xs text-slate-500 capitalize">{m.role}</p>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-semibold ${m.weight >= 70 ? 'text-red-400' : m.weight >= 40 ? 'text-yellow-400' : 'text-slate-500'}`}>
                    w{m.weight}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800">
            <p className="text-xs text-slate-600 mb-2">Priority threshold: 70</p>
            <p className="text-xs text-slate-600">Members with weight ≥70 trigger auto-reschedule if absent</p>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showSchedule && (
        <ScheduleMeetingModal
          onClose={() => setShowSchedule(false)}
          onSuccess={() => setShowSchedule(false)}
        />
      )}
      {conflictMeeting && (
        <ConflictModal
          meeting={conflictMeeting}
          onClose={() => setConflictMeeting(null)}
          onRescheduled={() => {
            meetingsApi.list().then(r => setMeetings(r.data)).catch(() => {});
            setConflictMeeting(null);
          }}
        />
      )}
    </div>
  );
}
