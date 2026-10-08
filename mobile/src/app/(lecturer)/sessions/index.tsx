import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import { Card, Badge, Button, Modal, Input, EmptyState } from '@/components/ui';

interface SessionItem {
  id: string;
  className: string;
  sessionTitle: string;
  createdAt: string;
  pinCode: string;
  status: 'ACTIVE' | 'CLOSED';
  attendeeCount: number;
  totalStudents: number;
}

const MOCK_SESSIONS: SessionItem[] = [
  {
    id: 's1',
    className: 'DHKTPM16A - Lập trình di động',
    sessionTitle: 'Buổi 5 - Expo Router & Mobile UI',
    createdAt: '07/10/2026 07:30',
    pinCode: '839201',
    status: 'ACTIVE',
    attendeeCount: 42,
    totalStudents: 45,
  },
  {
    id: 's2',
    className: 'DHCNTT17B - Kiến trúc phần mềm',
    sessionTitle: 'Buổi 4 - Domain Driven Design',
    createdAt: '05/10/2026 09:30',
    pinCode: '592810',
    status: 'CLOSED',
    attendeeCount: 48,
    totalStudents: 50,
  },
  {
    id: 's3',
    className: 'DHKTPM16B - Lập trình di động',
    sessionTitle: 'Buổi 4 - State Management Zustand',
    createdAt: '03/10/2026 13:00',
    pinCode: '104928',
    status: 'CLOSED',
    attendeeCount: 44,
    totalStudents: 45,
  },
];

export default function LecturerSessionsScreen() {
  const router = useRouter();
  const [sessions, setSessions] = useState(MOCK_SESSIONS);
  const [refreshing, setRefreshing] = useState(false);
  const [qrModalSession, setQrModalSession] = useState<SessionItem | null>(null);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newClass, setNewClass] = useState('DHKTPM16A - Lập trình di động');

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const handleCreateSession = () => {
    if (!newTitle.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Vui lòng nhập tên buổi học',
      });
      return;
    }

    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    const newSession: SessionItem = {
      id: `s_${Date.now()}`,
      className: newClass,
      sessionTitle: newTitle,
      createdAt: 'Vừa xong',
      pinCode: randomPin,
      status: 'ACTIVE',
      attendeeCount: 0,
      totalStudents: 45,
    };

    setSessions([newSession, ...sessions]);
    setCreateModalVisible(false);
    setNewTitle('');
    Toast.show({
      type: 'success',
      text1: 'Đã tạo phiên điểm danh mới!',
      text2: `Mã PIN: ${randomPin}`,
    });
    setQrModalSession(newSession);
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-4 pb-3 flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-extrabold text-figma-navy">
            Phiên điểm danh
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">
            Chiếu mã QR và theo dõi sinh viên vào lớp
          </Text>
        </View>
        <Button
          title="Tạo mới"
          variant="primary"
          size="sm"
          icon={<Ionicons name="add" size={16} color="#ffffff" />}
          onPress={() => setCreateModalVisible(true)}
        />
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0055c9']} />
        }
        ListEmptyComponent={
          <EmptyState
            title="Chưa có phiên nào"
            description="Nhấn nút Tạo mới để bắt đầu một phiên điểm danh."
          />
        }
        renderItem={({ item }) => (
          <Card className="mb-3.5 p-4">
            <View className="flex-row items-start justify-between mb-2">
              <View className="flex-1 mr-2">
                <Text className="text-base font-bold text-figma-navy">
                  {item.className}
                </Text>
                <Text className="text-xs text-figma-subtext mt-0.5">
                  {item.sessionTitle}
                </Text>
              </View>
              <Badge
                label={item.status === 'ACTIVE' ? 'Đang diễn ra' : 'Đã kết thúc'}
                variant={item.status === 'ACTIVE' ? 'present' : 'default'}
                size="sm"
              />
            </View>

            <View className="flex-row items-center justify-between py-2 border-t border-b border-gray-100 my-2">
              <View className="flex-row items-center">
                <Ionicons name="time-outline" size={14} color="#64748b" />
                <Text className="text-xs text-figma-muted ml-1">{item.createdAt}</Text>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="keypad-outline" size={14} color="#64748b" />
                <Text className="text-xs font-bold text-iuh-600 ml-1">
                  PIN: {item.pinCode}
                </Text>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="people-outline" size={14} color="#64748b" />
                <Text className="text-xs font-semibold text-figma-navy ml-1">
                  {item.attendeeCount}/{item.totalStudents} SV
                </Text>
              </View>
            </View>

            {/* Actions */}
            <View className="flex-row space-x-2 mt-1">
              <Button
                title="Chiếu QR"
                variant="primary"
                size="sm"
                className="flex-1 mr-1"
                icon={<Ionicons name="qr-code" size={14} color="#ffffff" />}
                onPress={() => setQrModalSession(item)}
              />
              <Button
                title="DS Điểm danh"
                variant="outline"
                size="sm"
                className="flex-1 ml-1"
                icon={<Ionicons name="list" size={14} color="#0055c9" />}
                onPress={() => router.push(`/(lecturer)/sessions/${item.id}/attendance` as any)}
              />
            </View>
          </Card>
        )}
      />

      {/* QR Code Presentation Modal */}
      <Modal
        visible={!!qrModalSession}
        onClose={() => setQrModalSession(null)}
        title="Mã QR Điểm Danh"
      >
        {qrModalSession && (
          <View className="items-center py-4">
            <Text className="text-base font-bold text-figma-navy text-center mb-1">
              {qrModalSession.className}
            </Text>
            <Text className="text-xs text-figma-muted text-center mb-5">
              {qrModalSession.sessionTitle}
            </Text>

            <View className="p-4 bg-white rounded-3xl border border-gray-200 shadow-md mb-5">
              <QRCode
                value={`IUH_ATTENDANCE:${qrModalSession.id}:${qrModalSession.pinCode}`}
                size={220}
                color="#022448"
              />
            </View>

            <View className="bg-iuh-50 border border-iuh-200 rounded-2xl px-5 py-3 items-center w-full">
              <Text className="text-xs text-figma-subtext uppercase tracking-wider mb-0.5">
                Mã PIN dự phòng
              </Text>
              <Text className="text-3xl font-extrabold text-iuh-600 tracking-widest">
                {qrModalSession.pinCode}
              </Text>
            </View>
          </View>
        )}
      </Modal>

      {/* Create Session Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title="Tạo phiên điểm danh mới"
      >
        <Input
          label="Tên buổi học"
          placeholder="VD: Buổi 6 - Ôn tập giữa kỳ"
          value={newTitle}
          onChangeText={setNewTitle}
        />
        <Button
          title="Bắt đầu phiên"
          variant="primary"
          fullWidth
          onPress={handleCreateSession}
          className="mt-3"
        />
      </Modal>
    </SafeAreaView>
  );
}
