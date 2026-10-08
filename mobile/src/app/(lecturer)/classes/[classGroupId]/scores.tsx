import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, SearchBar } from '@/components/ui';

interface StudentScoreItem {
  id: string;
  studentId: string;
  fullName: string;
  presentSessions: number;
  totalSessions: number;
  calculatedScore: number;
}

const MOCK_CLASS_SCORES: StudentScoreItem[] = [
  { id: '1', studentId: '20081234', fullName: 'Nguyễn Văn An', presentSessions: 14, totalSessions: 15, calculatedScore: 9.3 },
  { id: '2', studentId: '20081235', fullName: 'Trần Thị Bình', presentSessions: 13, totalSessions: 15, calculatedScore: 8.7 },
  { id: '3', studentId: '20081236', fullName: 'Lê Hoàng Cường', presentSessions: 11, totalSessions: 15, calculatedScore: 7.3 },
  { id: '4', studentId: '20081237', fullName: 'Phạm Minh Đức', presentSessions: 15, totalSessions: 15, calculatedScore: 10.0 },
  { id: '5', studentId: '20081238', fullName: 'Hoàng Lan Hương', presentSessions: 8, totalSessions: 15, calculatedScore: 5.3 },
];

export default function ClassScoresScreen() {
  const { classGroupId } = useLocalSearchParams<{ classGroupId: string }>();
  const router = useRouter();
  const [search, setSearch] = useState('');

  const filtered = MOCK_CLASS_SCORES.filter(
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
            Bảng điểm chuyên cần
          </Text>
          <Text className="text-xs text-figma-muted">
            Lớp #{classGroupId} • Thang điểm 10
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
        renderItem={({ item }) => {
          const isEligible = item.calculatedScore >= 7.0;

          return (
            <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
              <View className="flex-1 mr-3">
                <Text className="text-sm font-bold text-figma-navy">
                  {item.fullName}
                </Text>
                <Text className="text-xs text-figma-muted mt-0.5">
                  MSSV: {item.studentId} • {item.presentSessions}/{item.totalSessions} buổi
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-lg font-extrabold text-iuh-600">
                  {item.calculatedScore.toFixed(1)}
                </Text>
                <Badge
                  label={isEligible ? 'Đạt' : 'Cảnh báo'}
                  variant={isEligible ? 'present' : 'absent'}
                  size="sm"
                />
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}
