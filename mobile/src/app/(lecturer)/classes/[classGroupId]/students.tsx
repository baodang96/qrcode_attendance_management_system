import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Card, SearchBar, Badge, Button, Modal, Input, EmptyState, Skeleton } from '@/components/ui';
import { useClassGroupStudentsQuery } from '@/hooks/queries/useClassGroupsQuery';
import { classService } from '@/services/classService';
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

  const handleOpenEdit = (student: StudentDto) => {
    setEditingStudent(student);
    setEditName(student.name);
    setEditEmail(student.email);
    setEditExamBanned(!!student.examBanned);
  };

  const handleSaveEdit = async () => {
    if (!editingStudent || !classGroupId) return;

    setSavingEdit(true);
    try {
      await classService.updateStudentInClass(classGroupId, editingStudent.studentId, {
        name: editName.trim(),
        email: editEmail.trim(),
        examBanned: editExamBanned,
      });

      Toast.show({
        type: 'success',
        text1: 'Cập nhật sinh viên thành công!',
        text2: `SV: ${editingStudent.studentId}`,
      });
      setEditingStudent(null);
      refetch();
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Lỗi cập nhật',
        text2: 'Không thể cập nhật thông tin sinh viên.',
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

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-4 pb-3 flex-row items-center">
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
            const isBanned = !!item.examBanned;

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
                        MSSV: {item.studentId} • {item.email}
                      </Text>
                    </View>
                  </View>
                  <View className="items-end">
                    <Badge
                      label={isBanned ? 'Cấm thi' : 'Đủ điều kiện'}
                      variant={isBanned ? 'absent' : 'present'}
                      size="sm"
                    />
                    <Text className="text-[10px] text-figma-muted mt-1">Chạm để sửa</Text>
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
              onChangeText={setEditName}
            />
            <Input
              label="Email"
              value={editEmail}
              onChangeText={setEditEmail}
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
