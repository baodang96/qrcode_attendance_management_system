import { useEffect, useState } from 'react';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';
import { useAuth } from '../contexts/AuthContext';

export default function AttendancePage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === 'STUDENT') {
      attendanceService.getMyAttendance().then(setRecords).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user]);

  if (loading) {
    return <div className="page-container"><div className="animate-pulse-soft text-surface-400">Loading attendance...</div></div>;
  }

  return (
    <div className="page-container animate-fade-in">
      <div className="mb-8">
        <h1 className="page-title">My Attendance</h1>
        <p className="text-surface-400 mt-1">Your attendance history across all sessions</p>
      </div>

      {records.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <svg className="w-16 h-16 mx-auto text-surface-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <p className="text-surface-400">No attendance records yet</p>
          <p className="text-surface-500 text-sm mt-1">Scan a QR code during class to submit attendance</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Date & Time</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Session</th>
                  <th className="text-left px-6 py-4 text-sm font-medium text-surface-400">Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 text-sm text-white">
                      {new Date(record.scannedAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-surface-300">
                      {record.sessionId.substring(0, 8)}...
                    </td>
                    <td className="px-6 py-4">
                      <span className={`badge-${record.verificationStatus.toLowerCase()}`}>
                        {record.verificationStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
