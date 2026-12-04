import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Calendar } from 'lucide-react';
import dayjs from 'dayjs';
import api from '../services/api.js';
import Avatar from '../components/Avatar.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { TASK_STATUSES, PRIORITIES, PRIORITY_COLORS } from '../utils/constants.js';

export default function Tasks() {
  const toast = useToast();
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ q: '', status: '', priority: '', projectId: '', assignedOnly: false });

  useEffect(() => {
    api.get('/projects').then((r) => setProjects(r.data.data)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.q) params.q = filters.q;
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.projectId) params.projectId = filters.projectId;
      const res = await api.get('/tasks', { params });
      let data = res.data.data;
      if (filters.assignedOnly) {
        data = data.filter((t) => t.assignedTo?._id === user?.id);
      }
      setTasks(data);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, user]);

  useEffect(() => {
    const t = setTimeout(load, filters.q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load]);

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const select = 'px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">All tasks</h1>
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={filters.q} onChange={set('q')} placeholder="Search tasks…"
            className="pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <select className={select} value={filters.status} onChange={set('status')}>
          <option value="">All statuses</option>
          {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className={select} value={filters.priority} onChange={set('priority')}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select className={select} value={filters.projectId} onChange={set('projectId')}>
          <option value="">All projects</option>
          {projects.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-500 px-2">
          <input type="checkbox" checked={filters.assignedOnly} onChange={(e) => setFilters((f) => ({ ...f, assignedOnly: e.target.checked }))} className="rounded" />
          Assigned to me
        </label>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-500 border-t-transparent" /></div>
      ) : tasks.length === 0 ? (
        <p className="text-center py-20 text-gray-400">No tasks found</p>
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-200 dark:border-gray-800">
                  <th className="px-4 py-3 font-medium">Task</th>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Priority</th>
                  <th className="px-4 py-3 font-medium">Due</th>
                  <th className="px-4 py-3 font-medium">Assignee</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => {
                  const overdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Completed';
                  return (
                    <tr key={t._id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-4 py-3">
                        <Link to={`/projects/${t.projectId?._id}`} className="font-medium hover:text-brand-600 dark:hover:text-brand-400">{t.title}</Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2 text-gray-500">
                          <span className="w-2 h-2 rounded-full" style={{ background: t.projectId?.color || '#999' }} />
                          {t.projectId?.title}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={t.status}
                          onChange={async (e) => {
                            try {
                              await api.put(`/tasks/${t._id}`, { status: e.target.value });
                              load();
                            } catch (err) { toast(err.message, 'error'); }
                          }}
                          className="px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs"
                        >
                          {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3"><span className={`text-xs px-2 py-1 rounded-full font-medium ${PRIORITY_COLORS[t.priority]}`}>{t.priority}</span></td>
                      <td className={`px-4 py-3 text-xs ${overdue ? 'text-red-500 font-semibold' : 'text-gray-500'}`}>
                        {t.dueDate ? (
                          <span className="flex items-center gap-1"><Calendar size={11} />{dayjs(t.dueDate).format('MMM D, YYYY')}</span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {t.assignedTo ? (
                          <span className="flex items-center gap-2"><Avatar name={t.assignedTo.name} src={t.assignedTo.avatar} size="sm" />{t.assignedTo.name}</span>
                        ) : <span className="text-gray-400">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
