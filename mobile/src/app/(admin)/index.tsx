import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, StatsCard, Button, Badge } from '@/components/ui';
import { useAdminDashboardQuery } from '@/hooks/queries/useAdminDashboardQuery';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import Toast from 'react-native-toast-message';

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: stats, isLoading, refetch, isRefetching } = useAdminDashboardQuery();

  // Announcement modal state for Admin
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastContent, setBroadcastContent] = useState('');
  const [classesList, setClassesList] = useState<any[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

  const openBroadcastModal = async () => {
    setShowBroadcastModal(true);
    setLoadingClasses(true);
    try {
      const res = await api.get('/class-groups');
      const list = (res.data || []).filter((c: any) => c.isActive !== false);
      setClassesList(list);
      setSelectedCourseIds(list.map((c: any) => Number(c.id)));
    } catch (e) {
      console.warn('Failed to load classes for broadcast:', e);
    } finally {
      setLoadingClasses(false);
    }
  };

  const toggleSelectAll = () => {
    const allIds = classesList.map((c) => Number(c.id));
    const allSelected = allIds.length > 0 && allIds.every((id) => selectedCourseIds.includes(id));
    if (allSelected) {
      setSelectedCourseIds([]);
    } else {
      setSelectedCourseIds(allIds);
    }
  };

  const toggleCourse = (id: number) => {
    setSelectedCourseIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSendBroadcast = async () => {
    if (!broadcastTitle.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tiêu đề thông báo.');
      return;
    }
    if (!broadcastContent.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập nội dung thông báo.');
      return;
    }
    if (selectedCourseIds.length === 0) {
      Alert.alert('Chưa chọn lớp', 'Vui lòng chọn ít nhất một lớp học phần để gửi thông báo.');
      return;
    }

    setIsSendingBroadcast(true);
    try {
      await api.post('/announcements', {
        title: broadcastTitle.trim(),
        content: broadcastContent.trim(),
        courseIds: selectedCourseIds,
      });

      setShowBroadcastModal(false);
      setBroadcastTitle('');
      setBroadcastContent('');
      setSelectedCourseIds([]);

      Toast.show({
        type: 'success',
        text1: 'Gửi thông báo thành công',
        text2: `Đã phát thông báo Hệ thống đến ${selectedCourseIds.length} lớp học phần.`,
      });
    } catch (err: any) {
      Alert.alert(
        'Lỗi gửi thông báo',
        err.response?.data?.message || err.message || 'Không thể gửi thông báo lúc này.'
      );
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView
        className="flex-1 px-5 pt-4 pb-8"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            colors={['#0055c9']}
          />
        }
      >
        {/* Header */}
        <View className="flex-row items-center justify-between mb-5">
          <View>
            <View className="flex-row items-center">
              <Text className="text-xs font-bold text-figma-muted uppercase tracking-wider mr-1.5">
                Quản trị viên
              </Text>
              <Badge label="Root Admin" variant="present" size="sm" />
            </View>
            <Text className="text-2xl font-black text-figma-navy mt-1">
              {user?.name || 'Hệ thống IUH'}
            </Text>
          </View>
          <View className="flex-row items-center">
            <TouchableOpacity
              onPress={() => router.push('/(admin)/ai-assistant' as any)}
              className="w-12 h-12 rounded-2xl bg-blue-50 items-center justify-center shadow-sm border border-blue-100 mr-2"
              accessibilityLabel="Mở Trợ lý AI"
            >
              <Ionicons name="sparkles" size={22} color="#0055c9" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(admin)/profile' as any)}
              className="w-12 h-12 rounded-2xl bg-white items-center justify-center shadow-sm border border-gray-100"
            >
              <Ionicons name="shield-checkmark" size={24} color="#0055c9" />
            </TouchableOpacity>
          </View>
        </View>

        {/* System Active Sessions Banner */}
        <View className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 mb-5 flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-10 h-10 rounded-2xl bg-emerald-50 items-center justify-center mr-3 border border-emerald-200">
              <View className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-extrabold text-figma-navy">
                Máy chủ IUH Smart Campus
              </Text>
              <Text className="text-[11px] text-figma-muted mt-0.5">
                {stats?.activeSessionsCount || 0} phiên điểm danh đang phát sóng mã QR
              </Text>
            </View>
          </View>
          <Badge label="Online" variant="present" size="sm" />
        </View>

        {/* System Stats Grid */}
        <Text className="text-sm font-black text-figma-navy uppercase tracking-wider mb-3">
          Số liệu toàn hệ thống
        </Text>

        <View className="flex-row space-x-3 mb-3">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tổng người dùng"
              value={isLoading ? '...' : (stats?.totalUsers || 1420).toLocaleString('vi-VN')}
              color="primary"
              icon={<Ionicons name="people" size={20} color="#0055c9" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Lớp học phần"
              value={isLoading ? '...' : (stats?.totalClasses || 86).toString()}
              color="accent"
              icon={<Ionicons name="school" size={20} color="#10b981" />}
            />
          </View>
        </View>

        <View className="flex-row space-x-3 mb-6">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tổng phiên học"
              value={isLoading ? '...' : (stats?.totalSessions || 142).toString()}
              color="warning"
              icon={<Ionicons name="time" size={20} color="#f59e0b" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Lượt điểm danh"
              value={isLoading ? '...' : (stats?.totalCheckIns || 1850).toLocaleString('vi-VN')}
              color="accent"
              icon={<Ionicons name="checkmark-done-circle" size={20} color="#10b981" />}
            />
          </View>
        </View>

        {/* User Distribution Card */}
        <Card className="p-4 mb-6">
          <Text className="text-xs font-bold text-figma-navy mb-3">
            Phân bổ loại tài khoản
          </Text>
          <View className="flex-row items-center justify-between py-2 border-b border-gray-100">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-blue-500 mr-2" />
              <Text className="text-xs text-figma-navy font-medium">Sinh viên</Text>
            </View>
            <Text className="text-xs font-extrabold text-figma-navy">
              {stats?.studentCount || 1350} tài khoản
            </Text>
          </View>
          <View className="flex-row items-center justify-between py-2 border-b border-gray-100">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-2" />
              <Text className="text-xs text-figma-navy font-medium">Giảng viên bộ môn</Text>
            </View>
            <Text className="text-xs font-extrabold text-figma-navy">
              {stats?.lecturerCount || 65} giảng viên
            </Text>
          </View>
          <View className="flex-row items-center justify-between py-2">
            <View className="flex-row items-center">
              <View className="w-2.5 h-2.5 rounded-full bg-purple-500 mr-2" />
              <Text className="text-xs text-figma-navy font-medium">Quản trị viên IT</Text>
            </View>
            <Text className="text-xs font-extrabold text-figma-navy">5 cán bộ</Text>
          </View>
        </Card>

        {/* Quick Admin Actions */}
        <Text className="text-sm font-black text-figma-navy uppercase tracking-wider mb-3">
          Tác vụ quản trị nhanh
        </Text>

        {/* Broadcast Announcement Action Card */}
        <Card className="p-4 mb-3.5 border border-blue-200 bg-blue-50/20">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="megaphone" size={20} color="#0055c9" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Gửi thông báo lớp học
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Phát thông báo Hệ thống tới toàn bộ sinh viên trong các lớp học phần
              </Text>
            </View>
            <Button
              title="Gửi ngay"
              variant="primary"
              size="sm"
              onPress={openBroadcastModal}
            />
          </View>
        </Card>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="bar-chart" size={20} color="#0055c9" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Báo cáo & Thống kê
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Xem thống kê điểm danh theo buổi học và bảng điểm chuyên cần toàn trường
              </Text>
            </View>
            <Button
              title="Xem"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(admin)/reports' as any)}
            />
          </View>
        </Card>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="people-circle" size={20} color="#0055c9" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Quản lý người dùng
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Thêm, sửa thông tin, phân quyền và khóa tài khoản người dùng
              </Text>
            </View>
            <Button
              title="Quản lý"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(admin)/users' as any)}
            />
          </View>
        </Card>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="cloud-upload" size={20} color="#10b981" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Import sinh viên CSV
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Tải lên tệp danh sách sinh viên từ điện thoại vào lớp học phần
              </Text>
            </View>
            <Button
              title="Import"
              variant="primary"
              size="sm"
              onPress={() => router.push('/(admin)/users/import-review' as any)}
            />
          </View>
        </Card>

        <Card className="p-4 mb-8">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <View className="flex-row items-center mb-1">
                <Ionicons name="shield-half" size={20} color="#6366f1" className="mr-1.5" />
                <Text className="text-base font-extrabold text-figma-navy ml-1.5">
                  Hồ sơ & Bảo mật
                </Text>
              </View>
              <Text className="text-xs text-figma-muted">
                Đổi mật khẩu quản trị và kiểm tra thông tin hệ thống
              </Text>
            </View>
            <Button
              title="Cấu hình"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(admin)/profile' as any)}
            />
          </View>
        </Card>
      </ScrollView>

      {/* Admin Broadcast Modal */}
      <Modal visible={showBroadcastModal} animationType="slide" transparent>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-5 max-h-[85%] min-h-[60%]">
            <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 mb-3">
              <View>
                <Text className="text-lg font-black text-gray-900">
                  Gửi thông báo Hệ thống
                </Text>
                <Text className="text-xs text-gray-400">
                  Thông báo ưu tiên cao nhất từ Ban Giám Hiệu / Quản trị viên
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowBroadcastModal(false)}>
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
              {/* Tiêu đề */}
              <Text className="text-xs font-bold text-gray-700 uppercase mb-1">
                Tiêu đề thông báo *
              </Text>
              <TextInput
                value={broadcastTitle}
                onChangeText={setBroadcastTitle}
                placeholder="Ví dụ: Thông báo lịch nghỉ lễ, kế hoạch thi..."
                placeholderTextColor="#9ca3af"
                className="bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 mb-3"
              />

              {/* Nội dung */}
              <Text className="text-xs font-bold text-gray-700 uppercase mb-1">
                Nội dung thông báo *
              </Text>
              <TextInput
                value={broadcastContent}
                onChangeText={setBroadcastContent}
                placeholder="Nhập nội dung chi tiết thông báo..."
                placeholderTextColor="#9ca3af"
                multiline
                numberOfLines={3}
                className="bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 mb-3 min-h-[80px]"
                textAlignVertical="top"
              />

              {/* Chọn lớp */}
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-xs font-bold text-gray-700 uppercase">
                  Chọn lớp nhận ({selectedCourseIds.length}/{classesList.length})
                </Text>
                <TouchableOpacity onPress={toggleSelectAll}>
                  <Text className="text-xs font-bold text-[#0055c9]">
                    {classesList.length > 0 &&
                    classesList.every((c) => selectedCourseIds.includes(Number(c.id)))
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả các lớp'}
                  </Text>
                </TouchableOpacity>
              </View>

              {loadingClasses ? (
                <View className="py-6 items-center">
                  <ActivityIndicator size="small" color="#0055c9" />
                  <Text className="text-xs text-gray-400 mt-2">Đang tải danh sách lớp...</Text>
                </View>
              ) : classesList.length === 0 ? (
                <View className="py-6 items-center">
                  <Text className="text-xs text-gray-400">Không tìm thấy lớp học phần nào</Text>
                </View>
              ) : (
                classesList.map((cls) => {
                  const isChecked = selectedCourseIds.includes(Number(cls.id));
                  return (
                    <TouchableOpacity
                      key={cls.id}
                      onPress={() => toggleCourse(Number(cls.id))}
                      className={`flex-row items-center p-3 mb-2 rounded-xl border ${
                        isChecked
                          ? 'bg-blue-50/40 border-[#0055c9]'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isChecked ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={isChecked ? '#0055c9' : '#9ca3af'}
                      />
                      <View className="flex-1 ml-2.5">
                        <View className="flex-row items-center mb-0.5">
                          <Text className="text-xs font-bold text-[#0055c9] mr-1.5">
                            {cls.courseCode || cls.code}
                          </Text>
                          <Text
                            className="text-xs font-bold text-gray-800 flex-1"
                            numberOfLines={1}
                          >
                            {cls.name}
                          </Text>
                        </View>
                        <Text className="text-[11px] text-gray-400" numberOfLines={1}>
                          {cls.courseName} • {cls.semesterName || cls.semester || 'Học kỳ'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {/* Footer Buttons */}
            <View className="flex-row items-center space-x-2 pt-3 border-t border-gray-100 mt-2">
              <TouchableOpacity
                onPress={() => setShowBroadcastModal(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 items-center justify-center mr-1"
              >
                <Text className="text-xs font-bold text-gray-600">Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSendBroadcast}
                disabled={isSendingBroadcast || selectedCourseIds.length === 0}
                className={`flex-1 py-3 rounded-xl items-center justify-center ml-1 flex-row ${
                  isSendingBroadcast || selectedCourseIds.length === 0
                    ? 'bg-gray-300'
                    : 'bg-[#0055c9]'
                }`}
              >
                {isSendingBroadcast ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="paper-plane" size={14} color="#ffffff" />
                    <Text className="text-xs font-bold text-white ml-1.5">
                      Gửi ({selectedCourseIds.length} lớp)
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
