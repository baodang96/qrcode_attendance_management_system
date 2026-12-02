import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { scoreService, ScoreConfig, StudentScoreSummary, ClassScoreStatistics } from '../services/scoreService';
import { classService, ClassGroupDto } from '../services/classService';

/**
 * Component trang quản lý điểm chuyên cần dành cho giảng viên theo từng lớp học phần.
 * Cách hoạt động: Lấy mã lớp học phần `classGroupId` từ tham số URL, gọi API tải thông tin lớp,
 * cấu hình quy tắc tính điểm, bảng điểm tổng hợp của sinh viên và số liệu thống kê theo buổi học.
 * Cho phép giảng viên chuyển đổi giữa 3 tab (Bảng điểm, Thống kê, Cấu hình), tìm kiếm sinh viên,
 * tính toán lại điểm tự động cho toàn lớp hoặc mở hộp thoại điều chỉnh điểm thủ công từng buổi.
 * Tác giả: baodang96
 * @author baodang96
 */
export default function ScoreManagementPage() {
  // Tham số mã định danh lớp học phần lấy từ đường dẫn URL hiện tại
  const { classGroupId } = useParams<{ classGroupId: string }>();

  // State lưu trữ thông tin chi tiết của lớp học phần đang xem (tên lớp, mã môn, tên môn)
  const [classInfo, setClassInfo] = useState<ClassGroupDto | null>(null);
  // State lưu trữ cấu hình quy tắc tính điểm chuyên cần của lớp (trạng thái bật/tắt, điểm mặc định, điểm trừ vắng/trễ)
  const [config, setConfig] = useState<ScoreConfig | null>(null);
  // State lưu trữ danh sách bảng điểm chuyên cần tổng hợp của tất cả sinh viên trong lớp
  const [scores, setScores] = useState<StudentScoreSummary[]>([]);
  // State lưu trữ dữ liệu thống kê điểm chuyên cần của cả lớp và điểm trung bình theo từng buổi học
  const [stats, setStats] = useState<ClassScoreStatistics | null>(null);

  // State quản lý tab giao diện đang được chọn hiển thị ('SCORES': Bảng điểm, 'STATS': Thống kê, 'CONFIG': Cấu hình)
  const [activeTab, setActiveTab] = useState<'CONFIG' | 'SCORES' | 'STATS'>('SCORES');
  // State theo dõi trạng thái đang tải dữ liệu ban đầu của trang để hiển thị màn hình chờ
  const [loading, setLoading] = useState(true);
  // State theo dõi trạng thái đang gửi yêu cầu lưu cấu hình quy tắc điểm lên máy chủ
  const [savingConfig, setSavingConfig] = useState(false);
  // State theo dõi trạng thái đang thực hiện tính toán lại điểm chuyên cần tự động cho toàn lớp
  const [calculating, setCalculating] = useState(false);
  // State lưu từ khóa tìm kiếm sinh viên theo họ tên hoặc địa chỉ email trên bảng điểm
  const [searchTerm, setSearchTerm] = useState('');
  // State lưu thông báo phản hồi (thành công hoặc lỗi) hiển thị trên đầu trang sau các thao tác
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit Score Modal State
  // State lưu thông tin điểm buổi học của sinh viên đang được mở trong hộp thoại chỉnh sửa thủ công (null khi đóng modal)
  const [editingScore, setEditingScore] = useState<{
    // Mã định danh buổi học cần điều chỉnh điểm
    sessionId: string;
    // Mã định danh của sinh viên được điều chỉnh điểm
    studentId: string;
    // Họ và tên của sinh viên hiển thị trên hộp thoại chỉnh sửa
    studentName: string;
    // Giá trị điểm cộng/trừ hiện tại của buổi học đang được chỉnh sửa
    currentScore: number;
    // Lý do giảng viên điều chỉnh điểm thủ công (bắt buộc nhập)
    reason: string;
    // Số thứ tự của buổi học dùng để hiển thị tiêu đề hộp thoại
    sessionNumber?: number;
    // Thời gian bắt đầu buổi học dùng để hiển thị ngày học trên hộp thoại
    sessionStartedAt?: string;
  } | null>(null);
  // State theo dõi trạng thái đang lưu điểm điều chỉnh thủ công của sinh viên lên máy chủ
  const [savingScore, setSavingScore] = useState(false);

  /**
   * Hook useEffect theo dõi sự thay đổi của `classGroupId` để tự động tải dữ liệu điểm chuyên cần khi vào trang hoặc đổi lớp.
   * Tác giả: baodang96
   */
  useEffect(() => {
    if (classGroupId) {
      loadData();
    }
  }, [classGroupId]);

  /**
   * Hàm bất đồng bộ tải toàn bộ dữ liệu cần thiết cho trang quản lý điểm chuyên cần của lớp học phần.
   * Cách hoạt động: Kiểm tra `classGroupId`, bật trạng thái `loading`, truy vấn danh sách lớp để tìm thông tin lớp hiện tại,
   * lấy cấu hình điểm chuyên cần; nếu tính năng tính điểm đang bật thì gọi song song API lấy danh sách điểm sinh viên
   * và thống kê lớp, sắp xếp danh sách buổi học tăng dần theo số thứ tự buổi hoặc thời gian bắt đầu rồi cập nhật vào state.
   * Nếu xảy ra lỗi sẽ ghi log và hiển thị thông báo lỗi cho người dùng, cuối cùng tắt `loading`.
   * Tác giả: baodang96
   */
  const loadData = async () => {
    if (!classGroupId) return;
    setLoading(true);
    try {
      // Get class info
      // Danh sách tất cả các nhóm lớp học phần lấy từ API để tra cứu thông tin lớp hiện tại
      const groups = await classService.getClassGroups();
      // Thông tin nhóm lớp học phần khớp với mã `classGroupId` trên URL
      const group = groups.find((g) => String(g.id) === String(classGroupId));
      if (group) setClassInfo(group);

      // Get config
      // Cấu hình quy tắc tính điểm chuyên cần hiện tại của lớp học phần lấy từ máy chủ
      const cfg = await scoreService.getScoreConfig(classGroupId);
      setConfig(cfg);

      // If enabled, load scores and stats
      if (cfg.enabled) {
        // Kết quả gọi song song hai API: dữ liệu bảng điểm sinh viên (`scoreData`) và dữ liệu thống kê lớp (`statData`)
        const [scoreData, statData] = await Promise.all([
          scoreService.getClassScores(classGroupId),
          scoreService.getClassStatistics(classGroupId),
        ]);

        // Danh sách điểm tổng hợp của từng sinh viên sau khi đã sắp xếp mảng điểm các buổi theo thứ tự buổi hoặc thời gian tăng dần
        const sortedScores = (scoreData || []).map((s) => ({
          ...s,
          sessionScores: [...(s.sessionScores || [])].sort((a, b) => {
            if (a.sessionNumber != null && b.sessionNumber != null) {
              return a.sessionNumber - b.sessionNumber;
            }
            if (a.sessionStartedAt && b.sessionStartedAt) {
              return new Date(a.sessionStartedAt).getTime() - new Date(b.sessionStartedAt).getTime();
            }
            return 0;
          }),
        }));

        // Dữ liệu thống kê điểm của lớp sau khi đã sắp xếp danh sách thống kê từng buổi theo số thứ tự buổi hoặc thời gian bắt đầu
        const sortedStats = statData
          ? {
              ...statData,
              sessionStatistics: [...(statData.sessionStatistics || [])].sort((a, b) => {
                if (a.sessionNumber != null && b.sessionNumber != null) {
                  return a.sessionNumber - b.sessionNumber;
                }
                if (a.startedAt && b.startedAt) {
                  return new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime();
                }
                return 0;
              }),
            }
          : null;

        setScores(sortedScores);
        setStats(sortedStats);
      }
    } catch (err: any) {
      console.error(err);
      setMessage({ type: 'error', text: 'Không thể tải dữ liệu điểm chuyên cần' });
    } finally {
      setLoading(false);
    }
  };

  /**
   * Hàm xử lý sự kiện submit biểu mẫu lưu cấu hình quy tắc tính điểm chuyên cần của lớp.
   * Cách hoạt động: Ngăn hành vi tải lại trang mặc định của form (`e.preventDefault()`), kiểm tra `classGroupId` và `config`,
   * gửi dữ liệu cấu hình mới lên API `scoreService.saveScoreConfig`, cập nhật lại state `config`, hiển thị thông báo thành công
   * và gọi lại `loadData()` nếu chức năng tính điểm đang được bật; bắt lỗi nếu API thất bại và tắt trạng thái `savingConfig`.
   * Tác giả: baodang96
   */
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classGroupId || !config) return;

    setSavingConfig(true);
    setMessage(null);
    try {
      // Đối tượng cấu hình điểm chuyên cần mới nhất được máy chủ trả về sau khi lưu thành công
      const updated = await scoreService.saveScoreConfig(classGroupId, config);
      setConfig(updated);
      setMessage({ type: 'success', text: 'Đã lưu cấu hình điểm chuyên cần thành công!' });
      
      // Reload full scores if enabled
      if (updated.enabled) {
        await loadData();
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Lỗi khi lưu cấu hình' });
    } finally {
      setSavingConfig(false);
    }
  };

  /**
   * Hàm xử lý sự kiện khi giảng viên nhấn nút tính toán lại toàn bộ điểm chuyên cần tự động cho lớp học phần.
   * Cách hoạt động: Kiểm tra `classGroupId`, bật trạng thái `calculating`, gọi API `scoreService.calculateClassScores`
   * để máy chủ tính lại điểm dựa trên dữ liệu điểm danh và quy tắc hiện hành, sau đó thông báo kết quả và gọi `loadData()` để làm mới bảng điểm.
   * Tác giả: baodang96
   */
  const handleCalculateScores = async () => {
    if (!classGroupId) return;
    setCalculating(true);
    setMessage(null);
    try {
      await scoreService.calculateClassScores(classGroupId);
      setMessage({ type: 'success', text: 'Đã tính toán lại toàn bộ điểm chuyên cần của lớp thành công!' });
      await loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Không thể tính toán điểm' });
    } finally {
      setCalculating(false);
    }
  };

  /**
   * Hàm xử lý lưu điểm chuyên cần được giảng viên điều chỉnh thủ công cho một sinh viên trong một buổi học cụ thể.
   * Cách hoạt động: Kiểm tra dữ liệu `editingScore` đang chỉnh sửa, bật cờ `savingScore`, gọi API `scoreService.adjustStudentScore`
   * truyền vào mã buổi học, mã sinh viên, mức điểm cộng/trừ mới và lý do điều chỉnh; khi thành công sẽ đóng modal,
   * hiển thị thông báo cập nhật và tải lại dữ liệu bảng điểm mới nhất qua `loadData()`.
   * Tác giả: baodang96
   */
  const handleSaveAdjustedScore = async () => {
    if (!editingScore) return;
    setSavingScore(true);
    try {
      await scoreService.adjustStudentScore(
        editingScore.sessionId,
        editingScore.studentId,
        editingScore.currentScore,
        editingScore.reason
      );
      setMessage({ type: 'success', text: `Đã cập nhật điểm cho sinh viên ${editingScore.studentName}` });
      setEditingScore(null);
      await loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Lỗi khi cập nhật điểm' });
    } finally {
      setSavingScore(false);
    }
  };

  // Danh sách điểm sinh viên đã được lọc theo từ khóa tìm kiếm (khớp không phân biệt hoa thường với tên hoặc email sinh viên)
  const filteredScores = scores.filter(
    (s) =>
      s.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.studentEmail.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 flex justify-center items-center">
        <div className="animate-pulse text-[#0055c9] font-bold text-lg">Đang tải dữ liệu điểm chuyên cần...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Breadcrumb & Header */}
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold mb-2">
          <Link to="/classes" className="hover:text-[#0055c9] transition-colors">Quản lý lớp học</Link>
          <span>/</span>
          <span className="text-[#022448]">{classInfo ? classInfo.name : 'Lớp học'}</span>
          <span>/</span>
          <span className="text-[#0055c9]">Điểm chuyên cần</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-[#022448] font-display">
                Điểm Chuyên Cần — {classInfo?.name}
              </h1>
              {config?.enabled ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Đang bật tính điểm
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                  Tắt tính điểm
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Môn học: <span className="font-bold text-[#022448]">{classInfo?.courseName} ({classInfo?.courseCode})</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {config?.enabled && (
              <button
                onClick={handleCalculateScores}
                disabled={calculating}
                className="px-4 py-2.5 rounded-xl bg-[#0055c9] hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {calculating ? 'Đang tính toán...' : 'Tính lại điểm tự động'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Alert Messages */}
      {message && (
        <div className={`p-4 rounded-xl text-xs font-bold flex items-center justify-between border ${
          message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
        }`}>
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="hover:opacity-75 font-black text-sm">✕</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-iuh-200 pb-2">
        <button
          onClick={() => setActiveTab('SCORES')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'SCORES'
              ? 'bg-[#0055c9] text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Bảng điểm sinh viên
        </button>

        <button
          onClick={() => setActiveTab('STATS')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'STATS'
              ? 'bg-[#0055c9] text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
          </svg>
          Thống kê điểm chuyên cần
        </button>

        <button
          onClick={() => setActiveTab('CONFIG')}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'CONFIG'
              ? 'bg-[#0055c9] text-white shadow-md'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          </svg>
          ⚙️ Cấu hình quy tắc điểm
        </button>
      </div>

      {/* OFF Banner Notice if not enabled & viewing SCORES or STATS */}
      {!config?.enabled && activeTab !== 'CONFIG' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-amber-900">Tính năng tính điểm chuyên cần hiện đang TẮT cho lớp này</h3>
          <p className="text-xs text-amber-700 max-w-md mx-auto">
            Các phần giao diện và dữ liệu bảng điểm chuyên cần của lớp này đang được ẩn theo thiết lập của bạn. Vui lòng chuyển sang tab <strong className="font-extrabold text-[#0055c9] underline cursor-pointer" onClick={() => setActiveTab('CONFIG')}>Cấu hình quy tắc điểm</strong> để bật tính năng.
          </p>
          <button
            onClick={() => setActiveTab('CONFIG')}
            className="px-5 py-2 rounded-xl bg-[#0055c9] text-white text-xs font-bold shadow hover:bg-blue-700 transition-all inline-flex items-center gap-1.5"
          >
            Mở Cấu Hình Ngay
          </button>
        </div>
      )}

      {/* TAB 1: SCORES TABLE */}
      {config?.enabled && activeTab === 'SCORES' && (
        <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-black text-[#022448]">Bảng Điểm Chuyên Cần Sinh Viên</h2>
            <div className="relative w-full sm:w-72">
              <input
                type="text"
                placeholder="Tìm sinh viên..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0055c9]"
              />
              <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f0f4fc] text-[#022448] font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">Sinh Viên</th>
                  {scores[0]?.sessionScores.map((ss, idx) => (
                    <th key={ss.sessionId} className="p-3 text-center whitespace-nowrap">
                      <div>Buổi {ss.sessionNumber || idx + 1}</div>
                      {ss.sessionStartedAt && (
                        <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                          {new Date(ss.sessionStartedAt).toLocaleDateString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                          })}
                        </div>
                      )}
                    </th>
                  ))}
                  <th className="p-3 text-center font-black bg-blue-100 text-[#0055c9]">Điểm CC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredScores.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-6 text-center text-slate-400">
                      Không tìm thấy dữ liệu sinh viên nào.
                    </td>
                  </tr>
                ) : (
                  filteredScores.map((studentSummary, idx) => (
                    <tr key={studentSummary.studentId} className="hover:bg-blue-50/50 transition-colors">
                      <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="p-3">
                        <p className="font-bold text-[#022448]">{studentSummary.studentName}</p>
                        <p className="text-[11px] text-slate-400">{studentSummary.studentEmail}</p>
                      </td>

                      {studentSummary.sessionScores.map((ss, sIdx) => (
                        <td key={ss.sessionId} className="p-3 text-center">
                          <button
                            onClick={() =>
                              setEditingScore({
                                sessionId: ss.sessionId,
                                studentId: studentSummary.studentId,
                                studentName: studentSummary.studentName,
                                currentScore: ss.score,
                                reason: ss.reason || '',
                                sessionNumber: ss.sessionNumber || sIdx + 1,
                                sessionStartedAt: ss.sessionStartedAt,
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-black border transition-all hover:scale-105 ${
                              ss.isManuallyAdjusted
                                ? 'bg-purple-50 text-purple-700 border-purple-300'
                                : ss.score === 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : ss.score > 0
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : ss.score >= -0.5
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                            title={`Click để điều chỉnh điểm. Lý do: ${ss.reason || 'N/A'}${ss.isManuallyAdjusted ? ' (Đã sửa thủ công)' : ''}`}
                          >
                            {ss.score > 0 ? `+${ss.score}` : ss.score} {ss.isManuallyAdjusted && '✏️'}
                          </button>
                        </td>
                      ))}

                      <td className="p-3 text-center bg-blue-50 font-black text-sm text-[#0055c9]">
                        {studentSummary.totalScore ?? studentSummary.averageScore}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STATISTICS */}
      {config?.enabled && activeTab === 'STATS' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
              <span className="text-xs font-bold text-slate-400 uppercase">Điểm TB Tổng Thể Lớp</span>
              <p className="text-3xl font-black text-[#0055c9] mt-2">{stats.overallAverageScore} / 10</p>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
              <span className="text-xs font-bold text-slate-400 uppercase">Tổng Số Buổi Đã Thống Kê</span>
              <p className="text-3xl font-black text-[#022448] mt-2">{stats.sessionStatistics.length} Buổi</p>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
              <span className="text-xs font-bold text-slate-400 uppercase">Tổng Sĩ Số Lớp</span>
              <p className="text-3xl font-black text-[#022448] mt-2">{scores.length} Sinh viên</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-6 space-y-4">
            <h3 className="text-base font-black text-[#022448]">Thống Kê Điểm Trung Bình Theo Buổi Học</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f0f4fc] text-[#022448] font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Buổi</th>
                    <th className="p-3">Thời gian</th>
                    <th className="p-3 text-center">Số SV có điểm</th>
                    <th className="p-3 text-center font-bold text-[#0055c9]">Điểm Trung Bình Buổi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {stats.sessionStatistics.map((st, idx) => (
                    <tr key={st.sessionId} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-[#022448]">Buổi {st.sessionNumber || idx + 1}</td>
                      <td className="p-3 text-slate-500">{new Date(st.startedAt).toLocaleString('vi-VN')}</td>
                      <td className="p-3 text-center">{st.totalStudents} SV</td>
                      <td className="p-3 text-center font-extrabold text-sm text-[#0055c9]">
                        {st.averageScore} / 10
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CONFIG FORM */}
      {activeTab === 'CONFIG' && config && (
        <form onSubmit={handleSaveConfig} className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-6 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-iuh-100">
            <div>
              <h2 className="text-lg font-black text-[#022448]">Cấu Hình Điểm Chuyên Cần Theo Buổi</h2>
              <p className="text-xs text-slate-500 mt-1">
                Thiết lập quy tắc cộng/trừ điểm tự động cho sinh viên trong từng buổi học.
              </p>
            </div>
            
            <div className="flex items-center gap-3 bg-blue-50 px-4 py-2 rounded-xl border border-blue-200">
              <span className="text-xs font-bold text-[#022448]">Bật chức năng tính điểm:</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0055c9]"></div>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#022448]">Điểm mặc định cả học kỳ:</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="10"
                value={config.defaultScore}
                onChange={(e) => setConfig({ ...config, defaultScore: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#022448] focus:ring-2 focus:ring-[#0055c9] focus:outline-none"
                required
              />
              <p className="text-[11px] text-slate-400">Số điểm khởi điểm ban đầu cho tất cả sinh viên (mặc định: 10.0).</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#022448]">Điểm trừ khi vắng mỗi buổi:</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="10"
                value={config.absentPenalty}
                onChange={(e) => setConfig({ ...config, absentPenalty: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#022448] focus:ring-2 focus:ring-[#0055c9] focus:outline-none"
                required
              />
              <p className="text-[11px] text-slate-400">Số điểm sẽ bị trừ khi sinh viên không tham gia điểm danh (mặc định: 1.0).</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#022448]">Điểm trừ khi đi học muộn:</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="10"
                value={config.latePenalty}
                onChange={(e) => setConfig({ ...config, latePenalty: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#022448] focus:ring-2 focus:ring-[#0055c9] focus:outline-none"
                required
              />
              <p className="text-[11px] text-slate-400">Số điểm trừ khi sinh viên điểm danh với mã QR được mở lại (mặc định: 0.5).</p>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-iuh-100">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-6 py-2.5 rounded-xl bg-[#0055c9] hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
            >
              {savingConfig ? 'Đang lưu...' : 'Lưu Cấu Hình Cập Nhật'}
            </button>
          </div>
        </form>
      )}

      {/* EDIT SCORE MODAL */}
      {editingScore && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-fade-in border border-iuh-200">
            <h3 className="text-lg font-black text-[#022448]">
              Điều Chỉnh Điểm {editingScore.sessionNumber ? `Buổi ${editingScore.sessionNumber}` : 'Buổi Học'} Thủ Công
            </h3>
            <p className="text-xs text-slate-500 font-semibold">
              Sinh viên: <span className="text-[#0055c9] font-bold">{editingScore.studentName}</span>
              {editingScore.sessionStartedAt && (
                <span className="text-slate-400 font-medium ml-2">
                  (Ngày: {new Date(editingScore.sessionStartedAt).toLocaleDateString('vi-VN')})
                </span>
              )}
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#022448]">
                  Điểm cộng/trừ cho buổi này (VD: 0, -1, -0.5, +0.5):
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="-10"
                  max="10"
                  value={editingScore.currentScore}
                  onChange={(e) =>
                    setEditingScore({ ...editingScore, currentScore: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full mt-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#022448] focus:ring-2 focus:ring-[#0055c9] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#022448]">
                  Lý do điều chỉnh <span className="text-rose-500 font-black">* (Bắt buộc)</span>:
                </label>
                <textarea
                  value={editingScore.reason}
                  onChange={(e) => setEditingScore({ ...editingScore, reason: e.target.value })}
                  placeholder="Nhập lý do điều chỉnh điểm (bắt buộc)..."
                  className="w-full mt-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-[#022448] focus:ring-2 focus:ring-[#0055c9] focus:outline-none"
                  rows={3}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingScore(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleSaveAdjustedScore}
                disabled={savingScore || !editingScore.reason.trim()}
                className="px-4 py-2 rounded-xl bg-[#0055c9] text-white text-xs font-bold shadow hover:bg-blue-700 transition-all disabled:opacity-50"
              >
                {savingScore ? 'Đang lưu...' : 'Xác nhận thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
