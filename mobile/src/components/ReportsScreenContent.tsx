import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import {
  Card,
  StatsCard,
  Button,
  Badge,
  Skeleton,
  SearchBar,
  EmptyState,
} from '@/components/ui';
import { useReportsQuery } from '@/hooks/queries/useReportsQuery';
import { apiService } from '@/services/api';
import { exportCSVMobile } from '@/utils/fileUtils';
import { ReportResponse, ScoreConfig, StudentScoreSummary } from '@/types';

type DetailTab = 'ATTENDANCE' | 'SCORES';

interface ReportsScreenContentProps {
  isAdmin?: boolean;
}

export function ReportsScreenContent({ isAdmin = false }: ReportsScreenContentProps) {
  const router = useRouter();
  const [exportingClassId, setExportingClassId] = useState<string | null>(null);
  const [exportingAll, setExportingAll] = useState(false);
  const [selectedClassGroupId, setSelectedClassGroupId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('ATTENDANCE');

  // Read-only student score states for the selected class
  const [scoreConfig, setScoreConfig] = useState<ScoreConfig | null>(null);
  const [studentScores, setStudentScores] = useState<StudentScoreSummary[]>([]);
  const [loadingScores, setLoadingScores] = useState(false);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [scoreSearch, setScoreSearch] = useState('');

  const { data: rawReports, isLoading, refetch, isRefetching } = useReportsQuery();

  const reports = useMemo<ReportResponse[]>(() => {
    return (rawReports || []).map((r) => ({
      ...r,
      sessions: [...(r.sessions || [])].sort(
        (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
      ),
    }));
  }, [rawReports]);

  useEffect(() => {
    if (reports.length === 0) {
      setSelectedClassGroupId(null);
      return;
    }
    const stillExists = reports.some((r) => r.classGroupId === selectedClassGroupId);
    if (!stillExists) {
      setSelectedClassGroupId(reports[0].classGroupId);
    }
  }, [reports, selectedClassGroupId]);

  const selectedReport = useMemo(
    () => reports.find((r) => r.classGroupId === selectedClassGroupId) || null,
    [reports, selectedClassGroupId]
  );

  // Fetch student scores (read-only) whenever the selected class changes
  useEffect(() => {
    const classGroupId = selectedReport?.classGroupId;
    setScoreSearch('');
    setScoreError(null);

    if (!classGroupId) {
      setScoreConfig(null);
      setStudentScores([]);
      setLoadingScores(false);
      return;
    }

    let cancelled = false;
    setLoadingScores(true);

    (async () => {
      try {
        const cfg = await apiService.getScoreConfig(classGroupId);
        if (cancelled) return;
        setScoreConfig(cfg);

        if (cfg.enabled) {
          const scoreData = await apiService.getClassScores(classGroupId);
          if (cancelled) return;
          const sortedScores = (scoreData || []).map((s) => ({
            ...s,
            sessionScores: [...(s.sessionScores || [])].sort((a, b) => {
              if (a.sessionNumber != null && b.sessionNumber != null) {
                return a.sessionNumber - b.sessionNumber;
              }
              if (a.sessionStartedAt && b.sessionStartedAt) {
                return (
                  new Date(a.sessionStartedAt).getTime() -
                  new Date(b.sessionStartedAt).getTime()
                );
              }
              return 0;
            }),
          }));
          setStudentScores(sortedScores);
        } else {
          setStudentScores([]);
        }
      } catch {
        if (!cancelled) {
          setScoreConfig(null);
          setStudentScores([]);
          setScoreError('Không thể tải dữ liệu bảng điểm chuyên cần của lớp này.');
        }
      } finally {
        if (!cancelled) {
          setLoadingScores(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedReport?.classGroupId]);

  const filteredStudentScores = useMemo(() => {
    const q = scoreSearch.toLowerCase().trim();
    if (!q) return studentScores;
    return studentScores.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.studentEmail.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q)
    );
  }, [studentScores, scoreSearch]);

  const totalClasses = reports.length;
  const overallAvg =
    totalClasses > 0
      ? Math.round(
          reports.reduce((sum, r) => sum + r.averageAttendancePercent, 0) / totalClasses
        )
      : 0;
  const totalWarnings =
    reports.reduce((sum, r) => sum + (r.warningStudentCount || 0), 0) || 0;

  const handleExportClassCSV = async (report: ReportResponse) => {
    setExportingClassId(report.classGroupId);
    let csv = `BÁO CÁO ĐIỂM DANH - LỚP ${report.classGroupName} (${report.courseName})\n`;
    csv += `Mã môn: ${report.courseCode}, Học kỳ: ${report.semester || 'HK1'}\n`;
    csv += `Sĩ số: ${report.totalEnrolled}, Tỷ lệ chuyên cần TB: ${report.averageAttendancePercent}%\n\n`;
    csv += 'STT,PhienDiemDanh,NgayGio,SoSVCoMat,TongSV,TiLe\n';

    report.sessions.forEach((s, idx) => {
      csv += `${idx + 1},${s.sessionId},${new Date(s.startedAt).toLocaleString('vi-VN')},${s.attendedCount},${s.enrolledCount},${s.attendancePercent}%\n`;
    });

    const fileName = `BaoCao_${report.classGroupName}_${Date.now()}.csv`;
    const success = await exportCSVMobile(fileName, csv);
    setExportingClassId(null);

    if (success) {
      Toast.show({
        type: 'success',
        text1: 'Đã sẵn sàng chia sẻ báo cáo!',
        text2: `File: ${fileName}`,
      });
    }
  };

  const handleExportAllCSV = async () => {
    if (reports.length === 0) return;
    setExportingAll(true);

    let csv = 'DANH SÁCH BÁO CÁO CHUYÊN CẦN TỔNG HỢP CÁC LỚP HỌC PHẦN\n';
    csv += 'STT,TenLop,MonHoc,MaMon,HocKy,SiSo,TiLeChuyenCan,SoSVCamThi\n';

    reports.forEach((r, idx) => {
      csv += `${idx + 1},${r.classGroupName},"${r.courseName}",${r.courseCode},${r.semester || 'HK1'},${r.totalEnrolled},${r.averageAttendancePercent}%,${r.warningStudentCount}\n`;
    });

    const fileName = `BaoCao_TongHop_${Date.now()}.csv`;
    const success = await exportCSVMobile(fileName, csv);
    setExportingAll(false);

    if (success) {
      Toast.show({
        type: 'success',
        text1: 'Đã xuất báo cáo tổng hợp thành công!',
        text2: `File: ${fileName}`,
      });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView
        className="flex-1 px-5 pt-4 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            colors={['#0055c9']}
          />
        }
      >
        {/* Header */}
        <View className="flex-row items-center justify-between mb-1">
          <View className="flex-row items-center flex-1 mr-2">
            {router.canGoBack() && (
              <TouchableOpacity
                onPress={() => router.back()}
                className="w-9 h-9 rounded-full bg-white items-center justify-center mr-2.5 shadow-sm border border-gray-100"
              >
                <Ionicons name="arrow-back" size={18} color="#022448" />
              </TouchableOpacity>
            )}
            <View className="flex-1">
              <Text className="text-xl font-extrabold text-figma-navy">
                Báo cáo & Thống kê
              </Text>
              <Text className="text-[11px] font-semibold text-iuh-600">
                {isAdmin ? 'Quản trị viên · Toàn trường' : 'Giảng viên · Chuyên cần'}
              </Text>
            </View>
          </View>
          <Button
            title="Xuất tất cả"
            variant="outline"
            size="sm"
            loading={exportingAll}
            icon={<Ionicons name="download-outline" size={15} color="#0055c9" />}
            onPress={handleExportAllCSV}
          />
        </View>
        <Text className="text-xs text-figma-muted mb-5 mt-1">
          Tổng kết chuyên cần từ các phiên điểm danh đã hoàn thành (đã đóng) và cảnh báo nguy cơ cấm thi
        </Text>

        {/* Overview Stats */}
        <View className="flex-row space-x-3 mb-5">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tỷ lệ chuyên cần TB"
              value={`${overallAvg}%`}
              color="accent"
              trend={overallAvg >= 80 ? 'Đạt chuẩn' : 'Dưới chuẩn'}
              trendUp={overallAvg >= 80}
              icon={<Ionicons name="trending-up" size={20} color="#10b981" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="SV nguy cơ cấm thi"
              value={totalWarnings}
              color={totalWarnings > 0 ? 'danger' : 'accent'}
              trend="Cần lưu ý"
              trendUp={totalWarnings === 0}
              icon={<Ionicons name="warning" size={20} color="#ba1a1a" />}
            />
          </View>
        </View>

        {/* Class Selector */}
        <Text className="text-base font-bold text-figma-navy mb-2.5">
          Chọn lớp học phần ({reports.length})
        </Text>

        {isLoading ? (
          <View className="space-y-3 mb-5">
            <Skeleton height={110} borderRadius={16} className="mb-3" />
            <Skeleton height={180} borderRadius={16} className="mb-3" />
          </View>
        ) : reports.length === 0 ? (
          <EmptyState
            title="Chưa có dữ liệu báo cáo"
            description="Hiện chưa có lớp học phần nào có dữ liệu báo cáo điểm danh."
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-4"
            >
              {reports.map((item) => {
                const isSelected = item.classGroupId === selectedReport?.classGroupId;
                return (
                  <TouchableOpacity
                    key={item.classGroupId}
                    onPress={() => setSelectedClassGroupId(item.classGroupId)}
                    activeOpacity={0.8}
                    className={`mr-2.5 px-3.5 py-2.5 rounded-2xl border min-w-[170px] ${
                      isSelected
                        ? 'bg-iuh-500 border-iuh-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <View className="flex-row items-center justify-between mb-1">
                      <Text
                        className={`text-[10px] font-extrabold ${
                          isSelected ? 'text-blue-100' : 'text-iuh-600'
                        }`}
                      >
                        {item.courseCode}
                      </Text>
                      <Text
                        className={`text-[10px] font-bold ${
                          isSelected ? 'text-white' : 'text-emerald-600'
                        }`}
                      >
                        {item.averageAttendancePercent}%
                      </Text>
                    </View>
                    <Text
                      numberOfLines={1}
                      className={`text-xs font-extrabold ${
                        isSelected ? 'text-white' : 'text-figma-navy'
                      }`}
                    >
                      {item.classGroupName}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className={`text-[11px] mt-0.5 ${
                        isSelected ? 'text-blue-100' : 'text-figma-muted'
                      }`}
                    >
                      {item.courseName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Selected Class Summary Card */}
            {selectedReport && (
              <>
                <Card className="p-4 mb-4">
                  <View className="flex-row items-start justify-between mb-2">
                    <View className="flex-1 mr-2">
                      <Text className="text-base font-bold text-figma-navy">
                        {selectedReport.classGroupName} - {selectedReport.courseName}
                      </Text>
                      <Text className="text-xs text-figma-muted mt-0.5">
                        Mã HP: {selectedReport.courseCode} • Sĩ số: {selectedReport.totalEnrolled} SV • {selectedReport.totalSessions} buổi
                      </Text>
                    </View>
                    <Badge
                      label={`${selectedReport.averageAttendancePercent}%`}
                      variant={selectedReport.averageAttendancePercent >= 80 ? 'present' : 'absent'}
                      size="sm"
                    />
                  </View>

                  {selectedReport.warningStudentCount > 0 ? (
                    <View className="flex-row items-center bg-rose-50 px-2.5 py-1.5 rounded-xl border border-rose-200 my-2">
                      <Ionicons name="alert-circle" size={14} color="#ba1a1a" />
                      <Text className="text-xs text-rose-700 font-semibold ml-1.5">
                        {selectedReport.warningStudentCount} sinh viên nguy cơ cấm thi (vắng ≥ 15%)
                      </Text>
                    </View>
                  ) : (
                    <View className="flex-row items-center bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200 my-2">
                      <Ionicons name="checkmark-circle" size={14} color="#10b981" />
                      <Text className="text-xs text-emerald-700 font-semibold ml-1.5">
                        Toàn bộ sinh viên đủ điều kiện chuyên cần
                      </Text>
                    </View>
                  )}

                  <Button
                    title="Xuất file CSV báo cáo lớp"
                    variant="outline"
                    size="sm"
                    loading={exportingClassId === selectedReport.classGroupId}
                    icon={<Ionicons name="share-outline" size={16} color="#0055c9" />}
                    onPress={() => handleExportClassCSV(selectedReport)}
                    className="mt-1"
                  />
                </Card>

                {/* 2 Tabs: Thống kê điểm danh & Thống kê điểm chuyên cần */}
                <View className="flex-row mb-3">
                  <TouchableOpacity
                    onPress={() => setDetailTab('ATTENDANCE')}
                    className={`flex-1 py-2.5 px-2 rounded-xl items-center border mr-1 ${
                      detailTab === 'ATTENDANCE'
                        ? 'bg-iuh-500 border-iuh-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        detailTab === 'ATTENDANCE' ? 'text-white' : 'text-figma-subtext'
                      }`}
                    >
                      Thống kê điểm danh
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setDetailTab('SCORES')}
                    className={`flex-1 py-2.5 px-2 rounded-xl items-center border ml-1 ${
                      detailTab === 'SCORES'
                        ? 'bg-iuh-500 border-iuh-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        detailTab === 'SCORES' ? 'text-white' : 'text-figma-subtext'
                      }`}
                    >
                      Thống kê điểm chuyên cần
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* TAB 1: CHI TIẾT TỪNG BUỔI HỌC ĐÃ DIỄN RA */}
                {detailTab === 'ATTENDANCE' ? (
                  <Card className="p-4 mb-8">
                    <Text className="text-sm font-extrabold text-figma-navy">
                      Chi Tiết Từng Buổi Học Đã Diễn Ra ({selectedReport.sessions.length} Buổi)
                    </Text>
                    <Text className="text-[11px] text-figma-muted mt-0.5 mb-3">
                      Báo cáo chỉ tổng hợp các phiên điểm danh đã đóng (CLOSED) để chốt số liệu chính xác
                    </Text>

                    {selectedReport.sessions.length === 0 ? (
                      <EmptyState
                        title="Chưa có buổi học đã đóng"
                        description="Chưa có phiên điểm danh nào hoàn tất cho lớp này."
                      />
                    ) : (
                      selectedReport.sessions.map((session, idx) => {
                        const isSessionGood = session.attendancePercent >= 80;
                        const rowContent = (
                          <View className="flex-row items-center justify-between py-3 border-t border-gray-100">
                            <View className="flex-1 mr-2">
                              <Text className="text-xs font-extrabold text-figma-navy">
                                Buổi {idx + 1}
                              </Text>
                              <Text className="text-[11px] text-figma-muted mt-0.5">
                                {new Date(session.startedAt).toLocaleDateString('vi-VN', {
                                  weekday: 'short',
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </Text>
                              <Text className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                                Có mặt: {session.attendedCount} / {session.enrolledCount} SV
                              </Text>
                            </View>
                            <View className="flex-row items-center">
                              <Badge
                                label={`${session.attendancePercent}%`}
                                variant={isSessionGood ? 'present' : 'absent'}
                                size="sm"
                              />
                              {!isAdmin && (
                                <Ionicons
                                  name="chevron-forward"
                                  size={16}
                                  color="#94a3b8"
                                  style={{ marginLeft: 6 }}
                                />
                              )}
                            </View>
                          </View>
                        );

                        if (!isAdmin) {
                          return (
                            <TouchableOpacity
                              key={session.sessionId}
                              activeOpacity={0.7}
                              onPress={() =>
                                router.push(
                                  `/(lecturer)/sessions/${session.sessionId}/attendance` as any
                                )
                              }
                            >
                              {rowContent}
                            </TouchableOpacity>
                          );
                        }

                        return <View key={session.sessionId}>{rowContent}</View>;
                      })
                    )}
                  </Card>
                ) : (
                  /* TAB 2: BẢNG ĐIỂM CHUYÊN CẦN SINH VIÊN (CHỈ XEM) */
                  <Card className="p-4 mb-8">
                    <Text className="text-sm font-extrabold text-figma-navy">
                      Bảng Điểm Chuyên Cần Sinh Viên
                    </Text>
                    <Text className="text-[11px] text-figma-muted mt-0.5 mb-3">
                      Chế độ chỉ xem — Không cho phép chỉnh sửa điểm tại đây
                    </Text>

                    {loadingScores ? (
                      <View className="space-y-2.5">
                        <Skeleton height={64} borderRadius={12} className="mb-2" />
                        <Skeleton height={64} borderRadius={12} className="mb-2" />
                        <Skeleton height={64} borderRadius={12} className="mb-2" />
                      </View>
                    ) : scoreError ? (
                      <View className="bg-rose-50 border border-rose-200 rounded-xl p-4">
                        <Text className="text-xs font-semibold text-rose-700 text-center">
                          {scoreError}
                        </Text>
                      </View>
                    ) : !scoreConfig?.enabled ? (
                      <View className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <Text className="text-xs font-bold text-amber-900 text-center">
                          Tính năng tính điểm chuyên cần hiện đang TẮT cho lớp này
                        </Text>
                        <Text className="text-[11px] text-amber-700 text-center mt-1">
                          Lớp học phần này chưa bật cấu hình chấm điểm chuyên cần.
                        </Text>
                      </View>
                    ) : (
                      <>
                        <View className="mb-3">
                          <SearchBar
                            value={scoreSearch}
                            onChangeText={setScoreSearch}
                            placeholder="Tìm sinh viên..."
                          />
                        </View>

                        {filteredStudentScores.length === 0 ? (
                          <EmptyState
                            title="Không có dữ liệu sinh viên"
                            description="Không tìm thấy sinh viên nào phù hợp."
                          />
                        ) : (
                          filteredStudentScores.map((item, idx) => {
                            const currentScore = item.totalScore ?? item.averageScore ?? 10.0;
                            const isEligible = currentScore >= 7.0;

                            return (
                              <View
                                key={item.studentId}
                                className="py-3 border-t border-gray-100"
                              >
                                <View className="flex-row items-center justify-between">
                                  <View className="flex-1 mr-3">
                                    <Text className="text-xs font-bold text-figma-navy">
                                      {idx + 1}. {item.studentName}
                                    </Text>
                                    <Text className="text-[11px] text-figma-muted mt-0.5">
                                      {item.studentEmail}
                                    </Text>
                                  </View>
                                  <View className="items-end">
                                    <Text
                                      className={`text-base font-extrabold ${
                                        currentScore >= 8.0
                                          ? 'text-iuh-600'
                                          : currentScore >= 5.0
                                          ? 'text-amber-600'
                                          : 'text-rose-600'
                                      }`}
                                    >
                                      {currentScore.toFixed(1)}
                                    </Text>
                                    <Badge
                                      label={isEligible ? 'Đạt' : 'Cảnh báo'}
                                      variant={isEligible ? 'present' : 'absent'}
                                      size="sm"
                                    />
                                  </View>
                                </View>

                                {item.sessionScores && item.sessionScores.length > 0 && (
                                  <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    className="flex-row mt-2"
                                  >
                                    {item.sessionScores.map((ss, sIdx) => {
                                      const sNum = ss.sessionNumber || sIdx + 1;
                                      const isNegative = ss.score < 0;
                                      return (
                                        <View
                                          key={ss.sessionId}
                                          className={`mr-1.5 px-2.5 py-1 rounded-lg border flex-row items-center ${
                                            ss.isManuallyAdjusted
                                              ? 'bg-purple-50 border-purple-200'
                                              : isNegative
                                              ? 'bg-rose-50 border-rose-200'
                                              : ss.score === 0
                                              ? 'bg-emerald-50 border-emerald-200'
                                              : 'bg-blue-50 border-blue-200'
                                          }`}
                                        >
                                          <Text className="text-[10px] font-bold text-figma-navy mr-1">
                                            Buổi {sNum}:
                                          </Text>
                                          <Text
                                            className={`text-[10px] font-extrabold ${
                                              ss.isManuallyAdjusted
                                                ? 'text-purple-700'
                                                : isNegative
                                                ? 'text-rose-600'
                                                : 'text-emerald-700'
                                            }`}
                                          >
                                            {ss.score > 0 ? `+${ss.score}` : ss.score}
                                          </Text>
                                          {ss.isManuallyAdjusted && (
                                            <Text className="text-[8px] ml-0.5">✏️</Text>
                                          )}
                                        </View>
                                      );
                                    })}
                                  </ScrollView>
                                )}
                              </View>
                            );
                          })
                        )}
                      </>
                    )}
                  </Card>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
