import { useState, useEffect } from 'react';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';
import { PRIORITIES, TASK_STATUSES } from '../utils/constants.js';

export default function TaskModal({ open, onClose, onSave, task, members = [], defaultStatus = 'To Do' }) {
  const [form, setForm] = useState({ title: '', description: '', priority: 'Medium', dueDate: '', assignedTo: '', status: defaultStatus, estimatedHours: 1.5 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        title: task?.title || '',
        description: task?.description || '',
        priority: task?.priority || 'Medium',
        dueDate: task?.dueDate ? task.dueDate.slice(0, 10) : '',
        assignedTo: task?.assignedTo?._id || '',
        status: task?.status || defaultStatus,
        estimatedHours: task?.estimatedHours || 1.5,
      });
    }
  }, [open, task, defaultStatus]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      ...form,
      dueDate: form.dueDate || undefined,
      assignedTo: form.assignedTo || undefined,
    });
    setSaving(false);
  };

  const input = 'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';
  const label = 'block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1';

  return (
    <Modal open={open} onClose={onClose} title={task ? 'Edit task' : 'New task'}>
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
            <label className={label}>Status</label>
            <select className={input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>Priority</label>
            <select className={input} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className={label}>Due date</label>
          <input type="date" className={input} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </div>
        <div>
          <label className={label}>Estimated effort (hours) — used by the AI planner</label>
          <input type="number" step="0.25" min="0.25" className={input} value={form.estimatedHours}
            onChange={(e) => setForm({ ...form, estimatedHours: +e.target.value })} />
        </div>
        <div>
          <label className={label}>Assign to</label>
          <select className={input} value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.user._id} value={m.user._id}>{m.user.name} ({m.role})</option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm">Cancel</button>
          <button disabled={saving} className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
            {saving ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
