import { useState, useEffect } from 'react';
import { scoreService, StudentScoreSummary, ScoreConfig } from '../services/scoreService';
import { classService, ClassGroupDto, SemesterDto } from '../services/classService';

/**
 * Cấu trúc dữ liệu gộp thông tin lớp học phần, cấu hình quy tắc điểm và kết quả điểm chuyên cần cá nhân của sinh viên.
 * Tác giả: baodang96
 */
interface StudentClassScoreView {
  // Thông tin cơ bản của lớp học phần mà sinh viên đang theo học
  classGroup: ClassGroupDto;
  // Cấu hình quy tắc tính điểm chuyên cần của lớp học phần đó (bật/tắt, mức điểm mặc định và điểm trừ)
  config: ScoreConfig;
  // Bảng tổng hợp điểm chuyên cần và lịch sử điểm từng buổi của sinh viên trong lớp (chỉ có khi lớp bật tính điểm)
  scoreSummary?: StudentScoreSummary;
}

/**
 * Component trang tra cứu điểm chuyên cần cá nhân dành cho sinh viên.
 * Cách hoạt động: Khi khởi tạo trang, gọi API lấy danh sách các lớp học phần sinh viên tham gia và danh sách học kỳ hợp lệ,
 * trích xuất và sắp xếp các học kỳ theo thời gian, tự động chọn học kỳ hiện tại (hoặc gần nhất), sau đó tải cấu hình điểm
 * và bảng điểm cá nhân từng buổi cho mỗi lớp. Cung cấp thanh bên lọc theo học kỳ, tìm kiếm môn học và xem chi tiết điểm từng buổi.
 * Tác giả: baodang96
 * @author baodang96
 */
