import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card, SearchBar, Badge } from '@/components/ui';

interface StudentMember {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  presentRate: number;
}

const MOCK_MEMBERS: StudentMember[] = [
  { id: '1', studentId: '20081234', fullName: 'Nguyễn Văn An', email: '20081234@student.iuh.edu.vn', presentRate: 95 },
  { id: '2', studentId: '20081235', fullName: 'Trần Thị Bình', email: '20081235@student.iuh.edu.vn', presentRate: 90 },
  { id: '3', studentId: '20081236', fullName: 'Lê Hoàng Cường', email: '20081236@student.iuh.edu.vn', presentRate: 80 },
  { id: '4', studentId: '20081237', fullName: 'Phạm Minh Đức', email: '20081237@student.iuh.edu.vn', presentRate: 100 },
  { id: '5', studentId: '20081238', fullName: 'Hoàng Lan Hương', email: '20081238@student.iuh.edu.vn', presentRate: 65 },
];

export default function ClassStudentsScreen() {
  const { classGroupId } = useLocalSearchParams<{ classGroupId: string }>();
  const router = useRouter();
  const [search, setSearch] = useState('');

  const filtered = MOCK_MEMBERS.filter(
    (s) =>
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId.includes(search)
  );

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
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
            Lớp #{classGroupId} • {MOCK_MEMBERS.length} sinh viên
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
                  MSSV: {item.studentId}
                </Text>
              </View>
            </View>
            <Badge
              label={`${item.presentRate}%`}
              variant={item.presentRate >= 80 ? 'present' : 'absent'}
              size="sm"
            />
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
