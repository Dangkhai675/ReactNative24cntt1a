import React, { useState } from 'react';
import { Smartphone, Calendar, Monitor, ChefHat, QrCode, X, Copy, Check, Wifi, Globe, ExternalLink } from 'lucide-react';

const ROLES = [
  {
    id: 'qr',
    label: 'Khách QR',
    icon: <Smartphone className="w-4 h-4" />,
    emoji: '📱',
    desc: 'Gọi món',
    color: 'from-orange-500 to-red-500',
  },
  {
    id: 'booking',
    label: 'Đặt bàn',
    icon: <Calendar className="w-4 h-4" />,
    emoji: '📅',
    desc: 'Online',
    color: 'from-purple-500 to-indigo-500',
  },
  {
    id: 'pos',
    label: 'Thu ngân',
    icon: <Monitor className="w-4 h-4" />,
    emoji: '💻',
    desc: 'Quản lý',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    id: 'kitchen',
    label: 'Bếp',
    icon: <ChefHat className="w-4 h-4" />,
    emoji: '👨‍🍳',
    desc: 'KDS',
    color: 'from-emerald-500 to-teal-500',
  },
];

const RoleSwitcher = ({ activeRole, onRoleChange }) => {
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [activeTab, setActiveTab] = useState('wifi'); // 'wifi' or 'online'
  const [copied, setCopied] = useState(false);

  // Link LAN IP chính xác của máy tính chạy web
  const lanUrl = 'http://192.168.1.109:5173/?table=5&token=tok_b05_secure_7b31&view=qr';
  // Link Online toàn cầu Cloudflare HTTPS (quét được từ mọi điện thoại 4G/5G/Wi-Fi không lo chặn)
  const onlineUrl = 'https://publication-walked-thats-digital.trycloudflare.com/?table=5&token=tok_b05_secure_7b31&view=qr';

  const currentUrl = activeTab === 'wifi' ? lanUrl : onlineUrl;
  const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(currentUrl)}&margin=10`;

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <div
        className="fixed top-3 left-1/2 -translate-x-1/2 z-[9998]"
        style={{ width: 'max-content' }}
      >
        <div className="glass-dark rounded-2xl px-2 py-1.5 flex items-center gap-1 shadow-2xl border border-white/10">
          <span className="text-gray-400 text-xs font-semibold px-2 hidden sm:block">Chuyển vai:</span>
          {ROLES.map(role => (
            <button
              key={role.id}
              onClick={() => onRoleChange(role.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all btn-press ${
                activeRole === role.id
                  ? `bg-gradient-to-r ${role.color} text-white shadow-lg`
                  : 'text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>{role.emoji}</span>
              <span className="hidden sm:inline">{role.label}</span>
              <span className="sm:hidden">{role.desc}</span>
            </button>
          ))}

          <div className="h-4 w-px bg-white/20 mx-1 hidden sm:block" />

          {/* Nút bật mã QR quét ngay bằng điện thoại */}
          <button
            onClick={() => setShowPhoneModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg hover:brightness-110 transition-all btn-press"
            title="Quét mã QR để mở giao diện gọi món trên điện thoại thật"
          >
            <QrCode className="w-4 h-4" />
            <span className="hidden sm:inline">Quét trên ĐT</span>
          </button>
        </div>
      </div>

      {/* Modal Quét Mã Cho Điện Thoại */}
      {showPhoneModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={() => setShowPhoneModal(false)}>
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl animate-scale-up text-dark-900" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <span className="font-black text-sm uppercase tracking-wider text-dark-900">📱 MỞ TRÊN ĐIỆN THOẠI</span>
              <button onClick={() => setShowPhoneModal(false)} className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>

            {/* Tabs chọn Wi-Fi hoặc 4G/5G Online */}
            <div className="flex bg-gray-100 p-1 rounded-xl mb-3 text-xs font-bold">
              <button
                onClick={() => setActiveTab('wifi')}
                className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all ${
                  activeTab === 'wifi' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-dark-900'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" /> 1. Cùng Wi-Fi
              </button>
              <button
                onClick={() => setActiveTab('online')}
                className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all ${
                  activeTab === 'online' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-dark-900'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> 2. 4G/5G Online
              </button>
            </div>

            {/* Ảnh mã QR */}
            <div className="p-3 bg-white border-2 border-emerald-500 rounded-2xl mx-auto flex items-center justify-center shadow-md mb-3">
              <img src={qrImg} alt="QR Code Khách Gọi Món" className="w-48 h-48 object-contain rounded-lg" />
            </div>

            {/* Hướng dẫn chi tiết */}
            {activeTab === 'wifi' ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-left space-y-1.5 mb-3 text-xs">
                <div className="flex items-start gap-1.5">
                  <span className="font-bold text-emerald-800">✓</span>
                  <span className="text-emerald-900">Điện thoại và máy tính cần bắt <strong>cùng 1 mạng Wi-Fi</strong>.</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="font-bold text-emerald-800">✓</span>
                  <span className="text-emerald-900">Mở Camera / Zalo quét mã để gọi món tại <strong>Bàn 05</strong>.</span>
                </div>
              </div>
            ) : (
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-left space-y-1.5 mb-3 text-xs">
                <div className="flex items-start gap-1.5">
                  <span className="font-bold text-blue-800">✓</span>
                  <span className="text-blue-900">Dành cho điện thoại dùng <strong>4G/5G</strong> hoặc mạng khác.</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="font-bold text-blue-800">✓</span>
                  <span className="text-blue-900">Nếu hiện trang xác nhận loca.lt, bấm <strong>"Click to Continue"</strong>.</span>
                </div>
              </div>
            )}

            {/* Link trực tiếp & copy */}
            <div className="bg-gray-100 rounded-xl p-2.5 flex items-center justify-between text-left mb-4">
              <span className="text-[10px] font-mono text-gray-700 truncate mr-2 font-bold">{currentUrl}</span>
              <button
                onClick={() => handleCopy(currentUrl)}
                className="bg-dark-900 hover:bg-black text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap btn-press"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
              </button>
            </div>

            <button
              onClick={() => setShowPhoneModal(false)}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-bold text-xs btn-press shadow"
            >
              Đã hiểu & Đóng
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default RoleSwitcher;
