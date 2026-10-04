import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Settings State
  const [language, setLanguage] = useState<'VI' | 'EN'>('VI');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  const menuRef = useRef<HTMLDivElement>(null);

  // Click outside to close submenu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isActive = (path: string) => location.pathname === path;
  const navItems = getNavItems(user?.role);

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'ADMIN': return { label: 'QUẢN TRỊ VIÊN', bg: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'LECTURER': return { label: 'GIẢNG VIÊN', bg: 'bg-[#e5eeff] text-[#0055c9] border-[#adc8f5]' };
      case 'STUDENT': return { label: 'SINH VIÊN', bg: 'bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]' };
      default: return { label: role || '', bg: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  const roleInfo = getRoleBadge(user?.role);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    alert(!darkMode ? 'Đã kích hoạt chế độ Tối (Dark Mode) cho giao diện IUH Smart Campus!' : 'Đã chuyển sang chế độ Sáng (Light Mode)');
  };

  const toggleLanguage = () => {
    const nextLang = language === 'VI' ? 'EN' : 'VI';
    setLanguage(nextLang);
    alert(`Đã đổi ngôn ngữ giao diện sang: ${nextLang === 'VI' ? 'Tiếng Việt 🇻🇳' : 'English 🇬🇧'}`);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-iuh-100 shadow-sm">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3 lg:gap-5 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-[#0055c9] flex items-center justify-center shadow-md shadow-iuh-500/25 group-hover:scale-105 transition-transform shrink-0">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="text-sm sm:text-base font-black font-display tracking-tight text-[#022448] flex items-center gap-1.5 whitespace-nowrap">
                  IUH <span className="text-[#0055c9] font-semibold text-xs bg-[#e5eeff] px-1.5 py-0.5 rounded border border-[#adc8f5]">Smart Campus</span>
                </span>
                <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider hidden sm:block whitespace-nowrap">
                  Hệ thống Quản lý Điểm danh QR
                </span>
              </div>
            </Link>

            {/* Semester Tag */}
            <div className="hidden xl:flex items-center gap-2 px-3 py-1 rounded-lg bg-[#e5eeff] border border-[#adc8f5] text-xs font-semibold text-[#0055c9] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse" />
              <span>HK2 (2025 - 2026)</span>
            </div>
          </div>

          {/* Nav Links (Desktop & Tablet) */}
          <div className="hidden md:flex items-center gap-1 bg-[#eff4ff] p-1 rounded-xl border border-iuh-200 shrink-0">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-2.5 xl:px-3.5 py-1.5 rounded-lg text-xs xl:text-sm font-extrabold transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap ${
                  isActive(item.path)
                    ? 'bg-[#0055c9] text-white shadow-sm'
                    : 'text-[#43474e] hover:text-[#0055c9] hover:bg-white'
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            ))}
          </div>

          {/* User Menu Avatar Trigger with Dropdown Popover */}
          <div className="relative shrink-0" ref={menuRef}>
            <div className="flex items-center gap-3">
              <div
                onClick={() => setMenuOpen(!menuOpen)}
                className="hidden sm:flex flex-col items-end cursor-pointer group shrink-0"
              >
                <span className="text-xs xl:text-sm font-bold text-[#022448] group-hover:text-[#0055c9] transition-colors whitespace-nowrap">
                  {user?.name}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border whitespace-nowrap ${roleInfo.bg}`}>
                  {roleInfo.label}
                </span>
              </div>

              {/* Clickable Avatar Button */}
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="w-10 h-10 rounded-full bg-[#022448] hover:bg-[#0055c9] text-white flex items-center justify-center text-sm font-black shadow-md transition-all ring-2 ring-[#e5eeff] focus:ring-[#0055c9] outline-none shrink-0"
                aria-expanded={menuOpen}
                title="Tài khoản cá nhân"
              >
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </button>
            </div>

            {/* Account Submenu Dropdown Popover (Matching Image 1 IUH Portal style) */}
            {menuOpen && (
              <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-iuh-200 p-3 z-50 animate-fade-in space-y-2">
                {/* Header User Summary */}
                <div className="px-3 py-2.5 border-b border-iuh-100">
                  <p className="font-extrabold text-sm text-[#022448]">{user?.name}</p>
                  <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">{user?.email}</p>
                </div>

                {/* Section 1: Navigation Links */}
                <div className="space-y-0.5 py-1">
                  <button
                    onClick={() => {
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

                  {user?.role === 'STUDENT' ? (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/attendance');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0112 20.055a11.952 11.952 0 01-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                      </svg>
                      <span>Khóa thực tập & Lịch sử</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/sessions');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#022448] hover:bg-[#f0f4fc] hover:text-[#0055c9] flex items-center gap-3 transition-colors"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                      </svg>
                      <span>Chiếu QR Lớp Học Phần</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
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
                      setMenuOpen(false);
                      alert('Không có thông báo mới!');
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
              </div>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden flex gap-1 pb-3 overflow-x-auto">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                isActive(item.path)
                  ? 'bg-[#0055c9] text-white'
                  : 'text-[#022448] hover:bg-[#e5eeff] bg-white border border-iuh-200'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}

function getNavItems(role?: string) {
  const items = [
    {
      path: '/',
      label: 'Tổng quan',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      )
    },
  ];

  if (role === 'LECTURER' || role === 'ADMIN') {
    items.push({
      path: '/classes',
      label: 'Quản Lý Lớp',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 01-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      )
    });
    items.push({
      path: '/sessions',
      label: 'Chiếu QR Điểm Danh',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
        </svg>
      )
    });
    items.push({
      path: '/reports',
      label: 'Báo Cáo & Thống Kê',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    });
  }

  if (role === 'STUDENT') {
    items.push({
      path: '/scan',
      label: 'Quét QR Điểm Danh',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
        </svg>
      )
    });
    items.push({
      path: '/attendance',
      label: 'Lịch Sử Cá Nhân',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      )
    });
    items.push({
      path: '/scores',
      label: 'Điểm Chuyên Cần',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    });
  }

  if (role === 'ADMIN') {
    items.push({
      path: '/users',
      label: 'Quản Lý Người Dùng',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      )
    });
  }

  return items;
}
