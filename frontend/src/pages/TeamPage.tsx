import { useState, useEffect } from 'react';
import { Users, Clock, Loader2, Wifi, WifiOff, UserCheck, Bot } from 'lucide-react';
import { schedulesApi } from '../api/client';
import { useMeetingStore } from '../store/meetingStore';
import { ROLE_COLORS, ROLE_WEIGHTS } from '../types';
import { format, addDays, startOfWeek } from 'date-fns';

const HOURS = Array.from({ length: 10 }, (_, i) => i + 8); // 8am–5pm

export default function TeamPage() {
  const { teamMembers } = useMeetingStore();
  const [overview, setOverview] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [filter, setFilter] = useState<'all' | 'real' | 'mock'>('all');

  useEffect(() => {
    loadOverview();
  }, [weekStart]);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const start = weekStart.toISOString();
      const end = addDays(weekStart, 5).toISOString();
      const r = await schedulesApi.getTeamOverview(start, end);
      setOverview(r.data);
    } catch {}
    setLoading(false);
  };

  const isBusy = (memberId: string, day: Date, hour: number) => {
    const member = overview.find(o => o.member.id === memberId);
    if (!member) return false;
    return member.busy_slots.some((slot: any) => {
      const s = new Date(slot.start);
      const e = new Date(slot.end);
      const slotDay = format(s, 'yyyy-MM-dd');
      const checkDay = format(day, 'yyyy-MM-dd');
      return slotDay === checkDay && s.getHours() <= hour && e.getHours() > hour;
    });
  };

  const weekDays = Array.from({ length: 5 }, (_, i) => addDays(weekStart, i));

  const realMembers = teamMembers.filter(m => !m.is_mock);
  const mockMembers = teamMembers.filter(m => m.is_mock);
  const filteredMembers = filter === 'real' ? realMembers : filter === 'mock' ? mockMembers : teamMembers;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users size={24} className="text-primary-400" /> Team Overview
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {realMembers.length} real member{realMembers.length !== 1 ? 's' : ''} ·{' '}
            {mockMembers.length} demo member{mockMembers.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setWeekStart(w => addDays(w, -7))} className="btn-secondary text-sm px-3">← Prev</button>
          <span className="text-sm text-slate-400 min-w-[160px] text-center">
            {format(weekStart, 'MMM d')} – {format(addDays(weekStart, 4), 'MMM d, yyyy')}
          </span>
          <button onClick={() => setWeekStart(w => addDays(w, 7))} className="btn-secondary text-sm px-3">Next →</button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {(['all', 'real', 'mock'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-primary-600/30 text-primary-300 border border-primary-500/40'
                : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-300'
            }`}
          >
            {f === 'all' ? `All (${teamMembers.length})` : f === 'real' ? `Real Users (${realMembers.length})` : `Demo (${mockMembers.length})`}
          </button>
        ))}
      </div>

      {/* Member cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {filteredMembers.map(m => (
          <div key={m.id} className={`card p-4 text-center relative ${m.is_current_user ? 'ring-1 ring-primary-500/50' : ''}`}>
            {/* Real / Mock badge */}
            <div className="absolute top-2 right-2">
              {m.is_mock ? (
                <span title="Demo member" className="flex items-center gap-0.5 text-xs text-slate-500">
                  <Bot size={11} />
                </span>
              ) : (
                <span title="Real user" className="flex items-center gap-0.5 text-xs text-green-400">
                  <UserCheck size={11} />
                </span>
              )}
            </div>

            {/* Avatar with Google Calendar indicator */}
            <div className="relative w-12 h-12 mx-auto mb-2">
              {m.picture && !m.is_mock ? (
                <img src={m.picture} alt={m.name} className="w-12 h-12 rounded-full object-cover" />
              ) : (
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-sm"
                  style={{ backgroundColor: m.color }}
                >
                  {m.avatar}
                </div>
              )}
              {/* Calendar access dot */}
              {!m.is_mock && (
                <span
                  title={m.has_calendar_access ? 'Google Calendar connected' : 'No calendar access'}
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-slate-900 flex items-center justify-center ${
                    m.has_calendar_access ? 'bg-green-500' : 'bg-slate-600'
                  }`}
                >
                  {m.has_calendar_access
                    ? <Wifi size={7} className="text-white" />
                    : <WifiOff size={7} className="text-slate-400" />}
                </span>
              )}
            </div>

            <p className="text-sm font-medium text-slate-200 truncate">{m.name}</p>
            {m.is_current_user && (
              <p className="text-xs text-primary-400 mb-0.5">You</p>
            )}
            <p className="text-xs text-slate-500 capitalize mb-2">{m.role}</p>
            <span className={`badge text-xs ${ROLE_COLORS[m.role]}`}>{m.role}</span>
            <div className={`mt-2 text-xs font-semibold ${m.weight >= 70 ? 'text-red-400' : m.weight >= 40 ? 'text-yellow-400' : 'text-slate-500'}`}>
              Weight: {m.weight}
              {m.weight >= 70 && <span className="ml-1 text-red-400">⚠</span>}
            </div>

            {/* Calendar status text */}
            {!m.is_mock && (
              <p className={`text-xs mt-1 ${m.has_calendar_access ? 'text-green-500' : 'text-slate-600'}`}>
                {m.has_calendar_access ? 'Cal synced' : 'No cal'}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Availability heatmap */}
      <div className="card p-5">
        <h2 className="font-semibold text-slate-100 mb-4 flex items-center gap-2">
          <Clock size={18} className="text-primary-400" /> Weekly Availability
        </h2>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
            <Loader2 size={20} className="animate-spin" /> Loading schedules...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left text-slate-500 pb-3 pr-4 w-32">Member</th>
                  {weekDays.map(day => (
                    <th key={day.toISOString()} className="text-center text-slate-400 pb-3 px-1 min-w-[100px]">
                      <div>{format(day, 'EEE')}</div>
                      <div className="text-slate-600">{format(day, 'MMM d')}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map(member => (
                  <tr key={member.id} className="border-t border-slate-800">
                    <td className="py-2 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="relative shrink-0">
                          {member.picture && !member.is_mock ? (
                            <img src={member.picture} alt={member.name} className="w-6 h-6 rounded-full object-cover" />
                          ) : (
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                              style={{ backgroundColor: member.color }}
                            >
                              {member.avatar}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-slate-300 truncate">{member.name.split(' ')[0]}</span>
                          {member.is_mock
                            ? <span className="text-slate-600 text-xs">demo</span>
                            : <span className="text-green-500 text-xs">real</span>
                          }
                        </div>
                      </div>
                    </td>
                    {weekDays.map(day => (
                      <td key={day.toISOString()} className="py-2 px-1">
                        <div className="flex gap-0.5 justify-center">
                          {HOURS.map(hour => {
                            const busy = isBusy(member.id, day, hour);
                            return (
                              <div
                                key={hour}
                                title={`${format(day, 'EEE')} ${hour}:00 — ${busy ? 'Busy' : 'Free'}`}
                                className={`w-2 h-4 rounded-sm cursor-default transition-colors ${
                                  busy ? 'bg-red-500/70' : 'bg-green-500/30'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex gap-4 mt-4 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <div className="w-3 h-3 rounded-sm bg-green-500/30" /> Free
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <div className="w-3 h-3 rounded-sm bg-red-500/70" /> Busy
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <UserCheck size={12} className="text-green-400" /> Real user
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Bot size={12} className="text-slate-500" /> Demo member
              </div>
              <span className="text-xs text-slate-600 ml-2">Each cell = 1 hour (8am–5pm)</span>
            </div>
          </div>
        )}
      </div>

      {/* Weight legend */}
      <div className="card p-5">
        <h2 className="font-semibold text-slate-100 mb-3">Priority Weight System</h2>
        <p className="text-sm text-slate-400 mb-4">
          When a participant reports a conflict, the AI checks their role weight.
          If weight ≥ 70, the meeting is rescheduled. Otherwise it proceeds.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(ROLE_WEIGHTS).map(([role, weight]) => (
            <div key={role} className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
              <span className="text-sm text-slate-300 capitalize">{role}</span>
              <span className={`text-sm font-bold ${weight >= 70 ? 'text-red-400' : weight >= 40 ? 'text-yellow-400' : 'text-slate-500'}`}>
                {weight}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-300">
          ⚠ Threshold = 70 — Client (100), CEO (95), Manager (80) trigger auto-reschedule
        </div>
      </div>
    </div>
  );
}
