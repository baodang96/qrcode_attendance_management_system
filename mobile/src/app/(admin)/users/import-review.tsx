import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import Toast from 'react-native-toast-message';
import { Card, Button, Badge, Modal, Input } from '@/components/ui';
import { classService } from '@/services/classService';
import { ClassGroupDto } from '@/types';
import {
  ParsedStudent,
  parseStudentCSV,
  SAMPLE_IMPORT_STUDENTS,
  shareStudentTemplateMobile,
} from '@/utils/fileUtils';

interface ValidatedStudent {
  student: ParsedStudent;
  isValid: boolean;
  reason?: string;
}

export default function AdminImportReviewScreen() {
  const [classGroups, setClassGroups] = useState<ClassGroupDto[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);

  const [students, setStudents] = useState<ParsedStudent[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [isReadingFile, setIsReadingFile] = useState(false);

  // Validation State
  const [isValidating, setIsValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<ValidatedStudent[]>([]);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Manual Add Student Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMssv, setNewMssv] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newGender, setNewGender] = useState('Nam');

  // Load class groups on mount
  useEffect(() => {
    async function loadData() {
      try {
        const groups = await classService.getClassGroups();
        setClassGroups(groups);
        if (groups.length > 0) {
          setSelectedClassId(groups[0].id);
        }
      } catch {
        // Fallback default classes
        setClassGroups([
          {
            id: 'cg-1',
            name: 'DHKTPM16A',
            courseName: 'Kỹ thuật phần mềm',
            courseCode: 'SE101',
            lecturerName: 'TS. Nguyễn Văn A',
            semester: 'Học kỳ 1 (2025-2026)',
            totalSessions: 15,
          },
          {
            id: 'cg-2',
            name: 'DHKTPM16B',
            courseName: 'Hệ thống thông tin',
            courseCode: 'IS102',
            lecturerName: 'ThS. Trần Thị Mai',
            semester: 'Học kỳ 1 (2025-2026)',
            totalSessions: 15,
          },
          {
            id: 'cg-3',
            name: 'DHCNTT17A',
            courseName: 'Lập trình di động',
            courseCode: 'MAD103',
            lecturerName: 'TS. Lê Hoàng C',
            semester: 'Học kỳ 1 (2025-2026)',
            totalSessions: 15,
          },
        ]);
        setSelectedClassId('cg-1');
      } finally {
        setIsLoadingClasses(false);
      }
    }
    loadData();
  }, []);

  // Pick CSV from device
  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setIsReadingFile(true);
        setFileName(asset.name);

        try {
          const response = await fetch(asset.uri);
          const text = await response.text();
          const parsed = parseStudentCSV(text);

          if (parsed.length === 0) {
            Toast.show({
              type: 'error',
              text1: 'File CSV không có dữ liệu',
              text2: 'Vui lòng kiểm tra lại định dạng hoặc cấu trúc cột.',
            });
          } else {
            setStudents(parsed);
            setValidationResults([]);
            Toast.show({
              type: 'success',
              text1: 'Đọc file thành công!',
              text2: `Đã nạp ${parsed.length} sinh viên từ ${asset.name}`,
            });
          }
        } catch (readErr) {
          console.error('Error reading CSV text:', readErr);
          Toast.show({
            type: 'error',
            text1: 'Lỗi đọc nội dung file',
            text2: 'Không thể phân tích dữ liệu CSV đã chọn.',
          });
        } finally {
          setIsReadingFile(false);
        }
      }
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Lỗi chọn file',
        text2: 'Không thể mở trình chọn tài liệu trên thiết bị.',
      });
    }
  };

  // Quick load sample template
  const handleLoadSample = () => {
    setStudents(SAMPLE_IMPORT_STUDENTS);
    setFileName('mau_danh_sach_sinh_vien.csv');
    setValidationResults([]);
    Toast.show({
      type: 'info',
      text1: 'Đã nạp danh sách mẫu',
      text2: '5 sinh viên mẫu đã sẵn sàng để kiểm tra.',
    });
  };

  // Share template CSV
  const handleShareTemplate = async () => {
    const success = await shareStudentTemplateMobile();
    if (success) {
      Toast.show({
        type: 'success',
        text1: 'Đã xuất file mẫu',
        text2: 'Bạn có thể chỉnh sửa và tải lên lại.',
      });
    }
  };

  // Remove a student row
  const handleRemoveStudent = (index: number) => {
    setStudents((prev) => prev.filter((_, i) => i !== index));
    setValidationResults([]);
  };

  // Add a manual student
  const handleAddManualStudent = () => {
    if (!newMssv.trim() || !newName.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Thiếu thông tin',
        text2: 'Vui lòng nhập đầy đủ MSSV và Họ tên.',
      });
      return;
    }

    const email = newEmail.trim() || `${newMssv.trim().toLowerCase()}@student.iuh.edu.vn`;
    const selectedGroup = classGroups.find((g) => g.id === selectedClassId);

    setStudents((prev) => [
      ...prev,
      {
        studentId: newMssv.trim(),
        name: newName.trim(),
        email,
        gender: newGender,
        classGroupName: selectedGroup?.name || '',
      },
    ]);

    setNewMssv('');
    setNewName('');
    setNewEmail('');
    setShowAddModal(false);
    setValidationResults([]);
  };

  // Validate roster before import
  const handleValidateRoster = async () => {
    if (students.length === 0) {
      Toast.show({
        type: 'error',
        text1: 'Danh sách rỗng',
        text2: 'Vui lòng tải file CSV hoặc thêm ít nhất 1 sinh viên.',
      });
      return;
    }

    if (!selectedClassId) {
      Toast.show({
        type: 'error',
        text1: 'Chưa chọn lớp',
        text2: 'Vui lòng chọn lớp học phần đích để nhập sinh viên.',
      });
      return;
    }

    setIsValidating(true);
    try {
      const existingRoster = await classService.getClassGroupStudents(selectedClassId).catch(() => []);
      const existingIds = new Set(existingRoster.map((s) => s.studentId?.toLowerCase().trim()));
      const seenImportIds = new Set<string>();

      const results: ValidatedStudent[] = students.map((s) => {
        const normId = s.studentId?.toLowerCase().trim();

        if (!normId) {
          return { student: s, isValid: false, reason: 'Mã SV để trống' };
        }
        if (existingIds.has(normId)) {
          return { student: s, isValid: false, reason: `Đã có trong lớp ${selectedClassId}` };
        }
        if (seenImportIds.has(normId)) {
          return { student: s, isValid: false, reason: 'Trùng lặp trong danh sách import' };
        }

        seenImportIds.add(normId);
        return { student: s, isValid: true, reason: 'Hợp lệ' };
      });

      setValidationResults(results);
      setShowValidationModal(true);
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Lỗi kiểm tra',
        text2: 'Không thể kết nối máy chủ để kiểm tra danh sách lớp.',
      });
    } finally {
      setIsValidating(false);
    }
  };

  // Submit valid students into class
  const handleConfirmImport = async () => {
    const validStudents = validationResults.filter((r) => r.isValid).map((r) => r.student);
    if (validStudents.length === 0) {
      Alert.alert('Không thể nhập', 'Không có sinh viên hợp lệ nào để thêm vào lớp.');
      return;
    }

    setIsSubmitting(true);
    const selectedGroup = classGroups.find((g) => g.id === selectedClassId);

    try {
      await classService.addStudentsToClassGroup(selectedClassId, validStudents);
      setShowValidationModal(false);
      setStudents([]);
      setValidationResults([]);
      setFileName('');

      Toast.show({
        type: 'success',
        text1: 'Import thành công! 🎉',
        text2: `Đã thêm ${validStudents.length} sinh viên vào ${selectedGroup?.name || 'lớp'}.`,
      });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Lỗi lưu sinh viên',
        text2: err?.response?.data?.message || 'Có lỗi xảy ra khi cập nhật vào CSDL.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedClass = classGroups.find((g) => g.id === selectedClassId);
  const validCount = validationResults.filter((r) => r.isValid).length;
  const invalidCount = validationResults.length - validCount;

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-10" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="mb-5">
          <Text className="text-2xl font-extrabold text-figma-navy">
            Import sinh viên từ CSV
          </Text>
          <Text className="text-xs text-figma-muted mt-0.5">
            Thêm danh sách sinh viên vào Lớp Học Phần IUH tự động
          </Text>
        </View>

        {/* Step 1: Select Target Class */}
        <Card className="p-4 mb-4">
          <View className="flex-row items-center mb-2.5">
            <View className="w-6 h-6 rounded-full bg-iuh-500 items-center justify-center mr-2">
              <Text className="text-white text-xs font-bold">1</Text>
            </View>
            <Text className="text-sm font-bold text-figma-navy">
              Chọn Lớp Học Phần đích
            </Text>
          </View>

          {isLoadingClasses ? (
            <ActivityIndicator size="small" color="#0055c9" className="py-2" />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-1">
              {classGroups.map((group) => {
                const isSelected = group.id === selectedClassId;
                return (
                  <TouchableOpacity
                    key={group.id}
                    onPress={() => setSelectedClassId(group.id)}
                    className={`px-3.5 py-2.5 rounded-2xl mr-2.5 border ${
                      isSelected
                        ? 'bg-iuh-500 border-iuh-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isSelected ? 'text-white' : 'text-figma-navy'
                      }`}
                    >
                      {group.name}
                    </Text>
                    <Text
                      className={`text-[10px] mt-0.5 ${
                        isSelected ? 'text-blue-100' : 'text-figma-muted'
                      }`}
                    >
                      {group.courseName || group.courseCode || 'Lớp học phần'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {selectedClass && (
            <Text className="text-[11px] text-figma-subtext mt-2">
              Lớp đang chọn: <Text className="font-semibold text-iuh-600">{selectedClass.name}</Text>
            </Text>
          )}
        </Card>

        {/* Step 2: Upload or Choose CSV */}
        <Card className="p-4 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center">
              <View className="w-6 h-6 rounded-full bg-iuh-500 items-center justify-center mr-2">
                <Text className="text-white text-xs font-bold">2</Text>
              </View>
              <Text className="text-sm font-bold text-figma-navy">
                Tải lên tệp danh sách (.csv)
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleShareTemplate}
              className="flex-row items-center bg-gray-100 px-2.5 py-1 rounded-full"
            >
              <Ionicons name="download-outline" size={13} color="#0055c9" />
              <Text className="text-[10px] font-bold text-iuh-600 ml-1">Tải mẫu CSV</Text>
            </TouchableOpacity>
          </View>

          {/* Upload Dropzone */}
          <TouchableOpacity
            onPress={handlePickDocument}
            disabled={isReadingFile}
            className="border-2 border-dashed border-iuh-300 bg-iuh-50/50 rounded-2xl p-5 items-center justify-center mb-3"
          >
            {isReadingFile ? (
              <ActivityIndicator size="small" color="#0055c9" className="py-2" />
            ) : (
              <>
                <View className="w-12 h-12 rounded-2xl bg-white shadow-sm items-center justify-center mb-2">
                  <Ionicons name="cloud-upload-outline" size={24} color="#0055c9" />
                </View>
                <Text className="text-sm font-bold text-figma-navy text-center">
                  {fileName ? fileName : 'Bấm để chọn tệp CSV từ thiết bị'}
                </Text>
                <Text className="text-[11px] text-figma-muted text-center mt-0.5">
                  Các cột: STT, Mã Sinh Viên, Họ và Tên, Email, Giới Tính
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Quick Actions */}
          <View className="flex-row space-x-2">
            <Button
              title="Dùng dữ liệu mẫu"
              variant="outline"
              size="sm"
              icon={<Ionicons name="sparkles" size={14} color="#0055c9" />}
              onPress={handleLoadSample}
              className="flex-1 mr-1"
            />
            <Button
              title="Thêm thủ công"
              variant="outline"
              size="sm"
              icon={<Ionicons name="add-circle-outline" size={14} color="#0055c9" />}
              onPress={() => setShowAddModal(true)}
              className="flex-1 ml-1"
            />
          </View>
        </Card>

        {/* Step 3: Student Table / Review */}
        {students.length > 0 && (
          <View className="mb-6">
            <View className="flex-row items-center justify-between mb-3">
              <View>
                <Text className="text-base font-bold text-figma-navy">
                  Danh sách chuẩn bị nạp ({students.length} sinh viên)
                </Text>
                <Text className="text-[11px] text-figma-muted">
                  Kiểm tra thông tin trước khi lưu vào lớp học phần
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setStudents([]);
                  setValidationResults([]);
                }}
              >
                <Text className="text-xs font-semibold text-rose-600">Xóa hết</Text>
              </TouchableOpacity>
            </View>

            {students.map((student, idx) => (
              <Card key={idx} className="mb-2 p-3 flex-row items-center justify-between">
                <View className="flex-1 mr-2">
                  <View className="flex-row items-center">
                    <Text className="text-xs font-extrabold text-figma-navy mr-2">
                      {idx + 1}. {student.name}
                    </Text>
                    <Badge
                      label={student.gender || 'Nam'}
                      variant={student.gender === 'Nữ' ? 'late' : 'info'}
                      size="sm"
                    />
                  </View>
                  <Text className="text-[11px] text-figma-muted mt-0.5">
                    MSSV: <Text className="font-semibold text-figma-navy">{student.studentId}</Text> • {student.email}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleRemoveStudent(idx)}
                  className="w-8 h-8 rounded-full bg-rose-50 items-center justify-center"
                >
                  <Ionicons name="trash-outline" size={15} color="#ba1a1a" />
                </TouchableOpacity>
              </Card>
            ))}

            <Button
              title="Kiểm tra hợp lệ & Nhập danh sách"
              variant="primary"
              size="lg"
              loading={isValidating}
              icon={<Ionicons name="shield-checkmark-outline" size={18} color="#ffffff" />}
              onPress={handleValidateRoster}
              className="mt-3"
            />
          </View>
        )}
      </ScrollView>

      {/* Manual Add Student Modal */}
      <Modal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Thêm sinh viên thủ công"
      >
        <Input
          label="Mã số sinh viên (MSSV) *"
          placeholder="VD: 20098765"
          value={newMssv}
          onChangeText={setNewMssv}
          autoCapitalize="characters"
        />
        <Input
          label="Họ và tên *"
          placeholder="VD: Lê Thị Hồng Mai"
          value={newName}
          onChangeText={setNewName}
        />
        <Input
          label="Email trường (tuỳ chọn)"
          placeholder="VD: mai.le@student.iuh.edu.vn"
          value={newEmail}
          onChangeText={setNewEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text className="text-xs font-bold text-figma-navy mb-1.5">Giới tính:</Text>
        <View className="flex-row space-x-2 mb-4">
          {['Nam', 'Nữ'].map((g) => (
            <TouchableOpacity
              key={g}
              onPress={() => setNewGender(g)}
              className={`flex-1 py-2.5 rounded-xl items-center border mx-1 ${
                newGender === g ? 'bg-iuh-500 border-iuh-500' : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  newGender === g ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {g}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="Thêm vào danh sách"
          variant="primary"
          size="lg"
          fullWidth
          onPress={handleAddManualStudent}
        />
      </Modal>

      {/* Validation Result Modal */}
      <Modal
        visible={showValidationModal}
        onClose={() => setShowValidationModal(false)}
        title="Kết quả kiểm tra danh sách"
      >
        <View className="mb-3">
          {/* Summary Pills */}
          <View className="flex-row space-x-2 mb-3">
            <View className="flex-1 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 items-center mr-1">
              <Text className="text-lg font-black text-emerald-700">{validCount}</Text>
              <Text className="text-[10px] font-bold text-emerald-600">Hợp lệ để nhập</Text>
            </View>
            <View className="flex-1 bg-rose-50 border border-rose-200 rounded-xl p-2.5 items-center ml-1">
              <Text className="text-lg font-black text-rose-700">{invalidCount}</Text>
              <Text className="text-[10px] font-bold text-rose-600">Không hợp lệ / Trùng</Text>
            </View>
          </View>

          <Text className="text-xs text-figma-muted mb-2">
            Lớp đích: <Text className="font-bold text-figma-navy">{selectedClass?.name}</Text>
          </Text>

          <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
            {validationResults.map((r, idx) => (
              <View
                key={idx}
                className={`p-2.5 rounded-xl border mb-2 flex-row items-center justify-between ${
                  r.isValid ? 'bg-white border-emerald-200' : 'bg-rose-50/60 border-rose-200'
                }`}
              >
                <View className="flex-1 mr-2">
                  <Text className="text-xs font-bold text-figma-navy">
                    {r.student.name} ({r.student.studentId})
                  </Text>
                  <Text
                    className={`text-[10px] ${
                      r.isValid ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-bold'
                    }`}
                  >
                    {r.reason}
                  </Text>
                </View>
                <Badge
                  label={r.isValid ? 'OK' : 'Bỏ qua'}
                  variant={r.isValid ? 'present' : 'absent'}
                  size="sm"
                />
              </View>
            ))}
          </ScrollView>

          <Button
            title={`Xác nhận nạp ${validCount} sinh viên hợp lệ`}
            variant="primary"
            size="lg"
            disabled={validCount === 0}
            loading={isSubmitting}
            fullWidth
            onPress={handleConfirmImport}
            className="mt-3"
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}
