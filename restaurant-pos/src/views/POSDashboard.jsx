import React, { useState, useEffect } from 'react';
import {
  LayoutGrid, TrendingUp, Users, Calendar, Bell, QrCode, X, Plus, Minus,
  Trash2, ChevronRight, CreditCard, Banknote, Smartphone, CheckCircle,
  Clock, AlertCircle, ChefHat, Utensils, Receipt, ArrowLeftRight, Merge,
  Settings, BarChart3, Printer, Globe, Briefcase, Shield, Lock
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice, getElapsedTime, formatTime, roundToNearestThousand } from '../data/mockData';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import TableQRPrintModal from '../components/TableQRPrintModal';
import AnalyticsModal from '../components/AnalyticsModal';
import SettingsModal from '../components/SettingsModal';
import TableTransferModal from '../components/TableTransferModal';
import ManagerPinModal from '../components/admin/ManagerPinModal';
import MenuManagementModal from '../components/admin/MenuManagementModal';
import BookingManagementModal from '../components/admin/BookingManagementModal';
import InvoiceHistoryModal from '../components/admin/InvoiceHistoryModal';
import ShiftCloseModal from '../components/admin/ShiftCloseModal';
import OperationsHubModal from '../components/admin/OperationsHubModal';
import { getAppBaseUrl } from '../utils/appBaseUrl';

// ============= KPI STAT CARD =============
const StatCard = ({ icon, label, value, sub, color, trend, trendUnit = '%' }) => (
  <div className="bg-white rounded-2xl p-3 sm:p-5 border border-gray-100 shadow-sm flex flex-col justify-between">
    <div className="flex items-start justify-between mb-2 sm:mb-4">
      <div className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center ${color} text-sm sm:text-base`}>
        {icon}
      </div>
      {trend !== null && trend !== undefined && Number.isFinite(Number(trend)) && (
        <span className={`flex items-center gap-0.5 text-[10px] sm:text-xs font-bold px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full ${
          Number(trend) < 0 ? 'text-red-600 bg-red-50' : 'text-emerald-600 bg-emerald-50'
        }`}>
          {Number(trend) < 0 ? '↓' : '↑'} {Math.abs(Number(trend))}{trendUnit}
        </span>
      )}
    </div>
    <div>
      <div className="text-base sm:text-2xl font-black text-dark-900 leading-tight mb-0.5">{value}</div>
      <div className="text-xs sm:text-sm font-semibold text-gray-500 truncate">{label}</div>
      {sub && <div className="text-[10px] sm:text-xs text-gray-400 mt-0.5 truncate hidden sm:block">{sub}</div>}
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
    available: { bg: 'table-available', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500', label: 'Trống' },
    occupied: { bg: 'table-occupied', badge: 'bg-red-100 text-red-700', dot: 'bg-red-500', label: 'Có khách' },
    reserved: { bg: 'table-reserved', badge: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500', label: 'Đã đặt' },
    attention: { bg: 'table-attention', badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500', label: table.attentionType === 'payment' ? '💳 T.Toán' : '🙋 Phục vụ' },
  };

  const cfg = statusConfig[table.status] || statusConfig.available;
  const isAttention = table.status === 'attention';

  return (
    <div
      onClick={() => onClick(table)}
      className={`${cfg.bg} rounded-xl sm:rounded-2xl p-2 sm:p-3.5 cursor-pointer border-2 transition-all hover:shadow-lg hover:-translate-y-0.5 ${
        isAttention ? 'animate-blink' : ''
      } flex flex-col justify-between min-h-[76px] sm:min-h-[118px]`}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0 flex-1">
          <span className="font-black text-dark-900 text-xs sm:text-base block truncate leading-tight">{table.name}</span>
          <div className="flex items-center gap-1 mt-0.5">
            <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${cfg.dot} flex-shrink-0`} />
            <span className={`text-[9px] sm:text-xs font-bold px-1.5 py-0.2 rounded-full ${cfg.badge} truncate`}>{cfg.label}</span>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="text-[10px] sm:text-xs text-gray-500 font-bold">{table.capacity}👤</div>
          {table.seatTime && <div className="text-[9px] sm:text-xs text-gray-600 font-medium mt-0.5 hidden sm:block">⏱{elapsed}</div>}
        </div>
      </div>

      {table.status === 'occupied' || table.status === 'attention' ? (
        <div className="mt-1 pt-1 border-t border-black/5 flex items-center justify-between gap-1">
          <div className="text-[9px] sm:text-xs text-gray-500 hidden sm:block truncate">{table.currentOrder.length} món</div>
          <div className="font-black text-dark-900 text-[10px] sm:text-xs truncate ml-auto">{formatPrice(table.totalAmount)}</div>
        </div>
      ) : table.status === 'reserved' ? (
        <div className="mt-1 pt-1 border-t border-black/5 flex items-center justify-between text-[9px] sm:text-xs text-gray-600 truncate gap-1">
          <span className="truncate">{table.reservedBy || 'Đã đặt'}</span>
          <span className="font-semibold text-gray-700 flex-shrink-0">{table.reservedTime}</span>
        </div>
      ) : (
        <div className="text-[9px] sm:text-xs text-gray-400 italic mt-0.5 truncate">Sẵn sàng</div>
      )}
    </div>
  );
};

