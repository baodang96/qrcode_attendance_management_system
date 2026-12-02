/**
 * File: Navbar.tsx
 * Mô tả: Component thanh điều hướng trên cùng (Header/Navbar) của hệ thống Quản lý Điểm danh QR IUH Smart Campus.
 * Tác giả: baodang96
 */
import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import notificationService, { NotificationItem } from '../services/notificationService';
import { chatService } from '../services/chatService';

/**
 * Component thanh điều hướng chính (Navbar) hiển thị logo thương hiệu, danh sách liên kết điều hướng theo vai trò,
 * chuông thông báo kèm số lượng chưa đọc (tự động cập nhật định kỳ) và menu tài khoản người dùng.
 * Cách hoạt động: Lấy thông tin xác thực từ AuthContext, lắng nghe thay đổi đường dẫn hiện tại để tô sáng mục đang chọn,
 * tải định kỳ số lượng thông báo và tin nhắn chưa đọc mỗi 10 giây, đồng thời quản lý đóng/mở các menu thả xuống.
 * @returns Phần tử JSX biểu diễn thanh Header điều hướng của ứng dụng.
 * @author baodang96
 */
export default function Navbar() {
  // Lấy thông tin người dùng đang đăng nhập (user) và hàm xử lý đăng xuất (logout) từ ngữ cảnh xác thực AuthContext
  const { user, logout } = useAuth();
  // Biến lưu thông tin vị trí đường dẫn URL hiện tại để kiểm tra trạng thái active của các mục trên thanh điều hướng
  const location = useLocation();
  // Hàm điều hướng chương trình dùng để chuyển trang khi người dùng nhấp vào thông báo hoặc mục trong menu
  const navigate = useNavigate();

  // State quản lý trạng thái đóng/mở của menu thả xuống dành cho tài khoản cá nhân người dùng
  const [menuOpen, setMenuOpen] = useState(false);
  // State quản lý trạng thái đóng/mở của hộp thoại thả xuống hiển thị danh sách thông báo nhanh
  const [notifOpen, setNotifOpen] = useState(false);
  // State lưu trữ tổng số lượng thông báo chưa đọc của người dùng để hiển thị huy hiệu trên biểu tượng chuông
  const [unreadCount, setUnreadCount] = useState<number>(0);
  // State lưu trữ tổng số lượng tin nhắn trò chuyện chưa đọc để hiển thị huy hiệu đỏ trên mục Tin nhắn
  const [unreadMessages, setUnreadMessages] = useState<number>(0);
  // State lưu danh sách các thông báo gần nhất được tải về khi người dùng mở hộp thoại chuông thông báo
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  // State đánh dấu trạng thái đang tải dữ liệu danh sách thông báo từ máy chủ để hiển thị thông điệp chờ
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  // Settings State
  // State lưu trữ tùy chọn ngôn ngữ giao diện hiện tại ('VI' cho Tiếng Việt hoặc 'EN' cho Tiếng Anh)
  const [language, setLanguage] = useState<'VI' | 'EN'>('VI');
  // State lưu trữ trạng thái bật/tắt chế độ giao diện tối (Dark Mode)
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Ref tham chiếu trực tiếp đến phần tử DOM bao bọc menu tài khoản để phát hiện thao tác nhấp chuột ra bên ngoài
  const menuRef = useRef<HTMLDivElement>(null);
  // Ref tham chiếu trực tiếp đến phần tử DOM bao bọc hộp thoại thông báo để phát hiện thao tác nhấp chuột ra bên ngoài
  const notifRef = useRef<HTMLDivElement>(null);

  // Load unread counts & listen for click outside
  /**
   * Hook useEffect theo dõi thông tin người dùng (user) để tải số lượng thông báo và tin nhắn chưa đọc ngay khi đăng nhập
   * và thiết lập bộ đếm thời gian cập nhật tự động mỗi 10 giây, dọn dẹp interval khi unmount hoặc đổi người dùng.
   * Tác giả: baodang96
   */
  useEffect(() => {
    /**
     * Hàm bất đồng bộ gọi API lấy số thông báo chưa đọc và tổng số tin nhắn chưa đọc (đối với Sinh viên/Giảng viên),
     * sau đó cập nhật vào các state unreadCount và unreadMessages tương ứng.
     * @author baodang96
     */
    const loadCounts = async () => {
      try {
        // Biến lưu số lượng thông báo chưa đọc nhận được từ API dịch vụ thông báo
        const count = await notificationService.getUnreadCount();
        setUnreadCount(count);
      } catch (err) {
        // quiet error
      }

      if (user?.role === "STUDENT" || user?.role === "LECTURER") {
        try {
          // Biến lưu danh sách các cuộc trò chuyện của người dùng được tải từ dịch vụ chat
          const convs = await chatService.getConversations();
          // Biến cộng dồn tổng số tin nhắn chưa đọc từ tất cả các cuộc trò chuyện hiện có
          const totalUnreadChat = (convs || []).reduce((sum, c) => sum + (c.unreadCount || 0), 0);
          setUnreadMessages(totalUnreadChat);
        } catch (err) {
          // quiet error
        }
      }
    };

    if (user) {
      loadCounts();
      // Biến lưu ID của bộ lặp thời gian gọi lại hàm loadCounts mỗi 10.000ms (10 giây) để cập nhật số lượng chưa đọc
      const interval = setInterval(loadCounts, 10000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // Click outside to close submenu & notifications
  /**
   * Hook useEffect đăng ký sự kiện lắng nghe thao tác nhấn chuột (mousedown) trên toàn trang tài liệu
   * nhằm tự động đóng menu tài khoản và hộp thoại thông báo khi người dùng nhấp ra ngoài vùng hiển thị.
   * Tác giả: baodang96
   */
  useEffect(() => {
    /**
     * Hàm xử lý sự kiện nhấn chuột trên document: kiểm tra xem phần tử đích (event.target) có nằm ngoài
     * menuRef hoặc notifRef hay không để đóng các hộp thoại thả xuống tương ứng.
     * @param event Đối tượng sự kiện chuột MouseEvent phát sinh khi người dùng nhấn chuột.
     * @author baodang96
     */
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /**
   * Hàm xử lý sự kiện khi người dùng nhấn vào biểu tượng chuông thông báo:
   * đảo trạng thái đóng/mở hộp thoại; nếu mở ra thì gọi song song API lấy 10 thông báo đầu tiên và số lượng chưa đọc,
   * sau đó sắp xếp ưu tiên thông báo Hệ thống lên trước rồi đến thời gian mới nhất và cập nhật vào state.
   * @author baodang96
   */
  const handleOpenNotif = async () => {
    // Biến xác định trạng thái đóng/mở kế tiếp của hộp thoại thông báo sau khi người dùng nhấp chuột
    const nextState = !notifOpen;
    setNotifOpen(nextState);
    if (nextState) {
      setLoadingNotifs(true);
      try {
        // Mảng kết quả giải cấu trúc gồm danh sách 10 thông báo đầu tiên (list) và số lượng thông báo chưa đọc (count)
        const [list, count] = await Promise.all([
          notificationService.getNotifications(0, 10),
          notificationService.getUnreadCount(),
        ]);
        // Sắp xếp: Ưu tiên Hệ thống trước (tagType === 'SYSTEM' || type === 'SYSTEM'), sau đó Giảng viên, cùng cấp xếp theo thời gian mới nhất
        // Mảng sao chép và sắp xếp lại danh sách thông báo theo độ ưu tiên loại thông báo và thời gian tạo giảm dần
        const sorted = [...list].sort((a, b) => {
          // Biến trọng số ưu tiên của thông báo a (1 nếu là thông báo hệ thống, 2 nếu là loại khác)
          const pA = a.tagType === 'SYSTEM' || a.type === 'SYSTEM' ? 1 : 2;
          // Biến trọng số ưu tiên của thông báo b (1 nếu là thông báo hệ thống, 2 nếu là loại khác)
          const pB = b.tagType === 'SYSTEM' || b.type === 'SYSTEM' ? 1 : 2;
          if (pA !== pB) return pA - pB;
          return (
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
          );
        });
        setNotifications(sorted);
        setUnreadCount(count);
      } catch (err) {
        console.error("Failed to load notifications dropdown:", err);
      } finally {
        setLoadingNotifs(false);
      }
    }
  };

  /**
   * Hàm bất đồng bộ đánh dấu tất cả thông báo của người dùng thành đã đọc:
   * gọi API markAllAsRead, cập nhật cờ isRead = true cho mọi phần tử trong state notifications và đặt unreadCount về 0.
   * @author baodang96
   */
  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  /**
   * Hàm xử lý khi người dùng nhấp vào một mục thông báo cụ thể trong danh sách thả xuống:
   * nếu thông báo chưa đọc thì gọi API đánh dấu đã đọc và giảm bộ đếm chưa đọc đi 1, sau đó đóng hộp thoại và chuyển sang trang /notifications.
   * @param item Đối tượng thông báo NotificationItem mà người dùng vừa nhấp chọn.
   * @author baodang96
   */
  const handleNotifItemClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await notificationService.markAsRead(item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.error("Failed to mark as read:", err);
      }
    }
    setNotifOpen(false);
    navigate("/notifications");
  };

  /**
   * Hàm tiện ích định dạng chuỗi thời gian ISO thành chuỗi ngày giờ dễ đọc theo định dạng "HH:mm DD/MM/YYYY".
   * @param dateString Chuỗi thời gian đầu vào (có thể không xác định); trả về chuỗi rỗng nếu không có giá trị.
   * @returns Chuỗi thời gian đã định dạng "HH:mm DD/MM/YYYY" hoặc chuỗi rỗng.
   * @author baodang96
   */
  const formatTimestamp = (dateString?: string) => {
    if (!dateString) return '';
    // Đối tượng Date được khởi tạo từ chuỗi thời gian đầu vào để trích xuất giờ, phút, ngày, tháng, năm
    const date = new Date(dateString);
    // Chuỗi giờ trong ngày được chuẩn hóa đủ 2 chữ số (bổ sung số 0 ở đầu nếu nhỏ hơn 10)
    const hours = date.getHours().toString().padStart(2, '0');
    // Chuỗi phút được chuẩn hóa đủ 2 chữ số (bổ sung số 0 ở đầu nếu nhỏ hơn 10)
    const minutes = date.getMinutes().toString().padStart(2, '0');
    // Chuỗi ngày trong tháng được chuẩn hóa đủ 2 chữ số
    const day = date.getDate().toString().padStart(2, '0');
    // Chuỗi tháng trong năm (cộng 1 vì getMonth trả về từ 0 đến 11) được chuẩn hóa đủ 2 chữ số
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    // Số năm đầy đủ gồm 4 chữ số của mốc thời gian
    const year = date.getFullYear();
    return `${hours}:${minutes} ${day}/${month}/${year}`;
  };

  /**
   * Hàm tiện ích tạo chữ cái viết tắt (tối đa 2 ký tự in hoa) từ họ tên người dùng để hiển thị trên ảnh đại diện (Avatar).
   * Cách hoạt động: Nếu không có tên trả về 'U'; nếu tên có từ 2 từ trở lên thì ghép chữ cái đầu của từ đầu tiên và từ cuối cùng;
   * ngược lại lấy 2 ký tự đầu tiên của tên và chuyển thành chữ in hoa.
   * @param name Chuỗi họ tên của người dùng.
   * @returns Chuỗi ký tự viết tắt in hoa đại diện cho tên người dùng.
   * @author baodang96
   */
  const getInitials = (name?: string) => {
    if (!name) return 'U';
    // Mảng các từ trong họ tên sau khi loại bỏ khoảng trắng thừa ở hai đầu và tách theo khoảng trắng
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  /**
   * Hàm kiểm tra đường dẫn truyền vào có trùng khớp với đường dẫn URL hiện tại của trình duyệt hay không.
   * @param path Chuỗi đường dẫn cần kiểm tra (ví dụ: '/', '/classes', '/scan').
   * @returns Giá trị boolean: true nếu đang ở đúng đường dẫn đó, ngược lại false.
   * @author baodang96
   */
  const isActive = (path: string) => location.pathname === path;
  // Mảng danh sách các mục điều hướng được lọc phù hợp với vai trò (role) của người dùng hiện tại
  const navItems = getNavItems(user?.role);

  /**
   * Hàm trả về nhãn hiển thị tiếng Việt và lớp CSS màu sắc tương ứng cho huy hiệu vai trò người dùng.
   * @param role Mã vai trò người dùng ('ADMIN', 'LECTURER', 'STUDENT' hoặc chuỗi khác).
   * @returns Đối tượng chứa nhãn hiển thị (label) và chuỗi class Tailwind định dạng nền/chữ/viền (bg).
   * @author baodang96
   */
  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "ADMIN":
        return {
          label: "QUẢN TRỊ VIÊN",
          bg: "bg-purple-100 text-purple-800 border-purple-200",
        };
      case "LECTURER":
        return {
          label: "GIẢNG VIÊN",
          bg: "bg-[#e5eeff] text-[#0055c9] border-[#adc8f5]",
        };
      case "STUDENT":
        return {
          label: "SINH VIÊN",
          bg: "bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]",
        };
      default:
        return {
          label: role || "",
          bg: "bg-slate-100 text-slate-700 border-slate-200",
        };
    }
  };

  // Biến lưu đối tượng thông tin huy hiệu (nhãn và màu sắc CSS) ứng với vai trò của người dùng đang đăng nhập
  const roleInfo = getRoleBadge(user?.role);

  /**
   * Hàm chuyển đổi qua lại giữa chế độ giao diện Tối (Dark Mode) và Sáng (Light Mode),
   * đồng thời hiển thị thông báo xác nhận trạng thái giao diện vừa chuyển đổi.
   * @author baodang96
   */
  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    alert(
      !darkMode
        ? "Đã kích hoạt chế độ Tối (Dark Mode) cho giao diện IUH Smart Campus!"
        : "Đã chuyển sang chế độ Sáng (Light Mode)",
    );
  };

  /**
   * Hàm chuyển đổi ngôn ngữ giao diện giữa Tiếng Việt ('VI') và Tiếng Anh ('EN'),
   * cập nhật state language và hiển thị hộp thoại thông báo ngôn ngữ mới được chọn.
   * @author baodang96
   */
  const toggleLanguage = () => {
    // Biến xác định mã ngôn ngữ kế tiếp sẽ được áp dụng ('EN' nếu hiện tại là 'VI', ngược lại là 'VI')
    const nextLang = language === 'VI' ? 'EN' : 'VI';
    setLanguage(nextLang);
    alert(
      `Đã đổi ngôn ngữ giao diện sang: ${nextLang === "VI" ? "Tiếng Việt 🇻🇳" : "English 🇬🇧"}`,
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-iuh-100 shadow-sm">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-16 gap-2 lg:gap-3 min-w-0">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-9 h-9 rounded-xl bg-[#0055c9] flex items-center justify-center shadow-md shadow-iuh-500/25 group-hover:scale-105 transition-transform shrink-0">
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
                  />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-black font-display tracking-tight text-[#022448] flex items-center gap-1.5 whitespace-nowrap">
                  IUH{" "}
                  <span className="text-[#0055c9] font-semibold text-[11px] bg-[#e5eeff] px-1.5 py-0.5 rounded border border-[#adc8f5]">
                    Smart Campus
                  </span>
                </span>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider hidden 2xl:block whitespace-nowrap">
                  Hệ thống Quản lý Điểm danh QR
                </span>
              </div>
            </Link>

            {/* Semester Tag (chỉ hiển thị ở màn hình rất rộng >= 1536px để tránh tràn header) */}
            <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#e5eeff] border border-[#adc8f5] text-[11px] font-semibold text-[#0055c9] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse" />
              <span>HK1 (2026 - 2027)</span>
            </div>
          </div>

          {/* Nav Links (Desktop >= 1024px) */}
          <nav className="hidden lg:flex items-center justify-center min-w-0 flex-1">
            <div className="flex items-center gap-0.5 xl:gap-1 bg-[#eff4ff] p-1 rounded-xl border border-iuh-200 max-w-full overflow-x-auto">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`px-2 xl:px-2.5 2xl:px-3 py-1.5 rounded-lg text-xs 2xl:text-[13px] font-extrabold transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isActive(item.path)
                      ? "bg-[#0055c9] text-white shadow-sm"
                      : "text-[#43474e] hover:text-[#0055c9] hover:bg-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.path === "/messages" && unreadMessages > 0 && (
                    <span className="bg-red-500 text-white text-[10px] font-black rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center shadow-sm -ml-0.5">
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </nav>

          {/* Right Action Area: Bell Notifications + User Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Notification Bell Dropdown Trigger (Ảnh 1) */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={handleOpenNotif}
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all relative focus:outline-none"
                aria-label="Thông báo"
                title="Thông báo"
              >
                <svg
                  className="w-5 h-5 text-slate-700"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-[#adc8f5] text-[#0055c9] text-[11px] font-bold rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center border-2 border-white shadow-sm">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover Dropdown (Ảnh 1) */}
              {notifOpen && (
                <div className="absolute right-0 sm:-right-16 mt-3 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 p-0 z-50 animate-fade-in flex flex-col max-h-[500px] overflow-hidden">
                  {/* Dropdown Header */}
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-extrabold text-sm text-[#022448]">
                        Thông báo
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {unreadCount > 0
                          ? `${unreadCount} thông báo chưa đọc`
                          : "0 thông báo chưa đọc"}
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-slate-600 hover:text-[#0055c9] flex items-center gap-1 transition-colors"
                      >
                        <span>✓</span>
                        <span>Đánh dấu tất cả đã đọc</span>
                      </button>
                    )}
                  </div>

                  {/* Dropdown Items List */}
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                    {loadingNotifs ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Đang tải thông báo...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Không có thông báo nào
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => handleNotifItemClick(item)}
                          className={`p-3.5 hover:bg-slate-50 cursor-pointer transition-colors ${
                            !item.isRead ? "bg-blue-50/25" : ""
                          }`}
                        >
                          {/* Title & Tag */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              {!item.isRead && (
                                <span className="w-2 h-2 rounded-full bg-[#0055c9] shrink-0" />
                              )}
                              <h4 className="text-xs font-bold text-[#022448] truncate">
                                {item.title}
                              </h4>
                            </div>

                            {item.tagType === "USER" ? (
                              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#0055c9] border border-blue-200">
                                <svg
                                  className="w-3 h-3"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                  />
                                </svg>
                                <span>{item.tag || "Giảng viên"}</span>
                              </span>
                            ) : (
                              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                <svg
                                  className="w-3 h-3 text-slate-500"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                  />
                                </svg>
                                <span>{item.tag || "Hệ thống"}</span>
                              </span>
                            )}
                          </div>

                          {/* Body snippet */}
                          {item.body && (
                            <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 leading-relaxed pl-4">
                              {item.body}
                            </p>
                          )}

                          {/* Time */}
                          <p className="text-[10px] text-slate-400 mt-1 pl-4">
                            {formatTimestamp(item.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Dropdown Footer: Xem tất cả */}
                  <div className="p-2 border-t border-slate-100 text-center bg-white">
                    <button
                      onClick={() => {
                        // Đóng hộp thoại thông báo và chuyển hướng sang trang quản lý toàn bộ thông báo (Tác giả: baodang96)
                        setNotifOpen(false);
                        navigate("/notifications");
                      }}
                      className="text-xs font-bold text-[#0055c9] hover:underline w-full py-1.5 transition-colors"
                    >
                      Xem tất cả
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Menu Avatar Trigger with Dropdown Popover */}
            <div className="relative shrink-0" ref={menuRef}>
              <div
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center gap-2.5 cursor-pointer group shrink-0"
              >
                {/* Avatar Button */}
                <div
                  className="w-9 h-9 rounded-full bg-[#022448] group-hover:bg-[#0055c9] text-white flex items-center justify-center text-xs font-black shadow-md transition-all ring-2 ring-[#e5eeff] shrink-0"
                  title="Tài khoản cá nhân"
                >
                  {getInitials(user?.name)}
                </div>

                {/* Name & Role */}
                <div className="hidden xl:flex flex-col items-start shrink-0 max-w-[130px]">
                  <span className="text-xs font-bold text-[#022448] group-hover:text-[#0055c9] transition-colors truncate w-full">
                    {user?.name}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.2 rounded border whitespace-nowrap ${roleInfo.bg}`}
                  >
                    {roleInfo.label}
                  </span>
                </div>
              </div>

              {/* Account Submenu Dropdown Popover (Matching Image 1 IUH Portal style) */}
              {menuOpen && (
                <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-iuh-200 p-3 z-50 animate-fade-in space-y-2">
                  {/* Header User Summary */}
                  <div className="px-3 py-2.5 border-b border-iuh-100">
                    <p className="font-extrabold text-sm text-[#022448]">
                      {user?.name}
                    </p>
                    <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                      {user?.email}
                    </p>
                  </div>

                {/* Section 1: Navigation Links */}
                <div className="space-y-0.5 py-1">
                  <button
                    onClick={() => {
                      // Đóng menu tài khoản và điều hướng về trang Tổng quan (Tác giả: baodang96)
                      setMenuOpen(false);
                      navigate('/');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                    <span>Trang chủ</span>
                  </button>

                    {user?.role === "STUDENT" ? (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          navigate("/attendance");
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                      >
                        <svg
                          className="w-4 h-4 text-slate-400"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 14l9-5-9-5-9 5 9 5z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0112 20.055a11.952 11.952 0 01-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
                          />
                        </svg>
                        <span>Khóa thực tập & Lịch sử</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          navigate("/sessions");
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                      >
                        <svg
                          className="w-4 h-4 text-slate-400"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 14l9-5-9-5-9 5 9 5z"
                          />
                        </svg>
                        <span>Chiếu QR Lớp Học Phần</span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        // Đóng menu tài khoản và chuyển đến trang lịch sử điểm danh của sinh viên (Tác giả: baodang96)
                        setMenuOpen(false);
                        alert(
                          "Tài liệu Hướng dẫn sử dụng Hệ thống QR Điểm Danh IUH",
                        );
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                    >
                      <svg
                        className="w-4 h-4 text-slate-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                        />
                      </svg>
                      <span>Hướng dẫn sử dụng</span>
                    </button>

                    <button
                      onClick={() => {
                        // Đóng menu tài khoản và chuyển đến trang chiếu QR điểm danh lớp học phần (Tác giả: baodang96)
                        setMenuOpen(false);
                        navigate("/notifications");
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                    >
                      <svg
                        className="w-4 h-4 text-slate-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                        />
                      </svg>
                      <span>Thông báo</span>
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      // Đóng menu tài khoản và hiển thị thông báo tài liệu hướng dẫn sử dụng hệ thống (Tác giả: baodang96)
                      setMenuOpen(false);
                      alert('Tài liệu Hướng dẫn sử dụng Hệ thống QR Điểm Danh IUH');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                    <span>Hướng dẫn sử dụng</span>
                  </button>

                  <button
                    onClick={() => {
                      // Đóng menu tài khoản và điều hướng tới trang danh sách thông báo (Tác giả: baodang96)
                      setMenuOpen(false);
                      navigate('/notifications');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    <span>Thông báo</span>
                  </button>
                </div>

                {/* Section 2: Account Settings & Profile Link (Matching Image 1) */}
                <div className="pt-2 border-t border-iuh-100 space-y-0.5">
                  <button
                    onClick={() => {
                      // Đóng menu tài khoản và chuyển hướng tới trang hồ sơ cá nhân (Tác giả: baodang96)
                      setMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#e5eeff] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                  >
                    <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span>Thông tin cá nhân</span>
                  </button>

                  <button
                    onClick={() => {
                      // Đóng menu tài khoản và hiển thị hộp thoại nhắc nhập mật khẩu mới (Tác giả: baodang96)
                      setMenuOpen(false);
                      alert('Vui lòng nhập mật khẩu mới của bạn');
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#e5eeff] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                  >
                    <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                    <span>Đổi mật khẩu</span>
                  </button>
                </div>

                {/* Section 3: Logout Action (Red Text matching Image 1) */}
                <div className="pt-2 border-t border-iuh-100">
                  <button
                    onClick={() => {
                      // Đóng menu tài khoản và gọi hàm đăng xuất khỏi phiên làm việc hiện tại (Tác giả: baodang96)
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-extrabold text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                  >
                    <svg className="w-4 h-4 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Nav (< 1024px) */}
        <div className="lg:hidden flex gap-1.5 pb-2.5 overflow-x-auto">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                isActive(item.path)
                  ? "bg-[#0055c9] text-white"
                  : "text-[#022448] hover:bg-[#e5eeff] bg-white border border-iuh-200"
              }`}
            >
              <span>{item.label}</span>
              {item.path === "/messages" && unreadMessages > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                  {unreadMessages > 99 ? "99+" : unreadMessages}
                </span>
              )}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}

/**
 * Hàm xây dựng danh sách các mục điều hướng (đường dẫn, nhãn tiếng Việt và biểu tượng SVG) dựa trên vai trò của người dùng.
 * Cách hoạt động: Khởi tạo mục mặc định 'Tổng quan' cho mọi người dùng; bổ sung các mục quản lý lớp, chiếu QR, báo cáo nếu là LECTURER hoặc ADMIN;
 * bổ sung mục quét QR, lịch sử cá nhân, điểm chuyên cần nếu là STUDENT; bổ sung quản lý người dùng nếu là ADMIN;
 * và bổ sung mục Tin nhắn nếu là STUDENT hoặc LECTURER.
 * @param role Chuỗi mã vai trò của người dùng ('ADMIN' | 'LECTURER' | 'STUDENT' | undefined).
 * @returns Mảng các đối tượng cấu hình mục điều hướng hiển thị trên thanh Navbar.
 * @author baodang96
 */
function getNavItems(role?: string) {
  // Mảng lưu danh sách các mục điều hướng trên thanh menu, khởi tạo sẵn mục Tổng quan chung cho mọi vai trò
  const items = [
    {
      path: "/",
      label: "Tổng quan",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
          />
        </svg>
      ),
    },
  ];

  if (role === "LECTURER" || role === "ADMIN") {
    items.push({
      path: "/classes",
      label: "Quản Lý Lớp",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 01-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
          />
        </svg>
      ),
    });
    items.push({
      path: "/sessions",
      label: "Chiếu QR Điểm Danh",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
          />
        </svg>
      ),
    });
    items.push({
      path: "/reports",
      label: "Báo Cáo & Thống Kê",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      ),
    });
  }

  if (role === "STUDENT") {
    items.push({
      path: "/scan",
      label: "Quét QR Điểm Danh",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
          />
        </svg>
      ),
    });
    items.push({
      path: "/attendance",
      label: "Lịch Sử Cá Nhân",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
          />
        </svg>
      ),
    });
    items.push({
      path: "/scores",
      label: "Điểm Chuyên Cần",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      ),
    });
  }

  if (role === "ADMIN") {
    items.push({
      path: "/users",
      label: "Quản Lý Người Dùng",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>
      ),
    });
  }

  // Tin nhắn / Chat chỉ dành cho Giảng viên và Sinh viên (bỏ Quản trị viên)
  if (role === "STUDENT" || role === "LECTURER") {
    items.push({
      path: "/messages",
      label: "Tin nhắn",
      icon: (
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
          />
        </svg>
      ),
    });
  }

  return items;
}
