import { useEffect, useState } from 'react';
import { sessionService, SessionResponse, ClassGroup } from '../services/sessionService';
import { QRCodeSVG } from 'qrcode.react';

export default function SessionsPage() {
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [classGroups, setClassGroups] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [duration, setDuration] = useState(10);
  const [creating, setCreating] = useState(false);
  const [qrModal, setQrModal] = useState<SessionResponse | null>(null);

  useEffect(() => {
    Promise.all([
      sessionService.getSessions(),
      sessionService.getClassGroups(),
    ]).then(([s, g]) => {
      setSessions(s);
      setClassGroups(g);
      if (g.length > 0) setSelectedGroupId(g[0].id);
    }).finally(() => setLoading(false));
  }, []);

  const handleCreate = async () => {
    if (!selectedGroupId) return;
    setCreating(true);
    try {
      const session = await sessionService.createSession(selectedGroupId, duration);
      setSessions(prev => [session, ...prev]);
      setShowCreate(false);
      setQrModal(session);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create session');
    } finally {
      setCreating(false);
    }
  };

  const handleClose = async (id: string) => {
    try {
      const updated = await sessionService.closeSession(id);
      setSessions(prev => prev.map(s => s.id === id ? updated : s));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to close session');
    }
  };

  if (loading) {
    return <div className="page-container"><div className="animate-pulse-soft text-surface-400">Loading sessions...</div></div>;
  }

  return (
    <div className="page-container animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="page-title">Sessions</h1>
          <p className="text-surface-400 mt-1">Manage class sessions and QR codes</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Session
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
          <div className="glass-card p-8 max-w-md w-full mx-4 animate-slide-up">
            <h2 className="text-xl font-bold text-white mb-6">Create Session</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">Class Group</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="input-field"
                >
                  {classGroups.map(g => (
                    <option key={g.id} value={g.id} className="bg-surface-900">
                      {g.courseCode} - {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-surface-300 mb-2">QR Duration (minutes)</label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  min={1}
                  max={120}
                  className="input-field"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowCreate(false)} className="btn-secondary flex-1">Cancel</button>
                <button onClick={handleCreate} disabled={creating} className="btn-primary flex-1">
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {qrModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in" onClick={() => setQrModal(null)}>
          <div className="glass-card p-8 max-w-md w-full mx-4 text-center animate-slide-up" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-2">Session QR Code</h2>
            <p className="text-surface-400 text-sm mb-6">{qrModal.classGroupName} · {qrModal.courseCode}</p>

            <div className="bg-white rounded-2xl p-6 inline-block mb-6">
              <QRCodeSVG value={qrModal.qrToken} size={220} level="H" />
            </div>

            <div className="space-y-2 mb-6">
              <p className="text-surface-300 text-sm">
                Expires: <span className="text-white font-medium">{new Date(qrModal.qrExpiresAt).toLocaleTimeString()}</span>
              </p>
              <p className="text-surface-500 text-xs font-mono break-all">{qrModal.qrToken}</p>
            </div>

            <button onClick={() => setQrModal(null)} className="btn-secondary">Close</button>
          </div>
        </div>
      )}

      {/* Sessions List */}
      {sessions.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <svg className="w-16 h-16 mx-auto text-surface-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-surface-400">No sessions yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div key={session.id} className="glass-card p-5 hover:bg-white/10 transition-all duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold text-white">{session.classGroupName}</h3>
                    <span className={`badge-${session.status.toLowerCase()}`}>{session.status}</span>
                  </div>
                  <p className="text-sm text-surface-400">
                    {session.courseCode} · {new Date(session.startedAt).toLocaleString()}
                  </p>
                  <p className="text-sm text-surface-500 mt-1">
                    Attendance: {session.attendanceCount}/{session.enrolledCount}
                  </p>
                </div>
                <div className="flex gap-2">
                  {session.status === 'ACTIVE' && (
                    <>
                      <button onClick={() => setQrModal(session)} className="btn-primary text-sm py-2 px-4">
                        Show QR
                      </button>
                      <button onClick={() => handleClose(session.id)} className="btn-danger text-sm py-2 px-4">
                        Close
                      </button>
                    </>
                  )}
                  {session.status !== 'ACTIVE' && (
                    <button onClick={() => setQrModal(session)} className="btn-secondary text-sm py-2 px-4">
                      View QR
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
