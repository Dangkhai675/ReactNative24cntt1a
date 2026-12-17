import React, { useState } from 'react';
import {
  UtensilsCrossed, Eye, EyeOff, Lock, User,
  Shield, ArrowRight, ArrowLeft, CheckCircle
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

  const quickFill = (acc) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #1E1E24 0%, #2d2535 40%, #1a2535 100%)' }}
    >
      {/* Decorative background blurs */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fade-in">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl shadow-xl shadow-orange-500/30 mb-3">
            <UtensilsCrossed className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-wide">VỊ NGON RESTAURANT</h1>
          <div className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-orange-300 text-xs font-semibold mt-2 border border-white/10">
            <Shield className="w-3.5 h-3.5" /> Cổng Quản Trị & Điều Phối Nội Bộ
          </div>
          <p className="text-gray-400 text-xs mt-1">Dành riêng cho Thu ngân, Đầu bếp và Quản lý</p>
        </div>

        {/* Card Form */}
        <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-7 border border-gray-100">
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            {/* Quick Fill Demo Accounts */}
            <div>
              <p className="text-xs text-gray-400 mb-2 font-medium flex items-center gap-1">
                <span>⚡</span> Chọn nhanh tài khoản demo để đăng nhập:
              </p>
              <div className="flex flex-col gap-1.5">
                {ADMIN_ACCOUNTS.map(acc => (
                  <button
                    type="button"
                    key={acc.username}
                    onClick={() => quickFill(acc)}
                    className="flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-orange-50 hover:border-orange-200 border border-gray-200 rounded-xl transition-all text-left group"
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm ${
                        acc.role === 'kitchen' ? 'bg-emerald-100' : 'bg-blue-100'
                      }`}>
                        {acc.role === 'kitchen' ? '👨‍🍳' : '💻'}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-700 group-hover:text-orange-600">{acc.name}</p>
                        <p className="text-[11px] text-gray-400">{acc.title} · tài khoản: <code className="text-gray-600 font-mono font-bold">{acc.username}</code></p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-orange-400" />
                  </button>
                ))}
              </div>
            </div>

            {/* Username Input */}
            <div>
              <label className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5 block">
                Tài khoản nội bộ
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(''); }}
                  placeholder="admin, kitchen, manager..."
                  className="w-full pl-10 pr-4 py-2.5 border-2 border-gray-200 rounded-xl text-xs sm:text-sm focus:border-orange-500 focus:outline-none transition-colors"
                  autoComplete="username"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label className="text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5 block">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="Nhập mật khẩu..."
                  className="w-full pl-10 pr-11 py-2.5 border-2 border-gray-200 rounded-xl text-xs sm:text-sm focus:border-orange-500 focus:outline-none transition-colors"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-3.5 py-2 rounded-xl text-xs">
                <span>⚠️</span> {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !username || !password}
              className="w-full bg-gradient-to-r from-gray-900 to-gray-800 hover:from-black hover:to-gray-900 disabled:opacity-50 text-white py-3 rounded-xl font-bold text-xs sm:text-sm transition-all btn-press shadow-lg flex items-center justify-center gap-2 mt-1"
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-orange-600 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại giao diện Khách hàng gọi món
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-gray-500 text-xs mt-5">
          © 2026 Vị Ngon Smart Restaurant POS & KDS Management
        </p>
      </div>
    </div>
  );
};

export default LoginView;
