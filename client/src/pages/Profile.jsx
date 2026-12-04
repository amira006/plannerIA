import { useState } from 'react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Avatar from '../components/Avatar.jsx';
import dayjs from 'dayjs';

const inp = 'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({ name: user?.name || '', avatar: user?.avatar || '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirm: '' });

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', profile);
      await refreshUser();
      toast('Profile updated');
    } catch (err) { toast(err.message, 'error'); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pwd.newPassword !== pwd.confirm) return toast('Passwords do not match', 'error');
    try {
      await api.put('/auth/password', pwd);
      toast('Password changed');
      setPwd({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Profile</h1>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 flex items-center gap-4">
        <Avatar name={user?.name} src={user?.avatar} size="lg" />
        <div>
          <p className="font-semibold">{user?.name}</p>
          <p className="text-sm text-gray-500">{user?.email}</p>
          <p className="text-xs text-gray-400 mt-1">Member since {dayjs(user?.createdAt).format('MMMM D, YYYY')}</p>
        </div>
      </div>

      <form onSubmit={saveProfile} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <h3 className="font-semibold">Edit profile</h3>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Name</label>
          <input className={inp} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Avatar URL</label>
          <input className={inp} placeholder="https://…" value={profile.avatar} onChange={(e) => setProfile({ ...profile, avatar: e.target.value })} />
        </div>
        <button className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">Save changes</button>
      </form>

      <form onSubmit={savePassword} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <h3 className="font-semibold">Change password</h3>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Current password</label>
          <input type="password" required className={inp} value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">New password</label>
          <input type="password" required className={inp} value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Confirm new password</label>
          <input type="password" required className={inp} value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} />
        </div>
        <button className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700">Change password</button>
      </form>
    </div>
  );
}
