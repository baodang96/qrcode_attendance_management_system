import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, StatsCard, Badge, Button } from '@/components/ui';

export default function StudentDashboardScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        {/* Header */}
        <View className="flex-row items-center justify-between mb-6">
          <View>
            <Text className="text-sm font-medium text-figma-muted">Xin chào 👋</Text>
            <Text className="text-2xl font-extrabold text-figma-navy">
              Sinh Viên IUH
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(student)/profile' as any)}
            className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
          >
            <Ionicons name="person" size={22} color="#0055c9" />
          </TouchableOpacity>
        </View>

        {/* Quick QR Check-in Banner */}
        <Card className="bg-iuh-500 p-5 rounded-3xl mb-6 shadow-md shadow-iuh-500/20">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-4">
              <Text className="text-white/80 text-xs font-semibold uppercase tracking-wider mb-1">
                Điểm danh nhanh
              </Text>
              <Text className="text-white text-xl font-bold mb-2">
                Quét mã QR trong lớp
              </Text>
              <Text className="text-white/80 text-xs mb-3">
                Sử dụng camera hoặc nhập mã PIN 6 số dự phòng
              </Text>
              <Button
                title="Mở máy quét ngay"
                variant="secondary"
                size="sm"
                icon={<Ionicons name="qr-code" size={16} color="#00419e" />}
                onPress={() => router.push('/(student)/scan' as any)}
              />
            </View>
            <View className="w-16 h-16 rounded-2xl bg-white/20 items-center justify-center">
              <Ionicons name="camera" size={32} color="#ffffff" />
            </View>
          </View>
        </Card>

        {/* Stats Row */}
        <Text className="text-base font-bold text-figma-navy mb-3">
          Thống kê chuyên cần
        </Text>
        <View className="flex-row space-x-3 mb-6">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Có mặt"
              value="28"
              color="accent"
              trend="93.3%"
              trendUp={true}
              icon={<Ionicons name="checkmark-done" size={20} color="#10b981" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Vắng mặt"
              value="2"
              color="danger"
              trend="6.7%"
              trendUp={false}
              icon={<Ionicons name="close" size={20} color="#ba1a1a" />}
            />
          </View>
        </View>

        {/* Recent Attendance */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-base font-bold text-figma-navy">
            Điểm danh gần đây
          </Text>
          <TouchableOpacity onPress={() => router.push('/(student)/attendance' as any)}>
            <Text className="text-xs font-semibold text-iuh-500">Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        <Card className="p-4 mb-6">
          <View className="flex-row items-center justify-between py-2 border-b border-gray-100">
            <View>
              <Text className="text-sm font-bold text-figma-navy">
                Lập trình di động nâng cao
              </Text>
              <Text className="text-xs text-figma-muted mt-0.5">
                Ca 1 • Phòng H3.01 • 07:30
              </Text>
            </View>
            <Badge label="Có mặt" variant="present" size="sm" />
          </View>

          <View className="flex-row items-center justify-between py-2.5 border-b border-gray-100">
            <View>
              <Text className="text-sm font-bold text-figma-navy">
                Kiến trúc phần mềm
              </Text>
              <Text className="text-xs text-figma-muted mt-0.5">
                Ca 2 • Phòng A2.04 • 09:30
              </Text>
            </View>
            <Badge label="Đi trễ" variant="late" size="sm" />
          </View>

          <View className="flex-row items-center justify-between py-2">
            <View>
              <Text className="text-sm font-bold text-figma-navy">
                Hệ quản trị CSDL
              </Text>
              <Text className="text-xs text-figma-muted mt-0.5">
                Ca 3 • Phòng X12.02 • 13:00
              </Text>
            </View>
            <Badge label="Có mặt" variant="present" size="sm" />
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
