import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import {
  LayoutGrid, TrendingUp, Users, Calendar, Bell, QrCode, X, Plus, Minus,
  Trash2, ChevronRight, CreditCard, Banknote, Smartphone, CheckCircle,
  Clock, AlertCircle, ChefHat, Utensils, Receipt, ArrowLeftRight, Merge,
  Settings, BarChart3, Printer, Globe, Briefcase, Shield, Lock,
  MoreHorizontal, List, LayoutDashboard
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice, getElapsedTime, formatTime, roundToNearestThousand } from '../data/mockData';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import TableTransferModal from '../components/TableTransferModal';
import ManagerPinModal from '../components/admin/ManagerPinModal';
import { getAppBaseUrl } from '../utils/appBaseUrl';
import { formatVietnamDateTime, formatVietnamLongDate } from '../utils/restaurantSelectors';
import UiBadge from '../components/ui/Badge';
import { useModalPresence } from '../components/ui/Modal';

const TableQRPrintModal = lazy(() => import('../components/TableQRPrintModal'));
const AnalyticsModal = lazy(() => import('../components/AnalyticsModal'));
const SettingsModal = lazy(() => import('../components/SettingsModal'));
const MenuManagementModal = lazy(() => import('../components/admin/MenuManagementModal'));
const BookingManagementModal = lazy(() => import('../components/admin/BookingManagementModal'));
const InvoiceHistoryModal = lazy(() => import('../components/admin/InvoiceHistoryModal'));
const ShiftCloseModal = lazy(() => import('../components/admin/ShiftCloseModal'));
const OperationsHubModal = lazy(() => import('../components/admin/OperationsHubModal'));

const DeferredModal = ({ component: Component, isOpen, ...props }) => {
  const isPresent = useModalPresence(isOpen);
  if (!isPresent) return null;

  return (
    <Suspense fallback={(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30" role="status" aria-live="polite">
        <span className="spinner" />
      </div>
    )}>
      <Component isOpen={isOpen} {...props} />
    </Suspense>
  );
};

// ============= KPI STAT CARD =============
const StatCard = ({ icon, label, value, sub, color, trend, trendUnit = '%', showMissingTrend = false }) => (
  <div className="ui-stat-card flex flex-col justify-between">
    <div className="flex items-start justify-between gap-2 mb-2">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--brand-soft)] text-[var(--brand)]">
        {icon}
      </div>
      {trend !== null && trend !== undefined && Number.isFinite(Number(trend)) && (
        <span className={`ui-badge ${
          Number(trend) < 0 ? 'ui-badge--danger' : 'ui-badge--success'
        }`}>
          {Number(trend) < 0 ? '↓' : '↑'} {Math.abs(Number(trend))}{trendUnit}
        </span>
      )}
      {(trend === null || trend === undefined) && showMissingTrend && (
        <span className="ui-badge bg-gray-100 text-gray-500">—</span>
      )}
    </div>
    <div className="mt-1">
      <div className="text-xl sm:text-2xl font-black text-[var(--text)] leading-tight tabular-nums">{value}</div>
      <div className="ui-stat-card__label mt-1 truncate">{label}</div>
      {sub && <div className="ui-stat-card__description truncate">{sub}</div>}
    </div>
  </div>
);