export default function StudentScorePage() {
  // State lưu danh sách toàn bộ lớp học phần kèm cấu hình điểm và dữ liệu điểm chuyên cần cá nhân của sinh viên
  const [classScores, setClassScores] = useState<StudentClassScoreView[]>([]);
  // State lưu mã định danh của lớp học phần đang được sinh viên chọn để xem chi tiết bên khung chính
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  // State theo dõi trạng thái đang tải dữ liệu điểm chuyên cần từ máy chủ
  const [loading, setLoading] = useState(true);
  // State lưu danh sách tên các học kỳ mà sinh viên thực tế có tham gia lớp học phần (đã sắp xếp theo thời gian)
  const [semesters, setSemesters] = useState<string[]>([]);
  // State lưu danh sách đối tượng học kỳ hợp lệ lấy từ hệ thống để đối chiếu ngày bắt đầu và cờ học kỳ hiện tại
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  // State lưu tên học kỳ đang được chọn trên bộ lọc dropdown (hoặc 'Tất cả')
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  // State lưu chuỗi từ khóa tìm kiếm lớp học phần theo tên lớp, mã học phần hoặc tên môn học
  const [searchQuery, setSearchQuery] = useState('');

  /**
   * Hook useEffect chạy một lần duy nhất khi component được gắn vào DOM để tải toàn bộ dữ liệu điểm cá nhân.
   * Tác giả: baodang96
   */
  useEffect(() => {
    loadData();
  }, []);

  /**
   * Hàm bất đồng bộ tải danh sách lớp học phần, học kỳ và dữ liệu điểm chuyên cần cá nhân của sinh viên.
   * Cách hoạt động: Gọi song song API lấy danh sách lớp học phần và danh sách học kỳ, lọc bỏ các học kỳ chưa bắt đầu,
   * trích xuất các học kỳ mà sinh viên có lớp học rồi sắp xếp theo thứ tự thời gian để chọn học kỳ mặc định.
   * Tiếp theo duyệt qua từng lớp để lấy cấu hình điểm (`getScoreConfig`), nếu lớp có bật tính điểm thì gọi tiếp
   * `getMyScoreInClass` và sắp xếp lịch sử điểm theo thứ tự buổi/thời gian, cuối cùng cập nhật state và chọn lớp hiển thị mặc định.
   * Tác giả: baodang96
   */
  const loadData = async () => {
    setLoading(true);
    try {
      // Kết quả gọi song song hai API: danh sách lớp học phần của sinh viên (`classes`) và danh sách học kỳ hệ thống (`semsData`)
      const [classes, semsData] = await Promise.all([
        classService.getClassGroups(),
        classService.getSemesters().catch(() => []),
      ]);

      // Chuỗi ngày hiện tại theo định dạng chuẩn YYYY-MM-DD dùng để lọc các học kỳ đã hoặc đang diễn ra
      const today = new Date().toISOString().split('T')[0];
      // Danh sách các học kỳ hợp lệ (không có ngày bắt đầu hoặc có ngày bắt đầu nhỏ hơn hay bằng ngày hiện tại)
      const validSemsData = semsData.filter((s) => !s.startDate || s.startDate <= today);
      setSemestersList(validSemsData);

      // Sinh viên: chỉ load học kì mà bản thân có dữ liệu học phần
      // Mảng tên học kỳ lấy từ tất cả các lớp học phần mà sinh viên tham gia (đã loại bỏ giá trị rỗng)
      const groupSemesters = classes
        .map((cg) => cg.semester)
        .filter((s): s is string => !!s);
      // Danh sách tên các học kỳ duy nhất không trùng lặp của sinh viên
      const extractedSemesters = Array.from(new Set(groupSemesters));

      // Sort semesters chronologically by start date
      extractedSemesters.sort((a, b) => {
        // Thông tin chi tiết của học kỳ thứ nhất dùng để lấy ngày bắt đầu khi so sánh sắp xếp
        const semA = validSemsData.find((s) => s.name === a);
        // Thông tin chi tiết của học kỳ thứ hai dùng để lấy ngày bắt đầu khi so sánh sắp xếp
        const semB = validSemsData.find((s) => s.name === b);
        if (semA?.startDate && semB?.startDate) {
          return semA.startDate.localeCompare(semB.startDate);
        }
        return a.localeCompare(b);
      });

      setSemesters(extractedSemesters);

      // Đối tượng học kỳ được đánh dấu là học kỳ hiện tại trong hệ thống
      const currentSem = validSemsData.find((s) => s.isCurrent);
      // Tên học kỳ mặc định được ưu tiên chọn (học kỳ hiện tại nếu sinh viên có lớp, ngược lại lấy học kỳ mới nhất)
      const defaultSemester = (currentSem && extractedSemesters.includes(currentSem.name))
        ? currentSem.name
        : (extractedSemesters[extractedSemesters.length - 1] || extractedSemesters[0] || '');
      setSelectedSemester((prev) => (prev && extractedSemesters.includes(prev)) ? prev : defaultSemester);

      // Mảng tạm tích lũy dữ liệu lớp học phần kèm cấu hình và điểm cá nhân trước khi cập nhật vào state `classScores`
      const items: StudentClassScoreView[] = [];

      // Duyệt qua từng lớp học phần (`cls`) của sinh viên để tải cấu hình điểm và bảng điểm cá nhân tương ứng
      for (const cls of classes) {
        // Cấu hình quy tắc tính điểm chuyên cần của lớp học phần đang duyệt
        const config = await scoreService.getScoreConfig(cls.id);
        // Biến lưu dữ liệu tổng hợp điểm chuyên cần cá nhân của sinh viên trong lớp đang duyệt (mặc định undefined nếu tắt điểm)
        let scoreSummary: StudentScoreSummary | undefined = undefined;

        if (config.enabled) {
          try {
            scoreSummary = await scoreService.getMyScoreInClass(cls.id);
            if (scoreSummary?.sessionScores) {
              scoreSummary.sessionScores.sort((a, b) => {
                if (a.sessionNumber != null && b.sessionNumber != null) {
                  return a.sessionNumber - b.sessionNumber;
                }
                if (a.sessionStartedAt && b.sessionStartedAt) {
                  return new Date(a.sessionStartedAt).getTime() - new Date(b.sessionStartedAt).getTime();
                }
                return 0;
              });
            }
          } catch (e) {
            console.error(e);
          }
        }

        items.push({ classGroup: cls, config, scoreSummary });
      }

      setClassScores(items);

      if (items.length > 0) {
        // Học kỳ mục tiêu dùng để lọc danh sách lớp khi chọn lớp hiển thị mặc định ban đầu
        const targetSem = defaultSemester;
        // Danh sách các lớp học phần thuộc học kỳ mục tiêu
        const classesInTargetSem = items.filter(
          (i) => !targetSem || targetSem === 'Tất cả' || (i.classGroup.semester || '') === targetSem
        );
        // Tập ứng viên các lớp dùng để chọn lớp mặc định (ưu tiên các lớp trong học kỳ mục tiêu, nếu rỗng thì lấy toàn bộ)
        const pool = classesInTargetSem.length > 0 ? classesInTargetSem : items;
        // Lớp học phần đầu tiên trong tập ứng viên có bật tính năng tính điểm chuyên cần
        const enabledClass = pool.find((i) => i.config.enabled);
        setSelectedClassId(enabledClass ? enabledClass.classGroup.id : pool[0].classGroup.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Hàm xử lý sự kiện khi sinh viên thay đổi học kỳ trên dropdown bộ lọc.
   * Cách hoạt động: Cập nhật state `selectedSemester` theo giá trị học kỳ mới `newSem`, lọc danh sách các lớp thuộc học kỳ đó,
   * tự động chọn lớp đầu tiên có bật tính điểm (hoặc lớp đầu tiên trong danh sách nếu chưa lớp nào bật điểm);
   * nếu học kỳ mới không có lớp nào thì đặt `selectedClassId` về `null`.
   * Tác giả: baodang96
   */
  const handleSemesterChange = (newSem: string) => {
    setSelectedSemester(newSem);
    // Danh sách các lớp học phần thuộc học kỳ mới vừa được người dùng chọn
    const classesInNewSem = classScores.filter(
      (item) => !newSem || newSem === 'Tất cả' || (item.classGroup.semester || '') === newSem
    );
    if (classesInNewSem.length > 0) {
      // Lớp học phần đầu tiên trong học kỳ mới có bật chức năng tính điểm chuyên cần
      const enabled = classesInNewSem.find((i) => i.config.enabled);
      setSelectedClassId(enabled ? enabled.classGroup.id : classesInNewSem[0].classGroup.id);
    } else {
      setSelectedClassId(null);
    }
  };

  // Danh sách lớp học phần kèm điểm sau khi lọc kết hợp theo học kỳ đang chọn và từ khóa tìm kiếm
  const filteredScores = classScores.filter((item) => {
    // Cờ kiểm tra lớp học phần có thuộc học kỳ đang được chọn hay không (hoặc đang chọn 'Tất cả')
    const matchSemester =
      !selectedSemester ||
      selectedSemester === 'Tất cả' ||
      (item.classGroup.semester || '') === selectedSemester;
    // Cờ kiểm tra tên lớp, mã môn học hoặc tên môn học có chứa từ khóa tìm kiếm hay không
    const matchSearch =
      item.classGroup.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.classGroup.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.classGroup.courseName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchSemester && matchSearch;
  });

  // Dữ liệu lớp học phần hiện tại đang được hiển thị chi tiết điểm ở khung nội dung chính bên phải
  const currentView =
    filteredScores.find((item) => item.classGroup.id === selectedClassId) ||
    filteredScores[0] ||
    classScores.find((item) => item.classGroup.id === selectedClassId);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 flex justify-center items-center">
        <div className="animate-pulse text-[#0055c9] font-bold text-lg">Đang tải điểm chuyên cần cá nhân...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-iuh-200">
        <h1 className="text-2xl font-black text-[#022448] font-display">
          Điểm Chuyên Cần Cá Nhân
        </h1>
        <p className="text-xs text-slate-500 mt-1 font-medium">
          Xem thông tin điểm chuyên cần từng môn học và lịch sử cộng/trừ điểm các buổi.
        </p>
      </div>

      {classScores.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-iuh-200 text-center text-slate-400">
          Bạn chưa tham gia lớp học phần nào.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Class List Selector (Sidebar) with Semester Filter & Search */}
          <div className="space-y-4">
            {/* Semester Selector */}
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-iuh-200 space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Chọn Học Kỳ
              </label>
              <div className="relative">
                <select
                  value={selectedSemester}
                  onChange={(e) => handleSemesterChange(e.target.value)}
                  className="w-full text-xs font-black text-[#022448] bg-[#f0f4fc] border border-iuh-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0055c9] cursor-pointer appearance-none pr-8"
                >
                  <option value="Tất cả">📅 Tất cả học kỳ</option>
                  {semesters.map((sem) => {
                    // Đối tượng học kỳ khớp với tên học kỳ đang duyệt dùng để kiểm tra trạng thái hiện tại
                    const semInfo = semestersList.find((s) => s.name === sem);
                    // Cờ đánh dấu học kỳ đang duyệt có phải là học kỳ hiện tại của nhà trường hay không
                    const isCurrent = semInfo?.isCurrent;
                    return (
                      <option key={sem} value={sem}>
                        📅 {sem} {isCurrent ? ' [Hiện tại]' : ''}
                      </option>
                    );
                  })}
                </select>
                <svg
                  className="w-4 h-4 text-[#0055c9] absolute right-2.5 top-3 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Search Bar */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                Lớp học phần ({filteredScores.length})
              </h2>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Tìm mã HP, tên môn..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs font-medium pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0055c9] bg-white shadow-sm"
                />
                <svg className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Class buttons */}
            <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-2 space-y-1 max-h-[520px] overflow-y-auto">
              {filteredScores.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">Không tìm thấy lớp nào trong học kỳ này.</div>
              ) : (
                filteredScores.map((item) => {
                  // Cờ kiểm tra lớp học phần trong danh sách có đang được chọn để làm nổi bật nút giao diện hay không
                  const isSelected = item.classGroup.id === selectedClassId;
                  return (
                    <button
                      key={item.classGroup.id}
                      onClick={() => setSelectedClassId(item.classGroup.id)}
                      className={`w-full text-left p-3 rounded-xl transition-all flex flex-col gap-1 border ${
                        isSelected
                          ? 'bg-[#0055c9] text-white border-[#0055c9] shadow-md'
                          : 'bg-white hover:bg-slate-50 text-[#022448] border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-extrabold text-xs truncate">{item.classGroup.name}</span>
                        {item.config.enabled ? (
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                            isSelected ? 'bg-emerald-400 text-[#022448]' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            Có điểm
                          </span>
                        ) : (
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                          }`}>
                            Tắt điểm
                          </span>
                        )}
                      </div>
                      <span className={`text-[11px] truncate ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                        {item.classGroup.courseName}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-6">
            {currentView && (
              <>
                {/* If scoring is disabled for this class */}
                {!currentView.config.enabled ? (
                  <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858-5.908a9.006 9.006 0 013.682-.763c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    </div>
                    <h3 className="text-base font-bold text-[#022448]">Lớp học phần chưa áp dụng điểm chuyên cần</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Giảng viên hiện không bật chức năng tính điểm chuyên cần cho lớp{' '}
                      <strong>{currentView.classGroup.name}</strong>. Các giao diện bảng điểm của lớp này đã được ẩn.
                    </p>
                  </div>
                ) : (
                  /* If scoring is enabled */
                  <div className="space-y-6">
                    {/* Class Summary Card */}
                    <div className="bg-[#022448] text-white p-6 rounded-2xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="text-xl font-black font-display">{currentView.classGroup.name}</h2>
                        <p className="text-xs text-slate-300 mt-1">
                          Giảng viên: <span className="font-bold text-white">{currentView.classGroup.lecturerName}</span>
                        </p>
                      </div>

                      <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-xl border border-white/20 text-center">
                        <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Điểm Chuyên Cần Tổng Kết</span>
                        <p className="text-2xl font-black text-amber-300 mt-0.5">
                          {currentView.scoreSummary?.totalScore ?? currentView.scoreSummary?.averageScore ?? 0} / 10
                        </p>
                      </div>
                    </div>

                    {/* Detailed Sessions Score Table */}
                    <div className="bg-white rounded-2xl shadow-sm border border-iuh-200 p-6 space-y-4">
                      <h3 className="text-base font-black text-[#022448]">Chi Tiết Điểm Chuyên Cần Theo Buổi</h3>

                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#f0f4fc] text-[#022448] font-bold border-b border-slate-200">
                            <tr>
                              <th className="p-3">Buổi</th>
                              <th className="p-3 text-center">Cộng/Trừ Điểm</th>
                              <th className="p-3">Chi Tiết / Lý Do</th>
                              <th className="p-3 text-center">Ghi Chú</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium">
                            {currentView.scoreSummary?.sessionScores.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="p-6 text-center text-slate-400">
                                  Chưa có buổi học nào được ghi nhận điểm.
                                </td>
                              </tr>
                            ) : (
                              currentView.scoreSummary?.sessionScores.map((scoreItem, idx) => (
                                <tr key={scoreItem.sessionId} className="hover:bg-slate-50">
                                  <td className="p-3 font-bold text-[#022448]">
                                    <div>Buổi {scoreItem.sessionNumber || idx + 1}</div>
                                    {scoreItem.sessionStartedAt && (
                                      <span className="text-[10px] text-slate-400 font-normal block mt-0.5">
                                        {new Date(scoreItem.sessionStartedAt).toLocaleDateString('vi-VN')}
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-3 text-center">
                                    <span className={`px-2.5 py-1 rounded-lg text-xs font-black border ${
                                      scoreItem.isManuallyAdjusted
                                        ? 'bg-purple-50 text-purple-700 border-purple-300'
                                        : scoreItem.score === 0
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : scoreItem.score > 0
                                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                                        : scoreItem.score >= -0.5
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}>
                                      {scoreItem.score > 0 ? `+${scoreItem.score}` : scoreItem.score}
                                    </span>
                                  </td>
                                  <td className="p-3 text-slate-600">{scoreItem.reason || 'Bình thường'}</td>
                                  <td className="p-3 text-center text-slate-400">
                                    {scoreItem.isManuallyAdjusted ? (
                                      <span className="text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded border border-purple-200 text-[10px]">
                                        Sửa thủ công bởi {scoreItem.adjustedByName || 'Giảng viên'}
                                      </span>
                                    ) : (
                                      'Tự động'
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
