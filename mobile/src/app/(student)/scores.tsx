import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StudentScoresContent } from '@/components/StudentScoresContent';

export default function StudentScoresScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-3 flex-row items-center">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-white items-center justify-center border border-gray-200 mr-3"
          accessibilityLabel="Quay lại"
        >
          <Ionicons name="arrow-back" size={20} color="#022448" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-xl font-extrabold text-figma-navy">
            Điểm chuyên cần
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">
            Điểm chuyên cần từng học phần và chi tiết từng buổi
          </Text>
        </View>
      </View>

      <StudentScoresContent />
    </SafeAreaView>
  );
}