// ============= TABLE CARD =============
const TableCard = ({ table, onClick }) => {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    const update = () => {
      if (table.seatTime) setElapsed(getElapsedTime(table.seatTime));
    };
    update();
    const interval = setInterval(update, 30000);
    return () => clearInterval(interval);
  }, [table.seatTime]);

  const statusConfig = {
    available: { stripe: 'available', badge: 'ui-badge--success', dot: 'bg-green-600', label: 'Trống' },
    open: { stripe: 'available', badge: 'ui-badge--info', dot: 'bg-blue-600', label: 'Đã mở' },
    occupied: { stripe: 'occupied', badge: 'ui-badge--danger', dot: 'bg-red-700', label: 'Có khách' },
    reserved: { stripe: 'reserved', badge: 'ui-badge--warning', dot: 'bg-amber-700', label: 'Đã đặt' },
    attention: { stripe: 'attention', badge: 'ui-badge--info', dot: 'bg-blue-700', label: table.attentionType === 'payment' ? 'Thanh toán' : 'Phục vụ' },
    cleaning: { stripe: 'reserved', badge: 'ui-badge--warning', dot: 'bg-amber-700', label: 'Đang dọn' },
    locked: { stripe: 'reserved', badge: 'ui-badge--danger', dot: 'bg-gray-600', label: 'Tạm khóa' },
  };

  const cfg = statusConfig[table.status] || statusConfig.available;
  const isAttention = table.status === 'attention';
  const isLongVisit = table.seatTime && (Date.now() - new Date(table.seatTime).getTime()) > 90 * 60 * 1000;

  return (
    <div
      onClick={() => onClick(table)}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick(table);
        }
      }}
      role="button"
      tabIndex={0}
      className={`pos-table-card pos-table-card--${cfg.stripe} ${isAttention ? 'pos-table-card--attention' : ''}`}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0 flex-1">
          <span className="font-bold text-[var(--text)] text-sm block truncate leading-tight">{table.name}</span>
          <div className="flex items-center gap-1 mt-1">
            <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${cfg.dot} flex-shrink-0`} />
            <span className={`ui-badge ${cfg.badge} !px-2 !py-0.5 truncate`}>{cfg.label}</span>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="text-sm text-[var(--text-muted)] font-semibold">{table.capacity} chỗ</div>
          {isLongVisit && <Clock className="w-4 h-4 text-amber-700 ml-auto mt-1" aria-label="Khách đã ngồi hơn 90 phút" />}
          {table.seatTime && <div className="text-sm text-[var(--text-muted)] mt-1">{elapsed}</div>}
        </div>
      </div>

      {table.status === 'occupied' || table.status === 'attention' ? (
        <div className="mt-3 pt-2 border-t border-[var(--border)] flex items-center justify-between gap-1">
          <div className="text-sm text-[var(--text-muted)] truncate">{table.currentOrder.length} món</div>
          <div className="font-bold text-[var(--text)] text-sm truncate ml-auto">{formatPrice(table.totalAmount)}</div>
        </div>
      ) : table.status === 'reserved' ? (
        <div className="mt-3 pt-2 border-t border-[var(--border)] flex items-center justify-between text-sm text-[var(--text-muted)] truncate gap-1">
          <span className="truncate">{table.reservedBy || 'Đã đặt'}</span>
          <span className="font-semibold text-[var(--text)] flex-shrink-0">{table.reservedTime}</span>
        </div>
      ) : table.status === 'open' ? (
        <div className="mt-3 pt-2 border-t border-[var(--border)] text-sm text-blue-700 font-semibold">
          Phiên mở · {table.guestCount || 1} khách
        </div>
      ) : (
        <div className="text-sm text-[var(--text-muted)] mt-3 pt-2 border-t border-[var(--border)] truncate">Sẵn sàng</div>
      )}
    </div>
  );
};

// ============= TABLE DETAIL PANEL =============
const TableDetailPanel = ({ table, onClose, isManager }) => {
  const {
    checkoutTable, addItemToTable, removeItemFromTable, clearAttention,
    addToast, tables, menuItems, promotions, addAuditLog, tableSessions,
    openTable, closeTable, markTableClean, toggleTableLock, settings, approveOrder, rejectOrder
  } = useRestaurant();
  const [activeTab, setActiveTab] = useState('order');
  const [showCheckout, setShowCheckout] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [couponCode, setCouponCode] = useState('');
  const [showQR, setShowQR] = useState(false);
  const [showVietQR, setShowVietQR] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [billData, setBillData] = useState(null);
  const [addingItem, setAddingItem] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [pendingCancelIdx, setPendingCancelIdx] = useState(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [guestCount, setGuestCount] = useState(Math.min(2, table.capacity));
  const [openedCode, setOpenedCode] = useState('');
  const currentSession = tableSessions.find(session => (
    session.tableId === table.id && session.status === 'open' && session.id === table.tableSessionId
  ));

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const subtotal = table.totalAmount;
  const discountAmount = Math.round(subtotal * (discount / 100));
  const discountedSubtotal = subtotal - discountAmount;
  const serviceFee = Math.round(discountedSubtotal * (Number(settings.serviceFeePercent) || 0) / 100);
  const vat = Math.round((discountedSubtotal + serviceFee) * (Number(settings.vatRate) || 0) / 100);
  const totalBeforeRounding = discountedSubtotal + serviceFee + vat;
  const total = roundToNearestThousand(totalBeforeRounding, settings.roundingUnit);
  const roundingAdjustment = total - totalBeforeRounding;

  const handleApplyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    const promo = promotions.find(p => p.code === code && p.active);
    if (promo) {
      if (subtotal < (promo.minOrder || 0)) {
        addToast(`⚠️ Mã ${code} yêu cầu đơn tối thiểu ${formatPrice(promo.minOrder)}!`, 'warning');
        return;
      }
      const pct = promo.type === 'percent' ? promo.value : Math.min(100, Math.round((promo.value / Math.max(1, subtotal)) * 100));
      setDiscount(pct);
      setAppliedPromoCode(promo.code);
      addAuditLog?.('Áp mã khuyến mãi', `Áp mã ${promo.code} (-${pct}%) cho ${table.name}`);
      addToast(`✅ Áp mã ${promo.code} (${promo.label}) thành công!`, 'success');
    } else {
      addToast('❌ Mã giảm giá không tồn tại hoặc đã hết hạn!', 'error');
    }
  };

  const handleRequestRemoveItem = (idx) => {
    if (isManager) {
      const target = table.currentOrder[idx];
      removeItemFromTable(table.id, idx);
      addAuditLog?.('Hủy món trên bàn', `Xóa "${target?.name}" tại ${table.name}`);
      addToast(`🗑️ Đã hủy món "${target?.name}"`, 'info');
    } else {
      setPendingCancelIdx(idx);
      setShowPinModal(true);
    }
  };

  const handleCheckout = () => {
    const result = checkoutTable(table.id, discount, paymentMethod, appliedPromoCode);
    setBillData({ ...result, table, timestamp: new Date() });
    setShowBill(true);
    setShowCheckout(false);
  };

  const statusLabel = { awaiting_approval: 'Chờ xác nhận', pending: 'Chờ', cooking: 'Đang nấu', ready: 'Sẵn sàng', served: 'Đã phục vụ', cancelled: 'Đã trả / hủy' };
  const statusColor = { awaiting_approval: 'text-purple-700 bg-purple-50', pending: 'text-amber-600 bg-amber-50', cooking: 'text-red-600 bg-red-50', ready: 'text-emerald-600 bg-emerald-50', served: 'text-blue-600 bg-blue-50', cancelled: 'text-red-700 bg-red-100' };

  if (showBill && billData) {
    return (
      <div className="thermal-print-root fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
        <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-slide-up">
          <div className="no-print text-center mb-6">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <CheckCircle className="w-8 h-8 text-emerald-500" />
            </div>
            <h2 className="text-xl font-black text-dark-900">Thanh toán thành công!</h2>
          </div>

          {/* Bill */}
          <div className="thermal-receipt bg-gray-50 rounded-2xl p-4 space-y-2 mb-4 font-mono text-sm">
            <div className="text-center font-bold text-base mb-3">🍴 Vị Ngon Restaurant</div>
            <div className="text-center text-xs text-gray-500 mb-3">
              {billData.table.name} · {formatVietnamDateTime(new Date())}
            </div>
            <div className="border-t border-dashed border-gray-300 pt-2">
              {billData.table.currentOrder?.map((item, i) => (
                <div key={i} className="flex justify-between text-xs py-0.5">
                  <span className="flex-1 truncate">{item.name} x{item.quantity}</span>
                  <span>{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-dashed border-gray-300 pt-2 space-y-1">
              <div className="flex justify-between text-xs text-gray-500"><span>Tạm tính</span><span>{formatPrice(billData.subtotal)}</span></div>
              {billData.discountAmount > 0 && <div className="flex justify-between text-xs text-red-500"><span>Giảm giá ({discount}%)</span><span>-{formatPrice(billData.discountAmount)}</span></div>}
              {billData.serviceFee > 0 && <div className="flex justify-between text-xs text-gray-500"><span>Phí phục vụ</span><span>{formatPrice(billData.serviceFee)}</span></div>}
              <div className="flex justify-between text-xs text-gray-500"><span>VAT ({settings.vatRate}%)</span><span>{formatPrice(billData.vat)}</span></div>
              {billData.roundingAdjustment !== 0 && (
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Làm tròn đến {settings.roundingUnit}đ</span>
                  <span>{billData.roundingAdjustment > 0 ? '+' : ''}{formatPrice(billData.roundingAdjustment)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base border-t border-gray-300 pt-2 mt-2">
                <span>TỔNG CỘNG</span><span className="text-primary-600">{formatPrice(billData.total)}</span>
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Phương thức</span>
                <span>{paymentMethod === 'cash' ? '💵 Tiền mặt' : paymentMethod === 'transfer' ? '📱 VietQR (VCB)' : '💳 Thẻ'}</span>
              </div>
            </div>
          </div>

          <div className="no-print flex gap-2">
            <button onClick={() => window.print()} className="flex-1 border border-gray-200 text-gray-700 py-3.5 rounded-xl font-bold btn-press flex items-center justify-center gap-2">
              <Printer className="w-4 h-4" /> In hóa đơn K80
            </button>
            <button onClick={() => { setShowBill(false); onClose(); }} className="flex-1 bg-primary-500 text-white py-3.5 rounded-xl font-bold btn-press">
              Hoàn tất
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center modal-overlay p-0 md:p-4" onClick={onClose}>
      <div
      className="bg-white rounded-t-[20px] md:rounded-2xl shadow-2xl w-full max-w-lg animate-slide-up overflow-hidden max-h-[90dvh] md:max-h-[calc(100dvh-32px)] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
      <div className="bg-white p-3.5 sm:p-5 flex-shrink-0 border-b border-[var(--border)]">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
            <h2 className="text-[var(--text)] font-bold text-lg sm:text-xl truncate">{table.name}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                {table.seatTime && (
                <span className="text-[var(--text-muted)] text-xs sm:text-sm flex items-center gap-1">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> {getElapsedTime(table.seatTime)}
                  </span>
                )}
              <span className="text-[var(--brand)] font-bold text-xs sm:text-sm">{formatPrice(table.totalAmount)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
              <button
                onClick={() => setShowTransfer(true)}
              className="bg-[var(--bg)] hover:bg-[var(--brand-soft)] text-[var(--text)] px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-all min-h-11"
                title="Chuyển hoặc gộp bàn"
              >
              <ArrowLeftRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--brand)]" />
                <span className="hidden sm:inline">Chuyển/Gộp</span>
              </button>
            <button onClick={() => setShowQR(true)} disabled={!currentSession} className="bg-[var(--bg)] hover:bg-[var(--brand-soft)] disabled:opacity-40 text-[var(--text)] p-1.5 sm:p-2 rounded-xl transition-all min-w-11 min-h-11" title={currentSession ? 'QR Code bàn' : 'Mở bàn trước để tạo QR phiên'}>
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            <button onClick={onClose} className="bg-[var(--bg)] hover:bg-gray-200 text-[var(--text)] p-1.5 sm:p-2 rounded-xl transition-all min-w-11 min-h-11" aria-label="Đóng">
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-4 bg-[var(--bg)] rounded-xl p-1">
            {[
              { id: 'order', label: '📋 Đơn hàng' },
              { id: 'checkout', label: '💳 Thanh toán' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === tab.id ? 'bg-white text-[var(--text)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {openedCode && (
          <div className="mx-4 mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center">
            <p className="text-xs font-bold text-emerald-800">Mã mở bàn để khách nhập</p>
            <p className="text-3xl font-black tracking-[0.3em] text-emerald-700">{openedCode}</p>
            <button type="button" onClick={() => setOpenedCode('')} className="mt-1 text-xs font-bold text-emerald-800 underline">Đã ghi lại</button>
          </div>
        )}

        {table.status === 'available' && (
          <div className="mx-4 mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 flex items-end gap-2">
            <label className="flex-1 text-xs font-bold text-[var(--text-muted)]">
              Số khách
              <input type="number" min="1" max={table.capacity} value={guestCount}
                onChange={event => setGuestCount(Math.max(1, Math.min(table.capacity, Number(event.target.value) || 1)))}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text)]" />
            </label>
            <button type="button" onClick={() => {
              const session = openTable(table.id, guestCount);
              if (session) setOpenedCode(session.openCode);
            }} className="min-h-11 rounded-lg bg-[var(--brand)] px-4 text-sm font-bold text-[#1F1B16]">Mở bàn</button>
          </div>
        )}

        {table.status === 'cleaning' && (
          <div className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-amber-800">Phiên bàn đã đóng. Bàn cần được dọn.</span>
            <button type="button" onClick={() => markTableClean(table.id)} className="min-h-11 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white">Đánh dấu đã dọn</button>
          </div>
        )}

        {table.status === 'open' && (
          <div className="mx-4 mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-blue-800">{currentSession?.guestCount || table.guestCount || 1} khách · Phiên đang mở</span>
            <button type="button" onClick={() => {
              if (closeTable(table.id)) onClose();
            }} className="min-h-11 rounded-lg bg-gray-800 px-3 text-xs font-bold text-white">Đóng bàn</button>
          </div>
        )}

        {table.status === 'locked' && (
          <div className="mx-4 mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-gray-700">Bàn đang tạm khóa.</span>
            <button type="button" onClick={() => toggleTableLock(table.id)} className="min-h-11 rounded-lg bg-gray-800 px-3 text-xs font-bold text-white">Mở khóa</button>
          </div>
        )}

        {table.status === 'available' && (
          <button type="button" onClick={() => toggleTableLock(table.id)} className="mx-4 mt-2 min-h-10 rounded-lg border border-gray-200 text-xs font-bold text-gray-600">Tạm khóa bàn</button>
        )}

        <div className="overflow-y-auto flex-1 min-h-0">
          {activeTab === 'order' ? (
            <div className="p-5 space-y-4">
              {table.status === 'attention' && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-blue-500" />
                    <span className="text-blue-700 font-medium text-sm">
                      {table.attentionType === 'payment' ? 'Khách yêu cầu thanh toán!' : 'Khách đang gọi phục vụ!'}
                    </span>
                  </div>
                  <button
                    onClick={() => clearAttention(table.id)}
                    className="text-xs text-blue-600 font-semibold bg-blue-100 px-3 py-1 rounded-lg hover:bg-blue-200"
                  >
                    Đã xử lý
                  </button>
                </div>
              )}

              {/* Order items */}
              {table.currentOrder.length === 0 ? (
                <div className="text-center py-10 text-gray-400">
                  <Utensils className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>Chưa có món nào được gọi</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {table.currentOrder.map((item, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-dark-900 truncate">{item.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[item.status]}`}>
                            {statusLabel[item.status]}
                          </span>
                          <span className="text-xs text-gray-400">x{item.quantity}</span>
                          {item.note && <span className="text-xs text-orange-500 italic truncate">· {item.note}</span>}
                        </div>
                        {item.returnReason && <p className="mt-1 text-[11px] text-red-600">Lý do trả món: {item.returnReason}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        {item.status === 'awaiting_approval' && (
                          <>
                            <button type="button" onClick={() => approveOrder(item.orderId)} className="min-h-10 rounded-lg bg-emerald-600 px-2 text-[10px] font-black text-white">Duyệt</button>
                            <button type="button" onClick={() => rejectOrder(item.orderId, 'Thu ngân từ chối')} className="min-h-10 rounded-lg bg-red-600 px-2 text-[10px] font-black text-white">Từ chối</button>
                          </>
                        )}
                        <span className="price-vnd text-sm">{formatPrice(item.price * item.quantity)}</span>
                        <button
                          onClick={() => handleRequestRemoveItem(i)}
                          className="w-7 h-7 rounded-lg bg-red-50 text-red-400 hover:bg-red-100 flex items-center justify-center transition-all"
                          title={isManager ? 'Hủy món' : 'Hủy món (Cần PIN Quản lý)'}
                        >
                          {isManager ? <Trash2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add item */}
              <div>
                <button
                  onClick={() => setAddingItem(!addingItem)}
                  className="flex items-center gap-2 text-primary-600 text-sm font-semibold hover:text-primary-700 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Thêm món từ menu
                </button>
                {addingItem && (
                  <div className="mt-3 bg-gray-50 rounded-xl p-3 max-h-48 overflow-y-auto">
                    <div className="grid grid-cols-1 gap-2">
                      {menuItems.filter(m => m.available !== false).map(menuItem => (
                        <button
                          key={menuItem.id}
                          onClick={() => {
                            addItemToTable(table.id, { itemId: menuItem.id, name: menuItem.name, price: menuItem.price, quantity: 1, size: menuItem.sizes?.[0] || '', toppings: [], note: '' });
                            addToast(`✅ Đã thêm ${menuItem.name} vào bàn`, 'success');
                          }}
                          className="flex items-center justify-between p-2 hover:bg-white rounded-lg transition-all text-left"
                        >
                          <span className="text-sm text-dark-900 font-medium">{menuItem.name}</span>
                          <span className="price-vnd text-sm">{formatPrice(menuItem.price)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Total */}
              <div className="sticky bottom-0 -mx-5 border-t border-gray-100 bg-white/95 px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] backdrop-blur">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Tổng tạm tính</span>
                  <span className="font-black text-xl text-dark-900">{formatPrice(table.totalAmount)}</span>
                </div>
                <button
                  onClick={() => setActiveTab('checkout')}
                  className="w-full mt-3 bg-primary-500 text-white py-3.5 rounded-xl font-bold transition-all btn-press shadow-lg shadow-primary-200"
                >
                  Tiến hành thanh toán →
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {/* Coupon */}
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">Mã giảm giá</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={e => setCouponCode(e.target.value)}
                    placeholder="SALE10, VIP20, WELCOME5..."
                    className="flex-1 px-4 py-2.5 border-2 border-gray-200 rounded-xl text-sm"
                  />
                  <button onClick={handleApplyCoupon} className="px-4 bg-dark-900 text-white rounded-xl font-semibold text-sm btn-press">
                    Áp dụng
                  </button>
                </div>
              </div>

              {/* Bill summary */}
              <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Tạm tính</span><span>{formatPrice(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-sm text-red-500">
                    <span>Giảm giá ({discount}%)</span><span>-{formatPrice(discountAmount)}</span>
                  </div>
                )}
                {serviceFee > 0 && <div className="flex justify-between text-sm text-gray-600"><span>Phí phục vụ ({settings.serviceFeePercent}%)</span><span>{formatPrice(serviceFee)}</span></div>}
                <div className="flex justify-between text-sm text-gray-600">
                  <span>VAT ({settings.vatRate}%)</span><span>{formatPrice(vat)}</span>
                </div>
                <div className="flex justify-between font-black text-lg border-t border-gray-200 pt-2 mt-2">
                  <span className="text-dark-900">Tổng cộng</span>
                  <span className="text-primary-600">{formatPrice(total)}</span>
                </div>
              </div>

              {/* Payment method */}
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">Phương thức thanh toán</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'cash', label: 'Tiền mặt', icon: <Banknote className="w-5 h-5" /> },
                    { id: 'transfer', label: 'VietQR', icon: <Smartphone className="w-5 h-5" /> },
                    { id: 'card', label: 'Thẻ', icon: <CreditCard className="w-5 h-5" /> },
                  ].map(method => (
                    <button
                      key={method.id}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1 transition-all btn-press ${
                        paymentMethod === method.id
                          ? 'border-primary-500 bg-primary-50 text-primary-600'
                          : 'border-gray-200 text-gray-500 hover:border-gray-300'
                      }`}
                    >
                      {method.icon}
                      <span className="text-xs font-semibold">{method.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'transfer' && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-emerald-800 font-extrabold text-xs">
                    <span>⚡</span> <span>Vietcombank (VCB) · 9326986694</span>
                  </div>
                  <p className="text-xs text-emerald-600">NGUYEN DANG KHAI · Quét mã tự động điền số tiền</p>
                  <button
                    type="button"
                    onClick={() => setShowVietQR(true)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2.5 px-4 rounded-xl text-xs transition-all btn-press shadow flex items-center justify-center gap-1.5"
                  >
                    <Smartphone className="w-4 h-4" />
                    Hiển thị mã VietQR động
                  </button>
                </div>
              )}

              <button
                onClick={() => {
                  if (paymentMethod === 'transfer') {
                    setShowVietQR(true);
                  } else {
                    handleCheckout();
                  }
                }}
                disabled={table.totalAmount === 0}
                className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-300 text-white py-4 rounded-2xl font-bold transition-all btn-press shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 text-base"
              >
                <CheckCircle className="w-5 h-5" />
                {paymentMethod === 'transfer' ? `Quét VietQR & Thanh toán ${formatPrice(total)}` : `Xác nhận thanh toán ${formatPrice(total)}`}
              </button>
            </div>
          )}
        </div>

        {/* Real Scannable QR Modal */}
        {showQR && currentSession && (() => {
          // Tự động dùng IP Wi-Fi LAN để điện thoại quét không bị lỗi "web không khả dụng" do localhost
          const baseUrl = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
            ? `http://192.168.1.109:${window.location.port || '5173'}`
            : getAppBaseUrl();

          const qrUrl = `${baseUrl}/?table=${table.id}&token=${encodeURIComponent(currentSession.token)}&view=qr`;
          const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}&margin=10`;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4" onClick={() => setShowQR(false)}>
              <div className="bg-white rounded-3xl p-6 max-w-xs w-full text-center animate-slide-up shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="inline-block px-4 py-1 rounded-full bg-dark-900 text-white font-black text-sm mb-2">
                  {table.name.toUpperCase()}
                </div>
                <h3 className="font-bold text-dark-900 text-base mb-1">Mã QR Gọi Món Tại Bàn</h3>
                <p className="text-gray-500 text-xs mb-3">Mở Camera, Zalo hoặc Facebook để quét gọi món. QR có hiệu lực đến {formatVietnamDateTime(currentSession.expiresAt)}.</p>

                <div className="p-3 bg-white border-2 border-primary-500 rounded-2xl mx-auto flex items-center justify-center relative shadow-inner">
                  <img src={qrImg} alt={`QR ${table.name}`} className="w-48 h-48 object-contain rounded-lg" />
                </div>

                <div className="mt-3 bg-orange-50 border border-orange-200 rounded-xl p-2.5 text-left">
                  <div className="text-[10px] font-bold text-orange-800">📱 Link truy cập trực tiếp:</div>
                  <div className="text-[10px] font-mono text-dark-900 truncate font-semibold mt-0.5">{qrUrl}</div>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(qrUrl);
                      addToast(`📋 Đã sao chép link ${table.name}!`, 'success');
                    }}
                    className="flex-1 bg-dark-900 hover:bg-black text-white py-2.5 rounded-xl font-bold text-xs btn-press"
                  >
                    Sao chép link
                  </button>
                  <button
                    onClick={() => setShowQR(false)}
                    className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-2.5 rounded-xl font-bold text-xs btn-press"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* VietQR Payment Modal */}
        <VietQRPaymentModal
          isOpen={showVietQR}
          tableNumber={table.id}
          orderId={`ORD-B${table.id}-${Date.now().toString().slice(-4)}`}
          amount={total}
          onClose={() => setShowVietQR(false)}
          onSuccess={() => {
            handleCheckout();
            addToast(`✅ Thu ngân đã xác nhận thanh toán Bàn ${table.name} qua VietQR!`, 'success');
          }}
        />

        {/* Chuyển / Gộp bàn Modal */}
        <TableTransferModal
          isOpen={showTransfer}
          currentTable={table}
          onClose={() => {
            setShowTransfer(false);
            onClose();
          }}
        />

        {/* PIN Quản lý khi Thu ngân hủy món */}
        <ManagerPinModal
          isOpen={showPinModal}
          title="Xác thực PIN để Hủy món"
          subtitle="Thu ngân hủy món đã gọi cần có mã PIN Quản lý (1234)."
          onClose={() => {
            setShowPinModal(false);
            setPendingCancelIdx(null);
          }}
          onVerified={() => {
            if (pendingCancelIdx !== null) {
              const target = table.currentOrder[pendingCancelIdx];
              removeItemFromTable(table.id, pendingCancelIdx);
              addAuditLog?.('Hủy món (PIN Quản lý)', `Thu ngân hủy "${target?.name}" tại ${table.name}`);
              addToast(`✅ Quản lý đã duyệt hủy món "${target?.name}"`, 'info');
            }
          }}
        />
      </div>
    </div>
  );
};

// ============= POS DASHBOARD =============
const POSDashboard = ({ user, onSwitchCustomer }) => {
  const { tables, todayStats, bookings, restaurantInfo, currentStaff, clearAttention, addToast } = useRestaurant();
  const activeUser = user || currentStaff;
  const isManager = activeUser?.staffRole === 'manager';

  const [selectedTable, setSelectedTable] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [showQRPrintModal, setShowQRPrintModal] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showHubModal, setShowHubModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [filterArea, setFilterArea] = useState('all');
  const [hubInitialTab, setHubInitialTab] = useState('promotions');
  const [now, setNow] = useState(() => new Date());
  const [mobileScrollMode, setMobileScrollMode] = useState('grid');
  const [mobileNavActive, setMobileNavActive] = useState('tables');
  const [showStatsMobile, setShowStatsMobile] = useState(false);
  const [attentionSoundEnabled, setAttentionSoundEnabled] = useState(false);
  const attentionAudioContextRef = useRef(null);
  const previousAttentionIdsRef = useRef(new Set(tables.filter(table => table.status === 'attention').map(table => table.id)));

  useEffect(() => {
    if (!selectedTable) return;
    const updatedTable = tables.find(table => table.id === selectedTable.id);
    if (updatedTable && updatedTable !== selectedTable) setSelectedTable(updatedTable);
  }, [tables, selectedTable]);

  useEffect(() => {
    const attentionIds = new Set(tables.filter(table => table.status === 'attention').map(table => table.id));
    const hasNewRequest = [...attentionIds].some(id => !previousAttentionIdsRef.current.has(id));
    previousAttentionIdsRef.current = attentionIds;
    if (!hasNewRequest) return;

    if (typeof navigator !== 'undefined') navigator.vibrate?.([80, 40, 80]);
    const context = attentionAudioContextRef.current;
    if (attentionSoundEnabled && context?.state === 'running') {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, context.currentTime);
      gain.gain.setValueAtTime(0.1, context.currentTime);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.16);
    }
  }, [tables, attentionSoundEnabled]);

  const toggleAttentionSound = async () => {
    if (attentionSoundEnabled) {
      setAttentionSoundEnabled(false);
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      addToast('Trình duyệt này không hỗ trợ âm báo bàn.', 'error');
      return;
    }
    const context = attentionAudioContextRef.current || new AudioContextClass();
    try {
      await context.resume();
      attentionAudioContextRef.current = context;
      setAttentionSoundEnabled(true);
    } catch {
      addToast('Không bật được âm báo. Hãy kiểm tra quyền âm thanh của trình duyệt.', 'error');
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showMoreMenu || !window.matchMedia('(max-width: 767px)').matches) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = event => {
      if (event.key === 'Escape') setShowMoreMenu(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMoreMenu]);

  const upcomingBookings = bookings
    .filter(b => b.status === 'confirmed')
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')))
    .slice(0, 5);
  const filteredTables = tables.filter(t =>
    (filterStatus === 'all' || t.status === filterStatus) &&
    (filterArea === 'all' || t.area === filterArea)
  );

  const statusCounts = {
    available: tables.filter(t => t.status === 'available').length,
    open: tables.filter(t => t.status === 'open').length,
    occupied: tables.filter(t => t.status === 'occupied').length,
    reserved: tables.filter(t => t.status === 'reserved').length,
    attention: tables.filter(t => t.status === 'attention').length,
    cleaning: tables.filter(t => t.status === 'cleaning').length,
    locked: tables.filter(t => t.status === 'locked').length,
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-36 sm:pb-16">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-28 sm:pb-8">
        {/* Header */}
        <div className="mb-4 sm:mb-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] flex items-center justify-center text-xl flex-shrink-0">🍴</span>
              <h1 className="text-lg sm:text-2xl font-black text-[var(--text)] leading-tight truncate">{restaurantInfo?.name || 'Vị Ngon Restaurant'}</h1>
            </div>
            {statusCounts.attention > 0 && (
              <button
                type="button"
                onClick={() => setFilterStatus('attention')}
                className="relative min-w-11 min-h-11 flex items-center justify-center rounded-xl border border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--brand-soft)]"
                aria-label={`${statusCounts.attention} bàn cần chú ý`}
              >
                <Bell className="w-5 h-5" />
                <span className="absolute -right-1 -top-1 min-w-5 h-5 px-1 rounded-full bg-red-700 text-white text-xs font-bold flex items-center justify-center">
                  {statusCounts.attention}
                </span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-[var(--text-muted)]">
            <span>{formatVietnamLongDate(now)}</span>
            <span>·</span>
            <span>{formatTime(now)}</span>
            {restaurantInfo?.hotline && <><span>·</span><span>{restaurantInfo.hotline}</span></>}
            <UiBadge variant="neutral" className="ml-auto">{isManager ? 'Quản lý' : 'Thu ngân'}</UiBadge>
          </div>

          <nav className="pos-desktop-nav mt-3 items-center gap-2 overflow-x-auto pb-1" aria-label="Chức năng POS">
            {[
              { label: 'Thực đơn', icon: <Utensils className="w-4 h-4" />, onClick: () => setShowMenuModal(true), active: showMenuModal },
              { label: 'Đặt bàn', icon: <Calendar className="w-4 h-4" />, onClick: () => setShowBookingModal(true), active: showBookingModal },
              { label: 'Hóa đơn', icon: <Receipt className="w-4 h-4" />, onClick: () => setShowInvoiceModal(true), active: showInvoiceModal },
              { label: 'Kết ca', icon: <Briefcase className="w-4 h-4" />, onClick: () => setShowShiftModal(true), active: showShiftModal },
              { label: 'Báo cáo', icon: <BarChart3 className="w-4 h-4" />, onClick: () => setShowAnalyticsModal(true), active: showAnalyticsModal },
              { label: 'Quản trị & Kho', icon: <LayoutGrid className="w-4 h-4" />, onClick: () => { setHubInitialTab('promotions'); setShowHubModal(true); }, active: showHubModal },
            ].map(item => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`flex min-h-11 flex-shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors ${
                  item.active
                    ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[#8A3100]'
                    : 'border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--bg)]'
                }`}
              >
                {item.icon}{item.label}
              </button>
            ))}

            <div className="relative flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowMoreMenu(value => !value)}
                aria-expanded={showMoreMenu}
                className="flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--bg)]"
              >
                <MoreHorizontal className="w-4 h-4" /> Thêm
              </button>
              {showMoreMenu && (
                <div className="absolute right-0 top-full z-30 mt-1 min-w-44 rounded-xl border border-[var(--border)] bg-white p-1 shadow-lg">
                  <button type="button" onClick={() => { setShowQRPrintModal(true); setShowMoreMenu(false); }} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--bg)]"><Printer className="mr-2 inline w-4 h-4" />In QR</button>
                  <button type="button" onClick={() => { setShowSettingsModal(true); setShowMoreMenu(false); }} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--bg)]"><Settings className="mr-2 inline w-4 h-4" />Cài đặt</button>
                  <button type="button" onClick={() => { setHubInitialTab('audit'); setShowHubModal(true); setShowMoreMenu(false); }} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--bg)]"><Shield className="mr-2 inline w-4 h-4" />Nhật ký</button>
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Alert Banner: Yêu cầu phục vụ / thanh toán từ khách */}
        {statusCounts.attention > 0 && (
          <div className="mb-4 bg-[var(--warning-soft)] rounded-xl p-3 text-[var(--text)] shadow-sm flex items-center justify-between border border-amber-200 border-l-4 border-l-amber-700">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-5 h-5 text-amber-800 flex-shrink-0" />
              <div className="min-w-0">
                <h4 className="font-bold text-sm truncate">{statusCounts.attention} bàn cần chú ý</h4>
              </div>
            </div>
            <button
              onClick={() => setFilterStatus('attention')}
              className="bg-white hover:bg-amber-100 text-[#6B3B00] text-sm font-bold px-3 py-2 rounded-lg border border-amber-300 flex-shrink-0 transition-all"
            >
              Xem bàn
            </button>
          </div>
        )}

        {/* Mobile Quick Stats Ribbon (Tiết kiệm diện tích trên điện thoại để thấy ngay toàn bộ sơ đồ bàn) */}
        <div className="sm:hidden mb-2.5 bg-white text-[var(--text)] rounded-xl p-2.5 shadow-sm flex items-center justify-between border border-[var(--border)]">
          <div className="flex items-center gap-2 text-xs truncate">
            <span className="font-bold text-[var(--text)]">💰 {formatPrice(todayStats.revenue)}</span>
            <span className="text-gray-400">|</span>
            <span className="font-semibold text-[var(--text)]">⚡ {statusCounts.occupied + statusCounts.attention}/{tables.length} bàn</span>
            <span className="text-gray-400">|</span>
            <span className="font-semibold text-[var(--text)]">📅 {upcomingBookings.length} đặt</span>
          </div>
          <button
            onClick={() => setShowStatsMobile(!showStatsMobile)}
            className="text-xs font-bold px-2 py-1 bg-[var(--brand-soft)] hover:bg-orange-100 text-[#8A3100] rounded-lg flex-shrink-0 transition-all ml-1"
          >
            {showStatsMobile ? 'Ẩn số liệu ▲' : 'Báo cáo ▼'}
          </button>
        </div>

        {/* Khối Thống kê chi tiết & Doanh thu: Trên mobile mặc định ẩn để bàn hiển thị ngay, có thể bấm mở ra */}
        <div className={`${showStatsMobile ? 'block' : 'hidden'} sm:block space-y-4 mb-4 sm:mb-8`}>
          {/* Executive Owner & Cashier Financial Bar (Dành cho Chủ quán & Thu ngân) */}
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 text-[var(--text)] shadow-sm border border-[var(--border)] relative overflow-hidden">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
              {/* Left: Live status */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[var(--brand-soft)] flex items-center justify-center font-black text-[var(--brand)] flex-shrink-0">
                  👑
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm text-[var(--text)] tracking-wide">TRUNG TÂM ĐIỀU HÀNH & TÀI CHÍNH</h3>
                    <span className="ui-badge ui-badge--success">
                      Ca làm việc sẵn sàng
                    </span>
                  </div>
                  <p className="text-[var(--text-muted)] text-sm mt-1">
                    Tài khoản thụ hưởng: <b>Vietcombank · 9326986694</b> (NGUYEN DANG KHAI)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs md:min-w-[460px]">
                <div className="bg-[var(--bg)] border border-[var(--border)] px-3 py-2 rounded-xl">
                  <span className="text-xs text-[var(--text-muted)] block leading-tight">VietQR</span>
                  <span className="font-bold text-sm text-[var(--text)] tabular-nums">{formatPrice(todayStats.transferRevenue)}</span>
                </div>
                <div className="bg-[var(--bg)] border border-[var(--border)] px-3 py-2 rounded-xl">
                  <span className="text-xs text-[var(--text-muted)] block leading-tight">Tiền mặt</span>
                  <span className="font-bold text-sm text-[var(--text)] tabular-nums">{formatPrice(todayStats.cashRevenue)}</span>
                </div>
                <div className="bg-[var(--bg)] border border-[var(--border)] px-3 py-2 rounded-xl">
                  <span className="text-xs text-[var(--text-muted)] block leading-tight">Bàn phục vụ</span>
                  <span className="font-bold text-sm text-[var(--text)] tabular-nums">
                    {statusCounts.occupied + statusCounts.attention}/{tables.length} ({Math.round(((statusCounts.occupied + statusCounts.attention) / tables.length) * 100)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <StatCard
              icon={<TrendingUp className="w-5 h-5" />}
              color="bg-[var(--brand-soft)]"
              label="Doanh thu hôm nay"
              value={formatPrice(todayStats.revenue)}
              trend={todayStats.hasPreviousDayData ? todayStats.revenueChangePercent : null}
              showMissingTrend={!todayStats.hasPreviousDayData}
              sub={todayStats.hasPreviousDayData ? 'So với hôm qua' : '—'}
            />
            <StatCard
              icon={<Receipt className="w-5 h-5" />}
              color="bg-[var(--brand-soft)]"
              label="Đơn hoàn thành"
              value={todayStats.completedOrders}
              trend={todayStats.hasPreviousDayData ? todayStats.orderChange : null}
              showMissingTrend={!todayStats.hasPreviousDayData}
              trendUnit=" đơn"
              sub="Trong ngày hôm nay"
            />
            <StatCard
              icon={<Utensils className="w-5 h-5" />}
              color="bg-[var(--brand-soft)]"
              label="Bàn đang phục vụ"
              value={`${statusCounts.occupied + statusCounts.attention} / ${tables.length}`}
              sub={`${statusCounts.available} bàn trống · ${statusCounts.reserved} đặt trước`}
            />
            <StatCard
              icon={<Calendar className="w-5 h-5" />}
              color="bg-[var(--brand-soft)]"
              label="Đặt bàn sắp tới"
              value={upcomingBookings.length}
              sub={upcomingBookings[0] ? `Gần nhất: ${upcomingBookings[0].time} - ${upcomingBookings[0].name}` : 'Không có'}
            />
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Floor Plan */}
          <div className="lg:col-span-3 min-w-0 w-full">
            <div id="pos-tables" className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-3 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                <div className="flex items-center justify-between w-full sm:w-auto gap-2">
                  <h2 className="font-black text-dark-900 text-sm sm:text-lg flex items-center gap-1.5">
                    <span>🗺️</span> <span>Sơ đồ bàn</span>
                    <span className="text-[10px] sm:text-xs text-gray-400 font-normal">({filteredTables.length}/{tables.length})</span>
                  </h2>

                  {/* Lưới hoặc danh sách trên điện thoại */}
                  <div className="pos-mobile-only flex items-center gap-1 bg-gray-100 p-1 rounded-lg border border-gray-200">
                    <button
                      onClick={() => setMobileScrollMode('grid')}
                      aria-pressed={mobileScrollMode === 'grid'}
                      className={`min-h-11 min-w-11 rounded-lg text-xs font-bold transition-all ${
                        mobileScrollMode === 'grid' ? 'bg-[var(--brand)] text-[#1F1B16] shadow-xs' : 'text-gray-600 hover:text-black'
                      }`}
                      title="Lưới bàn"
                    >
                      <LayoutDashboard className="mx-auto h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setMobileScrollMode('list')}
                      aria-pressed={mobileScrollMode === 'list'}
                      className={`min-h-11 min-w-11 rounded-lg text-xs font-bold transition-all ${
                        mobileScrollMode === 'list' ? 'bg-[var(--brand)] text-[#1F1B16] shadow-xs' : 'text-gray-600 hover:text-black'
                      }`}
                      title="Danh sách bàn"
                    >
                      <List className="mx-auto h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-none w-full sm:w-auto">
                  {[
                    { id: 'all', label: `Tất cả (${tables.length})` },
                    { id: 'available', label: `Trống (${statusCounts.available})` },
                    { id: 'open', label: `Đã mở (${statusCounts.open})` },
                    { id: 'occupied', label: `Có khách (${statusCounts.occupied})` },
                    { id: 'reserved', label: `Đặt trước (${statusCounts.reserved})` },
                    { id: 'attention', label: `Chú ý (${statusCounts.attention})` },
                    { id: 'cleaning', label: `Đang dọn (${statusCounts.cleaning})` },
                    { id: 'locked', label: `Tạm khóa (${statusCounts.locked})` },
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => setFilterStatus(f.id)}
                      className={`text-xs px-2.5 sm:px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-all flex-shrink-0 ${
                        filterStatus === f.id ? 'bg-dark-900 text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-3 sm:px-5 pt-3">
                <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Lọc khu vực bàn">
                  {[
                    { id: 'all', label: 'Tất cả khu vực' },
                    { id: 'indoor', label: `Trong nhà (${tables.filter(t => t.area === 'indoor').length})` },
                    { id: 'garden', label: `Sân vườn (${tables.filter(t => t.area === 'garden').length})` },
                    { id: 'vip', label: `Phòng VIP (${tables.filter(t => t.area === 'vip').length})` },
                  ].map(area => (
                    <button
                      key={area.id}
                      type="button"
                      role="tab"
                      aria-selected={filterArea === area.id}
                      onClick={() => setFilterArea(area.id)}
                      className={`min-h-10 rounded-full border px-3 text-sm font-semibold whitespace-nowrap ${
                        filterArea === area.id
                          ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[#8A3100]'
                          : 'border-[var(--border)] bg-white text-[var(--text-muted)]'
                      }`}
                    >
                      {area.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-2.5 sm:p-5">
                <div className={`pos-mobile-table-grid grid gap-2.5 px-1 pb-4 pt-1 ${
                  mobileScrollMode === 'list' ? 'grid-cols-1' : 'grid-cols-2'
                }`}>
                  {filteredTables.map(table => (
                    <TableCard key={table.id} table={table} onClick={setSelectedTable} />
                  ))}
                </div>

                {/* ================= GIAO DIỆN DESKTOP / TABLET (hidden sm:block) ================= */}
                <div className="pos-desktop-table-grid">
                  <div className="grid sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {filteredTables.map(table => (
                      <TableCard key={table.id} table={table} onClick={setSelectedTable} />
                    ))}
                  </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap gap-3 sm:gap-4 mt-4 pt-3 border-t border-gray-100">
                  {[
                    { color: 'bg-emerald-300', label: 'Trống' },
                    { color: 'bg-red-300', label: 'Có khách' },
                    { color: 'bg-yellow-300', label: 'Đã đặt' },
                    { color: 'bg-blue-300', label: 'Cần chú ý' },
                  ].map(({ color, label }) => (
                    <div key={label} className="flex items-center gap-1.5">
                      <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
                      <span className="text-[11px] sm:text-xs text-gray-500 font-medium">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Attention tables */}
            {statusCounts.attention > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-blue-200 overflow-hidden">
              <div className="p-4 bg-[var(--info-soft)] border-b border-blue-100">
                <h3 className="font-bold text-blue-900 flex items-center gap-2">
                    <Bell className="w-4 h-4" /> Cần xử lý ngay
                  </h3>
                </div>
                <div className="p-4 space-y-2">
                  {tables.filter(t => t.status === 'attention').map(t => (
                    <div
                      key={t.id}
                      className="p-3 bg-white rounded-xl border border-blue-200"
                    >
                      <div className="font-semibold text-[var(--text)] text-sm">{t.name}</div>
                      <div className="text-blue-600 text-xs mt-0.5">
                        {t.attentionType === 'payment' ? '💳 Yêu cầu thanh toán' : '🙋 Gọi phục vụ'}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => setSelectedTable(t)} className="min-h-10 flex-1 rounded-lg bg-[var(--brand-soft)] px-3 text-sm font-semibold text-[#8A3100]">Xem bàn</button>
                        <button type="button" onClick={() => clearAttention(t.id)} className="min-h-10 rounded-lg border border-[var(--border)] px-3 text-sm font-semibold text-[var(--text)]">Đã xử lý</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upcoming bookings */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 border-b border-gray-100">
                <h3 className="font-bold text-dark-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary-500" /> Đặt bàn hôm nay
                </h3>
              </div>
              <div className="p-4 space-y-3">
                {upcomingBookings.length === 0 ? (
                  <p className="text-gray-400 text-sm text-center py-4">Không có đặt bàn</p>
                ) : (
                  upcomingBookings.map(booking => (
                    <div key={booking.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                      <div className="min-w-12 h-8 bg-[var(--brand-soft)] text-[#8A3100] rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 px-1">
                        {booking.time}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-dark-900 text-sm truncate">{booking.name}</p>
                        <p className="text-gray-500 text-xs">{booking.adults + booking.children} khách · {booking.note || 'Không có ghi chú'}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedTable && (
        <TableDetailPanel
          table={tables.find(t => t.id === selectedTable.id) || selectedTable}
          isManager={isManager}
          onClose={() => setSelectedTable(null)}
        />
      )}

      {/* Modal Quản lý Thực đơn CRUD */}
      <DeferredModal
        component={MenuManagementModal}
        isOpen={showMenuModal}
        isManager={isManager}
        onClose={() => setShowMenuModal(false)}
      />

      {/* Modal Quản lý Đặt bàn & Check-in */}
      <DeferredModal
        component={BookingManagementModal}
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
      />

      {/* Modal Lịch sử Hóa đơn & Hoàn tiền */}
      <DeferredModal
        component={InvoiceHistoryModal}
        isOpen={showInvoiceModal}
        isManager={isManager}
        onClose={() => setShowInvoiceModal(false)}
      />

      {/* Modal Kết ca Thu ngân */}
      <DeferredModal
        component={ShiftCloseModal}
        isOpen={showShiftModal}
        currentStaff={activeUser}
        onClose={() => setShowShiftModal(false)}
      />

      {/* Trung tâm Quản trị (KM, Bàn, Kho, NV, Audit, CRM) */}
      <DeferredModal
        component={OperationsHubModal}
        isOpen={showHubModal}
        isManager={isManager}
        initialTab={hubInitialTab}
        onClose={() => setShowHubModal(false)}
      />

      {/* Modal In Mã QR Đặt Bàn theo Tên Miền */}
      <DeferredModal
        component={TableQRPrintModal}
        isOpen={showQRPrintModal}
        onClose={() => setShowQRPrintModal(false)}
      />

      {/* Modal Báo Cáo Doanh Thu */}
      <DeferredModal
        component={AnalyticsModal}
        isOpen={showAnalyticsModal}
        onClose={() => setShowAnalyticsModal(false)}
      />

      {/* Modal Cài Đặt Nhà Hàng & VietQR */}
      <DeferredModal
        component={SettingsModal}
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
      />

      {showMoreMenu && (
        <div
          className="pos-mobile-only pos-more-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setShowMoreMenu(false);
          }}
        >
          <section className="pos-more-sheet" role="dialog" aria-modal="true" aria-label="Thêm chức năng">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-300" />
            <h2 className="mb-3 text-lg font-bold text-[var(--text)]">Thêm chức năng</h2>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={attentionSoundEnabled} onClick={toggleAttentionSound}>
                <Bell />Âm báo {attentionSoundEnabled ? 'Bật' : 'Tắt'}
              </button>
              <button type="button" onClick={() => { setShowShiftModal(true); setShowMoreMenu(false); }}><Briefcase />Kết ca</button>
              <button type="button" onClick={() => { setShowMenuModal(true); setShowMoreMenu(false); }}><Utensils />Thực đơn</button>
              <button type="button" onClick={() => { setHubInitialTab('promotions'); setShowHubModal(true); setShowMoreMenu(false); }}><LayoutGrid />Quản trị & Kho</button>
              <button type="button" onClick={() => { setShowQRPrintModal(true); setShowMoreMenu(false); }}><Printer />In QR</button>
              <button type="button" onClick={() => { setShowSettingsModal(true); setShowMoreMenu(false); }}><Settings />Cài đặt</button>
              <button type="button" onClick={() => { setHubInitialTab('audit'); setShowHubModal(true); setShowMoreMenu(false); }}><Shield />Nhật ký</button>
              {onSwitchCustomer && (
                <button type="button" onClick={() => { setShowMoreMenu(false); onSwitchCustomer(); }}><Users />Màn hình khách</button>
              )}
            </div>
          </section>
        </div>
      )}

      {!selectedTable && <nav className="pos-mobile-nav" aria-label="Điều hướng POS">
        <button
          type="button"
          onClick={() => {
            setMobileNavActive('tables');
            document.getElementById('pos-tables')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          aria-current={mobileNavActive === 'tables' ? 'page' : undefined}
        >
          <span className="relative"><LayoutGrid />{statusCounts.attention > 0 && <span className="pos-nav-count">{statusCounts.attention}</span>}</span>
          <span>Bàn</span>
        </button>
        <button type="button" onClick={() => { setMobileNavActive('booking'); setShowBookingModal(true); }} aria-current={mobileNavActive === 'booking' ? 'page' : undefined}>
          <Calendar /><span>Đặt bàn</span>
        </button>
        <button type="button" onClick={() => { setMobileNavActive('invoices'); setShowInvoiceModal(true); }} aria-current={mobileNavActive === 'invoices' ? 'page' : undefined}>
          <Receipt /><span>Hóa đơn</span>
        </button>
        <button type="button" onClick={() => { setMobileNavActive('reports'); setShowAnalyticsModal(true); }} aria-current={mobileNavActive === 'reports' ? 'page' : undefined}>
          <BarChart3 /><span>Báo cáo</span>
        </button>
        <button type="button" onClick={() => setShowMoreMenu(true)} aria-expanded={showMoreMenu}>
          <MoreHorizontal /><span>Thêm</span>
        </button>
      </nav>}
    </div>
  );
};

export default POSDashboard;
