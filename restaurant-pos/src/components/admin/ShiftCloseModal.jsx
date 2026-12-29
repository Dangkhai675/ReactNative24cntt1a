import React, { useMemo, useState } from 'react';
import { Printer, CheckCircle, AlertCircle, Lock, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';
import { selectRevenueByPaymentMethod } from '../../utils/restaurantSelectors';
import { CASH_DENOMINATIONS } from '../../utils/kitchenUtils';
import Modal, { useModalPresence } from '../ui/Modal';
import ManagerPinModal from './ManagerPinModal';

const parseCashInput = value => Number(String(value).replace(/\D/g, '')) || 0;
const formatCashInput = value => String(value).replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const ShiftCloseModal = ({ isOpen, onClose, currentStaff }) => {
  const {
    shiftState, shiftHistory, invoices, payments, tables, cashMovements,
    openShift, closeShift, addCashMovement, updateShiftOpeningCash, addToast,
  } = useRestaurant();
  const isPresent = useModalPresence(isOpen);
  const [openingInput, setOpeningInput] = useState(() => formatCashInput(shiftState?.openingCash || 2000000));
  const [showOpeningPin, setShowOpeningPin] = useState(false);
  const [useDenominations, setUseDenominations] = useState(true);
  const [denomCounts, setDenomCounts] = useState(() => Object.fromEntries(CASH_DENOMINATIONS.map(d => [d, ''])));
  const [countedCash, setCountedCash] = useState('');
  const [note, setNote] = useState('');
  const [closedRecord, setClosedRecord] = useState(null);
  const [allowCarryOpenTables, setAllowCarryOpenTables] = useState(false);

  // Phiếu thu/chi trong ca
  const [moveType, setMoveType] = useState('out');
  const [moveAmount, setMoveAmount] = useState('');
  const [moveReason, setMoveReason] = useState('');

  const denomTotal = useMemo(
    () => CASH_DENOMINATIONS.reduce((sum, d) => sum + d * (Number(denomCounts[d]) || 0), 0),
    [denomCounts]
  );

  if (!isPresent) return null;

  const shiftOpenedAt = new Date(shiftState?.openedAt || 0).getTime();
  // Quy tắc hóa đơn thuộc ca: khớp shiftId hoặc (dữ liệu cũ không có shiftId và createdAt >= openedAt)
  const paidInvoices = invoices.filter(i => (
    i.status === 'paid' && (i.shiftId === shiftState?.shiftId || (!i.shiftId && new Date(i.createdAt).getTime() >= shiftOpenedAt))
  ));
  const sales = selectRevenueByPaymentMethod(paidInvoices, payments);
  const walletSales = paidInvoices.reduce((s, inv) => {
    if (inv.paymentBreakdown?.wallet) return s + Number(inv.paymentBreakdown.wallet);
    return inv.paymentMethod === 'wallet' ? s + Number(inv.amountDue ?? inv.total ?? 0) : s;
  }, 0);
  const shiftMovements = cashMovements.filter(m => (
    m.shiftId === shiftState?.shiftId || (!m.shiftId && new Date(m.createdAt).getTime() >= shiftOpenedAt)
  ));
  const cashIn = shiftMovements.filter(m => m.type === 'in').reduce((s, m) => s + Number(m.amount || 0), 0);
  const cashOut = shiftMovements.filter(m => m.type === 'out').reduce((s, m) => s + Number(m.amount || 0), 0);
  const cashRefunds = shiftMovements.filter(m => m.type === 'refund').reduce((s, m) => s + Number(m.amount || 0), 0);
  const expectedCash = (shiftState?.openingCash || 0) + sales.cash + cashIn - cashOut - cashRefunds;

  const hasCountedInput = useDenominations ? denomTotal > 0 || Object.values(denomCounts).some(v => v !== '') : countedCash !== '';
  const countedNum = useDenominations ? denomTotal : parseCashInput(countedCash);
  const diff = hasCountedInput ? countedNum - expectedCash : 0;

  const openUnpaidTables = tables.filter(t => ['occupied', 'attention', 'open'].includes(t.status) && Number(t.totalAmount || 0) > 0);

  const handleCloseShift = (e) => {
    e.preventDefault();
    if (openUnpaidTables.length > 0 && !allowCarryOpenTables) {
      addToast(`⚠️ Còn ${openUnpaidTables.length} bàn chưa thanh toán! Thanh toán trước hoặc tick chuyển sang ca sau.`, 'warning');
      return;
    }
    if (diff !== 0 && !note.trim()) {
      addToast('❌ Quỹ đang lệch, bắt buộc nhập ghi chú lý do chênh lệch!', 'error');
      return;
    }
    const rec = closeShift({
      countedCash: countedNum,
      denominations: useDenominations ? denomCounts : null,
      note: note.trim(),
      carriedTables: openUnpaidTables.map(t => ({ id: t.id, name: t.name, totalAmount: t.totalAmount })),
    });
    setClosedRecord(rec);
  };

  const handleAddCashMove = (e) => {
    e.preventDefault();
    if (addCashMovement({ type: moveType, amount: parseCashInput(moveAmount), reason: moveReason })) {
      setMoveAmount('');
      setMoveReason('');
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Kết ca thu ngân, thu/chi két & kiểm đếm mệnh giá"
        description={`Ca ${shiftState.shiftId} · Thu ngân: ${shiftState.cashierName}`}
        width="840px"
        className="animate-scale-up"
      >
        <div className="space-y-4">
          {shiftState.status === 'closed' && !closedRecord ? (
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 space-y-3 text-center">
              <p className="font-black text-sm">Ca làm việc trước đã chốt. Mở ca thu ngân mới:</p>
              <div className="max-w-xs mx-auto space-y-2">
                <label className="text-xs font-bold text-gray-600 block">Tiền mặt đầu ca (Quỹ lẻ):</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={openingInput}
                  onChange={e => setOpeningInput(formatCashInput(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm font-black text-center"
                />
                <button
                  onClick={() => openShift(parseCashInput(openingInput), currentStaff?.name)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs btn-press"
                >
                  Mở ca làm việc mới (Khóa sau khi mở)
                </button>
              </div>
            </div>
          ) : closedRecord ? (
            <div className="space-y-3">
              <div className="thermal-print-root">
                <div className="thermal-receipt bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-800 font-black text-base">
                      <CheckCircle className="w-5 h-5" /> Biên bản Kết ca {closedRecord.shiftId}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-3 font-mono text-xs space-y-1 border border-emerald-100">
                    <div className="flex justify-between"><span>Thu ngân:</span><span>{closedRecord.cashierName}</span></div>
                    <div className="flex justify-between"><span>Tiền đầu ca:</span><span>{formatPrice(closedRecord.openingCash)}</span></div>
                    <div className="flex justify-between"><span>Doanh thu Tiền mặt:</span><span>{formatPrice(closedRecord.cashSales)}</span></div>
                    <div className="flex justify-between"><span>Doanh thu VietQR:</span><span>{formatPrice(closedRecord.transferSales)}</span></div>
                    <div className="flex justify-between"><span>Doanh thu Thẻ:</span><span>{formatPrice(closedRecord.cardSales)}</span></div>
                    {closedRecord.walletSales > 0 && <div className="flex justify-between"><span>Ví điện tử:</span><span>{formatPrice(closedRecord.walletSales)}</span></div>}
                    <div className="flex justify-between text-emerald-700"><span>Phiếu thu trong ca:</span><span>+{formatPrice(closedRecord.cashIn || 0)}</span></div>
                    <div className="flex justify-between text-red-700"><span>Phiếu chi trong ca:</span><span>-{formatPrice(closedRecord.cashOut || 0)}</span></div>
                    <div className="flex justify-between text-red-700"><span>Hoàn tiền mặt:</span><span>-{formatPrice(closedRecord.cashRefunds || 0)}</span></div>
                    <div className="flex justify-between font-bold border-t pt-1"><span>Tiền mặt lý thuyết:</span><span>{formatPrice(closedRecord.expectedCash)}</span></div>
                    <div className="flex justify-between font-bold"><span>Tiền mặt thực đếm:</span><span>{formatPrice(closedRecord.countedCash)}</span></div>
                    <div className={`flex justify-between font-black ${closedRecord.diff === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      <span>Chênh lệch:</span>
                      <span>{closedRecord.diff >= 0 ? `+${formatPrice(closedRecord.diff)}` : formatPrice(closedRecord.diff)}</span>
                    </div>
                    {closedRecord.note && <p className="pt-1 border-t text-gray-600">Ghi chú: {closedRecord.note}</p>}
                    {closedRecord.carriedTables?.length > 0 && (
                      <p className="pt-1 border-t text-amber-800">Bàn chuyển ca sau: {closedRecord.carriedTables.map(t => t.name).join(', ')}</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => window.print()} className="flex-1 py-2.5 rounded-xl bg-dark-900 text-white text-xs font-bold flex items-center justify-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> In biên bản K80
                </button>
                <button onClick={() => { setClosedRecord(null); openShift(2000000, currentStaff?.name); }} className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs">
                  Mở ca mới tiếp theo
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCloseShift} className="space-y-4">
              {/* Tiền đầu ca (khóa sau khi mở, sửa cần PIN quản lý) */}
              <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-gray-500 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Tiền mặt đầu ca (đã khóa):
                  </span>
                  <span className="font-black text-base text-dark-900">{formatPrice(shiftState.openingCash)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={openingInput}
                    onChange={e => setOpeningInput(formatCashInput(e.target.value))}
                    className="w-32 px-2.5 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpeningPin(true)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-gray-300 text-xs font-bold hover:bg-gray-100 flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3" /> Sửa (PIN)
                  </button>
                </div>
              </div>

              {/* Đối soát doanh thu theo phương thức */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200">
                  <span className="text-[11px] font-bold text-amber-800 block">💵 Tiền mặt</span>
                  <span className="font-black text-sm text-amber-900">{formatPrice(sales.cash)}</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-800 block">📱 VietQR</span>
                  <span className="font-black text-sm text-emerald-900">{formatPrice(sales.transfer)}</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200">
                  <span className="text-[11px] font-bold text-blue-800 block">💳 Thẻ</span>
                  <span className="font-black text-sm text-blue-900">{formatPrice(sales.card)}</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-purple-50 border border-purple-200">
                  <span className="text-[11px] font-bold text-purple-800 block">👛 Ví điện tử</span>
                  <span className="font-black text-sm text-purple-900">{formatPrice(walletSales)}</span>
                </div>
              </div>

              {/* Phiếu thu / chi tiền mặt trong ca */}
              <div className="bg-blue-50/60 border border-blue-200 rounded-2xl p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black text-blue-900">Phiếu thu / chi tiền mặt trong ca</span>
                  <span className="font-bold text-gray-700">
                    Thu: <b className="text-emerald-700">+{formatPrice(cashIn)}</b> · Chi: <b className="text-red-700">-{formatPrice(cashOut)}</b> · Hoàn tiền: <b className="text-red-700">-{formatPrice(cashRefunds)}</b>
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={moveType} onChange={e => setMoveType(e.target.value)} className="bg-white border border-blue-200 rounded-xl px-2.5 py-1.5 font-bold">
                    <option value="out">Chi tiền mặt (-)</option>
                    <option value="in">Thu thêm (+)</option>
                  </select>
                  <input type="text" inputMode="numeric" value={moveAmount} onChange={e => setMoveAmount(formatCashInput(e.target.value))} placeholder="Số tiền (đ)" className="w-32 px-2.5 py-1.5 bg-white border border-blue-200 rounded-xl font-bold" />
                  <input type="text" value={moveReason} onChange={e => setMoveReason(e.target.value)} placeholder="Lý do (VD: mua đá, giao hàng nhanh...)" className="flex-1 min-w-[160px] px-2.5 py-1.5 bg-white border border-blue-200 rounded-xl" />
                  <button type="button" onClick={handleAddCashMove} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold flex items-center gap-1">
                    {moveType === 'in' ? <ArrowDownCircle className="w-3.5 h-3.5" /> : <ArrowUpCircle className="w-3.5 h-3.5" />}
                    Ghi phiếu
                  </button>
                </div>
                {shiftMovements.filter(m => m.type !== 'sale').length > 0 && (
                  <div className="max-h-24 overflow-y-auto space-y-1 pt-1">
                    {shiftMovements.filter(m => m.type !== 'sale').map(m => (
                      <div key={m.id} className="flex justify-between bg-white px-2.5 py-1 rounded-lg border border-blue-100">
                        <span className="truncate">{m.type === 'in' ? '🟢 THU' : m.type === 'refund' ? '↩️ HOÀN' : '🔴 CHI'} · {m.reason}</span>
                        <span className={`font-mono font-bold ${m.type === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                          {m.type === 'in' ? '+' : '-'}{formatPrice(m.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-dark-900 text-white rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-300 block">Tiền mặt lý thuyết (Đầu ca + Bán TM + Thu − Chi − Hoàn TM):</span>
                  <span className="font-black text-xl text-emerald-400">{formatPrice(expectedCash)}</span>
                </div>
                <span className="text-xs text-gray-400">{paidInvoices.length} hóa đơn</span>
              </div>

              {/* Cảnh báo bàn chưa thanh toán */}
              {openUnpaidTables.length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs space-y-2">
                  <p className="font-black text-amber-900">
                    ⚠️ Đang còn {openUnpaidTables.length} bàn có món chưa thanh toán: {openUnpaidTables.map(t => `${t.name} (${formatPrice(t.totalAmount)})`).join(', ')}
                  </p>
                  <label className="flex items-center gap-2 font-bold text-amber-900 cursor-pointer">
                    <input type="checkbox" checked={allowCarryOpenTables} onChange={e => setAllowCarryOpenTables(e.target.checked)} className="accent-amber-600 h-4 w-4" />
                    Xác nhận bàn giao các bàn chưa thanh toán này sang ca sau
                  </label>
                </div>
              )}

              {/* Kiểm đếm theo mệnh giá hoặc nhập tổng */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black">Kiểm đếm tiền mặt thực tế cuối ca</label>
                  <button type="button" onClick={() => setUseDenominations(v => !v)} className="text-xs font-bold text-blue-600 underline">
                    {useDenominations ? 'Nhập tổng nhanh' : 'Đếm theo mệnh giá'}
                  </button>
                </div>

                {useDenominations ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-gray-50 p-3 rounded-2xl border border-gray-200 text-xs">
                    {CASH_DENOMINATIONS.map(denom => (
                      <label key={denom} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-gray-200">
                        <span className="font-mono font-bold text-gray-700">{formatPrice(denom)}</span>
                        <input
                          type="number"
                          min="0"
                          value={denomCounts[denom]}
                          onChange={e => setDenomCounts(prev => ({ ...prev, [denom]: e.target.value }))}
                          placeholder="0"
                          className="w-16 text-right font-black border-b border-gray-300 outline-none"
                        />
                      </label>
                    ))}
                    <div className="col-span-2 sm:col-span-3 flex justify-between font-black text-sm pt-2 border-t border-gray-200">
                      <span>Tổng tiền thực đếm:</span>
                      <span className="text-emerald-700">{formatPrice(denomTotal)}</span>
                    </div>
                  </div>
                ) : (
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={countedCash}
                    onChange={e => setCountedCash(formatCashInput(e.target.value))}
                    placeholder={`VD: ${formatCashInput(expectedCash)}`}
                    className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl text-sm font-black outline-none focus:border-emerald-500"
                  />
                )}

                {hasCountedInput && (
                  <div className={`p-3.5 rounded-xl font-bold flex items-center justify-between gap-3 ${
                    diff === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                  }`}>
                    <span className="flex items-center gap-2 text-sm"><AlertCircle className="w-5 h-5" />
                      Chênh lệch két: {diff === 0 ? 'Khớp 100% (0đ)' : diff > 0 ? `Dư +${formatPrice(diff)}` : `Thiếu ${formatPrice(diff)}`}
                    </span>
                    <strong className="text-xl tabular-nums">
                      {diff === 0 ? '0đ' : diff > 0 ? `+${formatPrice(diff)}` : formatPrice(diff)}
                    </strong>
                  </div>
                )}

                <input
                  type="text"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder={diff !== 0 ? 'BẮT BUỘC ghi chú lý do chênh lệch...' : 'Ghi chú bàn giao ca (tùy chọn)...'}
                  className={`w-full px-3 py-2 border rounded-xl text-xs ${diff !== 0 && !note.trim() ? 'border-red-400 bg-red-50/40' : 'border-gray-200'}`}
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
                <div key={i} className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap justify-between gap-2 text-xs">
                  <span><b>{sh.shiftId}</b> · {sh.cashierName} · {sh.invoiceCount || 0} HĐ</span>
                  <span className="font-bold">Thực đếm: {formatPrice(sh.countedCash)} (<span className={sh.diff === 0 ? 'text-emerald-700' : 'text-red-600'}>Lệch: {formatPrice(sh.diff)}</span>)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <ManagerPinModal
        isOpen={showOpeningPin}
        title="Xác thực sửa tiền đầu ca"
        subtitle="Ca đã mở và khóa quỹ đầu ca. Cần PIN Quản lý (1234) để thay đổi."
        onClose={() => setShowOpeningPin(false)}
        onVerified={() => updateShiftOpeningCash(parseCashInput(openingInput))}
      />
    </>
  );
};

export default ShiftCloseModal;
