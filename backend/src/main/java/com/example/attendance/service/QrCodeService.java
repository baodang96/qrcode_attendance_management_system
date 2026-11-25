package com.example.attendance.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Map;

/**
 * Dịch vụ tạo hình ảnh mã QR định dạng PNG từ chuỗi văn bản đầu vào bằng thư viện Google ZXing.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class QrCodeService {

    // Kích thước chiều rộng và chiều cao mặc định (tính bằng pixel) của ảnh mã QR khi không chỉ định kích thước
    private static final int DEFAULT_SIZE = 300;

    /**
     * Sinh dữ liệu hình ảnh mã QR định dạng PNG dưới dạng mảng byte theo nội dung văn bản và kích thước tùy chỉnh.
     * Cách hoạt động:
     * 1. Khởi tạo bộ ghi QRCodeWriter của ZXing và thiết lập cấu hình lề (MARGIN = 1) cùng bảng mã UTF-8.
     * 2. Mã hóa chuỗi văn bản text thành ma trận điểm ảnh hai chiều (BitMatrix) kích thước size x size.
     * 3. Ghi ma trận điểm ảnh ra luồng bộ nhớ đệm ByteArrayOutputStream ở định dạng PNG và trả về mảng byte kết quả.
     *
     * @param text Chuỗi nội dung cần mã hóa vào bên trong mã QR
     * @param size Chiều rộng và chiều cao của ảnh mã QR tính bằng pixel
     * @return Mảng byte chứa dữ liệu ảnh PNG của mã QR
     * Tác giả: baodang96
     * @author baodang96
     */
    public byte[] generateQrCodeImage(String text, int size) {
        try {
            // Đối tượng bộ ghi của thư viện ZXing dùng để mã hóa dữ liệu văn bản sang cấu trúc mã QR
            QRCodeWriter writer = new QRCodeWriter();
            // Bản đồ các tham số cấu hình cho quá trình tạo mã QR (độ rộng lề trắng và bảng mã ký tự UTF-8)
            Map<EncodeHintType, Object> hints = Map.of(
                    EncodeHintType.MARGIN, 1,
                    EncodeHintType.CHARACTER_SET, "UTF-8"
            );
            // Ma trận bit biểu diễn các ô đen trắng của mã QR sau khi mã hóa chuỗi văn bản
            BitMatrix bitMatrix = writer.encode(text, BarcodeFormat.QR_CODE, size, size, hints);

            // Luồng xuất mảng byte trong bộ nhớ dùng để hứng dữ liệu ảnh PNG được kết xuất từ ma trận bit
            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", outputStream);
            return outputStream.toByteArray();
        } catch (WriterException | IOException e) {
            throw new RuntimeException("Failed to generate QR code", e);
        }
    }

    /**
     * Phương thức nạp chồng sinh ảnh mã QR định dạng PNG với kích thước mặc định (300x300 pixel).
     * Cách hoạt động: Gọi lại phương thức generateQrCodeImage(String, int) với hằng số kích thước DEFAULT_SIZE.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public byte[] generateQrCodeImage(String text) {
        return generateQrCodeImage(text, DEFAULT_SIZE);
    }
}
