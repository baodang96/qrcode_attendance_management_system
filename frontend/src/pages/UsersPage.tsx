import { useEffect, useState } from 'react';
import api from '../services/api';

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('ALL');

  useEffect(() => {
    api.get('/admin/users').then((res) => setUsers(res.data)).finally(() => setLoading(false));
  }, []);

  const filtered = filter === 'ALL' ? users : users.filter(u => u.role === filter);

  if (loading) {
    return <div className="page-container"><div className="animate-pulse-soft text-surface-400">Loading users...</div></div>;
  }

  return (
    <div className="page-container animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="text-surface-400 mt-1">Manage system users and roles</p>
        </div>
      </div>

      {/* Role Filter */}
      <div className="flex gap-2 mb-6">
        {['ALL', 'ADMIN', 'LECTURER', 'STUDENT'].map((role) => (
          <button
            key={role}
            onClick={() => setFilter(role)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filter === role
                ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                : 'bg-white/5 text-surface-400 border border-white/5 hover:bg-white/10'
            }`}
          >
            {role} {role !== 'ALL' ? `(${users.filter(u => u.role === role).length})` : `(${users.length})`}
          </button>
        ))}
      </div>

      {/* Users Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Name</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Email</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Role</th>
                <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Created</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white text-sm font-bold">
                        {user.name.charAt(0)}
                      </div>
                      <span className="text-sm font-medium text-white">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-surface-300">{user.email}</td>
                  <td className="px-6 py-4">
                    <span className={`badge ${
                      user.role === 'ADMIN' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                      user.role === 'LECTURER' ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30' :
                      'bg-accent-500/20 text-accent-400 border border-accent-500/30'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-surface-400">
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
