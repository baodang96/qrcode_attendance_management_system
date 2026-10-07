import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Card, StatsCard, Button } from '@/components/ui';

export default function AdminDashboardScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        {/* Header */}
        <View className="flex-row items-center justify-between mb-6">
          <View>
            <Text className="text-sm font-medium text-figma-muted">Quản trị viên 🛡️</Text>
            <Text className="text-2xl font-extrabold text-figma-navy">
              Hệ thống IUH
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(admin)/profile' as any)}
            className="w-11 h-11 rounded-full bg-white items-center justify-center shadow-sm border border-gray-100"
          >
            <Ionicons name="shield-checkmark" size={22} color="#0055c9" />
          </TouchableOpacity>
        </View>

        {/* System Stats */}
        <View className="flex-row space-x-3 mb-3">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tổng người dùng"
              value="1,420"
              color="primary"
              icon={<Ionicons name="people" size={20} color="#0055c9" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Lớp học phần"
              value="86"
              color="accent"
              icon={<Ionicons name="school" size={20} color="#10b981" />}
            />
          </View>
        </View>

        <View className="flex-row space-x-3 mb-6">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Phiên hôm nay"
              value="42"
              color="warning"
              icon={<Ionicons name="qr-code" size={20} color="#f59e0b" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="Lượt điểm danh"
              value="1,850"
              color="accent"
              icon={<Ionicons name="checkmark-done" size={20} color="#10b981" />}
            />
          </View>
        </View>

        {/* Quick Admin Actions */}
        <Text className="text-base font-bold text-figma-navy mb-3">
          Tác vụ quản trị nhanh
        </Text>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-2">
              <Text className="text-base font-bold text-figma-navy">
                Quản lý người dùng
              </Text>
              <Text className="text-xs text-figma-muted mt-0.5">
                Xem danh sách, phân quyền sinh viên và giảng viên
              </Text>
            </View>
            <Button
              title="Quản lý"
              variant="outline"
              size="sm"
              onPress={() => router.push('/(admin)/users' as any)}
            />
          </View>
        </Card>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-2">
              <Text className="text-base font-bold text-figma-navy">
                Import sinh viên bằng CSV
              </Text>
              <Text className="text-xs text-figma-muted mt-0.5">
                Tải lên file danh sách sinh viên từ bộ nhớ máy
              </Text>
            </View>
            <Button
              title="Import"
              variant="primary"
              size="sm"
              onPress={() => router.push('/(admin)/users/import-review' as any)}
            />
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
