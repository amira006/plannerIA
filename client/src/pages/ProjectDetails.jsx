import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, UserPlus, Trash2, Send } from 'lucide-react';
import dayjs from 'dayjs';
import api from '../services/api.js';
import KanbanBoard from '../components/KanbanBoard.jsx';
import ProjectModal from '../components/ProjectModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Avatar from '../components/Avatar.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { STATUS_COLORS, PRIORITY_COLORS } from '../utils/constants.js';

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('Member');
  const [comment, setComment] = useState('');

  const load = useCallback(() => {
    api.get(`/projects/${id}`).then((res) => setData(res.data.data)).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  if (error) return <p className="text-red-500">{error}</p>;
  if (!data) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-500 border-t-transparent" /></div>;

  const { project, tasks, stats, activity, comments } = data;
  const myRole = project.owner._id === user?.id ? 'Owner'
    : project.members.find((m) => m.user._id === user?.id)?.role || 'Member';
  const canManage = ['Owner', 'Manager'].includes(myRole);

  const saveProject = async (form) => {
    try {
      await api.put(`/projects/${project._id}`, form);
      toast('Project updated');
      setShowEdit(false);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const deleteProject = async () => {
    try {
      await api.delete(`/projects/${project._id}`);
      toast('Project deleted');
      navigate('/projects');
    } catch (err) { toast(err.message, 'error'); }
  };

  const addMember = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/projects/${project._id}/members`, { email: memberEmail, role: memberRole });
      toast('Member added');
      setMemberEmail('');
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const removeMember = async (userId) => {
    try {
      await api.delete(`/projects/${project._id}/members/${userId}`);
      toast('Member removed');
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const postComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    try {
      await api.post('/comments', { content: comment, project: project._id });
      setComment('');
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-6">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 dark:hover:text-gray-200">
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="w-4 h-4 rounded-full shrink-0" style={{ background: project.color }} />
              <h1 className="text-xl font-bold truncate">{project.title}</h1>
            </div>
            <p className="text-sm text-gray-500 mt-1">{project.description || 'No description'}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_COLORS[project.status]}`}>{project.status}</span>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${PRIORITY_COLORS[project.priority]}`}>{project.priority}</span>
              <span className="text-xs px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500">{project.category}</span>
              {project.deadline && (
                <span className="text-xs px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 flex items-center gap-1">
                  <Calendar size={11} /> Due {dayjs(project.deadline).format('MMM D, YYYY')}
                </span>
              )}
            </div>
          </div>
          {canManage && (
            <div className="flex gap-2 shrink-0">
              <button onClick={() => setShowEdit(true)} className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">Edit</button>
              {myRole === 'Owner' && (
                <button onClick={() => setShowDelete(true)} className="px-3 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700">Delete</button>
              )}
            </div>
          )}
        </div>
        <div className="mt-5">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Progress ({stats.completed}/{stats.total} tasks completed)</span>
            <span>{project.progress}%</span>
          </div>
          <div className="h-2.5 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${project.progress}%`, background: project.color }} />
          </div>
        </div>
        {/* Task stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {[
            ['Total tasks', stats.total], ['Completed', stats.completed],
            ['Pending', stats.pending], ['Overdue', stats.overdue],
          ].map(([label, value]) => (
            <div key={label} className="bg-gray-50 dark:bg-gray-800/60 rounded-lg p-3 text-center">
              <p className="text-xl font-bold">{value}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Team + side panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-3">Team members</h3>
          <div className="space-y-2">
            {project.members.map((m) => (
              <div key={m.user._id} className="flex items-center gap-2 text-sm">
                <Avatar name={m.user.name} src={m.user.avatar} />
                <span className="flex-1 truncate">{m.user.name}</span>
                <span className="text-xs text-gray-400">{m.role}</span>
                {canManage && m.role !== 'Owner' && (
                  <button onClick={() => removeMember(m.user._id)} className="text-gray-300 hover:text-red-500"><Trash2 size={14} /></button>
                )}
              </div>
            ))}
          </div>
          {canManage && (
            <form onSubmit={addMember} className="mt-4 space-y-2">
              <div className="flex gap-2">
                <input required type="email" placeholder="user@email.com" value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                <button className="px-3 py-2 rounded-lg bg-brand-600 text-white text-sm hover:bg-brand-700"><UserPlus size={16} /></button>
              </div>
              <select value={memberRole} onChange={(e) => setMemberRole(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm">
                <option>Member</option><option>Manager</option>
              </select>
            </form>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-3">Activity</h3>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {activity.length === 0 && <p className="text-sm text-gray-400">No activity yet</p>}
            {activity.map((a) => (
              <div key={a._id} className="text-sm flex gap-2">
                <Avatar name={a.user?.name} src={a.user?.avatar} size="sm" />
                <div className="min-w-0">
                  <p><span className="font-medium">{a.user?.name}</span> <span className="text-gray-500">{a.action}</span></p>
                  <p className="text-xs text-gray-400">{dayjs(a.createdAt).format('MMM D, HH:mm')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-3">Comments</h3>
          <div className="space-y-3 max-h-48 overflow-y-auto">
            {comments.length === 0 && <p className="text-sm text-gray-400">No comments yet</p>}
            {comments.map((c) => (
              <div key={c._id} className="text-sm">
                <p className="font-medium">{c.author?.name} <span className="text-xs font-normal text-gray-400">{dayjs(c.createdAt).format('MMM D, HH:mm')}</span></p>
                <p className="text-gray-600 dark:text-gray-300">{c.content}</p>
              </div>
            ))}
          </div>
          <form onSubmit={postComment} className="flex gap-2 mt-3">
            <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            <button className="px-3 py-2 rounded-lg bg-brand-600 text-white hover:bg-brand-700"><Send size={15} /></button>
          </form>
        </div>
      </div>

      {/* Kanban */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
        <h3 className="font-semibold mb-3">Tasks</h3>
        <KanbanBoard projectId={project._id} tasks={tasks} members={project.members} onRefresh={load} />
      </div>

      <ProjectModal open={showEdit} onClose={() => setShowEdit(false)} onSave={saveProject} project={project} />
      <ConfirmDialog open={showDelete} onClose={() => setShowDelete(false)} onConfirm={deleteProject}
        title="Delete project" message={`Delete "${project.title}" and all its tasks? This cannot be undone.`} />
    </div>
  );
}
