import React, { useState } from 'react';
import { QrCode, Printer, X, Globe, Wifi, Phone, MapPin, Check, Copy, ExternalLink, Sparkles, RefreshCw } from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { getAppBaseUrl } from '../utils/appBaseUrl';
import Modal, { useModalPresence } from './ui/Modal';
import Button from './ui/Button';

const TableQRPrintModal = ({ isOpen, onClose }) => {
  const { tables, tableSessions, restaurantInfo, rotateTableQrToken, addToast } = useRestaurant();
  const isPresent = useModalPresence(isOpen);
  const getInitialDomain = () => {
    if (typeof window === 'undefined') return '';
    return getAppBaseUrl();
  };

  const [domain, setDomain] = useState(getInitialDomain());
  const [selectedTableId, setSelectedTableId] = useState('all'); // 'all' or table id
  const [copied, setCopied] = useState(false);

  if (!isPresent) return null;

  const getTableUrl = (tableId) => {
    const table = tables.find(item => item.id === Number(tableId));
    const session = tableSessions.find(item => (
      item.tableId === Number(tableId) && item.status === 'open' && item.id === table?.tableSessionId
    ));
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return '';
    const token = session.token;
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
    if (!url) {
      addToast(`Hãy mở Bàn ${tableId} trong POS trước khi tạo QR phiên.`, 'warning');
      return;
    }
    navigator.clipboard.writeText(url);
    setCopied(true);
    addToast(`📋 Đã sao chép liên kết Bàn ${tableId}!`, 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="In mã QR để bàn"
      description="Tạo standee A5/A6 có mã QR gọi món cho từng bàn."
      width="1200px"
      printable
      className="animate-scale-up"
      footer={(
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-[var(--text-muted)]">
            Khuyên dùng giấy ảnh hoặc bìa cứng khổ A5/A6, đặt vào chân đế mica.
          </span>
          <div className="flex gap-2">
            <Button onClick={handlePrint}><Printer className="w-4 h-4" />In ngay ({tablesToPrint.length} bàn)</Button>
            <Button variant="secondary" onClick={onClose}>Đóng</Button>
          </div>
        </div>
      )}
    >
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
                  <option value="all">In tất cả {tables.length} bàn</option>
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
              onClick={() => setDomain(getAppBaseUrl())}
              className="px-2.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-lg font-bold transition-all"
            >
              🌍 Website hiện tại (4G/5G)
            </button>
          </div>
        </div>

        {/* Khung xem trước Standee (Xem và In ra máy in) */}
        <div className="p-6 bg-gray-100 print:bg-white print:p-0 print:m-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-4">
            {tablesToPrint.map(table => {
              const tableUrl = getTableUrl(table.id);
              const qrImg = tableUrl ? getQrImgUrl(table.id) : '';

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
                    {tableUrl ? (
                      <>
                        <img
                          src={qrImg}
                          alt={`QR Code ${table.name}`}
                          className="w-44 h-44 object-contain rounded-lg"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 bg-white/90 rounded-xl transition-all print:hidden">
                          <button
                            onClick={() => handleCopyLink(table.id)}
                            className="bg-dark-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow"
                          >
                            <Copy className="w-3.5 h-3.5" /> Sao chép link
                          </button>
                          <button
                            type="button"
                            onClick={() => rotateTableQrToken?.(table.id)}
                            className="bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Đổi mã QR
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="w-44 h-44 flex flex-col items-center justify-center gap-2 px-4 text-xs font-bold text-amber-700">
                        <span>Mở bàn để tạo QR phiên hiệu lực.</span>
                        <button
                          type="button"
                          onClick={() => rotateTableQrToken?.(table.id)}
                          className="print:hidden px-3 py-1.5 rounded-lg bg-orange-600 text-white font-bold"
                        >
                          Cấp mã QR ngay
                        </button>
                      </div>
                    )}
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

    </Modal>
  );
};

export default TableQRPrintModal;
