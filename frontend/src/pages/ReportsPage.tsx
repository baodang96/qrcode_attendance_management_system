import { useEffect, useState } from 'react';
import { reportService, ReportResponse } from '../services/reportService';
import StatsCard from '../components/StatsCard';

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<ReportResponse | null>(null);

  useEffect(() => {
    reportService.getReports().then((data) => {
      setReports(data);
      if (data.length > 0) setSelectedReport(data[0]);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="page-container"><div className="animate-pulse-soft text-surface-400">Loading reports...</div></div>;
  }

  return (
    <div className="page-container animate-fade-in">
      <div className="mb-8">
        <h1 className="page-title">Attendance Reports</h1>
        <p className="text-surface-400 mt-1">View attendance statistics and trends</p>
      </div>

      {reports.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <svg className="w-16 h-16 mx-auto text-surface-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-surface-400">No report data available</p>
          <p className="text-surface-500 text-sm mt-1">Create sessions and record attendance to generate reports</p>
        </div>
      ) : (
        <>
          {/* Class Group Selector */}
          <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
            {reports.map((report) => (
              <button
                key={report.classGroupId}
                onClick={() => setSelectedReport(report)}
                className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                  selectedReport?.classGroupId === report.classGroupId
                    ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                    : 'bg-white/5 text-surface-400 border border-white/5 hover:bg-white/10'
                }`}
              >
                {report.courseCode} - {report.classGroupName}
              </button>
            ))}
          </div>

          {selectedReport && (
            <div className="animate-fade-in">
              {/* Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <StatsCard
                  label="Total Sessions"
                  value={selectedReport.totalSessions}
                  color="primary"
                  icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>}
                />
                <StatsCard
                  label="Enrolled Students"
                  value={selectedReport.totalEnrolled}
                  color="warning"
                  icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                />
                <StatsCard
                  label="Avg Attendance"
                  value={`${selectedReport.averageAttendancePercent}%`}
                  color="accent"
                  icon={<svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
                />
              </div>

              {/* Session Details Table */}
              <div className="glass-card overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10">
                  <h2 className="text-lg font-semibold text-white">Session Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="text-left px-6 py-3 text-sm font-medium text-surface-400">#</th>
                        <th className="text-left px-6 py-3 text-sm font-medium text-surface-400">Date</th>
                        <th className="text-left px-6 py-3 text-sm font-medium text-surface-400">Attended</th>
                        <th className="text-left px-6 py-3 text-sm font-medium text-surface-400">Enrolled</th>
                        <th className="text-left px-6 py-3 text-sm font-medium text-surface-400">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedReport.sessions.map((session, idx) => (
                        <tr key={session.sessionId} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="px-6 py-3 text-sm text-surface-400">{idx + 1}</td>
                          <td className="px-6 py-3 text-sm text-white">
                            {new Date(session.startedAt).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-3 text-sm text-white font-medium">{session.attendedCount}</td>
                          <td className="px-6 py-3 text-sm text-surface-300">{session.enrolledCount}</td>
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    session.attendancePercent >= 75
                                      ? 'bg-accent-500'
                                      : session.attendancePercent >= 50
                                        ? 'bg-yellow-500'
                                        : 'bg-red-500'
                                  }`}
                                  style={{ width: `${Math.min(session.attendancePercent, 100)}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium text-white">{session.attendancePercent}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
