import React, { useState } from 'react';
import { X, Receipt, Search, Printer, RotateCcw, Lock } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';
import ManagerPinModal from './ManagerPinModal';

const InvoiceHistoryModal = ({ isOpen, onClose, isManager }) => {
  const { invoices, refundInvoice, addToast } = useRestaurant();
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundTargetId, setRefundTargetId] = useState(null);
  const [showPinModal, setShowPinModal] = useState(false);

  if (!isOpen) return null;

  const filtered = invoices.filter(inv => {
    const q = query.trim().toLowerCase();
    const matchQ = !q || inv.id.toLowerCase().includes(q) || inv.tableName.toLowerCase().includes(q) || (inv.cashierName || '').toLowerCase().includes(q);
    const invDate = new Date(inv.createdAt).toISOString().slice(0, 10);
    const matchDate = !dateFilter || invDate === dateFilter;
    return matchQ && matchDate;
  });

  const handleRequestRefund = (invId) => {
    if (!refundReason.trim()) {
      addToast('❌ Vui lòng nhập lý do hủy / hoàn tiền!', 'error');
      return;
    }
    if (isManager) {
      refundInvoice(invId, refundReason.trim());
      setRefundTargetId(null);
      setRefundReason('');
      setSelectedInvoice(null);
    } else {
      setShowPinModal(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl text-dark-900 animate-scale-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 sm:p-5 bg-dark-900 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-300">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-lg">LỊCH SỬ HÓA ĐƠN & HOÀN TIỀN</h2>
              <p className="text-xs text-gray-300">Tìm kiếm theo mã/bàn/ngày, in lại hóa đơn & hoàn tiền có PIN Quản lý</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="p-3.5 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center gap-2 flex-shrink-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Tìm mã HD-2026..., Bàn 03, Thu ngân..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-blue-500"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
            className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold"
          />
          {dateFilter && (
            <button onClick={() => setDateFilter('')} className="text-xs text-red-500 font-bold">Xóa lọc ngày</button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 grid md:grid-cols-2 gap-4">
          {/* Danh sách */}
          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <p className="text-center text-gray-400 py-10 text-sm">Không tìm thấy hóa đơn nào.</p>
            ) : (
              filtered.map(inv => (
                <div
                  key={inv.id}
                  onClick={() => setSelectedInvoice(inv)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    selectedInvoice?.id === inv.id
                      ? 'border-blue-500 bg-blue-50/70'
                      : inv.status === 'refunded'
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-gray-200 bg-gray-50 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-xs text-blue-700">{inv.id}</span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      inv.status === 'refunded' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {inv.status === 'refunded' ? 'Đã hủy / Hoàn tiền' : 'Đã thanh toán'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-xs">
                    <span className="font-bold">{inv.tableName} · {inv.cashierName}</span>
                    <span className="font-black text-dark-900">{formatPrice(inv.total)}</span>
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {new Date(inv.createdAt).toLocaleString('vi-VN')} · {inv.paymentMethod === 'cash' ? '💵 Tiền mặt' : inv.paymentMethod === 'transfer' ? '📱 VietQR' : '💳 Thẻ'}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Chi tiết & In lại / Hoàn tiền */}
          <div className="bg-gray-50 rounded-2xl border border-gray-200 p-4 flex flex-col justify-between">
            {!selectedInvoice ? (
              <div className="text-center py-16 text-gray-400 text-xs">
                Bấm vào một hóa đơn bên trái để xem chi tiết, in lại hoặc hủy hoàn tiền.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <div>
                    <h4 className="font-black text-sm font-mono">{selectedInvoice.id}</h4>
                    <p className="text-xs text-gray-500">{selectedInvoice.tableName} · Thu ngân: {selectedInvoice.cashierName}</p>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="px-3 py-1.5 rounded-xl bg-dark-900 text-white text-xs font-bold flex items-center gap-1 btn-press"
                  >
                    <Printer className="w-3.5 h-3.5" /> In lại
                  </button>
                </div>

                <div className="bg-white rounded-xl p-3 border border-gray-200 font-mono text-xs space-y-1.5">
                  {(selectedInvoice.items || []).map((it, i) => (
                    <div key={i} className="flex justify-between">
                      <span>{it.name} x{it.quantity}</span>
                      <span>{formatPrice((it.price || 0) * it.quantity)}</span>
                    </div>
                  ))}
                  <div className="border-t border-dashed border-gray-300 pt-2 space-y-1">
                    <div className="flex justify-between text-gray-500">
                      <span>Tạm tính</span>
                      <span>{formatPrice(selectedInvoice.subtotal)}</span>
                    </div>
                    {selectedInvoice.discountAmount > 0 && (
                      <div className="flex justify-between text-red-500">
                        <span>Giảm giá ({selectedInvoice.discountCode})</span>
                        <span>-{formatPrice(selectedInvoice.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-gray-500">
                      <span>VAT (8%)</span>
                      <span>{formatPrice(selectedInvoice.vat)}</span>
                    </div>
                    <div className="flex justify-between font-black text-sm pt-1 border-t border-gray-200">
                      <span>TỔNG CỘNG</span>
                      <span className="text-orange-600">{formatPrice(selectedInvoice.total)}</span>
                    </div>
                  </div>
                </div>

                {selectedInvoice.status === 'refunded' ? (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold">
                    ↩️ Đã hủy & hoàn tiền · Lý do: {selectedInvoice.refundReason}
                  </div>
                ) : (
                  <div className="pt-2 space-y-2 border-t border-gray-200">
                    {refundTargetId === selectedInvoice.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={refundReason}
                          onChange={e => setRefundReason(e.target.value)}
                          placeholder="Nhập lý do hủy / hoàn tiền (bắt buộc)..."
                          className="w-full px-3 py-2 bg-white border border-red-300 rounded-xl text-xs outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRequestRefund(selectedInvoice.id)}
                            className="flex-1 py-2 rounded-xl bg-red-600 text-white text-xs font-black flex items-center justify-center gap-1"
                          >
                            {!isManager && <Lock className="w-3.5 h-3.5" />}
                            Xác nhận Hoàn tiền
                          </button>
                          <button
                            onClick={() => setRefundTargetId(null)}
                            className="px-3 py-2 rounded-xl bg-gray-200 text-xs font-bold"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setRefundTargetId(selectedInvoice.id)}
                        className="w-full py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-black text-xs flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isManager ? 'Hủy hóa đơn & Hoàn tiền' : 'Hủy hóa đơn / Hoàn tiền (Cần PIN Quản lý)'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <ManagerPinModal
        isOpen={showPinModal}
        title="Xác thực Hoàn tiền / Hủy Hóa đơn"
        subtitle="Thu ngân không có quyền tự hủy hóa đơn. Vui lòng nhập PIN Quản lý (1234)."
        onClose={() => setShowPinModal(false)}
        onVerified={() => {
          if (refundTargetId && refundReason.trim()) {
            refundInvoice(refundTargetId, refundReason.trim());
            setRefundTargetId(null);
            setRefundReason('');
            setSelectedInvoice(null);
          }
        }}
      />
    </div>
  );
};

export default InvoiceHistoryModal;
