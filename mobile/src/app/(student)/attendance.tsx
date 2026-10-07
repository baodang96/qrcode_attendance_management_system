import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, SearchBar, EmptyState } from '@/components/ui';

interface AttendanceRecord {
  id: string;
  courseName: string;
  sessionTitle: string;
  time: string;
  date: string;
  room: string;
  status: 'present' | 'late' | 'absent' | 'excused';
}

const MOCK_RECORDS: AttendanceRecord[] = [
  {
    id: '1',
    courseName: 'Lập trình di động nâng cao',
    sessionTitle: 'Buổi 5 - Expo Router & State Management',
    time: '07:35',
    date: '07/10/2026',
    room: 'H3.01',
    status: 'present',
  },
  {
    id: '2',
    courseName: 'Kiến trúc phần mềm',
    sessionTitle: 'Buổi 4 - Microservices Pattern',
    time: '09:45',
    date: '05/10/2026',
    room: 'A2.04',
    status: 'late',
  },
  {
    id: '3',
    courseName: 'Hệ quản trị CSDL',
    sessionTitle: 'Buổi 6 - Indexing & Optimization',
    time: '13:00',
    date: '02/10/2026',
    room: 'X12.02',
    status: 'present',
  },
  {
    id: '4',
    courseName: 'An toàn mạng máy tính',
    sessionTitle: 'Buổi 3 - Public Key Cryptography',
    time: '15:15',
    date: '28/09/2026',
    room: 'B1.08',
    status: 'absent',
  },
];

export default function StudentAttendanceScreen() {
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [records, setRecords] = useState(MOCK_RECORDS);

  const filtered = records.filter(
    (r) =>
      r.courseName.toLowerCase().includes(search.toLowerCase()) ||
      r.sessionTitle.toLowerCase().includes(search.toLowerCase())
  );

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const getStatusLabel = (status: AttendanceRecord['status']) => {
    switch (status) {
      case 'present':
        return 'Có mặt';
      case 'late':
        return 'Đi trễ';
      case 'absent':
        return 'Vắng mặt';
      case 'excused':
        return 'Có phép';
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Lịch sử điểm danh
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Toàn bộ các buổi điểm danh trong học kỳ hiện tại
        </Text>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm theo môn học hoặc buổi học..."
          className="mb-3"
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0055c9']} />
        }
        ListEmptyComponent={
          <EmptyState
            title="Không tìm thấy bản ghi"
            description="Chưa có dữ liệu điểm danh phù hợp với từ khóa tìm kiếm."
          />
        }
        renderItem={({ item }) => (
          <Card className="mb-3 p-4">
            <View className="flex-row items-start justify-between mb-2">
              <View className="flex-1 mr-2">
                <Text className="text-base font-bold text-figma-navy">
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
                <Ionicons name="calendar-outline" size={14} color="#64748b" />
                <Text className="text-xs text-figma-muted ml-1">{item.date}</Text>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="time-outline" size={14} color="#64748b" />
                <Text className="text-xs text-figma-muted ml-1">{item.time}</Text>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="location-outline" size={14} color="#64748b" />
                <Text className="text-xs text-figma-muted ml-1">{item.room}</Text>
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
