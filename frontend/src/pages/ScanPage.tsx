import { useState, useRef, useEffect } from 'react';
import { attendanceService, AttendanceResponse } from '../services/attendanceService';

export default function ScanPage() {
  const [qrToken, setQrToken] = useState('');
  const [result, setResult] = useState<AttendanceResponse | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number>(0);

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

  const startCamera = async () => {
    setError('');
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setScanning(true);
      scanLoop();
    } catch (err) {
      setError('Camera access denied. Please use manual entry instead.');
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

    // Use BarcodeDetector API if available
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
      // Fallback: keep scanning but BarcodeDetector not supported
      animationRef.current = requestAnimationFrame(scanLoop);
    }
  };

  const handleSubmit = async (token?: string) => {
    const tokenToUse = token || qrToken;
    if (!tokenToUse.trim()) return;
    setSubmitting(true);
    setError('');
    setResult(null);

    try {
      const response = await attendanceService.submitAttendance(tokenToUse);
      setResult(response);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to submit attendance';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container animate-fade-in">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-8">
          <h1 className="page-title">Scan QR Code</h1>
          <p className="text-surface-400 mt-2">Scan or enter the QR code to submit attendance</p>
        </div>

        {/* Success Result */}
        {result && (
          <div className="glass-card p-8 text-center mb-6 animate-slide-up border border-accent-500/30">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-accent-500/20 flex items-center justify-center">
              <svg className="w-8 h-8 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-accent-400 mb-2">Attendance Recorded!</h2>
            <p className="text-surface-300">{result.message}</p>
            <p className="text-surface-500 text-sm mt-2">
              {new Date(result.scannedAt).toLocaleString()}
            </p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-6 py-4 text-red-400 mb-6 animate-slide-up">
            <div className="flex items-center gap-3">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          </div>
        )}

        {/* Camera Scanner */}
        <div className="glass-card p-6 mb-6">
          <div className="relative mb-4">
            {scanning ? (
              <div className="relative">
                <video ref={videoRef} className="w-full rounded-xl" autoPlay muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute inset-0 border-2 border-primary-500/50 rounded-xl pointer-events-none">
                  <div className="absolute inset-8 border-2 border-primary-400/50 rounded-lg" />
                </div>
                <button onClick={stopCamera} className="absolute top-3 right-3 btn-danger text-xs py-1.5 px-3">
                  Stop
                </button>
              </div>
            ) : (
              <button
                onClick={startCamera}
                className="w-full aspect-video rounded-xl border-2 border-dashed border-white/10 flex flex-col items-center justify-center gap-3 hover:border-primary-500/50 hover:bg-white/5 transition-all"
              >
                <svg className="w-12 h-12 text-surface-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span className="text-surface-400 font-medium">Tap to open camera</span>
              </button>
            )}
          </div>
        </div>

        {/* Manual Entry */}
        <div className="glass-card p-6">
          <h3 className="text-sm font-medium text-surface-400 mb-3">Or enter code manually</h3>
          <div className="flex gap-3">
            <input
              type="text"
              value={qrToken}
              onChange={(e) => setQrToken(e.target.value)}
              placeholder="Paste QR token here..."
              className="input-field flex-1"
            />
            <button
              onClick={() => handleSubmit()}
              disabled={submitting || !qrToken.trim()}
              className="btn-accent whitespace-nowrap"
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
