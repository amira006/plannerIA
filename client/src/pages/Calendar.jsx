import { useEffect, useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import dayjs from 'dayjs';
import api from '../services/api.js';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const TYPE_COLORS = { Task: 'bg-indigo-500', Project: 'bg-emerald-500', Personal: 'bg-amber-500' };

export default function CalendarPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [current, setCurrent] = useState(dayjs());
  const [events, setEvents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', date: '', type: 'Personal', project: '' });

  useEffect(() => {
    api.get('/projects').then((r) => setProjects(r.data.data)).catch(() => {});
  }, []);

  const load = () => {
    api.get('/events', { params: { month: current.format('YYYY-MM') } })
      .then((r) => setEvents(r.data.data))
      .catch((e) => toast(e.message, 'error'));
  };
  useEffect(load, [current]);

  const days = useMemo(() => {
    const start = current.startOf('month').startOf('week');
    return Array.from({ length: 42 }, (_, i) => start.add(i, 'day'));
  }, [current]);

  const eventsFor = (day) => events.filter((e) => dayjs(e.date).isSame(day, 'day'));

  const openNew = (day) => {
    setForm({ title: '', description: '', date: day.format('YYYY-MM-DD'), type: 'Personal', project: '' });
    setSelectedDay(day);
    setShowModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post('/events', { ...form, project: form.project || undefined });
      toast('Event created');
      setShowModal(false);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const remove = async () => {
    try {
      await api.delete(`/events/${deleting._id}`);
      toast('Event deleted');
      setDeleting(null);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const inp = 'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Calendar</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => setCurrent(current.subtract(1, 'month'))} className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800"><ChevronLeft size={18} /></button>
          <span className="font-semibold w-36 text-center">{current.format('MMMM YYYY')}</span>
          <button onClick={() => setCurrent(current.add(1, 'month'))} className="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800"><ChevronRight size={18} /></button>
          <button onClick={() => setCurrent(dayjs())} className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">Today</button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-medium text-gray-500 mb-1">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day, i) => {
          const inMonth = day.month() === current.month();
          const evts = eventsFor(day);
          const isToday = day.isSame(dayjs(), 'day');
          return (
            <div
              key={i}
              onClick={() => openNew(day)}
              className={`min-h-[90px] rounded-lg border p-1.5 cursor-pointer transition-colors ${
                inMonth
                  ? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-brand-400'
                  : 'bg-gray-50 dark:bg-gray-900/50 border-gray-100 dark:border-gray-800/50 opacity-50'
              } ${isToday ? 'ring-2 ring-brand-500' : ''}`}
            >
              <div className={`text-xs font-medium ${isToday ? 'text-brand-600' : ''}`}>{day.date()}</div>
              <div className="space-y-0.5 mt-1">
                {evts.slice(0, 3).map((e) => (
                  <div
                    key={e._id}
                    onClick={(ev) => { ev.stopPropagation(); setDeleting(e); }}
                    className={`${TYPE_COLORS[e.type]} text-white text-[10px] rounded px-1 py-0.5 truncate`}
                    title={`${e.title} (${e.type}) — click to delete`}
                  >
                    {e.title}
                  </div>
                ))}
                {evts.length > 3 && <div className="text-[10px] text-gray-400">+{evts.length - 3} more</div>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex gap-4 text-xs text-gray-500">
        {Object.entries(TYPE_COLORS).map(([type, cls]) => (
          <span key={type} className="flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded ${cls}`} /> {type} events</span>
        ))}
        <span className="flex items-center gap-1.5"><Plus size={12} /> Click a day to add an event</span>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={`New event — ${selectedDay?.format('MMM D, YYYY')}`}>
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Title *</label>
            <input required className={inp} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Description</label>
            <textarea rows={2} className={inp} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Type</label>
              <select className={inp} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option>Personal</option><option>Task</option><option>Project</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Project (optional)</label>
              <select className={inp} value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>
                <option value="">—</option>
                {projects.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm">Cancel</button>
            <button className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">Create event</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove}
        title="Delete event" message={`Delete "${deleting?.title}"?`} />
    </div>
  );
}
