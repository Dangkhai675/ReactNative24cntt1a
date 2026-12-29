import React, { useEffect, useRef, useState } from 'react';
import {
  X, Plus, Minus, Trash2, ShoppingBag, CheckCircle, Clock,
  Send, ChefHat, Utensils, MapPin, Phone, User
} from 'lucide-react';
import { formatPrice } from '../data/mockData';
import { t } from '../data/i18n';

const STATUS_BADGE = {
  pending: { label: '⏳ Chờ bếp', cls: 'bg-amber-100 text-amber-800' },
  cooking: { label: '🔥 Đang nấu', cls: 'bg-orange-100 text-orange-800' },
  ready: { label: '✅ Sẵn sàng', cls: 'bg-emerald-100 text-emerald-800' },
  served: { label: '🍽️ Đã lên món', cls: 'bg-blue-100 text-blue-800' },
};

const CustomerCartModal = ({
  isOpen,
  onClose,
  cart,
  sentOrders = [],
  takeawayOrders = [],
  orderMode = 'dinein',
  deliveryInfo = {},
  onChangeDeliveryInfo,
  tableName,
  onUpdateCartItem,
  onClearCart,
  onSubmitOrder,
  onOpenTracking,
  onNotify,
  currentMenuItems = [],
  promotions = [],
  settings = {},
  canSubmitOrder = true,
  tableHostName = '',
  onRefreshCartPrice,
  lang = 'vi',
  darkMode = false,
  largeText = false,
}) => {
  const [activeTab, setActiveTab] = useState('cart'); // 'cart' | 'sent'
  const [orderNote, setOrderNote] = useState('');
  const [sentConfirmation, setSentConfirmation] = useState(null);
  const [sendConfirmationOpen, setSendConfirmationOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [promotionCode, setPromotionCode] = useState('');
  const [promotionError, setPromotionError] = useState('');
  const [validatedPromotion, setValidatedPromotion] = useState(null);
  const idempotencyKeyRef = useRef(null);
  const swipeStartRef = useRef({});

  useEffect(() => {
    if (!isOpen) return undefined;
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

  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = validatedPromotion
    ? validatedPromotion.type === 'fixed'
      ? Math.min(cartSubtotal, Number(validatedPromotion.value) || 0)
      : Math.round(cartSubtotal * (Number(validatedPromotion.value) || 0) / 100)
    : 0;
  const taxableAmount = Math.max(0, cartSubtotal - discountAmount);
  const serviceFee = Math.round(taxableAmount * (Number(settings.serviceFeePercent) || 0) / 100);
  const vat = Math.round((taxableAmount + serviceFee) * (Number(settings.vatRate) || 0) / 100);
  const totalBeforeRounding = taxableAmount + serviceFee + vat;
  const roundUnit = Math.max(1, Number(settings.roundingUnit) || 1000);
  const cartTotal = Math.round(totalBeforeRounding / roundUnit) * roundUnit;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Nhóm các món đã gửi bếp theo từng lượt (round 1, round 2...)
  const roundsMap = sentOrders.reduce((acc, item) => {
    const r = item.round || 1;
    if (!acc[r]) acc[r] = [];
    acc[r].push(item);
    return acc;
  }, {});
  const roundNumbers = Object.keys(roundsMap).map(Number).sort((a, b) => b - a);
  const sentTotal = sentOrders.reduce((sum, item) => {
    const toppingCost = (item.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
    return sum + (item.price + toppingCost) * item.quantity;
  }, 0);

  const changedItems = cart.map(cartItem => {
    const menuItem = currentMenuItems.find(item => item.id === cartItem.itemId);
    if (!menuItem || menuItem.available === false) return { ...cartItem, change: 'unavailable' };
    if (Number(menuItem.price) !== Number(cartItem.basePrice ?? cartItem.price)) {
      return { ...cartItem, latestPrice: menuItem.price, change: 'price' };
    }
    return null;
  }).filter(Boolean);

  const handleApplyPromotion = () => {
    const code = promotionCode.trim().toUpperCase();
    const promo = promotions.find(item => item.code.toUpperCase() === code);
    if (!promo) {
      setValidatedPromotion(null);
      setPromotionError('Mã không tồn tại.');
      return;
    }
    if (!promo.active || (promo.expiry && new Date(`${promo.expiry}T23:59:59`).getTime() < Date.now())) {
      setValidatedPromotion(null);
      setPromotionError('Mã đã hết hạn hoặc đang tạm ngưng.');
      return;
    }
    if (promo.used) {
      setValidatedPromotion(null);
      setPromotionError('Mã này đã được sử dụng.');
      return;
    }
    if (cartSubtotal < Number(promo.minOrder || 0)) {
      setValidatedPromotion(null);
      setPromotionError(`Đơn tối thiểu ${formatPrice(promo.minOrder)} để dùng mã này.`);
      return;
    }
    setValidatedPromotion(promo);
    setPromotionError('');
  };

  const handleConfirmSend = async () => {
    if (cart.length === 0) return;
    if (orderNote.length > Number(settings.maxNoteLength || 200)) {
      setSendError(`Ghi chú tối đa ${settings.maxNoteLength || 200} ký tự.`);
      setSendConfirmationOpen(true);
      return;
    }
    if (orderMode !== 'dinein') {
      if (!deliveryInfo.name?.trim() || !deliveryInfo.phone?.trim()) {
        onNotify?.('Vui lòng nhập Họ tên và Số điện thoại người nhận!', 'error');
        return;
      }
      if (orderMode === 'delivery' && !deliveryInfo.address?.trim()) {
        onNotify?.('Vui lòng nhập Địa chỉ giao hàng!', 'error');
        return;
      }
    }
    if (!sendConfirmationOpen) {
      setSendConfirmationOpen(true);
      return;
    }
    if (changedItems.length > 0) {
      setSendError('Hãy bỏ món hết hoặc chấp nhận giá mới trước khi gửi.');
      return;
    }
    setSendError('');
    setIsSending(true);
    const idempotencyKey = idempotencyKeyRef.current
      || (globalThis.crypto?.randomUUID?.() ?? `order-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    idempotencyKeyRef.current = idempotencyKey;
    try {
      const receipt = await onSubmitOrder({ orderNote, orderMode, deliveryInfo, idempotencyKey });
      if (receipt) {
        setOrderNote('');
        setSendConfirmationOpen(false);
        idempotencyKeyRef.current = null;
        setSentConfirmation(receipt);
      }
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Không gửi được đơn. Vui lòng thử lại.');
    } finally {
      setIsSending(false);
    }
  };

  const handleCloseModal = () => {
    setSentConfirmation(null);
    onClose();
  };

  const cardBg = darkMode ? 'bg-gray-900 text-gray-100 border-gray-700' : 'bg-white text-gray-900 border-gray-100';
  const subCardBg = darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[rgba(31,27,22,0.5)] backdrop-blur-sm animate-fade-in p-0 md:p-4"
      onClick={handleCloseModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-cart-title"
        tabIndex={-1}
        className={`w-full max-w-md rounded-t-[20px] md:rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92dvh] md:max-h-[calc(100dvh-32px)] pb-[env(safe-area-inset-bottom)] animate-slide-up ${cardBg}`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-red-500 px-5 py-4 text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 id="customer-cart-title" className={`font-black ${largeText ? 'text-lg' : 'text-base'}`}>{t(lang, 'cartTitle')}</h3>
              <p className="text-[11px] text-orange-100 font-semibold">
                {orderMode === 'dinein'
                  ? tableName
                  : orderMode === 'takeaway'
                  ? `🛍️ ${t(lang, 'modeTakeaway')}`
                  : `🛵 ${t(lang, 'modeDelivery')}`}
              </p>
            </div>
          </div>
          <button
            onClick={handleCloseModal}
            className="w-11 h-11 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MÀN HÌNH ĐÃ GỬI ĐƠN THÀNH CÔNG */}
        {sentConfirmation ? (
          <div className="p-6 text-center space-y-4 overflow-y-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle className="w-9 h-9" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full">
                {sentConfirmation.orderId} · {orderMode === 'dinein' ? `${t(lang, 'roundLabel')} #${sentConfirmation.round}` : (orderMode === 'takeaway' ? t(lang, 'modeTakeaway') : t(lang, 'modeDelivery'))}
              </span>
              <h4 className={`font-black mt-2 ${largeText ? 'text-xl' : 'text-lg'}`}>{t(lang, 'orderSentTitle')}</h4>
              <p className={`text-xs mt-1 ${textMuted}`}>{t(lang, 'orderSentDesc')}</p>
            </div>

            <div className={`rounded-2xl p-4 border text-left space-y-2 text-xs ${subCardBg}`}>
              <div className="flex justify-between">
                <span className={textMuted}>Số lượng món vừa gửi:</span>
                <span className="font-black">{sentConfirmation.itemCount} món</span>
              </div>
              <div className="flex justify-between">
                <span className={textMuted}>Tổng giá trị lượt này:</span>
                <span className="font-black text-orange-500">{formatPrice(sentConfirmation.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className={textMuted}>Thời gian dự kiến:</span>
                <span className="font-bold text-emerald-500">~10 - 15 phút</span>
              </div>
              {sentConfirmation.deliveryInfo?.address && (
                <div className="pt-1 border-t border-gray-200/20">
                  <span className={textMuted}>Giao tới: </span>
                  <span className="font-bold">{sentConfirmation.deliveryInfo.address}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-2">
              {orderMode === 'dinein' && (
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    onOpenTracking?.();
                  }}
                  className="w-full py-3 rounded-xl bg-gray-900 dark:bg-gray-700 text-white font-black text-xs flex items-center justify-center gap-2 btn-press"
                >
                  <Clock className="w-4 h-4 text-orange-400" />
                  <span>{t(lang, 'trackProgress')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 text-white font-black text-xs flex items-center justify-center gap-2 btn-press shadow-lg shadow-orange-500/25"
              >
                <Utensils className="w-4 h-4" />
                <span>{t(lang, 'orderMore')}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Tab tách bạch: Món mới chọn (Giỏ hàng) vs Đơn cũ đã gửi bếp */}
            <div className={`px-4 pt-3 pb-2 border-b ${darkMode ? 'border-gray-800' : 'border-gray-100'} flex gap-2 flex-shrink-0`}>
              <button
                type="button"
                onClick={() => setActiveTab('cart')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'cart'
                    ? 'bg-orange-500 text-white shadow'
                    : darkMode
                    ? 'bg-gray-800 text-gray-400'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                <span>🛒 {t(lang, 'newItemsTab')}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-black/20 text-[10px]">{cartCount}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sent')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'sent'
                    ? 'bg-emerald-600 text-white shadow'
                    : darkMode
                    ? 'bg-gray-800 text-gray-400'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                <ChefHat className="w-3.5 h-3.5" />
                <span>{t(lang, 'sentItemsTab')}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-black/20 text-[10px]">
                  {orderMode === 'dinein' ? sentOrders.length : takeawayOrders.length}
                </span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {activeTab === 'cart' ? (
                cart.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <ShoppingBag className={`w-12 h-12 mx-auto ${textMuted} opacity-40`} />
                    <p className={`font-bold ${largeText ? 'text-base' : 'text-sm'} ${textMuted}`}>{t(lang, 'emptyCart')}</p>
                    <p className={`text-xs ${textMuted}`}>Chọn món từ thực đơn để bắt đầu gọi món cho bàn.</p>
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="mt-2 rounded-xl bg-orange-500 px-4 py-2 text-xs font-black text-white"
                    >
                      Xem thực đơn
                    </button>
                    {sentOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('sent')}
                        className="block mx-auto text-xs font-black text-emerald-600 hover:underline mt-1"
                      >
                        Xem {sentOrders.length} món đã gửi bếp →
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Form thông tin Mang về / Giao hàng nếu không ăn tại bàn */}
                    {orderMode !== 'dinein' && (
                      <div className={`rounded-2xl p-3.5 border space-y-2.5 ${subCardBg}`}>
                        <p className="text-xs font-black text-orange-500 flex items-center gap-1.5">
                          {orderMode === 'takeaway' ? '🛍️ Thông tin khách đến lấy món' : '🛵 Thông tin giao hàng tận nơi'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="relative">
                            <User className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                            <input
                              type="text"
                              placeholder={t(lang, 'customerName')}
                              value={deliveryInfo.name || ''}
                              onChange={e => onChangeDeliveryInfo?.({ ...deliveryInfo, name: e.target.value })}
                              className={`w-full pl-8 pr-2 py-2 rounded-xl border text-xs outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="relative">
                            <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                            <input
                              type="tel"
                              inputMode="tel"
                              placeholder={t(lang, 'customerPhone')}
                              value={deliveryInfo.phone || ''}
                              onChange={e => onChangeDeliveryInfo?.({ ...deliveryInfo, phone: e.target.value })}
                              className={`w-full pl-8 pr-2 py-2 rounded-xl border text-xs outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                        </div>
                        {orderMode === 'delivery' && (
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                            <input
                              type="text"
                              placeholder={t(lang, 'deliveryAddress')}
                              value={deliveryInfo.address || ''}
                              onChange={e => onChangeDeliveryInfo?.({ ...deliveryInfo, address: e.target.value })}
                              className={`w-full pl-8 pr-2 py-2 rounded-xl border text-xs outline-none ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                          <span className="text-[11px] font-bold flex-shrink-0">{t(lang, 'pickupTime')}:</span>
                          <select
                            value={deliveryInfo.pickupTime || 'Ngay khi xong (15-20p)'}
                            onChange={e => onChangeDeliveryInfo?.({ ...deliveryInfo, pickupTime: e.target.value })}
                            className={`flex-1 py-1.5 px-2 rounded-lg border text-xs font-bold ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                          >
                            <option value="Ngay khi xong (15-20p)">Ngay khi xong (15-20 phút)</option>
                            <option value="Sau 30 phút">Sau 30 phút</option>
                            <option value="Sau 1 giờ">Sau 1 giờ</option>
                            <option value="18:30 tối nay">18:30 tối nay</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Danh sách món mới trong giỏ */}
                    <div className="space-y-2.5">
                      {cart.map(item => (
                        <div
                          key={item.cartId}
                          onTouchStart={event => { swipeStartRef.current[item.cartId] = event.touches[0].clientX; }}
                          onTouchEnd={event => {
                            const startX = swipeStartRef.current[item.cartId];
                            delete swipeStartRef.current[item.cartId];
                            if (startX - event.changedTouches[0].clientX > 72) onUpdateCartItem(item.cartId, 0);
                          }}
                          className={`p-3 rounded-2xl border flex items-start gap-3 ${subCardBg}`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className={`font-black truncate ${largeText ? 'text-base' : 'text-xs'}`}>{item.name}</h4>
                              <button
                                type="button"
                                onClick={() => onUpdateCartItem(item.cartId, 0)}
                                className="min-h-11 min-w-11 rounded-lg text-red-600 hover:bg-red-50 flex items-center justify-center"
                                title="Xóa món"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className={`text-[11px] ${textMuted} mt-0.5`}>
                              {item.size}
                              {item.added_by ? ` · 👤 ${item.added_by}` : ''}
                              {item.toppings?.length > 0 ? ` · + ${item.toppings.map(tp => tp.name).join(', ')}` : ''}
                            </p>
                            {(item.sugarLevel || item.iceLevel || item.spiceLevel) && (
                              <p className="text-[10px] text-orange-500 font-semibold mt-0.5">
                                {[item.sugarLevel && `Đường ${item.sugarLevel}`, item.iceLevel, item.spiceLevel].filter(Boolean).join(' · ')}
                              </p>
                            )}
                            {item.note && (
                              <p className="text-[10px] text-blue-500 italic mt-0.5">📝 {item.note}</p>
                            )}
                            <div className="flex items-center justify-between mt-2">
                              <span className="font-black text-xs text-orange-500">
                                {formatPrice(item.price * item.quantity)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartItem(item.cartId, item.quantity - 1)}
                                  className={`h-11 w-11 rounded-lg border flex items-center justify-center font-black text-xs ${darkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-5 text-center font-black text-xs">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartItem(item.cartId, item.quantity + 1)}
                                  className="h-11 w-11 rounded-lg bg-orange-500 text-white flex items-center justify-center font-black text-xs"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Ghi chú chung cả đơn */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className={`text-[11px] font-bold ${textMuted}`}>{t(lang, 'commonNoteLabel')}</label>
                        <button
                          type="button"
                          onClick={onClearCart}
                          className="text-[11px] text-red-500 font-bold hover:underline"
                        >
                          Xóa tất cả
                        </button>
                      </div>
                      <input
                        type="text"
                        value={orderNote}
                        onChange={e => setOrderNote(e.target.value)}
                        maxLength={Number(settings.maxNoteLength) || 200}
                        placeholder={t(lang, 'commonNotePlaceholder')}
                        className={`w-full px-3 py-2.5 rounded-xl border text-base outline-none focus:border-orange-500 ${darkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200'}`}
                      />
                      <p className={`mt-1 text-right text-[10px] ${textMuted}`}>{orderNote.length}/{Number(settings.maxNoteLength) || 200}</p>
                    </div>
                    <div className={`rounded-xl border p-3 space-y-2 ${subCardBg}`}>
                      <div className="flex gap-2">
                        <input value={promotionCode} onChange={event => setPromotionCode(event.target.value)}
                          placeholder="Mã giảm giá" className={`min-h-11 flex-1 rounded-lg border px-3 text-sm ${darkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`} />
                        <button type="button" onClick={handleApplyPromotion} className="min-h-11 rounded-lg bg-gray-900 px-3 text-xs font-bold text-white">Áp dụng</button>
                      </div>
                      {promotionError && <p className="text-xs font-semibold text-red-500">{promotionError}</p>}
                    </div>
                    {sendConfirmationOpen && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                        <p className="font-black">Xác nhận gửi {cartCount} món xuống bếp?</p>
                        {changedItems.map(item => (
                          <div key={item.cartId} className="flex items-center justify-between gap-2">
                            <span>{item.name}: {item.change === 'unavailable' ? 'vừa hết món' : `giá mới ${formatPrice(item.latestPrice)}`}</span>
                            <button type="button" onClick={() => item.change === 'unavailable'
                              ? onUpdateCartItem(item.cartId, 0)
                              : onRefreshCartPrice?.(item.cartId)}
                              className="min-h-11 flex-shrink-0 rounded-lg border border-amber-300 bg-white px-2 font-bold">
                              {item.change === 'unavailable' ? 'Bỏ món' : 'Chấp nhận giá'}
                            </button>
                          </div>
                        ))}
                        {sendError && <p className="font-bold text-red-700">{sendError}</p>}
                        <button type="button" onClick={() => { setSendConfirmationOpen(false); setSendError(''); }}
                          className="min-h-10 w-full rounded-lg border border-amber-300 font-bold">Quay lại giỏ</button>
                      </div>
                    )}
                  </>
                )
              ) : (
                /* TAB CÁC ĐƠN ĐÃ GỬI BẾP (TÁCH THEO LƯỢT GỌI) */
                orderMode === 'dinein' ? (
                  sentOrders.length === 0 ? (
                    <div className="text-center py-12 space-y-2">
                      <ChefHat className={`w-12 h-12 mx-auto ${textMuted} opacity-40`} />
                      <p className={`font-bold ${largeText ? 'text-base' : 'text-sm'} ${textMuted}`}>{t(lang, 'emptySent')}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {roundNumbers.map(roundNum => (
                        <div key={roundNum} className={`rounded-2xl p-3 border space-y-2 ${subCardBg}`}>
                          <div className="flex items-center justify-between border-b border-gray-200/30 pb-1.5">
                            <span className="text-xs font-black text-emerald-600 flex items-center gap-1">
                              <span>📋</span> {t(lang, 'roundLabel')} #{roundNum}
                            </span>
                            <span className={`text-[10px] font-bold ${textMuted}`}>
                              {roundsMap[roundNum].length} món
                            </span>
                          </div>
                          {roundsMap[roundNum].map((it, idx) => {
                            const st = STATUS_BADGE[it.status] || STATUS_BADGE.pending;
                            const toppingCost = (it.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
                            return (
                              <div key={idx} className="flex items-center justify-between gap-2 text-xs py-1">
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold truncate">{it.name} x{it.quantity}</p>
                                  <p className={`text-[10px] ${textMuted} truncate`}>
                                    {it.size || 'Tiêu chuẩn'}
                                    {it.addedBy ? ` · 👤 ${it.addedBy}` : ''}
                                  </p>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${st.cls}`}>{st.label}</span>
                                  <p className="font-black text-[11px] text-orange-500 mt-0.5">
                                    {formatPrice((it.price + toppingCost) * it.quantity)}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-2 text-xs font-black">
                        <span>Tổng các lượt đã gửi bếp:</span>
                        <span className="text-emerald-500 text-sm">{formatPrice(sentTotal)}</span>
                      </div>
                    </div>
                  )
                ) : (
                  /* ĐƠN MANG VỀ / GIAO HÀNG ĐÃ GỬI */
                  takeawayOrders.length === 0 ? (
                    <div className="text-center py-12 space-y-2">
                      <ChefHat className={`w-12 h-12 mx-auto ${textMuted} opacity-40`} />
                      <p className={`font-bold text-sm ${textMuted}`}>Chưa có đơn Mang về / Giao hàng nào</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {takeawayOrders.map(ord => (
                        <div key={ord.id} className={`rounded-2xl p-3 border space-y-1.5 ${subCardBg}`}>
                          <div className="flex justify-between items-center text-xs font-black">
                            <span className="text-orange-500">#{ord.id} · {ord.mode === 'takeaway' ? '🛍️ Mang về' : '🛵 Giao hàng'}</span>
                            <span className="text-emerald-500">{formatPrice(ord.totalAmount)}</span>
                          </div>
                          <p className={`text-[11px] ${textMuted}`}>
                            {ord.customerName} · {ord.phone} · ⏰ {ord.pickupTime}
                          </p>
                          {ord.address && <p className="text-[11px] text-blue-500">📍 {ord.address}</p>}
                        </div>
                      ))}
                    </div>
                  )
                )
              )}
            </div>

            {/* Footer Action */}
            {activeTab === 'cart' && cart.length > 0 && (
              <div className={`p-4 border-t ${darkMode ? 'border-gray-800 bg-gray-900' : 'border-gray-100 bg-white'} space-y-2.5 flex-shrink-0`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${textMuted}`}>Tổng cộng ({cartCount} món):</span>
                  <span className="font-black text-lg text-orange-500">{formatPrice(cartTotal)}</span>
                </div>
                <div className={`space-y-1 border-t pt-2 text-xs ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                  <div className="flex justify-between"><span>Tạm tính</span><span>{formatPrice(cartSubtotal)}</span></div>
                  {discountAmount > 0 && <div className="flex justify-between text-emerald-600"><span>Giảm giá</span><span>-{formatPrice(discountAmount)}</span></div>}
                  {serviceFee > 0 && <div className="flex justify-between"><span>Phí phục vụ ({settings.serviceFeePercent}%)</span><span>{formatPrice(serviceFee)}</span></div>}
                  <div className="flex justify-between">
                    <span>VAT ({settings.vatRate ?? 8}%)</span>
                    <span>{settings.priceIncludesVat ? t(lang, 'vatIncludedNote') : formatPrice(vat)}</span>
                  </div>
                  <p className={`text-[10px] ${textMuted}`}>
                    ({settings.priceIncludesVat ? t(lang, 'vatIncludedNote') : t(lang, 'vatExcludedNote')})
                  </p>
                  {cartTotal !== totalBeforeRounding && <div className="flex justify-between"><span>Làm tròn ({roundUnit}đ)</span><span>{formatPrice(cartTotal - totalBeforeRounding)}</span></div>}
                </div>
                {!canSubmitOrder && orderMode === 'dinein' && (
                  <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-amber-900">
                    🔒 {t(lang, 'hostOnlyNotice')} ({tableHostName || 'Chủ bàn'}).
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleConfirmSend}
                  disabled={isSending || (!canSubmitOrder && orderMode === 'dinein')}
                  className="w-full min-h-11 py-3.5 rounded-2xl bg-[var(--brand)] hover:bg-[#D84F08] disabled:opacity-60 text-[#1F1B16] font-black text-sm shadow-sm flex items-center justify-center gap-2 btn-press"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSending ? 'Đang gửi...' : sendConfirmationOpen ? 'Xác nhận gửi bếp' : `${t(lang, 'sendToKitchen')} · ${formatPrice(cartTotal)}`}</span>
                </button>
                {sendError && !sendConfirmationOpen && <p role="alert" className="text-xs font-bold text-red-600">{sendError}</p>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default CustomerCartModal;
