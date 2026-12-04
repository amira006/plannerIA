import { useState, useEffect } from 'react';
import Modal from './Modal.jsx';
import { PROJECT_STATUSES, PRIORITIES } from '../utils/constants.js';

const COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#ef4444'];

export default function ProjectModal({ open, onClose, onSave, project }) {
  const [form, setForm] = useState({
    title: '', description: '', category: 'General', status: 'Planning',
    priority: 'Medium', startDate: '', deadline: '', color: COLORS[0],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        title: project?.title || '',
        description: project?.description || '',
        category: project?.category || 'General',
        status: project?.status || 'Planning',
        priority: project?.priority || 'Medium',
        startDate: project?.startDate ? project.startDate.slice(0, 10) : '',
        deadline: project?.deadline ? project.deadline.slice(0, 10) : '',
        color: project?.color || COLORS[0],
      });
    }
  }, [open, project]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      ...form,
      startDate: form.startDate || undefined,
      deadline: form.deadline || undefined,
    });
    setSaving(false);
  };

  const input = 'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';
  const label = 'block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1';

  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit project' : 'New project'} wide>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={label}>Title *</label>
          <input required className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div>
          <label className={label}>Description</label>
          <textarea rows={3} className={input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Category</label>
            <input className={input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </div>
          <div>
            <label className={label}>Color</label>
            <div className="flex gap-2 pt-1">
              {COLORS.map((c) => (
                <button
                  type="button" key={c}
                  onClick={() => setForm({ ...form, color: c })}
                  className={`w-7 h-7 rounded-full border-2 ${form.color === c ? 'border-gray-900 dark:border-white scale-110' : 'border-transparent'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Status</label>
            <select className={input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>Priority</label>
            <select className={input} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Start date</label>
            <input type="date" className={input} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </div>
          <div>
            <label className={label}>Deadline</label>
            <input type="date" className={input} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm">Cancel</button>
          <button disabled={saving} className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
            {saving ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
