package com.example.attendance.util;

/**
 * Lớp tiện ích tĩnh hỗ trợ tính toán khoảng cách địa lý GPS trên bề mặt Trái Đất bằng công thức Haversine.
 * Phục vụ kiểm tra vị trí thiết bị của sinh viên khi quét mã QR có nằm trong bán kính phòng học cho phép hay không (đơn vị: mét).
 *
 * @author baodang96
 */
public final class GeoUtils {

    // Hằng số bán kính trung bình của Trái Đất tính theo đơn vị mét (6.371.000 mét) dùng trong công thức Haversine
    private static final double EARTH_RADIUS_METERS = 6_371_000.0;

    /**
     * Hàm khởi tạo private nhằm ngăn chặn việc khởi tạo đối tượng trực tiếp từ lớp tiện ích tĩnh GeoUtils.
     *
     * @author baodang96
     */
    private GeoUtils() {}

    /**
     * Tính khoảng cách đường tròn lớn (great-circle distance) giữa hai tọa độ GPS trên bề mặt Trái Đất theo công thức Haversine.
     * Cách hoạt động:
     * 1. Đổi độ lệch vĩ độ (lat2 - lat1) và độ lệch kinh độ (lon2 - lon1) từ đơn vị độ sang radian.
     * 2. Tính đại lượng trung gian a dựa trên bình phương sin của nửa góc lệch và tích cosin hai vĩ độ.
     * 3. Tính góc tâm c (radian) thông qua hàm atan2, sau đó nhân với bán kính Trái Đất EARTH_RADIUS_METERS để ra khoảng cách mét.
     *
     * @param lat1 Vĩ độ của điểm thứ nhất tính bằng độ (degrees)
     * @param lon1 Kinh độ của điểm thứ nhất tính bằng độ (degrees)
     * @param lat2 Vĩ độ của điểm thứ hai tính bằng độ (degrees)
     * @param lon2 Kinh độ của điểm thứ hai tính bằng độ (degrees)
     * @return Khoảng cách thực tế trên mặt cầu giữa hai điểm tính bằng mét (meters)
     * @author baodang96
     */
    public static double haversineDistance(
            double lat1, double lon1,
            double lat2, double lon2) {

        // Độ chênh lệch vĩ độ giữa điểm thứ hai và điểm thứ nhất sau khi quy đổi sang đơn vị radian
        double dLat = Math.toRadians(lat2 - lat1);
        // Độ chênh lệch kinh độ giữa điểm thứ hai và điểm thứ nhất sau khi quy đổi sang đơn vị radian
        double dLon = Math.toRadians(lon2 - lon1);

        // Giá trị bình phương một nửa độ dài dây cung nối hai điểm trên mặt cầu đơn vị theo công thức Haversine
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                 + Math.cos(Math.toRadians(lat1))
                 * Math.cos(Math.toRadians(lat2))
                 * Math.sin(dLon / 2) * Math.sin(dLon / 2);

        // Khoảng cách góc ở tâm (tính bằng radian) giữa hai tọa độ trên mặt cầu
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return EARTH_RADIUS_METERS * c;
    }

    /**
     * Kiểm tra tọa độ GPS hiện tại của thiết bị sinh viên có nằm trong phạm vi bán kính cho phép quanh vị trí buổi học hay không.
     * Gọi hàm haversineDistance để tính khoảng cách mét giữa tâm phiên học và vị trí sinh viên,
     * sau đó so sánh nhỏ hơn hoặc bằng bán kính tối đa cho phép (maxRadiusMeters).
     *
     * @param sessionLat      Vĩ độ tâm của phòng học / phiên điểm danh do giảng viên thiết lập
     * @param sessionLon      Kinh độ tâm của phòng học / phiên điểm danh do giảng viên thiết lập
     * @param studentLat      Vĩ độ hiện tại thu được từ thiết bị của sinh viên
     * @param studentLon      Kinh độ hiện tại thu được từ thiết bị của sinh viên
     * @param maxRadiusMeters Bán kính khoảng cách tối đa cho phép điểm danh hợp lệ (tính bằng mét)
     * @return true nếu khoảng cách của sinh viên nhỏ hơn hoặc bằng bán kính cho phép, ngược lại trả về false
     * @author baodang96
     */
    public static boolean isWithinRadius(
            double sessionLat, double sessionLon,
            double studentLat, double studentLon,
            double maxRadiusMeters) {
        // Khoảng cách thực tế (tính bằng mét) từ vị trí thiết bị của sinh viên tới tọa độ tâm của buổi học
        double distance = haversineDistance(sessionLat, sessionLon, studentLat, studentLon);
        return distance <= maxRadiusMeters;
    }
}
