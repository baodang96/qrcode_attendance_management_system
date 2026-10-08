import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, Badge, SearchBar, Button } from '@/components/ui';

interface ClassGroup {
  id: string;
  name: string;
  code: string;
  courseName: string;
  studentCount: number;
  semester: string;
}

const MOCK_CLASSES: ClassGroup[] = [
  {
    id: 'cg1',
    name: 'DHKTPM16A',
    code: '420300305101',
    courseName: 'Lập trình di động nâng cao',
    studentCount: 45,
    semester: 'HK1 (2026-2027)',
  },
  {
    id: 'cg2',
    name: 'DHCNTT17B',
    code: '420300308202',
    courseName: 'Kiến trúc phần mềm',
    studentCount: 50,
    semester: 'HK1 (2026-2027)',
  },
  {
    id: 'cg3',
    name: 'DHKTPM16B',
    code: '420300305102',
    courseName: 'Lập trình di động nâng cao',
    studentCount: 45,
    semester: 'HK1 (2026-2027)',
  },
  {
    id: 'cg4',
    name: 'DHHTTT16A',
    code: '420300309101',
    courseName: 'Hệ quản trị CSDL nâng cao',
    studentCount: 42,
    semester: 'HK1 (2026-2027)',
  },
];

export default function LecturerClassesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');

  const filtered = MOCK_CLASSES.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.courseName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-3">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Lớp học phần
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Quản lý danh sách sinh viên và bảng điểm chuyên cần
        </Text>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm tên lớp hoặc môn học..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Card className="mb-3.5 p-4">
            <View className="flex-row items-start justify-between mb-2">
              <View className="flex-1 mr-2">
                <Text className="text-base font-bold text-figma-navy">
                  {item.name} - {item.courseName}
                </Text>
                <Text className="text-xs text-figma-muted mt-0.5">
                  Mã lớp: {item.code} • {item.semester}
                </Text>
              </View>
              <Badge label={`${item.studentCount} SV`} variant="info" size="sm" />
            </View>

            <View className="flex-row space-x-2 mt-3 pt-3 border-t border-gray-100">
              <Button
                title="Sinh viên"
                variant="outline"
                size="sm"
                className="flex-1 mr-1"
                icon={<Ionicons name="people" size={14} color="#0055c9" />}
                onPress={() => router.push(`/(lecturer)/classes/${item.id}/students` as any)}
              />
              <Button
                title="Điểm số"
                variant="primary"
                size="sm"
                className="flex-1 ml-1"
                icon={<Ionicons name="bar-chart" size={14} color="#ffffff" />}
                onPress={() => router.push(`/(lecturer)/classes/${item.id}/scores` as any)}
              />
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
