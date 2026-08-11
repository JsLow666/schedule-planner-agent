import { useState, useEffect } from 'react';
import { X, Sparkles, Clock, Users, Calendar, Loader2, CheckCircle, AlertTriangle, UserCheck, Bot, Wifi } from 'lucide-react';
import { meetingsApi } from '../../api/client';
import { useMeetingStore } from '../../store/meetingStore';
import { TeamMember, ROLE_WEIGHTS } from '../../types';
import { format, addDays } from 'date-fns';

interface Props {
  onClose: () => void;
  onSuccess: (meeting: any) => void;
}

export default function ScheduleMeetingModal({ onClose, onSuccess }: Props) {
  const { teamMembers, addMeeting } = useMeetingStore();

  const [tab, setTab] = useState<'form' | 'ai'>('form');
  const [step, setStep] = useState<'input' | 'loading' | 'result'>('input');
  const [aiQuery, setAiQuery] = useState('');
  const [aiParsed, setAiParsed] = useState<any>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState(60);
  const [selectedMembers, setSelectedMembers] = useState<TeamMember[]>([]);
  const [dateStart, setDateStart] = useState(format(addDays(new Date(), 1), "yyyy-MM-dd'T'09:00"));
  const [dateEnd, setDateEnd] = useState(format(addDays(new Date(), 7), "yyyy-MM-dd'T'18:00"));
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const realMembers = teamMembers.filter(m => !m.is_mock);
  const mockMembers = teamMembers.filter(m => m.is_mock);

  const toggleMember = (member: TeamMember) => {
    setSelectedMembers(prev =>
      prev.find(m => m.id === member.id)
        ? prev.filter(m => m.id !== member.id)
        : [...prev, member]
    );
  };

  const handleAIParse = async () => {
    if (!aiQuery.trim()) return;
    setStep('loading');
    try {
      const res = await meetingsApi.naturalLanguage(aiQuery);
      const parsed = res.data;
      setAiParsed(parsed);
      if (parsed.title) setTitle(parsed.title);
      if (parsed.duration_minutes) setDuration(parsed.duration_minutes);
      if (parsed.date_range_start) setDateStart(parsed.date_range_start.slice(0, 16));
      if (parsed.date_range_end) setDateEnd(parsed.date_range_end.slice(0, 16));
      if (parsed.participant_ids?.length) {
        const matched = teamMembers.filter(m => parsed.participant_ids.includes(m.id));
        setSelectedMembers(matched);
      }
      setTab('form');
      setStep('input');
    } catch {
      setError('AI parsing failed. Please fill in manually.');
      setStep('input');
    }
  };

  const handleSchedule = async () => {
    if (!title.trim()) { setError('Please enter a meeting title'); return; }
    if (selectedMembers.length === 0) { setError('Please select at least one participant'); return; }
    setError('');
    setStep('loading');

    try {
      const payload = {
        title,
        description,
        duration_minutes: duration,
        timezone: 'Asia/Singapore',
        participants: selectedMembers.map(m => ({
          user_id: m.id,
          email: m.email,
          name: m.name,
          role: m.role,
          is_mock: m.is_mock,
        })),
        preferred_date_range_start: new Date(dateStart).toISOString(),
        preferred_date_range_end: new Date(dateEnd).toISOString(),
        use_ai_scheduling: true,
      };
      const res = await meetingsApi.schedule(payload);
      setResult(res.data);
      addMeeting(res.data);
      setStep('result');
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Scheduling failed. Please try again.');
      setStep('input');
    }
  };

  const MemberRow = ({ member }: { member: TeamMember }) => {
    const selected = selectedMembers.some(m => m.id === member.id);
    return (
      <div
        onClick={() => toggleMember(member)}
        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer border transition-all ${
          selected
            ? 'bg-primary-600/20 border-primary-500/50 text-slate-100'
            : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
        }`}
      >
        {/* Avatar */}
        <div className="relative shrink-0">
          {member.picture && !member.is_mock ? (
            <img src={member.picture} alt={member.name} className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
              style={{ backgroundColor: member.color }}
            >
              {member.avatar}
            </div>
          )}
          {!member.is_mock && member.has_calendar_access && (
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 border border-slate-900 flex items-center justify-center">
              <Wifi size={6} className="text-white" />
            </span>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-medium text-slate-200 truncate">{member.name}</p>
            {member.is_current_user && (
              <span className="text-xs text-primary-400 shrink-0">(You)</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-xs text-slate-500 capitalize">{member.role} · w{member.weight}</span>
            {member.is_mock ? (
              <span className="inline-flex items-center gap-0.5 text-xs text-slate-600">
                <Bot size={10} /> demo
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-xs text-green-500">
                <UserCheck size={10} /> real
                {member.has_calendar_access && <span className="text-green-600">· cal ✓</span>}
              </span>
            )}
          </div>
        </div>

        {selected && <CheckCircle size={16} className="text-primary-400 shrink-0" />}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl animate-slide-up max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles size={20} className="text-primary-400" />
            <h2 className="font-semibold text-slate-100 text-lg">AI Schedule Meeting</h2>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Loading */}
          {step === 'loading' && (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-primary-500/30 border-t-primary-500 animate-spin" />
                <Sparkles size={20} className="text-primary-400 absolute inset-0 m-auto" />
              </div>
              <p className="text-slate-300 font-medium">AI is analyzing schedules...</p>
              <p className="text-slate-500 text-sm">Checking availability of all participants</p>
            </div>
          )}

          {/* Result */}
          {step === 'result' && result && (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                <CheckCircle size={24} className="text-green-400 shrink-0" />
                <div>
                  <p className="font-semibold text-green-300">Meeting Scheduled Successfully!</p>
                  <p className="text-sm text-slate-400">Calendar invites & emails are being sent to real participants</p>
                </div>
              </div>

              <div className="card p-4 space-y-3">
                <h3 className="font-semibold text-slate-100">{result.title}</h3>
                {result.start_time && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <Calendar size={16} className="text-primary-400" />
                    <span className="text-sm">{format(new Date(result.start_time), 'EEEE, MMMM d, yyyy')}</span>
                  </div>
                )}
                {result.start_time && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <Clock size={16} className="text-primary-400" />
                    <span className="text-sm">
                      {format(new Date(result.start_time), 'h:mm a')}
                      {result.end_time && ` – ${format(new Date(result.end_time), 'h:mm a')}`}
                    </span>
                  </div>
                )}
                {result.participants && (
                  <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <Users size={14} />
                    <span>
                      {result.participants.filter((p: any) => !p.is_mock).length} real ·{' '}
                      {result.participants.filter((p: any) => p.is_mock).length} demo participants
                    </span>
                  </div>
                )}
                {result.meet_link && (
                  <a href={result.meet_link} target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-primary-400 hover:text-primary-300">
                    Join Google Meet →
                  </a>
                )}
              </div>

              {result.ai_suggestion && (
                <div className="p-4 bg-primary-500/10 border border-primary-500/20 rounded-xl">
                  <p className="text-xs font-semibold text-primary-400 mb-1 flex items-center gap-1">
                    <Sparkles size={12} /> AI Reasoning
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed">{result.ai_suggestion}</p>
                </div>
              )}

              {result.ai_alternatives?.length > 0 && (
                <div>
                  <p className="text-sm text-slate-400 mb-2">Alternative slots:</p>
                  <div className="space-y-2">
                    {result.ai_alternatives.slice(0, 2).map((alt: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-slate-800 rounded-lg text-sm">
                        <span className="text-slate-300">
                          {format(new Date(alt.start), 'EEE, MMM d')} at {format(new Date(alt.start), 'h:mm a')}
                        </span>
                        {alt.score && <span className="text-slate-500">{alt.score}% match</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button onClick={() => onSuccess(result)} className="btn-primary flex-1">Done</button>
              </div>
            </div>
          )}

          {/* Input */}
          {step === 'input' && (
            <div className="p-6 space-y-5">
              {/* Tabs */}
              <div className="flex bg-slate-800 rounded-lg p-1 gap-1">
                <button
                  onClick={() => setTab('form')}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'form' ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  Form Input
                </button>
                <button
                  onClick={() => setTab('ai')}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${tab === 'ai' ? 'bg-primary-600/30 text-primary-300' : 'text-slate-400 hover:text-slate-300'}`}
                >
                  <Sparkles size={14} /> Natural Language
                </button>
              </div>

              {/* AI tab */}
              {tab === 'ai' && (
                <div className="space-y-3">
                  <label className="label">Describe your meeting in plain language</label>
                  <textarea
                    className="input resize-none h-28"
                    placeholder='e.g. "Find time next week for Alice, Bob and the TechCo client to do a 1-hour product review. Avoid Monday mornings."'
                    value={aiQuery}
                    onChange={e => setAiQuery(e.target.value)}
                  />
                  {aiParsed && (
                    <p className="text-xs text-green-400 flex items-center gap-1">
                      <CheckCircle size={12} /> Parsed! Form has been pre-filled below.
                    </p>
                  )}
                  <button
                    onClick={handleAIParse}
                    disabled={!aiQuery.trim()}
                    className="btn-primary w-full flex items-center justify-center gap-2"
                  >
                    <Sparkles size={16} /> Parse with AI
                  </button>
                </div>
              )}

              {/* Form tab */}
              {tab === 'form' && (
                <div className="space-y-4">
                  <div>
                    <label className="label">Meeting Title *</label>
                    <input
                      className="input"
                      placeholder="e.g. Product Review Q3"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Description (optional)</label>
                    <textarea
                      className="input resize-none h-16"
                      placeholder="Agenda or notes..."
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label flex items-center gap-1"><Clock size={14} /> Duration</label>
                    <select className="input" value={duration} onChange={e => setDuration(+e.target.value)}>
                      {[30, 45, 60, 90, 120].map(d => (
                        <option key={d} value={d}>{d} minutes</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Earliest</label>
                      <input type="datetime-local" className="input" value={dateStart} onChange={e => setDateStart(e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Latest</label>
                      <input type="datetime-local" className="input" value={dateEnd} onChange={e => setDateEnd(e.target.value)} />
                    </div>
                  </div>

                  {/* Participants — split real / mock */}
                  <div>
                    <label className="label flex items-center gap-1"><Users size={14} /> Participants *</label>

                    {/* Real users section */}
                    {realMembers.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs text-green-500 flex items-center gap-1 mb-2">
                          <UserCheck size={11} /> Real users — live Google Calendar
                        </p>
                        <div className="space-y-2">
                          {realMembers.map(member => <MemberRow key={member.id} member={member} />)}
                        </div>
                      </div>
                    )}

                    {/* Mock members section */}
                    {mockMembers.length > 0 && (
                      <div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mb-2">
                          <Bot size={11} /> Demo members — simulated schedules
                        </p>
                        <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                          {mockMembers.map(member => <MemberRow key={member.id} member={member} />)}
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedMembers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 p-2 bg-slate-800/50 rounded-lg">
                      {selectedMembers.map(m => (
                        <span key={m.id} className="inline-flex items-center gap-1 text-xs px-2 py-1 bg-primary-600/20 text-primary-300 rounded-full">
                          {m.is_mock ? <Bot size={10} /> : <UserCheck size={10} />}
                          {m.name.split(' ')[0]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                  <AlertTriangle size={16} />
                  {error}
                </div>
              )}

              {tab === 'form' && (
                <button
                  onClick={handleSchedule}
                  disabled={!title.trim() || selectedMembers.length === 0}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3"
                >
                  <Sparkles size={18} />
                  Find Best Time with AI
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

