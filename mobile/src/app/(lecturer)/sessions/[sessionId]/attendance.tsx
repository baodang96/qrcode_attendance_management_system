import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Card, Badge, SearchBar, Button, Modal, Input, EmptyState, Skeleton } from '@/components/ui';
import { useSessionAttendanceQuery } from '@/hooks/queries/useAttendanceQuery';
import { useSessionDetailQuery } from '@/hooks/queries/useSessionsQuery';
import { useUpdateAttendanceStatusMutation } from '@/hooks/mutations/useUpdateAttendanceStatusMutation';
import { exportCSVMobile } from '@/utils/fileUtils';
import { aiAnalyticsService } from '@/services/aiAnalyticsService';
import { AttendanceResponse } from '@/types';

type StatusFilter = 'ALL' | 'VERIFIED' | 'EXCUSED' | 'REJECTED';

export default function SessionAttendanceScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedStudent, setSelectedStudent] = useState<AttendanceResponse | null>(null);
  const [newStatus, setNewStatus] = useState<string>('VERIFIED');
  const [noteText, setNoteText] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const [isAnalyzingFraud, setIsAnalyzingFraud] = useState(false);

  const handleAnalyzeFraud = async () => {
    if (!sessionId) return;
    setIsAnalyzingFraud(true);
    try {
      const report = await aiAnalyticsService.analyzeSessionFraud(sessionId);
      if (!report.aiServiceAvailable) {
        Toast.show({ type: 'info', text1: 'AI Analytics Service tạm chưa kết nối' });
      } else {
        await refetch();
        Toast.show({
          type: 'success',
          text1: `Phân tích AI xong: ${report.highRiskCount} nguy cơ cao, ${report.suspiciousCount} nghi vấn`,
        });
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Không thể chạy phân tích gian lận AI' });
    } finally {
      setIsAnalyzingFraud(false);
    }
  };

  const { data: attendanceList, isLoading, refetch, isRefetching } = useSessionAttendanceQuery(sessionId);
  const { data: session } = useSessionDetailQuery(sessionId);
  const updateMutation = useUpdateAttendanceStatusMutation();

  const handleOpenEditModal = (item: AttendanceResponse) => {
    setSelectedStudent(item);
    setNewStatus(item.verificationStatus);
    setNoteText(item.note || '');
  };

  const handleSaveStatus = async () => {
    if (!selectedStudent || !sessionId) return;

    try {
      await updateMutation.mutateAsync({
        sessionId,
        studentId: selectedStudent.studentId,
        verificationStatus: newStatus,
        note: noteText.trim(),
      });
      setSelectedStudent(null);
    } catch {}
  };

  const handleExportCSV = async () => {
    if (!attendanceList || attendanceList.length === 0) {
      Toast.show({
        type: 'error',
        text1: 'Không có dữ liệu để xuất file',
      });
      return;
    }

    setIsExporting(true);
    let csv = 'STT,MSSV,HoTen,Email,ThoiGianQuet,TrangThai,GhiChu\n';
    attendanceList.forEach((item, index) => {
      csv += `${index + 1},${item.studentId},"${item.studentName}",${item.studentEmail},${item.scannedAt || '--:--'},${item.verificationStatus},"${item.note || ''}"\n`;
    });

    const fileName = `DiemDanh_Phien_${sessionId}_${Date.now()}.csv`;
    const success = await exportCSVMobile(fileName, csv);
    setIsExporting(false);

    if (success) {
      Toast.show({
        type: 'success',
        text1: 'Đã sẵn sàng chia sẻ danh sách điểm danh!',
      });
    }
  };

  const filtered = (attendanceList || []).filter((item) => {
    const matchesSearch =
      item.studentName.toLowerCase().includes(search.toLowerCase()) ||
      item.studentId.includes(search);

    if (!matchesSearch) return false;

    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'VERIFIED') return item.verificationStatus === 'VERIFIED';
    if (statusFilter === 'EXCUSED') return item.verificationStatus === 'EXCUSED';
    if (statusFilter === 'REJECTED') return item.verificationStatus === 'REJECTED';

    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'VERIFIED':
        return { label: 'Có mặt', variant: 'present' as const };
      case 'EXCUSED':
        return { label: 'Có phép', variant: 'info' as const };
      case 'REJECTED':
        return { label: 'Từ chối', variant: 'absent' as const };
      case 'DUPLICATE':
        return { label: 'Trùng lặp', variant: 'late' as const };
      default:
        return { label: status, variant: 'default' as const };
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-4 pb-3 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 mr-2">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center mr-3 shadow-sm border border-gray-100"
          >
            <Ionicons name="arrow-back" size={20} color="#022448" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-xl font-extrabold text-figma-navy" numberOfLines={1}>
              {session?.classGroupName || `Phiên #${sessionId}`}
            </Text>
            <Text className="text-xs text-figma-muted">
              {attendanceList?.length || 0} sinh viên đã quét mã
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleExportCSV}
          disabled={isExporting}
          className="w-10 h-10 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
        >
          <Ionicons name="share-outline" size={20} color="#0055c9" />
        </TouchableOpacity>
      </View>

      {/* Search & Filter */}
      <View className="px-5 mb-3">
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm MSSV hoặc họ tên sinh viên..."
          className="mb-2.5"
        />

        {/* Filter Pills */}
        <View className="flex-row space-x-1.5">
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'VERIFIED', label: 'Có mặt' },
              { key: 'EXCUSED', label: 'Có phép' },
              { key: 'REJECTED', label: 'Từ chối' },
            ] as const
          ).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-full mr-1.5 border ${
                statusFilter === tab.key
                  ? 'bg-iuh-500 border-iuh-500'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  statusFilter === tab.key ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={handleAnalyzeFraud}
            disabled={isAnalyzingFraud}
            className="px-3 py-1.5 rounded-full bg-indigo-600 border border-indigo-600 ml-auto"
          >
            <Text className="text-xs font-bold text-white">
              {isAnalyzingFraud ? 'Đang quét...' : 'AI Gian lận'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoading ? (
        <View className="px-5 space-y-2.5">
          <Skeleton height={70} borderRadius={16} className="mb-2" />
          <Skeleton height={70} borderRadius={16} className="mb-2" />
          <Skeleton height={70} borderRadius={16} className="mb-2" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id || item.studentId}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Không tìm thấy sinh viên"
              description="Chưa có dữ liệu sinh viên điểm danh phù hợp với bộ lọc."
            />
          }
          renderItem={({ item }) => {
            const badge = getStatusBadge(item.verificationStatus);
            const scanTime = item.scannedAt
              ? new Date(item.scannedAt).toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '--:--';

            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleOpenEditModal(item)}
              >
                <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-2">
                    <View className="w-10 h-10 rounded-full bg-iuh-100 items-center justify-center mr-3">
                      <Text className="text-xs font-bold text-iuh-700">
                        {item.studentName.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-figma-navy">
                        {item.studentName}
                      </Text>
                      <Text className="text-xs text-figma-muted mt-0.5">
                        MSSV: {item.studentId} • {scanTime}
                      </Text>
                      {item.note ? (
                        <Text className="text-[11px] text-iuh-600 mt-0.5" numberOfLines={1}>
                          Ghi chú: {item.note}
                        </Text>
                      ) : null}
                      {item.fraudLevel && item.fraudLevel !== 'NORMAL' ? (
                        <View
                          className={`mt-1 px-2 py-0.5 rounded-md self-start ${
                            item.fraudLevel === 'HIGH_RISK' ? 'bg-red-100' : 'bg-amber-100'
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-bold ${
                              item.fraudLevel === 'HIGH_RISK' ? 'text-red-700' : 'text-amber-800'
                            }`}
                            numberOfLines={1}
                          >
                            AI {item.fraudLevel === 'HIGH_RISK' ? 'Nguy cơ cao' : 'Nghi vấn'} ({Math.round((item.fraudScore || 0) * 100)}%)
                            {item.fraudReasons && item.fraudReasons[0] ? ` • ${item.fraudReasons[0]}` : ''}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <View className="items-end">
                    <Badge label={badge.label} variant={badge.variant} size="sm" />
                    <Text className="text-[10px] text-figma-muted mt-1">Chạm để sửa</Text>
                  </View>
                </Card>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Manual Status Edit Modal */}
      <Modal
        visible={!!selectedStudent}
        onClose={() => setSelectedStudent(null)}
        title="Điều chỉnh điểm danh sinh viên"
      >
        {selectedStudent && (
          <View>
            <View className="bg-iuh-50 p-3.5 rounded-2xl mb-4 border border-iuh-200">
              <Text className="text-sm font-bold text-figma-navy">
                {selectedStudent.studentName}
              </Text>
              <Text className="text-xs text-figma-subtext mt-0.5">
                MSSV: {selectedStudent.studentId} • {selectedStudent.studentEmail}
              </Text>
            </View>

            <Text className="text-xs font-bold text-figma-navy mb-2">
              Chọn trạng thái điểm danh:
            </Text>
            <View className="flex-row space-x-2 mb-4">
              {[
                { status: 'VERIFIED', label: 'Có mặt', color: '#10b981' },
                { status: 'EXCUSED', label: 'Có phép', color: '#3b82f6' },
                { status: 'REJECTED', label: 'Từ chối', color: '#ba1a1a' },
              ].map((btn) => (
                <TouchableOpacity
                  key={btn.status}
                  onPress={() => setNewStatus(btn.status)}
                  className={`flex-1 py-2.5 rounded-xl items-center border mx-1 ${
                    newStatus === btn.status
                      ? 'bg-iuh-500 border-iuh-500'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      newStatus === btn.status ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {btn.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="Ghi chú (lý do / phép nghỉ)"
              placeholder="VD: Nghỉ ốm có nộp giấy phép"
              value={noteText}
              onChangeText={setNoteText}
            />

            <Button
              title="Lưu thay đổi"
              variant="primary"
              size="lg"
              fullWidth
              loading={updateMutation.isPending}
              onPress={handleSaveStatus}
              className="mt-2"
            />
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}
