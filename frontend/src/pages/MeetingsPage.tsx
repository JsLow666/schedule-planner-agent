import { useEffect, useState } from 'react';
import { Sparkles, Plus, Trash2, AlertTriangle, CheckCircle, RefreshCw, Video, Clock, Users, Search } from 'lucide-react';
import { meetingsApi } from '../api/client';
import { useMeetingStore } from '../store/meetingStore';
import { Meeting, STATUS_COLORS, ROLE_COLORS } from '../types';
import { format, isPast } from 'date-fns';
import ScheduleMeetingModal from '../components/Meeting/ScheduleMeetingModal';
import ConflictModal from '../components/Meeting/ConflictModal';

export default function MeetingsPage() {
  const { meetings, setMeetings, removeMeeting } = useMeetingStore();
  const [loading, setLoading] = useState(true);
  const [showSchedule, setShowSchedule] = useState(false);
  const [conflictMeeting, setConflictMeeting] = useState<Meeting | null>(null);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    meetingsApi.list().then(r => {
      setMeetings(r.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this meeting?')) return;
    await meetingsApi.delete(id).catch(() => {});
    removeMeeting(id);
    if (selectedMeeting?.id === id) setSelectedMeeting(null);
  };

  const filtered = meetings.filter(m => {
    const matchSearch = m.title.toLowerCase().includes(search.toLowerCase());
    if (!matchSearch) return false;
    if (filter === 'upcoming') return m.start_time && !isPast(new Date(m.start_time));
    if (filter === 'completed') return m.status === 'completed';
    return true;
  });

  const STATUS_ICONS: Record<string, any> = {
    scheduled: <Clock size={14} className="text-blue-400" />,
    confirmed: <CheckCircle size={14} className="text-green-400" />,
    rescheduled: <RefreshCw size={14} className="text-yellow-400" />,
    completed: <CheckCircle size={14} className="text-slate-500" />,
    cancelled: <Trash2 size={14} className="text-red-400" />,
    draft: <Clock size={14} className="text-slate-500" />,
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Video size={24} className="text-primary-400" /> Meetings
          </h1>
          <p className="text-slate-400 text-sm mt-1">{meetings.length} total meetings</p>
        </div>
        <button onClick={() => setShowSchedule(true)} className="btn-primary flex items-center gap-2">
          <Sparkles size={16} /> Schedule
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            className="input pl-9 py-2 text-sm"
            placeholder="Search meetings..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex bg-slate-800 rounded-lg p-1 gap-1">
          {(['all', 'upcoming', 'completed'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium capitalize transition-colors ${filter === f ? 'bg-primary-600 text-white' : 'text-slate-400 hover:text-slate-300'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-5 gap-5">
        {/* Meeting list */}
        <div className="lg:col-span-2 space-y-2">
          {loading ? (
            <div className="space-y-2">
              {[1,2,3,4].map(i => <div key={i} className="h-20 bg-slate-800 rounded-xl animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Video size={32} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">No meetings found</p>
            </div>
          ) : (
            filtered.map(m => (
              <div
                key={m.id}
                onClick={() => setSelectedMeeting(m)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  selectedMeeting?.id === m.id
                    ? 'bg-primary-600/10 border-primary-500/40'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-200 truncate">{m.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {m.start_time ? format(new Date(m.start_time), 'EEE, MMM d · h:mm a') : 'Time TBD'}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      {STATUS_ICONS[m.status]}
                      <span className={`badge text-xs ${STATUS_COLORS[m.status]}`}>{m.status}</span>
                      <span className="text-xs text-slate-600">{m.duration_minutes}min</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  {m.participants.slice(0, 4).map(p => (
                    <div
                      key={p.id}
                      className="w-6 h-6 rounded-full bg-primary-600/50 flex items-center justify-center text-white text-xs"
                      title={p.name}
                    >
                      {p.name[0]}
                    </div>
                  ))}
                  {m.participants.length > 4 && (
                    <span className="text-xs text-slate-500">+{m.participants.length - 4}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Meeting detail */}
        <div className="lg:col-span-3">
          {selectedMeeting ? (
            <div className="card p-6 space-y-5 animate-fade-in">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">{selectedMeeting.title}</h2>
                  <span className={`badge mt-2 ${STATUS_COLORS[selectedMeeting.status]}`}>
                    {selectedMeeting.status}
                  </span>
                </div>
                <div className="flex gap-2">
                  {(selectedMeeting.status === 'scheduled' || selectedMeeting.status === 'confirmed') && (
                    <button
                      onClick={() => setConflictMeeting(selectedMeeting)}
                      className="flex items-center gap-1.5 text-sm text-yellow-400 hover:text-yellow-300 border border-yellow-500/30 hover:border-yellow-500/60 px-3 py-1.5 rounded-lg transition-all"
                    >
                      <AlertTriangle size={14} /> Report Conflict
                    </button>
                  )}
                  <button onClick={() => handleDelete(selectedMeeting.id)} className="text-slate-500 hover:text-red-400 transition-colors p-1.5">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Time */}
              <div className="flex gap-4 flex-wrap">
                {selectedMeeting.start_time && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <Clock size={15} className="text-primary-400" />
                    <span className="text-sm">
                      {format(new Date(selectedMeeting.start_time), 'EEEE, MMMM d, yyyy')} ·{' '}
                      {format(new Date(selectedMeeting.start_time), 'h:mm a')}
                      {selectedMeeting.end_time && ` – ${format(new Date(selectedMeeting.end_time), 'h:mm a')}`}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <Clock size={13} /> {selectedMeeting.duration_minutes} min
                </div>
              </div>

              {selectedMeeting.meet_link && (
                <a href={selectedMeeting.meet_link} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg transition-colors">
                  <Video size={15} /> Join Google Meet
                </a>
              )}

              {/* AI suggestion */}
              {selectedMeeting.ai_suggestion && (
                <div className="p-4 bg-primary-500/10 border border-primary-500/20 rounded-xl">
                  <p className="text-xs font-semibold text-primary-400 mb-2 flex items-center gap-1">
                    <Sparkles size={12} /> AI Scheduling Reasoning
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed">{selectedMeeting.ai_suggestion}</p>
                </div>
              )}

              {/* Reschedule info */}
              {selectedMeeting.reschedule_reason && (
                <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
                  <p className="text-xs font-semibold text-yellow-400 mb-1">
                    <RefreshCw size={12} className="inline mr-1" />
                    Rescheduled ({selectedMeeting.reschedule_count}x)
                  </p>
                  <p className="text-sm text-slate-400">{selectedMeeting.reschedule_reason}</p>
                </div>
              )}

              {/* Participants */}
              <div>
                <h3 className="text-sm font-semibold text-slate-400 mb-3 flex items-center gap-1.5">
                  <Users size={14} /> Participants ({selectedMeeting.participants.length})
                </h3>
                <div className="space-y-2">
                  {selectedMeeting.participants.map(p => (
                    <div key={p.id} className="flex items-center gap-3 p-2.5 bg-slate-800/60 rounded-lg">
                      <div className="w-7 h-7 rounded-full bg-primary-600/50 flex items-center justify-center text-white text-xs font-bold">
                        {p.name[0]}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-slate-200">{p.name}
                          {p.is_mock && <span className="text-xs text-slate-600 ml-1">(mock)</span>}
                        </p>
                        <p className="text-xs text-slate-500 capitalize">{p.role}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`badge text-xs ${ROLE_COLORS[p.role]}`}>{p.role}</span>
                        <span className={`text-xs font-semibold ${p.weight >= 70 ? 'text-red-400' : 'text-slate-600'}`}>w{p.weight}</span>
                        <span className={`badge text-xs ${p.status === 'absent' ? 'bg-red-500/20 text-red-400' : 'bg-slate-700 text-slate-400'}`}>
                          {p.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Alternatives */}
              {selectedMeeting.ai_alternatives && selectedMeeting.ai_alternatives.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-400 mb-2">AI Alternative Slots</h3>
                  <div className="space-y-1.5">
                    {selectedMeeting.ai_alternatives.map((alt, i) => (
                      <div key={i} className="flex items-center justify-between p-2.5 bg-slate-800 rounded-lg text-sm">
                        <span className="text-slate-400">
                          {alt.start ? format(new Date(alt.start), 'EEE, MMM d · h:mm a') : 'TBD'}
                        </span>
                        {alt.score !== undefined && (
                          <span className="text-slate-600 text-xs">{alt.score}% match</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card p-12 flex flex-col items-center justify-center text-slate-500">
              <Video size={40} className="mb-4 opacity-20" />
              <p className="text-sm">Select a meeting to view details</p>
            </div>
          )}
        </div>
      </div>

      {showSchedule && (
        <ScheduleMeetingModal onClose={() => setShowSchedule(false)} onSuccess={() => setShowSchedule(false)} />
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
