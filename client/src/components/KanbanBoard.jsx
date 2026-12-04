import { useState } from 'react';
import { Plus } from 'lucide-react';
import TaskCard from './TaskCard.jsx';
import TaskModal from './TaskModal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import api from '../services/api.js';
import { useToast } from './Toast.jsx';
import { TASK_STATUSES } from '../utils/constants.js';

const COLUMN_STYLES = {
  'To Do': 'bg-gray-500', 'In Progress': 'bg-indigo-500', Review: 'bg-amber-500', Completed: 'bg-emerald-500',
};

export default function KanbanBoard({ projectId, tasks, members, onRefresh }) {
  const toast = useToast();
  const [dragOver, setDragOver] = useState(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState('To Do');
  const [editingTask, setEditingTask] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const handleDrop = async (e, status) => {
    e.preventDefault();
    setDragOver(null);
    const taskId = e.dataTransfer.getData('text/plain');
    const task = tasks.find((t) => t._id === taskId);
    if (!task || task.status === status) return;
    try {
      await api.put(`/tasks/${taskId}`, { status });
      onRefresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleSave = async (data) => {
    try {
      if (editingTask) await api.put(`/tasks/${editingTask._id}`, data);
      else await api.post('/tasks', { ...data, projectId });
      toast(editingTask ? 'Task updated' : 'Task created');
      setShowTaskModal(false);
      setEditingTask(null);
      onRefresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/tasks/${deleting._id}`);
      toast('Task deleted');
      setDeleting(null);
      onRefresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="flex justify-end mb-3">
        <button
          onClick={() => { setEditingTask(null); setDefaultStatus('To Do'); setShowTaskModal(true); }}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700"
        >
          <Plus size={16} /> Add task
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks.filter((t) => t.status === status);
          return (
            <div
              key={status}
              onDragOver={(e) => { e.preventDefault(); setDragOver(status); }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => handleDrop(e, status)}
              className={`rounded-xl bg-gray-100 dark:bg-gray-800/60 p-3 min-h-[300px] transition-colors ${dragOver === status ? 'ring-2 ring-brand-400' : ''}`}
            >
              <div className="flex items-center gap-2 px-1 pb-3">
                <span className={`w-2 h-2 rounded-full ${COLUMN_STYLES[status]}`} />
                <span className="font-semibold text-sm">{status}</span>
                <span className="text-xs text-gray-400 ml-auto">{columnTasks.length}</span>
              </div>
              <div className="space-y-2">
                {columnTasks.map((t) => (
                  <div key={t._id} onClick={() => { setEditingTask(t); setShowTaskModal(true); }}>
                    <TaskCard task={t} onDelete={(task) => setDeleting(task)} />
                  </div>
                ))}
                {columnTasks.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-6">Drop tasks here</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <TaskModal
        open={showTaskModal}
        onClose={() => { setShowTaskModal(false); setEditingTask(null); }}
        onSave={handleSave}
        task={editingTask}
        members={members}
        defaultStatus={defaultStatus}
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Delete task"
        message={`Delete "${deleting?.title}"? This cannot be undone.`}
      />
    </div>
  );
}
