import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Dimensions, Switch, TextInput, ScrollView, Modal as RNModal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';
import { Card, Badge, Button, Modal, EmptyState, Skeleton } from '@/components/ui';
import { useSessionsQuery } from '@/hooks/queries/useSessionsQuery';
import { useClassGroupsQuery } from '@/hooks/queries/useClassGroupsQuery';
import { useCreateSessionMutation } from '@/hooks/mutations/useCreateSessionMutation';
import { useCloseSessionMutation } from '@/hooks/mutations/useCloseSessionMutation';
import { generatePinFromToken, apiService } from '@/services/api';
import api from '@/services/api';
import { SessionResponse, SemesterDto } from '@/types';

const QR_SIZE = Math.min(260, Dimensions.get('window').width - 120);

export default function LecturerSessionsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ autoOpenSessionId?: string; autoReopenSessionId?: string }>();
  const [handledParamId, setHandledParamId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CLOSED'>('ALL');
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');
  const [selectedFilterClassId, setSelectedFilterClassId] = useState<string>('ALL');
  const [qrModalSession, setQrModalSession] = useState<SessionResponse | null>(null);
  const [showPinCode, setShowPinCode] = useState<boolean>(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedDuration, setSelectedDuration] = useState<number>(10);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [lessonStatus, setLessonStatus] = useState<any>(null);
  const [loadingLessonStatus, setLoadingLessonStatus] = useState<boolean>(false);

  // Semester & Class Picker states for Create Modal
  const [semestersList, setSemestersList] = useState<SemesterDto[]>([]);
  const [createSemester, setCreateSemester] = useState<string>('ALL');
  const [showClassPicker, setShowClassPicker] = useState<boolean>(false);
  const [classSearch, setClassSearch] = useState<string>('');

  // Reopen session states
  const [reopenModalSession, setReopenModalSession] = useState<SessionResponse | null>(null);
  const [reopenDuration, setReopenDuration] = useState<number>(15);
  const [reopenEnableGeofencing, setReopenEnableGeofencing] = useState(true);
  const [reopenMaxRadius, setReopenMaxRadius] = useState<number>(100);
  const [reopening, setReopening] = useState(false);

  // GPS Geofencing States
  const [enableGeofencing, setEnableGeofencing] = useState(true);
  const [maxRadius, setMaxRadius] = useState<number>(100);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);

  const { data: sessions, isLoading, refetch, isRefetching } = useSessionsQuery();
  const { data: classGroups } = useClassGroupsQuery();
  const createMutation = useCreateSessionMutation();
  const closeMutation = useCloseSessionMutation();

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  useEffect(() => {
    if (!sessions || sessions.length === 0) return;
    if (params.autoOpenSessionId && handledParamId !== `open:${params.autoOpenSessionId}`) {
      const target = sessions.find((s) => String(s.id) === String(params.autoOpenSessionId));
      if (target) {
        setQrModalSession(target);
        setHandledParamId(`open:${params.autoOpenSessionId}`);
      }
    } else if (params.autoReopenSessionId && handledParamId !== `reopen:${params.autoReopenSessionId}`) {
      const target = sessions.find((s) => String(s.id) === String(params.autoReopenSessionId));
      if (target) {
        handleOpenReopenModal(target);
        setHandledParamId(`reopen:${params.autoReopenSessionId}`);
      }
    }
  }, [sessions, params.autoOpenSessionId, params.autoReopenSessionId, handledParamId]);

  // Load semesters from API
  useEffect(() => {
    apiService
      .getSemesters()
      .then((data) => {
        setSemestersList(data);
        const current = data.find((s) => s.isCurrent);
        if (current) {
          setCreateSemester(current.name);
          setSelectedSemester(current.name);
        }
      })
      .catch((err) => {
        console.log('Error fetching semesters in sessions:', err);
      });
  }, []);

  // Reset showPinCode when QR modal session changes & poll fresh dynamic QR slot/signature every 3s
  useEffect(() => {
    setShowPinCode(false);
    if (!qrModalSession || (qrModalSession.status !== 'ACTIVE' && qrModalSession.status !== 'REOPENED')) {
      return;
    }
    let cancelled = false;
    const refreshDynamicQr = () => {
      api
        .get<SessionResponse>(`/sessions/${qrModalSession.id}/qr-token`)
        .then((res) => {
          if (!cancelled && res.data) {
            setQrModalSession(res.data);
          }
        })
        .catch(() => {});
    };
    refreshDynamicQr();
    const timer = setInterval(refreshDynamicQr, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [qrModalSession?.id, qrModalSession?.status]);

  // Chỉ các lớp thuộc học kỳ đang hoạt động (isActive !== false)
  const activeClassGroups = useMemo(() => {
    return (classGroups || []).filter((cg) => cg.isActive !== false);
  }, [classGroups]);

  // Danh sách các học kỳ đã/đang diễn ra (loại bỏ chưa diễn ra, xếp mới nhất -> cũ nhất)
  const availableSemesters = useMemo(() => {
    const nowLocal = new Date();
    const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const list: string[] = [];
    semestersList.forEach((s) => {
      if (s.isCurrent || !s.startDate || s.startDate <= todayStr) {
        if (!list.includes(s.name)) {
          list.push(s.name);
        }
      }
    });
    (classGroups || []).forEach((cg) => {
      const sem = cg.semester || (cg as any).semesterName;
      if (sem && !list.includes(sem)) {
        const semObj = semestersList.find((s) => s.name === sem);
        if (!semObj || semObj.isCurrent || !semObj.startDate || semObj.startDate <= todayStr) {
          list.push(sem);
        }
      }
    });

    list.sort((a, b) => {
      const semA = semestersList.find((s) => s.name === a);
      const semB = semestersList.find((s) => s.name === b);
      if (semA?.startDate && semB?.startDate) {
        return semB.startDate.localeCompare(semA.startDate);
      }
      return b.localeCompare(a);
    });

    return list;
  }, [semestersList, classGroups]);

  // Danh sách lớp theo học kỳ đã chọn trong Create Modal (chỉ lớp đang hoạt động)
  const eligibleClassesForCreate = useMemo(() => {
    return activeClassGroups.filter((cg) => {
      if (createSemester && createSemester !== 'ALL') {
        const sem = cg.semester || (cg as any).semesterName;
        return sem === createSemester;
      }
      return true;
    });
  }, [activeClassGroups, createSemester]);

  // Lọc theo từ khóa tìm kiếm trong sub-modal chọn lớp
  const filteredPickerClasses = useMemo(() => {
    const q = classSearch.toLowerCase().trim();
    if (!q) return eligibleClassesForCreate;
    return eligibleClassesForCreate.filter((cg) => {
      return (
        (cg.name || '').toLowerCase().includes(q) ||
        (cg.courseName || '').toLowerCase().includes(q) ||
        (cg.courseCode || '').toLowerCase().includes(q)
      );
    });
  }, [eligibleClassesForCreate, classSearch]);

  // Tự động chọn lớp đầu tiên nếu lớp hiện tại không thuộc danh sách hợp lệ
  useEffect(() => {
    if (eligibleClassesForCreate.length > 0) {
      const exists = eligibleClassesForCreate.some((cg) => cg.id === selectedClassId);
      if (!exists) {
        setSelectedClassId(eligibleClassesForCreate[0].id);
      }
    } else {
      setSelectedClassId('');
    }
  }, [eligibleClassesForCreate, selectedClassId]);

  const selectedClassObj = useMemo(() => {
    return activeClassGroups.find((cg) => cg.id === selectedClassId);
  }, [activeClassGroups, selectedClassId]);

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

  useEffect(() => {
    if (!createModalVisible || !selectedClassId) {
      setLessonStatus(null);
      return;
    }
    let cancelled = false;
    setLoadingLessonStatus(true);
    api
      .get(`/courses/${selectedClassId}/current-lesson`)
      .then((res) => {
        if (!cancelled) setLessonStatus(res.data);
      })
      .catch(() => {
        if (!cancelled) setLessonStatus(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingLessonStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, [createModalVisible, selectedClassId]);

  // Real-time polling attendance count every 3s while QR modal is active or reopened
  useEffect(() => {
    if (!qrModalSession || (qrModalSession.status !== 'ACTIVE' && qrModalSession.status !== 'REOPENED')) return;
    const interval = setInterval(() => {
      apiService.getSessionById(qrModalSession.id).then((updated) => {
        setQrModalSession(updated);
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(interval);
  }, [qrModalSession?.id, qrModalSession?.status]);

  // Countdown timer for active/reopened QR Modal
  useEffect(() => {
    if (!qrModalSession || (qrModalSession.status !== 'ACTIVE' && qrModalSession.status !== 'REOPENED')) {
      setSecondsLeft(0);
      return;
    }

    const calcRemaining = () => {
      const expiry = new Date(qrModalSession.qrExpiresAt).getTime();
      const diff = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        if (qrModalSession.status === 'ACTIVE') {
          setQrModalSession((prev) => (prev ? { ...prev, status: 'EXPIRED' } : null));
        } else if (qrModalSession.status === 'REOPENED') {
          setQrModalSession((prev) => (prev ? { ...prev, status: 'CLOSED' } : null));
        }
        refetch();
      }
    };

    calcRemaining();
    const timer = setInterval(calcRemaining, 1000);
    return () => clearInterval(timer);
  }, [qrModalSession?.id, qrModalSession?.status, qrModalSession?.qrExpiresAt]);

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
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể tạo phiên điểm danh',
        text2: error?.response?.data?.message || 'Vui lòng kiểm tra khung giờ buổi học và thử lại.',
      });
    }
  };

  const handleCloseSession = async (sessionId: string) => {
    try {
      const updated = await closeMutation.mutateAsync(sessionId);
      if (qrModalSession && qrModalSession.id === sessionId) {
        setQrModalSession((prev) => (prev ? { ...prev, status: (updated as any)?.status || 'CLOSED' } : null));
      }
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể đóng phiên',
        text2: error?.response?.data?.message || 'Đã xảy ra lỗi khi đóng phiên điểm danh.',
      });
    }
  };

  const handleOpenReopenModal = (item: SessionResponse) => {
    setReopenModalSession(item);
    setReopenDuration(15);
    const hasGeofencing = item.geofencingEnabled ?? (item.maxRadiusMeters != null && item.maxRadiusMeters > 0);
    setReopenEnableGeofencing(hasGeofencing);
    setReopenMaxRadius(item.maxRadiusMeters || 100);
    if (!gpsCoords) {
      fetchLocation();
    }
  };

  const handleReopenSession = async () => {
    if (!reopenModalSession) return;
    setReopening(true);
    try {
      const lat = reopenEnableGeofencing && gpsCoords ? gpsCoords.lat : (reopenEnableGeofencing ? reopenModalSession.latitude : undefined);
      const lng = reopenEnableGeofencing && gpsCoords ? gpsCoords.lng : (reopenEnableGeofencing ? reopenModalSession.longitude : undefined);
      const radius = reopenEnableGeofencing ? reopenMaxRadius : undefined;

      const updated = await apiService.reopenSession(
        reopenModalSession.id,
        reopenDuration,
        lat,
        lng,
        radius
      );
      Toast.show({
        type: 'success',
        text1: 'Đã mở lại mã QR thành công!',
        text2: `Hiệu lực ${reopenDuration} phút${reopenEnableGeofencing ? ` (Bán kính ${reopenMaxRadius}m)` : ''}. Sinh viên quét sẽ tính là Đi trễ.`,
      });
      setReopenModalSession(null);
      await refetch();
      setQrModalSession(updated);
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Không thể mở lại phiên',
        text2: error?.response?.data?.message || 'Phiên đã quá 1 giờ hoặc không thể mở lại.',
      });
      await refetch();
    } finally {
      setReopening(false);
    }
  };

  const filterableClasses = useMemo(() => {
    return (classGroups || []).filter((cg) => {
      if (selectedSemester === 'ALL') return true;
      const sem = cg.semester || (cg as any).semesterName;
      return sem === selectedSemester;
    });
  }, [classGroups, selectedSemester]);

  const filteredSessions = (sessions || []).filter((s) => {
    if (selectedSemester !== 'ALL') {
      const group = (classGroups || []).find((g) => String(g.id) === String(s.classGroupId));
      const sem = group?.semester || (group as any)?.semesterName;
      if (sem !== selectedSemester) {
        return false;
      }
    }
    if (selectedFilterClassId !== 'ALL') {
      if (String(s.classGroupId) !== String(selectedFilterClassId)) {
        return false;
      }
    }
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'ACTIVE') return s.status === 'ACTIVE' || s.status === 'REOPENED';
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
          onPress={() => {
            // Đồng bộ học kỳ khi mở modal tạo phiên
            if (selectedSemester !== 'ALL') {
              setCreateSemester(selectedSemester);
            }
            setCreateModalVisible(true);
          }}
        />
      </View>

      {/* Semester Filter Bar */}
      {availableSemesters.length > 0 && (
        <View className="px-5 mb-2">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-0.5">
            <TouchableOpacity
              onPress={() => {
                setSelectedSemester('ALL');
                setSelectedFilterClassId('ALL');
              }}
              className={`px-3 py-1 rounded-full mr-1.5 border ${
                selectedSemester === 'ALL'
                  ? 'bg-iuh-600 border-iuh-600'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  selectedSemester === 'ALL' ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                Tất cả HK
              </Text>
            </TouchableOpacity>

            {availableSemesters.map((sem) => {
              const semObj = semestersList.find((s) => s.name === sem);
              const isCurrent = semObj?.isCurrent;
              const isSelected = selectedSemester === sem;
              return (
                <TouchableOpacity
                  key={sem}
                  onPress={() => {
                    setSelectedSemester(sem);
                    setSelectedFilterClassId('ALL');
                  }}
                  className={`px-3 py-1 rounded-full mr-1.5 border flex-row items-center ${
                    isSelected
                      ? 'bg-iuh-600 border-iuh-600'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      isSelected ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {sem}
                  </Text>
                  {Boolean(isCurrent) && (
                    <View
                      className={`ml-1 px-1.5 py-0.2 rounded-full ${
                        isSelected ? 'bg-white/20' : 'bg-emerald-100'
                      }`}
                    >
                      <Text
                        className={`text-[9px] font-bold ${
                          isSelected ? 'text-white' : 'text-emerald-700'
                        }`}
                      >
                        Hiện tại
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Class Filter Bar */}
      {filterableClasses.length > 0 && (
        <View className="px-5 mb-2">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-0.5">
            <TouchableOpacity
              onPress={() => setSelectedFilterClassId('ALL')}
              className={`px-3 py-1 rounded-full mr-1.5 border ${
                selectedFilterClassId === 'ALL'
                  ? 'bg-[#022448] border-[#022448]'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  selectedFilterClassId === 'ALL' ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                Tất cả lớp ({filterableClasses.length})
              </Text>
            </TouchableOpacity>

            {filterableClasses.map((cg) => {
              const isSelected = selectedFilterClassId === cg.id;
              return (
                <TouchableOpacity
                  key={cg.id}
                  onPress={() => setSelectedFilterClassId(cg.id)}
                  className={`px-3 py-1 rounded-full mr-1.5 border ${
                    isSelected
                      ? 'bg-[#022448] border-[#022448]'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      isSelected ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {cg.name} ({cg.courseCode})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Status Filter Tabs */}
      <View className="px-5 flex-row mb-3">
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
            className={`px-3.5 py-1.5 rounded-full mr-2 border ${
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
          keyExtractor={(item) => item.id.toString()}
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
            const isReopenedExpired = item.status === 'REOPENED' && item.qrExpiresAt && new Date(item.qrExpiresAt).getTime() <= Date.now();
            const currentStatus = isReopenedExpired ? 'CLOSED' : item.status;
            const isActive = currentStatus === 'ACTIVE';
            const isReopened = currentStatus === 'REOPENED';
            const isExpired = currentStatus === 'EXPIRED';
            const isRunning = isActive || isReopened;
            const canReopen = isExpired && item.canReopen;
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
                      {item.lessonOrder != null
                        ? ` • Buổi ${item.lessonOrder}${item.startPeriod != null && item.endPeriod != null ? ` (Tiết ${item.startPeriod}-${item.endPeriod})` : ''}`
                        : ''}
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
                    {isActive ? (
                      <Badge label="Đang mở" variant="present" size="sm" />
                    ) : isReopened ? (
                      <Badge label="Mở lại (Trễ)" variant="late" size="sm" />
                    ) : isExpired ? (
                      <Badge label="Hết hạn" variant="absent" size="sm" />
                    ) : (
                      <Badge label="Đã đóng" variant="default" size="sm" />
                    )}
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
                    variant={isRunning ? 'primary' : 'outline'}
                    size="sm"
                    className="flex-1 mr-1"
                    icon={<Ionicons name="qr-code" size={14} color={isRunning ? '#ffffff' : '#0055c9'} />}
                    onPress={() => setQrModalSession(item)}
                  />
                  {canReopen && (
                    <Button
                      title="Mở lại"
                      variant="outline"
                      size="sm"
                      className="flex-1 mr-1"
                      style={{ borderColor: '#f59e0b' }}
                      icon={<Ionicons name="refresh" size={14} color="#d97706" />}
                      onPress={() => handleOpenReopenModal(item)}
                    />
                  )}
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

            {/* Warning banner if REOPENED */}
            {qrModalSession.status === 'REOPENED' && (
              <View className="flex-row items-center bg-amber-50 px-3.5 py-2.5 rounded-2xl border border-amber-300 mb-3 w-full">
                <Ionicons name="warning-outline" size={18} color="#d97706" />
                <Text className="text-xs font-bold text-amber-800 ml-2 flex-1">
                  Phiên mở lại: Sinh viên quét mã sẽ tính là ĐI TRỄ và bị trừ điểm theo quy định.
                </Text>
              </View>
            )}

            {/* QR Box */}
            <View className="p-4 bg-white rounded-3xl border border-gray-200 shadow-lg mb-3 items-center justify-center">
              <QRCode
                value={
                  qrModalSession.qrToken && qrModalSession.qrSlot != null && qrModalSession.qrSignature
                    ? `token=${qrModalSession.qrToken}&slot=${qrModalSession.qrSlot}&sig=${qrModalSession.qrSignature}`
                    : qrModalSession.qrToken || `IUH_ATTENDANCE:${qrModalSession.id}`
                }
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

            {/* Countdown timer if active or reopened */}
            {(qrModalSession.status === 'ACTIVE' || qrModalSession.status === 'REOPENED') && secondsLeft > 0 ? (
              <View className="flex-row items-center bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200 mb-3">
                <Ionicons name="timer-outline" size={16} color="#d97706" className="mr-1.5" />
                <Text className="text-xs font-bold text-amber-800 ml-1">
                  Mã QR tự động hết hạn sau: {formatTimer(secondsLeft)}
                </Text>
              </View>
            ) : (
              <Badge
                label={qrModalSession.status === 'REOPENED' ? 'Mã QR mở lại đã hết hạn' : 'Phiên điểm danh đã kết thúc'}
                variant="default"
                className="mb-3"
              />
            )}

            {/* PIN Code Box */}
            <View className="bg-iuh-50 border border-iuh-200 rounded-2xl p-4 w-full mb-4">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <Ionicons name="key-outline" size={15} color="#d97706" />
                  <Text className="text-[11px] text-figma-navy uppercase tracking-wider font-bold ml-1.5">
                    Mã PIN Dự Phòng
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowPinCode(!showPinCode)}
                  className="flex-row items-center bg-white px-2.5 py-1 rounded-lg border border-iuh-200 shadow-sm active:bg-blue-50"
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showPinCode ? 'eye-off-outline' : 'eye-outline'}
                    size={14}
                    color="#0055c9"
                  />
                  <Text className="text-xs font-bold text-iuh-600 ml-1">
                    {showPinCode ? 'Ẩn PIN' : 'Hiện PIN'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View className="bg-white rounded-xl py-2 px-4 border border-iuh-200 items-center justify-center my-1 shadow-sm">
                <Text className="text-3xl font-extrabold text-iuh-600 tracking-widest font-mono">
                  {showPinCode
                    ? (() => {
                        const pin = generatePinFromToken(qrModalSession.qrToken);
                        return `${pin.slice(0, 3)} ${pin.slice(3, 6)}`;
                      })()
                    : '*** ***'}
                </Text>
              </View>

              <Text className="text-[11px] text-figma-subtext text-center mt-1.5 font-medium">
                {showPinCode
                  ? 'Sinh viên nhập trực tiếp 6 số PIN trên app khi gặp sự cố camera'
                  : 'Mã PIN đang được ẩn để bảo mật. Bấm "Hiện PIN" khi cần cung cấp cho SV'}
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
              {(qrModalSession.status === 'ACTIVE' || qrModalSession.status === 'REOPENED') && (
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

      {/* Reopen Session Modal */}
      <Modal
        visible={!!reopenModalSession}
        onClose={() => setReopenModalSession(null)}
        title="Mở lại phiên điểm danh"
      >
        {reopenModalSession && (
          <View>
            <View className="bg-amber-50 p-3.5 rounded-2xl mb-4 border border-amber-200">
              <Text className="text-xs font-bold text-amber-800 mb-1">
                Lưu ý khi mở lại phiên:
              </Text>
              <Text className="text-[11px] text-amber-700 leading-4">
                • Chỉ được phép gia hạn 1 lần duy nhất trong thời gian của buổi học và tối đa 1 giờ sau khi mã ban đầu được tạo.{'\n'}
                • Sinh viên quét mã QR gia hạn sẽ được ghi nhận là ĐI TRỄ và bị trừ điểm chuyên cần theo cấu hình môn học.{'\n'}
                • Khi hết hạn gia hạn, phiên sẽ tự động chuyển sang ĐÃ ĐÓNG (CLOSED).
              </Text>
            </View>

            <Text className="text-xs font-bold text-figma-navy mb-2">
              1. Chọn thời gian hiệu lực mã QR:
            </Text>
            <View className="flex-row space-x-2 mb-4">
              {[5, 10, 15, 30].map((mins) => (
                <TouchableOpacity
                  key={mins}
                  onPress={() => setReopenDuration(mins)}
                  className={`flex-1 py-2.5 rounded-xl items-center border mx-1 ${
                    reopenDuration === mins
                      ? 'bg-amber-500 border-amber-500'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      reopenDuration === mins ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {mins} phút
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* 2. Geofencing GPS Setting */}
            <View className="mb-4 p-3.5 bg-gray-50 rounded-2xl border border-gray-200">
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
                  value={reopenEnableGeofencing}
                  onValueChange={setReopenEnableGeofencing}
                  trackColor={{ false: '#cbd5e1', true: '#d97706' }}
                  thumbColor={reopenEnableGeofencing ? '#ffffff' : '#f8fafc'}
                />
              </View>

              {reopenEnableGeofencing && (
                <View className="mt-2 pt-2 border-t border-gray-200">
                  <Text className="text-[11px] font-bold text-figma-subtext mb-1.5">
                    Bán kính quét cho phép:
                  </Text>
                  <View className="flex-row space-x-1.5 mb-2.5">
                    {[50, 100, 200, 500].map((r) => (
                      <TouchableOpacity
                        key={r}
                        onPress={() => setReopenMaxRadius(r)}
                        className={`flex-1 py-1.5 rounded-lg items-center border mx-1 ${
                          reopenMaxRadius === r
                            ? 'bg-amber-500 border-amber-500'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            reopenMaxRadius === r ? 'text-white' : 'text-figma-subtext'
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
                        ? `Tọa độ: ${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)}`
                        : reopenModalSession.latitude && reopenModalSession.longitude
                        ? `Tọa độ cũ: ${reopenModalSession.latitude.toFixed(4)}, ${reopenModalSession.longitude.toFixed(4)}`
                        : 'Chưa có tọa độ GPS'}
                    </Text>
                    <TouchableOpacity onPress={fetchLocation} disabled={gettingLocation}>
                      <Text className="text-[11px] font-bold text-amber-600">
                        {gettingLocation ? '...' : 'Cập nhật lại'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>

            <Button
              title="Xác nhận mở lại phiên QR"
              variant="primary"
              size="lg"
              fullWidth
              loading={reopening}
              onPress={handleReopenSession}
              className="mt-2"
              style={{ backgroundColor: '#d97706' }}
            />
          </View>
        )}
      </Modal>

      {/* Create Session Modal */}
      <Modal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        title="Tạo phiên điểm danh mới"
      >
        {/* 1. Chọn học kỳ */}
        <View className="mb-3.5">
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-xs font-bold text-figma-navy flex-row items-center">
              1. Chọn học kỳ:
            </Text>
            {Boolean(createSemester !== 'ALL') && (
              <TouchableOpacity onPress={() => setCreateSemester('ALL')}>
                <Text className="text-[11px] font-bold text-iuh-600">Xem tất cả</Text>
              </TouchableOpacity>
            )}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-0.5">
            <TouchableOpacity
              onPress={() => setCreateSemester('ALL')}
              className={`px-3 py-1.5 rounded-full mr-1.5 border ${
                createSemester === 'ALL'
                  ? 'bg-iuh-500 border-iuh-500'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  createSemester === 'ALL' ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                Tất cả học kỳ
              </Text>
            </TouchableOpacity>

            {availableSemesters.map((sem) => {
              const semObj = semestersList.find((s) => s.name === sem);
              const isCurrent = semObj?.isCurrent;
              const isSelected = createSemester === sem;
              return (
                <TouchableOpacity
                  key={sem}
                  onPress={() => setCreateSemester(sem)}
                  className={`px-3 py-1.5 rounded-full mr-1.5 border flex-row items-center ${
                    isSelected
                      ? 'bg-iuh-500 border-iuh-500'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      isSelected ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {sem}
                  </Text>
                  {Boolean(isCurrent) && (
                    <View
                      className={`ml-1 px-1.5 py-0.2 rounded-full ${
                        isSelected ? 'bg-white/20' : 'bg-emerald-100'
                      }`}
                    >
                      <Text
                        className={`text-[9px] font-bold ${
                          isSelected ? 'text-white' : 'text-emerald-700'
                        }`}
                      >
                        Hiện tại
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* 2. Chọn lớp học phần (Dropdown) */}
        <View className="mb-4">
          <Text className="text-xs font-bold text-figma-navy mb-1.5">
            2. Chọn lớp học phần ({eligibleClassesForCreate.length} lớp khả dụng):
          </Text>

          <TouchableOpacity
            onPress={() => setShowClassPicker(true)}
            disabled={eligibleClassesForCreate.length === 0}
            activeOpacity={0.7}
            className={`p-3 bg-white rounded-2xl border flex-row items-center justify-between ${
              eligibleClassesForCreate.length === 0
                ? 'border-amber-200 bg-amber-50/40'
                : 'border-gray-200'
            }`}
          >
            {selectedClassObj ? (
              <View className="flex-1 mr-2">
                <View className="flex-row items-center mb-0.5">
                  <View className="bg-iuh-100 px-2 py-0.5 rounded-md mr-1.5">
                    <Text className="text-[10px] font-bold text-iuh-700">
                      {selectedClassObj.courseCode}
                    </Text>
                  </View>
                  <Text className="text-xs font-bold text-figma-navy" numberOfLines={1}>
                    {selectedClassObj.name}
                  </Text>
                </View>
                <Text className="text-xs text-figma-subtext font-medium" numberOfLines={1}>
                  {selectedClassObj.courseName || selectedClassObj.name}
                </Text>
              </View>
            ) : (
              <View className="flex-1 py-1">
                <Text className="text-xs text-figma-muted italic">
                  {eligibleClassesForCreate.length === 0
                    ? ' Không có lớp học phần đang hoạt động'
                    : 'Nhấn để chọn lớp học phần...'}
                </Text>
              </View>
            )}
            <Ionicons name="chevron-down" size={18} color="#64748b" />
          </TouchableOpacity>

          {eligibleClassesForCreate.length === 0 && (
            <View className="p-3 bg-amber-50 border border-amber-200 rounded-xl mt-2 flex-row items-start">
              <Ionicons name="warning-outline" size={16} color="#d97706" style={{ marginTop: 2 }} />
              <Text className="text-[11px] text-amber-800 font-medium ml-2 flex-1 leading-4">
                Học kỳ "{createSemester === 'ALL' ? 'đã chọn' : createSemester}" không có lớp học phần nào đang hoạt động. Chỉ có thể tạo phiên điểm danh cho các lớp thuộc học kỳ đang diễn ra.
              </Text>
            </View>
          )}
        </View>

        {/* 3. Thời gian hiệu lực mã QR */}
        <Text className="text-xs font-bold text-figma-navy mb-1.5">
          3. Thời gian hiệu lực mã QR:
        </Text>
        <View className="flex-row space-x-2 mb-4">
          {[5, 10, 15, 30].map((mins) => (
            <TouchableOpacity
              key={mins}
              onPress={() => setSelectedDuration(mins)}
              className={`flex-1 py-2 rounded-xl items-center border mx-1 ${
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

        {/* 4. Geofencing GPS Setting (cho phép chọn khoảng cách GPS như trên web) */}
        <View className="mb-4 p-3.5 bg-gray-50 rounded-2xl border border-gray-200">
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
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="text-[11px] font-bold text-figma-navy">
                  Bán kính cho phép điểm danh:
                </Text>
                <Text className="font-extrabold text-xs text-iuh-600 font-mono">
                  {maxRadius} mét
                </Text>
              </View>

              {/* Nút chọn nhanh bán kính như web: 50m, 100m, 200m, 500m */}
              <View className="flex-row space-x-1 mb-2">
                {[50, 100, 200, 500].map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setMaxRadius(r)}
                    className={`flex-1 py-1.5 rounded-lg items-center border mx-0.5 ${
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

              {/* Tinh chỉnh tăng giảm bán kính linh hoạt */}
              <View className="flex-row items-center justify-between bg-white px-3 py-1.5 rounded-xl border border-gray-200 mb-2">
                <TouchableOpacity
                  onPress={() => setMaxRadius((prev) => Math.max(20, prev - 10))}
                  className="px-2.5 py-1 rounded-lg bg-gray-100"
                >
                  <Text className="text-xs font-bold text-figma-navy">- 10m</Text>
                </TouchableOpacity>
                <Text className="text-xs font-semibold text-figma-subtext">
                  Bán kính: <Text className="font-bold text-iuh-600">{maxRadius}m</Text>
                </Text>
                <TouchableOpacity
                  onPress={() => setMaxRadius((prev) => Math.min(1000, prev + 10))}
                  className="px-2.5 py-1 rounded-lg bg-gray-100"
                >
                  <Text className="text-xs font-bold text-figma-navy">+ 10m</Text>
                </TouchableOpacity>
              </View>

              <Text className="text-[10px] text-figma-muted mb-2">
                Sinh viên ở khoảng cách &gt; {maxRadius}m từ vị trí này sẽ bị hệ thống từ chối điểm danh.
              </Text>

              <View className="flex-row items-center justify-between bg-blue-50/60 p-2 rounded-xl border border-blue-100">
                <Text className="text-[10px] text-figma-navy flex-1 mr-2" numberOfLines={1}>
                  {gettingLocation
                    ? 'Đang lấy vị trí thiết bị...'
                    : gpsCoords
                    ? `Tọa độ: ${gpsCoords.lat.toFixed(6)}, ${gpsCoords.lng.toFixed(6)}`
                    : 'Chưa có tọa độ GPS'}
                </Text>
                <TouchableOpacity onPress={fetchLocation} disabled={gettingLocation}>
                  <Text className="text-[11px] font-bold text-iuh-600">
                    {gettingLocation ? '...' : 'Lấy lại vị trí'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* 5. Cấu hình bảo mật tự động banner (như trên web) */}
        <View className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl mb-4">
          <Text className="text-[11px] font-bold text-figma-navy mb-1">
            Cấu hình bảo mật tự động:
          </Text>
          <Text className="text-[10px] text-iuh-800 leading-3.5">
            • Mã QR tự xoay vòng token mỗi 15 giây{'\n'}
            • {enableGeofencing ? `Bắt buộc định vị GPS bán kính ${maxRadius}m quanh phòng học` : 'Không bắt buộc định vị GPS (Toàn quốc)'}{'\n'}
            • Khóa ràng buộc 1 thiết bị di động / 1 tài khoản MSSV
          </Text>
        </View>

        {/* Trạng thái buổi học hiện tại */}
        {Boolean(selectedClassId) && (
          <View
            className={`p-3 rounded-xl border mb-3 ${
              lessonStatus?.canCreateQr
                ? 'bg-emerald-50 border-emerald-300'
                : lessonStatus?.hasSession
                ? 'bg-amber-50 border-amber-300'
                : 'bg-rose-50 border-rose-300'
            }`}
          >
            <Text className="text-xs font-bold text-figma-navy mb-0.5">
              {loadingLessonStatus
                ? 'Đang kiểm tra khung giờ buổi học...'
                : lessonStatus?.canCreateQr
                ? ` Đang trong giờ Buổi ${lessonStatus.currentLesson?.lessonOrder} (Tiết ${lessonStatus.currentLesson?.startPeriod}-${lessonStatus.currentLesson?.endPeriod})`
                : lessonStatus?.hasSession
                ? ' Buổi học này đã tạo mã QR (1 mã/buổi)'
                : ' Ngoài thời gian học của lớp'}
            </Text>
            {Boolean(lessonStatus?.message) && (
              <Text className="text-[11px] text-figma-subtext">{lessonStatus.message}</Text>
            )}
          </View>
        )}

        <Button
          title={
            eligibleClassesForCreate.length === 0
              ? 'Không thể tạo phiên'
              : lessonStatus && !lessonStatus.canCreateQr
              ? 'Ngoài giờ học / Đã tạo mã'
              : 'Bắt đầu phiên điểm danh'
          }
          variant="primary"
          size="lg"
          fullWidth
          disabled={
            !selectedClassId ||
            eligibleClassesForCreate.length === 0 ||
            loadingLessonStatus ||
            (lessonStatus != null && !lessonStatus.canCreateQr)
          }
          loading={createMutation.isPending}
          onPress={handleCreateSession}
        />
      </Modal>

      {/* Sub-modal: Select Class Group Picker */}
      <RNModal
        visible={showClassPicker}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowClassPicker(false);
          setClassSearch('');
        }}
      >
        <View className="flex-1 bg-black/60 justify-end">
          <View className="bg-white rounded-t-3xl p-5 max-h-[80%] flex-col">
            <View className="flex-row items-center justify-between pb-3 border-b border-gray-100">
              <View>
                <Text className="text-base font-bold text-figma-navy">
                  Chọn lớp học phần ({eligibleClassesForCreate.length})
                </Text>
                <Text className="text-[11px] text-figma-muted">
                  Chỉ hiển thị các lớp thuộc học kỳ đang hoạt động
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setShowClassPicker(false);
                  setClassSearch('');
                }}
                className="p-1"
              >
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2 my-3">
              <Ionicons name="search" size={16} color="#64748b" />
              <TextInput
                value={classSearch}
                onChangeText={setClassSearch}
                placeholder="Tìm theo tên lớp, mã HP, môn học..."
                placeholderTextColor="#94a3b8"
                className="flex-1 ml-2 text-xs text-figma-navy py-0"
              />
              {Boolean(classSearch) && (
                <TouchableOpacity onPress={() => setClassSearch('')}>
                  <Ionicons name="close-circle" size={16} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>

            {/* List */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              className="flex-grow-0"
            >
              {filteredPickerClasses.length === 0 ? (
                <View className="py-8 items-center">
                  <Ionicons name="school-outline" size={36} color="#94a3b8" />
                  <Text className="text-xs text-figma-muted mt-2">
                    Không tìm thấy lớp học phần phù hợp
                  </Text>
                </View>
              ) : (
                filteredPickerClasses.map((cg) => {
                  const isSelected = selectedClassId === cg.id;
                  return (
                    <TouchableOpacity
                      key={cg.id}
                      onPress={() => {
                        setSelectedClassId(cg.id);
                        setShowClassPicker(false);
                        setClassSearch('');
                      }}
                      className={`p-3 rounded-2xl mb-2 border flex-row items-center justify-between ${
                        isSelected
                          ? 'bg-iuh-50 border-iuh-500'
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <View className="flex-1 mr-2">
                        <View className="flex-row items-center mb-1">
                          <View className="bg-iuh-100 px-2 py-0.5 rounded-md mr-1.5">
                            <Text className="text-[10px] font-bold text-iuh-700">
                              {cg.courseCode}
                            </Text>
                          </View>
                          <Text className="text-xs font-bold text-figma-navy">
                            {cg.name}
                          </Text>
                          {Boolean(cg.semester) && (
                            <Text className="text-[10px] text-figma-muted ml-1.5">
                              • {cg.semester}
                            </Text>
                          )}
                        </View>
                        <Text className="text-xs font-semibold text-figma-subtext" numberOfLines={1}>
                          {cg.courseName}
                        </Text>
                      </View>
                      {isSelected ? (
                        <Ionicons name="checkmark-circle" size={22} color="#0055c9" />
                      ) : (
                        <Ionicons name="ellipse-outline" size={20} color="#cbd5e1" />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </RNModal>
    </SafeAreaView>
  );
}
