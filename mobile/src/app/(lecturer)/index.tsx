import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, StatsCard, Badge, Button } from '@/components/ui';

export default function LecturerDashboardScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        {/* Header */}
        <View className="flex-row items-center justify-between mb-6">
          <View>
            <Text className="text-sm font-medium text-figma-muted">Xin chào 👋</Text>
            <Text className="text-2xl font-extrabold text-figma-navy">
              ThS. Nguyễn Văn Giảng
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(lecturer)/profile' as any)}
            className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
          >
            <Ionicons name="school" size={22} color="#0055c9" />
          </TouchableOpacity>
        </View>

        {/* Quick Session Start Banner */}
        <Card className="bg-iuh-500 p-5 rounded-3xl mb-6 shadow-md shadow-iuh-500/20">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-4">
              <Text className="text-white/80 text-xs font-semibold uppercase tracking-wider mb-1">
                Tạo nhanh phiên điểm danh
              </Text>
              <Text className="text-white text-xl font-bold mb-2">
                Chiếu QR Code cho lớp
              </Text>
              <Text className="text-white/80 text-xs mb-3">
                Sinh viên có thể quét QR hoặc nhập mã PIN dự phòng
              </Text>
              <Button
                title="Tạo phiên mới ngay"
                variant="secondary"
                size="sm"
                icon={<Ionicons name="add-circle" size={16} color="#00419e" />}
                onPress={() => router.push('/(lecturer)/sessions' as any)}
              />
            </View>
            <View className="w-16 h-16 rounded-2xl bg-white/20 items-center justify-center">
              <Ionicons name="qr-code" size={32} color="#ffffff" />
            </View>
          </View>
        </Card>

        {/* Stats Row */}
        <Text className="text-base font-bold text-figma-navy mb-3">
          Tổng quan giảng dạy
        </Text>
        <View className="flex-row space-x-3 mb-6">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Lớp học phần"
              value="4"
              color="primary"
              icon={<Ionicons name="book" size={20} color="#0055c9" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Tổng sinh viên"
              value="182"
              color="accent"
              icon={<Ionicons name="people" size={20} color="#10b981" />}
            />
          </View>
        </View>

        {/* Recent Sessions */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-base font-bold text-figma-navy">
            Phiên điểm danh vừa tạo
          </Text>
          <TouchableOpacity onPress={() => router.push('/(lecturer)/sessions' as any)}>
            <Text className="text-xs font-semibold text-iuh-500">Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        <Card className="p-4 mb-6">
          <View className="py-2.5 border-b border-gray-100">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-sm font-bold text-figma-navy">
                DHKTPM16A - Lập trình di động
              </Text>
              <Badge label="Đang diễn ra" variant="present" size="sm" />
            </View>
            <Text className="text-xs text-figma-muted">
              Đã điểm danh: 42/45 SV • Mã PIN: 839201
            </Text>
          </View>

          <View className="py-2.5 border-b border-gray-100">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-sm font-bold text-figma-navy">
                DHCNTT17B - Kiến trúc phần mềm
              </Text>
              <Badge label="Đã kết thúc" variant="default" size="sm" />
            </View>
            <Text className="text-xs text-figma-muted">
              Đã điểm danh: 48/50 SV • Ngày 05/10/2026
            </Text>
          </View>

          <View className="py-2.5">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-sm font-bold text-figma-navy">
                DHKTPM16B - Lập trình di động
              </Text>
              <Badge label="Đã kết thúc" variant="default" size="sm" />
            </View>
            <Text className="text-xs text-figma-muted">
              Đã điểm danh: 44/45 SV • Ngày 03/10/2026
            </Text>
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
