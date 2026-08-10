import { useState, useEffect, useRef } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { Plus, RefreshCw, Calendar } from 'lucide-react';
import { schedulesApi, meetingsApi } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { useMeetingStore } from '../store/meetingStore';
import { format } from 'date-fns';

export default function CalendarPage() {
  const { user } = useAuthStore();
  const { meetings } = useMeetingStore();
  const [blocks, setBlocks] = useState<any[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [newBlock, setNewBlock] = useState({ title: '', start: '', end: '', block_type: 'busy' });
  const calendarRef = useRef<any>(null);

  useEffect(() => {
    loadBlocks();
  }, []);

  const loadBlocks = async () => {
    try {
      const r = await schedulesApi.getMine();
      setBlocks(r.data);
    } catch {}
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await schedulesApi.syncGoogle();
      await loadBlocks();
    } catch (e: any) {
      alert(e.response?.data?.detail || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddBlock = async () => {
    if (!newBlock.title || !newBlock.start || !newBlock.end) return;
    try {
      await schedulesApi.create({
        title: newBlock.title,
        start_time: new Date(newBlock.start).toISOString(),
        end_time: new Date(newBlock.end).toISOString(),
        block_type: newBlock.block_type,
      });
      await loadBlocks();
      setShowAddBlock(false);
      setNewBlock({ title: '', start: '', end: '', block_type: 'busy' });
    } catch {}
  };

  const handleDeleteBlock = async (id: string) => {
    await schedulesApi.delete(id).catch(() => {});
    setBlocks(prev => prev.filter(b => b.id !== id));
  };

  // Combine meetings + schedule blocks into calendar events
  const calendarEvents = [
    // Schedule blocks
    ...blocks.map(b => ({
      id: `block-${b.id}`,
      title: b.title,
      start: b.start_time,
      end: b.end_time,
      backgroundColor: b.block_type === 'busy' ? '#ef4444' : b.block_type === 'no_meeting' ? '#64748b' : '#10b981',
      borderColor: 'transparent',
      extendedProps: { type: 'block', data: b },
    })),
    // Meetings
    ...meetings
      .filter(m => m.start_time && m.status !== 'cancelled')
      .map(m => ({
        id: `meeting-${m.id}`,
        title: m.title,
        start: m.start_time!,
        end: m.end_time,
        backgroundColor: m.status === 'rescheduled' ? '#f59e0b' : '#6366f1',
        borderColor: 'transparent',
        extendedProps: { type: 'meeting', data: m },
      })),
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Calendar size={24} className="text-primary-400" /> My Calendar
          </h1>
          <p className="text-slate-400 text-sm mt-1">Your schedule and meetings in one view</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
            Sync Google
          </button>
          <button
            onClick={() => setShowAddBlock(true)}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Plus size={15} /> Add Block
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 flex-wrap">
        {[
          { color: '#6366f1', label: 'Scheduled Meeting' },
          { color: '#f59e0b', label: 'Rescheduled' },
          { color: '#ef4444', label: 'Busy Block' },
          { color: '#64748b', label: 'No Meeting Zone' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5 text-xs text-slate-400">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
            {label}
          </div>
        ))}
      </div>

      {/* Calendar */}
      <div className="card p-4">
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="timeGridWeek"
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay',
          }}
          events={calendarEvents}
          height="calc(100vh - 280px)"
          slotMinTime="07:00:00"
          slotMaxTime="21:00:00"
          allDaySlot={false}
          nowIndicator={true}
          eventClick={(info) => {
            const { type, data } = info.event.extendedProps;
            if (type === 'block') {
              if (confirm(`Delete block "${data.title}"?`)) {
                handleDeleteBlock(data.id);
              }
            }
          }}
          eventContent={(info) => (
            <div className="px-1 py-0.5 overflow-hidden">
              <p className="text-xs font-medium truncate">{info.event.title}</p>
            </div>
          )}
        />
      </div>

      {/* Add Block Modal */}
      {showAddBlock && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 space-y-4 animate-slide-up">
            <h3 className="font-semibold text-slate-100">Block Time</h3>
            <div>
              <label className="label">Title</label>
              <input className="input" placeholder="e.g. Focus time, Client call" value={newBlock.title}
                onChange={e => setNewBlock({ ...newBlock, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Start</label>
                <input type="datetime-local" className="input" value={newBlock.start}
                  onChange={e => setNewBlock({ ...newBlock, start: e.target.value })} />
              </div>
              <div>
                <label className="label">End</label>
                <input type="datetime-local" className="input" value={newBlock.end}
                  onChange={e => setNewBlock({ ...newBlock, end: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={newBlock.block_type}
                onChange={e => setNewBlock({ ...newBlock, block_type: e.target.value })}>
                <option value="busy">Busy</option>
                <option value="no_meeting">No Meeting Zone</option>
                <option value="available">Available</option>
              </select>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowAddBlock(false)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleAddBlock} className="btn-primary flex-1">Add Block</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
