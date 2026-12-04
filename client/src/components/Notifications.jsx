import { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import api from '../services/api.js';
import dayjs from 'dayjs';

export default function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const load = async () => {
    try {
      const res = await api.get('/notifications');
      setItems(res.data.data);
      setUnread(res.data.unread);
    } catch { /* ignore */ }
  };

  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, []);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const markAll = async () => {
    await api.put('/notifications/read-all');
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800">
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-xl z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-800">
            <span className="font-semibold text-sm">Notifications</span>
            <button onClick={markAll} className="text-xs text-brand-600 dark:text-brand-400 hover:underline">Mark all read</button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && <p className="p-4 text-sm text-gray-500">No notifications</p>}
            {items.map((n) => (
              <div key={n._id} className={`px-4 py-3 border-b border-gray-100 dark:border-gray-800 text-sm ${n.read ? 'opacity-60' : ''}`}>
                <p>{n.message}</p>
                <p className="text-xs text-gray-400 mt-1">{dayjs(n.createdAt).fromNow ? dayjs(n.createdAt).fromNow() : dayjs(n.createdAt).format('MMM D, HH:mm')}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
