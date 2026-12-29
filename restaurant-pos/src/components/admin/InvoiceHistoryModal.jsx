import React, { useMemo, useState } from 'react';
import { Receipt, Search, Printer, RotateCcw, Lock, Download } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';
import { formatVietnamDateTime, getVietnamDateKey } from '../../utils/restaurantSelectors';
import { exportInvoicesToCsv, formatPaymentBreakdownSummary, PAYMENT_METHOD_LABELS } from '../../utils/kitchenUtils';
import ManagerPinModal from './ManagerPinModal';
import Modal, { useModalPresence } from '../ui/Modal';
import Badge from '../ui/Badge';

const InvoiceHistoryModal = ({ isOpen, onClose, isManager }) => {
  const { invoices, refundInvoice, addToast, restaurantInfo } = useRestaurant();
  const isPresent = useModalPresence(isOpen);
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [cashierFilter, setCashierFilter] = useState('all');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundTargetId, setRefundTargetId] = useState(null);
  const [showPinModal, setShowPinModal] = useState(false);

  const cashierOptions = useMemo(
    () => [...new Set(invoices.map(inv => inv.cashierName).filter(Boolean))],
    [invoices]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices
      .filter(inv => {
        const matchQ = !q
          || inv.id.toLowerCase().includes(q)
          || String(inv.tableName || '').toLowerCase().includes(q)
          || String(inv.cashierName || '').toLowerCase().includes(q)
          || String(inv.bookingCode || '').toLowerCase().includes(q);
        const invDate = getVietnamDateKey(inv.createdAt);
        const matchFrom = !fromDate || invDate >= fromDate;
        const matchTo = !toDate || invDate <= toDate;
        const matchMethod = methodFilter === 'all'
          || inv.paymentMethod === methodFilter
          || (inv.paymentBreakdown && Number(inv.paymentBreakdown[methodFilter] || 0) > 0);
        const matchStatus = statusFilter === 'all' || inv.status === statusFilter;
        const matchCashier = cashierFilter === 'all' || inv.cashierName === cashierFilter;
        return matchQ && matchFrom && matchTo && matchMethod && matchStatus && matchCashier;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [invoices, query, fromDate, toDate, methodFilter, statusFilter, cashierFilter]);

  const filteredTotal = useMemo(
    () => filtered.filter(i => i.status === 'paid').reduce((sum, i) => sum + Number(i.total || 0), 0),
    [filtered]
  );
  const filteredActualCollected = useMemo(
    () => filtered.filter(i => i.status === 'paid').reduce((sum, i) => sum + Number(i.amountDue ?? (i.total || 0) - (i.depositDeducted || 0)), 0),
    [filtered]
  );

  if (!isPresent) return null;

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

  const handleExportCsv = () => {
    exportInvoicesToCsv(filtered, `hoa-don-${fromDate || 'tat-ca'}.csv`);
    addToast(`📊 Đã xuất ${filtered.length} hóa đơn ra file CSV (mở bằng Excel)!`, 'success');
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Lịch sử hóa đơn, in lại K80 & hoàn tiền"
        description="Lọc đa tiêu chí, xem tổng tiền, xuất CSV/Excel và hoàn tiền có PIN quản lý."
        width="1160px"
        className="animate-scale-up"
      >
        {/* Search & Filters */}
        <div className="p-3.5 bg-gray-50 border-b border-gray-200 space-y-2.5 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Tìm mã HD-..., bàn, thu ngân, mã đặt bàn..."
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-blue-500"
              />
            </div>
            <select value={methodFilter} onChange={e => setMethodFilter(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold">
              <option value="all">Mọi phương thức</option>
              <option value="cash">Tiền mặt</option>
              <option value="transfer">VietQR</option>
              <option value="card">Thẻ</option>
              <option value="wallet">Ví điện tử</option>
              <option value="mixed">Hỗn hợp</option>
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold">
              <option value="all">Mọi trạng thái</option>
              <option value="paid">Đã thanh toán</option>
              <option value="refunded">Đã hủy / Hoàn tiền</option>
            </select>
            <select value={cashierFilter} onChange={e => setCashierFilter(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-bold">
              <option value="all">Mọi thu ngân</option>
              {cashierOptions.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2 py-1.5 text-xs font-bold" title="Từ ngày" />
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2 py-1.5 text-xs font-bold" title="Đến ngày" />
            {(fromDate || toDate || methodFilter !== 'all' || statusFilter !== 'all' || cashierFilter !== 'all') && (
              <button type="button" onClick={() => { setFromDate(''); setToDate(''); setMethodFilter('all'); setStatusFilter('all'); setCashierFilter('all'); }} className="text-xs text-red-600 font-bold">
                Xóa lọc
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-bold text-gray-700">Kết quả: <b>{filtered.length}</b> hóa đơn</span>
              <span className="font-bold text-orange-700">Tổng HĐ đã TT: <b>{formatPrice(filteredTotal)}</b></span>
              <span className="font-bold text-emerald-700">Thực thu (sau trừ cọc): <b>{formatPrice(filteredActualCollected)}</b></span>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Xuất Excel / CSV
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 grid md:grid-cols-2 gap-4">
          {/* Danh sách */}
          <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <p className="text-center text-gray-400 py-10 text-sm">Không tìm thấy hóa đơn nào.</p>
            ) : (
              filtered.map(inv => (
                <div
                  key={inv.id}
                  onClick={() => setSelectedInvoice(inv)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                    selectedInvoice?.id === inv.id
                      ? 'border-orange-500 bg-orange-50'
                      : inv.status === 'refunded'
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-gray-200 bg-gray-50 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-xs text-blue-700">{inv.id}</span>
                    <Badge variant={inv.status === 'refunded' ? 'danger' : 'success'}>
                      {inv.status === 'refunded' ? 'Đã hủy / Hoàn tiền' : 'Đã thanh toán'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-xs">
                    <span className="font-bold">{inv.tableName} · {inv.cashierName}</span>
                    <span className="font-black text-dark-900">{formatPrice(inv.total)}</span>
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap gap-1.5">
                    <span>{formatVietnamDateTime(inv.createdAt)}</span>
                    <span>·</span>
                    <span>{PAYMENT_METHOD_LABELS[inv.paymentMethod] || inv.paymentMethod}</span>
                    {inv.shiftId && <span>· {inv.shiftId}</span>}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Chi tiết K80 & In lại / Hoàn tiền */}
          <div className="bg-gray-50 rounded-2xl border border-gray-200 p-4 flex flex-col justify-between">
            {!selectedInvoice ? (
              <div className="text-center py-16 text-gray-400 text-xs">
                Bấm vào một hóa đơn bên trái để xem chi tiết K80, in lại hoặc hủy hoàn tiền.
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
                    <Printer className="w-3.5 h-3.5" /> In lại K80
                  </button>
                </div>

                {/* Printable K80 Thermal Area */}
                <div className="thermal-print-root">
                  <div className="thermal-receipt bg-white rounded-xl p-3 border border-gray-200 font-mono text-xs space-y-1.5">
                    <div className="text-center border-b border-dashed border-gray-300 pb-2">
                      <p className="font-black text-sm">{restaurantInfo?.name || 'Vị Ngon Restaurant'}</p>
                      <p className="text-[10px] text-gray-500">{restaurantInfo?.address || ''}</p>
                      <p className="text-[10px] font-bold mt-1">
                        {selectedInvoice.status === 'refunded' ? '*** HÓA ĐƠN ĐÃ HỦY / HOÀN TIỀN ***' : '*** HÓA ĐƠN THANH TOÁN (BẢN IN LẠI) ***'}
                      </p>
                      <p className="text-[10px] text-gray-600">{selectedInvoice.id} · {selectedInvoice.tableName} · {formatVietnamDateTime(selectedInvoice.createdAt)}</p>
                    </div>
                    {(selectedInvoice.items || []).map((it, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span className="truncate">{it.name} x{it.quantity}</span>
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
                          <span>Giảm giá ({selectedInvoice.discountCode || `${selectedInvoice.discountPercent}%`})</span>
                          <span>-{formatPrice(selectedInvoice.discountAmount)}</span>
                        </div>
                      )}
                      {selectedInvoice.surcharge > 0 && (
                        <div className="flex justify-between text-gray-600">
                          <span>Phụ thu</span>
                          <span>{formatPrice(selectedInvoice.surcharge)}</span>
                        </div>
                      )}
                      {selectedInvoice.serviceFee > 0 && (
                        <div className="flex justify-between text-gray-600">
                          <span>Phí phục vụ ({selectedInvoice.serviceFeePercent || 0}%)</span>
                          <span>{formatPrice(selectedInvoice.serviceFee)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-gray-500">
                        <span>VAT</span>
                        <span>{formatPrice(selectedInvoice.vat)}</span>
                      </div>
                      <div className="flex justify-between font-black text-sm pt-1 border-t border-gray-200">
                        <span>TỔNG HÓA ĐƠN</span>
                        <span className="text-orange-600">{formatPrice(selectedInvoice.total)}</span>
                      </div>
                      {selectedInvoice.depositDeducted > 0 && (
                        <>
                          <div className="flex justify-between text-emerald-700 font-bold">
                            <span>Trừ cọc đặt bàn ({selectedInvoice.bookingCode || ''})</span>
                            <span>-{formatPrice(selectedInvoice.depositDeducted)}</span>
                          </div>
                          <div className="flex justify-between font-black text-sm text-emerald-700">
                            <span>THỰC THU</span>
                            <span>{formatPrice(selectedInvoice.amountDue ?? Math.max(0, selectedInvoice.total - selectedInvoice.depositDeducted))}</span>
                          </div>
                        </>
                      )}
                      <div className="border-t border-dashed border-gray-300 pt-1 text-[11px] text-gray-600 space-y-0.5">
                        <div className="flex justify-between">
                          <span>Thanh toán:</span>
                          <span className="font-bold">{formatPaymentBreakdownSummary(selectedInvoice)}</span>
                        </div>
                        {selectedInvoice.cashReceived > 0 && (
                          <>
                            <div className="flex justify-between"><span>Tiền khách đưa:</span><span>{formatPrice(selectedInvoice.cashReceived)}</span></div>
                            <div className="flex justify-between"><span>Tiền thối lại:</span><span>{formatPrice(selectedInvoice.changeGiven || 0)}</span></div>
                          </>
                        )}
                      </div>
                      {selectedInvoice.companyInvoice && (
                        <div className="border-t border-dashed border-gray-300 pt-2 text-[11px] text-blue-800 font-sans">
                          <b>Xuất HĐ công ty:</b> MST {selectedInvoice.companyInvoice.taxCode} · {selectedInvoice.companyInvoice.companyName}
                        </div>
                      )}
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
      </Modal>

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
    </>
  );
};

export default InvoiceHistoryModal;
