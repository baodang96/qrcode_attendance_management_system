import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

/**
 * Component trang Đăng Nhập Hệ Thống (IUH Smart Campus).
 * Cách hoạt động: Quản lý dữ liệu biểu mẫu đăng nhập gồm email và mật khẩu, xử lý gửi yêu cầu
 * xác thực thông qua AuthContext, hiển thị thông báo lỗi nếu thông tin không hợp lệ, điều hướng
 * người dùng về trang chủ khi thành công và cung cấp các nút đăng nhập nhanh bằng tài khoản mẫu.
 * @author baodang96
 */
export default function LoginPage() {
  // State lưu địa chỉ email tài khoản do người dùng nhập vào ô input
  const [email, setEmail] = useState('');
  // State lưu mật khẩu đăng nhập do người dùng nhập vào ô input
  const [password, setPassword] = useState('');
  // State lưu chuỗi thông báo lỗi hiển thị khi quá trình xác thực thất bại
  const [error, setError] = useState('');
  // State kiểm soát trạng thái đang gửi yêu cầu đăng nhập để vô hiệu hóa nút bấm và hiển thị biểu tượng xoay
  const [isLoading, setIsLoading] = useState(false);
  // Hàm login lấy từ AuthContext dùng để gửi thông tin xác thực lên máy chủ và lưu phiên đăng nhập
  const { login } = useAuth();
  // Hàm điều hướng của React Router dùng để chuyển trang sau khi đăng nhập thành công
  const navigate = useNavigate();

  /**
   * Hàm xử lý sự kiện khi người dùng nhấn nút gửi biểu mẫu đăng nhập.
   * Cách hoạt động: Nhận sự kiện `e` từ form, ngăn hành vi tải lại trang mặc định của trình duyệt,
   * xóa thông báo lỗi cũ, bật trạng thái `isLoading`, gọi hàm `login(email, password)` để xác thực.
   * Nếu thành công thì chuyển hướng về trang chủ `'/'`, nếu thất bại thì trích xuất thông báo lỗi từ phản hồi API
   * để hiển thị, và cuối cùng luôn tắt trạng thái `isLoading`.
   * @author baodang96
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Email hoặc mật khẩu không chính xác');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Hàm hỗ trợ đăng nhập nhanh bằng các tài khoản demo có sẵn theo từng vai trò.
   * Cách hoạt động: Nhận tham số `preset` ('admin', 'lecturer', hoặc 'student'), tra cứu thông tin
   * email và mật khẩu mẫu tương ứng từ bảng cấu hình `accounts`, cập nhật lên giao diện form,
   * sau đó tự động gọi hàm `login` và chuyển hướng về trang chủ `'/'` nếu xác thực thành công.
   * @author baodang96
   */
  const quickLogin = async (preset: string) => {
    // Bảng ánh xạ lưu thông tin email và mật khẩu mẫu ứng với từng vai trò người dùng để test nhanh
    const accounts: Record<string, { email: string; password: string }> = {
      // Tài khoản mẫu dành cho vai trò Quản trị viên hệ thống
      admin: { email: 'admin@attendance.com', password: 'admin123' },
      // Tài khoản mẫu dành cho vai trò Giảng viên
      lecturer: { email: 'lecturer@attendance.com', password: 'lecturer123' },
      // Tài khoản mẫu dành cho vai trò Sinh viên
      student: { email: 'student46@attendance.com', password: 'student123' },
    };
    // Đối tượng thông tin tài khoản demo được lấy ra theo khóa vai trò preset truyền vào
    const account = accounts[preset];
    if (account) {
      setEmail(account.email);
      setPassword(account.password);
      setError('');
      setIsLoading(true);
      try {
        await login(account.email, account.password);
        navigate('/');
      } catch (err: any) {
        setError(err.response?.data?.message || 'Đăng nhập thất bại');
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#eff4ff] relative overflow-hidden px-4">
      {/* Soft Background Blue Glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#0055c9]/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#10b981]/10 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md animate-fade-in">
        {/* Header Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#0055c9] flex items-center justify-center shadow-xl shadow-iuh-500/20">
            <svg className="w-9 h-9 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <h1 className="text-2xl font-black font-display text-[#022448] tracking-tight">IUH SMART CAMPUS</h1>
          <p className="text-[#43474e] text-sm mt-1 font-medium">Hệ thống Quản lý Điểm danh QR Trực tuyến</p>
        </div>

        {/* Card */}
        <div className="glass-card p-8 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-[#ffdad6] border border-[#ba1a1a]/30 rounded-xl px-4 py-3 text-[#ba1a1a] text-sm flex items-center gap-2 animate-slide-up">
                <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2">
                Tài khoản / Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="lecturer@attendance.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold text-[#022448] uppercase tracking-wider mb-2">
                Mật khẩu
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="••••••••"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full py-3 flex items-center justify-center gap-2 text-base font-bold font-display"
            >
              {isLoading ? (
                <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
              )}
              {isLoading ? 'Đang xác thực...' : 'Đăng Nhập Hệ Thống'}
            </button>
          </form>

          {/* Preset Buttons */}
          <div className="mt-8 pt-6 border-t border-iuh-100">
            <p className="text-slate-500 text-xs text-center font-medium mb-3">Đăng nhập nhanh demo</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickLogin('admin')}
                className="btn-secondary text-xs py-2 px-2 text-center truncate font-bold hover:border-purple-300 hover:text-purple-700"
              >
                Quản trị viên
              </button>
              <button
                type="button"
                onClick={() => quickLogin('lecturer')}
                className="btn-secondary text-xs py-2 px-2 text-center truncate font-bold hover:border-iuh-300 hover:text-iuh-600"
              >
                Giảng viên
              </button>
              <button
                type="button"
                onClick={() => quickLogin('student')}
                className="btn-secondary text-xs py-2 px-2 text-center truncate font-bold hover:border-emerald-300 hover:text-emerald-700"
              >
                Sinh viên
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
