import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { sessionService, SessionResponse } from '../services/sessionService';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';
import StatsCard from '../components/StatsCard';

export default function Dashboard() {
  const { user } = useAuth();

  if (user?.role === 'STUDENT') return <StudentDashboard />;
  return <LecturerDashboard />;
}

function LecturerDashboard() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<SessionResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    sessionService.getSessions().then(setSessions).finally(() => setLoading(false));
  }, []);

  const activeSessions = sessions.filter(s => s.status === 'ACTIVE');
  const totalAttendance = sessions.reduce((sum, s) => sum + s.attendanceCount, 0);
  const totalEnrolled = sessions.length > 0 ? sessions[0].enrolledCount : 0;

  if (loading) {
    return <div className="page-container"><div className="animate-pulse-soft text-surface-400">Loading dashboard...</div></div>;
  }

  return (
    <div className="page-container animate-fade-in">
      <div className="mb-8">
        <h1 className="page-title">Welcome back, {user?.name}</h1>
        <p className="text-surface-400 mt-2">Here's your attendance overview</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatsCard
          label="Total Sessions"
          value={sessions.length}
          color="primary"
          icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
        />
        <StatsCard
          label="Active Now"
          value={activeSessions.length}
          color="accent"
          icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728M9.172 14.828a4 4 0 010-5.656m5.656 0a4 4 0 010 5.656M12 12h.01" /></svg>}
        />
        <StatsCard
          label="Total Attendance"
          value={totalAttendance}
          color="primary"
          icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
        />
        <StatsCard
          label="Enrolled Students"
          value={totalEnrolled}
          color="warning"
          icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>}
        />
      </div>

      {/* Recent Sessions */}
      <div className="glass-card p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Recent Sessions</h2>
        {sessions.length === 0 ? (
          <p className="text-surface-400">No sessions yet. Create your first session from the Sessions page.</p>
        ) : (
          <div className="space-y-3">
            {sessions.slice(0, 5).map((session) => (
              <div key={session.id} className="flex items-center justify-between bg-white/5 rounded-xl p-4 hover:bg-white/10 transition-all">
                <div>
                  <p className="font-medium text-white">{session.classGroupName}</p>
                  <p className="text-sm text-surface-400">{session.courseCode} · {new Date(session.startedAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-surface-300">{session.attendanceCount}/{session.enrolledCount}</span>
                  <span className={`badge-${session.status.toLowerCase()}`}>{session.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StudentDashboard() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    attendanceService.getMyAttendance().then(setRecords).finally(() => setLoading(false));
  }, []);

  const verified = records.filter(r => r.verificationStatus === 'VERIFIED');

  if (loading) {
    return <div className="page-container"><div className="animate-pulse-soft text-surface-400">Loading dashboard...</div></div>;
  }

  return (
    <div className="page-container animate-fade-in">
      <div className="mb-8">
        <h1 className="page-title">Welcome, {user?.name}</h1>
        <p className="text-surface-400 mt-2">Your attendance overview</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <StatsCard
          label="Sessions Attended"
          value={verified.length}
          color="accent"
          icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
        />
        <StatsCard
          label="Total Records"
          value={records.length}
          color="primary"
          icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>}
        />
      </div>

      <div className="glass-card p-6">
        <h2 className="text-xl font-semibold text-white mb-4">Recent Attendance</h2>
        {records.length === 0 ? (
          <p className="text-surface-400">No attendance records yet. Scan a QR code to submit attendance.</p>
        ) : (
          <div className="space-y-3">
            {records.slice(0, 10).map((record) => (
              <div key={record.id} className="flex items-center justify-between bg-white/5 rounded-xl p-4">
                <div>
                  <p className="text-sm text-surface-400">{new Date(record.scannedAt).toLocaleString()}</p>
                </div>
                <span className={`badge-${record.verificationStatus.toLowerCase()}`}>{record.verificationStatus}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
