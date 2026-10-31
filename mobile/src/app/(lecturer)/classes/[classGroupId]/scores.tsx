import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Card, Badge, SearchBar, Button, Modal, Input, EmptyState, Skeleton } from '@/components/ui';
import { apiService } from '@/services/api';
import { StudentScoreSummary, ScoreConfig } from '@/types';

type ActiveTab = 'SCORES' | 'CONFIG';

export default function ClassScoresScreen() {
  const { classGroupId } = useLocalSearchParams<{ classGroupId: string }>();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<ActiveTab>('SCORES');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scores, setScores] = useState<StudentScoreSummary[]>([]);
  const [config, setConfig] = useState<ScoreConfig | null>(null);

  // Score config form states
  const [defaultScore, setDefaultScore] = useState('10');
  const [absentPenalty, setAbsentPenalty] = useState('1');
  const [latePenalty, setLatePenalty] = useState('0.5');
  const [savingConfig, setSavingConfig] = useState(false);
  const [calculating, setCalculating] = useState(false);

  // Manual Adjust Modal
  const [adjustStudent, setAdjustStudent] = useState<StudentScoreSummary | null>(null);
  const [adjustScoreValue, setAdjustScoreValue] = useState('10');
  const [adjustReason, setAdjustReason] = useState('');
  const [savingAdjust, setSavingAdjust] = useState(false);

  useEffect(() => {
    loadData();
  }, [classGroupId]);

  const loadData = async () => {
    if (!classGroupId) return;
    setLoading(true);
    try {
      const [cfg, scoreData, enrolledStudents] = await Promise.all([
        apiService.getScoreConfig(classGroupId).catch(() => ({
          classGroupId,
          enabled: true,
          defaultScore: 10,
          absentPenalty: 1,
          latePenalty: 0.5,
        })),
        apiService.getClassScores(classGroupId).catch(() => []),
        apiService.getClassGroupStudents(classGroupId).catch(() => []),
      ]);

      setConfig(cfg);
      setDefaultScore(cfg.defaultScore?.toString() || '10');
      setAbsentPenalty(cfg.absentPenalty?.toString() || '1');
      setLatePenalty(cfg.latePenalty?.toString() || '0.5');

      if (scoreData.length > 0) {
        setScores(scoreData);
      } else if (enrolledStudents.length > 0) {
        // Map enrolled students to initial scores based on config default score
        const mapped: StudentScoreSummary[] = enrolledStudents.map((st) => ({
          studentId: st.studentId,
          studentName: st.name,
          studentEmail: st.email,
          sessionScores: [],
          totalScore: cfg.defaultScore || 10.0,
          averageScore: cfg.defaultScore || 10.0,
        }));
        setScores(mapped);
      } else {
        setScores([]);
      }
    } catch {
      setScores([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleCalculateScores = async () => {
    if (!classGroupId) return;
    setCalculating(true);
    try {
      await apiService.calculateClassScores(classGroupId);
      Toast.show({
        type: 'success',
        text1: 'Đã tính lại điểm chuyên cần tự động!',
        text2: 'Điểm số của cả lớp đã được cập nhật.',
      });
      await loadData();
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Lỗi tính điểm',
        text2: 'Không thể tính lại điểm chuyên cần.',
      });
    } finally {
      setCalculating(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!classGroupId) return;
    setSavingConfig(true);
    try {
      const updated = await apiService.saveScoreConfig({
        classGroupId,
        enabled: true,
        defaultScore: parseFloat(defaultScore) || 10,
        absentPenalty: parseFloat(absentPenalty) || 1,
        latePenalty: parseFloat(latePenalty) || 0.5,
      });
      setConfig(updated);
      Toast.show({
        type: 'success',
        text1: 'Lưu cấu hình điểm thành công!',
      });
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Lỗi lưu cấu hình',
        text2: 'Vui lòng kiểm tra lại thông tin.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveAdjust = async () => {
    if (!adjustStudent || !classGroupId) return;
    if (!adjustReason.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Thiếu lý do điều chỉnh',
        text2: 'Vui lòng nhập lý do điều chỉnh điểm (bắt buộc).',
      });
      return;
    }
    setSavingAdjust(true);
    try {
      const scoreVal = parseFloat(adjustScoreValue) || 10;
      if (adjustStudent.sessionScores && adjustStudent.sessionScores.length > 0) {
        const latestSessionId = adjustStudent.sessionScores[adjustStudent.sessionScores.length - 1].sessionId;
        await apiService.adjustStudentScore(latestSessionId, adjustStudent.studentId, {
          newScore: scoreVal,
          reason: adjustReason.trim(),
        });
      }

      setScores((prev) =>
        prev.map((s) => (s.studentId === adjustStudent.studentId ? { ...s, totalScore: scoreVal, averageScore: scoreVal } : s))
      );

      Toast.show({
        type: 'success',
        text1: 'Điều chỉnh điểm thành công!',
        text2: `${adjustStudent.studentName}: ${scoreVal} điểm`,
      });
      setAdjustStudent(null);
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Lỗi điều chỉnh điểm',
        text2: 'Không thể cập nhật điểm cho sinh viên.',
      });
    } finally {
      setSavingAdjust(false);
    }
  };

  const filtered = scores.filter(
    (s) =>
      s.studentName.toLowerCase().includes(search.toLowerCase()) ||
      s.studentId.includes(search)
  );

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-4 pb-3 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 mr-2">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center mr-3 shadow-sm border border-gray-100"
          >
            <Ionicons name="arrow-back" size={20} color="#022448" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-xl font-extrabold text-figma-navy">
              Điểm chuyên cần lớp
            </Text>
            <Text className="text-xs text-figma-muted">
              Lớp #{classGroupId} • {scores.length} sinh viên
            </Text>
          </View>
        </View>

        {activeTab === 'SCORES' && (
          <Button
            title="Tính điểm"
            variant="primary"
            size="sm"
            loading={calculating}
            icon={<Ionicons name="calculator-outline" size={15} color="#ffffff" />}
            onPress={handleCalculateScores}
          />
        )}
      </View>

      {/* Tabs */}
      <View className="px-5 flex-row space-x-2 mb-3">
        <TouchableOpacity
          onPress={() => setActiveTab('SCORES')}
          className={`flex-1 py-2.5 rounded-xl items-center border mr-1 ${
            activeTab === 'SCORES' ? 'bg-iuh-500 border-iuh-500' : 'bg-white border-gray-200'
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              activeTab === 'SCORES' ? 'text-white' : 'text-figma-subtext'
            }`}
          >
            Bảng điểm sinh viên ({scores.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('CONFIG')}
          className={`flex-1 py-2.5 rounded-xl items-center border ml-1 ${
            activeTab === 'CONFIG' ? 'bg-iuh-500 border-iuh-500' : 'bg-white border-gray-200'
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              activeTab === 'CONFIG' ? 'text-white' : 'text-figma-subtext'
            }`}
          >
            Cấu hình trừ điểm
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View className="px-5 space-y-2.5">
          <Skeleton height={70} borderRadius={16} className="mb-2" />
          <Skeleton height={70} borderRadius={16} className="mb-2" />
          <Skeleton height={70} borderRadius={16} className="mb-2" />
        </View>
      ) : activeTab === 'SCORES' ? (
        <>
          <View className="px-5 mb-2.5">
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm MSSV hoặc họ tên sinh viên..."
            />
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.studentId}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0055c9']} />
            }
            ListEmptyComponent={
              <EmptyState
                title="Chưa có dữ liệu điểm"
                description="Nhấn nút 'Tính điểm' ở trên để bắt đầu tính điểm tự động cho lớp."
              />
            }
            renderItem={({ item }) => {
              const currentScore = item.totalScore ?? item.averageScore ?? 10.0;
              const isEligible = currentScore >= 7.0;

              return (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    setAdjustStudent(item);
                    setAdjustScoreValue(currentScore.toString());
                    setAdjustReason('');
                  }}
                >
                  <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
                    <View className="flex-1 mr-3">
                      <Text className="text-sm font-bold text-figma-navy">
                        {item.studentName}
                      </Text>
                      <Text className="text-xs text-figma-muted mt-0.5">
                        MSSV: {item.studentId} • {item.studentEmail}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text
                        className={`text-lg font-extrabold ${
                          currentScore >= 8.0
                            ? 'text-iuh-600'
                            : currentScore >= 5.0
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {currentScore.toFixed(1)}
                      </Text>
                      <Badge
                        label={isEligible ? 'Đạt' : 'Cảnh báo'}
                        variant={isEligible ? 'present' : 'absent'}
                        size="sm"
                      />
                    </View>
                  </Card>
                </TouchableOpacity>
              );
            }}
          />
        </>
      ) : (
        /* Config Tab */
        <ScrollView className="flex-1 px-5 pt-2 pb-8">
          <Card className="p-5 mb-4">
            <Text className="text-base font-bold text-figma-navy mb-1">
              Cấu hình quy tắc chuyên cần
            </Text>
            <Text className="text-xs text-figma-muted mb-4">
              Thiết lập điểm mặc định cả học kỳ, điểm trừ khi vắng và điểm trừ khi đi trễ
            </Text>

            <Input
              label="Điểm mặc định cả học kỳ (10.0)"
              value={defaultScore}
              onChangeText={setDefaultScore}
              keyboardType="numeric"
            />

            <Input
              label="Điểm trừ mỗi buổi vắng (1.0)"
              value={absentPenalty}
              onChangeText={setAbsentPenalty}
              keyboardType="numeric"
            />

            <Input
              label="Điểm trừ khi đi học muộn / QR mở lại (0.5)"
              value={latePenalty}
              onChangeText={setLatePenalty}
              keyboardType="numeric"
            />

            <Button
              title="Lưu cấu hình quy tắc"
              variant="primary"
              size="lg"
              fullWidth
              loading={savingConfig}
              onPress={handleSaveConfig}
              className="mt-2"
            />
          </Card>
        </ScrollView>
      )}

      {/* Manual Adjust Modal */}
      <Modal
        visible={!!adjustStudent}
        onClose={() => setAdjustStudent(null)}
        title="Điều chỉnh điểm chuyên cần"
      >
        {adjustStudent && (
          <View>
            <View className="bg-iuh-50 p-3.5 rounded-2xl mb-4 border border-iuh-200">
              <Text className="text-sm font-bold text-figma-navy">
                {adjustStudent.studentName}
              </Text>
              <Text className="text-xs text-figma-subtext mt-0.5">
                MSSV: {adjustStudent.studentId} • Điểm hiện tại: {(adjustStudent.totalScore ?? adjustStudent.averageScore ?? 10).toFixed(1)}
              </Text>
            </View>

            <Input
              label="Điểm mới (thang 10)"
              value={adjustScoreValue}
              onChangeText={setAdjustScoreValue}
              keyboardType="numeric"
            />

            <Input
              label="Lý do điều chỉnh (bắt buộc: phát biểu, thi đua...)"
              placeholder="VD: Cộng điểm tích cực tham gia phát biểu bài"
              value={adjustReason}
              onChangeText={setAdjustReason}
            />

            <Button
              title="Lưu điểm điều chỉnh"
              variant="primary"
              size="lg"
              fullWidth
              disabled={!adjustReason.trim()}
              loading={savingAdjust}
              onPress={handleSaveAdjust}
              className="mt-2"
            />
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}
