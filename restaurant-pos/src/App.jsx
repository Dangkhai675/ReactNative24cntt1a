import React, { Suspense, lazy, useState, useEffect } from 'react';
import { RestaurantProvider, useRestaurant } from './context/RestaurantContext';
import { ToastContainer } from './components/ToastContainer';
import LoginView from './views/LoginView';
import FloatingContactWidget from './components/FloatingContactWidget';
import { getAppBaseUrl } from './utils/appBaseUrl';
import { t } from './data/i18n';
import { UtensilsCrossed, LogOut, Shield, Smartphone, Calendar, ChefHat, Monitor, Moon, Sun } from 'lucide-react';
import './index.css';

const QROrderView = lazy(() => import('./views/QROrderView'));
const BookingView = lazy(() => import('./views/BookingView'));
const POSDashboard = lazy(() => import('./views/POSDashboard'));
const KitchenDisplay = lazy(() => import('./views/KitchenDisplay'));

const LoadingView = () => (
  <div className="min-h-[40vh] flex items-center justify-center text-sm font-semibold text-gray-500">
    <span className="spinner mr-2 h-4 w-4 border-2 border-gray-300 border-t-orange-500" />
    Đang tải màn hình...
  </div>
);

// Kiểm tra xem URL có thuộc phân hệ Quản trị / Nhân viên hay không
const checkIsAdminUrl = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const search = window.location.search.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path.includes('/admin') ||
    search.includes('admin') ||
    hash.includes('admin') ||
    search.includes('mode=pos') ||
    search.includes('mode=kitchen')
  );
};

