import React, { useState } from 'react';
import {
  UtensilsCrossed, Eye, EyeOff, Lock, User,
  Shield, ArrowLeft
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';

// ============ MÀN HÌNH ĐĂNG NHẬP DÀNH RIÊNG CHO QUẢN TRỊ & NHÂN VIÊN ============
// Tách biệt hoàn toàn, không gộp chung với khách hàng
const LoginView = ({ onLogin, onBackToCustomer }) => {
  const { staffAccounts } = useRestaurant();
  const ADMIN_ACCOUNTS = staffAccounts;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    await new Promise(r => setTimeout(r, 400)); // simulate API

    const account = ADMIN_ACCOUNTS.find(
      a => a.username === username.trim() && a.password === password
    );

    if (account) {
      onLogin(account);
    } else {
      setError('Tên đăng nhập hoặc mật khẩu không chính xác!');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)]">
      <div className="w-full max-w-md animate-fade-in">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-[var(--brand)] rounded-2xl shadow-sm mb-3">
            <UtensilsCrossed className="w-8 h-8 text-[#1F1B16]" />
          </div>
          <h1 className="text-2xl font-black text-[var(--text)] tracking-wide">VỊ NGON RESTAURANT</h1>
          <div className="inline-flex items-center gap-1.5 bg-[var(--brand-soft)] px-3 py-2 rounded-full text-[#8A3100] text-sm font-semibold mt-2 border border-orange-200">
            <Shield className="w-3.5 h-3.5" /> Cổng Quản Trị & Điều Phối Nội Bộ
          </div>
          <p className="text-[var(--text-muted)] text-sm mt-2">Dành riêng cho Thu ngân, Đầu bếp và Quản lý</p>
        </div>

        {/* Card Form */}
        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-7 border border-[var(--border)]">
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {/* Username Input */}
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1.5 block">
                Tài khoản nội bộ
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(''); }}
                  placeholder="admin, kitchen, manager..."
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl text-sm focus:border-orange-700 focus:outline-none transition-colors"
                  autoComplete="username"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label className="text-sm font-bold text-gray-700 mb-1.5 block">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="Nhập mật khẩu..."
                  className="w-full pl-10 pr-11 py-3 border border-gray-300 rounded-xl text-sm focus:border-orange-700 focus:outline-none transition-colors"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-gray-500 hover:text-gray-900"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-800 px-3.5 py-2 rounded-xl text-sm">
                <span>⚠️</span> {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !username || !password}
              className="w-full min-h-12 bg-[var(--brand)] hover:bg-[#D84F08] disabled:opacity-50 text-[#1F1B16] py-3 rounded-xl font-bold text-sm transition-all btn-press shadow-sm flex items-center justify-center gap-2 mt-1"
            >
              {loading ? (
                <>
                  <div className="spinner w-4 h-4 border-2 border-white/30 border-t-white" />
                  Đang đăng nhập...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  Đăng nhập Quản Trị / Bếp
                </>
              )}
            </button>
          </form>

          {/* Back to Customer Link */}
          {onBackToCustomer && (
            <div className="mt-4 pt-4 border-t border-gray-100 text-center">
              <button
                type="button"
                onClick={onBackToCustomer}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-orange-800 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại giao diện Khách hàng gọi món
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-[var(--text-muted)] text-sm mt-5">
          © 2026 Vị Ngon Smart Restaurant POS & KDS Management
        </p>
      </div>
    </div>
  );
};

export default LoginView;
