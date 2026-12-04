import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { FolderKanban, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';
import dayjs from 'dayjs';
import api from '../services/api.js';
import { STATUS_COLORS, PRIORITY_COLORS } from '../utils/constants.js';

const PIE_COLORS = ['#6366f1', '#8b5cf6', '#f59e0b', '#10b981', '#6b7280'];
const TASK_COLORS = { 'To Do': '#9ca3af', 'In Progress': '#6366f1', Review: '#f59e0b', Completed: '#10b981' };

function StatCard({ icon: Icon, label, value, tint }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${tint}`}><Icon size={22} /></div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard/stats').then((res) => setStats(res.data.data)).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-red-500">{error}</p>;
  if (!stats) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-500 border-t-transparent" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Link to="/projects" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">+ New project</Link>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={FolderKanban} label="Total projects" value={stats.totalProjects} tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40" />
        <StatCard icon={TrendingUp} label="Active projects" value={stats.activeProjects} tint="bg-violet-100 text-violet-600 dark:bg-violet-900/40" />
        <StatCard icon={CheckCircle2} label="Completed this week" value={stats.completedThisWeek} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40" />
        <StatCard icon={AlertTriangle} label="Overdue tasks" value={stats.overdueCount} tint="bg-red-100 text-red-600 dark:bg-red-900/40" />
      </div>

      {/* Overall progress */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
        <div className="flex justify-between text-sm mb-2">
          <span className="font-medium">Overall progress</span>
          <span>{stats.overallProgress}%</span>
        </div>
        <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${stats.overallProgress}%` }} />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 lg:col-span-2">
          <h3 className="font-semibold mb-4">Weekly productivity (tasks completed)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats.weekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#88888833" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#88888888" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#88888888" />
              <Tooltip />
              <Bar dataKey="completed" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-4">Projects by status</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={stats.byStatus.filter((s) => s.value > 0)} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                {stats.byStatus.map((s, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-4">Tasks by status</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={stats.tasksByStatus} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                {stats.tasksByStatus.map((s) => <Cell key={s.name} fill={TASK_COLORS[s.name]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-4">Tasks by priority</h3>
          <div className="space-y-3">
            {stats.tasksByPriority.map((p) => {
              const total = stats.tasksByPriority.reduce((s, x) => s + x.value, 0) || 1;
              return (
                <div key={p.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className={PRIORITY_COLORS[p.name]?.split(' ')[1]}>{p.name}</span>
                    <span className="text-gray-500">{p.value}</span>
                  </div>
                  <div className="h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-500 rounded-full" style={{ width: `${(p.value / total) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-4">Upcoming deadlines</h3>
          <div className="space-y-3">
            {stats.upcomingDeadlines.length === 0 && <p className="text-sm text-gray-400">No upcoming deadlines</p>}
            {stats.upcomingDeadlines.map((p) => (
              <Link to={`/projects/${p._id}`} key={p._id} className="flex items-center gap-3 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg p-2 -m-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                <span className="truncate flex-1">{p.title}</span>
                <span className="text-xs text-gray-400 shrink-0">{dayjs(p.deadline).format('MMM D')}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-4">Recent projects</h3>
          <div className="space-y-2">
            {stats.recentProjects.length === 0 && <p className="text-sm text-gray-400">No projects yet</p>}
            {stats.recentProjects.map((p) => (
              <Link to={`/projects/${p._id}`} key={p._id} className="flex items-center justify-between text-sm p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                  <span className="truncate">{p.title}</span>
                </span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[p.status]}`}>{p.status}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="font-semibold mb-4">Recent tasks</h3>
          <div className="space-y-2">
            {stats.recentTasks.length === 0 && <p className="text-sm text-gray-400">No tasks yet</p>}
            {stats.recentTasks.map((t) => (
              <Link to={`/projects/${t.projectId?._id}`} key={t._id} className="flex items-center justify-between text-sm p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">
                <span className="truncate">{t.title}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${PRIORITY_COLORS[t.priority]}`}>{t.priority}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
