import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';

export default function ScanPage() {
  const [searchParams] = useSearchParams();
  const [qrToken, setQrToken] = useState('');
  const [pinDigits, setPinDigits] = useState(['', '', '', '', '', '']);
  const [result, setResult] = useState<AttendanceResponse | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number>(0);
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken && !result && !submitting) {
      setQrToken(urlToken);
      handleSubmit(urlToken);
    }
  }, [searchParams]);

  const startCamera = async () => {
    setError('');
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setScanning(true);
      scanLoop();
    } catch (err) {
      setError('Không thể truy cập camera. Vui lòng cấp quyền hoặc dùng nhập mã PIN dự phòng bên dưới.');
    }
  };

  const scanLoop = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
      animationRef.current = requestAnimationFrame(scanLoop);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    if ('BarcodeDetector' in window) {
      const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
      detector.detect(canvas).then((barcodes: any[]) => {
        if (barcodes.length > 0) {
          const value = barcodes[0].rawValue;
          stopCamera();
          setQrToken(value);
          handleSubmit(value);
        } else {
          animationRef.current = requestAnimationFrame(scanLoop);
        }
      }).catch(() => {
        animationRef.current = requestAnimationFrame(scanLoop);
      });
    } else {
      animationRef.current = requestAnimationFrame(scanLoop);
    }
  };

  const toggleCameraFacing = () => {
    stopCamera();
    setFacingMode(prev => prev === 'environment' ? 'user' : 'environment');
    setTimeout(() => startCamera(), 200);
  };

  const handlePinChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    const newDigits = [...pinDigits];
    newDigits[index] = value;
    setPinDigits(newDigits);

    if (value && index < 5) {
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (token?: string) => {
    let tokenToUse = token || qrToken;

    const fullPin = pinDigits.join('');
    if (!tokenToUse && fullPin.length === 6) {
      tokenToUse = `PIN_${fullPin}`;
    }

    if (tokenToUse.includes('token=')) {
      const match = tokenToUse.match(/token=([^&#]+)/);
      if (match) tokenToUse = match[1];
    }
    if (tokenToUse.includes('#')) {
      tokenToUse = tokenToUse.split('#')[0];
    }

    if (!tokenToUse.trim()) {
      setError('Vui lòng quét mã QR hoặc nhập đầy đủ 6 số PIN dự phòng');
      return;
    }

    setSubmitting(true);
    setError('');
    setResult(null);

    try {
      const response = await attendanceService.submitAttendance(tokenToUse);
      setResult(response);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Không thể điểm danh. Mã QR có thể đã hết hạn hoặc bạn nằm ngoài bán kính GPS';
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
        <p className="text-[#43474e] text-sm mt-1 font-medium">Hướng camera về phía máy chiếu của giảng viên để ghi nhận điểm danh</p>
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
              <p className="text-xs text-[#43474e] font-medium">Dữ liệu đã được chốt và đồng bộ lên máy chủ đào tạo IUH</p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-iuh-100 text-xs space-y-2 font-medium">
            <div className="flex justify-between">
              <span className="text-[#43474e]">Học phần:</span>
              <span className="font-bold text-[#022448]">Lập trình Ứng dụng Web nâng cao</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#43474e]">Mã LHP / Nhóm:</span>
              <span className="font-bold text-[#0055c9]">420300329101 (Nhóm 02)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#43474e]">Giảng viên phụ trách:</span>
              <span className="font-bold text-[#022448]">ThS. Nguyễn Văn Toàn</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#43474e]">Phòng học ghi nhận:</span>
              <span className="font-bold text-[#022448]">H1.02 - Nhà H (Lầu 1)</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-iuh-100">
              <span className="text-[#43474e]">Thời gian chốt:</span>
              <span className="font-mono text-[#065f46] font-bold">{result.scannedAt ? new Date(result.scannedAt).toLocaleString('vi-VN') : '—'}</span>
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

        <div className="relative overflow-hidden rounded-2xl bg-[#022448] aspect-[4/3] flex items-center justify-center">
          {scanning ? (
            <div className="relative w-full h-full">
              <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />
              <canvas ref={canvasRef} className="hidden" />

              <div className="absolute inset-8 pointer-events-none border-2 border-white/50 rounded-2xl flex flex-col justify-between p-2 shadow-[0_0_50px_rgba(0,85,201,0.5)]">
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

              <div className="absolute bottom-3 inset-x-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={toggleCameraFacing}
                  className="bg-white/80 backdrop-blur text-xs px-3 py-1.5 rounded-xl text-[#022448] font-bold border border-white"
                >
                  Đổi Camera
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="bg-[#ba1a1a] text-xs px-3 py-1.5 rounded-xl text-white font-bold"
                >
                  Tắt Camera
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={startCamera}
              className="w-full h-full flex flex-col items-center justify-center p-6 text-center hover:bg-[#07182e] transition-colors group text-white"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#0055c9] flex items-center justify-center text-white mb-3 group-hover:scale-110 transition-transform shadow-lg">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <p className="text-sm font-bold text-white">Chạm để mở camera quét mã</p>
              <p className="text-xs text-slate-300 mt-1 max-w-xs font-medium">Tự động nhận diện QR động chiếu trên màn hình lớp học và kiểm tra GPS</p>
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
              <svg className="w-4 h-4 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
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
