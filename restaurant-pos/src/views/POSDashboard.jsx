import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import {
  LayoutGrid, TrendingUp, Users, Calendar, Bell, QrCode, X, Plus, Minus,
  Trash2, ChevronRight, CreditCard, Banknote, Smartphone, CheckCircle,
  Clock, AlertCircle, ChefHat, Utensils, Receipt, ArrowLeftRight, Merge,
  Settings, BarChart3, Printer, Globe, Briefcase, Shield, Lock,
  MoreHorizontal, List, LayoutDashboard, Search, Volume2, VolumeX,
  RotateCcw, Flame, Wallet, ShoppingBag, Scissors, Link2, DoorOpen
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice, getElapsedTime, formatTime, roundToNearestThousand } from '../data/mockData';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import TableTransferModal from '../components/TableTransferModal';
import BillSplitter from '../components/BillSplitter';
import ManagerPinModal from '../components/admin/ManagerPinModal';
import { getAppBaseUrl } from '../utils/appBaseUrl';
import { formatVietnamDateTime, formatVietnamLongDate, formatVietnamTime, getVietnamDateKey } from '../utils/restaurantSelectors';
import { getBookingAlerts, getBookingStatusMeta } from '../utils/bookingEngine';
import { getCashSuggestions, PAYMENT_METHOD_LABELS, ORDER_CHANNELS } from '../utils/kitchenUtils';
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
const TableCard = ({ table, bookingInfo, onClick, onQuickAction }) => {
  const [elapsed, setElapsed] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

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
    attention: { stripe: 'attention', badge: 'ui-badge--info', dot: 'bg-blue-700', label: table.attentionType === 'payment' ? 'Chờ thanh toán' : 'Cần chú ý' },
    cleaning: { stripe: 'reserved', badge: 'ui-badge--warning', dot: 'bg-amber-700', label: 'Đang dọn' },
    locked: { stripe: 'reserved', badge: 'ui-badge--danger', dot: 'bg-gray-600', label: 'Tạm khóa' },
  };

  const cfg = statusConfig[table.status] || statusConfig.available;
  const isAttention = table.status === 'attention';
  const isLongVisit = table.seatTime && (Date.now() - new Date(table.seatTime).getTime()) > 90 * 60 * 1000;
  const hasDelayedDish = (table.currentOrder || []).some(it => (
    ['pending', 'accepted', 'cooking'].includes(it.status)
    && it.orderedAt
    && (Date.now() - new Date(it.orderedAt).getTime()) > 15 * 60 * 1000
  ));
  const isBookingLate = Boolean(bookingInfo?.isLate);
  const isBookingSoon = Boolean(bookingInfo?.isSoon && !isBookingLate);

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
      className={`relative pos-table-card pos-table-card--${cfg.stripe} ${isAttention ? 'pos-table-card--attention' : ''} ${
        isBookingLate ? '!border-red-500 !bg-red-50/70 ring-2 ring-red-400/50' : isBookingSoon && table.status === 'available' ? '!border-amber-400 !bg-amber-50/30' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0 flex-1">
          <span className="font-bold text-[var(--text)] text-sm block truncate leading-tight">
            {table.name}
            {table.mergedLabel && <span className="ml-1 text-[10px] font-bold text-purple-700">🔗</span>}
          </span>
          <div className="flex items-center gap-1 mt-1 flex-wrap">
            <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${cfg.dot} flex-shrink-0`} />
            <span className={`ui-badge ${cfg.badge} !px-2 !py-0.5 truncate`}>{cfg.label}</span>
            {isBookingLate && (
              <span className="ui-badge ui-badge--danger !px-2 !py-0.5">Trễ {bookingInfo.lateMinutes}p</span>
            )}
            {hasDelayedDish && (
              <span className="ui-badge ui-badge--danger !px-1.5 !py-0.5" title="Có món chờ bếp quá 15 phút">⏳ Món trễ</span>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0 flex flex-col items-end">
          <div className="flex items-center gap-1">
            <span className="text-xs text-[var(--text-muted)] font-semibold">{table.capacity} chỗ</span>
            {onQuickAction && (
              <button
                type="button"
                aria-label={`Thao tác nhanh ${table.name}`}
                onClick={e => {
                  e.stopPropagation();
                  setMenuOpen(v => !v);
                }}
                className="w-6 h-6 rounded-lg hover:bg-gray-200 flex items-center justify-center text-gray-500"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            )}
          </div>
          {isLongVisit && <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 rounded mt-0.5" title="Khách ngồi hơn 90 phút">⏱ &gt;90p</span>}
          {table.seatTime && <div className="text-xs text-[var(--text-muted)] mt-0.5">{elapsed}</div>}
        </div>
      </div>

      {menuOpen && onQuickAction && (
        <div
          className="absolute right-2 top-9 z-30 w-40 rounded-xl border border-gray-200 bg-white shadow-xl p-1 text-xs font-bold text-gray-800 space-y-0.5"
          onClick={e => e.stopPropagation()}
        >
          {[
            { id: 'open', label: table.status === 'available' ? 'Mở bàn' : 'Chi tiết bàn' },
            { id: 'transfer', label: 'Chuyển bàn' },
            { id: 'merge', label: 'Gộp bàn' },
            { id: 'split', label: 'Tách / Chuyển món' },
            { id: 'join', label: 'Ghép bàn đoàn' },
            { id: 'lock', label: table.status === 'locked' ? 'Mở khóa' : 'Tạm khóa' },
          ].map(act => (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onQuickAction(table, act.id);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-orange-50 hover:text-orange-800"
            >
              {act.label}
            </button>
          ))}
        </div>
      )}

      {table.status === 'occupied' || table.status === 'attention' ? (
        <div className="mt-3 pt-2 border-t border-[var(--border)] flex items-center justify-between gap-1">
          <div className="text-sm text-[var(--text-muted)] truncate">{table.currentOrder.length} món</div>
          <div className="font-bold text-[var(--text)] text-sm truncate ml-auto">{formatPrice(table.totalAmount)}</div>
        </div>
      ) : table.status === 'reserved' || bookingInfo ? (
        <div className={`mt-3 pt-2 border-t border-[var(--border)] flex items-center justify-between text-xs truncate gap-1 ${
          isBookingLate ? 'text-red-800 font-bold' : 'text-[var(--text-muted)]'
        }`}>
          <span className="truncate font-semibold">
            Đặt {bookingInfo?.booking?.time || table.reservedTime} - {bookingInfo?.booking?.name || table.reservedBy || 'Khách đặt'}
          </span>
          {bookingInfo?.booking?.depositPaid && bookingInfo.booking.deposit > 0 && (
            <span className="text-[10px] font-black text-emerald-700 flex-shrink-0">Cọc</span>
          )}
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
const TableDetailPanel = ({ table, onClose, isManager, initialTransferMode = null }) => {
  const {
    checkoutTable, addItemToTable, removeItemFromTable, editTableOrderItem,
    cancelSentTableItem, resendTableItemToKitchen, openCashDrawer, clearAttention,
    addToast, tables, menuItems, promotions, addAuditLog, tableSessions, bookings,
    openTable, closeTable, markTableClean, toggleTableLock, settings, approveOrder, rejectOrder,
    serviceRequests, acknowledgeServiceRequest, completeServiceRequest,
    paymentClaims, splitPayments, tableInvoiceInfos, dispatchBookingPreOrders,
  } = useRestaurant();
  const [activeTab, setActiveTab] = useState('order');
  const [showCheckout, setShowCheckout] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [discountMode, setDiscountMode] = useState('percent'); // 'percent' | 'fixed'
  const [manualDiscountInput, setManualDiscountInput] = useState('');
  const [surchargeInput, setSurchargeInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash'); // cash | transfer | card | wallet | mixed
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [mixedPay, setMixedPay] = useState({ cash: '', transfer: '', card: '', wallet: '' });
  const [couponCode, setCouponCode] = useState('');
  const [showQR, setShowQR] = useState(false);
  const [showVietQR, setShowVietQR] = useState(false);
  const [showBillSplitter, setShowBillSplitter] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [showProformaBill, setShowProformaBill] = useState(false);
  const [billData, setBillData] = useState(null);
  const [addingItem, setAddingItem] = useState(false);
  const [showTransfer, setShowTransfer] = useState(Boolean(initialTransferMode));
  const [transferMode, setTransferMode] = useState(initialTransferMode || 'transfer');
  const [pendingCancelIdx, setPendingCancelIdx] = useState(null);
  const [pendingPinAction, setPendingPinAction] = useState(null); // { type: 'cancel' | 'qty' | 'discount', ... }
  const [itemReason, setItemReason] = useState('');
  const [editingItemIdx, setEditingItemIdx] = useState(null);
  const [editingQty, setEditingQty] = useState(1);
  const [editingNote, setEditingNote] = useState('');
  const [showPinModal, setShowPinModal] = useState(false);
  const [guestCount, setGuestCount] = useState(Math.min(2, table.capacity));
  const [openedCode, setOpenedCode] = useState('');
  const currentSession = tableSessions.find(session => (
    session.tableId === table.id && session.status === 'open' && session.id === table.tableSessionId
  ));
  const linkedBooking = (currentSession?.bookingId || table.bookingId)
    ? bookings.find(b => b.id === (currentSession?.bookingId || table.bookingId) || b.code === (currentSession?.bookingId || table.bookingId))
    : null;
  const depositCredit = Number(currentSession?.depositCredit ?? (linkedBooking?.depositPaid ? linkedBooking.deposit : 0)) || 0;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const subtotal = table.totalAmount;
  const manualDiscountVal = Math.max(0, Number(manualDiscountInput) || 0);
  const discountAmount = discountMode === 'fixed'
    ? Math.min(subtotal, Math.round(manualDiscountVal))
    : Math.round(subtotal * (discount / 100));
  const surcharge = Math.max(0, Math.round(Number(surchargeInput) || 0));
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const serviceFee = Math.round(discountedSubtotal * (Number(settings.serviceFeePercent) || 0) / 100);
  const vat = Math.round((discountedSubtotal + serviceFee + surcharge) * (Number(settings.vatRate) || 0) / 100);
  const totalBeforeRounding = discountedSubtotal + serviceFee + surcharge + vat;
  const total = roundToNearestThousand(totalBeforeRounding, settings.roundingUnit);
  const roundingAdjustment = total - totalBeforeRounding;
  const depositDeducted = Math.min(total, depositCredit);
  const amountDue = Math.max(0, total - depositDeducted);
  const cashReceivedNum = Math.max(0, Math.round(Number(cashReceivedInput) || 0));
  const changeGiven = paymentMethod === 'cash' && cashReceivedNum >= amountDue ? cashReceivedNum - amountDue : 0;
  const mixedBreakdown = {
    cash: Math.max(0, Math.round(Number(mixedPay.cash) || 0)),
    transfer: Math.max(0, Math.round(Number(mixedPay.transfer) || 0)),
    card: Math.max(0, Math.round(Number(mixedPay.card) || 0)),
    wallet: Math.max(0, Math.round(Number(mixedPay.wallet) || 0)),
  };
  const mixedSum = mixedBreakdown.cash + mixedBreakdown.transfer + mixedBreakdown.card + mixedBreakdown.wallet;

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
    setEditingItemIdx(idx);
    setEditingQty(table.currentOrder[idx]?.quantity || 1);
    setEditingNote(table.currentOrder[idx]?.note || '');
    setPendingCancelIdx(idx);
    setItemReason('');
  };

  const confirmCancelItem = () => {
    if (!itemReason.trim()) {
      addToast('❌ Vui lòng nhập lý do hủy món (bắt buộc)!', 'error');
      return;
    }
    if (isManager) {
      cancelSentTableItem(table.id, pendingCancelIdx, itemReason.trim());
      setPendingCancelIdx(null);
      setEditingItemIdx(null);
      setItemReason('');
    } else {
      setPendingPinAction({ type: 'cancel', idx: pendingCancelIdx, reason: itemReason.trim() });
      setShowPinModal(true);
    }
  };

  const confirmEditItem = () => {
    if (!itemReason.trim()) {
      addToast('❌ Vui lòng nhập lý do sửa số lượng / ghi chú món!', 'error');
      return;
    }
    if (isManager) {
      editTableOrderItem(table.id, editingItemIdx, { quantity: Number(editingQty), note: editingNote }, itemReason.trim());
      addToast('✅ Đã sửa món & gửi phiếu báo bếp!', 'success');
      setEditingItemIdx(null);
      setPendingCancelIdx(null);
      setItemReason('');
    } else {
      setPendingPinAction({ type: 'edit', idx: editingItemIdx, qty: Number(editingQty), note: editingNote, reason: itemReason.trim() });
      setShowPinModal(true);
    }
  };

  const sessionKey = currentSession?.id || `table-${table.id}`;
  const tableSplitPlan = splitPayments?.[sessionKey];
  const splitParts = tableSplitPlan?.parts || [];
  const hasActiveSplitPaid = splitParts.some(p => p.status === 'paid');
  const splitPaidTotal = splitParts.filter(p => p.status === 'paid').reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const splitIncomplete = hasActiveSplitPaid && splitPaidTotal < total;
  const openTableRequests = (serviceRequests || []).filter(r => Number(r.tableId) === Number(table.id) && r.status !== 'completed');
  const pendingClaims = (paymentClaims || []).filter(c => Number(c.tableId) === Number(table.id) && c.status === 'pending_verification');
  const companyInvoiceInfo = tableInvoiceInfos?.[currentSession?.id || String(table.id)];

  const handleCheckout = (overrideDiscount = discount, overrideMethod = paymentMethod) => {
    if (splitIncomplete && overrideMethod !== 'split_completed') {
      addToast(`Bàn đang chia bill (${formatPrice(splitPaidTotal)}/${formatPrice(total)}). Vui lòng thu đủ các phần trong Chia hóa đơn!`, 'warning');
      setShowBillSplitter(true);
      return;
    }
    const finalMethod = overrideMethod === 'split_completed' ? 'mixed' : overrideMethod;
    if (finalMethod === 'mixed' && overrideMethod !== 'split_completed' && mixedSum !== amountDue) {
      addToast(`⚠️ Tổng thanh toán hỗn hợp (${formatPrice(mixedSum)}) phải bằng Số còn phải thu (${formatPrice(amountDue)})!`, 'error');
      return;
    }
    const result = checkoutTable(
      table.id,
      overrideDiscount,
      finalMethod,
      appliedPromoCode,
      {
        discountMode,
        discountPercent: overrideDiscount,
        discountAmount: discountMode === 'fixed' ? manualDiscountVal : undefined,
        surcharge,
        cashReceived: finalMethod === 'cash' ? (cashReceivedNum || amountDue) : (finalMethod === 'mixed' ? mixedBreakdown.cash : 0),
        paymentBreakdown: finalMethod === 'mixed'
          ? (overrideMethod === 'split_completed'
            ? splitParts.reduce((acc, p) => {
                if (p.status === 'paid') {
                  const key = p.method === 'vietqr' ? 'transfer' : (p.method || 'cash');
                  acc[key] = (acc[key] || 0) + Number(p.amount || 0);
                }
                return acc;
              }, {})
            : mixedBreakdown)
          : undefined,
      }
    );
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
              {billData.discountAmount > 0 && <div className="flex justify-between text-xs text-red-500"><span>Giảm giá</span><span>-{formatPrice(billData.discountAmount)}</span></div>}
              {billData.surcharge > 0 && <div className="flex justify-between text-xs text-gray-600"><span>Phụ thu</span><span>{formatPrice(billData.surcharge)}</span></div>}
              {billData.serviceFee > 0 && <div className="flex justify-between text-xs text-gray-500"><span>Phí phục vụ</span><span>{formatPrice(billData.serviceFee)}</span></div>}
              <div className="flex justify-between text-xs text-gray-500"><span>VAT ({settings.vatRate}%)</span><span>{formatPrice(billData.vat)}</span></div>
              {billData.roundingAdjustment !== 0 && (
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Làm tròn đến {settings.roundingUnit}đ</span>
                  <span>{billData.roundingAdjustment > 0 ? '+' : ''}{formatPrice(billData.roundingAdjustment)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base border-t border-gray-300 pt-2 mt-2">
                <span>TỔNG HÓA ĐƠN</span><span className="text-primary-600">{formatPrice(billData.total)}</span>
              </div>
              {billData.depositDeducted > 0 && (
                <>
                  <div className="flex justify-between text-xs text-emerald-700 font-bold">
                    <span>Trừ tiền cọc đặt bàn</span>
                    <span>-{formatPrice(billData.depositDeducted)}</span>
                  </div>
                  <div className="flex justify-between font-black text-base text-emerald-700 border-t border-dashed border-gray-300 pt-1">
                    <span>THỰC THU</span>
                    <span>{formatPrice(billData.amountDue)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Phương thức</span>
                <span>{PAYMENT_METHOD_LABELS[billData.paymentMethod] || billData.paymentMethod}</span>
              </div>
              {billData.cashReceived > 0 && (
                <>
                  <div className="flex justify-between text-xs text-gray-600"><span>Tiền khách đưa</span><span>{formatPrice(billData.cashReceived)}</span></div>
                  <div className="flex justify-between text-xs font-bold text-emerald-700"><span>Tiền thối lại</span><span>{formatPrice(billData.changeGiven || 0)}</span></div>
                </>
              )}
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
              {openTableRequests.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-blue-900">🛎️ Yêu cầu từ khách ({openTableRequests.length})</span>
                    <button type="button" onClick={() => clearAttention(table.id)} className="text-xs font-bold text-blue-700 underline">
                      Xong tất cả
                    </button>
                  </div>
                  {openTableRequests.map(req => (
                    <div key={req.id} className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-blue-100 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-gray-900 truncate">{req.label || req.type}</p>
                        <p className="text-[10px] text-gray-500">{formatVietnamTime(req.createdAt)} · {req.status === 'acknowledged' ? 'Đã nhận' : 'Mới'}</p>
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        {req.status !== 'acknowledged' && (
                          <button type="button" onClick={() => acknowledgeServiceRequest(req.id)} className="rounded-lg bg-blue-100 px-2 py-1 font-bold text-blue-800">
                            Đã nhận
                          </button>
                        )}
                        <button type="button" onClick={() => completeServiceRequest(req.id)} className="rounded-lg bg-emerald-600 px-2 py-1 font-bold text-white">
                          Đã xử lý
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {pendingClaims.length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs space-y-1">
                  <p className="font-black text-amber-900">💳 Khách báo đã chuyển khoản VietQR (Chờ đối soát):</p>
                  {pendingClaims.map(c => (
                    <p key={c.id} className="text-amber-800">
                      • <b>{formatPrice(c.amount)}</b> · ND: <code className="bg-white px-1 rounded">{c.transferContent}</code> ({formatVietnamTime(c.createdAt)})
                    </p>
                  ))}
                </div>
              )}

              {table.status === 'attention' && openTableRequests.length === 0 && (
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

              {linkedBooking?.preOrders?.length > 0 && !linkedBooking.preOrdersDispatched && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-black text-amber-900">🍽️ Có {linkedBooking.preOrders.length} món đặt trước ({linkedBooking.code})</p>
                    <p className="text-amber-800">
                      Hẹn lên lúc: {linkedBooking.preOrderServeAt ? formatVietnamTime(linkedBooking.preOrderServeAt) : 'Theo lịch'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatchBookingPreOrders(linkedBooking.id)}
                    className="rounded-lg bg-orange-600 text-white px-3 py-1.5 font-bold flex-shrink-0"
                  >
                    Gửi bếp ngay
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
                    <div key={i} className={`p-3 rounded-xl space-y-2 ${item.status === 'cancelled' ? 'bg-red-50/70 opacity-75' : 'bg-gray-50'}`}>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className={`font-semibold text-sm truncate ${item.status === 'cancelled' ? 'line-through text-red-700' : 'text-dark-900'}`}>
                            {item.urgent && <span className="mr-1 text-red-600">🚨</span>}
                            {item.name}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[item.status] || 'bg-gray-100 text-gray-700'}`}>
                              {statusLabel[item.status] || item.status}
                            </span>
                            <span className="text-xs text-gray-500 font-bold">x{item.quantity}</span>
                            {item.note && <span className="text-xs text-orange-600 italic truncate">· {item.note}</span>}
                          </div>
                          {item.returnReason && <p className="mt-1 text-[11px] text-red-600">Lý do trả/hủy: {item.returnReason}</p>}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {item.status === 'awaiting_approval' && (
                            <>
                              <button type="button" onClick={() => approveOrder(item.orderId)} className="min-h-9 rounded-lg bg-emerald-600 px-2 text-[10px] font-black text-white">Duyệt</button>
                              <button type="button" onClick={() => rejectOrder(item.orderId, 'Thu ngân từ chối')} className="min-h-9 rounded-lg bg-red-600 px-2 text-[10px] font-black text-white">Từ chối</button>
                            </>
                          )}
                          <span className="price-vnd text-sm mr-1">{formatPrice(item.price * item.quantity)}</span>
                          {item.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => editTableOrderItem(table.id, i, { urgent: !item.urgent })}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center ${item.urgent ? 'bg-red-600 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'}`}
                                title="Đánh dấu món gấp"
                              >
                                <Flame className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => resendTableItemToKitchen(table.id, i)}
                                className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 flex items-center justify-center"
                                title="Gửi lại bếp"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRequestRemoveItem(i)}
                                className="w-7 h-7 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 flex items-center justify-center transition-all"
                                title={isManager ? 'Sửa / Hủy món' : 'Sửa / Hủy món (Cần PIN Quản lý)'}
                              >
                                {isManager ? <Trash2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {editingItemIdx === i && (
                        <div className="bg-white border border-orange-200 rounded-xl p-2.5 space-y-2 text-xs">
                          <div className="grid grid-cols-3 gap-2">
                            <input type="number" min="1" value={editingQty} onChange={e => setEditingQty(e.target.value)} className="px-2 py-1 border rounded-lg font-bold" />
                            <input type="text" value={editingNote} onChange={e => setEditingNote(e.target.value)} placeholder="Ghi chú mới..." className="col-span-2 px-2 py-1 border rounded-lg" />
                          </div>
                          <input type="text" value={itemReason} onChange={e => setItemReason(e.target.value)} placeholder="Lý do sửa / hủy món (bắt buộc)..." className="w-full px-2 py-1 border border-red-200 rounded-lg" />
                          <div className="flex gap-1.5">
                            <button type="button" onClick={confirmEditItem} className="flex-1 py-1.5 rounded-lg bg-blue-600 text-white font-bold">
                              {isManager ? 'Lưu sửa & báo bếp' : 'Sửa (PIN QL)'}
                            </button>
                            <button type="button" onClick={confirmCancelItem} className="flex-1 py-1.5 rounded-lg bg-red-600 text-white font-bold">
                              {isManager ? 'Hủy món & báo bếp' : 'Hủy (PIN QL)'}
                            </button>
                            <button type="button" onClick={() => { setEditingItemIdx(null); setPendingCancelIdx(null); }} className="px-2.5 py-1.5 rounded-lg bg-gray-100 font-bold">
                              Đóng
                            </button>
                          </div>
                        </div>
                      )}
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
              {/* Coupon, Manual Discount & Surcharge */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">Mã giảm giá / Giảm tay / Phụ thu</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={e => setCouponCode(e.target.value)}
                    placeholder="SALE10, VIP20, WELCOME5..."
                    className="flex-1 px-3 py-2 border-2 border-gray-200 rounded-xl text-xs font-bold"
                  />
                  <button onClick={handleApplyCoupon} className="px-3.5 bg-dark-900 text-white rounded-xl font-semibold text-xs btn-press">
                    Áp mã
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <select value={discountMode} onChange={e => setDiscountMode(e.target.value)} className="px-2 py-1.5 border border-gray-200 rounded-xl font-bold bg-white">
                    <option value="percent">Giảm %</option>
                    <option value="fixed">Giảm tiền (đ)</option>
                  </select>
                  {discountMode === 'percent' ? (
                    <input
                      type="number" min="0" max="100"
                      value={discount}
                      onChange={e => {
                        if (!isManager && Number(e.target.value) > 10) {
                          addToast('🔒 Thu ngân chỉ giảm tay tối đa 10%!', 'warning');
                          return;
                        }
                        setDiscount(Math.max(0, Math.min(100, Number(e.target.value) || 0)));
                      }}
                      placeholder="% giảm"
                      className="px-2.5 py-1.5 border border-gray-200 rounded-xl font-bold"
                    />
                  ) : (
                    <input
                      type="number" min="0" step="1000"
                      value={manualDiscountInput}
                      onChange={e => {
                        if (!isManager && Number(e.target.value) > 50000) {
                          addToast('🔒 Giảm tay > 50k cần quyền Quản lý!', 'warning');
                          return;
                        }
                        setManualDiscountInput(e.target.value);
                      }}
                      placeholder="Số tiền giảm"
                      className="px-2.5 py-1.5 border border-gray-200 rounded-xl font-bold"
                    />
                  )}
                  <input
                    type="number" min="0" step="1000"
                    value={surchargeInput}
                    onChange={e => setSurchargeInput(e.target.value)}
                    placeholder="Phụ thu (đ)"
                    className="px-2.5 py-1.5 border border-gray-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              {/* Bill summary */}
              <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Tạm tính</span><span>{formatPrice(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-sm text-red-500">
                    <span>Giảm giá {discountMode === 'percent' ? `(${discount}%)` : '(tiền)'}</span><span>-{formatPrice(discountAmount)}</span>
                  </div>
                )}
                {surcharge > 0 && (
                  <div className="flex justify-between text-sm text-gray-600"><span>Phụ thu</span><span>{formatPrice(surcharge)}</span></div>
                )}
                {serviceFee > 0 && <div className="flex justify-between text-sm text-gray-600"><span>Phí phục vụ ({settings.serviceFeePercent}%)</span><span>{formatPrice(serviceFee)}</span></div>}
                <div className="flex justify-between text-sm text-gray-600">
                  <span>VAT ({settings.vatRate}%)</span><span>{formatPrice(vat)}</span>
                </div>
                <div className="flex justify-between font-black text-lg border-t border-gray-200 pt-2 mt-2">
                  <span className="text-dark-900">Tổng hóa đơn</span>
                  <span className="text-primary-600">{formatPrice(total)}</span>
                </div>
                {depositDeducted > 0 && (
                  <>
                    <div className="flex justify-between text-sm font-bold text-emerald-700">
                      <span>Trừ tiền cọc ({linkedBooking?.code || 'Đặt bàn'})</span>
                      <span>-{formatPrice(depositDeducted)}</span>
                    </div>
                    <div className="flex justify-between font-black text-lg border-t border-dashed border-emerald-300 pt-2 text-emerald-700">
                      <span>Còn phải thu</span>
                      <span>{formatPrice(amountDue)}</span>
                    </div>
                  </>
                )}
              </div>

              {/* Payment method: Tiền mặt / VietQR / Thẻ / Ví / Hỗn hợp */}
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 block">Phương thức thanh toán</label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {[
                    { id: 'cash', label: 'Tiền mặt', icon: <Banknote className="w-4 h-4" /> },
                    { id: 'transfer', label: 'VietQR', icon: <Smartphone className="w-4 h-4" /> },
                    { id: 'card', label: 'Thẻ', icon: <CreditCard className="w-4 h-4" /> },
                    { id: 'wallet', label: 'Ví ĐT', icon: <Wallet className="w-4 h-4" /> },
                    { id: 'mixed', label: 'Hỗn hợp', icon: <Merge className="w-4 h-4" /> },
                  ].map(method => (
                    <button
                      key={method.id}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`p-2 rounded-xl border-2 flex flex-col items-center gap-0.5 transition-all btn-press ${
                        paymentMethod === method.id
                          ? 'border-primary-500 bg-primary-50 text-primary-600'
                          : 'border-gray-200 text-gray-500 hover:border-gray-300'
                      }`}
                    >
                      {method.icon}
                      <span className="text-[11px] font-semibold">{method.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'cash' && amountDue > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-900">Tiền khách đưa:</span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={cashReceivedInput}
                      onChange={e => setCashReceivedInput(e.target.value)}
                      placeholder={String(amountDue)}
                      className="w-36 px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg font-mono font-black text-right"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {getCashSuggestions(amountDue).map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCashReceivedInput(String(val))}
                        className="px-2 py-1 rounded-lg bg-white border border-amber-300 font-bold text-amber-900"
                      >
                        {formatPrice(val)}
                      </button>
                    ))}
                  </div>
                  {cashReceivedNum > 0 && (
                    <div className="flex justify-between font-black text-sm pt-1 border-t border-amber-200">
                      <span>Tiền thối lại:</span>
                      <span className={cashReceivedNum >= amountDue ? 'text-emerald-700' : 'text-red-600'}>
                        {cashReceivedNum >= amountDue ? formatPrice(changeGiven) : `Thiếu ${formatPrice(amountDue - cashReceivedNum)}`}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {paymentMethod === 'mixed' && amountDue > 0 && (
                <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3 space-y-2 text-xs">
                  <p className="font-black text-purple-900">Nhập số tiền cho từng hình thức (Tổng phải bằng {formatPrice(amountDue)}):</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { k: 'cash', label: 'Tiền mặt' },
                      { k: 'transfer', label: 'VietQR' },
                      { k: 'card', label: 'Thẻ' },
                      { k: 'wallet', label: 'Ví điện tử' },
                    ].map(item => (
                      <label key={item.k} className="font-bold text-gray-700">
                        {item.label}
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={mixedPay[item.k]}
                          onChange={e => setMixedPay(prev => ({ ...prev, [item.k]: e.target.value }))}
                          placeholder="0"
                          className="mt-0.5 w-full px-2.5 py-1.5 bg-white border border-purple-200 rounded-lg font-mono font-bold"
                        />
                      </label>
                    ))}
                  </div>
                  <div className={`flex justify-between font-black pt-1 border-t border-purple-200 ${mixedSum === amountDue ? 'text-emerald-700' : 'text-red-600'}`}>
                    <span>Tổng đã phân bổ:</span>
                    <span>{formatPrice(mixedSum)} / {formatPrice(amountDue)}</span>
                  </div>
                </div>
              )}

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

              {companyInvoiceInfo && (companyInvoiceInfo.taxCode || companyInvoiceInfo.companyName) && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs space-y-0.5">
                  <p className="font-black text-blue-900">🏢 Thông tin xuất hóa đơn công ty:</p>
                  <p className="text-blue-800">MST: <b>{companyInvoiceInfo.taxCode}</b> · {companyInvoiceInfo.companyName}</p>
                  {companyInvoiceInfo.companyAddress && <p className="text-blue-700">{companyInvoiceInfo.companyAddress}</p>}
                </div>
              )}

              {splitIncomplete && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900 font-bold">
                  ⚠️ Đang chia hóa đơn: Đã thu {formatPrice(splitPaidTotal)} / {formatPrice(total)}. Cần thu đủ tất cả phần trước khi đóng hóa đơn.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowProformaBill(true)}
                  disabled={table.totalAmount === 0}
                  className="bg-gray-100 hover:bg-gray-200 border border-gray-300 disabled:opacity-40 text-gray-800 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> In tạm tính K80
                </button>
                <button
                  type="button"
                  onClick={() => openCashDrawer(`Mở két thanh toán ${table.name}`)}
                  className="bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <DoorOpen className="w-4 h-4" /> Mở két tiền
                </button>
                <button
                  type="button"
                  onClick={() => setShowBillSplitter(true)}
                  disabled={table.totalAmount === 0}
                  className="bg-purple-50 hover:bg-purple-100 border border-purple-200 disabled:opacity-40 text-purple-800 py-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Users className="w-4 h-4" /> Chia hóa đơn ({splitParts.filter(p => p.status === 'paid').length}/{splitParts.length || 0})
                </button>
                <button
                  onClick={() => {
                    if (paymentMethod === 'transfer' && amountDue > 0) {
                      setShowVietQR(true);
                    } else {
                      handleCheckout();
                    }
                  }}
                  disabled={table.totalAmount === 0 || splitIncomplete}
                  className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-300 text-white py-3 rounded-2xl font-bold transition-all btn-press shadow-lg shadow-emerald-200 flex items-center justify-center gap-1.5 text-xs"
                >
                  <CheckCircle className="w-4 h-4" />
                  {amountDue === 0 && depositDeducted > 0
                    ? 'Hoàn tất (Đã trừ đủ cọc)'
                    : paymentMethod === 'transfer'
                    ? `VietQR ${formatPrice(amountDue)}`
                    : `Thu đủ ${formatPrice(amountDue)}`}
                </button>
              </div>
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
          orderId={`HD-${String(currentSession?.id || table.id).slice(-4).toUpperCase()}`}
          amount={amountDue}
          mode="pos"
          onClose={() => setShowVietQR(false)}
          onSuccess={() => {
            handleCheckout();
            addToast(`✅ Thu ngân đã xác nhận thanh toán Bàn ${table.name} qua VietQR!`, 'success');
          }}
        />

        {/* Bill Splitter (POS Mode) */}
        {showBillSplitter && (
          <BillSplitter
            table={table}
            mode="pos"
            onClose={() => setShowBillSplitter(false)}
            onApplyDiscount={(pct) => setDiscount(pct)}
            onCompleteFullSplitCheckout={({ discountPercent }) => {
              handleCheckout(discountPercent ?? discount, 'split_completed');
            }}
          />
        )}

        {/* Chuyển / Gộp / Tách / Ghép bàn Modal */}
        <TableTransferModal
          isOpen={showTransfer}
          currentTable={table}
          initialMode={transferMode}
          onClose={() => {
            setShowTransfer(false);
            onClose();
          }}
        />

        {/* Modal In Tạm Tính K80 */}
        {showProformaBill && (
          <div className="thermal-print-root fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowProformaBill(false)}>
            <div className="bg-white rounded-2xl p-5 max-w-xs w-full shadow-2xl space-y-3" onClick={e => e.stopPropagation()}>
              <div className="thermal-receipt font-mono text-xs space-y-1.5">
                <div className="text-center border-b border-dashed border-gray-400 pb-2">
                  <p className="font-black text-sm">*** PHIẾU TẠM TÍNH ***</p>
                  <p>{table.name} · {formatVietnamDateTime(new Date())}</p>
                </div>
                {table.currentOrder.filter(it => it.status !== 'cancelled').map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span className="truncate">{it.name} x{it.quantity}</span>
                    <span>{formatPrice(it.price * it.quantity)}</span>
                  </div>
                ))}
                <div className="border-t border-dashed border-gray-400 pt-2 space-y-1">
                  <div className="flex justify-between"><span>Tạm tính</span><span>{formatPrice(subtotal)}</span></div>
                  {discountAmount > 0 && <div className="flex justify-between"><span>Giảm giá</span><span>-{formatPrice(discountAmount)}</span></div>}
                  {surcharge > 0 && <div className="flex justify-between"><span>Phụ thu</span><span>{formatPrice(surcharge)}</span></div>}
                  <div className="flex justify-between"><span>VAT ({settings.vatRate}%)</span><span>{formatPrice(vat)}</span></div>
                  <div className="flex justify-between font-black text-sm border-t pt-1"><span>TẠM TÍNH</span><span>{formatPrice(total)}</span></div>
                </div>
              </div>
              <div className="no-print flex gap-2">
                <button type="button" onClick={() => window.print()} className="flex-1 bg-dark-900 text-white py-2 rounded-xl text-xs font-bold">In K80</button>
                <button type="button" onClick={() => setShowProformaBill(false)} className="flex-1 bg-gray-200 py-2 rounded-xl text-xs font-bold">Đóng</button>
              </div>
            </div>
          </div>
        )}

        {/* PIN Quản lý khi Thu ngân hủy/sửa món */}
        <ManagerPinModal
          isOpen={showPinModal}
          title={pendingPinAction?.type === 'edit' ? 'Xác thực PIN để Sửa món' : 'Xác thực PIN để Hủy món'}
          subtitle="Thu ngân sửa/hủy món đã gửi bếp cần PIN Quản lý (1234)."
          onClose={() => {
            setShowPinModal(false);
            setPendingPinAction(null);
          }}
          onVerified={() => {
            if (pendingPinAction?.type === 'cancel') {
              cancelSentTableItem(table.id, pendingPinAction.idx, pendingPinAction.reason);
              setPendingCancelIdx(null);
              setEditingItemIdx(null);
              setItemReason('');
            } else if (pendingPinAction?.type === 'edit') {
              editTableOrderItem(table.id, pendingPinAction.idx, { quantity: pendingPinAction.qty, note: pendingPinAction.note }, pendingPinAction.reason);
              addToast('✅ Quản lý đã duyệt sửa món & gửi phiếu báo bếp!', 'success');
              setPendingCancelIdx(null);
              setEditingItemIdx(null);
              setItemReason('');
            } else if (pendingCancelIdx !== null) {
              cancelSentTableItem(table.id, pendingCancelIdx, itemReason.trim() || 'Quản lý duyệt hủy');
            }
          }}
        />
      </div>
    </div>
  );
};

// ============= POS DASHBOARD =============
const POSDashboard = ({ user, onSwitchCustomer }) => {
  const {
    tables, todayStats, bookings, bookingConfig, restaurantInfo, currentStaff, clearAttention, addToast,
    serviceRequests, acknowledgeServiceRequest, completeServiceRequest,
    toggleTableLock, openCashDrawer, menuItems, createChannelOrder, orders,
  } = useRestaurant();
  const activeUser = user || currentStaff;
  const isManager = activeUser?.staffRole === 'manager';

  const [selectedTable, setSelectedTable] = useState(null);
  const [selectedTransferMode, setSelectedTransferMode] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [tableSearch, setTableSearch] = useState('');
  const [showChannelModal, setShowChannelModal] = useState(false);
  const [channelForm, setChannelForm] = useState({ channel: 'takeaway', customerName: '', phone: '', address: '', pickupTime: '', note: '', urgent: false, items: [] });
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
  const previousBookingIdsRef = useRef(new Set(bookings.map(b => b.id)));
  const previousOrderIdsRef = useRef(new Set((orders || []).map(o => o.id)));

  useEffect(() => {
    const newBookings = bookings.filter(b => !previousBookingIdsRef.current.has(b.id));
    previousBookingIdsRef.current = new Set(bookings.map(b => b.id));
    if (newBookings.length > 0) {
      const latest = newBookings[0];
      addToast(`📅 Có đặt bàn mới: ${latest.name} (${latest.time} · ${latest.date}) · Mã ${latest.code}`, 'info', 6000);
      const context = attentionAudioContextRef.current;
      if (attentionSoundEnabled && context?.state === 'running') {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.frequency.setValueAtTime(740, context.currentTime);
        gain.gain.setValueAtTime(0.1, context.currentTime);
        osc.connect(gain);
        gain.connect(context.destination);
        osc.start();
        osc.stop(context.currentTime + 0.16);
      }
    }
  }, [bookings, attentionSoundEnabled, addToast]);

  useEffect(() => {
    const currentOrders = orders || [];
    const newOrders = currentOrders.filter(o => !previousOrderIdsRef.current.has(o.id));
    previousOrderIdsRef.current = new Set(currentOrders.map(o => o.id));
    if (newOrders.length > 0) {
      const latest = newOrders[0];
      addToast(`🍽️ Đơn gọi món mới từ ${latest.tableName || 'Khách'} (#${latest.id})`, 'info', 5000);
      const context = attentionAudioContextRef.current;
      if (attentionSoundEnabled && context?.state === 'running') {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.frequency.setValueAtTime(880, context.currentTime);
        gain.gain.setValueAtTime(0.1, context.currentTime);
        osc.connect(gain);
        gain.connect(context.destination);
        osc.start();
        osc.stop(context.currentTime + 0.18);
      }
    }
  }, [orders, attentionSoundEnabled, addToast]);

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

  const todayKeyStr = getVietnamDateKey(now);
  const bookingAlerts = getBookingAlerts({ bookings, bookingConfig, now });
  const upcomingBookings = bookings
    .filter(b => ['confirmed', 'pending_deposit', 'pending'].includes(b.status) && (!b.date || b.date >= todayKeyStr))
    .sort((a, b) => `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`))
    .slice(0, 5);
  const filteredTables = tables.filter(t => {
    const matchStatus = filterStatus === 'all' || t.status === filterStatus;
    const matchArea = filterArea === 'all' || t.area === filterArea;
    const q = tableSearch.trim().toLowerCase();
    const matchQ = !q || t.name.toLowerCase().includes(q) || String(t.reservedBy || '').toLowerCase().includes(q);
    return matchStatus && matchArea && matchQ;
  });

  const handleTableQuickAction = (table, action) => {
    if (action === 'lock') {
      toggleTableLock(table.id);
      return;
    }
    if (action === 'open') {
      setSelectedTransferMode(null);
      setSelectedTable(table);
      return;
    }
    setSelectedTransferMode(action);
    setSelectedTable(table);
  };

  const pendingApprovalOrders = (orders || []).filter(o => o.status === 'awaiting_approval');

  const statusCounts = {
    available: tables.filter(t => t.status === 'available').length,
    open: tables.filter(t => t.status === 'open').length,
    occupied: tables.filter(t => t.status === 'occupied').length,
    reserved: tables.filter(t => t.status === 'reserved').length,
    attention: tables.filter(t => t.status === 'attention').length,
    cleaning: tables.filter(t => t.status === 'cleaning').length,
    locked: tables.filter(t => t.status === 'locked').length,
  };
  const openServiceRequests = (serviceRequests || []).filter(req => req.status !== 'completed');
  const attentionBadgeCount = Math.max(statusCounts.attention, openServiceRequests.length);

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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleAttentionSound}
                aria-pressed={attentionSoundEnabled}
                className={`min-h-11 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                  attentionSoundEnabled ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-[var(--border)] text-gray-600'
                }`}
                title="Bật âm báo & rung khi có yêu cầu mới (vượt chính sách autoplay)"
              >
                {attentionSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span className="hidden sm:inline">{attentionSoundEnabled ? 'Âm báo BẬT' : 'Bật âm báo'}</span>
              </button>
              {attentionBadgeCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterStatus('attention')}
                  className="relative min-w-11 min-h-11 flex items-center justify-center rounded-xl border border-[var(--border)] bg-white text-[var(--text)] hover:bg-[var(--brand-soft)]"
                  aria-label={`${attentionBadgeCount} yêu cầu cần chú ý`}
                >
                  <Bell className="w-5 h-5" />
                  <span className="absolute -right-1 -top-1 min-w-5 h-5 px-1 rounded-full bg-red-700 text-white text-xs font-bold flex items-center justify-center">
                    {attentionBadgeCount}
                  </span>
                </button>
              )}
            </div>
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
              { label: 'Đơn kênh', icon: <ShoppingBag className="w-4 h-4" />, onClick: () => setShowChannelModal(true), active: showChannelModal },
              { label: 'Thực đơn', icon: <Utensils className="w-4 h-4" />, onClick: () => setShowMenuModal(true), active: showMenuModal },
              { label: 'Đặt bàn', icon: <Calendar className="w-4 h-4" />, onClick: () => setShowBookingModal(true), active: showBookingModal },
              { label: 'Hóa đơn', icon: <Receipt className="w-4 h-4" />, onClick: () => setShowInvoiceModal(true), active: showInvoiceModal },
              { label: 'Kết ca', icon: <Briefcase className="w-4 h-4" />, onClick: () => setShowShiftModal(true), active: showShiftModal },
              { label: 'Mở két', icon: <DoorOpen className="w-4 h-4" />, onClick: () => openCashDrawer('Mở két từ thanh POS'), active: false },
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

        {/* Alert Banner: Cảnh báo đặt bàn (trễ, sắp đến, chờ cọc) */}
        {(bookingAlerts.latePastGrace.length > 0 || bookingAlerts.upcomingSoon.length > 0 || bookingAlerts.expiringDepositHolds.length > 0) && (
          <div className="mb-4 bg-red-50 rounded-xl p-3 text-[var(--text)] shadow-sm flex items-center justify-between gap-2 border border-red-200 border-l-4 border-l-red-600">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calendar className="w-5 h-5 text-red-700 flex-shrink-0" />
              <div className="min-w-0 text-xs">
                <h4 className="font-bold text-sm text-red-900 truncate">
                  Cảnh báo đặt bàn: {bookingAlerts.latePastGrace.length} trễ ân hạn · {bookingAlerts.upcomingSoon.length} sắp đến (30p) · {bookingAlerts.expiringDepositHolds.length} chờ nhận cọc
                </h4>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowBookingModal(true)}
              className="bg-white hover:bg-red-100 text-red-800 text-xs font-bold px-3 py-2 rounded-lg border border-red-300 flex-shrink-0"
            >
              Xử lý đặt bàn
            </button>
          </div>
        )}

        {/* Alert Banner: Đơn chờ xác nhận từ QR */}
        {pendingApprovalOrders.length > 0 && (
          <div className="mb-4 bg-purple-50 rounded-xl p-3 text-purple-950 shadow-sm flex items-center justify-between gap-2 border border-purple-200 border-l-4 border-l-purple-600">
            <div className="text-xs font-bold">
              🟣 Có {pendingApprovalOrders.length} đơn gọi món đang chờ thu ngân xác nhận!
            </div>
            <button
              type="button"
              onClick={() => {
                const firstTable = tables.find(t => t.id === pendingApprovalOrders[0].tableId);
                if (firstTable) setSelectedTable(firstTable);
              }}
              className="bg-purple-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
            >
              Mở bàn duyệt đơn
            </button>
          </div>
        )}

        {/* Alert Banner: Yêu cầu phục vụ / thanh toán từ khách */}
        {attentionBadgeCount > 0 && (
          <div className="mb-4 bg-[var(--warning-soft)] rounded-xl p-3 text-[var(--text)] shadow-sm flex items-center justify-between gap-2 border border-amber-200 border-l-4 border-l-amber-700">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-5 h-5 text-amber-800 flex-shrink-0" />
              <div className="min-w-0">
                <h4 className="font-bold text-sm truncate">
                  {statusCounts.attention} bàn cần chú ý · {openServiceRequests.length} yêu cầu đang mở
                </h4>
                {openServiceRequests[0] && (
                  <p className="text-xs text-amber-900 truncate">
                    Mới nhất: <b>{openServiceRequests[0].tableName}</b> — {openServiceRequests[0].label}
                  </p>
                )}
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

              <div className="px-3 sm:px-5 pt-3 flex flex-wrap items-center justify-between gap-2">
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
                <div className="relative min-w-[180px] flex-1 sm:flex-none">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={e => setTableSearch(e.target.value)}
                    placeholder="Tìm bàn nhanh..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 text-xs font-bold outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="p-2.5 sm:p-5">
                <div className={`pos-mobile-table-grid grid gap-2.5 px-1 pb-4 pt-1 ${
                  mobileScrollMode === 'list' ? 'grid-cols-1' : 'grid-cols-2'
                }`}>
                  {filteredTables.map(table => (
                    <TableCard
                      key={table.id}
                      table={table}
                      bookingInfo={bookingAlerts.tableBookingMap[table.id]}
                      onClick={t => { setSelectedTransferMode(null); setSelectedTable(t); }}
                      onQuickAction={handleTableQuickAction}
                    />
                  ))}
                </div>

                {/* ================= GIAO DIỆN DESKTOP / TABLET (hidden sm:block) ================= */}
                <div className="pos-desktop-table-grid">
                  <div className="grid sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {filteredTables.map(table => (
                      <TableCard
                        key={table.id}
                        table={table}
                        bookingInfo={bookingAlerts.tableBookingMap[table.id]}
                        onClick={t => { setSelectedTransferMode(null); setSelectedTable(t); }}
                        onQuickAction={handleTableQuickAction}
                      />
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
            {/* Attention tables & Service Requests */}
            {(statusCounts.attention > 0 || openServiceRequests.length > 0) && (
              <div className="bg-white rounded-2xl shadow-sm border border-blue-200 overflow-hidden">
              <div className="p-4 bg-[var(--info-soft)] border-b border-blue-100 flex items-center justify-between">
                <h3 className="font-bold text-blue-900 flex items-center gap-2">
                    <Bell className="w-4 h-4" /> Cần xử lý ngay ({attentionBadgeCount})
                  </h3>
                </div>
                <div className="p-4 space-y-2.5">
                  {openServiceRequests.slice(0, 6).map(req => (
                    <div key={req.id} className="p-3 bg-blue-50/50 rounded-xl border border-blue-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[var(--text)]">{req.tableName || `Bàn ${req.tableId}`}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${req.status === 'acknowledged' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}`}>
                          {req.status === 'acknowledged' ? 'Đã nhận' : 'Mới'}
                        </span>
                      </div>
                      <p className="text-xs text-blue-800 mt-0.5">{req.label || req.type} · {formatVietnamTime(req.createdAt)}</p>
                      <div className="mt-2 flex gap-2">
                        {req.status !== 'acknowledged' && (
                          <button type="button" onClick={() => acknowledgeServiceRequest(req.id)} className="min-h-9 rounded-lg bg-blue-100 px-2.5 text-xs font-bold text-blue-900">Đã nhận</button>
                        )}
                        <button type="button" onClick={() => completeServiceRequest(req.id)} className="min-h-9 flex-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white">Đã xử lý</button>
                      </div>
                    </div>
                  ))}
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
                  upcomingBookings.map(booking => {
                    const stMeta = getBookingStatusMeta(booking.status);
                    return (
                      <div key={booking.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                        <div className="min-w-12 h-8 bg-[var(--brand-soft)] text-[#8A3100] rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 px-1">
                          {booking.time}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="font-semibold text-dark-900 text-sm truncate">{booking.name}</p>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold border ${stMeta.badgeClass}`}>{stMeta.label}</span>
                          </div>
                          <p className="text-gray-500 text-xs">{booking.date} · {(booking.adults || 0) + (booking.children || 0)} khách · {booking.note || booking.notes || 'Không ghi chú'}</p>
                        </div>
                      </div>
                    );
                  })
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
          initialTransferMode={selectedTransferMode}
          onClose={() => { setSelectedTable(null); setSelectedTransferMode(null); }}
        />
      )}

      {/* Modal tạo đơn theo kênh (Mang về / Giao hàng / Tại quầy) */}
      {showChannelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowChannelModal(false)}>
          <form
            onClick={e => e.stopPropagation()}
            onSubmit={e => {
              e.preventDefault();
              if (createChannelOrder(channelForm)) {
                setChannelForm({ channel: 'takeaway', customerName: '', phone: '', address: '', pickupTime: '', note: '', urgent: false, items: [] });
                setShowChannelModal(false);
              }
            }}
            className="bg-white rounded-3xl p-5 max-w-lg w-full max-h-[90dvh] overflow-y-auto space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-black text-base">Tạo đơn Mang về / Giao hàng / Tại quầy</h3>
              <button type="button" onClick={() => setShowChannelModal(false)} className="p-1 rounded-lg bg-gray-100"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ORDER_CHANNELS.filter(c => c.id !== 'dinein').map(ch => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannelForm(f => ({ ...f, channel: ch.id }))}
                  className={`py-2 rounded-xl border-2 font-bold ${channelForm.channel === ch.id ? 'border-orange-500 bg-orange-50 text-orange-800' : 'border-gray-200 bg-gray-50'}`}
                >
                  {ch.icon} {ch.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" required placeholder="Tên khách *" value={channelForm.customerName} onChange={e => setChannelForm(f => ({ ...f, customerName: e.target.value }))} className="px-3 py-2 border rounded-xl font-bold" />
              <input type="tel" placeholder="SĐT khách" value={channelForm.phone} onChange={e => setChannelForm(f => ({ ...f, phone: e.target.value }))} className="px-3 py-2 border rounded-xl font-bold" />
              {channelForm.channel === 'takeaway' && (
                <input type="text" placeholder="Giờ nhận (VD: 19:30)" value={channelForm.pickupTime} onChange={e => setChannelForm(f => ({ ...f, pickupTime: e.target.value }))} className="col-span-2 px-3 py-2 border rounded-xl" />
              )}
              {channelForm.channel === 'delivery' && (
                <input type="text" required placeholder="Địa chỉ giao hàng *" value={channelForm.address} onChange={e => setChannelForm(f => ({ ...f, address: e.target.value }))} className="col-span-2 px-3 py-2 border rounded-xl" />
              )}
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto border rounded-xl p-2 bg-gray-50">
              {menuItems.filter(m => m.available !== false).map(m => {
                const existing = channelForm.items.find(it => it.itemId === m.id);
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border">
                    <span className="font-bold truncate">{m.name} ({formatPrice(m.price)})</span>
                    {existing ? (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setChannelForm(f => ({ ...f, items: f.items.map(it => it.itemId === m.id ? { ...it, quantity: it.quantity - 1 } : it).filter(it => it.quantity > 0) }))} className="w-6 h-6 bg-gray-100 rounded font-bold">-</button>
                        <span className="w-5 text-center font-black">{existing.quantity}</span>
                        <button type="button" onClick={() => setChannelForm(f => ({ ...f, items: f.items.map(it => it.itemId === m.id ? { ...it, quantity: it.quantity + 1 } : it) }))} className="w-6 h-6 bg-orange-500 text-white rounded font-bold">+</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setChannelForm(f => ({ ...f, items: [...f.items, { itemId: m.id, name: m.name, category: m.category, price: m.price, quantity: 1, station: m.station }] }))} className="px-2 py-1 rounded bg-orange-50 border border-orange-200 font-bold text-orange-800">+ Thêm</button>
                    )}
                  </div>
                );
              })}
            </div>
            <input type="text" placeholder="Ghi chú đơn..." value={channelForm.note} onChange={e => setChannelForm(f => ({ ...f, note: e.target.value }))} className="w-full px-3 py-2 border rounded-xl" />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-red-700 cursor-pointer">
                <input type="checkbox" checked={channelForm.urgent} onChange={e => setChannelForm(f => ({ ...f, urgent: e.target.checked }))} className="accent-red-600" />
                Đánh dấu đơn gấp 🚨
              </label>
              <span className="font-black text-sm text-orange-600">
                Tổng: {formatPrice(channelForm.items.reduce((s, it) => s + it.price * it.quantity, 0))}
              </span>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 text-white font-black">Gửi đơn xuống bếp</button>
          </form>
        </div>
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
