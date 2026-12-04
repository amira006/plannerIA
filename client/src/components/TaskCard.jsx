import { Calendar, Trash2, GripVertical } from 'lucide-react';
import dayjs from 'dayjs';
import Avatar from './Avatar.jsx';
import { PRIORITY_COLORS } from '../utils/constants.js';

export default function TaskCard({ task, onDelete }) {
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'Completed';
  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', task._id)}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
    >
      <div className="flex items-start gap-1">
        <GripVertical size={15} className="text-gray-300 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{task.title}</p>
          {task.description && <p className="text-xs text-gray-500 mt-1 line-clamp-2">{task.description}</p>}
        </div>
        <button onClick={() => onDelete(task)} className="text-gray-300 hover:text-red-500 shrink-0"><Trash2 size={14} /></button>
      </div>
      <div className="flex items-center justify-between mt-3">
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${PRIORITY_COLORS[task.priority]}`}>{task.priority}</span>
        {task.dueDate && (
          <span className={`flex items-center gap-1 text-[11px] ${overdue ? 'text-red-500 font-semibold' : 'text-gray-400'}`}>
            <Calendar size={11} /> {dayjs(task.dueDate).format('MMM D')}{overdue && ' · overdue'}
          </span>
        )}
      </div>
      {task.assignedTo && (
        <div className="flex items-center gap-1.5 mt-2">
          <Avatar name={task.assignedTo.name} src={task.assignedTo.avatar} size="sm" />
          <span className="text-[11px] text-gray-500">{task.assignedTo.name}</span>
        </div>
      )}
    </div>
  );
}
