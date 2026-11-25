// Định nghĩa kiểu dữ liệu đầu vào (props) cho thẻ hiển thị chỉ số thống kê tổng quan
interface StatsCardProps {
  // Nhãn mô tả tên chỉ số thống kê (ví dụ: Tổng số lớp, Sinh viên có mặt)
  label: string;
  // Giá trị số liệu thống kê hiển thị nổi bật trên thẻ (dạng chuỗi hoặc số)
  value: string | number;
  // Biểu tượng minh họa hiển thị ở góc phải của thẻ thống kê
  icon: React.ReactNode;
  // Chuỗi mô tả xu hướng tăng/giảm so với kỳ trước (tùy chọn)
  trend?: string;
  // Cờ xác định chiều hướng tích cực (true -> mũi tên lên màu xanh) hay tiêu cực (false -> mũi tên xuống màu đỏ)
  trendUp?: boolean;
  // Tông màu chủ đạo của thẻ thống kê (mặc định là 'primary')
  color?: 'primary' | 'accent' | 'warning' | 'danger';
}

// Bảng ánh xạ tông màu sang các lớp CSS Tailwind tạo nền chuyển sắc (gradient) và màu đường viền cho thẻ
const colorMap = {
  primary: 'from-primary-500/20 to-primary-600/20 border-primary-500/20',
  accent: 'from-accent-500/20 to-accent-600/20 border-accent-500/20',
  warning: 'from-yellow-500/20 to-yellow-600/20 border-yellow-500/20',
  danger: 'from-red-500/20 to-red-600/20 border-red-500/20',
};

// Bảng ánh xạ tông màu sang lớp CSS Tailwind quy định màu sắc của biểu tượng (icon) trên thẻ
const iconColorMap = {
  primary: 'text-primary-400',
  accent: 'text-accent-400',
  warning: 'text-yellow-400',
  danger: 'text-red-400',
};

/**
 * Component hiển thị thẻ thống kê số liệu trực quan kèm biểu tượng và chỉ báo xu hướng tăng/giảm.
 * Cách hoạt động:
 * - Nhận vào nhãn `label`, giá trị `value`, biểu tượng `icon`, thông tin xu hướng `trend`/`trendUp` và tông màu `color` (mặc định `'primary'`).
 * - Tra cứu lớp CSS nền/viền từ `colorMap` và màu biểu tượng từ `iconColorMap` theo tham số `color`.
 * - Kết xuất khung thẻ bo góc có hiệu ứng phóng nhẹ khi di chuột, hiển thị đầy đủ số liệu và dòng xu hướng (nếu `trend` được truyền vào).
 *
 * @author baodang96
 */
export default function StatsCard({ label, value, icon, trend, trendUp, color = 'primary' }: StatsCardProps) {
  return (
    <div className={`bg-gradient-to-br ${colorMap[color]} border rounded-2xl p-6 hover:scale-[1.02] transition-all duration-300`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-surface-400 text-sm font-medium">{label}</p>
          <p className="text-3xl font-bold text-white mt-2">{value}</p>
          {trend && (
            <p className={`text-sm mt-2 font-medium ${trendUp ? 'text-accent-400' : 'text-red-400'}`}>
              {trendUp ? '↑' : '↓'} {trend}
            </p>
          )}
        </div>
        <div className={`${iconColorMap[color]} opacity-80`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
