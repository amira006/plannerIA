import { useEffect, useState, useCallback } from 'react';
import { Plus, Search } from 'lucide-react';
import api from '../services/api.js';
import ProjectCard from '../components/ProjectCard.jsx';
import ProjectModal from '../components/ProjectModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { PROJECT_STATUSES, PRIORITIES } from '../utils/constants.js';

export default function Projects() {
  const toast = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (q) params.q = q;
      if (status) params.status = status;
      if (priority) params.priority = priority;
      params.sort = sort;
      const res = await api.get('/projects', { params });
      setProjects(res.data.data);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, status, priority, sort]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleSave = async (data) => {
    try {
      if (editing) await api.put(`/projects/${editing._id}`, data);
      else await api.post('/projects', data);
      toast(editing ? 'Project updated' : 'Project created');
      setShowModal(false);
      setEditing(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/projects/${deleting._id}`);
      toast('Project deleted');
      setDeleting(null);
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const select = 'px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Projects</h1>
        <button onClick={() => { setEditing(null); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">
          <Plus size={16} /> New project
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects…"
            className="pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <select className={select} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className={select} value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select className={select} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="-createdAt">Newest</option>
          <option value="createdAt">Oldest</option>
          <option value="deadline">Deadline (asc)</option>
          <option value="-deadline">Deadline (desc)</option>
          <option value="title">Title A-Z</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-500 border-t-transparent" /></div>
      ) : projects.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg font-medium">No projects found</p>
          <p className="text-sm mt-1">Create your first project to get started</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <ProjectCard key={p._id} project={p} onEdit={(proj) => { setEditing(proj); setShowModal(true); }} onDelete={setDeleting} />
          ))}
        </div>
      )}

      <ProjectModal open={showModal} onClose={() => { setShowModal(false); setEditing(null); }} onSave={handleSave} project={editing} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete}
        title="Delete project" message={`Delete "${deleting?.title}" and all its tasks? This cannot be undone.`} />
    </div>
  );
}
