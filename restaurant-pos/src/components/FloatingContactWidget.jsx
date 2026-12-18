import React, { useState } from 'react';
import { Phone, MessageCircle, ChevronUp, X, ExternalLink } from 'lucide-react';
import Modal from './ui/Modal';

const FloatingContactWidget = () => {
  const [showZaloModal, setShowZaloModal] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const phoneNumber = '0326986694';
  const phoneFormatted = '0326.986.694';
  const facebookUrl = 'https://www.facebook.com/share/1A4Z3GzTxN/';
  const zaloUrl = `https://zalo.me/${phoneNumber}`;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <div className="fixed left-3.5 bottom-[calc(88px+env(safe-area-inset-bottom))] sm:bottom-8 z-40 flex flex-col items-center gap-2.5 select-none animate-fade-in">
        {contactOpen && (
          <div className="mb-1 flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-white p-2 shadow-lg">
            <a href={`tel:${phoneNumber}`} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--brand-soft)]">
              <Phone className="h-4 w-4 text-[var(--brand)]" /> Gọi
            </a>
            <button type="button" onClick={() => setShowZaloModal(true)} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--brand-soft)]">
              <MessageCircle className="h-4 w-4 text-[var(--brand)]" /> Zalo
            </button>
            <a href={facebookUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--brand-soft)]">
              <ExternalLink className="h-4 w-4 text-[var(--brand)]" /> Facebook
            </a>
          </div>
        )}
        <button
          type="button"
          aria-expanded={contactOpen}
          onClick={() => setContactOpen(value => !value)}
          className="min-h-11 h-12 px-4 rounded-full bg-[var(--brand)] text-[#1F1B16] flex items-center justify-center gap-2 shadow-md hover:scale-105 transition-transform"
          title="Liên hệ nhà hàng"
        >
          {contactOpen ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
          <span className="text-sm font-bold">Liên hệ</span>
        </button>
      </div>

      <div className="hidden sm:flex fixed left-3.5 bottom-8 z-40">
        <button
          type="button"
          onClick={scrollToTop}
          className="w-11 h-11 rounded-full bg-white border border-[var(--border)] text-[var(--text)] flex items-center justify-center shadow-sm hover:bg-[var(--brand-soft)] transition-all"
          title="Lên đầu trang"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      </div>

      {/* ================= MODAL HIỂN THỊ MÃ QR ZALO (DANH THIẾP ĐĂNG KHẢI) ================= */}
      {showZaloModal && (
        <Modal
          isOpen
          onClose={() => setShowZaloModal(false)}
          title="Danh thiếp Zalo"
          description="Quét mã bằng ứng dụng Zalo hoặc chọn cách liên hệ bên dưới."
          width="440px"
        >
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#0068ff] text-sm font-black text-white">Zalo</div>
            {/* Ảnh mã QR Zalo thực tế của Đăng Khải */}
            <div className="mx-auto max-w-[280px] rounded-2xl overflow-hidden border-2 border-blue-100 bg-white p-1 shadow-md">
              <img
                src={`${import.meta.env.BASE_URL}zalo-qr.jpg?v=2`}
                alt="Mã QR Zalo Đăng Khải"
                loading="lazy"
                decoding="async"
                className="w-full h-auto rounded-xl object-contain shadow-inner"
              />
            </div>

            {/* Thông tin liên hệ */}
            <div className="bg-blue-50/80 rounded-2xl p-3 border border-blue-100 text-left">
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
                className="w-full min-h-11 bg-[#0068ff] hover:bg-[#0054cc] text-white py-2.5 px-4 rounded-xl font-black text-sm transition-all shadow-md flex items-center justify-center gap-2 btn-press"
              >
                <span>Nhắn tin Zalo ngay</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <a
                href={`tel:${phoneNumber}`}
                className="w-full min-h-11 bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 px-4 rounded-xl font-black text-sm transition-all shadow-md flex items-center justify-center gap-2 btn-press"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Gọi điện trực tiếp ({phoneFormatted})</span>
              </a>
            </div>
        </div>
        </Modal>
      )}
    </>
  );
};

export default FloatingContactWidget;
