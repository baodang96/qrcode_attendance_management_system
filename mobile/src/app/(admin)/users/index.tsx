import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, SearchBar } from '@/components/ui';

interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'LECTURER' | 'ADMIN';
  status: 'ACTIVE' | 'LOCKED';
}

const MOCK_USERS: UserAccount[] = [
  { id: '1', name: 'Nguyễn Văn An', email: '20081234@student.iuh.edu.vn', role: 'STUDENT', status: 'ACTIVE' },
  { id: '2', name: 'Trần Thị Bình', email: '20081235@student.iuh.edu.vn', role: 'STUDENT', status: 'ACTIVE' },
  { id: '3', name: 'ThS. Nguyễn Văn Giảng', email: 'nguyenvangiang@iuh.edu.vn', role: 'LECTURER', status: 'ACTIVE' },
  { id: '4', name: 'TS. Lê Hoàng Minh', email: 'lehoangminh@iuh.edu.vn', role: 'LECTURER', status: 'ACTIVE' },
  { id: '5', name: 'Quản trị viên Hệ thống', email: 'admin@iuh.edu.vn', role: 'ADMIN', status: 'ACTIVE' },
];

export default function AdminUsersScreen() {
  const [search, setSearch] = useState('');

  const filtered = MOCK_USERS.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  const getRoleBadge = (role: UserAccount['role']) => {
    switch (role) {
      case 'ADMIN': return { label: 'Admin', variant: 'present' as const };
      case 'LECTURER': return { label: 'Giảng viên', variant: 'info' as const };
      case 'STUDENT': return { label: 'Sinh viên', variant: 'default' as const };
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <View className="px-5 pt-4 pb-3">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Quản lý người dùng
        </Text>
        <Text className="text-xs text-figma-muted mb-4">
          Danh sách tài khoản sinh viên, giảng viên và quản trị viên
        </Text>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm theo tên hoặc email..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        renderItem={({ item }) => {
          const badge = getRoleBadge(item.role);

          return (
            <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-10 h-10 rounded-full bg-iuh-100 items-center justify-center mr-3">
                  <Text className="text-xs font-bold text-iuh-700">
                    {item.name.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-figma-navy">
                    {item.name}
                  </Text>
                  <Text className="text-xs text-figma-muted">{item.email}</Text>
                </View>
              </View>
              <Badge label={badge.label} variant={badge.variant} size="sm" />
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}