// ============= TABLE DETAIL PANEL =============
const TableDetailPanel = ({ table, onClose, isManager }) => {
  const {
    checkoutTable, addItemToTable, removeItemFromTable, clearAttention,
    addToast, tables, menuItems, promotions, addAuditLog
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

  const subtotal = table.totalAmount;
  const discountAmount = Math.round(subtotal * (discount / 100));
  const vat = Math.round((subtotal - discountAmount) * 0.08);
  const totalBeforeRounding = subtotal - discountAmount + vat;
  const total = roundToNearestThousand(totalBeforeRounding);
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

  const statusLabel = { pending: 'Chờ', cooking: 'Đang nấu', ready: 'Sẵn sàng', served: 'Đã phục vụ', cancelled: 'Đã trả / hủy' };
  const statusColor = { pending: 'text-amber-600 bg-amber-50', cooking: 'text-red-600 bg-red-50', ready: 'text-emerald-600 bg-emerald-50', served: 'text-blue-600 bg-blue-50', cancelled: 'text-red-700 bg-red-100' };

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
              {billData.table.name} · {new Date().toLocaleString('vi-VN')}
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
              <div className="flex justify-between text-xs text-gray-500"><span>VAT (8%)</span><span>{formatPrice(billData.vat)}</span></div>
              {billData.roundingAdjustment !== 0 && (
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Làm tròn đến nghìn</span>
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
    <div className="fixed inset-0 z-40 flex items-center justify-center modal-overlay p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg animate-slide-up overflow-hidden max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-dark-900 to-dark-800 p-3.5 sm:p-5 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <h2 className="text-white font-black text-lg sm:text-xl truncate">{table.name}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                {table.seatTime && (
                  <span className="text-gray-400 text-xs sm:text-sm flex items-center gap-1">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> {getElapsedTime(table.seatTime)}
                  </span>
                )}
                <span className="text-primary-400 font-bold text-xs sm:text-sm">{formatPrice(table.totalAmount)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
              <button
                onClick={() => setShowTransfer(true)}
                className="bg-white/10 hover:bg-white/20 text-white px-2 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-all"
                title="Chuyển hoặc gộp bàn"
              >
                <ArrowLeftRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-primary-400" />
                <span className="hidden sm:inline">Chuyển/Gộp</span>
              </button>
              <button onClick={() => setShowQR(true)} className="bg-white/10 hover:bg-white/20 text-white p-1.5 sm:p-2 rounded-xl transition-all" title="QR Code bàn">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button onClick={onClose} className="bg-white/10 hover:bg-white/20 text-white p-1.5 sm:p-2 rounded-xl transition-all">
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-4 bg-white/10 rounded-xl p-1">
            {[
              { id: 'order', label: '📋 Đơn hàng' },
              { id: 'checkout', label: '💳 Thanh toán' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === tab.id ? 'bg-white text-dark-900 shadow-sm' : 'text-gray-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto" style={{ maxHeight: 'calc(90vh - 180px)' }}>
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
              <div className="border-t border-gray-100 pt-4">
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
                <div className="flex justify-between text-sm text-gray-600">
                  <span>VAT (8%)</span><span>{formatPrice(vat)}</span>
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
        {showQR && (() => {
          const tableToken = {
            1: 'tok_b01_secure_a89f', 2: 'tok_b02_secure_c41e', 3: 'tok_b03_secure_f92d',
            4: 'tok_b04_secure_e17a', 5: 'tok_b05_secure_7b31', 6: 'tok_b06_secure_d84c',
            7: 'tok_b07_secure_39fa', 8: 'tok_b08_secure_62cd', 9: 'tok_b09_secure_a10b',
            10: 'tok_b10_secure_f582', 11: 'tok_b11_secure_884e', 12: 'tok_b12_secure_e491',
          }[table.id] || `tok_b${table.id}_demo`;

          // Tự động dùng IP Wi-Fi LAN để điện thoại quét không bị lỗi "web không khả dụng" do localhost
          const baseUrl = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
            ? `http://192.168.1.109:${window.location.port || '5173'}`
            : getAppBaseUrl();

          const qrUrl = `${baseUrl}/?table=${table.id}&token=${tableToken}&view=qr`;
          const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}&margin=10`;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4" onClick={() => setShowQR(false)}>
              <div className="bg-white rounded-3xl p-6 max-w-xs w-full text-center animate-slide-up shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="inline-block px-4 py-1 rounded-full bg-dark-900 text-white font-black text-sm mb-2">
                  {table.name.toUpperCase()}
                </div>
                <h3 className="font-bold text-dark-900 text-base mb-1">Mã QR Gọi Món Tại Bàn</h3>
                <p className="text-gray-500 text-xs mb-3">Mở Camera điện thoại hoặc Zalo để quét gọi món:</p>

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
const POSDashboard = ({ user }) => {
  const { tables, todayStats, bookings, restaurantInfo, currentStaff } = useRestaurant();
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
  const [mobileScrollMode, setMobileScrollMode] = useState('columns2'); // 'columns2' | 'columns3' | 'singleRow'
  const [showStatsMobile, setShowStatsMobile] = useState(false);

  const upcomingBookings = bookings.filter(b => b.status === 'confirmed').slice(0, 5);
  const filteredTables = tables.filter(t => filterStatus === 'all' || t.status === filterStatus);

  // Nhóm các bàn theo cột để cuộn ngang mượt mà 100% y hệt như thanh danh mục QROrderView
  const groupSize = mobileScrollMode === 'singleRow' ? 1 : mobileScrollMode === 'columns3' ? 3 : 2;
  const mobileTableGroups = [];
  for (let i = 0; i < filteredTables.length; i += groupSize) {
    mobileTableGroups.push(filteredTables.slice(i, i + groupSize));
  }

  const statusCounts = {
    available: tables.filter(t => t.status === 'available').length,
    occupied: tables.filter(t => t.status === 'occupied').length,
    reserved: tables.filter(t => t.status === 'reserved').length,
    attention: tables.filter(t => t.status === 'attention').length,
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-36 sm:pb-16">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-28 sm:pb-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl">🍴</span>
              <h1 className="text-xl sm:text-3xl font-black text-dark-900 leading-tight">{restaurantInfo?.name || 'Vị Ngon Restaurant'}</h1>
            </div>
            <p className="text-gray-500 mt-1 flex items-center gap-2 text-xs sm:text-sm">
              <span>{new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
              <span>·</span>
              <span className="text-primary-600 font-semibold">{restaurantInfo?.hotline}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {statusCounts.attention > 0 && (
              <div className="flex items-center gap-1.5 bg-blue-500 text-white px-2.5 py-1.5 rounded-xl text-xs font-bold animate-pulse">
                <Bell className="w-3.5 h-3.5" />
                <span>{statusCounts.attention} chú ý</span>
              </div>
            )}

            <span className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 ${
              isManager ? 'bg-purple-100 text-purple-800 border border-purple-200' : 'bg-blue-100 text-blue-800 border border-blue-200'
            }`}>
              <Shield className="w-3.5 h-3.5" />
              {isManager ? 'Quản lý (Full quyền)' : 'Thu ngân (Giới hạn)'}
            </span>

            <button
              onClick={() => setShowMenuModal(true)}
              className="bg-white hover:bg-gray-50 border border-gray-200 text-dark-900 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <Utensils className="w-3.5 h-3.5 text-orange-500" />
              <span>Thực đơn</span>
            </button>

            <button
              onClick={() => setShowBookingModal(true)}
              className="bg-white hover:bg-gray-50 border border-gray-200 text-dark-900 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <Calendar className="w-3.5 h-3.5 text-purple-600" />
              <span>Đặt bàn</span>
            </button>

            <button
              onClick={() => setShowInvoiceModal(true)}
              className="bg-white hover:bg-gray-50 border border-gray-200 text-dark-900 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <Receipt className="w-3.5 h-3.5 text-blue-600" />
              <span>Hóa đơn</span>
            </button>

            <button
              onClick={() => setShowShiftModal(true)}
              className="bg-white hover:bg-gray-50 border border-gray-200 text-dark-900 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
              <span>Kết ca</span>
            </button>

            <button
              onClick={() => setShowAnalyticsModal(true)}
              className="bg-white hover:bg-gray-50 border border-gray-200 text-dark-900 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Báo cáo</span>
            </button>

            <button
              onClick={() => setShowHubModal(true)}
              className="bg-gradient-to-r from-orange-500 to-red-500 hover:brightness-110 text-white px-2.5 py-1.5 rounded-xl text-xs font-black shadow flex items-center gap-1.5 btn-press"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Quản trị & Kho</span>
            </button>

            <button
              onClick={() => setShowQRPrintModal(true)}
              className="bg-white hover:bg-gray-50 border border-gray-200 text-dark-900 px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 btn-press"
            >
              <Printer className="w-3.5 h-3.5 text-primary-500" />
              <span>In QR</span>
            </button>

            <button
              onClick={() => setShowSettingsModal(true)}
              className="bg-dark-900 hover:bg-black text-white px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 btn-press"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span>Cài đặt</span>
            </button>
          </div>
        </div>

        {/* Alert Banner: Yêu cầu phục vụ / thanh toán từ khách */}
        {statusCounts.attention > 0 && (
          <div className="mb-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 rounded-2xl p-3 sm:p-4 text-white shadow-xl flex items-center justify-between border border-blue-400/50 animate-pulse">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-lg flex-shrink-0 animate-bounce">
                🛎️
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-xs sm:text-sm truncate">CÓ {statusCounts.attention} BÀN ĐANG YÊU CẦU PHỤC VỤ / THANH TOÁN</h4>
                <p className="text-blue-100 text-[11px] truncate">Khách hàng vừa bấm chuông gọi từ điện thoại tại bàn</p>
              </div>
            </div>
            <button
              onClick={() => setFilterStatus('attention')}
              className="bg-white hover:bg-blue-50 text-blue-800 text-xs font-black px-3 py-1.5 rounded-xl shadow btn-press flex-shrink-0 transition-all"
            >
              Xem bàn ngay
            </button>
          </div>
        )}

        {/* Mobile Quick Stats Ribbon (Tiết kiệm diện tích trên điện thoại để thấy ngay toàn bộ sơ đồ bàn) */}
        <div className="sm:hidden mb-2.5 bg-gray-900 text-white rounded-2xl p-2.5 shadow-md flex items-center justify-between border border-white/10">
          <div className="flex items-center gap-2 text-xs truncate">
            <span className="font-extrabold text-emerald-400">💰 {formatPrice(todayStats.revenue)}</span>
            <span className="text-gray-600">|</span>
            <span className="font-semibold text-gray-200">⚡ {statusCounts.occupied + statusCounts.attention}/{tables.length} bàn</span>
            <span className="text-gray-600">|</span>
            <span className="font-semibold text-purple-300">📅 {upcomingBookings.length} đặt</span>
          </div>
          <button
            onClick={() => setShowStatsMobile(!showStatsMobile)}
            className="text-[10px] font-extrabold px-2 py-1 bg-white/10 hover:bg-white/20 text-orange-300 rounded-lg flex-shrink-0 transition-all ml-1"
          >
            {showStatsMobile ? 'Ẩn số liệu ▲' : 'Báo cáo ▼'}
          </button>
        </div>

        {/* Khối Thống kê chi tiết & Doanh thu: Trên mobile mặc định ẩn để bàn hiển thị ngay, có thể bấm mở ra */}
        <div className={`${showStatsMobile ? 'block' : 'hidden'} sm:block space-y-4 mb-4 sm:mb-8`}>
          {/* Executive Owner & Cashier Financial Bar (Dành cho Chủ quán & Thu ngân) */}
          <div className="bg-gradient-to-r from-gray-900 via-dark-800 to-gray-900 rounded-2xl p-3.5 sm:p-4 text-white shadow-xl border border-white/10 relative overflow-hidden animate-fade-in">
            <div className="absolute -right-8 -bottom-8 w-44 h-44 bg-orange-500/15 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
              {/* Left: Live status */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center font-black text-white shadow-lg shadow-orange-500/30 flex-shrink-0 animate-pulse-glow">
                  👑
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-black text-xs sm:text-sm text-white tracking-wide">TRUNG TÂM ĐIỀU HÀNH & TÀI CHÍNH (CHỦ & THU NGÂN)</h3>
                    <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> CA LÀM VIỆC SẴN SÀNG
                    </span>
                  </div>
                  <p className="text-gray-400 text-[11px] sm:text-xs mt-0.5">
                    Tài khoản thụ hưởng: <b className="text-emerald-400">Vietcombank · 9326986694</b> (NGUYEN DANG KHAI)
                  </p>
                </div>
              </div>

              {/* Right: Revenue Breakdown Ticker */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <span className="text-[10px] text-gray-400 block leading-tight">📱 VietQR Động</span>
                  <span className="font-black text-xs sm:text-sm text-emerald-400">{formatPrice(todayStats.transferRevenue)}</span>
                </div>
                <div className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <span className="text-[10px] text-gray-400 block leading-tight">💵 Tiền Mặt Quầy</span>
                  <span className="font-black text-xs sm:text-sm text-amber-400">{formatPrice(todayStats.cashRevenue)}</span>
                </div>
                <div className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <span className="text-[10px] text-gray-400 block leading-tight">💳 Thẻ</span>
                  <span className="font-black text-xs sm:text-sm text-blue-300">{formatPrice(todayStats.cardRevenue)}</span>
                </div>
                <div className="bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
                  <span className="text-[10px] text-gray-400 block leading-tight">⚡ Bàn Phục Vụ</span>
                  <span className="font-black text-xs sm:text-sm text-orange-400">
                    {statusCounts.occupied + statusCounts.attention}/{tables.length} ({Math.round(((statusCounts.occupied + statusCounts.attention) / tables.length) * 100)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <StatCard
              icon={<TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />}
              color="bg-emerald-50"
              label="Doanh thu hôm nay"
              value={formatPrice(todayStats.revenue)}
              trend={todayStats.hasPreviousDayData ? todayStats.revenueChangePercent : null}
              sub={todayStats.hasPreviousDayData ? 'So với hôm qua' : 'Chưa có dữ liệu hôm qua'}
            />
            <StatCard
              icon={<Receipt className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />}
              color="bg-blue-50"
              label="Đơn hoàn thành"
              value={todayStats.completedOrders}
              trend={todayStats.hasPreviousDayData ? todayStats.orderChange : null}
              trendUnit=" đơn"
              sub="Trong ngày hôm nay"
            />
            <StatCard
              icon={<Utensils className="w-5 h-5 sm:w-6 sm:h-6 text-primary-600" />}
              color="bg-primary-50"
              label="Bàn đang phục vụ"
              value={`${statusCounts.occupied + statusCounts.attention} / ${tables.length}`}
              sub={`${statusCounts.available} bàn trống · ${statusCounts.reserved} đặt trước`}
            />
            <StatCard
              icon={<Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />}
              color="bg-purple-50"
              label="Đặt bàn sắp tới"
              value={upcomingBookings.length}
              sub={upcomingBookings[0] ? `Gần nhất: ${upcomingBookings[0].time} - ${upcomingBookings[0].name}` : 'Không có'}
            />
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Floor Plan */}
          <div className="lg:col-span-3 min-w-0 w-full">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-3 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                <div className="flex items-center justify-between w-full sm:w-auto gap-2">
                  <h2 className="font-black text-dark-900 text-sm sm:text-lg flex items-center gap-1.5">
                    <span>🗺️</span> <span>Sơ đồ bàn</span>
                    <span className="text-[10px] sm:text-xs text-gray-400 font-normal">({filteredTables.length}/{tables.length})</span>
                  </h2>

                  {/* Chuyển đổi số cột xem trên điện thoại */}
                  <div className="sm:hidden flex items-center gap-0.5 bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                    <button
                      onClick={() => setMobileScrollMode('columns2')}
                      className={`px-2 py-1 rounded text-[10px] font-black transition-all ${
                        mobileScrollMode === 'columns2' ? 'bg-orange-500 text-white shadow-xs' : 'text-gray-600 hover:text-black'
                      }`}
                      title="Cuộn ngang 2 tầng (6 cột)"
                    >
                      ↔️ 2 Tầng
                    </button>
                    <button
                      onClick={() => setMobileScrollMode('columns3')}
                      className={`px-1.5 py-1 rounded text-[10px] font-black transition-all ${
                        mobileScrollMode === 'columns3' ? 'bg-orange-500 text-white shadow-xs' : 'text-gray-600 hover:text-black'
                      }`}
                      title="Cuộn ngang 3 tầng (4 cột)"
                    >
                      ↔️ 3 Tầng
                    </button>
                    <button
                      onClick={() => setMobileScrollMode('singleRow')}
                      className={`px-1.5 py-1 rounded text-[10px] font-black transition-all ${
                        mobileScrollMode === 'singleRow' ? 'bg-orange-500 text-white shadow-xs' : 'text-gray-600 hover:text-black'
                      }`}
                      title="Cuộn ngang 1 hàng"
                    >
                      ↔️ 1 Hàng
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-none w-full sm:w-auto">
                  {[
                    { id: 'all', label: 'Tất cả' },
                    { id: 'available', label: `Trống (${statusCounts.available})` },
                    { id: 'occupied', label: `Có khách (${statusCounts.occupied})` },
                    { id: 'reserved', label: `Đặt trước (${statusCounts.reserved})` },
                    { id: 'attention', label: `Chú ý (${statusCounts.attention})` },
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

              <div className="p-2.5 sm:p-5">
                {/* Thanh chỉ dẫn vuốt ngang trên điện thoại */}
                <div className="sm:hidden flex items-center justify-between px-3 py-1.5 mb-2.5 bg-orange-50/90 border border-orange-200/80 rounded-xl text-orange-900 text-[11px] font-bold shadow-xs">
                  <span className="flex items-center gap-1">
                    <span>👈</span> <span>Vuốt ngang để lướt xem các bàn</span> <span>👉</span>
                  </span>
                  <span className="text-[10px] bg-orange-200 text-orange-900 px-1.5 py-0.5 rounded-md font-black flex-shrink-0">
                    Cuộn ngang ↔️
                  </span>
                </div>

                {/* ================= GIAO DIỆN DI ĐỘNG: CUỘN NGANG Y HỆT MENU QR (sm:hidden) ================= */}
                <div className="sm:hidden w-full overflow-x-auto pb-4 pt-1 scrollbar-none" style={{ WebkitOverflowScrolling: 'touch' }}>
                  <div className="flex gap-2.5 px-1" style={{ minWidth: 'max-content' }}>
                    {mobileTableGroups.map((group, gIdx) => (
                      <div
                        key={gIdx}
                        className={`${
                          mobileScrollMode === 'singleRow' ? 'w-[145px]' : 'w-[155px]'
                        } flex-shrink-0 flex flex-col gap-2.5`}
                      >
                        {group.map(table => (
                          <TableCard key={table.id} table={table} onClick={setSelectedTable} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>

                {/* ================= GIAO DIỆN DESKTOP / TABLET (hidden sm:block) ================= */}
                <div className="hidden sm:block">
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
              <div className="bg-white rounded-2xl shadow-sm border border-blue-100 overflow-hidden">
                <div className="p-4 bg-blue-50 border-b border-blue-100">
                  <h3 className="font-bold text-blue-800 flex items-center gap-2">
                    <Bell className="w-4 h-4" /> Cần xử lý ngay
                  </h3>
                </div>
                <div className="p-4 space-y-2">
                  {tables.filter(t => t.status === 'attention').map(t => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTable(t)}
                      className="w-full text-left p-3 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all border border-blue-200 animate-blink"
                    >
                      <div className="font-semibold text-dark-900 text-sm">{t.name}</div>
                      <div className="text-blue-600 text-xs mt-0.5">
                        {t.attentionType === 'payment' ? '💳 Yêu cầu thanh toán' : '🙋 Gọi phục vụ'}
                      </div>
                    </button>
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
                      <div className="w-8 h-8 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0">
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
      <MenuManagementModal
        isOpen={showMenuModal}
        isManager={isManager}
        onClose={() => setShowMenuModal(false)}
      />

      {/* Modal Quản lý Đặt bàn & Check-in */}
      <BookingManagementModal
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
      />

      {/* Modal Lịch sử Hóa đơn & Hoàn tiền */}
      <InvoiceHistoryModal
        isOpen={showInvoiceModal}
        isManager={isManager}
        onClose={() => setShowInvoiceModal(false)}
      />

      {/* Modal Kết ca Thu ngân */}
      <ShiftCloseModal
        isOpen={showShiftModal}
        currentStaff={activeUser}
        onClose={() => setShowShiftModal(false)}
      />

      {/* Trung tâm Quản trị (KM, Bàn, Kho, NV, Audit, CRM) */}
      <OperationsHubModal
        isOpen={showHubModal}
        isManager={isManager}
        onClose={() => setShowHubModal(false)}
      />

      {/* Modal In Mã QR Đặt Bàn theo Tên Miền */}
      <TableQRPrintModal
        isOpen={showQRPrintModal}
        onClose={() => setShowQRPrintModal(false)}
      />

      {/* Modal Báo Cáo Doanh Thu */}
      <AnalyticsModal
        isOpen={showAnalyticsModal}
        onClose={() => setShowAnalyticsModal(false)}
      />

      {/* Modal Cài Đặt Nhà Hàng & VietQR */}
      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
      />
    </div>
  );
};

export default POSDashboard;
