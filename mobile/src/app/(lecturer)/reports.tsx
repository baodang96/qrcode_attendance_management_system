import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Card, StatsCard, Button, Badge, Skeleton } from '@/components/ui';
import { useReportsQuery } from '@/hooks/queries/useReportsQuery';
import { exportCSVMobile } from '@/utils/fileUtils';
import { ReportResponse } from '@/types';

export default function LecturerReportsScreen() {
  const [exportingClassId, setExportingClassId] = useState<string | null>(null);
  const [exportingAll, setExportingAll] = useState(false);

  const { data: reports, isLoading, refetch, isRefetching } = useReportsQuery();

  const totalClasses = reports?.length || 0;
  const overallAvg =
    totalClasses > 0
      ? Math.round(
          reports!.reduce((sum, r) => sum + r.averageAttendancePercent, 0) / totalClasses
        )
      : 0;
  const totalWarnings =
    reports?.reduce((sum, r) => sum + (r.warningStudentCount || 0), 0) || 0;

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
    if (!reports || reports.length === 0) return;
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
        <View className="flex-row items-center justify-between mb-1">
          <Text className="text-2xl font-extrabold text-figma-navy">
            Báo cáo & Thống kê
          </Text>
          <Button
            title="Xuất tất cả"
            variant="outline"
            size="sm"
            loading={exportingAll}
            icon={<Ionicons name="download-outline" size={15} color="#0055c9" />}
            onPress={handleExportAllCSV}
          />
        </View>
        <Text className="text-xs text-figma-muted mb-5">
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

        {/* Classes Report List */}
        <Text className="text-base font-bold text-figma-navy mb-3">
          Báo cáo chi tiết theo lớp ({reports?.length || 0})
        </Text>

        {isLoading ? (
          <View className="space-y-3">
            <Skeleton height={130} borderRadius={16} className="mb-3" />
            <Skeleton height={130} borderRadius={16} className="mb-3" />
          </View>
        ) : (
          (reports || []).map((item) => {
            const isGood = item.averageAttendancePercent >= 80;

            return (
              <Card key={item.classGroupId} className="p-4 mb-3.5">
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-bold text-figma-navy">
                      {item.classGroupName} - {item.courseName}
                    </Text>
                    <Text className="text-xs text-figma-muted mt-0.5">
                      Mã HP: {item.courseCode} • Sĩ số: {item.totalEnrolled} SV
                    </Text>
                  </View>
                  <Badge
                    label={`${item.averageAttendancePercent}%`}
                    variant={isGood ? 'present' : 'absent'}
                    size="sm"
                  />
                </View>

                {/* Warning note */}
                {item.warningStudentCount > 0 ? (
                  <View className="flex-row items-center bg-rose-50 px-2.5 py-1.5 rounded-xl border border-rose-200 my-2">
                    <Ionicons name="alert-circle" size={14} color="#ba1a1a" className="mr-1" />
                    <Text className="text-xs text-rose-700 font-semibold ml-1">
                      {item.warningStudentCount} sinh viên nguy cơ cấm thi (vắng ≥ 15%)
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row items-center bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200 my-2">
                    <Ionicons name="checkmark-circle" size={14} color="#10b981" className="mr-1" />
                    <Text className="text-xs text-emerald-700 font-semibold ml-1">
                      Toàn bộ sinh viên đủ điều kiện chuyên cần
                    </Text>
                  </View>
                )}

                <Button
                  title="Xuất file CSV báo cáo lớp"
                  variant="outline"
                  size="sm"
                  loading={exportingClassId === item.classGroupId}
                  icon={<Ionicons name="share-outline" size={16} color="#0055c9" />}
                  onPress={() => handleExportClassCSV(item)}
                  className="mt-1"
                />
              </Card>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
