import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '@/services/api';
import { announcementService } from '@/services/announcementService';
import Toast from 'react-native-toast-message';

export default function CreateAnnouncementScreen() {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [activeCourses, setActiveCourses] = useState<any[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadActiveCourses();
  }, []);

  const loadActiveCourses = async () => {
    setIsLoadingCourses(true);
    try {
      // Gọi API danh sách lớp học phần của giảng viên
      const res = await api.get('/class-groups');
      const classes = Array.isArray(res.data) ? res.data : [];

      // Lọc các lớp học phần ở học kỳ đang hoạt động (isCurrent === true hoặc isActive === true)
      const currentSemesterClasses = classes.filter((c: any) => {
        // Kiểm tra xem lớp hoặc học kỳ có đang hoạt động không
        return c.isActive !== false;
      });

      setActiveCourses(currentSemesterClasses);
      // Mặc định chọn lớp đầu tiên nếu có
      if (currentSemesterClasses.length > 0) {
        setSelectedCourseIds([currentSemesterClasses[0].id]);
      }
    } catch (e) {
      console.warn('Failed to load active courses for announcement:', e);
      Toast.show({ type: 'error', text1: 'Không tải được danh sách lớp học phần' });
    } finally {
      setIsLoadingCourses(false);
    }
  };

  const toggleSelectCourse = (courseId: number) => {
    setSelectedCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const selectAll = () => {
    if (selectedCourseIds.length === activeCourses.length) {
      setSelectedCourseIds([]);
    } else {
      setSelectedCourseIds(activeCourses.map((c) => c.id));
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tiêu đề thông báo');
      return;
    }
    if (!content.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập nội dung thông báo');
      return;
    }
    if (selectedCourseIds.length === 0) {
      Alert.alert('Lỗi', 'Vui lòng chọn ít nhất một lớp học phần để gửi thông báo');
      return;
    }

    setIsSubmitting(true);
    try {
      await announcementService.createAnnouncement({
        title: title.trim(),
        content: content.trim(),
        courseIds: selectedCourseIds,
      });

      Toast.show({
        type: 'success',
        text1: 'Đã gửi thông báo thành công!',
        text2: `Đã gửi push notification đến ${selectedCourseIds.length} lớp học phần`,
      });

      router.back();
    } catch (e: any) {
      console.error('Failed to create announcement:', e);
      Alert.alert(
        'Không thể gửi thông báo',
        e?.response?.data?.message || e.message || 'Đã có lỗi xảy ra'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top', 'bottom']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-100">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full items-center justify-center -ml-1 mr-1"
        >
          <Ionicons name="close" size={24} color="#1f2937" />
        </TouchableOpacity>

        <Text className="text-lg font-bold text-gray-900 flex-1 text-center">
          Gửi thông báo đến lớp
        </Text>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting || !title.trim() || !content.trim() || selectedCourseIds.length === 0}
          className={`px-3.5 py-1.5 rounded-xl ${
            isSubmitting || !title.trim() || !content.trim() || selectedCourseIds.length === 0
              ? 'bg-gray-200'
              : 'bg-iuh-600'
          }`}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Text
              className={`text-xs font-bold ${
                !title.trim() || !content.trim() || selectedCourseIds.length === 0
                  ? 'text-gray-400'
                  : 'text-white'
              }`}
            >
              Gửi ngay
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-4 py-4" keyboardShouldPersistTaps="handled">
        {/* Notice Info Banner */}
        <View className="bg-blue-50/60 p-3.5 rounded-2xl border border-blue-100 flex-row items-start mb-4">
          <Ionicons name="information-circle" size={20} color="#0055c9" className="mt-0.5" />
          <Text className="text-xs text-blue-900 ml-2.5 flex-1 leading-5">
            Thông báo sẽ được đẩy trực tiếp lên điện thoại của sinh viên qua Push Notification (ngay cả khi sinh viên tắt ứng dụng). Chỉ áp dụng cho các lớp thuộc học kỳ đang hoạt động.
          </Text>
        </View>

        {/* Tiêu đề */}
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-3 shadow-sm">
          <Text className="text-xs font-bold text-gray-700 uppercase mb-2">
            Tiêu đề thông báo *
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Ví dụ: Dời lịch học môn Lập trình Web sang phòng H5.01"
            placeholderTextColor="#9ca3af"
            maxLength={200}
            className="text-sm text-gray-900 bg-gray-50 p-3 rounded-xl border border-gray-200"
          />
        </View>

        {/* Nội dung */}
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-3 shadow-sm">
          <Text className="text-xs font-bold text-gray-700 uppercase mb-2">
            Nội dung chi tiết *
          </Text>
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder="Nhập nội dung thông báo đầy đủ cho sinh viên..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            className="text-sm text-gray-900 bg-gray-50 p-3 rounded-xl border border-gray-200 min-h-[120px]"
          />
        </View>

        {/* Chọn các lớp học phần */}
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-6 shadow-sm">
          <View className="flex-row items-center justify-between mb-3">
            <View>
              <Text className="text-xs font-bold text-gray-700 uppercase">
                Gửi đến lớp học phần *
              </Text>
              <Text className="text-[11px] text-gray-400">
                Đã chọn {selectedCourseIds.length}/{activeCourses.length} lớp
              </Text>
            </View>

            {activeCourses.length > 0 && (
              <TouchableOpacity
                onPress={selectAll}
                className="px-2.5 py-1 rounded-lg bg-gray-100 active:bg-gray-200"
              >
                <Text className="text-xs font-semibold text-iuh-600">
                  {selectedCourseIds.length === activeCourses.length
                    ? 'Bỏ chọn tất cả'
                    : 'Chọn tất cả'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {isLoadingCourses ? (
            <View className="py-6 items-center">
              <ActivityIndicator size="small" color="#0055c9" />
              <Text className="text-xs text-gray-400 mt-2">Đang tải danh sách lớp...</Text>
            </View>
          ) : activeCourses.length === 0 ? (
            <Text className="text-xs text-gray-400 py-3 text-center">
              Không có lớp học phần nào đang hoạt động trong học kỳ này
            </Text>
          ) : (
            activeCourses.map((course) => {
              const isChecked = selectedCourseIds.includes(course.id);
              return (
                <TouchableOpacity
                  key={course.id}
                  onPress={() => toggleSelectCourse(course.id)}
                  className={`flex-row items-center p-3 rounded-xl mb-2 border ${
                    isChecked
                      ? 'border-iuh-500 bg-blue-50/30'
                      : 'border-gray-100 bg-gray-50'
                  }`}
                  activeOpacity={0.7}
                >
                  <View
                    className={`w-5 h-5 rounded-md border items-center justify-center mr-3 ${
                      isChecked
                        ? 'border-iuh-600 bg-iuh-600'
                        : 'border-gray-300 bg-white'
                    }`}
                  >
                    {isChecked && <Ionicons name="checkmark" size={14} color="#ffffff" />}
                  </View>

                  <View className="flex-1">
                    <View className="flex-row items-center">
                      <View className="bg-gray-200 px-1.5 py-0.5 rounded mr-1.5">
                        <Text className="text-[10px] font-bold text-gray-700">
                          {course.courseCode || 'Môn học'}
                        </Text>
                      </View>
                      <Text
                        className={`text-sm flex-1 ${
                          isChecked ? 'font-bold text-iuh-900' : 'text-gray-800'
                        }`}
                        numberOfLines={1}
                      >
                        {course.name}
                      </Text>
                    </View>
                    <Text className="text-[11px] text-gray-400 mt-0.5">
                      {course.studentCount ?? course.enrolledCount ?? 0} sinh viên • {course.semester || 'Học kỳ hiện tại'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
