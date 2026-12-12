import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, SearchBar, EmptyState, Skeleton } from '@/components/ui';
import { StudentScoresContent } from '@/components/StudentScoresContent';
import { useStudentDashboardQuery } from '@/hooks/queries/useStudentDashboardQuery';
import { apiService } from '@/services/api';
import { SemesterDto } from '@/types';

type StatusFilter = 'ALL' | 'VERIFIED' | 'EXCUSED' | 'ABSENT';
type AttendanceTab = 'HISTORY' | 'SCORES';

interface FlattenedAttendanceItem {
  id: string;
  courseName: string;
  courseCode: string;
  sessionTitle: string;
  date: string;
  time: string;
  status: 'present' | 'late' | 'absent' | 'excused';
  verificationStatus: string;
  note?: string | null;
  semester?: string;
}

export default function StudentAttendanceScreen() {
  const [activeTab, setActiveTab] = useState<AttendanceTab>('HISTORY');
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('ALL');
  const [selectedSemester, setSelectedSemester] = useState<string>('Tất cả');
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);

  const { data, isLoading, refetch, isRefetching } = useStudentDashboardQuery();

  useEffect(() => {
    apiService
      .getSemesters()
      .then((sems) => {
        setSemestersList(sems);
        const current = sems.find((s) => s.isCurrent);
        if (current) {
          setSelectedSemester(current.name);
        }
      })
      .catch((err) => {
        console.log('Error fetching semesters in mobile attendance:', err);
      });
  }, []);

  // Chỉ nạp các học kỳ mà bản thân sinh viên có dữ liệu và đã/đang diễn ra
  const semesters = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const listFromClasses = (data?.classDetails || [])
      .map((cd) => cd.classGroup.semester)
      .filter((s): s is string => !!s);
    const unique = Array.from(new Set(listFromClasses));

    // Loại bỏ các học kỳ chưa diễn ra
    const filtered = unique.filter((semName) => {
      const semObj = semestersList.find((s) => s.name === semName);
      if (!semObj) return true;
      if (semObj.isCurrent) return true;
      if (semObj.startDate && semObj.startDate > todayStr) {
        return false;
      }
      return true;
    });

    // Sắp xếp thứ tự thời gian: mới nhất -> cũ nhất
    filtered.sort((a, b) => {
      const semA = semestersList.find((s) => s.name === a);
      const semB = semestersList.find((s) => s.name === b);
      if (semA?.startDate && semB?.startDate) {
        return semB.startDate.localeCompare(semA.startDate);
      }
      return b.localeCompare(a);
    });
    return filtered;
  }, [data, semestersList]);

  // Flatten sessions and records across all enrolled courses (lọc theo học kỳ)
  const allItems: FlattenedAttendanceItem[] = [];

  (data?.classDetails || []).forEach((cd) => {
    if (selectedSemester !== 'Tất cả' && cd.classGroup.semester !== selectedSemester) {
      return;
    }

    // Sắp xếp các buổi học theo thời gian tăng dần để đánh số Buổi 1 -> Buổi n chính xác
    const sortedSessions = [...(cd.sessions || [])].sort(
      (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );

    // Map records
    const recordedSessionIds = new Set(cd.myRecords.map((r) => String(r.sessionId)));

    cd.myRecords.forEach((rec, idx) => {
      const parsedDate = rec.scannedAt ? new Date(rec.scannedAt) : new Date();
      const dateStr = parsedDate.toLocaleDateString('vi-VN');
      const timeStr = parsedDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

      const sessionIdx = sortedSessions.findIndex((s) => String(s.id) === String(rec.sessionId));
      const sessionNum = sessionIdx >= 0 ? sessionIdx + 1 : idx + 1;

      allItems.push({
        id: rec.id || `rec_${cd.classGroup.id}_${idx}`,
        courseName: cd.classGroup.courseName,
        courseCode: cd.classGroup.courseCode,
        sessionTitle: `Buổi ${sessionNum} - Điểm danh lớp ${cd.classGroup.name}`,
        date: dateStr,
        time: timeStr,
        status:
          rec.verificationStatus === 'VERIFIED'
            ? 'present'
            : rec.verificationStatus === 'EXCUSED'
            ? 'excused'
            : rec.verificationStatus === 'LATE'
            ? 'late'
            : 'absent',
        verificationStatus: rec.verificationStatus,
        note: rec.note || (rec.verificationStatus === 'ABSENT' ? 'Vắng mặt' : undefined),
        semester: cd.classGroup.semester,
      });
    });

    // If there were sessions in this class that have no attendance record at all, add them as missed
    const unrecordedSessions = (cd.sessions || []).filter(
      (s) => !recordedSessionIds.has(String(s.id))
    );
    unrecordedSessions.forEach((s, i) => {
      const sDate = s.startedAt ? new Date(s.startedAt) : null;
      const unrecIdx = sortedSessions.findIndex((sess) => String(sess.id) === String(s.id));
      const unrecNum = unrecIdx >= 0 ? unrecIdx + 1 : i + 1;
      allItems.push({
        id: `unrecorded_${s.id || i}`,
        courseName: cd.classGroup.courseName,
        courseCode: cd.classGroup.courseCode,
        sessionTitle: `Buổi ${unrecNum} (Vắng) - Lớp ${cd.classGroup.name}`,
        date: sDate ? sDate.toLocaleDateString('vi-VN') : 'Chưa có',
        time: sDate ? sDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--',
        status: 'absent',
        verificationStatus: 'ABSENT',
        note: 'Vắng mặt (Chưa quét)',
        semester: cd.classGroup.semester,
      });
    });
  });

  const filtered = allItems.filter((item) => {
    const matchesSearch =
      item.courseName.toLowerCase().includes(search.toLowerCase()) ||
      item.courseCode.toLowerCase().includes(search.toLowerCase()) ||
      item.sessionTitle.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (selectedStatus === 'ALL') return true;
    if (selectedStatus === 'VERIFIED') return item.verificationStatus === 'VERIFIED';
    if (selectedStatus === 'EXCUSED') return item.verificationStatus === 'EXCUSED';
    if (selectedStatus === 'ABSENT') return item.verificationStatus === 'ABSENT';

    return true;
  });

  const getStatusLabel = (status: FlattenedAttendanceItem['status']) => {
    switch (status) {
      case 'present':
        return 'Có mặt';
      case 'late':
        return 'Đi trễ';
      case 'excused':
        return 'Có phép';
      case 'absent':
        return 'Vắng mặt';
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          {activeTab === 'HISTORY' ? 'Lịch sử điểm danh' : 'Điểm chuyên cần'}
        </Text>
        <Text className="text-xs text-figma-muted mb-3">
          {activeTab === 'HISTORY'
            ? 'Chi tiết tất cả các buổi học đã tham gia và vắng mặt'
            : 'Điểm số chuyên cần từng lớp học phần và chi tiết cộng/trừ từng buổi'}
        </Text>

        {/* Segmented Tab Switcher */}
        <View className="flex-row bg-white p-1 rounded-2xl border border-gray-200 mb-3">
          <TouchableOpacity
            onPress={() => setActiveTab('HISTORY')}
            activeOpacity={0.8}
            className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center ${
              activeTab === 'HISTORY' ? 'bg-iuh-500' : 'bg-transparent'
            }`}
          >
            <Ionicons
              name="time-outline"
              size={15}
              color={activeTab === 'HISTORY' ? '#ffffff' : '#64748b'}
            />
            <Text
              className={`text-xs font-bold ml-1.5 ${
                activeTab === 'HISTORY' ? 'text-white' : 'text-figma-subtext'
              }`}
            >
              Lịch sử điểm danh
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveTab('SCORES')}
            activeOpacity={0.8}
            className={`flex-1 py-2.5 rounded-xl flex-row items-center justify-center ${
              activeTab === 'SCORES' ? 'bg-iuh-500' : 'bg-transparent'
            }`}
          >
            <Ionicons
              name="ribbon-outline"
              size={15}
              color={activeTab === 'SCORES' ? '#ffffff' : '#64748b'}
            />
            <Text
              className={`text-xs font-bold ml-1.5 ${
                activeTab === 'SCORES' ? 'text-white' : 'text-figma-subtext'
              }`}
            >
              Điểm chuyên cần
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {activeTab === 'SCORES' ? (
        <StudentScoresContent />
      ) : (
        <>
          <View className="px-5 pb-2">
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm theo tên hoặc mã môn học..."
              className="mb-2.5"
            />

        {/* Semester Filter Pills */}
        {semesters.length > 0 && (
          <View className="mb-2.5">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {['Tất cả', ...semesters].map((sem) => {
                const isCurrent = sem !== 'Tất cả' && semestersList.find((s) => s.name === sem)?.isCurrent;
                const isSelected = selectedSemester === sem;
                return (
                  <TouchableOpacity
                    key={sem}
                    onPress={() => setSelectedSemester(sem)}
                    className={`px-3 py-1 rounded-full mr-1.5 border flex-row items-center ${
                      isSelected
                        ? 'bg-iuh-600 border-iuh-600'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        isSelected ? 'text-white' : 'text-figma-subtext'
                      }`}
                    >
                      {sem === 'Tất cả' ? 'Tất cả HK' : sem}
                    </Text>
                    {Boolean(isCurrent) && (
                      <View
                        className={`ml-1 px-1.5 py-0.2 rounded-full ${
                          isSelected ? 'bg-white/20' : 'bg-emerald-100'
                        }`}
                      >
                        <Text
                          className={`text-[9px] font-bold ${
                            isSelected ? 'text-white' : 'text-emerald-700'
                          }`}
                        >
                          Hiện tại
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Status Filter Tabs */}
        <View className="flex-row space-x-2 mb-2">
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'VERIFIED', label: 'Có mặt' },
              { key: 'ABSENT', label: 'Vắng' },
            ] as const
          ).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setSelectedStatus(tab.key)}
              className={`px-3.5 py-1.5 rounded-full mr-1.5 border ${
                selectedStatus === tab.key
                  ? 'bg-iuh-500 border-iuh-500'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selectedStatus === tab.key ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <View className="px-5 py-4 space-y-3">
          <Skeleton height={80} borderRadius={16} className="mb-2" />
          <Skeleton height={80} borderRadius={16} className="mb-2" />
          <Skeleton height={80} borderRadius={16} className="mb-2" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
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
              title="Không tìm thấy bản ghi"
              description="Chưa có dữ liệu điểm danh phù hợp với bộ lọc hiện tại."
            />
          }
          renderItem={({ item }) => (
            <Card className="mb-2.5 p-3.5">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-2">
                  <Text className="text-sm font-bold text-figma-navy">
                    {item.courseName}
                  </Text>
                  <Text className="text-xs text-figma-subtext mt-0.5">
                    {item.sessionTitle}
                  </Text>
                </View>
                <Badge
                  label={getStatusLabel(item.status)}
                  variant={item.status}
                  size="sm"
                />
              </View>

              <View className="flex-row items-center pt-2 border-t border-gray-100 justify-between">
                <View className="flex-row items-center">
                  <Ionicons name="calendar-outline" size={13} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">{item.date}</Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="time-outline" size={13} color="#64748b" />
                  <Text className="text-xs text-figma-muted ml-1">{item.time}</Text>
                </View>
                {item.note ? (
                  <View className="flex-row items-center max-w-[120px]">
                    <Ionicons name="information-circle-outline" size={13} color="#0055c9" />
                    <Text className="text-xs text-iuh-600 ml-1 numberOfLines={1}">
                      {item.note}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Card>
          )}
        />
      )}
        </>
      )}
    </SafeAreaView>
  );
}
