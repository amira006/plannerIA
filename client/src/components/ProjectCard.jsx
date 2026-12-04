import { Link } from 'react-router-dom';
import { Calendar, Trash2, Pencil } from 'lucide-react';
import dayjs from 'dayjs';
import { STATUS_COLORS, PRIORITY_COLORS } from '../utils/constants.js';

export default function ProjectCard({ project, onEdit, onDelete }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/projects/${project._id}`} className="flex items-center gap-2 min-w-0">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ background: project.color || '#6366f1' }} />
          <h3 className="font-semibold truncate hover:text-brand-600 dark:hover:text-brand-400">{project.title}</h3>
        </Link>
        <div className="flex gap-1 shrink-0">
          <button onClick={() => onEdit(project)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400"><Pencil size={15} /></button>
          <button onClick={() => onDelete(project)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-red-500"><Trash2 size={15} /></button>
        </div>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 line-clamp-2 min-h-[2.5rem]">{project.description || 'No description'}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_COLORS[project.status]}`}>{project.status}</span>
        <span className={`text-xs px-2 py-1 rounded-full font-medium ${PRIORITY_COLORS[project.priority]}`}>{project.priority}</span>
      </div>
      <div className="mt-4">
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>Progress</span><span>{project.progress}%</span>
        </div>
        <div className="h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${project.progress}%` }} />
        </div>
      </div>
      <div className="flex items-center justify-between mt-4 text-xs text-gray-500 dark:text-gray-400">
        <span className="flex items-center gap-1"><Calendar size={13} />
          {project.deadline ? dayjs(project.deadline).format('MMM D, YYYY') : 'No deadline'}
        </span>
        <span>{project.members?.length || 0} member(s)</span>
      </div>
    </div>
  );
}
