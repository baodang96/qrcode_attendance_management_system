import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { Card, StatsCard, Button } from '@/components/ui';
import { exportCSVMobile } from '@/utils/fileUtils';

export default function LecturerReportsScreen() {
  const [exporting, setExporting] = useState(false);

  const handleExportCSV = async (className: string) => {
    setExporting(true);
    const dummyCSV = `STT,MSSV,HoTen,Lop,SoBuoiCoMat,TongSoBuoi,TiLe,DiemChuyenCan\n1,20081234,Nguyen Van An,${className},14,15,93%,9.3\n2,20081235,Tran Thi Binh,${className},13,15,87%,8.7\n3,20081236,Le Hoang Cuong,${className},11,15,73%,7.3\n`;
    const success = await exportCSVMobile(`BaoCao_${className}_${Date.now()}.csv`, dummyCSV);
    setExporting(false);

    if (success) {
      Toast.show({
        type: 'success',
        text1: 'Đã sẵn sàng chia sẻ báo cáo!',
      });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-iuh-50" edges={['top']}>
      <ScrollView className="flex-1 px-5 pt-4 pb-8">
        <Text className="text-2xl font-extrabold text-figma-navy mb-1">
          Báo cáo & Thống kê
        </Text>
        <Text className="text-xs text-figma-muted mb-5">
          Tổng kết tình hình chuyên cần các lớp giảng dạy
        </Text>

        {/* Overview Stats */}
        <View className="flex-row space-x-3 mb-6">
          <View className="flex-1 mr-1.5">
            <StatsCard
              label="Tỷ lệ chuyên cần TB"
              value="89.5%"
              color="accent"
              trend="+2.1%"
              trendUp={true}
              icon={<Ionicons name="trending-up" size={20} color="#10b981" />}
            />
          </View>
          <View className="flex-1 ml-1.5">
            <StatsCard
              label="SV nguy cơ cấm thi"
              value="6"
              color="danger"
              icon={<Ionicons name="warning" size={20} color="#ba1a1a" />}
            />
          </View>
        </View>

        {/* Classes Report List */}
        <Text className="text-base font-bold text-figma-navy mb-3">
          Xuất dữ liệu theo lớp
        </Text>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between mb-2">
            <View>
              <Text className="text-base font-bold text-figma-navy">DHKTPM16A</Text>
              <Text className="text-xs text-figma-muted">Lập trình di động • 45 SV</Text>
            </View>
            <Text className="text-sm font-bold text-emerald-600">92% có mặt</Text>
          </View>
          <Button
            title="Xuất file CSV báo cáo"
            variant="outline"
            size="sm"
            loading={exporting}
            icon={<Ionicons name="share-outline" size={16} color="#0055c9" />}
            onPress={() => handleExportCSV('DHKTPM16A')}
            className="mt-2"
          />
        </Card>

        <Card className="p-4 mb-3.5">
          <View className="flex-row items-center justify-between mb-2">
            <View>
              <Text className="text-base font-bold text-figma-navy">DHCNTT17B</Text>
              <Text className="text-xs text-figma-muted">Kiến trúc phần mềm • 50 SV</Text>
            </View>
            <Text className="text-sm font-bold text-emerald-600">88% có mặt</Text>
          </View>
          <Button
            title="Xuất file CSV báo cáo"
            variant="outline"
            size="sm"
            loading={exporting}
            icon={<Ionicons name="share-outline" size={16} color="#0055c9" />}
            onPress={() => handleExportCSV('DHCNTT17B')}
            className="mt-2"
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
