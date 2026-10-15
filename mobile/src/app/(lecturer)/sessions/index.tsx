import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Dimensions, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import QRCode from 'react-native-qrcode-svg';
import { Card, Badge, Button, Modal, EmptyState, Skeleton } from '@/components/ui';
import { useSessionsQuery } from '@/hooks/queries/useSessionsQuery';
import { useClassGroupsQuery } from '@/hooks/queries/useClassGroupsQuery';
import { useCreateSessionMutation } from '@/hooks/mutations/useCreateSessionMutation';
import { useCloseSessionMutation } from '@/hooks/mutations/useCloseSessionMutation';
import { generatePinFromToken, apiService } from '@/services/api';
import { SessionResponse } from '@/types';

const QR_SIZE = Math.min(260, Dimensions.get('window').width - 120);

export default function LecturerSessionsScreen() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CLOSED'>('ALL');
  const [qrModalSession, setQrModalSession] = useState<SessionResponse | null>(null);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedDuration, setSelectedDuration] = useState<number>(10);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // GPS Geofencing States
  const [enableGeofencing, setEnableGeofencing] = useState(true);
  const [maxRadius, setMaxRadius] = useState<number>(100);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);

  const { data: sessions, isLoading, refetch, isRefetching } = useSessionsQuery();
  const { data: classGroups } = useClassGroupsQuery();
  const createMutation = useCreateSessionMutation();
  const closeMutation = useCloseSessionMutation();

  const fetchLocation = async () => {
    setGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setGpsCoords({
          lat: Number(loc.coords.latitude.toFixed(6)),
          lng: Number(loc.coords.longitude.toFixed(6)),
        });
      } else {
        setGpsCoords({ lat: 10.822159, lng: 106.687497 });
      }
    } catch {
      setGpsCoords({ lat: 10.822159, lng: 106.687497 });
    } finally {
      setGettingLocation(false);
    }
  };

  useEffect(() => {
    if (createModalVisible && enableGeofencing && !gpsCoords) {
      fetchLocation();
    }
  }, [createModalVisible, enableGeofencing]);

  // Set default selected class group
  useEffect(() => {
    if (classGroups && classGroups.length > 0 && !selectedClassId) {
      setSelectedClassId(classGroups[0].id);
    }
  }, [classGroups, selectedClassId]);

  // Real-time polling attendance count every 3s while QR modal is active
  useEffect(() => {
    if (!qrModalSession || qrModalSession.status !== 'ACTIVE') return;
    const interval = setInterval(() => {
      apiService.getSessionById(qrModalSession.id).then((updated) => {
        setQrModalSession(updated);
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(interval);
  }, [qrModalSession?.id, qrModalSession?.status]);

  // Countdown timer for active QR Modal
  useEffect(() => {
    if (!qrModalSession || qrModalSession.status !== 'ACTIVE') {
      setSecondsLeft(0);
      return;
    }

    const calcRemaining = () => {
      const expiry = new Date(qrModalSession.qrExpiresAt).getTime();
      const diff = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0 && qrModalSession.status === 'ACTIVE') {
        setQrModalSession((prev) => (prev ? { ...prev, status: 'EXPIRED' } : null));
      }
    };

    calcRemaining();
    const timer = setInterval(calcRemaining, 1000);
    return () => clearInterval(timer);
  }, [qrModalSession]);

  const handleCreateSession = async () => {
    if (!selectedClassId) return;

    try {
      const newSession = await createMutation.mutateAsync({
        classGroupId: selectedClassId,
        durationMinutes: selectedDuration,
        latitude: enableGeofencing && gpsCoords ? gpsCoords.lat : undefined,
        longitude: enableGeofencing && gpsCoords ? gpsCoords.lng : undefined,
        maxRadiusMeters: enableGeofencing ? maxRadius : undefined,
      });
      setCreateModalVisible(false);
      setQrModalSession(newSession);
    } catch {}
  };

  const handleCloseSession = async (sessionId: string) => {
    try {
      await closeMutation.mutateAsync(sessionId);
      if (qrModalSession && qrModalSession.id === sessionId) {
        setQrModalSession((prev) => (prev ? { ...prev, status: 'CLOSED' } : null));
      }
    } catch {}
  };

  const filteredSessions = (sessions || []).filter((s) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'ACTIVE') return s.status === 'ACTIVE';
    if (statusFilter === 'CLOSED') return s.status === 'CLOSED' || s.status === 'EXPIRED';
    return true;
  });

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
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
            Tạo & trình chiếu mã QR điểm danh trực tiếp cho sinh viên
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

      {/* Filter Tabs */}
      <View className="px-5 flex-row space-x-2 mb-3">
        {(
          [
            { key: 'ALL', label: 'Tất cả' },
            { key: 'ACTIVE', label: 'Đang mở' },
            { key: 'CLOSED', label: 'Đã đóng' },
          ] as const
        ).map((tab) => (
          <TouchableOpacity
            key={tab.key}
            onPress={() => setStatusFilter(tab.key)}
            className={`px-4 py-1.5 rounded-full mr-2 border ${
              statusFilter === tab.key
                ? 'bg-iuh-500 border-iuh-500'
                : 'bg-white border-gray-200'
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                statusFilter === tab.key ? 'text-white' : 'text-figma-subtext'
              }`}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View className="px-5 space-y-3">
          <Skeleton height={130} borderRadius={16} className="mb-3" />
          <Skeleton height={130} borderRadius={16} className="mb-3" />
        </View>
      ) : (
        <FlatList
          data={filteredSessions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              colors={['#0055c9']}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Chưa có phiên điểm danh"
              description="Nhấn nút 'Tạo mới' ở trên để khởi tạo phiên điểm danh cho lớp."
              actionTitle="Tạo phiên ngay"
              onAction={() => setCreateModalVisible(true)}
            />
          }
          renderItem={({ item }) => {
            const isActive = item.status === 'ACTIVE';
            const pinCode = generatePinFromToken(item.qrToken);

            return (
              <Card className="mb-3.5 p-4">
                <View className="flex-row items-start justify-between mb-2">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-bold text-figma-navy">
                      {item.classGroupName || item.courseName}
                    </Text>
                    <Text className="text-xs text-figma-subtext mt-0.5">
                      {item.courseName} • Mã HP: {item.courseCode}
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    {item.geofencingEnabled ? (
                      <View className="flex-row items-center bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mr-1.5">
                        <Ionicons name="location" size={11} color="#059669" />
                        <Text className="text-[10px] font-bold text-emerald-700 ml-0.5">
                          GPS ({item.maxRadiusMeters || 100}m)
                        </Text>
                      </View>
                    ) : null}
                    <Badge
                      label={isActive ? 'Đang mở' : 'Đã kết thúc'}
                      variant={isActive ? 'present' : 'default'}
                      size="sm"
                    />
                  </View>
                </View>

                <View className="flex-row items-center justify-between py-2 border-t border-b border-gray-100 my-2">
                  <View className="flex-row items-center">
                    <Ionicons name="time-outline" size={14} color="#64748b" />
                    <Text className="text-xs text-figma-muted ml-1">
                      {new Date(item.startedAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                  <View className="flex-row items-center bg-iuh-50 px-2 py-0.5 rounded-lg border border-iuh-200">
                    <Ionicons name="keypad-outline" size={13} color="#0055c9" />
                    <Text className="text-xs font-bold text-iuh-700 ml-1">
                      PIN: {pinCode}
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    <Ionicons name="people-outline" size={14} color="#64748b" />
                    <Text className="text-xs font-semibold text-figma-navy ml-1">
                      {item.attendanceCount}/{item.enrolledCount ?? 0} SV
                    </Text>
                  </View>
                </View>

                {/* Actions */}
                <View className="flex-row space-x-2 mt-1">
                  <Button
                    title="Chiếu QR"
                    variant={isActive ? 'primary' : 'outline'}
                    size="sm"
                    className="flex-1 mr-1"
                    icon={<Ionicons name="qr-code" size={14} color={isActive ? '#ffffff' : '#0055c9'} />}
                    onPress={() => setQrModalSession(item)}
                  />
                  <Button
                    title="DS Điểm danh"
                    variant="outline"
                    size="sm"
                    className="flex-1 ml-1"
                    icon={<Ionicons name="list" size={14} color="#0055c9" />}
                    onPress={() =>
                      router.push(`/(lecturer)/sessions/${item.id}/attendance` as any)
                    }
                  />
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* QR Code Presentation Modal */}
      <Modal
        visible={!!qrModalSession}
        onClose={() => setQrModalSession(null)}
        title="Trình chiếu mã QR điểm danh"
      >
        {qrModalSession && (
          <View className="items-center py-2">
            <Text className="text-base font-bold text-figma-navy text-center mb-0.5">
              {qrModalSession.classGroupName} - {qrModalSession.courseName}
            </Text>
            <Text className="text-xs text-figma-muted text-center mb-4">
              Sinh viên dùng Camera quét mã bên dưới hoặc nhập PIN 6 số
            </Text>

            {/* QR Box */}
            <View className="p-4 bg-white rounded-3xl border border-gray-200 shadow-lg mb-3 items-center justify-center">
              <QRCode
                value={qrModalSession.qrToken || `IUH_ATTENDANCE:${qrModalSession.id}`}
                size={QR_SIZE}
                color="#022448"
              />
            </View>

            {/* Geofencing Status & Live Count */}
            <View className="flex-row items-center justify-center space-x-2 mb-3">
              {qrModalSession.geofencingEnabled ? (
                <View className="flex-row items-center bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 mr-2">
                  <Ionicons name="location" size={12} color="#059669" />
                  <Text className="text-[11px] font-bold text-emerald-700 ml-1">
                    GPS ({qrModalSession.maxRadiusMeters || 100}m)
                  </Text>
                </View>
              ) : (
                <View className="flex-row items-center bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200 mr-2">
                  <Ionicons name="globe-outline" size={12} color="#0055c9" />
                  <Text className="text-[11px] font-bold text-iuh-700 ml-1">
                    Toàn quốc
                  </Text>
                </View>
              )}
              <View className="flex-row items-center bg-iuh-50 px-2.5 py-1 rounded-full border border-iuh-200">
                <Ionicons name="people" size={12} color="#0055c9" />
                <Text className="text-[11px] font-bold text-iuh-700 ml-1">
                  Đã quét: {qrModalSession.attendanceCount || 0}/{qrModalSession.enrolledCount || 0} SV
                </Text>
              </View>
            </View>

            {/* Countdown timer if active */}
            {qrModalSession.status === 'ACTIVE' && secondsLeft > 0 ? (
              <View className="flex-row items-center bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200 mb-3">
                <Ionicons name="timer-outline" size={16} color="#d97706" className="mr-1.5" />
                <Text className="text-xs font-bold text-amber-800 ml-1">
                  Mã QR tự động hết hạn sau: {formatTimer(secondsLeft)}
                </Text>
              </View>
            ) : (
              <Badge label="Phiên điểm danh đã kết thúc" variant="default" className="mb-3" />
            )}

            {/* PIN Code Box */}
            <View className="bg-iuh-50 border border-iuh-200 rounded-2xl px-6 py-2.5 items-center w-full mb-4">
              <Text className="text-[11px] text-figma-subtext uppercase tracking-wider mb-0.5 font-bold">
                MÃ PIN ĐIỂM DANH DỰ PHÒNG
              </Text>
              <Text className="text-3xl font-extrabold text-iuh-600 tracking-widest">
                {(() => {
                  const pin = generatePinFromToken(qrModalSession.qrToken);
                  return `${pin.slice(0, 3)} ${pin.slice(3, 6)}`;
                })()}
              </Text>
            </View>

            {/* Action Buttons */}
            <View className="w-full space-y-2">
              <Button
                title="Xem danh sách đã điểm danh"
                variant="primary"
                fullWidth
                onPress={() => {
                  const id = qrModalSession.id;
                  setQrModalSession(null);
                  router.push(`/(lecturer)/sessions/${id}/attendance` as any);
                }}
              />
              {qrModalSession.status === 'ACTIVE' && (
                <Button
                  title="Đóng phiên ngay bây giờ"
                  variant="outline"
                  className="mt-2 border-rose-300"
                  style={{ borderColor: '#fca5a5' }}
                  fullWidth
                  loading={closeMutation.isPending}
                  onPress={() => handleCloseSession(qrModalSession.id)}
                />
              )}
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
        <Text className="text-xs font-bold text-figma-navy mb-2">
          1. Chọn lớp học phần:
        </Text>
        <View className="mb-4">
          {(classGroups || []).map((cg) => {
            const isSelected = selectedClassId === cg.id;
            return (
              <TouchableOpacity
                key={cg.id}
                onPress={() => setSelectedClassId(cg.id)}
                className={`p-3 rounded-xl mb-1.5 border flex-row items-center justify-between ${
                  isSelected ? 'bg-iuh-50 border-iuh-500' : 'bg-white border-gray-200'
                }`}
              >
                <View className="flex-1 mr-2">
                  <Text className={`text-sm font-bold ${isSelected ? 'text-iuh-700' : 'text-figma-navy'}`}>
                    {cg.name} - {cg.courseName}
                  </Text>
                  <Text className="text-[11px] text-figma-muted">Mã HP: {cg.courseCode}</Text>
                </View>
                {isSelected && (
                  <Ionicons name="checkmark-circle" size={20} color="#0055c9" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text className="text-xs font-bold text-figma-navy mb-2">
          2. Thời gian hiệu lực mã QR:
        </Text>
        <View className="flex-row space-x-2 mb-4">
          {[5, 10, 15, 30].map((mins) => (
            <TouchableOpacity
              key={mins}
              onPress={() => setSelectedDuration(mins)}
              className={`flex-1 py-2.5 rounded-xl items-center border mx-1 ${
                selectedDuration === mins
                  ? 'bg-iuh-500 border-iuh-500'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  selectedDuration === mins ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {mins} phút
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 3. Geofencing GPS Setting */}
        <View className="mb-5 p-3.5 bg-gray-50 rounded-2xl border border-gray-200">
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-1 mr-2">
              <Text className="text-xs font-bold text-figma-navy">
                Bật định vị GPS phòng học
              </Text>
              <Text className="text-[11px] text-figma-muted">
                Bắt buộc sinh viên ở trong bán kính để quét mã
              </Text>
            </View>
            <Switch
              value={enableGeofencing}
              onValueChange={setEnableGeofencing}
              trackColor={{ false: '#cbd5e1', true: '#0055c9' }}
              thumbColor={enableGeofencing ? '#ffffff' : '#f8fafc'}
            />
          </View>

          {enableGeofencing && (
            <View className="mt-2 pt-2 border-t border-gray-200">
              <Text className="text-[11px] font-bold text-figma-subtext mb-1.5">
                Bán kính cho phép:
              </Text>
              <View className="flex-row space-x-1.5 mb-2.5">
                {[50, 100, 200, 500].map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setMaxRadius(r)}
                    className={`flex-1 py-1.5 rounded-lg items-center border mx-1 ${
                      maxRadius === r
                        ? 'bg-iuh-500 border-iuh-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        maxRadius === r ? 'text-white' : 'text-figma-subtext'
                      }`}
                    >
                      {r}m
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] text-figma-muted">
                  {gettingLocation
                    ? 'Đang lấy vị trí thiết bị...'
                    : gpsCoords
                    ? `📍 Tọa độ: ${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)}`
                    : 'Chưa có tọa độ GPS'}
                </Text>
                <TouchableOpacity onPress={fetchLocation} disabled={gettingLocation}>
                  <Text className="text-[11px] font-bold text-iuh-600">
                    {gettingLocation ? '...' : 'Cập nhật lại'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <Button
          title="Bắt đầu phiên điểm danh"
          variant="primary"
          size="lg"
          fullWidth
          loading={createMutation.isPending}
          onPress={handleCreateSession}
        />
      </Modal>
    </SafeAreaView>
  );
}
