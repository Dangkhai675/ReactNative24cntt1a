import React, { useEffect, useState } from 'react';
import { X, Receipt, CreditCard, Bell, Users, CheckCircle, Tag, Phone, Building2 } from 'lucide-react';
import { formatPrice, roundToNearestThousand } from '../data/mockData';
import { t } from '../data/i18n';

const CustomerBillModal = ({
  isOpen,
  onClose,
  table,
  cart = [],
  appliedDiscount,
  activeMember,
  settings = {},
  companyInvoice = {},
  onSaveCompanyInvoice,
  onLookupMember,
  onClearDiscount,
  onRequestCashier,
  onOpenVietQR,
  onOpenBillSplitter,
  onOpenMember,
  lang = 'vi',
  darkMode = false,
  largeText = false,
}) => {
  const [cashierRequested, setCashierRequested] = useState(false);
  const [phoneLookup, setPhoneLookup] = useState(activeMember?.phone || '');
  const [lookupError, setLookupError] = useState('');
  const [showCompanyForm, setShowCompanyForm] = useState(Boolean(companyInvoice?.taxCode || companyInvoice?.companyName));
  const [invoiceForm, setInvoiceForm] = useState({
    taxCode: companyInvoice?.taxCode || '',
    companyName: companyInvoice?.companyName || '',
    companyAddress: companyInvoice?.companyAddress || '',
  });
  const [invoiceSaved, setInvoiceSaved] = useState(false);

  useEffect(() => {
    setInvoiceForm({
      taxCode: companyInvoice?.taxCode || '',
      companyName: companyInvoice?.companyName || '',
      companyAddress: companyInvoice?.companyAddress || '',
    });
  }, [companyInvoice?.taxCode, companyInvoice?.companyName, companyInvoice?.companyAddress]);

  useEffect(() => {
    if (!isOpen) return undefined;
    setLookupError('');
    setInvoiceSaved(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sentOrders = (table?.currentOrder || []).filter(item => item.status !== 'cancelled');
  const sentSubtotal = sentOrders.reduce((sum, item) => {
    const toppingCost = (item.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
    return sum + (item.price + toppingCost) * item.quantity;
  }, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const baseSubtotal = sentSubtotal > 0 ? sentSubtotal : cartSubtotal;

  let discountAmount = 0;
  let discountLabel = '';
  if (appliedDiscount) {
    if (appliedDiscount.type === 'voucher') {
      discountAmount = Math.min(baseSubtotal, appliedDiscount.value);
      discountLabel = appliedDiscount.label;
    } else if (appliedDiscount.type === 'discount') {
      discountAmount = Math.round((baseSubtotal * appliedDiscount.value) / 100);
      discountLabel = `${appliedDiscount.code} (-${appliedDiscount.value}%)`;
    }
  } else if (activeMember?.discount) {
    discountAmount = Math.round((baseSubtotal * activeMember.discount) / 100);
    discountLabel = `Thẻ ${activeMember.tier?.toUpperCase()} (-${activeMember.discount}%)`;
  }

  const afterDiscount = Math.max(0, baseSubtotal - discountAmount);
  const serviceFee = Math.round(afterDiscount * (Number(settings.serviceFeePercent) || 0) / 100);
  const vatRate = Number(settings.vatRate ?? 8);
  const vat = settings.priceIncludesVat ? 0 : Math.round((afterDiscount + serviceFee) * vatRate / 100);
  const totalBeforeRounding = afterDiscount + serviceFee + vat;
  const finalTotal = roundToNearestThousand(totalBeforeRounding, settings.roundingUnit);
  const roundingAdjustment = finalTotal - totalBeforeRounding;

  const cardBg = darkMode ? 'bg-gray-900 text-gray-100 border-gray-700' : 'bg-white text-gray-900 border-gray-100';
  const subBg = darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500';

  const handleQuickLookup = (e) => {
    e.preventDefault();
    const found = onLookupMember?.(phoneLookup);
    if (!found) {
      setLookupError('Chưa tìm thấy SĐT thành viên. Bạn có thể bấm "Thành viên" để đăng ký nhanh.');
    } else {
      setLookupError('');
    }
  };

  const handleSaveCompany = (e) => {
    e.preventDefault();
    onSaveCompanyInvoice?.(invoiceForm);
    setInvoiceSaved(true);
    setTimeout(() => setInvoiceSaved(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[rgba(31,27,22,0.5)] backdrop-blur-sm animate-fade-in p-0 md:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-bill-title"
        tabIndex={-1}
        className={`w-full max-w-md rounded-t-[20px] md:rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92dvh] md:max-h-[calc(100dvh-32px)] pb-[env(safe-area-inset-bottom)] animate-slide-up ${cardBg}`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-4 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 id="customer-bill-title" className={`font-black ${largeText ? 'text-lg' : 'text-base'}`}>{t(lang, 'billTitle')}</h3>
              <p className="text-[11px] text-emerald-100 font-semibold">{table?.name || 'Bàn 05'} · Phiếu tạm tính trực tuyến</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="w-11 h-11 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Danh sách món tạm tính */}
          <div className={`rounded-2xl p-3.5 border space-y-2 ${subBg}`}>
            <div className="flex items-center justify-between text-xs font-black border-b border-gray-200/30 pb-2">
              <span>Chi tiết món đã gọi ({sentOrders.length})</span>
              {cart.length > 0 && (
                <span className="text-[10px] text-amber-500 font-bold">+ {cart.length} món chưa gửi bếp</span>
              )}
            </div>

            {sentOrders.length === 0 ? (
              <p className={`text-xs py-4 text-center ${textMuted}`}>
                Chưa có món nào gửi bếp. {cart.length > 0 ? `Đang tạm tính ${cart.length} món trong giỏ.` : ''}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {sentOrders.map((it, idx) => {
                  const toppingCost = (it.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
                  return (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="truncate flex-1 pr-2">
                        <b>{it.quantity}x</b> {it.name} {it.round ? <span className={`text-[10px] ${textMuted}`}>(#{it.round})</span> : ''}
                      </span>
                      <span className="font-bold flex-shrink-0">{formatPrice((it.price + toppingCost) * it.quantity)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tra cứu thành viên nhanh bằng SĐT */}
          <form onSubmit={handleQuickLookup} className={`rounded-2xl p-3 border space-y-2 ${subBg}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-purple-600" />
                <span>Tra cứu SĐT thành viên (giảm 5%–20% & tích điểm)</span>
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="tel"
                inputMode="tel"
                value={phoneLookup}
                onChange={e => setPhoneLookup(e.target.value)}
                placeholder="VD: 0901234567..."
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
              />
              <button type="submit" className="rounded-xl bg-purple-600 px-3 py-2 text-xs font-black text-white">
                Áp dụng
              </button>
            </div>
            {lookupError && <p className="text-[11px] text-amber-600 font-semibold">{lookupError}</p>}
            {activeMember && (
              <p className="text-[11px] font-bold text-emerald-600">
                ✓ {activeMember.name} · Hạng {activeMember.tier?.toUpperCase()} (-{activeMember.discount}%) · {activeMember.points} điểm
              </p>
            )}
          </form>

          {/* Áp ưu đãi thành viên / Voucher */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMember?.();
              }}
              className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                darkMode ? 'bg-gray-800 border-gray-700 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{discountLabel ? `Đang áp: ${discountLabel}` : 'Chọn Voucher / Ví Thành viên'}</span>
            </button>
            {appliedDiscount && (
              <button
                type="button"
                onClick={onClearDiscount}
                className="px-2.5 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-bold"
              >
                Gỡ
              </button>
            )}
          </div>

          {/* Bảng tổng tiền */}
          <div className={`rounded-2xl p-4 border space-y-2 text-xs ${subBg}`}>
            <div className="flex justify-between">
              <span className={textMuted}>{t(lang, 'subtotal')}</span>
              <span className="font-bold">{formatPrice(baseSubtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-500 font-bold">
                <span>{t(lang, 'discount')} ({discountLabel})</span>
                <span>-{formatPrice(discountAmount)}</span>
              </div>
            )}
            {serviceFee > 0 && (
              <div className="flex justify-between">
                <span className={textMuted}>Phí phục vụ ({settings.serviceFeePercent}%)</span>
                <span className="font-bold">{formatPrice(serviceFee)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className={textMuted}>
                {t(lang, 'vat')} ({vatRate}%) {settings.priceIncludesVat ? '· Đã gồm trong giá' : ''}
              </span>
              <span className="font-bold">{settings.priceIncludesVat ? 'Đã gồm' : formatPrice(vat)}</span>
            </div>
            {roundingAdjustment !== 0 && (
              <div className="flex justify-between">
                <span className={textMuted}>Làm tròn đến {settings.roundingUnit ?? 1000}đ</span>
                <span className="font-bold">{roundingAdjustment > 0 ? '+' : ''}{formatPrice(roundingAdjustment)}</span>
              </div>
            )}
            <div className="flex justify-between items-center border-t border-gray-200/30 pt-2.5 mt-2">
              <span className={`font-black ${largeText ? 'text-base' : 'text-sm'}`}>{t(lang, 'totalDue')}</span>
              <span className="font-black text-xl text-orange-500">{formatPrice(finalTotal)}</span>
            </div>
          </div>

          {/* Thông tin xuất hóa đơn công ty */}
          <div className={`rounded-2xl border p-3 ${subBg}`}>
            <button
              type="button"
              onClick={() => setShowCompanyForm(prev => !prev)}
              className="w-full flex items-center justify-between text-xs font-black"
            >
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                <span>{t(lang, 'companyInvoiceTitle')}</span>
              </span>
              <span className="text-blue-600">{showCompanyForm ? 'Thu gọn' : 'Nhập MST'}</span>
            </button>
            {showCompanyForm && (
              <form onSubmit={handleSaveCompany} className="mt-3 space-y-2">
                <input
                  type="text"
                  value={invoiceForm.taxCode}
                  onChange={e => setInvoiceForm(f => ({ ...f, taxCode: e.target.value }))}
                  placeholder="Mã số thuế (VD: 0312345678)"
                  className={`w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                />
                <input
                  type="text"
                  value={invoiceForm.companyName}
                  onChange={e => setInvoiceForm(f => ({ ...f, companyName: e.target.value }))}
                  placeholder="Tên công ty / đơn vị"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                />
                <input
                  type="text"
                  value={invoiceForm.companyAddress}
                  onChange={e => setInvoiceForm(f => ({ ...f, companyAddress: e.target.value }))}
                  placeholder="Địa chỉ xuất hóa đơn"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                />
                <div className="flex items-center justify-between gap-2">
                  <button type="submit" className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-black text-white">
                    Lưu thông tin hóa đơn
                  </button>
                  {invoiceSaved && <span className="text-[11px] font-bold text-emerald-600">✓ Đã lưu vào phiên bàn</span>}
                </div>
              </form>
            )}
          </div>

          {cashierRequested && (
            <div className="bg-blue-500/15 border border-blue-400/40 text-blue-600 rounded-2xl p-3 text-xs font-bold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              <span>{t(lang, 'cashierNotified')} Bàn đã chuyển trạng thái chờ thanh toán.</span>
            </div>
          )}

          {/* Các nút hành động thanh toán */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={finalTotal === 0}
              onClick={() => {
                onClose();
                onOpenVietQR?.(finalTotal);
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-40 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 btn-press"
            >
              <CreditCard className="w-4 h-4" />
              <span>{t(lang, 'payVietQR')} ({formatPrice(finalTotal)})</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCashierRequested(true);
                  onRequestCashier?.();
                }}
                className={`py-3 px-2.5 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-1.5 btn-press ${
                  darkMode ? 'bg-gray-800 border-gray-700 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-700'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="truncate">{t(lang, 'requestCashier')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBillSplitter?.();
                }}
                className={`py-3 px-2.5 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-1.5 btn-press ${
                  darkMode ? 'bg-gray-800 border-gray-700 text-purple-300' : 'bg-purple-50 border-purple-200 text-purple-700'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span className="truncate">{t(lang, 'splitBill')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerBillModal;
