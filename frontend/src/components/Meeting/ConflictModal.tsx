import { useState } from 'react';
import { X, AlertTriangle, Sparkles, CheckCircle, RefreshCw, UserX, Loader2 } from 'lucide-react';
import { meetingsApi } from '../../api/client';
import { Meeting, Participant, ROLE_WEIGHTS } from '../../types';
import { format } from 'date-fns';

interface Props {
  meeting: Meeting;
  onClose: () => void;
  onRescheduled: (updatedMeeting: any) => void;
}

export default function ConflictModal({ meeting, onClose, onRescheduled }: Props) {
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [decision, setDecision] = useState<any>(null);
  const [error, setError] = useState('');

  const realParticipants = meeting.participants.filter(p => p.status !== 'absent');

  const handleSubmit = async () => {
    if (!selectedParticipant || !reason.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await meetingsApi.reportConflict({
        meeting_id: meeting.id,
        absent_participant_id: selectedParticipant.user_id,
        reason,
      });
      setDecision(res.data);
      onRescheduled(res.data);
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Failed to process conflict');
    } finally {
      setLoading(false);
    }
  };

  const RESCHEDULE_THRESHOLD = 70;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <AlertTriangle size={20} className="text-yellow-400" />
            <h2 className="font-semibold text-slate-100">Report Conflict</h2>
          </div>
          <button onClick={onClose}><X size={20} className="text-slate-500 hover:text-slate-300" /></button>
        </div>

        <div className="p-6 space-y-5">
          {/* Meeting info */}
          <div className="p-3 bg-slate-800 rounded-lg">
            <p className="font-medium text-slate-200">{meeting.title}</p>
            {meeting.start_time && (
              <p className="text-sm text-slate-400 mt-1">
                {format(new Date(meeting.start_time), 'EEE, MMM d · h:mm a')}
              </p>
            )}
          </div>

          {!decision ? (
            <>
              {/* Who can't attend */}
              <div>
                <label className="label">Who cannot attend?</label>
                <div className="space-y-2">
                  {realParticipants.map(p => {
                    const isHigh = p.weight >= RESCHEDULE_THRESHOLD;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedParticipant(p)}
                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer border transition-all ${
                          selectedParticipant?.id === p.id
                            ? 'bg-yellow-500/20 border-yellow-500/50'
                            : 'bg-slate-800 border-slate-700 hover:border-slate-600'
                        }`}
                      >
                        <UserX size={16} className={isHigh ? 'text-red-400' : 'text-slate-500'} />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-slate-200">{p.name}</p>
                          <p className="text-xs text-slate-500 capitalize">{p.role}</p>
                        </div>
                        <div className="text-right">
                          <span className={`badge text-xs ${isHigh ? 'bg-red-500/20 text-red-300' : 'bg-slate-600/30 text-slate-400'}`}>
                            w{p.weight}
                          </span>
                          {isHigh && (
                            <p className="text-xs text-red-400 mt-0.5">High priority</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="label">Reason for absence</label>
                <textarea
                  className="input resize-none h-20"
                  placeholder="e.g. Emergency meeting with another client, sudden illness..."
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                />
              </div>

              {/* Weight indicator */}
              {selectedParticipant && (
                <div className={`p-3 rounded-lg border text-sm ${
                  selectedParticipant.weight >= RESCHEDULE_THRESHOLD
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-green-500/10 border-green-500/30 text-green-300'
                }`}>
                  {selectedParticipant.weight >= RESCHEDULE_THRESHOLD
                    ? `⚠️ ${selectedParticipant.name}'s priority weight (${selectedParticipant.weight}) is above threshold (${RESCHEDULE_THRESHOLD}). AI will likely reschedule this meeting.`
                    : `✅ ${selectedParticipant.name}'s priority weight (${selectedParticipant.weight}) is below threshold (${RESCHEDULE_THRESHOLD}). Meeting will likely proceed as planned.`}
                </div>
              )}

              {error && (
                <p className="text-sm text-red-400 flex items-center gap-1.5">
                  <AlertTriangle size={14} /> {error}
                </p>
              )}

              <button
                onClick={handleSubmit}
                disabled={!selectedParticipant || !reason.trim() || loading}
                className="btn-primary w-full flex items-center justify-center gap-2 py-3"
              >
                {loading
                  ? <><Loader2 size={16} className="animate-spin" /> AI is deciding...</>
                  : <><Sparkles size={16} /> Submit — Let AI Decide</>
                }
              </button>
            </>
          ) : (
            /* Decision result */
            <div className="space-y-4 animate-fade-in">
              <div className={`flex items-start gap-3 p-4 rounded-xl border ${
                decision.should_reschedule
                  ? 'bg-yellow-500/10 border-yellow-500/30'
                  : 'bg-green-500/10 border-green-500/30'
              }`}>
                {decision.should_reschedule
                  ? <RefreshCw size={22} className="text-yellow-400 shrink-0 mt-0.5" />
                  : <CheckCircle size={22} className="text-green-400 shrink-0 mt-0.5" />
                }
                <div>
                  <p className={`font-semibold ${decision.should_reschedule ? 'text-yellow-300' : 'text-green-300'}`}>
                    {decision.should_reschedule ? 'Meeting Rescheduled' : 'Meeting Proceeds'}
                  </p>
                  <p className="text-sm text-slate-400 mt-1 leading-relaxed">{decision.reason}</p>
                </div>
              </div>

              {decision.should_reschedule && decision.new_suggested_time && (
                <div className="p-4 bg-slate-800 rounded-xl space-y-2">
                  <p className="text-sm font-medium text-slate-300">New suggested time:</p>
                  <p className="text-primary-400 font-semibold">
                    {format(new Date(decision.new_suggested_time.start_time), 'EEEE, MMMM d, yyyy')}
                  </p>
                  <p className="text-slate-300 text-sm">
                    {format(new Date(decision.new_suggested_time.start_time), 'h:mm a')}
                    {' – '}
                    {format(new Date(decision.new_suggested_time.end_time), 'h:mm a')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Invites & reschedule notices are being sent to all participants
                  </p>
                </div>
              )}

              <button onClick={onClose} className="btn-secondary w-full">Close</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
