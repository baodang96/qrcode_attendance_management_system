import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';

/**
 * Component trang Quét Mã QR Điểm Danh dành cho sinh viên (ScanPage).
 * Cách thức hoạt động:
 * - Cung cấp giao diện quét mã QR trực tiếp bằng camera thiết bị thông qua thư viện `Html5Qrcode`,
 *   hỗ trợ chuyển đổi giữa camera sau (`environment`) và camera trước (`user`).
 * - Tự động nhận diện tham số `token` trên URL (khi sinh viên quét bằng ứng dụng camera mặc định của điện thoại)
 *   để gửi yêu cầu điểm danh ngay lập tức.
 * - Cung cấp phương thức dự phòng nhập mã PIN 6 chữ số hiển thị trên màn hình máy chiếu của giảng viên
 *   với cơ chế tự động chuyển ô nhập liệu.
 * - Khi gửi điểm danh, tự động thu thập tọa độ GPS hiện tại của thiết bị và mã định danh trình duyệt (`webDeviceId`)
 *   lưu trong `localStorage` để gửi lên backend xác thực vị trí và chống điểm danh hộ.
 *
 * @author baodang96
 */
export default function ScanPage() {
  // Đối tượng đọc các tham số truy vấn (query params) trên URL hiện tại, dùng để lấy mã token QR nếu có
  const [searchParams] = useSearchParams();
  // State lưu chuỗi mã token QR thu được từ việc quét camera hoặc đọc từ tham số URL
  const [qrToken, setQrToken] = useState('');
  // State lưu mảng 6 chữ số của mã PIN điểm danh dự phòng tương ứng với 6 ô nhập liệu
  const [pinDigits, setPinDigits] = useState(['', '', '', '', '', '']);
  // State lưu thông tin kết quả điểm danh thành công trả về từ máy chủ
  const [result, setResult] = useState<AttendanceResponse | null>(null);
  // State lưu thông báo lỗi hiển thị cho người dùng khi mở camera hoặc xác thực điểm danh thất bại
  const [error, setError] = useState('');
  // State cờ đánh dấu trạng thái đang gửi yêu cầu xác thực điểm danh lên máy chủ
  const [submitting, setSubmitting] = useState(false);
  // State cờ đánh dấu trạng thái camera đang bật và thực hiện dò tìm mã QR
  const [scanning, setScanning] = useState(false);
  // State lưu chế độ hướng camera hiện tại ('environment': camera sau, 'user': camera trước)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  // Ref lưu trữ thực thể bộ quét Html5Qrcode hiện hành để điều khiển dừng/xóa tài nguyên camera
  const scannerRef = useRef<Html5Qrcode | null>(null);
  // Ref lưu mảng tham chiếu tới 6 phần tử DOM input của mã PIN để điều khiển tự động chuyển focus
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  /**
   * Hàm bất đồng bộ dùng để dừng luồng camera đang chạy và dọn dẹp giao diện vùng đọc QR.
   * Cách thức hoạt động:
   * - Kiểm tra nếu `scannerRef.current` tồn tại và đang quét (`isScanning`) thì gọi `stop()`, sau đó `clear()` và đặt lại ref về `null`.
   * - Truy cập phần tử DOM `#qr-reader` để xóa toàn bộ HTML con và thuộc tính `style` inline do thư viện sinh ra nhằm tránh vỡ bố cục.
   * - Cập nhật state `scanning` về `false`.
   * Tác giả: baodang96
   */
  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch (err) {
        console.warn('Lỗi khi dừng camera:', err);
      }
      scannerRef.current = null;
    }
    // Dọn dẹp DOM và inline style của html5-qrcode để tránh xung đột layout flexbox
    // Biến cục bộ tham chiếu tới phần tử DOM chứa khung hiển thị camera quét mã QR
    const qrElement = document.getElementById('qr-reader');
    if (qrElement) {
      qrElement.innerHTML = '';
      qrElement.removeAttribute('style');
    }
    setScanning(false);
  };

  /**
   * Hook useEffect đăng ký hàm dọn dẹp (cleanup) khi người dùng rời khỏi trang (component unmount).
   * Cách thức hoạt động:
   * - Trả về callback gọi `stopCamera()` để đảm bảo giải phóng phần cứng camera ngay khi thoát khỏi component.
   * Tác giả: baodang96
   */
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  /**
   * Hook useEffect theo dõi tham số truy vấn trên URL (`searchParams`) để tự động điểm danh bằng liên kết QR.
   * Cách thức hoạt động:
   * - Trích xuất giá trị `token` từ URL query string.
   * - Nếu có `urlToken` và hiện chưa có kết quả (`!result`) cũng như chưa đang gửi yêu cầu (`!submitting`),
   *   cập nhật state `qrToken` và gọi `handleSubmit(urlToken)` để xác thực điểm danh tự động.
   * Tác giả: baodang96
   */
  useEffect(() => {
    // Biến cục bộ lưu giá trị mã token, slot và chữ ký động lấy từ tham số trên thanh địa chỉ URL
    const urlToken = searchParams.get('token');
    const urlSlot = searchParams.get('slot');
    const urlSig = searchParams.get('sig');
    if (urlToken && !result && !submitting) {
      const signedPayload =
        urlSlot && urlSig
          ? `token=${urlToken}&slot=${urlSlot}&sig=${urlSig}`
          : urlToken;
      setQrToken(signedPayload);
      handleSubmit(signedPayload);
    }
  }, [searchParams]);

  /**
   * Hàm bất đồng bộ khởi tạo và bật camera để quét mã QR trực tiếp trên trình duyệt.
   * Cách thức hoạt động:
   * - Nhận tham số `mode` ('environment' hoặc 'user', mặc định lấy từ state `facingMode`).
   * - Xóa thông báo lỗi và kết quả điểm danh cũ, dừng phiên quét trước đó nếu còn đang chạy, rồi bật cờ `scanning`.
   * - Khởi tạo đối tượng `Html5Qrcode('qr-reader')` và gọi `scanner.start` với tốc độ 15 FPS và vùng quét 250x250.
   * - Khi giải mã thành công mã QR (`decodedText`): kích hoạt rung phản hồi trên thiết bị di động (nếu hỗ trợ),
   *   tắt camera, lưu `qrToken` và gọi `handleSubmit(decodedText)`.
   * - Nếu xảy ra lỗi (chưa cấp quyền camera hoặc thiết bị không có camera): đặt lại state/ref, dọn dẹp DOM `#qr-reader`
   *   và hiển thị thông báo hướng dẫn người dùng cấp quyền hoặc dùng mã PIN dự phòng.
   * Tác giả: baodang96
   */
  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setError('');
    setResult(null);

    // Dừng camera cũ nếu đang chạy
    if (scannerRef.current?.isScanning) {
      try {
        await scannerRef.current.stop();
      } catch {}
    }

    setScanning(true);

    try {
      // Biến cục bộ khởi tạo thực thể bộ quét mã QR gắn vào phần tử DOM có id 'qr-reader'
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: mode },
        {
          fps: 15,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        // Hàm callback được gọi tự động khi camera nhận diện và giải mã thành công chuỗi nội dung mã QR (Tác giả: baodang96)
        (decodedText: string) => {
          // Rung nhẹ nếu thiết bị hỗ trợ
          if (navigator.vibrate) {
            navigator.vibrate(100);
          }

          // Dừng camera và tiến hành điểm danh
          stopCamera();
          setQrToken(decodedText);
          handleSubmit(decodedText);
        },
        // Hàm callback nhận thông báo lỗi trên từng khung hình chưa tìm thấy mã QR (bỏ qua không xử lý) (Tác giả: baodang96)
        () => {
          // Bỏ qua các frame chưa tìm thấy mã QR
        }
      );
    } catch (err: any) {
      setScanning(false);
      scannerRef.current = null;
      // Biến cục bộ tham chiếu tới phần tử DOM '#qr-reader' để dọn sạch nội dung khi mở camera thất bại
      const qrElement = document.getElementById('qr-reader');
      if (qrElement) {
        qrElement.innerHTML = '';
        qrElement.removeAttribute('style');
      }
      console.error('Lỗi khởi tạo camera:', err);
      setError(
        err?.message ||
        'Không thể mở camera. Vui lòng cấp quyền camera cho trang web trên trình duyệt hoặc sử dụng mã PIN 6 số dự phòng bên dưới.'
      );
    }
  };

  /**
   * Hàm bất đồng bộ chuyển đổi luân phiên giữa camera trước và camera sau của thiết bị.
   * Cách thức hoạt động:
   * - Xác định chế độ camera tiếp theo (`nextMode`) ngược với `facingMode` hiện tại và cập nhật vào state.
   * - Gọi `stopCamera()` để giải phóng hoàn toàn luồng camera đang chạy.
   * - Đặt hẹn giờ 250ms rồi gọi `startCamera(nextMode)` để mở lại camera với hướng mới mượt mà trên thiết bị di động.
   * Tác giả: baodang96
   */
  const toggleCameraFacing = async () => {
    // Biến cục bộ xác định hướng camera kế tiếp ('user' nếu đang là 'environment' và ngược lại)
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    await stopCamera();
    setTimeout(() => {
      startCamera(nextMode);
    }, 250);
  };

  /**
   * Hàm xử lý sự kiện khi người dùng nhập hoặc thay đổi ký tự tại một ô của mã PIN 6 số dự phòng.
   * Cách thức hoạt động:
   * - Nhận chỉ số vị trí ô `index` (0..5) và chuỗi giá trị vừa nhập `value`.
   * - Nếu người dùng dán/nhập nhiều hơn 1 ký tự thì chỉ cắt lấy ký tự cuối cùng, sau đó cập nhật vào mảng `pinDigits`.
   * - Nếu ô vừa được điền ký tự và chưa phải ô cuối cùng (`index < 5`), tự động chuyển con trỏ (focus) sang ô kế tiếp.
   * Tác giả: baodang96
   */
  const handlePinChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    // Biến cục bộ tạo bản sao mảng 6 chữ số PIN hiện tại để cập nhật chữ số mới tại vị trí index
    const newDigits = [...pinDigits];
    newDigits[index] = value;
    setPinDigits(newDigits);

    if (value && index < 5) {
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  /**
   * Hàm xử lý sự kiện nhấn phím trên từng ô nhập mã PIN để hỗ trợ xóa lùi mượt mà.
   * Cách thức hoạt động:
   * - Nhận chỉ số ô hiện tại `index` và đối tượng sự kiện bàn phím `e`.
   * - Nếu người dùng nhấn phím `Backspace` trong khi ô hiện tại đang rỗng và `index > 0`,
   *   tự động lùi con trỏ (focus) về ô liền trước (`index - 1`).
   * Tác giả: baodang96
   */
  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    }
  };

  /**
   * Hàm bất đồng bộ thực hiện thu thập thông tin xác thực và gửi yêu cầu điểm danh lên máy chủ.
   * Cách thức hoạt động:
   * - Nhận tham số tùy chọn `token` (từ camera/URL); nếu không có thì dùng state `qrToken` hoặc ghép 6 chữ số PIN theo mẫu `PIN_xxxxxx`.
   * - Làm sạch chuỗi token nếu nội dung quét được là một URL chứa `token=...` hoặc có phần neo `#`.
   * - Kiểm tra nếu chuỗi token trống thì báo lỗi yêu cầu quét QR hoặc nhập đủ 6 số PIN.
   * - Bật cờ `submitting`, tự động yêu cầu tọa độ GPS độ chính xác cao từ trình duyệt (timeout 6000ms).
   * - Đọc hoặc khởi tạo mới mã định danh trình duyệt `webDeviceId` trong `localStorage` (`attendance_device_id`).
   * - Gọi `attendanceService.submitAttendance(tokenToUse, lat, lon, webDeviceId)` để ghi nhận điểm danh;
   *   lưu phản hồi vào `result` nếu thành công hoặc cập nhật thông báo `error` nếu thất bại, sau đó tắt `submitting`.
   * Tác giả: baodang96
   */
  const handleSubmit = async (token?: string) => {
    // Biến cục bộ lưu chuỗi token sẽ dùng để gửi xác thực (ưu tiên tham số truyền vào, sau đó đến state qrToken)
    let tokenToUse = token || qrToken;

    // Biến cục bộ ghép mảng 6 ô số PIN thành một chuỗi liền mạch
    const fullPin = pinDigits.join('');
    if (!tokenToUse && fullPin.length === 6) {
      tokenToUse = `PIN_${fullPin}`;
    }

    if (tokenToUse.includes('#')) {
      tokenToUse = tokenToUse.split('#')[0];
    }
    if (tokenToUse.includes('token=')) {
      // Giữ lại đầy đủ token, slot và sig (chữ ký HMAC động) khi quét từ URL hoặc query string
      const queryStr = tokenToUse.includes('?') ? tokenToUse.split('?')[1] : tokenToUse;
      const tokenMatch = queryStr.match(/(?:^|&)token=([^&]+)/);
      const slotMatch = queryStr.match(/(?:^|&)slot=([^&]+)/);
      const sigMatch = queryStr.match(/(?:^|&)sig=([^&]+)/);
      if (tokenMatch) {
        tokenToUse =
          slotMatch && sigMatch
            ? `token=${tokenMatch[1]}&slot=${slotMatch[1]}&sig=${sigMatch[1]}`
            : tokenMatch[1];
      }
    }

    if (!tokenToUse.trim()) {
      setError('Vui lòng quét mã QR hoặc nhập đầy đủ 6 số PIN dự phòng');
      return;
    }

    setSubmitting(true);
    setError('');
    setResult(null);

    // 🗺️ Tự động lấy tọa độ GPS của thiết bị nếu được cấp quyền
    // Biến cục bộ lưu vĩ độ (latitude) hiện tại của thiết bị sinh viên
    let lat: number | undefined;
    // Biến cục bộ lưu kinh độ (longitude) hiện tại của thiết bị sinh viên
    let lon: number | undefined;
    try {
      // Biến cục bộ lưu đối tượng vị trí địa lý thu được từ Geolocation API của trình duyệt
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 6000,
        });
      });
      lat = pos.coords.latitude;
      lon = pos.coords.longitude;
    } catch {
      // GPS không khả dụng hoặc bị từ chối cấp quyền
    }

    // 📱 Lấy hoặc khởi tạo Device ID của trình duyệt
    // Biến cục bộ lưu mã định danh thiết bị web gửi kèm yêu cầu để kiểm soát thiết bị điểm danh
    let webDeviceId: string | undefined;
    try {
      // Biến cục bộ đọc mã định danh thiết bị đã được lưu trữ trước đó trong localStorage
      let saved = localStorage.getItem('attendance_device_id');
      if (!saved) {
        // Biến cục bộ sinh chuỗi định danh ngẫu nhiên UUID khi trình duyệt chưa từng lưu mã thiết bị
        const rawUuid = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now();
        saved = 'WEB-' + rawUuid;
        localStorage.setItem('attendance_device_id', saved);
      }
      webDeviceId = saved;
    } catch {}

    try {
      // Biến cục bộ lưu kết quả phản hồi điểm danh từ API máy chủ
      const response = await attendanceService.submitAttendance(tokenToUse, lat, lon, webDeviceId);
      setResult(response);
    } catch (err: any) {
      // Biến cục bộ trích xuất thông báo lỗi từ phản hồi API hoặc dùng câu thông báo mặc định
      const msg =
        err.response?.data?.message ||
        'Không thể điểm danh. Mã QR có thể đã hết hạn hoặc bạn nằm ngoài bán kính GPS';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container animate-fade-in max-w-xl mx-auto space-y-6">
      {/* Title */}
      <div className="text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e5eeff] border border-[#adc8f5] text-xs font-bold text-[#0055c9] uppercase tracking-widest mb-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-pulse" />
          IUH Smart Campus · GPS Định Vị Bật
        </div>
        <h1 className="page-title">Quét Mã QR Điểm Danh</h1>
        <p className="text-[#43474e] text-sm mt-1 font-medium">
          Hướng camera về phía máy chiếu của giảng viên để ghi nhận điểm danh
        </p>
      </div>

      {/* Success Result Modal/Card */}
      {result && (
        <div className="glass-card p-6 border-2 border-[#10b981] bg-[#d1fae5]/30 shadow-xl animate-slide-up space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#10b981]/30">
            <span className="text-[10px] font-black uppercase tracking-widest bg-[#10b981] text-white px-2.5 py-0.5 rounded-full">
              XÁC THỰC THÀNH CÔNG
            </span>
            <span className="text-xs text-[#065f46] font-bold">Server Synced</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#10b981] flex items-center justify-center text-white shadow-lg flex-shrink-0">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-black text-[#022448]">ĐIỂM DANH THÀNH CÔNG!</h2>
              <p className="text-xs text-[#43474e] font-medium">{result.message || 'Hệ thống đã ghi nhận chuyên cần của bạn'}</p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-iuh-100 text-xs space-y-2 font-medium">
            <div className="flex justify-between">
              <span className="text-[#43474e]">Sinh viên:</span>
              <span className="font-bold text-[#022448]">{result.studentName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#43474e]">MSSV:</span>
              <span className="font-bold text-[#0055c9]">{result.studentId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#43474e]">Trạng thái:</span>
              <span className="font-bold text-[#065f46] bg-emerald-100 px-2 py-0.5 rounded">Có mặt</span>
            </div>
            {result.distanceMeters != null && (
              <div className="flex justify-between pt-1 border-t border-iuh-100">
                <span className="text-[#43474e]">Khoảng cách GPS:</span>
                <span className="font-mono text-[#065f46] font-bold">~{Math.round(result.distanceMeters)} mét (Hợp lệ)</span>
              </div>
            )}
            <div className="flex justify-between pt-1 border-t border-iuh-100">
              <span className="text-[#43474e]">Thời gian chốt:</span>
              <span className="font-mono text-[#065f46] font-bold">
                {result.scannedAt ? new Date(result.scannedAt).toLocaleString('vi-VN') : '—'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Error Card */}
      {error && (
        <div className="bg-[#ffdad6] border border-[#ba1a1a]/30 rounded-2xl p-4 text-[#ba1a1a] text-sm flex items-start gap-3 animate-slide-up">
          <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="font-bold">Không thể điểm danh</p>
            <p className="text-xs mt-0.5 font-medium">{error}</p>
          </div>
        </div>
      )}

      {/* Camera Finder Panel */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between text-xs font-bold text-[#022448] uppercase tracking-wider">
          <span className="flex items-center gap-1.5">
            <svg className="w-4 h-4 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            </svg>
            CAMERA ĐIỂM DANH TRỰC TIẾP
          </span>
          {scanning && (
            <span className="text-[#065f46] font-mono text-[11px] flex items-center gap-1 font-bold animate-pulse">
              <span className="w-2 h-2 rounded-full bg-[#10b981]" />
              Đang dò mã...
            </span>
          )}
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-[#022448] min-h-[320px] flex items-center justify-center">
          {/* Vùng bọc camera: luôn giữ position: absolute độc lập với việc Html5Qrcode can thiệp inline style */}
          <div
            className={`absolute inset-0 w-full h-full overflow-hidden rounded-2xl ${scanning ? 'block z-0' : 'hidden pointer-events-none'}`}
            style={{ display: scanning ? 'block' : 'none', minHeight: '320px' }}
          >
            <div id="qr-reader" className={`w-full h-full ${!scanning ? 'hidden' : ''}`} />
          </div>

          {scanning && (
            <>
              {/* Lớp khung viền ngắm quét QR */}
              <div className="absolute inset-8 pointer-events-none border-2 border-white/50 rounded-2xl flex flex-col justify-between p-2 shadow-[0_0_50px_rgba(0,85,201,0.5)] z-10">
                <div className="flex justify-between">
                  <div className="w-6 h-6 border-t-4 border-l-4 border-[#0055c9] rounded-tl-lg" />
                  <div className="w-6 h-6 border-t-4 border-r-4 border-[#0055c9] rounded-tr-lg" />
                </div>
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-[#0055c9] to-transparent shadow-[0_0_15px_#0055c9] animate-scan-line relative" />
                <div className="flex justify-between">
                  <div className="w-6 h-6 border-b-4 border-l-4 border-[#0055c9] rounded-bl-lg" />
                  <div className="w-6 h-6 border-b-4 border-r-4 border-[#0055c9] rounded-br-lg" />
                </div>
              </div>

              {/* Nút điều khiển camera */}
              <div className="absolute bottom-3 inset-x-3 flex items-center justify-between z-20">
                <button
                  type="button"
                  onClick={toggleCameraFacing}
                  className="bg-white/90 backdrop-blur text-xs px-3.5 py-2 rounded-xl text-[#022448] font-bold border border-white shadow-lg active:scale-95 transition-all"
                >
                  🔄 Đổi Camera
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="bg-[#ba1a1a] text-xs px-3.5 py-2 rounded-xl text-white font-bold shadow-lg active:scale-95 transition-all"
                >
                  ✕ Tắt Camera
                </button>
              </div>
            </>
          )}

          {!scanning && (
            <button
              onClick={() => startCamera()}
              className="relative z-10 w-full min-h-[320px] flex flex-col items-center justify-center p-8 text-center hover:bg-[#07182e]/80 transition-colors group text-white cursor-pointer"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#0055c9] flex items-center justify-center text-white mb-3 group-hover:scale-110 transition-transform shadow-lg">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <p className="text-sm font-bold text-white text-center">Chạm để mở camera quét mã</p>
              <p className="text-xs text-slate-300 mt-1 max-w-xs font-medium text-center">
                Tự động nhận diện QR động chiếu trên màn hình lớp học và kiểm tra GPS
              </p>
            </button>
          )}
        </div>

        <div className="p-3.5 bg-[#f0f4fc] rounded-xl border border-iuh-200 text-xs text-[#43474e] flex items-start gap-2.5 font-medium">
          <svg className="w-4 h-4 text-[#0055c9] flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>
            Hướng camera về phía màn hình máy chiếu của giảng viên. Đảm bảo mã QR nằm gọn trong 4 góc viền sáng. Hệ thống sẽ tự động xác minh GPS vị trí lớp học.
          </p>
        </div>
      </div>

      {/* Backup PIN Entry */}
      <div className="glass-card p-5 space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#022448] flex items-center gap-1.5">
              Dự phòng: Nhập mã PIN lớp học
            </h3>
            <span className="text-[10px] font-extrabold text-[#b45309] bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
              Dành cho lỗi camera
            </span>
          </div>
          <p className="text-xs text-[#43474e] mt-1 font-medium">
            Nếu camera mờ hoặc lỗi kết nối, nhập 6 số PIN hiển thị góc dưới màn hình chiếu giảng viên.
          </p>
        </div>

        {/* 6 Digit Inputs */}
        <div className="flex justify-between gap-2">
          {pinDigits.map((digit, idx) => (
            <input
              key={idx}
              ref={el => pinInputRefs.current[idx] = el}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={e => handlePinChange(idx, e.target.value)}
              onKeyDown={e => handlePinKeyDown(idx, e)}
              className="w-12 h-14 sm:w-14 sm:h-16 text-center text-xl font-black text-[#0055c9] bg-[#f0f4fc] border border-iuh-200 rounded-xl focus:border-[#0055c9] focus:ring-2 focus:ring-iuh-500/40 focus:outline-none transition-all font-mono"
            />
          ))}
        </div>

        <button
          onClick={() => handleSubmit()}
          disabled={submitting}
          className="btn-accent w-full py-3 text-sm font-bold flex items-center justify-center gap-2"
        >
          {submitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          )}
          {submitting ? 'Đang Xác Thực...' : 'Xác Nhận Mã PIN'}
        </button>
      </div>
    </div>
  );
}
