import React, { useState } from 'react';
import { Phone, MessageCircle, ChevronUp, X, ExternalLink, QrCode } from 'lucide-react';

const FloatingContactWidget = () => {
  const [showZaloModal, setShowZaloModal] = useState(false);

  const phoneNumber = '0326986694';
  const phoneFormatted = '0326.986.694';
  const facebookUrl = 'https://www.facebook.com/share/1A4Z3GzTxN/';
  const zaloUrl = `https://zalo.me/${phoneNumber}`;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* ================= CỤM NÚT LIÊN HỆ GÓC TRÁI MÀN HÌNH ================= */}
      <div className="fixed left-3.5 bottom-24 sm:bottom-8 z-40 flex flex-col items-center gap-2.5 select-none animate-fade-in">
        {/* 1. Nút Gọi Điện Thoại */}
        <a
          href={`tel:${phoneNumber}`}
          className="group relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/40 hover:scale-110 active:scale-95 transition-all"
          title={`Gọi ngay: ${phoneFormatted}`}
        >
          {/* Vòng sóng rung nhẹ */}
          <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-75 animate-ping pointer-events-none" />
          <Phone className="w-5 h-5 sm:w-6 sm:h-6 relative z-10 animate-bounce" />
          {/* Tooltip hiển thị số điện thoại khi rê chuột (Desktop) */}
          <span className="hidden sm:group-hover:inline-block absolute left-14 bg-gray-900 text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
            📞 Hotline: {phoneFormatted}
          </span>
        </a>

        {/* 2. Nút Zalo (Bấm để xem mã QR & Chat Zalo) */}
        <button
          type="button"
          onClick={() => setShowZaloModal(true)}
          className="group relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0068ff] hover:bg-[#0054cc] text-white flex items-center justify-center shadow-lg shadow-blue-500/40 hover:scale-110 active:scale-95 transition-all"
          title="Quét mã QR Zalo hoặc Nhắn tin Zalo"
        >
          {/* Logo chữ Zalo chuẩn */}
          <span className="font-black text-xs sm:text-sm tracking-tight leading-none">Zalo</span>
          {/* Tooltip */}
          <span className="hidden sm:group-hover:inline-block absolute left-14 bg-gray-900 text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
            💬 Quét QR / Nhắn Zalo
          </span>
        </button>

        {/* 3. Nút Facebook / Messenger */}
        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-gradient-to-tr from-[#0084ff] to-[#00c6ff] hover:brightness-110 text-white flex items-center justify-center shadow-lg shadow-sky-500/40 hover:scale-110 active:scale-95 transition-all"
          title="Nhắn tin qua Facebook"
        >
          {/* Icon Messenger / Facebook */}
          <svg className="w-5 h-5 sm:w-6 sm:h-6 fill-current" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.03 2 11c0 2.87 1.5 5.43 3.86 7.04v3.46l3.33-1.83c.9.25 1.84.38 2.81.38 5.52 0 10-4.03 10-9s-4.48-9-10-9zm1.06 12.13l-2.55-2.72-4.98 2.72 5.48-5.82 2.61 2.72 4.92-2.72-5.48 5.82z" />
          </svg>
          {/* Tooltip */}
          <span className="hidden sm:group-hover:inline-block absolute left-14 bg-gray-900 text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
            🌐 Facebook Fanpage
          </span>
        </a>

        {/* 4. Nút Cuộn Lên Đầu Trang */}
        <button
          type="button"
          onClick={scrollToTop}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-all"
          title="Lên đầu trang"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      </div>

      {/* ================= MODAL HIỂN THỊ MÃ QR ZALO (DANH THIẾP ĐĂNG KHẢI) ================= */}
      {showZaloModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowZaloModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-5 sm:p-6 max-w-sm w-full shadow-2xl animate-scale-up text-center relative border border-gray-100"
            onClick={e => e.stopPropagation()}
          >
            {/* Nút đóng */}
            <button
              onClick={() => setShowZaloModal(false)}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-all"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header Modal */}
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-xl bg-[#0068ff] text-white flex items-center justify-center font-black text-xs shadow-md">
                Zalo
              </div>
              <h3 className="text-base font-black text-gray-900">Danh Thiếp Zalo</h3>
            </div>

            <p className="text-xs text-gray-500 mb-3">
              Quét mã QR bằng ứng dụng Zalo trên điện thoại hoặc bấm nút chat trực tiếp bên dưới
            </p>

            {/* Ảnh mã QR Zalo thực tế của Đăng Khải */}
            <div className="rounded-2xl overflow-hidden border-2 border-blue-100 shadow-md p-1 bg-gradient-to-b from-blue-50 to-white max-w-[280px] mx-auto mb-4">
              <img
                src={`${import.meta.env.BASE_URL}zalo-qr.jpg?v=2`}
                alt="Mã QR Zalo Đăng Khải"
                className="w-full h-auto rounded-xl object-contain shadow-inner"
              />
            </div>

            {/* Thông tin liên hệ */}
            <div className="bg-blue-50/80 rounded-2xl p-3 border border-blue-100 mb-4 text-left">
              <div className="flex items-center justify-between text-xs font-bold text-gray-800 mb-1">
                <span>👤 Liên hệ:</span>
                <span className="text-blue-700 font-extrabold text-sm">Đăng Khải</span>
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                <span>📱 Số điện thoại / Zalo:</span>
                <a href={`tel:${phoneNumber}`} className="text-emerald-600 font-extrabold hover:underline">
                  {phoneFormatted}
                </a>
              </div>
            </div>

            {/* Nút hành động */}
            <div className="space-y-2">
              <a
                href={zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#0068ff] hover:bg-[#0054cc] text-white py-2.5 px-4 rounded-xl font-black text-xs transition-all shadow-md flex items-center justify-center gap-2 btn-press"
              >
                <span>Nhắn tin Zalo ngay</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href={`tel:${phoneNumber}`}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 px-4 rounded-xl font-black text-xs transition-all shadow-md flex items-center justify-center gap-2 btn-press"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Gọi điện trực tiếp ({phoneFormatted})</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default FloatingContactWidget;
