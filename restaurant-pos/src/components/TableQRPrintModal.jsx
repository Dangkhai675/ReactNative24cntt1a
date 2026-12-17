import React, { useState } from 'react';
import { QrCode, Printer, X, Globe, Wifi, Phone, MapPin, Check, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';

const TABLE_TOKENS = {
  1: 'tok_b01_secure_a89f',
  2: 'tok_b02_secure_c41e',
  3: 'tok_b03_secure_f92d',
  4: 'tok_b04_secure_e17a',
  5: 'tok_b05_secure_7b31',
  6: 'tok_b06_secure_d84c',
  7: 'tok_b07_secure_39fa',
  8: 'tok_b08_secure_62cd',
  9: 'tok_b09_secure_a10b',
  10: 'tok_b10_secure_f582',
  11: 'tok_b11_secure_884e',
  12: 'tok_b12_secure_e491',
};

const TableQRPrintModal = ({ isOpen, onClose }) => {
  const { tables, restaurantInfo, addToast } = useRestaurant();
  // Domain HTTPS Cloudflare toàn cầu giúp điện thoại quét từ mọi nơi (Wi-Fi, 4G, 5G)
  const CLOUDFLARE_DOMAIN = 'https://publication-walked-thats-digital.trycloudflare.com';

  const getInitialDomain = () => {
    if (typeof window === 'undefined') return CLOUDFLARE_DOMAIN;
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return CLOUDFLARE_DOMAIN;
    }
    return window.location.origin;
  };

  const [domain, setDomain] = useState(getInitialDomain());
  const [selectedTableId, setSelectedTableId] = useState('all'); // 'all' or table id
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const getTableUrl = (tableId) => {
    const token = TABLE_TOKENS[tableId] || `tok_b${tableId}_demo`;
    return `${domain.replace(/\/$/, '')}/?table=${tableId}&token=${token}&view=qr`;
  };

  const getQrImgUrl = (tableId) => {
    const targetUrl = encodeURIComponent(getTableUrl(tableId));
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${targetUrl}&margin=10`;
  };

  const tablesToPrint = selectedTableId === 'all' 
    ? tables 
    : tables.filter(t => t.id === Number(selectedTableId));

  const handleCopyLink = (tableId) => {
    const url = getTableUrl(tableId);
    navigator.clipboard.writeText(url);
    setCopied(true);
    addToast(`📋 Đã sao chép liên kết Bàn ${tableId}!`, 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div 
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        {/* Header (Ẩn khi in ấn) */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-dark-900 to-dark-800 text-white print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/20 border border-primary-500/40 flex items-center justify-center text-primary-400">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-lg">BỘ IN MÃ QR ĐỂ BÀN THEO TÊN MIỀN</h2>
              <p className="text-xs text-gray-300">Tạo standee thẻ bàn chuẩn in ấn A5/A6 có QR code cho khách quét</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Cấu hình Tên miền & Bộ lọc (Ẩn khi in) */}
        <div className="p-4 bg-gray-50 border-b border-gray-200 space-y-2 print:hidden">
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div className="flex-1 min-w-[300px]">
              <label className="text-xs font-bold text-gray-700 block mb-1">
                🌐 Tên miền tạo QR (Domain URL để điện thoại quét):
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Globe className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={domain}
                    onChange={e => setDomain(e.target.value)}
                    placeholder="http://192.168.1.109:5173 hoặc https://nhahang.vn"
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-mono font-bold text-dark-900 focus:outline-none focus:border-primary-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">Chọn bàn cần in:</label>
                <select
                  value={selectedTableId}
                  onChange={e => setSelectedTableId(e.target.value)}
                  className="bg-white border border-gray-300 rounded-xl px-3 py-1.5 text-xs font-bold text-dark-900 focus:outline-none"
                >
                  <option value="all">In tất cả 12 bàn</option>
                  {tables.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.capacity} chỗ - {t.area})</option>
                  ))}
                </select>
              </div>

              <button
                onClick={handlePrint}
                className="mt-5 bg-primary-500 hover:bg-primary-600 text-white px-5 py-2 rounded-xl text-xs font-black shadow-lg shadow-primary-500/20 flex items-center gap-2 btn-press"
              >
                <Printer className="w-4 h-4" /> IN BẢN STANDEE
              </button>
            </div>
          </div>

          {/* Quick presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
            <span className="text-gray-500 font-bold">Gợi ý chọn nhanh:</span>
            <button
              type="button"
              onClick={() => setDomain('http://192.168.1.109:5173')}
              className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg font-bold transition-all"
            >
              📶 Wi-Fi Nội Bộ (192.168.1.109:5173)
            </button>
            <button
              type="button"
              onClick={() => setDomain('https://hot-bobcats-wish.loca.lt')}
              className="px-2.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-lg font-bold transition-all"
            >
              🌍 Link Online 4G/5G (loca.lt)
            </button>
            <button
              type="button"
              onClick={() => setDomain(window.location.origin)}
              className="px-2.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-bold transition-all"
            >
              💻 {window.location.origin}
            </button>
          </div>
        </div>

        {/* Khung xem trước Standee (Xem và In ra máy in) */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-100 print:bg-white print:p-0 print:m-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-4">
            {tablesToPrint.map(table => {
              const qrImg = getQrImgUrl(table.id);
              const tableUrl = getTableUrl(table.id);

              return (
                <div
                  key={table.id}
                  className="bg-white rounded-3xl p-6 border-2 border-orange-200 shadow-md flex flex-col items-center text-center relative overflow-hidden print:border-gray-800 print:rounded-2xl print:break-inside-avoid print:shadow-none"
                >
                  {/* Dải trang trí đầu thẻ */}
                  <div className="w-full py-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-2xl mb-4 shadow-sm">
                    <h3 className="font-black text-base tracking-wide uppercase">{restaurantInfo.name}</h3>
                    <p className="text-[10px] text-orange-100 font-medium tracking-wider">{restaurantInfo.slogan}</p>
                  </div>

                  {/* Số bàn nổi bật */}
                  <div className="inline-block px-6 py-1.5 rounded-full bg-dark-900 text-white font-black text-lg mb-3 shadow">
                    {table.name.toUpperCase()}
                  </div>

                  {/* Ảnh QR Code */}
                  <div className="p-3 bg-white border-2 border-orange-400 rounded-2xl shadow-inner mb-3 relative group">
                    <img
                      src={qrImg}
                      alt={`QR Code ${table.name}`}
                      className="w-44 h-44 object-contain rounded-lg"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-white/90 rounded-xl transition-all print:hidden">
                      <button
                        onClick={() => handleCopyLink(table.id)}
                        className="bg-dark-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow"
                      >
                        <Copy className="w-3.5 h-3.5" /> Sao chép link
                      </button>
                    </div>
                  </div>

                  {/* Hướng dẫn khách */}
                  <div className="space-y-1 mb-4">
                    <p className="font-black text-xs text-dark-900 flex items-center justify-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-primary-500" />
                      QUÉT MÃ ĐỂ XEM MENU & ĐẶT MÓN
                    </p>
                    <p className="text-[11px] text-gray-500 max-w-xs leading-tight">
                      Dùng Camera điện thoại hoặc Zalo để gọi món nhanh chóng không cần chờ nhân viên.
                    </p>
                  </div>

                  {/* Thông tin tiện ích: Wifi & Hotline */}
                  <div className="w-full pt-3 border-t border-dashed border-gray-300 flex justify-between items-center text-[10px] text-gray-600 font-semibold px-2">
                    <span className="flex items-center gap-1">
                      <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                      Wifi: <strong>{restaurantInfo.wifiSsid}</strong> | Pass: <strong>{restaurantInfo.wifiPass}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-primary-500" />
                      Hotline: <strong>{restaurantInfo.hotline}</strong>
                    </span>
                  </div>

                  {/* URL in nhỏ dưới chân thẻ */}
                  <div className="mt-2 text-[9px] text-gray-400 font-mono truncate max-w-full">
                    {tableUrl}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-4 border-t border-gray-100 bg-white flex justify-between items-center print:hidden">
          <span className="text-xs text-gray-500">
            Khuyên dùng: In ra giấy ảnh hoặc bìa cứng khổ A5/A6 rồi đặt vào chân đế mica tại bàn.
          </span>
          <div className="flex gap-2">
            <button
              onClick={handlePrint}
              className="bg-primary-500 hover:bg-primary-600 text-white px-5 py-2 rounded-xl text-xs font-black shadow flex items-center gap-1.5 btn-press"
            >
              <Printer className="w-4 h-4" /> In ngay ({tablesToPrint.length} bàn)
            </button>
            <button
              onClick={onClose}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-xl text-xs font-bold btn-press"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TableQRPrintModal;
