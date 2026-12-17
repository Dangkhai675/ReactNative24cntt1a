import React, { useState } from 'react';
import { X, Calendar, QrCode, CheckCircle, XCircle, AlertTriangle, Search, Clock } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';

const BookingManagementModal = ({ isOpen, onClose }) => {
  const { bookings, tables, approveBooking, cancelBooking, checkInBooking } = useRestaurant();
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [checkInCode, setCheckInCode] = useState('');
  const [fallbackTableId, setFallbackTableId] = useState(1);

  if (!isOpen) return null;

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const today = new Date().toLocaleDateString('sv-SE');

  const isLateBooking = (b) => {
    if (b.status !== 'confirmed' || b.date !== today || !b.time) return false;
    const [hh, mm] = b.time.split(':').map(Number);
    if (isNaN(hh)) return false;
    const slotMinutes = hh * 60 + (mm || 0);
    // Quá 15 phút so với giờ hẹn trong cùng ngày hôm nay
    return nowMinutes - slotMinutes > 15;
  };

  const filtered = bookings.filter(b => {
    const matchStatus = statusFilter === 'all' || b.status === statusFilter;
    const matchDate = !dateFilter || b.date === dateFilter;
    return matchStatus && matchDate;
  });

  const handleQuickCheckIn = (e) => {
    e.preventDefault();
    if (!checkInCode.trim()) return;
    const ok = checkInBooking(checkInCode, fallbackTableId);
    if (ok) setCheckInCode('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl text-dark-900 animate-scale-up" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 sm:p-5 bg-dark-900 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-base sm:text-lg">QUẢN LÝ ĐẶT BÀN & CHECK-IN LỄ TÂN</h2>
              <p className="text-xs text-gray-300">Duyệt lịch theo ngày, quét mã VN-xxxxxx check-in & xử lý cọc</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Check-in Scanner Bar */}
        <form onSubmit={handleQuickCheckIn} className="p-3.5 bg-purple-50 border-b border-purple-100 flex flex-wrap items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1.5 text-xs font-black text-purple-900">
            <QrCode className="w-4 h-4 text-purple-600" />
            <span>Check-in nhanh mã vé:</span>
          </div>
          <input
            type="text"
            value={checkInCode}
            onChange={e => setCheckInCode(e.target.value)}
            placeholder="Nhập/quét mã VN-xxxxxx hoặc BK-001-AN..."
            className="flex-1 min-w-[180px] px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs font-mono font-bold outline-none focus:border-purple-500"
          />
          <select
            value={fallbackTableId}
            onChange={e => setFallbackTableId(Number(e.target.value))}
            className="bg-white border border-purple-200 rounded-xl px-2.5 py-1.5 text-xs font-bold"
          >
            {tables.map(t => (
              <option key={t.id} value={t.id}>{t.name} ({t.capacity} chỗ)</option>
            ))}
          </select>
          <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-1.5 rounded-xl text-xs font-black btn-press">
            Xếp bàn & Check-in
          </button>
        </form>

        {/* Filters */}
        <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { id: 'all', label: `Tất cả (${bookings.length})` },
              { id: 'pending', label: 'Chờ duyệt' },
              { id: 'confirmed', label: 'Đã xác nhận' },
              { id: 'checked_in', label: 'Đã nhận bàn' },
              { id: 'cancelled', label: 'Đã hủy' },
            ].map(st => (
              <button
                key={st.id}
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                  statusFilter === st.id ? 'bg-dark-900 text-white' : 'bg-white border border-gray-200 text-gray-600'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}
              className="bg-white border border-gray-200 rounded-xl px-2.5 py-1 text-xs font-bold"
            />
            {dateFilter && (
              <button onClick={() => setDateFilter('')} className="text-xs text-red-500 font-bold">Xóa ngày</button>
            )}
          </div>
        </div>

        {/* Bookings List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="text-center text-gray-400 py-10 text-sm">Không có lịch đặt bàn phù hợp.</p>
          ) : (
            filtered.map(b => {
              const late = isLateBooking(b);
              return (
                <div key={b.id} className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  late ? 'bg-red-50/70 border-red-300' : 'bg-gray-50 border-gray-200'
                }`}>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black bg-dark-900 text-white px-2 py-0.5 rounded-lg">{b.code}</span>
                      <span className="font-black text-sm">{b.name}</span>
                      <span className="text-xs text-gray-500">· {b.phone}</span>
                      {late && (
                        <span className="inline-flex items-center gap-1 bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse">
                          <AlertTriangle className="w-3 h-3" /> Trễ giờ hẹn
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 flex flex-wrap items-center gap-2">
                      <span>📅 {b.date}</span>
                      <span>⏰ <b>{b.time}</b></span>
                      <span>👥 {b.adults + (b.children || 0)} khách</span>
                      {b.tableId && <span className="text-orange-600 font-bold">🪑 Bàn {b.tableId}</span>}
                      {b.deposit > 0 && <span className="text-emerald-700 font-bold">💰 Cọc: {formatPrice(b.deposit)}</span>}
                    </p>
                    {(b.note || b.notes) && <p className="text-[11px] text-gray-500 italic">📝 {b.note || b.notes}</p>}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                    {b.status === 'pending' && (
                      <button
                        onClick={() => approveBooking(b.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Duyệt
                      </button>
                    )}
                    {(b.status === 'confirmed' || b.status === 'pending') && (
                      <>
                        <button
                          onClick={() => checkInBooking(b.code, b.tableId || fallbackTableId)}
                          className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                        >
                          Check-in
                        </button>
                        <button
                          onClick={() => cancelBooking(b.id, 'refund')}
                          className="px-2.5 py-1.5 rounded-xl bg-white border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
                        >
                          Hủy & Hoàn cọc
                        </button>
                        {b.deposit > 0 && (
                          <button
                            onClick={() => cancelBooking(b.id, 'keep')}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold"
                          >
                            Hủy (Giữ cọc)
                          </button>
                        )}
                      </>
                    )}
                    {b.status === 'checked_in' && (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-black">✓ Đã nhận bàn</span>
                    )}
                    {b.status === 'cancelled' && (
                      <span className="px-3 py-1 rounded-full bg-gray-200 text-gray-600 text-xs font-bold">
                        Đã hủy ({b.depositAction === 'keep' ? 'Giữ cọc' : 'Hoàn cọc'})
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default BookingManagementModal;
