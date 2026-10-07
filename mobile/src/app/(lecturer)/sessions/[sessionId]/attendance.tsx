import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, SearchBar, Button } from '@/components/ui';

interface StudentAttendanceItem {
  id: string;
  studentId: string;
  fullName: string;
  checkInTime: string;
  status: 'present' | 'late' | 'absent';
}

const MOCK_ATTENDEES: StudentAttendanceItem[] = [
  { id: '1', studentId: '20081234', fullName: 'Nguyễn Văn An', checkInTime: '07:32', status: 'present' },
  { id: '2', studentId: '20081235', fullName: 'Trần Thị Bình', checkInTime: '07:34', status: 'present' },
  { id: '3', studentId: '20081236', fullName: 'Lê Hoàng Cường', checkInTime: '07:46', status: 'late' },
  { id: '4', studentId: '20081237', fullName: 'Phạm Minh Đức', checkInTime: '07:35', status: 'present' },
  { id: '5', studentId: '20081238', fullName: 'Hoàng Lan Hương', checkInTime: '--:--', status: 'absent' },
];

export default function SessionAttendanceScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [attendees, setAttendees] = useState(MOCK_ATTENDEES);

  const filtered = attendees.filter(
    (a) =>
      a.fullName.toLowerCase().includes(search.toLowerCase()) ||
      a.studentId.includes(search)
  );

  const getStatusLabel = (s: StudentAttendanceItem['status']) => {
    switch (s) {
      case 'present': return 'Có mặt';
      case 'late': return 'Đi trễ';
      case 'absent': return 'Vắng';
    }
  };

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
            Danh sách điểm danh
          </Text>
          <Text className="text-xs text-figma-muted">
            Phiên #{sessionId} • 42/45 SV có mặt
          </Text>
        </View>
      </View>

      <View className="px-5 mb-3">
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm MSSV hoặc họ tên..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-10 h-10 rounded-full bg-iuh-100 items-center justify-center mr-3">
                <Text className="text-xs font-bold text-iuh-700">
                  {item.fullName.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-figma-navy">
                  {item.fullName}
                </Text>
                <Text className="text-xs text-figma-muted">
                  MSSV: {item.studentId} • {item.checkInTime}
                </Text>
              </View>
            </View>
            <Badge
              label={getStatusLabel(item.status)}
              variant={item.status}
              size="sm"
            />
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
