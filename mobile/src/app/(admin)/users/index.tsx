import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, Switch, Alert, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import Toast from 'react-native-toast-message';
import { Card, Badge, SearchBar, Button, Modal, Input, EmptyState, Skeleton } from '@/components/ui';
import { apiService, BulkImportUsersResponse, EditableImportUserRow } from '@/services/api';
import { saveAndShareExcelMobile } from '@/utils/fileUtils';
import { useUsersQuery } from '@/hooks/queries/useUsersQuery';
import {
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
} from '@/hooks/mutations/useUserMutations';
import { DepartmentDto, UserData } from '@/types';

type RoleFilter = 'ALL' | 'STUDENT' | 'LECTURER' | 'ADMIN' | 'ACTIVE' | 'LOCKED';

function DepartmentSelector({
  departments,
  selectedId,
  onSelect,
  isOpen,
  onToggle,
}: {
  departments: DepartmentDto[];
  selectedId: string;
  onSelect: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const selectedDept = departments.find((d) => String(d.id) === selectedId);
  return (
    <View className="mb-3">
      <Text className="text-xs font-bold text-figma-navy mb-1.5">Khoa / Viện:</Text>
      <TouchableOpacity
        onPress={onToggle}
        activeOpacity={0.7}
        className="flex-row items-center justify-between px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white"
      >
        <Text
          className={`text-xs font-semibold flex-1 mr-2 ${
            selectedDept ? 'text-figma-navy' : 'text-gray-400'
          }`}
          numberOfLines={1}
        >
          {selectedDept ? `${selectedDept.name} (${selectedDept.code})` : '-- Chọn Khoa / Viện hoặc để trống --'}
        </Text>
        <Ionicons
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={16}
          color="#64748b"
        />
      </TouchableOpacity>

      {isOpen && (
        <View className="mt-1.5 rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
          <TouchableOpacity
            onPress={() => {
              onSelect('');
              onToggle();
            }}
            className={`px-3.5 py-2.5 border-b border-gray-100 flex-row items-center justify-between ${
              selectedId === '' ? 'bg-blue-50' : 'bg-white'
            }`}
          >
            <Text className={`text-xs ${selectedId === '' ? 'font-bold text-[#0055c9]' : 'text-gray-500'}`}>
              -- Để trống (Không chọn) --
            </Text>
            {selectedId === '' && <Ionicons name="checkmark" size={14} color="#0055c9" />}
          </TouchableOpacity>
          {departments.map((dept) => {
            const active = String(dept.id) === selectedId;
            return (
              <TouchableOpacity
                key={String(dept.id)}
                onPress={() => {
                  onSelect(String(dept.id));
                  onToggle();
                }}
                className={`px-3.5 py-2.5 border-b border-gray-100 flex-row items-center justify-between ${
                  active ? 'bg-blue-50' : 'bg-white'
                }`}
              >
                <Text
                  className={`text-xs flex-1 mr-2 ${
                    active ? 'font-bold text-[#0055c9]' : 'text-figma-navy'
                  }`}
                >
                  {dept.name} ({dept.code})
                </Text>
                {active && <Ionicons name="checkmark" size={14} color="#0055c9" />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

export default function AdminUsersScreen() {
  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<RoleFilter>('ALL');

  // Create User Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('1111');
  const [createRole, setCreateRole] = useState<'STUDENT' | 'LECTURER' | 'ADMIN'>('STUDENT');
  const [createGender, setCreateGender] = useState('Nam');
  const [createPhone, setCreatePhone] = useState('');
  const [createDepartmentId, setCreateDepartmentId] = useState('');
  const [showCreateDeptPicker, setShowCreateDeptPicker] = useState(false);

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'STUDENT' | 'LECTURER' | 'ADMIN'>('STUDENT');
  const [editGender, setEditGender] = useState('Nam');
  const [editPhone, setEditPhone] = useState('');
  const [editDepartmentId, setEditDepartmentId] = useState('');
  const [showEditDeptPicker, setShowEditDeptPicker] = useState(false);
  const [editStatus, setEditStatus] = useState(true);

  // Bulk Excel Import Users Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<EditableImportUserRow[]>([]);
  const [isParsingExcel, setIsParsingExcel] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isImportingExcel, setIsImportingExcel] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportUsersResponse | null>(null);

  const { data: users, isLoading, refetch, isRefetching } = useUsersQuery();
  const { data: departments = [] } = useQuery<DepartmentDto[]>({
    queryKey: ['departments'],
    queryFn: apiService.getDepartments,
  });
  const createMutation = useCreateUserMutation();
  const updateMutation = useUpdateUserMutation();
  const deleteMutation = useDeleteUserMutation();

  const handleOpenCreate = () => {
    setCreateName('');
    setCreateEmail('');
    setCreatePassword('1111');
    setCreateRole('STUDENT');
    setCreateGender('Nam');
    setCreatePhone('');
    setCreateDepartmentId('');
    setShowCreateDeptPicker(false);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async () => {
    if (!createName.trim() || !createEmail.trim()) return;

    try {
      await createMutation.mutateAsync({
        name: createName.trim(),
        email: createEmail.trim(),
        password: createPassword.trim() || '1111',
        role: createRole,
        gender: createGender,
        phone: createPhone.trim(),
        departmentId: createDepartmentId || '',
      });
      setShowCreateModal(false);
    } catch {}
  };

  const handleOpenEdit = (user: UserData) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditRole((user.role as any) || 'STUDENT');
    setEditGender(user.gender || 'Nam');
    setEditPhone(user.phone || '');
    setEditDepartmentId(user.departmentId != null ? String(user.departmentId) : '');
    setShowEditDeptPicker(false);
    setEditStatus(user.status !== false);
  };

  const handleEditSubmit = async () => {
    if (!editingUser || !editName.trim() || !editEmail.trim()) return;

    try {
      await updateMutation.mutateAsync({
        id: editingUser.id,
        payload: {
          name: editName.trim(),
          email: editEmail.trim(),
          role: editRole,
          gender: editGender,
          phone: editPhone.trim(),
          departmentId: editDepartmentId || '',
          status: editStatus,
        },
      });
      setEditingUser(null);
    } catch {}
  };

  const handleDeleteUser = (user: UserData) => {
    Alert.alert(
      'Xác nhận vô hiệu hóa',
      `Bạn có chắc chắn muốn chuyển tài khoản "${user.name}" sang trạng thái dừng hoạt động?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Vô hiệu hóa',
          style: 'destructive',
          onPress: () => deleteMutation.mutate({ id: user.id, name: user.name }),
        },
      ]
    );
  };

  const handleOpenImport = () => {
    setSelectedFileName('');
    setPreviewRows([]);
    setImportResult(null);
    setShowImportModal(true);
  };

  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      const buffer = await apiService.downloadUsersImportTemplate();
      const shared = await saveAndShareExcelMobile('mau_nhap_danh_sach_nguoi_dung.xlsx', buffer);
      if (shared) {
        Toast.show({
          type: 'success',
          text1: 'Đã chuẩn bị tệp Excel mẫu',
          text2: 'Hãy lưu hoặc mở tệp mau_nhap_danh_sach_nguoi_dung.xlsx.',
        });
      }
    } catch (err: any) {
      Alert.alert(
        'Lỗi tải tệp mẫu',
        err?.response?.data?.message || err?.message || 'Không thể tải tệp Excel mẫu lúc này.'
      );
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handlePickExcelFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;
      const asset = result.assets[0];
      setIsParsingExcel(true);
      setImportResult(null);
      try {
        const parsed = await apiService.previewUsersExcel({
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType,
        });
        setSelectedFileName(asset.name);
        setPreviewRows(parsed.rows || []);
        if (!parsed.rows || parsed.rows.length === 0) {
          Alert.alert('Tệp trống', 'Không tìm thấy dữ liệu người dùng nào trong tệp Excel.');
        }
      } catch (err: any) {
        Alert.alert(
          'Lỗi đọc tệp Excel',
          err?.response?.data?.message || err?.message || 'Không thể đọc tệp Excel đã chọn.'
        );
      } finally {
        setIsParsingExcel(false);
      }
    } catch (err: any) {
      Alert.alert('Lỗi chọn tệp', err?.message || 'Không thể chọn tệp Excel.');
    }
  };

  const handleUpdatePreviewRow = (
    index: number,
    field: keyof EditableImportUserRow,
    value: string
  ) => {
    setPreviewRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const updated = { ...row, [field]: value };
        if (field === 'role' && value !== 'STUDENT') {
          updated.classGroupId = '';
        }
        return updated;
      })
    );
    setImportResult(null);
  };

  const handleAddPreviewRow = () => {
    setPreviewRows((prev) => [
      ...prev,
      {
        studentCode: '',
        name: '',
        email: '',
        password: '1111',
        role: 'STUDENT',
        gender: 'Nam',
        phone: '',
        dob: '',
        classGroupId: '',
        departmentId: '',
      },
    ]);
    setImportResult(null);
  };

  const handleRemovePreviewRow = (index: number) => {
    setPreviewRows((prev) => prev.filter((_, idx) => idx !== index));
    setImportResult(null);
  };

  const handleSubmitImportExcel = async () => {
    if (previewRows.length === 0) {
      Alert.alert('Danh sách trống', 'Vui lòng chọn tệp Excel hoặc thêm dòng trước khi nhập.');
      return;
    }

    setIsImportingExcel(true);
    setImportResult(null);
    try {
      const res = await apiService.importUsersBatch(previewRows);
      setImportResult(res);
      if (res.importedCount > 0) {
        refetch();
        Toast.show({
          type: 'success',
          text1: 'Nhập danh sách thành công',
          text2: res.message,
        });
        if (res.failedCount === 0) {
          setShowImportModal(false);
          setPreviewRows([]);
          setSelectedFileName('');
        }
      } else {
        Toast.show({
          type: 'error',
          text1: 'Không có người dùng nào được nhập',
          text2: res.message,
        });
      }
    } catch (err: any) {
      Alert.alert(
        'Lỗi nhập danh sách',
        err?.response?.data?.message || err?.message || 'Không thể nhập danh sách người dùng.'
      );
    } finally {
      setIsImportingExcel(false);
    }
  };

  const filtered = (users || []).filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (selectedFilter === 'ALL') return true;
    if (selectedFilter === 'STUDENT') return u.role === 'STUDENT';
    if (selectedFilter === 'LECTURER') return u.role === 'LECTURER';
    if (selectedFilter === 'ADMIN') return u.role === 'ADMIN';
    if (selectedFilter === 'ACTIVE') return u.status !== false;
    if (selectedFilter === 'LOCKED') return u.status === false;

    return true;
  });

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'ADMIN':
        return { label: 'Admin', variant: 'present' as const };
      case 'LECTURER':
        return { label: 'Giảng viên', variant: 'info' as const };
      case 'STUDENT':
      default:
        return { label: 'Sinh viên', variant: 'default' as const };
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      {/* Header */}
      <View className="px-5 pt-4 pb-3">
        <Text className="text-2xl font-extrabold text-figma-navy">
          Quản lý người dùng
        </Text>
        <Text className="text-xs text-figma-muted mt-0.5 mb-3">
          Quản trị tài khoản sinh viên, giảng viên và quản trị viên
        </Text>
        <View className="flex-row items-center gap-2">
          <Button
            title="Nhập danh sách"
            variant="outline"
            size="sm"
            className="flex-1"
            icon={<Ionicons name="cloud-upload-outline" size={15} color="#0055c9" />}
            onPress={handleOpenImport}
          />
          <Button
            title="Thêm người dùng"
            variant="primary"
            size="sm"
            className="flex-1"
            icon={<Ionicons name="person-add" size={15} color="#ffffff" />}
            onPress={handleOpenCreate}
          />
        </View>
      </View>

      {/* Search Bar & Filter Pills */}
      <View className="px-5 mb-2.5">
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Tìm theo tên hoặc email..."
          className="mb-2"
        />

        <View className="flex-row space-x-1.5 flex-wrap">
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'STUDENT', label: 'Sinh viên' },
              { key: 'LECTURER', label: 'Giảng viên' },
              { key: 'ADMIN', label: 'Admin' },
              { key: 'ACTIVE', label: 'Hoạt động' },
            ] as const
          ).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setSelectedFilter(tab.key)}
              className={`px-3 py-1.5 rounded-full mr-1.5 mb-1.5 border ${
                selectedFilter === tab.key
                  ? 'bg-iuh-500 border-iuh-500'
                  : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selectedFilter === tab.key ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <View className="px-5 space-y-2.5">
          <Skeleton height={75} borderRadius={16} className="mb-2" />
          <Skeleton height={75} borderRadius={16} className="mb-2" />
          <Skeleton height={75} borderRadius={16} className="mb-2" />
        </View>
      ) : (
        <FlatList
          data={filtered}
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
              title="Không tìm thấy người dùng"
              description="Không có tài khoản nào phù hợp với bộ lọc hiện tại."
            />
          }
          renderItem={({ item }) => {
            const roleBadge = getRoleBadge(item.role);
            const isActive = item.status !== false;

            return (
              <Card className="mb-2.5 p-3.5 flex-row items-center justify-between">
                <View className="flex-row items-center flex-1 mr-2">
                  <View
                    className={`w-11 h-11 rounded-full items-center justify-center mr-3 ${
                      item.role === 'ADMIN'
                        ? 'bg-emerald-100'
                        : item.role === 'LECTURER'
                        ? 'bg-blue-100'
                        : 'bg-gray-100'
                    }`}
                  >
                    <Ionicons
                      name={
                        item.role === 'ADMIN'
                          ? 'shield-checkmark'
                          : item.role === 'LECTURER'
                          ? 'school'
                          : 'person'
                      }
                      size={20}
                      color={
                        item.role === 'ADMIN'
                          ? '#10b981'
                          : item.role === 'LECTURER'
                          ? '#0055c9'
                          : '#64748b'
                      }
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-figma-navy numberOfLines={1}">
                      {item.name}
                    </Text>
                    <Text className="text-xs text-figma-muted mt-0.5 numberOfLines={1}">
                      {item.email}
                    </Text>
                    {item.departmentName ? (
                      <Text className="text-[11px] font-semibold text-[#0055c9] mt-0.5" numberOfLines={1}>
                        {item.departmentName}
                      </Text>
                    ) : null}
                    <View className="flex-row items-center mt-1">
                      <View
                        className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                          isActive ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      <Text className="text-[10px] text-figma-subtext">
                        {isActive ? 'Đang hoạt động' : 'Đã vô hiệu'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="items-end space-y-1">
                  <Badge label={roleBadge.label} variant={roleBadge.variant} size="sm" />
                  <View className="flex-row space-x-1 mt-1.5">
                    <TouchableOpacity
                      onPress={() => handleOpenEdit(item)}
                      className="p-1.5 rounded-lg bg-gray-100 mr-1"
                    >
                      <Ionicons name="pencil" size={14} color="#0055c9" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteUser(item)}
                      className="p-1.5 rounded-lg bg-rose-50"
                    >
                      <Ionicons name="trash-outline" size={14} color="#ba1a1a" />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* Create User Modal */}
      <Modal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Khởi tạo tài khoản mới"
      >
        <Input
          label="Họ và tên"
          placeholder="VD: Nguyễn Văn An"
          value={createName}
          onChangeText={setCreateName}
        />
        <Input
          label="Email trường IUH"
          placeholder="VD: an.nguyen@student.iuh.edu.vn"
          value={createEmail}
          onChangeText={setCreateEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Input
          label="Mật khẩu mặc định"
          value={createPassword}
          onChangeText={setCreatePassword}
          helperText="Mặc định: 1111 (người dùng có thể đổi sau)"
        />

        {/* Role Selector */}
        <Text className="text-xs font-bold text-figma-navy mb-1.5">Vai trò:</Text>
        <View className="flex-row space-x-2 mb-3">
          {(['STUDENT', 'LECTURER', 'ADMIN'] as const).map((r) => (
            <TouchableOpacity
              key={r}
              onPress={() => setCreateRole(r)}
              className={`flex-1 py-2 rounded-xl items-center border mx-0.5 ${
                createRole === r ? 'bg-iuh-500 border-iuh-500' : 'bg-white border-gray-200'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  createRole === r ? 'text-white' : 'text-figma-subtext'
                }`}
              >
                {r === 'STUDENT' ? 'Sinh viên' : r === 'LECTURER' ? 'Giảng viên' : 'Admin'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Input
          label="Số điện thoại liên hệ"
          placeholder="VD: 0901234567"
          value={createPhone}
          onChangeText={setCreatePhone}
          keyboardType="phone-pad"
        />

        <DepartmentSelector
          departments={departments}
          selectedId={createDepartmentId}
          onSelect={setCreateDepartmentId}
          isOpen={showCreateDeptPicker}
          onToggle={() => setShowCreateDeptPicker((prev) => !prev)}
        />

        <Button
          title="Tạo tài khoản"
          variant="primary"
          size="lg"
          fullWidth
          loading={createMutation.isPending}
          onPress={handleCreateSubmit}
          className="mt-2"
        />
      </Modal>

      {/* Edit User Modal */}
      <Modal
        visible={!!editingUser}
        onClose={() => setEditingUser(null)}
        title="Chỉnh sửa tài khoản"
      >
        {editingUser && (
          <View>
            <Input
              label="Họ và tên"
              value={editName}
              onChangeText={setEditName}
            />
            <Input
              label="Email"
              value={editEmail}
              onChangeText={setEditEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            {/* Role Selector */}
            <Text className="text-xs font-bold text-figma-navy mb-1.5">Vai trò:</Text>
            <View className="flex-row space-x-2 mb-3">
              {(['STUDENT', 'LECTURER', 'ADMIN'] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setEditRole(r)}
                  className={`flex-1 py-2 rounded-xl items-center border mx-0.5 ${
                    editRole === r ? 'bg-iuh-500 border-iuh-500' : 'bg-white border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      editRole === r ? 'text-white' : 'text-figma-subtext'
                    }`}
                  >
                    {r === 'STUDENT' ? 'Sinh viên' : r === 'LECTURER' ? 'Giảng viên' : 'Admin'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="Số điện thoại"
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
            />

            <DepartmentSelector
              departments={departments}
              selectedId={editDepartmentId}
              onSelect={setEditDepartmentId}
              isOpen={showEditDeptPicker}
              onToggle={() => setShowEditDeptPicker((prev) => !prev)}
            />

            {/* Active Status Switch */}
            <View className="flex-row items-center justify-between p-3.5 bg-gray-50 rounded-2xl border border-gray-200 my-2">
              <View className="flex-1 mr-3">
                <Text className="text-xs font-bold text-figma-navy">Trạng thái tài khoản:</Text>
                <Text className="text-[11px] text-figma-muted">
                  {editStatus ? 'Đang hoạt động (có thể đăng nhập)' : 'Đã vô hiệu hóa (khóa)'}
                </Text>
              </View>
              <Switch
                value={editStatus}
                onValueChange={setEditStatus}
                trackColor={{ false: '#cbd5e1', true: '#10b981' }}
                thumbColor="#ffffff"
              />
            </View>

            <Button
              title="Lưu thay đổi"
              variant="primary"
              size="lg"
              fullWidth
              loading={updateMutation.isPending}
              onPress={handleEditSubmit}
              className="mt-3"
            />
          </View>
        )}
      </Modal>

      {/* Bulk Excel Import Users Preview & Edit Modal */}
      <Modal
        visible={showImportModal}
        onClose={() => setShowImportModal(false)}
        title={`Nhập danh sách người dùng (${previewRows.length})`}
      >
        <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
          {/* Action Toolbar */}
          <View className="bg-iuh-50 p-3 rounded-2xl border border-iuh-200 mb-3">
            <Text className="text-[11px] text-figma-subtext mb-2">
              {selectedFileName
                ? `Tệp: ${selectedFileName} • Chỉnh sửa trực tiếp từng ô bên dưới trước khi lưu.`
                : 'Tải file mẫu, chọn tệp Excel (.xlsx/.xls) hoặc thêm dòng để xem trước và chỉnh sửa.'}
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              <TouchableOpacity
                onPress={handleDownloadTemplate}
                disabled={isDownloadingTemplate}
                className="px-3 py-1.5 rounded-full bg-white border border-emerald-300 flex-row items-center"
              >
                <Ionicons name="download-outline" size={13} color="#047857" />
                <Text className="text-[11px] font-bold text-emerald-700 ml-1">
                  {isDownloadingTemplate ? 'Đang tải...' : 'File mẫu (.xlsx)'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handlePickExcelFile}
                disabled={isParsingExcel}
                className="px-3 py-1.5 rounded-full bg-iuh-500 flex-row items-center"
              >
                <Ionicons name="document-text-outline" size={13} color="#ffffff" />
                <Text className="text-[11px] font-bold text-white ml-1">
                  {isParsingExcel ? 'Đang đọc...' : 'Tải / Thay file'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAddPreviewRow}
                className="px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 flex-row items-center"
              >
                <Text className="text-[11px] font-bold text-iuh-600">+ Thêm dòng</Text>
              </TouchableOpacity>
            </View>
          </View>

          {importResult && (
            <View
              className={`p-3 rounded-2xl border mb-3 ${
                importResult.failedCount > 0
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <Text
                className={`text-xs font-extrabold ${
                  importResult.failedCount > 0 ? 'text-amber-800' : 'text-emerald-800'
                }`}
              >
                {importResult.message}
              </Text>
              {importResult.errors && importResult.errors.length > 0 && (
                <View className="mt-1.5 bg-white p-2 rounded-xl border border-amber-200">
                  {importResult.errors.slice(0, 10).map((errMsg, idx) => (
                    <Text key={idx} className="text-[10px] text-rose-700 mb-0.5">
                      • {errMsg}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          )}

          {previewRows.length === 0 ? (
            <TouchableOpacity
              onPress={handlePickExcelFile}
              activeOpacity={0.8}
              className="p-6 rounded-2xl border-2 border-dashed border-iuh-300 bg-gray-50 items-center justify-center mb-3"
            >
              <Ionicons name="cloud-upload-outline" size={30} color="#0055c9" />
              <Text className="text-xs font-bold text-figma-navy mt-1.5 text-center">
                Nhấn để chọn tệp Excel (.xlsx, .xls)
              </Text>
              <Text className="text-[10px] text-figma-muted mt-0.5 text-center">
                Dữ liệu sẽ hiện ngay bên dưới để bạn xem trước và chỉnh sửa từng ô
              </Text>
            </TouchableOpacity>
          ) : (
            previewRows.map((row, idx) => (
              <View
                key={idx}
                className="p-3 mb-2.5 rounded-2xl bg-slate-50 border border-slate-200"
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-xs font-extrabold text-iuh-600">
                    Người dùng #{idx + 1}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleRemovePreviewRow(idx)}
                    className="p-1 rounded-lg bg-rose-50"
                  >
                    <Ionicons name="close" size={14} color="#e11d48" />
                  </TouchableOpacity>
                </View>

                <View className="flex-row gap-2 mb-1.5">
                  <TextInput
                    value={row.studentCode}
                    onChangeText={(v) => handleUpdatePreviewRow(idx, 'studentCode', v)}
                    placeholder="Mã ND"
                    placeholderTextColor="#94a3b8"
                    className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-figma-navy"
                  />
                  <TextInput
                    value={row.password}
                    onChangeText={(v) => handleUpdatePreviewRow(idx, 'password', v)}
                    placeholder="Mật khẩu (1111)"
                    placeholderTextColor="#94a3b8"
                    className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-figma-navy"
                  />
                </View>

                <TextInput
                  value={row.name}
                  onChangeText={(v) => handleUpdatePreviewRow(idx, 'name', v)}
                  placeholder="Họ và tên (*)"
                  placeholderTextColor="#94a3b8"
                  className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-figma-navy mb-1.5"
                />

                <TextInput
                  value={row.email}
                  onChangeText={(v) => handleUpdatePreviewRow(idx, 'email', v)}
                  placeholder="Email (*)"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-figma-navy mb-1.5"
                />

                <View className="flex-row gap-1.5 mb-1.5">
                  {(['STUDENT', 'LECTURER', 'ADMIN'] as const).map((r) => (
                    <TouchableOpacity
                      key={r}
                      onPress={() => handleUpdatePreviewRow(idx, 'role', r)}
                      className={`flex-1 py-1.5 rounded-lg items-center border ${
                        row.role === r
                          ? 'bg-iuh-500 border-iuh-500'
                          : 'bg-white border-gray-200'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-bold ${
                          row.role === r ? 'text-white' : 'text-figma-subtext'
                        }`}
                      >
                        {r}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View className="flex-row gap-2 mb-1.5">
                  <View className="flex-row flex-1 gap-1">
                    {(['Nam', 'Nữ'] as const).map((g) => (
                      <TouchableOpacity
                        key={g}
                        onPress={() => handleUpdatePreviewRow(idx, 'gender', g)}
                        className={`flex-1 py-1.5 rounded-lg items-center border ${
                          row.gender === g
                            ? 'bg-iuh-500 border-iuh-500'
                            : 'bg-white border-gray-200'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-bold ${
                            row.gender === g ? 'text-white' : 'text-figma-subtext'
                          }`}
                        >
                          {g}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    value={row.phone}
                    onChangeText={(v) => handleUpdatePreviewRow(idx, 'phone', v)}
                    placeholder="SĐT"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-figma-navy"
                  />
                </View>

                <View className="flex-row gap-2">
                  <TextInput
                    value={row.dob}
                    onChangeText={(v) => handleUpdatePreviewRow(idx, 'dob', v)}
                    placeholder="Ngày sinh (dd/MM/yyyy)"
                    placeholderTextColor="#94a3b8"
                    className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-figma-navy"
                  />
                  <TextInput
                    value={row.departmentId}
                    onChangeText={(v) => handleUpdatePreviewRow(idx, 'departmentId', v)}
                    placeholder="ID/Mã Khoa"
                    placeholderTextColor="#94a3b8"
                    className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-figma-navy"
                  />
                </View>

                {row.role === 'STUDENT' && (
                  <TextInput
                    value={row.classGroupId}
                    onChangeText={(v) => handleUpdatePreviewRow(idx, 'classGroupId', v)}
                    placeholder="ID hoặc Tên lớp danh nghĩa"
                    placeholderTextColor="#94a3b8"
                    className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-figma-navy mt-1.5"
                  />
                )}
              </View>
            ))
          )}
        </ScrollView>

        <Button
          title={`Nhập vào hệ thống (${previewRows.length})`}
          variant="primary"
          size="lg"
          fullWidth
          loading={isImportingExcel}
          disabled={previewRows.length === 0}
          onPress={handleSubmitImportExcel}
          className="mt-2"
        />
      </Modal>
    </SafeAreaView>
  );
}
