import React from 'react';
import { View, Text, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Badge } from '@/components/ui';

interface CourseScore {
  id: string;
  courseName: string;
  courseCode: string;
  credits: number;
  attended: number;
  total: number;
  score: number;
}

const MOCK_SCORES: CourseScore[] = [
  {
    id: '1',
    courseName: 'Lập trình di động nâng cao',
    courseCode: 'CS421',
    credits: 3,
    attended: 14,
    total: 15,
    score: 9.3,
  },
  {
    id: '2',
    courseName: 'Kiến trúc phần mềm',
    courseCode: 'SE310',
    credits: 3,
    attended: 13,
    total: 15,
    score: 8.7,
  },
  {
    id: '3',
    courseName: 'Hệ quản trị CSDL',
    courseCode: 'DB202',
    credits: 4,
    attended: 15,
    total: 15,
    score: 10.0,
  },
  {
    id: '4',
    courseName: 'An toàn mạng máy tính',
    courseCode: 'NET305',
    credits: 3,
    attended: 10,
    total: 15,
    score: 6.7,
  },
];

export default function StudentScoresScreen() {
  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Điểm chuyên cần
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Điểm số chuyên cần tích lũy theo từng học phần
        </Text>
      </View>

      <FlatList
        data={MOCK_SCORES}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        renderItem={({ item }) => {
          const percentage = Math.round((item.attended / item.total) * 100);
          const isGood = percentage >= 80;

          return (
            <Card className="mb-3.5 p-4">
              <View className="flex-row items-start justify-between mb-2">
                <View className="flex-1 mr-2">
                  <Text className="text-base font-bold text-figma-navy">
                    {item.courseName}
                  </Text>
                  <Text className="text-xs text-figma-muted mt-0.5">
                    Mã HP: {item.courseCode} • {item.credits} tín chỉ
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-xl font-extrabold text-iuh-600">
                    {item.score.toFixed(1)}
                  </Text>
                  <Text className="text-[10px] text-figma-muted">Thang 10</Text>
                </View>
              </View>

              {/* Progress bar */}
              <View className="my-2">
                <View className="flex-row justify-between mb-1">
                  <Text className="text-xs text-figma-subtext">
                    Đã tham gia: {item.attended}/{item.total} buổi
                  </Text>
                  <Text className="text-xs font-semibold text-figma-navy">
                    {percentage}%
                  </Text>
                </View>
                <View className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <View
                    className={`h-full rounded-full ${
                      isGood ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                </View>
              </View>

              <View className="mt-2 pt-2 border-t border-gray-100 flex-row justify-between items-center">
                <Badge
                  label={isGood ? 'Đạt chuẩn' : 'Cảnh báo vắng'}
                  variant={isGood ? 'present' : 'absent'}
                  size="sm"
                />
                <Text className="text-[11px] text-figma-muted">
                  {isGood ? 'Được dự thi cuối kỳ' : 'Nguy cơ cấm thi'}
                </Text>
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}