// =========================================================================
// 1. PHÂN HỆ KHÁCH HÀNG (ĐỘC LẬP HOÀN TOÀN - KHÔNG CÓ ADMIN / NHÂN VIÊN)
// =========================================================================
const CustomerApp = ({ onGoToAdmin, isStaffLoggedIn = false }) => {
  const { customerPrefs } = useRestaurant();
  const { lang, darkMode, largeText } = customerPrefs || { lang: 'vi', darkMode: false, largeText: false };

  // Đọc tham số view từ URL: ?view=booking hoặc ?view=qr
  const getInitialView = () => {
    if (typeof window === 'undefined') return 'qr';
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'booking' ? 'booking' : 'qr';
  };

  const [activeTab, setActiveTab] = useState(getInitialView);

  return (
    <div className={`min-h-screen flex flex-col justify-between transition-colors duration-300 ${
      darkMode ? 'bg-gray-950 text-gray-100' : 'bg-gray-50 text-gray-900'
    } ${largeText ? 'text-base' : ''}`}>
      {/* Thanh điều hướng nhẹ nhàng cho Khách hàng */}
      <header className={`relative z-10 border-b shadow-xs transition-colors ${
        darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'
      }`}>
        <div className="max-w-md mx-auto px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🍴</span>
            <div className="leading-tight">
              <span className={`font-black text-sm tracking-tight block ${darkMode ? 'text-white' : 'text-gray-900'}`}>VỊ NGON</span>
              <span className={`text-[10px] font-semibold block ${darkMode ? 'text-gray-400' : 'text-gray-400'}`}>Dine-in & Reservation</span>
            </div>
          </div>

          {/* Tab chuyển đổi dành riêng cho Khách: Gọi món hoặc Đặt bàn */}
          <div className={`flex p-1 rounded-xl ${darkMode ? 'bg-gray-800' : 'bg-gray-100'}`}>
            <button
              onClick={() => setActiveTab('qr')}
              className={`min-h-11 flex items-center gap-1.5 px-3 rounded-lg text-sm font-bold transition-all btn-press ${
                activeTab === 'qr'
                  ? 'bg-[#E8590C] text-[#1F1B16] shadow-sm'
                  : darkMode
                  ? 'text-gray-300 hover:text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{t(lang, 'tabOrder')}</span>
            </button>
            <button
              onClick={() => setActiveTab('booking')}
              className={`min-h-11 flex items-center gap-1.5 px-3 rounded-lg text-sm font-bold transition-all btn-press ${
                activeTab === 'booking'
                  ? 'bg-[#E8590C] text-[#1F1B16] shadow-sm'
                  : darkMode
                  ? 'text-gray-300 hover:text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{t(lang, 'tabBooking')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Nội dung giao diện khách hàng */}
      <main className="flex-1">
        <Suspense fallback={<LoadingView />}>
          {activeTab === 'qr' ? <QROrderView /> : <BookingView />}
        </Suspense>
      </main>

      {/* Chân trang thông tin khách hàng & link kín đáo sang cổng nội bộ */}
      <footer className={`border-t py-6 px-4 text-center mt-6 transition-colors ${
        darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
      }`}>
        <div className="max-w-md mx-auto space-y-1.5">
          <p className={`font-extrabold text-xs ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Nhà hàng Ẩm thực Vị Ngon</p>
          <p className="text-[11px] text-gray-400">
            Giờ phục vụ: 09:00 - 23:00 hàng ngày · Hotline: <span className={`font-bold ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>0326.986.694</span>
          </p>
          <div className={`pt-3 border-t ${darkMode ? 'border-gray-800' : 'border-gray-100'}`}>
            <button
              type="button"
              onClick={onGoToAdmin}
              className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-orange-500 hover:underline transition-colors"
              title={isStaffLoggedIn ? 'Quay lại khu vực nhân viên' : 'Chỉ dành cho nhân viên nhà hàng'}
            >
              <Shield className="w-3 h-3" />
              {isStaffLoggedIn ? 'Quay lại khu vực nhân viên' : 'Dành cho Quản lý & Thu ngân'}
            </button>
          </div>
        </div>
      </footer>

      {/* ================= CỤM NÚT LIÊN HỆ GÓC TRÁI MÀN HÌNH (GỌI, ZALO QR, FB, TOP) ================= */}
      <FloatingContactWidget />
    </div>
  );
};

// =========================================================================
// 2. PHÂN HỆ QUẢN TRỊ & ĐIỀU PHỐI (ADMIN, THU NGÂN POS, BẾP & BAR KDS)
// =========================================================================
const AdminApp = ({ user, onLogout }) => {
  const { setCurrentStaff } = useRestaurant();
  const [internalDarkMode, setInternalDarkMode] = useState(false);
  const getAllowedRoles = (account) => {
    if (account.staffRole === 'manager') return ['customer', 'pos', 'kitchen'];
    if (account.staffRole === 'kitchen' || account.role === 'kitchen') return ['customer', 'kitchen'];
    return ['customer', 'pos'];
  };

  const allowedRoles = getAllowedRoles(user);
  const initialRole = allowedRoles.includes(user.role) ? user.role : allowedRoles[1] || allowedRoles[0];
  const [activeRole, setActiveRole] = useState(initialRole);

  useEffect(() => {
    if (user) {
      setCurrentStaff(user);
    }
  }, [user, setCurrentStaff]);

  useEffect(() => {
    if (!allowedRoles.includes(activeRole)) {
      setActiveRole(allowedRoles[0]);
    }
  }, [activeRole, allowedRoles.join('|')]);

  useEffect(() => {
    document.documentElement.dataset.internalTheme = internalDarkMode ? 'dark' : 'light';
    return () => {
      delete document.documentElement.dataset.internalTheme;
    };
  }, [internalDarkMode]);

  const allAdminRoles = [
    { id: 'customer', icon: <Smartphone className="w-4 h-4" />, label: 'Khách hàng' },
    { id: 'pos', icon: <Monitor className="w-4 h-4" />, label: user.staffRole === 'manager' ? 'Chủ / Quản lý' : 'Thu ngân' },
    { id: 'kitchen', icon: <ChefHat className="w-4 h-4" />, label: 'Bếp (KDS)' },
  ];
  const adminRoles = allAdminRoles.filter(role => allowedRoles.includes(role.id));
  const handleRoleChange = (roleId) => {
    if (allowedRoles.includes(roleId)) {
      setActiveRole(roleId);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col">
      {/* Header thanh quản trị */}
      <header className="fixed top-0 inset-x-0 z-40 px-3 sm:px-4 py-2 bg-gray-900/95 backdrop-blur-md border-b border-white/10 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#E8590C] flex items-center justify-center font-bold text-[#1F1B16] shadow-sm text-sm flex-shrink-0">
              🍴
            </div>
            <div className="truncate">
              <span className="text-white font-black text-xs sm:text-sm tracking-wide block leading-none">VỊ NGON POS</span>
              <span className="text-[9px] sm:text-[10px] text-orange-400 font-semibold leading-none mt-0.5 block truncate">
                {user.name} ({user.title})
              </span>
            </div>
          </div>

          {/* Desktop Role Tabs (Ẩn trên điện thoại, chuyển xuống bottom bar) */}
          <div className="hidden sm:flex items-center gap-1 bg-white/10 rounded-xl p-1 border border-white/5">
            {adminRoles.map(r => (
              <button
                key={r.id}
                onClick={() => handleRoleChange(r.id)}
                className={`flex min-h-11 items-center gap-1.5 px-3 rounded-lg text-sm font-bold transition-all btn-press ${
                  activeRole === r.id
                    ? 'bg-[#E8590C] text-[#1F1B16] shadow-sm'
                    : 'text-gray-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {r.icon}
                <span>{r.label}</span>
              </button>
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setInternalDarkMode(value => !value)}
              aria-pressed={internalDarkMode}
              aria-label={internalDarkMode ? 'Tắt chế độ tối' : 'Bật chế độ tối'}
              className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              {internalDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-1 text-[10px] sm:text-xs font-bold px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/30 transition-all btn-press"
            >
              <LogOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main View Area */}
      <div className="flex-1 pt-[48px] sm:pt-[54px]">
        <Suspense fallback={<LoadingView />}>
          {activeRole === 'customer' ? (
            <CustomerApp
              isStaffLoggedIn
              onGoToAdmin={() => setActiveRole('pos')}
            />
          ) : activeRole === 'pos' ? (
            <POSDashboard user={user} onSwitchCustomer={() => setActiveRole('customer')} />
          ) : (
            <KitchenDisplay />
          )}
        </Suspense>
      </div>

      {/* Mobile Bottom Navigation Bar (Đặc biệt cho màn hình điện thoại) */}
      <nav
        className={activeRole === 'pos' ? 'hidden' : 'mobile-role-nav'}
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
      >
        {adminRoles.map(r => (
          <button
            key={r.id}
            onClick={() => handleRoleChange(r.id)}
            className={`flex-1 min-h-11 flex items-center justify-center gap-2 px-3 rounded-xl transition-all btn-press mx-1 ${
              activeRole === r.id
                ? 'bg-[#E8590C] text-[#1F1B16] font-bold shadow-sm'
                : 'text-gray-700 bg-gray-100 hover:bg-gray-200 font-extrabold border border-gray-200'
            }`}
          >
            {r.icon}
            <span className="text-xs font-black">{r.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

// =========================================================================
// 3. MAIN ROUTER & APP CONTROLLER
// =========================================================================
const AppController = () => {
  const { staffAccounts } = useRestaurant();
  // Kiểm tra đường dẫn URL hiện tại
  const [isAdminMode, setIsAdminMode] = useState(checkIsAdminUrl);
  
  // Phiên nội bộ chỉ tồn tại trong tab; lấy lại tài khoản chuẩn để tránh sửa vai trò qua storage
  const [adminUser, setAdminUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem('restaurant_admin_user');
      if (!saved) return null;
      const savedUser = JSON.parse(saved);
      return staffAccounts.find(account => account.username === savedUser?.username) || null;
    } catch {
      return null;
    }
  });

  // Đồng bộ với nút Back/Forward của trình duyệt
  useEffect(() => {
    const handleUrlChange = () => {
      setIsAdminMode(checkIsAdminUrl());
    };
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  // Chuyển sang phân hệ Quản lý
  const handleGoToAdmin = () => {
    window.history.pushState(null, '', '?admin=1');
    setIsAdminMode(true);
  };

  // Quay lại phân hệ Khách hàng
  const handleBackToCustomer = () => {
    window.history.pushState(null, '', `${getAppBaseUrl()}/`);
    setIsAdminMode(false);
  };

  // Khi nhân viên đăng nhập thành công
  const handleAdminLogin = (account) => {
    setAdminUser(account);
    try {
      sessionStorage.setItem('restaurant_admin_user', JSON.stringify({
        username: account.username,
      }));
    } catch (e) {
      console.warn('Cannot write sessionStorage', e);
    }
  };

  // Khi nhân viên đăng xuất
  const handleAdminLogout = () => {
    setAdminUser(null);
    try {
      sessionStorage.removeItem('restaurant_admin_user');
    } catch (e) {
      console.warn('Cannot clear sessionStorage', e);
    }
  };

  // Nếu đang ở phân hệ Quản trị / Nhân viên
  if (isAdminMode) {
    if (!adminUser) {
      return (
        <>
          <ToastContainer />
          <LoginView
            onLogin={handleAdminLogin}
            onBackToCustomer={handleBackToCustomer}
          />
        </>
      );
    }

    return (
      <>
        <ToastContainer />
        <AdminApp
          user={adminUser}
          onLogout={handleAdminLogout}
          onSwitchToCustomer={handleBackToCustomer}
        />
      </>
    );
  }

  // Mặc định: Giao diện Khách hàng Đặt món (Hoàn toàn độc lập)
  return (
    <>
      <ToastContainer />
      <CustomerApp
        onGoToAdmin={handleGoToAdmin}
        isStaffLoggedIn={Boolean(adminUser)}
      />
    </>
  );
};

export default function App() {
  return (
    <RestaurantProvider>
      <AppController />
    </RestaurantProvider>
  );
}
