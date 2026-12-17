import React, { useState } from 'react';
import { X, Briefcase, Printer, CheckCircle, AlertCircle } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';

const ShiftCloseModal = ({ isOpen, onClose, currentStaff }) => {
  const { shiftState, shiftHistory, invoices, openShift, closeShift } = useRestaurant();
  const [openingInput, setOpeningInput] = useState(String(shiftState?.openingCash || 2000000));
  const [countedCash, setCountedCash] = useState('');
  const [note, setNote] = useState('');
  const [closedRecord, setClosedRecord] = useState(null);

  if (!isOpen) return null;

  const shiftOpenedAt = new Date(shiftState?.openedAt || 0).getTime();
  const paidInvoices = invoices.filter(i =>
    i.status === 'paid' && new Date(i.createdAt).getTime() >= shiftOpenedAt
  );
  const cashSales = paidInvoices.filter(i => i.paymentMethod === 'cash').reduce((s, i) => s + i.total, 0);
  const transferSales = paidInvoices.filter(i => i.paymentMethod === 'transfer').reduce((s, i) => s + i.total, 0);
  const cardSales = paidInvoices.filter(i => i.paymentMethod === 'card').reduce((s, i) => s + i.total, 0);
  const expectedCash = (shiftState?.openingCash || 0) + cashSales;
  const countedNum = Number(countedCash) || 0;
  const diff = countedCash !== '' ? countedNum - expectedCash : 0;

  const handleCloseShift = (e) => {
    e.preventDefault();
    const rec = closeShift({ countedCash: countedNum, note });
    setClosedRecord(rec);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl text-dark-900 animate-scale-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 sm:p-5 bg-dark-900 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-lg">KẾT CA THU NGÂN & ĐỐI SOÁT QUỸ</h2>
              <p className="text-xs text-gray-300">
                Ca hiện tại: <b>{shiftState.shiftId}</b> · Nhân viên: <b>{shiftState.cashierName}</b>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {shiftState.status === 'closed' && !closedRecord ? (
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 space-y-3 text-center">
              <p className="font-black text-sm">Ca làm việc trước đã chốt. Mở ca thu ngân mới:</p>
              <div className="max-w-xs mx-auto space-y-2">
                <label className="text-xs font-bold text-gray-600 block">Tiền mặt đầu ca (Quỹ lẻ):</label>
                <input
                  type="number"
                  value={openingInput}
                  onChange={e => setOpeningInput(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-black text-center"
                />
                <button
                  onClick={() => openShift(openingInput, currentStaff?.name)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs btn-press"
                >
                  Mở ca làm việc mới
                </button>
              </div>
            </div>
          ) : closedRecord ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-800 font-black text-base">
                  <CheckCircle className="w-5 h-5" /> Biên bản Kết ca {closedRecord.shiftId}
                </div>
                <button onClick={() => window.print()} className="px-3 py-1.5 rounded-xl bg-dark-900 text-white text-xs font-bold flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> In biên bản
                </button>
              </div>
              <div className="bg-white rounded-xl p-3 font-mono text-xs space-y-1 border border-emerald-100">
                <div className="flex justify-between"><span>Tiền đầu ca:</span><span>{formatPrice(closedRecord.openingCash)}</span></div>
                <div className="flex justify-between"><span>Doanh thu Tiền mặt:</span><span>{formatPrice(closedRecord.cashSales)}</span></div>
                <div className="flex justify-between"><span>Doanh thu VietQR:</span><span>{formatPrice(closedRecord.transferSales)}</span></div>
                <div className="flex justify-between"><span>Doanh thu Thẻ:</span><span>{formatPrice(closedRecord.cardSales)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Tiền mặt lý thuyết:</span><span>{formatPrice(closedRecord.expectedCash)}</span></div>
                <div className="flex justify-between font-bold"><span>Tiền mặt thực đếm:</span><span>{formatPrice(closedRecord.countedCash)}</span></div>
                <div className={`flex justify-between font-black ${closedRecord.diff === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  <span>Chênh lệch:</span>
                  <span>{closedRecord.diff >= 0 ? `+${formatPrice(closedRecord.diff)}` : formatPrice(closedRecord.diff)}</span>
                </div>
              </div>
              <button onClick={() => { setClosedRecord(null); openShift(2000000, currentStaff?.name); }} className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs">
                Mở ca mới tiếp theo
              </button>
            </div>
          ) : (
            <form onSubmit={handleCloseShift} className="space-y-4">
              {/* Thiết lập nhanh tiền đầu ca */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-gray-500 block">Tiền mặt đầu ca hiện tại:</span>
                  <span className="font-black text-base text-dark-900">{formatPrice(shiftState.openingCash)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={openingInput}
                    onChange={e => setOpeningInput(e.target.value)}
                    className="w-32 px-2.5 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => openShift(openingInput, currentStaff?.name)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-gray-300 text-xs font-bold hover:bg-gray-100"
                  >
                    Cập nhật đầu ca
                  </button>
                </div>
              </div>

              {/* Đối soát doanh thu trong ca */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                  <span className="text-[11px] font-bold text-amber-800 block">💵 Tiền mặt bán</span>
                  <span className="font-black text-sm text-amber-900">{formatPrice(cashSales)}</span>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-800 block">📱 Chuyển khoản QR</span>
                  <span className="font-black text-sm text-emerald-900">{formatPrice(transferSales)}</span>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
                  <span className="text-[11px] font-bold text-blue-800 block">💳 Quẹt thẻ</span>
                  <span className="font-black text-sm text-blue-900">{formatPrice(cardSales)}</span>
                </div>
              </div>

              <div className="bg-dark-900 text-white rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-300 block">Tiền mặt lý thuyết trong két (Đầu ca + Bán tiền mặt):</span>
                  <span className="font-black text-xl text-emerald-400">{formatPrice(expectedCash)}</span>
                </div>
                <span className="text-xs text-gray-400">{paidInvoices.length} hóa đơn</span>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs font-black block">Nhập số tiền mặt thực đếm cuối ca (VNĐ) *</label>
                <input
                  type="number"
                  required
                  value={countedCash}
                  onChange={e => setCountedCash(e.target.value)}
                  placeholder={`VD: ${expectedCash}`}
                  className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl text-sm font-black outline-none focus:border-emerald-500"
                />
                {countedCash !== '' && (
                  <div className={`p-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    diff === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                  }`}>
                    <AlertCircle className="w-4 h-4" />
                    <span>
                      Chênh lệch két: {diff === 0 ? 'Khớp 100% (0đ)' : diff > 0 ? `Dư +${formatPrice(diff)}` : `Thiếu ${formatPrice(diff)}`}
                    </span>
                  </div>
                )}
                <input
                  type="text"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Ghi chú bàn giao ca (nếu có chênh lệch)..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              <button type="submit" className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm btn-press shadow-lg">
                Xác nhận Chốt Ca & In Biên Bản
              </button>
            </form>
          )}

          {shiftHistory.length > 0 && (
            <div className="pt-3 border-t border-gray-200 space-y-2">
              <h4 className="text-xs font-black text-gray-500 uppercase">Lịch sử các ca đã chốt ({shiftHistory.length})</h4>
              {shiftHistory.map((sh, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex justify-between text-xs">
                  <span><b>{sh.shiftId}</b> · {sh.cashierName}</span>
                  <span className="font-bold">Thực đếm: {formatPrice(sh.countedCash)} (Lệch: {formatPrice(sh.diff)})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShiftCloseModal;
