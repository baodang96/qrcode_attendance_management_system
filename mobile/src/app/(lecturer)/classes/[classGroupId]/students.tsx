import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Card, SearchBar, Badge, Button, Modal, Input, EmptyState, Skeleton } from '@/components/ui';
import { useClassGroupStudentsQuery, useClassGroupsQuery } from '@/hooks/queries/useClassGroupsQuery';
import { apiService } from '@/services/api';
import { StudentDto } from '@/types';

export default function ClassStudentsScreen() {
  const { classGroupId } = useLocalSearchParams<{ classGroupId: string }>();
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [editingStudent, setEditingStudent] = useState<StudentDto | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editExamBanned, setEditExamBanned] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const { data: students, isLoading, refetch, isRefetching } = useClassGroupStudentsQuery(classGroupId);
  const { data: classGroups } = useClassGroupsQuery();
  const currentClassGroup = (classGroups || []).find((c) => String(c.id) === String(classGroupId));
  const isExpired = currentClassGroup?.isActive === false;

  const handleOpenEdit = (student: StudentDto) => {
    if (isExpired) {
      Toast.show({
        type: 'error',
        text1: 'Học kỳ đã kết thúc',
        text2: 'Không thể thay đổi trạng thái cấm thi hoặc thông tin sinh viên.',
      });
      return;
    }
    setEditingStudent(student);
    setEditName(student.name);
    setEditEmail(student.email);
    setEditExamBanned(!!student.examBanned);
  };

  const handleSaveEdit = async () => {
    if (!editingStudent || !classGroupId) return;

    if (isExpired) {
      Toast.show({
        type: 'error',
        text1: 'Học kỳ đã kết thúc',
        text2: 'Giảng viên không có quyền chỉnh sửa học kỳ đã kết thúc.',
      });
      return;
    }

    setSavingEdit(true);
    try {
      await apiService.updateStudentInClass(classGroupId, editingStudent.studentId, {
        examBanned: editExamBanned,
      });

      Toast.show({
        type: 'success',
        text1: 'Cập nhật sinh viên thành công!',
        text2: `SV: ${editingStudent.studentId}`,
      });
      setEditingStudent(null);
      refetch();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể cập nhật thông tin sinh viên.';
      Toast.show({
        type: 'error',
        text1: 'Lỗi cập nhật',
        text2: msg,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const filtered = (students || []).filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId.includes(search) ||
      s.email.toLowerCase().includes(search.toLowerCase())
  );

  const courseTotalSessions = 15;
  const warningCount = (students || []).filter((s) => {
    if (s.examBanned) return true;
    const missed = Math.max(0, (s.totalSessions || 0) - (s.attendedCount || 0));
    const rate = Math.max(0, Math.round(((courseTotalSessions - missed) / courseTotalSessions) * 100));
    return rate < 85;
  }).length;

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-4 pb-2 flex-row items-center">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-white items-center justify-center mr-3 shadow-sm border border-gray-100"
        >
          <Ionicons name="arrow-back" size={20} color="#022448" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-xl font-extrabold text-figma-navy">
            Danh sách sinh viên
          </Text>
          <Text className="text-xs text-figma-muted">
            Lớp #{classGroupId} • {students?.length || 0} sinh viên đăng ký
          </Text>
        </View>
      </View>

      {/* Expired Class Locked Notice Banner */}
      {isExpired && (
        <View className="mx-5 mb-2.5 p-3 bg-amber-50 rounded-xl border border-amber-300 flex-row items-center">
          <Ionicons name="lock-closed" size={18} color="#d97706" />
          <View className="ml-2.5 flex-1">
            <Text className="text-xs font-bold text-amber-900">
              Học kỳ đã kết thúc (Đã khóa)
            </Text>
            <Text className="text-[11px] text-amber-700 mt-0.5 font-medium leading-tight">
              Giảng viên không thể thay đổi thông tin hoặc trạng thái cấm thi của sinh viên.
            </Text>
          </View>
        </View>
      )}

      {/* Warning Summary Banner */}
      <View className="px-5 mb-2.5">
        <View className="flex-row items-center justify-between bg-white px-3.5 py-2.5 rounded-xl border border-gray-100 shadow-sm">
          <View className="flex-row items-center">
            <Ionicons name="shield-checkmark" size={16} color="#0055c9" />
            <Text className="text-xs font-bold text-figma-navy ml-1.5">
              Chuẩn chuyên cần IUH (15 buổi)
            </Text>
          </View>
          {warningCount > 0 ? (
            <View className="flex-row items-center bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
              <Text className="text-[11px] font-extrabold text-[#ba1a1a]">
                {warningCount} SV nguy cơ (&lt; 85%)
              </Text>
            </View>
          ) : (
            <View className="flex-row items-center bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              <Text className="text-[11px] font-extrabold text-[#10b981]">
                100% An toàn
              </Text>
            </View>
          )}
        </View>
      </View>

      <View className="px-5 mb-3">
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm MSSV hoặc họ tên sinh viên..."
        />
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
              description="Chưa có sinh viên nào trong danh sách lớp này."
            />
          }
          renderItem={({ item }) => {
            const courseTotal = courseTotalSessions;
            const sessionsHeld = item.totalSessions || 0;
            const attended = item.attendedCount || 0;
            const missedCount = Math.max(0, sessionsHeld - attended);
            const safetyPercent = Math.max(
              0,
              Math.min(100, Math.round(((courseTotal - missedCount) / courseTotal) * 100))
            );
            const isExamBanned = !!item.examBanned;
            const isEligibleBan = safetyPercent < 80;
            const isWarning = safetyPercent < 85;

            return (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => handleOpenEdit(item)}
              >
                <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-2">
                    <View className="w-10 h-10 rounded-full bg-iuh-100 items-center justify-center mr-3">
                      <Text className="text-xs font-bold text-iuh-700">
                        {item.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-figma-navy">
                        {item.name}
                      </Text>
                      <Text className="text-xs text-figma-muted">
                        MSSV: {item.studentId}
                      </Text>
                      <Text className="text-[11px] font-medium text-slate-500 mt-0.5">
                        An toàn:{' '}
                        <Text
                          className={`font-bold ${
                            isEligibleBan
                              ? 'text-rose-600'
                              : isWarning
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {safetyPercent}%
                        </Text>{' '}
                        • Vắng {missedCount}/{courseTotal} ({attended}/{sessionsHeld} buổi)
                      </Text>
                    </View>
                  </View>
                  <View className="items-end">
                    <Badge
                      label={
                        isExamBanned
                          ? 'Cấm thi'
                          : isEligibleBan
                          ? 'Đủ đ/k cấm'
                          : isWarning
                          ? 'Nguy cơ'
                          : 'Đủ điều kiện'
                      }
                      variant={
                        isExamBanned || isEligibleBan
                          ? 'absent'
                          : isWarning
                          ? 'late'
                          : 'present'
                      }
                      size="sm"
                    />
                    {!isExpired ? (
                      <Text className="text-[10px] text-figma-muted mt-1">Chạm để sửa</Text>
                    ) : (
                      <Text className="text-[10px] text-slate-400 mt-1 font-semibold">🔒 Đã khóa</Text>
                    )}
                  </View>
                </Card>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Edit Student Modal */}
      <Modal
        visible={!!editingStudent}
        onClose={() => setEditingStudent(null)}
        title="Chỉnh sửa thông tin sinh viên"
      >
        {editingStudent && (
          <View>
            <Input
              label="Mã số sinh viên (MSSV)"
              value={editingStudent.studentId}
              editable={false}
              className="bg-gray-100 text-gray-500"
            />
            <Input
              label="Họ và tên"
              value={editName}
              editable={false}
              className="bg-gray-100 text-gray-500"
            />
            <Input
              label="Email"
              value={editEmail}
              editable={false}
              className="bg-gray-100 text-gray-500"
              keyboardType="email-address"
            />

            {/* Exam Banned Toggle */}
            <View className="flex-row items-center justify-between p-3.5 bg-rose-50 rounded-2xl border border-rose-200 my-2">
              <View className="flex-1 mr-3">
                <Text className="text-xs font-bold text-rose-800">
                  Cấm thi chuyên cần:
                </Text>
                <Text className="text-[11px] text-rose-600">
                  Kích hoạt nếu sinh viên vắng quá 20% số tiết quy định
                </Text>
              </View>
              <Switch
                value={editExamBanned}
                onValueChange={setEditExamBanned}
                trackColor={{ false: '#cbd5e1', true: '#ba1a1a' }}
                thumbColor="#ffffff"
              />
            </View>

            <Button
              title="Lưu thay đổi"
              variant="primary"
              size="lg"
              fullWidth
              loading={savingEdit}
              onPress={handleSaveEdit}
              className="mt-3"
            />
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}
