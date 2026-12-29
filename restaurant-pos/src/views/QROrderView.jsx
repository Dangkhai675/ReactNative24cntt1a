import React, { lazy, Suspense, useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import {
  Search, ShoppingCart, Bell, CreditCard, Star, Plus, Minus, X, ChevronUp,
  Clock, CheckCircle, ChefHat, Utensils, Shield, QrCode, Users, Sparkles,
  Flame, Leaf, Coffee, Wine, RefreshCw, MessageSquare, AlertCircle, Droplets,
  IceCream, FileText, Check, ChevronLeft, ChevronRight, Gift, Tag, Zap,
  Receipt, Crown, Moon, Sun, Globe, ShoppingBag, Bike
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { api } from '../services/api';
import { MENU_CATEGORIES, MENU_LABELS, formatPrice } from '../data/mockData';
import { LANGUAGES, CATEGORY_LABELS_I18N, MENU_TAG_I18N, ALLERGEN_LABELS_I18N, t } from '../data/i18n';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import CustomerCartModal from '../components/CustomerCartModal';
import CustomerBillModal from '../components/CustomerBillModal';
import CustomerMemberModal from '../components/CustomerMemberModal';
import CustomerReviewModal from '../components/CustomerReviewModal';
import BillSplitter from '../components/BillSplitter';
import ServiceCallModal from '../components/ServiceCallModal';
import OrderTrackingModal from '../components/OrderTrackingModal';
import { removeVietnameseTones, getEstimatedPrepMinutes, getVietnamHour } from '../utils/restaurantSelectors';
import Modal from '../components/ui/Modal';

const AIRecommender = lazy(() => import('../components/AIRecommender'));
const SpinWheel = lazy(() => import('../components/SpinWheel'));

const MenuImage = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  width = 96,
  height = 96,
  loading = 'lazy',
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <span className={`menu-image relative block overflow-hidden ${containerClassName}`} style={{ width, height }}>
      {!loaded && (
        <span className={`menu-image__skeleton absolute inset-0 ${failed ? 'menu-image__skeleton--failed' : ''}`} aria-hidden="true">
          {failed && <span className="flex h-full items-center justify-center text-2xl opacity-50">🍽️</span>}
        </span>
      )}
      {!failed && (
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </span>
  );
};

const useAnimatedNumber = value => {
  const [displayValue, setDisplayValue] = useState(value);
  const previousValueRef = useRef(value);

  useEffect(() => {
    const startValue = previousValueRef.current;
    previousValueRef.current = value;
    const reducedMotion = document.documentElement.classList.contains('reduce-motion')
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || startValue === value) {
      setDisplayValue(value);
      return undefined;
    }

    const startedAt = performance.now();
    let frame = null;
    const tick = now => {
      const progress = Math.min(1, (now - startedAt) / 300);
      const eased = 1 - ((1 - progress) ** 3);
      setDisplayValue(Math.round(startValue + (value - startValue) * eased));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [value]);

  return displayValue;
};

// ============= PROMOTION CAROUSEL HERO BANNERS =============
const HERO_BANNERS = [
  {
    id: 1,
    tag: 'SIÊU DEAL 20%',
    tagColor: 'bg-amber-400 text-gray-950',
    title: 'Đại Tiệc Ẩm Thực Vị Ngon',
    subtitle: 'Nhập mã VIP20 giảm ngay 20% khi thanh toán bàn',
    badge: 'Code: VIP20',
    icon: '🔥',
    bgGradient: 'from-orange-900 via-orange-800 to-orange-700',
    actionText: 'Lấy mã 20%',
    type: 'coupon',
    coupon: 'VIP20',
  },
  {
    id: 2,
    tag: 'AI THÔNG MINH',
    tagColor: 'bg-emerald-300 text-gray-950',
    title: 'Chưa Biết Hôm Nay Ăn Gì?',
    subtitle: 'Trợ lý AI tự phối combo ngon chuẩn vị theo ngân sách',
    badge: 'Gợi Ý AI',
    icon: '✨',
    bgGradient: 'from-orange-900 via-orange-800 to-orange-700',
    actionText: 'Gợi ý ngay',
    type: 'ai',
  },
  {
    id: 3,
    tag: 'VÒNG QUAY MAY MẮN',
    tagColor: 'bg-yellow-300 text-gray-950',
    title: 'Vui Vẻ Chờ Món · Trúng 100%',
    subtitle: 'Quay trúng voucher 50.000đ & món tráng miệng miễn phí',
    badge: 'Quà 100%',
    icon: '🎡',
    bgGradient: 'from-orange-900 via-orange-800 to-orange-700',
    actionText: 'Quay thưởng',
    type: 'spin',
  },
];

// ============= ITEM CUSTOMIZATION MODAL (MODIFIERS / TOPPINGS / ALLERGENS / PAIRED) =============
const ItemModal = ({
  item,
  allItems = [],
  kitchenHistory = [],
  settings = {},
  isOpen,
  onClose,
  onAdd,
  onQuickAddPaired,
  onNotifyRestock,
  hasRestockAlert = false,
  lang = 'vi',
  darkMode = false,
  largeText = false,
}) => {
  const [selectedSize, setSelectedSize] = useState(item.sizes?.[0] || 'Vừa (M)');
  const [selectedToppings, setSelectedToppings] = useState([]);
  const [sugarLevel, setSugarLevel] = useState('100%');
  const [iceLevel, setIceLevel] = useState('100% (Bình thường)');
  const [spiceLevel, setSpiceLevel] = useState('Cay vừa');
  const [note, setNote] = useState('');
  const [quantity, setQuantity] = useState(1);

  const isDrink = item.category === 'drinks';
  const isSpicy = item.labels?.includes('spicy') || item.category === 'hotpot';
  const isOut = item.available === false || item.remainingStock === 0;
  const maxSelectable = item.remainingStock != null ? Math.max(1, Number(item.remainingStock)) : 20;
  const prepMinutes = getEstimatedPrepMinutes(item.id, allItems, kitchenHistory);
  const currentVnHour = getVietnamHour(new Date());
  const availableFromHour = item.availableFrom ? Number(String(item.availableFrom).split(':')[0]) : null;
  const isBeforeSaleWindow = availableFromHour != null && currentVnHour != null && currentVnHour < availableFromHour;
  const pairedItems = (item.pairedItemIds || [])
    .map(id => allItems.find(m => Number(m.id) === Number(id) && m.available !== false))
    .filter(Boolean);

  const defaultToppings = item.toppings?.length > 0 ? item.toppings : [
    { name: 'Nấm kim châm thêm', price: 20000 },
    { name: 'Phô mai tan chảy', price: 25000 },
    { name: 'Trứng muối hoàng kim', price: 15000 },
  ];

  const toggleTopping = (topping) => {
    setSelectedToppings(prev =>
      prev.find(t => t.name === topping.name)
        ? prev.filter(t => t.name !== topping.name)
        : [...prev, topping]
    );
  };

  const toppingTotal = selectedToppings.reduce((s, t) => s + t.price, 0);
  const totalPrice = (item.price + toppingTotal) * quantity;

  const handleAdd = () => {
    if (isOut || isBeforeSaleWindow) return;
    onAdd({
      itemId: item.id,
      name: item.name,
      category: item.category,
      basePrice: item.price,
      price: item.price + toppingTotal,
      quantity,
      size: selectedSize,
      sugarLevel: isDrink ? sugarLevel : null,
      iceLevel: isDrink ? iceLevel : null,
      spiceLevel: isSpicy ? spiceLevel : null,
      toppings: selectedToppings,
      note,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={item.name}
      description={item.description}
      width="540px"
      className={darkMode ? 'customer-modal-dark' : 'customer-item-modal'}
      footer={(
        isOut ? (
          <button
            type="button"
            disabled={hasRestockAlert}
            onClick={() => onNotifyRestock?.(item)}
            className="ui-button ui-button--secondary w-full"
          >
            <Bell size={18} />
            {hasRestockAlert ? t(lang, 'notifyRestockDone') : t(lang, 'notifyRestock')}
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[var(--text-muted)]">
                Số lượng {item.remainingStock != null && <span className="text-xs text-rose-600">({t(lang, 'limitedStock')} {item.remainingStock} {t(lang, 'portionUnit')})</span>}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setQuantity(q => Math.max(1, q - 1))} className="ui-icon-button" aria-label="Giảm số lượng"><Minus size={18} /></button>
                <span className="w-8 text-center font-black text-sm tabular-nums">{quantity}</span>
                <button type="button" onClick={() => setQuantity(q => Math.min(maxSelectable, q + 1))} className="ui-icon-button" aria-label="Tăng số lượng"><Plus size={18} /></button>
              </div>
            </div>
            <button
              type="button"
              disabled={isBeforeSaleWindow}
              onClick={handleAdd}
              className="ui-button ui-button--primary w-full disabled:opacity-50"
            >
              <Plus size={18} />
              {isBeforeSaleWindow
                ? `${t(lang, 'availableFromPrefix')} ${item.availableFrom}`
                : `${t(lang, 'addToCart')} · ${formatPrice(totalPrice)}`}
            </button>
          </div>
        )
      )}
    >
      <MenuImage
        src={item.image}
        alt={item.name}
        width="100%"
        height={208}
        containerClassName="mb-4 rounded-2xl w-full"
        className="h-full w-full object-cover"
      />
      <div className="space-y-4">
          {/* Thông tin nhanh: Thời gian chế biến, Calo, Giá VAT, Giờ bán */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 px-2.5 py-1 font-bold text-orange-800">
              <Clock className="w-3.5 h-3.5" /> {t(lang, 'prepTimeLabel')}: ~{prepMinutes} {t(lang, 'minutesShort')}
            </span>
            {item.calories && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 font-bold text-gray-700">
                🔥 {item.calories} kcal
              </span>
            )}
            {item.availableFrom && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-1 font-bold text-indigo-800">
                🌙 {t(lang, 'availableFromPrefix')} {item.availableFrom}
              </span>
            )}
            <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-800">
              {settings.priceIncludesVat ? t(lang, 'vatIncludedNote') : t(lang, 'vatExcludedNote')}
            </span>
          </div>

          {/* Thành phần món */}
          {item.ingredients?.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 text-xs space-y-1.5">
              <p className="font-black text-gray-800">🥗 {t(lang, 'ingredientsLabel')}</p>
              <div className="flex flex-wrap gap-1.5">
                {item.ingredients.map(ing => (
                  <span key={ing} className="rounded-full bg-white border border-gray-200 px-2.5 py-0.5 font-semibold text-gray-700">
                    {ing}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Cảnh báo dị ứng & dinh dưỡng */}
          {(item.allergens?.length > 0 || item.calories) && (
            <div className={`rounded-2xl p-3 border text-xs space-y-1.5 ${
              darkMode ? 'bg-amber-950/40 border-amber-800/60 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}>
              <div className="flex items-center justify-between font-black">
                <span className="flex items-center gap-1">⚠️ {t(lang, 'allergenWarning')} & {t(lang, 'calories')}</span>
                {item.calories && <span className="text-orange-600">{item.calories} kcal / phần</span>}
              </div>
              {item.allergens?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {item.allergens.map(al => {
                    const meta = ALLERGEN_LABELS_I18N[al];
                    if (!meta) return null;
                    return (
                      <span key={al} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        darkMode ? 'bg-red-900/50 text-red-200' : 'bg-white border border-amber-300 text-red-700'
                      }`}>
                        <span>{meta.icon}</span>
                        <span>{meta[lang] || meta.vi}</span>
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-emerald-600 font-semibold">✓ Không chứa thành phần dễ gây dị ứng phổ biến</p>
              )}
            </div>
          )}
          {/* Size selection */}
          {item.sizes?.length > 0 && (
            <div>
              <label className="font-extrabold text-gray-800 text-xs uppercase tracking-wider block mb-2">
                1. Chọn Khẩu Phần (Size)
              </label>
              <div className="flex flex-wrap gap-2">
                {item.sizes.map(size => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 transition-all btn-press ${
                      selectedSize === size
                        ? 'border-orange-500 bg-orange-50 text-orange-600 shadow-sm'
                        : 'border-gray-200 text-gray-600 hover:border-orange-200'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mức đường & đá (nếu là đồ uống) */}
          {isDrink && (
            <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1.5">Mức đường</label>
                <div className="space-y-1">
                  {['100%', '70%', '50%', '0% (Không đường)'].map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSugarLevel(s)}
                      className={`w-full text-left px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        sugarLevel === s ? 'border-orange-500 bg-orange-50 text-orange-700 font-bold' : 'border-gray-200 bg-white text-gray-600'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1.5">Mức đá</label>
                <div className="space-y-1">
                  {['100% (Bình thường)', '50% (Đá vừa)', 'Không đá'].map(ice => (
                    <button
                      key={ice}
                      type="button"
                      onClick={() => setIceLevel(ice)}
                      className={`w-full text-left px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        iceLevel === ice ? 'border-orange-500 bg-orange-50 text-orange-700 font-bold' : 'border-gray-200 bg-white text-gray-600'
                      }`}
                    >
                      {ice}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Mức cay (nếu là món cay/lẩu) */}
          {isSpicy && (
            <div>
              <label className="font-extrabold text-gray-800 text-xs uppercase tracking-wider block mb-2">
                🌶️ Tùy chọn độ cay
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['Không cay', 'Cay nhẹ 🌶️', 'Cay vừa 🌶️🌶️', 'Cay nồng 🌶️🌶️🌶️'].map(sp => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpiceLevel(sp)}
                    className={`py-2 px-1 rounded-xl text-[11px] font-bold border-2 text-center transition-all ${
                      spiceLevel === sp
                        ? 'border-red-500 bg-red-50 text-red-600 shadow-sm'
                        : 'border-gray-200 text-gray-600 hover:border-red-200'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Toppings thêm */}
          <div>
            <label className="font-extrabold text-gray-800 text-xs uppercase tracking-wider block mb-2">
              Toppings & Món ăn kèm
            </label>
            <div className="space-y-2">
              {defaultToppings.map(topping => {
                const selected = selectedToppings.find(t => t.name === topping.name);
                return (
                  <button
                    key={topping.name}
                    type="button"
                    onClick={() => toggleTopping(topping)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border-2 transition-all btn-press ${
                      selected ? 'border-orange-500 bg-orange-50' : 'border-gray-100 bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-4 h-4 rounded-md border flex items-center justify-center ${selected ? 'bg-orange-500 border-orange-500' : 'border-gray-300'}`}>
                        {selected && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className={`text-xs font-semibold ${selected ? 'text-orange-900' : 'text-gray-700'}`}>
                        {topping.name}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-orange-600">+{formatPrice(topping.price)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ghi chú đặc biệt */}
          <div>
            <label className="font-extrabold text-gray-800 text-xs uppercase tracking-wider block mb-1.5">
              Ghi chú cho bếp (không hành, ít muối...)
            </label>
            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="VD: Không bỏ hành lá, mang ra đĩa riêng..."
              className="w-full min-h-11 px-3.5 py-2.5 rounded-xl border-2 border-gray-200 text-base focus:border-orange-500 outline-none"
            />
          </div>

          {/* Gợi ý Thường gọi cùng */}
          {pairedItems.length > 0 && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-3 space-y-2">
              <p className="text-xs font-black text-orange-900">✨ {t(lang, 'oftenOrderedTogether')}</p>
              <div className="space-y-1.5">
                {pairedItems.map(p => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-white p-2 border border-orange-100">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{p.name}</p>
                      <p className="text-[11px] font-black text-orange-600">{formatPrice(p.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickAddPaired?.(p)}
                      className="rounded-lg bg-orange-500 hover:bg-orange-600 px-2.5 py-1.5 text-[11px] font-black text-white flex-shrink-0"
                    >
                      + Thêm
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>
    </Modal>
  );
};

// ============= MAIN COMPONENT PHÂN HỆ KHÁCH HÀNG =============
const QROrderView = () => {
  const {
    cart,
    activeTable,
    setActiveTable,
    tableSessions,
    validateTableAccess,
    enterTableByOpenCode,
    requestAttention,
    cancelCustomerOrderItem,
    serviceRequests,
    kitchenHistory,
    restaurantInfo,
    tableInvoiceInfos,
    setTableInvoiceInfo,
    setTableMemberPhone,
    tableGroupMembers,
    joinTableGroup,
    spinRecords,
    spinForSession,
    restockAlerts,
    subscribeRestockAlert,
    requestPaymentVerification,
    tables,
    menuItems,
    addToast,
    addToCart,
    updateCartItem,
    refreshCartPrice,
    clearCart,
    customerPrefs,
    setCustomerLang,
    toggleCustomerDarkMode,
    toggleCustomerLargeText,
    wonVouchers,
    addWonVoucher,
    appliedDiscount,
    setAppliedDiscount,
    activeMember,
    lookupMember,
    registerMember,
    submitPrivateReview,
    takeawayOrders,
    settings,
    promotions,
  } = useRestaurant();

  const { lang, darkMode, largeText } = customerPrefs || { lang: 'vi', darkMode: false, largeText: false };

  // 1. Định danh bàn qua QR Token hoặc URL ?table=
  const [openCodeInput, setOpenCodeInput] = useState('');
  const [manualTableAccess, setManualTableAccess] = useState(false);
  const [accessMessage, setAccessMessage] = useState('');
  const [orderMode, setOrderMode] = useState('dinein'); // 'dinein' | 'takeaway' | 'delivery'
  const [deliveryInfo, setDeliveryInfo] = useState({ name: '', phone: '', address: '', pickupTime: 'Ngay khi xong (15-20p)' });

  // 2. Collaborative Group Ordering State (per-tab nickname via sessionStorage + shared session members)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return window.sessionStorage.getItem('restaurant-pos:guest-name') || 'Bạn';
    } catch {
      return 'Bạn';
    }
  });
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [showNicknamePrompt, setShowNicknamePrompt] = useState(() => {
    try {
      return !window.sessionStorage.getItem('restaurant-pos:guest-name');
    } catch {
      return false;
    }
  });
  const [addingFriend, setAddingFriend] = useState(false);
  const [friendNameDraft, setFriendNameDraft] = useState('');
  const [recentGroupActivity, setRecentGroupActivity] = useState(null);

  // 3. Search & Filters (không dấu, không hành, không đậu phộng, khoảng giá)
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(debouncedSearchQuery);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLabel, setSelectedLabel] = useState(null);
  const [filterNoOnion, setFilterNoOnion] = useState(false);
  const [filterNoPeanut, setFilterNoPeanut] = useState(false);
  const [priceRange, setPriceRange] = useState('all'); // 'all' | 'under100' | '100to200' | 'over200'
  const [selectedItem, setSelectedItem] = useState(null);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const itemModalCloseTimerRef = useRef(null);
  const categoryStripRef = useRef(null);
  const wasInSessionRef = useRef(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const prevCartSnapshotRef = useRef(new Map());
  const prevOrderStatusRef = useRef(new Map());
  const pushedModalHistoryRef = useRef(false);

  // 4. Modals State
  const [showCart, setShowCart] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);
  const [showBillSplitter, setShowBillSplitter] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [showVietQR, setShowVietQR] = useState(false);
  const [vietQrAmount, setVietQrAmount] = useState(null);
  const [showAI, setShowAI] = useState(false);
  const [showSpin, setShowSpin] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const scrollFrameRef = useRef(null);
  const bannerPointerStartRef = useRef(null);

  useEffect(() => () => {
    if (itemModalCloseTimerRef.current !== null) {
      window.clearTimeout(itemModalCloseTimerRef.current);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearchQuery(searchQuery), 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Read only the table identifier here; its session token is validated before ordering.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tblParam = Number(params.get('table'));
    if (Number.isInteger(tblParam) && tblParam > 0) {
      setActiveTable(tblParam);
    }
  }, []);

  useEffect(() => {
    const strip = categoryStripRef.current;
    const activeCategory = strip?.querySelector(`[data-category="${selectedCategory}"]`);
    if (!strip || !activeCategory) return;
    const left = activeCategory.offsetLeft - strip.offsetLeft - (strip.clientWidth - activeCategory.clientWidth) / 2;
    strip.scrollTo({ left, behavior: 'smooth' });
  }, [selectedCategory]);

  // Lắng nghe sự kiện cuộn trang để tự động thu nhỏ banner phía trên
  useEffect(() => {
    const handleScroll = () => {
      if (scrollFrameRef.current !== null) return;
      scrollFrameRef.current = window.requestAnimationFrame(() => {
        const scrollPos = window.scrollY || document.documentElement.scrollTop;
        setIsScrolled(scrollPos > 35);
        scrollFrameRef.current = null;
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollFrameRef.current !== null) window.cancelAnimationFrame(scrollFrameRef.current);
    };
  }, []);

  // Pause automatic rotation while the page is hidden or the visitor interacts with the carousel.
  useEffect(() => {
    let timer = null;
    const syncTimer = () => {
      if (timer) window.clearInterval(timer);
      timer = null;
      if (!bannerPaused && document.visibilityState === 'visible') {
        timer = window.setInterval(() => {
          setBannerIndex(prev => (prev + 1) % HERO_BANNERS.length);
        }, 4500);
      }
    };
    syncTimer();
    document.addEventListener('visibilitychange', syncTimer);
    return () => {
      if (timer) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncTimer);
    };
  }, [bannerPaused]);

  const handleBannerAction = (banner) => {
    if (banner.type === 'coupon') {
      navigator.clipboard?.writeText?.(banner.coupon);
      setAppliedDiscount({ code: 'VIP20', label: 'Mã VIP20 (-20%)', type: 'discount', value: 20 });
      addToast(`🎉 Đã áp dụng & sao chép mã ${banner.coupon} giảm 20%!`, 'success');
    } else if (banner.type === 'ai') {
      setShowAI(true);
    } else if (banner.type === 'spin') {
      setShowSpin(true);
    }
  };

  const handleBannerPointerDown = event => {
    if (event.pointerType === 'mouse') return;
    setBannerPaused(true);
    bannerPointerStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handleBannerPointerUp = event => {
    const start = bannerPointerStartRef.current;
    bannerPointerStartRef.current = null;
    if (!start) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) < Math.abs(deltaY)) return;
    setBannerIndex(index => (index + (deltaX < 0 ? 1 : HERO_BANNERS.length - 1)) % HERO_BANNERS.length);
  };

  const openItemModal = item => {
    if (itemModalCloseTimerRef.current !== null) {
      window.clearTimeout(itemModalCloseTimerRef.current);
      itemModalCloseTimerRef.current = null;
    }
    setSelectedItem(item);
    setItemModalOpen(true);
  };

  const closeItemModal = () => {
    setItemModalOpen(false);
    if (itemModalCloseTimerRef.current !== null) {
      window.clearTimeout(itemModalCloseTimerRef.current);
    }
    const reducedMotion = document.documentElement.classList.contains('reduce-motion')
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    itemModalCloseTimerRef.current = window.setTimeout(() => {
      setSelectedItem(null);
      itemModalCloseTimerRef.current = null;
    }, reducedMotion ? 80 : 180);
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const displayedCartTotal = useAnimatedNumber(cartTotal);
  const params = new URLSearchParams(window.location.search);
  const routeTableId = Number(params.get('table')) || activeTable;
  const routeToken = params.get('token') || '';
  const routeAccess = params.has('table') ? validateTableAccess(routeTableId, routeToken) : null;
  const manualSession = tableSessions.find(session => (
    session.tableId === routeTableId
    && session.status === 'open'
    && tables.find(table => table.id === routeTableId)?.tableSessionId === session.id
    && new Date(session.expiresAt).getTime() > Date.now()
  ));
  const hasTableAccess = Boolean(routeAccess?.valid || (manualTableAccess && manualSession));
  const activeSessionObj = routeAccess?.session || manualSession || null;
  const activeSessionId = activeSessionObj?.id || null;
  const currentTableData = tables.find(t => t.id === (routeAccess?.valid ? routeTableId : activeTable));
  const currentTableInfo = currentTableData ? {
    name: currentTableData.name,
    floor: currentTableData.area === 'vip' ? 'Tầng 2' : 'Tầng 1',
    area: currentTableData.area === 'vip' ? 'Phòng VIP' : currentTableData.area === 'garden' ? 'Sân vườn' : 'Trong nhà',
  } : null;

  const sessionMembers = useMemo(() => {
    const stored = activeSessionId ? (tableGroupMembers[activeSessionId] || []) : [];
    const merged = [...stored];
    if (currentUser && !merged.some(m => m.name.toLowerCase() === currentUser.toLowerCase())) {
      merged.unshift({ name: currentUser, isHost: merged.length === 0 });
    }
    if (merged.length === 0) merged.push({ name: 'Bạn', isHost: true });
    return merged;
  }, [activeSessionId, tableGroupMembers, currentUser]);

  const tableHostMember = sessionMembers.find(m => m.isHost) || sessionMembers[0];
  const isCurrentHost = tableHostMember?.name?.toLowerCase() === currentUser.toLowerCase();
  const canSubmitOrder = settings.groupOrderSubmitMode !== 'host_only' || isCurrentHost;

  useEffect(() => {
    if (hasTableAccess && activeSessionId) {
      wasInSessionRef.current = true;
      setShowThankYou(false);
      if (currentUser && !showNicknamePrompt) {
        joinTableGroup(activeSessionId, currentUser);
      }
    } else if (!hasTableAccess && wasInSessionRef.current) {
      wasInSessionRef.current = false;
      setManualTableAccess(false);
      setShowThankYou(true);
    }
  }, [hasTableAccess, activeSessionId, currentUser, showNicknamePrompt, joinTableGroup]);

  // Phát hiện thành viên khác trong nhóm vừa thêm món vào giỏ chung (qua đồng bộ đa tab)
  useEffect(() => {
    const prevMap = prevCartSnapshotRef.current;
    const nextMap = new Map();
    const addedByOthers = new Map();
    let lastItemName = '';

    cart.forEach(item => {
      nextMap.set(item.cartId, item.quantity);
      const prevQty = prevMap.get(item.cartId) || 0;
      const delta = item.quantity - prevQty;
      if (delta > 0 && item.added_by && item.added_by !== currentUser && prevMap.size >= 0) {
        if (prevMap.size > 0 || prevQty === 0) {
          // Only notify when another user added/increased items after initial mount
          addedByOthers.set(item.added_by, (addedByOthers.get(item.added_by) || 0) + delta);
          lastItemName = item.name;
        }
      }
    });

    if (prevCartSnapshotRef.current.size > 0 || cart.length > 0) {
      // Avoid noisy toast on very first hydration when prevMap wasn't initialized yet
    }
    if (prevCartSnapshotRef.current.__hydrated && addedByOthers.size > 0) {
      addedByOthers.forEach((count, user) => {
        setRecentGroupActivity({ user, item: lastItemName, action: `vừa thêm ${count} món` });
        addToast(`👥 ${user} vừa thêm ${count} món vào giỏ chung`, 'info');
        window.setTimeout(() => setRecentGroupActivity(null), 5000);
      });
    }
    nextMap.__hydrated = true;
    prevCartSnapshotRef.current = nextMap;
  }, [cart, currentUser, addToast]);

  // Rung nhẹ + toast khi bếp chuyển trạng thái món sang "Sẵn sàng" / "Đã lên bàn"
  useEffect(() => {
    const orderList = currentTableData?.currentOrder || [];
    const prevMap = prevOrderStatusRef.current;
    const nextMap = new Map();
    const readyItems = [];

    orderList.forEach((item, idx) => {
      const key = item.id || `${item.orderId || ''}-${item.name}-${idx}`;
      nextMap.set(key, item.status);
      const prevStatus = prevMap.get(key);
      if (prevMap.__hydrated && prevStatus && prevStatus !== item.status && (item.status === 'ready' || item.status === 'served')) {
        readyItems.push(item);
      }
    });

    if (readyItems.length > 0) {
      try {
        window.navigator?.vibrate?.([120, 60, 120]);
      } catch {
        // Ignore unsupported vibration API
      }
      readyItems.forEach(item => {
        const msg = item.status === 'ready'
          ? `🔔 Món "${item.name}" đã sẵn sàng lên món!`
          : `🍽️ Món "${item.name}" đã được phục vụ tại bàn!`;
        addToast(msg, 'success');
      });
    }
    nextMap.__hydrated = true;
    prevOrderStatusRef.current = nextMap;
  }, [currentTableData?.currentOrder, addToast]);

  // Nút Back của trình duyệt đóng modal thay vì thoát trang
  const anyModalOpen = Boolean(
    itemModalOpen || showCart || showBillModal || showBillSplitter || showMemberModal
    || showReviewModal || showServiceModal || showTrackingModal || showVietQR || showAI || showSpin
  );

  const closeAllModals = () => {
    setItemModalOpen(false);
    setSelectedItem(null);
    setShowCart(false);
    setShowBillModal(false);
    setShowBillSplitter(false);
    setShowMemberModal(false);
    setShowReviewModal(false);
    setShowServiceModal(false);
    setShowTrackingModal(false);
    setShowVietQR(false);
    setVietQrAmount(null);
    setShowAI(false);
    setShowSpin(false);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (anyModalOpen && !pushedModalHistoryRef.current) {
      window.history.pushState({ qrModal: true }, '');
      pushedModalHistoryRef.current = true;
    } else if (!anyModalOpen && pushedModalHistoryRef.current) {
      pushedModalHistoryRef.current = false;
      if (window.history.state?.qrModal) {
        window.history.back();
      }
    }
  }, [anyModalOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handlePopState = () => {
      if (pushedModalHistoryRef.current) {
        pushedModalHistoryRef.current = false;
        closeAllModals();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const itemsPool = menuItems;

  const filteredItems = useMemo(() => {
    const normalizedQuery = removeVietnameseTones(deferredSearchQuery);
    return itemsPool.filter(item => {
      const normalizedName = removeVietnameseTones(item.name);
      const normalizedDesc = removeVietnameseTones(item.description || '');
      const normalizedIng = removeVietnameseTones((item.ingredients || []).join(' '));
      const matchSearch = !normalizedQuery
        || normalizedName.includes(normalizedQuery)
        || normalizedDesc.includes(normalizedQuery)
        || normalizedIng.includes(normalizedQuery);
      const matchCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const matchLabel = !selectedLabel || item.labels?.includes(selectedLabel);
      const matchNoOnion = !filterNoOnion || !item.hasOnion;
      const matchNoPeanut = !filterNoPeanut || !(item.allergens || []).includes('peanut');
      const price = Number(item.price || 0);
      const matchPrice = priceRange === 'all'
        || (priceRange === 'under100' && price < 100000)
        || (priceRange === '100to200' && price >= 100000 && price <= 200000)
        || (priceRange === 'over200' && price > 200000);
      return matchSearch && matchCategory && matchLabel && matchNoOnion && matchNoPeanut && matchPrice;
    });
  }, [itemsPool, deferredSearchQuery, selectedCategory, selectedLabel, filterNoOnion, filterNoPeanut, priceRange]);

  const activeServiceRequests = (serviceRequests || []).filter(
    req => Number(req.tableId) === Number(activeTable) && req.status !== 'completed'
  );
  const hasAcknowledgedRequest = activeServiceRequests.some(req => req.status === 'acknowledged');

  // Xử lý gọi phục vụ nhanh (có chống spam 2 phút)
  const handleQuickService = ({ serviceKey, label, type }) => {
    requestAttention(activeTable, type || 'waiter', {
      serviceKey,
      label,
      enforceCooldown: true,
    });
  };

  const handleAddToCartWithUser = (itemData) => {
    addToCart({ ...itemData, added_by: currentUser });
    closeItemModal();
    addToast(`✅ Đã thêm ${itemData.name} vào giỏ (${currentUser} chọn)!`, 'success');
  };

  const handleQuickAddPaired = (pairedItem) => {
    addToCart({
      itemId: pairedItem.id,
      name: pairedItem.name,
      category: pairedItem.category,
      basePrice: pairedItem.price,
      price: pairedItem.price,
      quantity: 1,
      size: pairedItem.sizes?.[0] || 'Tiêu chuẩn',
      toppings: [],
      note: '',
      added_by: currentUser,
    });
    addToast(`✅ Đã thêm món gọi kèm "${pairedItem.name}" vào giỏ!`, 'success');
  };

  const handleSaveNickname = (nameValue) => {
    const clean = (nameValue || '').trim() || 'Bạn';
    setCurrentUser(clean);
    try {
      window.sessionStorage.setItem('restaurant-pos:guest-name', clean);
    } catch {
      // ignore storage errors
    }
    if (activeSessionId) joinTableGroup(activeSessionId, clean);
    setShowNicknamePrompt(false);
  };

  const sentOrdersCount = (currentTableData?.currentOrder || []).length;

  if (!hasTableAccess && showThankYou) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-xl space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl">🙏</div>
          <h1 className="text-xl font-black text-gray-900">{t(lang, 'thankYouTitle')}</h1>
          <p className="text-sm text-gray-600">{t(lang, 'thankYouDesc')}</p>
          <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900">
            Phiên bàn đã kết thúc và mã QR cũ đã hết hiệu lực.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowReviewModal(true)}
              className="min-h-11 rounded-xl bg-amber-500 hover:bg-amber-600 px-3 text-xs font-black text-white"
            >
              ⭐ Đánh giá bữa ăn
            </button>
            <button
              type="button"
              onClick={() => setShowMemberModal(true)}
              className="min-h-11 rounded-xl bg-purple-600 hover:bg-purple-700 px-3 text-xs font-black text-white"
            >
              👑 Tích điểm / Voucher
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowThankYou(false);
              const nextParams = new URLSearchParams(window.location.search);
              nextParams.delete('table');
              nextParams.delete('token');
              const query = nextParams.toString();
              window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
            }}
            className="min-h-11 w-full rounded-xl border border-gray-200 px-4 text-xs font-bold text-gray-700"
          >
            {t(lang, 'backToHome')}
          </button>

          <CustomerReviewModal
            isOpen={showReviewModal}
            onClose={() => setShowReviewModal(false)}
            tableName={currentTableInfo?.name || `Bàn ${activeTable}`}
            orderedItems={currentTableData?.currentOrder || []}
            googleMapsUrl={restaurantInfo?.googleMapsUrl || ''}
            onSubmitReview={submitPrivateReview}
            darkMode={darkMode}
            largeText={largeText}
          />
          <CustomerMemberModal
            isOpen={showMemberModal}
            onClose={() => setShowMemberModal(false)}
            activeMember={activeMember}
            onLookupMember={lookupMember}
            onRegisterMember={registerMember}
            wonVouchers={wonVouchers}
            appliedDiscount={appliedDiscount}
            onApplyVoucher={(v) => setAppliedDiscount(v)}
            darkMode={darkMode}
            largeText={largeText}
          />
        </div>
      </div>
    );
  }

  if (!hasTableAccess) {
    const tableLabel = tables.find(table => table.id === routeTableId)?.name || `Bàn ${routeTableId}`;
    const message = accessMessage || routeAccess?.reason || (params.has('table')
      ? 'Bàn chưa mở hoặc mã QR không hợp lệ.'
      : 'Quét mã QR bàn hoặc nhập mã mở bàn 4 số do nhân viên cung cấp.');
    return (
      <div className="min-h-[65vh] flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-3xl border border-orange-100 bg-white p-6 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-3xl">🍴</div>
          <h1 className="text-xl font-black text-gray-900">{params.has('table') ? `${tableLabel} chưa thể gọi món` : 'Bàn chưa mở'}</h1>
          <p className="mt-2 text-sm text-gray-600">{message} Vui lòng gọi nhân viên hoặc nhập mã mở bàn 4 số.</p>
          <form className="mt-5 space-y-3" onSubmit={event => {
            event.preventDefault();
            const unlockedTableId = enterTableByOpenCode(params.has('table') ? routeTableId : null, openCodeInput);
            if (unlockedTableId) {
              setActiveTable(unlockedTableId);
              setManualTableAccess(true);
              setAccessMessage('');
            } else {
              setAccessMessage('Mã mở bàn không đúng hoặc phiên bàn đã đóng. Vui lòng kiểm tra với nhân viên.');
            }
          }}>
            <label className="block text-left text-xs font-bold text-gray-600">
              Mã mở bàn
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={openCodeInput}
                onChange={event => setOpenCodeInput(event.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Nhập 4 chữ số"
                className="mt-1 w-full rounded-xl border border-gray-200 px-4 py-3 text-center text-2xl font-black tracking-[0.4em] text-gray-900"
              />
            </label>
            <button type="submit" disabled={openCodeInput.length !== 4} className="min-h-11 w-full rounded-xl bg-[#E8590C] px-4 font-black text-white disabled:opacity-50">
              Xác nhận mã mở bàn
            </button>
          </form>
          <button type="button" onClick={() => {
            const nextParams = new URLSearchParams(window.location.search);
            nextParams.delete('table');
            nextParams.delete('token');
            const query = nextParams.toString();
            window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
            setActiveTable(5);
            setManualTableAccess(false);
            setOpenCodeInput('');
            setAccessMessage('');
          }} className="mt-4 min-h-11 rounded-xl border border-gray-200 px-4 text-sm font-bold text-gray-600">
            Không phải bàn của tôi
          </button>
          <p className="mt-3 text-[11px] text-gray-400">Nếu mở bằng trình duyệt trong Zalo/Facebook, hãy giữ trang này và nhờ nhân viên đọc mã bàn.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`max-w-md mx-auto min-h-screen flex flex-col relative shadow-xl border transition-colors duration-300 ${
      darkMode ? 'bg-gray-950 text-gray-100 border-gray-800' : 'bg-white text-gray-900 border-gray-100'
    }`}>
      {/* ================= 1. HEADER & QR TOKEN IDENTITY (TỰ ĐỘNG THU NHỎ KHI LƯỚT XUỐNG) ================= */}
      <div className={`sticky top-0 z-30 border-b shadow-sm transition-all duration-300 ${
        darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'
      }`}>
        {/* Thanh Tiện ích: Ngôn ngữ (VI/EN/KO/ZH), Chế độ Tối, Cỡ chữ lớn, Thành viên, Đánh giá */}
        <div className={`${isScrolled ? 'hidden' : 'px-3 py-1.5 border-b flex items-center justify-between gap-1 text-[10px]'} transition-all ${
          darkMode ? 'bg-gray-950 border-gray-800 text-gray-300' : 'bg-orange-50/70 border-orange-100 text-gray-700'
        }`}>
          {/* Đa ngôn ngữ */}
          <div className="flex items-center gap-0.5 bg-black/5 dark:bg-white/10 p-0.5 rounded-lg">
            {LANGUAGES.map(l => (
              <button
                key={l.code}
                type="button"
                onClick={() => setCustomerLang(l.code)}
                className={`px-1.5 py-0.5 rounded font-black transition-all ${
                  lang === l.code
                    ? 'bg-orange-500 text-white shadow-xs'
                    : darkMode
                    ? 'text-gray-400 hover:text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
                title={l.label}
              >
                {l.short}
              </button>
            ))}
          </div>

          {/* Cỡ chữ lớn, Dark Mode, Thành viên, Đánh giá */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleCustomerLargeText}
              className={`px-1.5 py-0.5 rounded-lg font-black border transition-all ${
                largeText
                  ? 'bg-blue-600 text-white border-blue-600'
                  : darkMode
                  ? 'bg-gray-800 border-gray-700 text-gray-300'
                  : 'bg-white border-gray-200 text-gray-700'
              }`}
              title={t(lang, 'largeText')}
            >
              A+
            </button>
            <button
              type="button"
              onClick={toggleCustomerDarkMode}
              className={`p-1 rounded-lg border transition-all ${
                darkMode
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-white border-gray-200 text-gray-700'
              }`}
              title={t(lang, 'darkMode')}
            >
              {darkMode ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => setShowMemberModal(true)}
              className="px-2 py-0.5 rounded-lg bg-purple-600 text-white font-bold flex items-center gap-1 btn-press"
            >
              <Crown className="w-3 h-3 text-yellow-300" />
              <span>{activeMember ? activeMember.points : t(lang, 'memberBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowReviewModal(true)}
              className="px-2 py-0.5 rounded-lg bg-amber-500 text-white font-bold flex items-center gap-1 btn-press"
            >
              <Star className="w-3 h-3 fill-white" />
              <span>{t(lang, 'reviewBtn')}</span>
            </button>
          </div>
        </div>

        {/* Top Banner Gradient: Thu gọn nhẹ nhàng thành thanh tiêu đề siêu gọn khi cuộn xem món */}
        <div className={`bg-[var(--brand-soft)] text-[var(--text)] transition-all duration-300 ${
          isScrolled ? 'px-3 py-1.5 shadow-sm' : 'px-4 pt-3 pb-3'
        }`}>
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {!isScrolled && <span className="text-base sm:text-xl">🍴</span>}
                {!isScrolled && (
                  <h1 className={`text-[var(--text)] font-black tracking-wide leading-tight truncate ${
                    largeText ? 'text-lg' : 'text-sm sm:text-base'
                  }`}>
                    VỊ NGON RESTAURANT
                  </h1>
                )}
              </div>

              {/* Định danh bàn bảo mật hoặc Mang về / Giao hàng */}
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 bg-white text-[var(--text)] text-xs font-bold px-2 py-1 rounded-full border border-[var(--border)] truncate">
                  <Shield className="w-3 h-3 text-emerald-800 flex-shrink-0" />
                  <span>
                    {orderMode === 'dinein'
                      ? `${currentTableInfo?.name} · ${currentTableInfo?.floor}`
                      : orderMode === 'takeaway'
                      ? `🛍️ ${t(lang, 'modeTakeaway')}`
                      : `🛵 ${t(lang, 'modeDelivery')}`}
                  </span>
                </span>
                {!isScrolled && orderMode === 'dinein' && (
                  <span className="text-xs text-[var(--text-muted)] truncate hidden xs:inline">
                    ({currentTableInfo?.area})
                  </span>
                )}
              </div>
            </div>

            {/* Header Action Buttons: Tinh gọn khi lướt */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {isScrolled && (
                <div className="relative w-28">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="search"
                    inputMode="search"
                    aria-label={t(lang, 'searchPlaceholder')}
                    placeholder="Tìm món"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-white pl-8 pr-2 text-base text-[var(--text)]"
                  />
                </div>
              )}
              <button
                onClick={() => setShowServiceModal(true)}
                className="relative min-h-11 min-w-11 rounded-xl bg-[var(--brand)] text-[#1F1B16] transition-all btn-press flex items-center justify-center gap-1 px-2 shadow-sm"
                title={t(lang, 'callWaiter')}
              >
                <Bell className="w-3.5 h-3.5" />
                {!isScrolled && <span className="text-xs font-bold leading-none">{t(lang, 'callWaiter')}</span>}
                {activeServiceRequests.length > 0 && (
                  <span className={`-top-1 -right-1 absolute min-w-5 h-5 px-1 rounded-full text-[10px] font-black text-white flex items-center justify-center ${
                    hasAcknowledgedRequest ? 'bg-blue-600' : 'bg-red-600'
                  }`}>
                    {activeServiceRequests.length}
                  </span>
                )}
              </button>
              {!isScrolled && <button
                onClick={() => setShowBillModal(true)}
                className={`bg-white hover:bg-orange-50 text-[var(--text)] border border-orange-200 rounded-xl transition-all btn-press flex items-center justify-center gap-1 min-h-11 shadow-sm ${
                  'px-2 sm:px-3 flex-col'
                }`}
                title={t(lang, 'payBill')}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span className="text-xs font-bold leading-none">{t(lang, 'payBill')}</span>
              </button>}
            </div>
          </div>

          {/* Chọn Hình thức: Tại bàn / Mang về / Giao hàng & Nhóm gọi món (Tự thu gọn khi lướt) */}
          <div inert={isScrolled} aria-hidden={isScrolled} className={`customer-collapse ${isScrolled ? 'is-collapsed' : ''}`}>
            <div className="customer-collapse__inner mt-2.5 space-y-2">
            {/* Chuyển luồng Tại bàn / Mang về / Giao hàng */}
            <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-orange-200">
              {[
                { id: 'dinein', label: t(lang, 'modeDineIn'), icon: '🍽️' },
                { id: 'takeaway', label: t(lang, 'modeTakeaway'), icon: '🛍️' },
                { id: 'delivery', label: t(lang, 'modeDelivery'), icon: '🛵' },
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOrderMode(m.id)}
                  className={`min-h-11 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-1 ${
                    orderMode === m.id ? 'bg-[var(--brand)] text-[#1F1B16] shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--bg)]'
                  }`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            {orderMode === 'dinein' && (
              <div className="space-y-2">
                {showNicknamePrompt && (
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      handleSaveNickname(nicknameDraft);
                    }}
                    className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 flex items-center gap-2 text-xs"
                  >
                    <input
                      type="text"
                      value={nicknameDraft}
                      onChange={e => setNicknameDraft(e.target.value)}
                      placeholder="Nhập biệt danh của bạn (VD: Minh, Lan)..."
                      className="flex-1 rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 outline-none"
                    />
                    <button type="submit" className="rounded-xl bg-orange-500 px-3 py-1.5 text-xs font-black text-white">
                      Lưu tên
                    </button>
                  </form>
                )}
                <div className="bg-white rounded-2xl p-2 flex items-center justify-between text-sm border border-[var(--border)]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Users className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                    <span className="text-[var(--text-muted)] text-xs font-medium flex-shrink-0">{t(lang, 'youAre')}</span>
                    <div className="flex gap-1 overflow-x-auto scrollbar-none">
                      {sessionMembers.map(m => (
                        <button
                          key={m.name}
                          type="button"
                          onClick={() => handleSaveNickname(m.name)}
                          className={`px-2 py-0.5 rounded-lg font-bold text-[11px] transition-all whitespace-nowrap ${
                            currentUser === m.name ? 'bg-[var(--brand-soft)] text-[#8A3100] shadow-sm' : 'text-[var(--text-muted)] hover:bg-[var(--bg)]'
                          }`}
                        >
                          {m.isHost ? '👑 ' : ''}{m.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddingFriend(prev => !prev)}
                    className="min-h-9 bg-[var(--brand-soft)] hover:bg-orange-100 text-[#8A3100] text-xs font-bold px-2.5 rounded-lg flex-shrink-0 ml-1"
                  >
                    {t(lang, 'addFriend')}
                  </button>
                </div>
                {addingFriend && (
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      if (!friendNameDraft.trim()) return;
                      handleSaveNickname(friendNameDraft);
                      addToast(`Đã tham gia nhóm gọi món với tên "${friendNameDraft.trim()}"!`, 'success');
                      setFriendNameDraft('');
                      setAddingFriend(false);
                    }}
                    className="flex gap-2 bg-white rounded-xl p-2 border border-orange-200"
                  >
                    <input
                      type="text"
                      value={friendNameDraft}
                      onChange={e => setFriendNameDraft(e.target.value)}
                      placeholder="Nhập biệt danh mới..."
                      className="flex-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-bold outline-none"
                    />
                    <button type="submit" className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-black text-white">OK</button>
                  </form>
                )}
              </div>
            )}
            </div>
          </div>
        </div>

        {/* ================= HERO PROMOTION CAROUSEL BANNER: TỰ ĐỘNG THU NHỎ VỀ PHÍA TRÊN KHI LƯỚT XUỐNG ================= */}
        <div inert={isScrolled} aria-hidden={isScrolled} className={`customer-collapse ${isScrolled ? 'is-collapsed' : ''}`}>
          <div className="customer-collapse__inner px-3 pt-3 pb-1 bg-gradient-to-b from-orange-50/70 to-white">
          <div className="relative rounded-3xl overflow-hidden shadow-lg shadow-orange-500/10 border border-orange-100 transition-all">
            {/* Slide Content */}
            <div
              key={bannerIndex}
              className={`motion-slide-in p-4 text-white bg-gradient-to-r ${HERO_BANNERS[bannerIndex].bgGradient} relative overflow-hidden flex flex-col justify-between min-h-[142px] cursor-pointer`}
              onPointerDown={handleBannerPointerDown}
              onPointerUp={handleBannerPointerUp}
              onPointerCancel={() => { bannerPointerStartRef.current = null; }}
              style={{ touchAction: 'pan-y' }}
              onClick={() => handleBannerAction(HERO_BANNERS[bannerIndex])}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12 pointer-events-none" />
              <div className="absolute -right-2 -bottom-2 text-6xl opacity-20 pointer-events-none select-none">
                {HERO_BANNERS[bannerIndex].icon}
              </div>

              {/* Top Tag & Badge */}
              <div className="flex items-center justify-between z-10">
                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm ${HERO_BANNERS[bannerIndex].tagColor}`}>
                  {HERO_BANNERS[bannerIndex].tag}
                </span>
                <span className="text-[10px] font-black bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/30 text-white flex items-center gap-1">
                  <span>{HERO_BANNERS[bannerIndex].icon}</span>
                  <span>{HERO_BANNERS[bannerIndex].badge}</span>
                </span>
              </div>

              {/* Middle Title & Subtitle */}
              <div className="my-2 z-10">
                <h3 className="font-black text-base leading-snug drop-shadow-sm flex items-center gap-1.5">
                  {HERO_BANNERS[bannerIndex].title}
                </h3>
                <p className="text-white/95 text-[11px] mt-0.5 font-medium line-clamp-1">
                  {HERO_BANNERS[bannerIndex].subtitle}
                </p>
              </div>

              {/* Bottom CTA Button & Carousel Dots */}
              <div className="flex items-center justify-between z-10 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleBannerAction(HERO_BANNERS[bannerIndex]);
                  }}
                  className="bg-white hover:bg-orange-50 text-gray-900 text-xs font-black px-3.5 py-1.5 rounded-xl shadow-md btn-press transition-all flex items-center gap-1 hover:scale-105"
                >
                  <span>{HERO_BANNERS[bannerIndex].actionText}</span>
                  <span className="text-orange-600 font-bold">›</span>
                </button>

                {/* Dots */}
                <div className="flex items-center gap-1.5 bg-black/25 backdrop-blur-md px-2.5 py-1 rounded-full">
                  {HERO_BANNERS.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setBannerPaused(true);
                        setBannerIndex(idx);
                      }}
                      className={`h-1.5 w-5 rounded-full transition-transform duration-200 ${
                        bannerIndex === idx ? 'scale-x-100 bg-white' : 'scale-x-[0.3] bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* Quick Discovery Pills: Tự động thu gọn khi cuộn xuống */}
        <div inert={isScrolled} aria-hidden={isScrolled} className={`customer-collapse ${isScrolled ? 'is-collapsed' : ''}`}>
          <div className="customer-collapse__inner px-3 pb-2 pt-1 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setShowAI(true)}
            className="flex items-center gap-1 bg-[var(--brand-soft)] border border-orange-200 text-[#8A3100] px-2.5 py-1.5 rounded-xl text-sm font-bold shadow-sm whitespace-nowrap btn-press transition-all flex-shrink-0"
          >
            <Sparkles className="w-3 h-3 text-yellow-300" />
            <span>{t(lang, 'aiCombo')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSpin(true)}
            className="flex items-center gap-1 bg-[var(--brand-soft)] border border-orange-200 text-[#8A3100] px-2.5 py-1.5 rounded-xl text-sm font-bold shadow-sm whitespace-nowrap btn-press transition-all flex-shrink-0"
          >
            <span>🎡</span>
            <span>{t(lang, 'spinWheel')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText?.('VIP20');
              setAppliedDiscount({ code: 'VIP20', label: 'Mã VIP20 (-20%)', type: 'discount', value: 20 });
              addToast('🎉 Đã áp dụng mã VIP20 giảm 20%!', 'success');
            }}
            className="flex items-center gap-1 bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap btn-press transition-all flex-shrink-0"
          >
            <span>🏷️</span>
            <span>{t(lang, 'discountCode')} <b>VIP20</b></span>
          </button>
          </div>
        </div>

        {/* Real-time Group Notification Banner */}
        {recentGroupActivity && !isScrolled && (
          <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-3 py-1.5 text-white text-[11px] font-bold flex items-center justify-between animate-slide-down">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              <b>{recentGroupActivity.user}</b> {recentGroupActivity.action}: <i>{recentGroupActivity.item}</i>
            </span>
            <span className="text-[9px] bg-white/20 px-1.5 py-0.5 rounded">Vừa xong</span>
          </div>
        )}

        {/* Search Bar */}
        <div className={`px-4 mt-1 mb-2 ${isScrolled ? 'hidden' : ''}`}>
          <div className={`relative shadow-md rounded-2xl border ${
            darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
          }`}>
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t(lang, 'searchPlaceholder')}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className={`w-full pl-10 pr-4 py-2.5 bg-transparent rounded-2xl outline-none ${
                largeText ? 'text-sm' : 'text-xs'
              } ${darkMode ? 'text-white placeholder:text-gray-400' : 'text-gray-800'}`}
            />
          </div>
        </div>

        {/* Categories Horizontal Filter */}
        <div ref={categoryStripRef} className="px-4 pb-2 overflow-x-auto scrollbar-none category-chip-strip">
          <div className="flex gap-2" style={{ minWidth: 'max-content' }}>
            {MENU_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                data-category={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all btn-press ${
                  largeText ? 'text-sm' : 'text-xs'
                } ${
                  selectedCategory === cat.id
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-500/30'
                    : darkMode
                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <span>{cat.icon}</span> {CATEGORY_LABELS_I18N[cat.id]?.[lang] || cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Labels / Filter Badges (Bán chạy, Món chay, Cay, Không hành, Không đậu phộng, Khoảng giá) */}
        <div className={`px-4 pb-2.5 flex gap-1.5 overflow-x-auto scrollbar-none ${isScrolled ? 'hidden' : ''}`}>
          {MENU_LABELS.map(label => (
            <button
              key={label.id}
              onClick={() => setSelectedLabel(prev => prev === label.id ? null : label.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                selectedLabel === label.id
                  ? `${label.color} text-white shadow-sm`
                  : darkMode
                  ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <span>{label.icon}</span> {MENU_TAG_I18N[label.id]?.[lang] || label.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFilterNoOnion(prev => !prev)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
              filterNoOnion ? 'bg-emerald-600 text-white' : darkMode ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-600'
            }`}
          >
            🧅 {t(lang, 'noOnion')}
          </button>
          <button
            type="button"
            onClick={() => setFilterNoPeanut(prev => !prev)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
              filterNoPeanut ? 'bg-emerald-600 text-white' : darkMode ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-600'
            }`}
          >
            🥜 {t(lang, 'noPeanut')}
          </button>
          <select
            aria-label="Khoảng giá"
            value={priceRange}
            onChange={e => setPriceRange(e.target.value)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold outline-none ${
              priceRange !== 'all'
                ? 'bg-orange-500 text-white'
                : darkMode ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-700'
            }`}
          >
            <option value="all">{t(lang, 'priceAll')}</option>
            <option value="under100">{t(lang, 'priceUnder100')}</option>
            <option value="100to200">{t(lang, 'price100to200')}</option>
            <option value="over200">{t(lang, 'priceOver200')}</option>
          </select>
        </div>
      </div>

      {/* Banner trạng thái yêu cầu nhân viên đang hoạt động */}
      {activeServiceRequests.length > 0 && (
        <div className={`mx-4 mt-3 rounded-2xl border px-3.5 py-2 text-xs font-bold flex items-center justify-between gap-2 ${
          hasAcknowledgedRequest
            ? 'border-blue-200 bg-blue-50 text-blue-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}>
          <span className="truncate">
            {hasAcknowledgedRequest
              ? `✅ ${t(lang, 'staffAcknowledged')}: ${activeServiceRequests.find(r => r.status === 'acknowledged')?.label || ''}`
              : `🛎️ ${t(lang, 'waitingStaff')}: ${activeServiceRequests[0]?.label || ''}`}
          </span>
          <button type="button" onClick={() => setShowServiceModal(true)} className="text-[11px] underline flex-shrink-0">
            Chi tiết
          </button>
        </div>
      )}

      {/* ================= 2. MENU ITEMS GRID ================= */}
      <div className="flex-1 p-4 pb-32">
        {filteredItems.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <Search className="w-12 h-12 text-gray-400 mx-auto" />
            <p className="text-gray-500 font-bold text-sm">{t(lang, 'noItemsFound')}</p>
            <p className="text-xs text-gray-400">Thử đổi từ khóa không dấu (VD: "ca phe") hoặc xóa bộ lọc đang chọn.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedLabel(null);
                setFilterNoOnion(false);
                setFilterNoPeanut(false);
                setPriceRange('all');
              }}
              className="rounded-xl bg-orange-500 px-4 py-2 text-xs font-black text-white"
            >
              {t(lang, 'clearFilters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredItems.map((item, index) => {
              const isAvailable = item.available !== false && item.remainingStock !== 0;
              return (
                <div
                  key={item.id}
                  onClick={() => openItemModal(item)}
                  className={`min-w-0 rounded-2xl border overflow-hidden shadow-sm flex flex-row transition-transform cursor-pointer ${
                    darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'
                  } ${
                    isAvailable ? `card-hover ${index < 8 ? 'motion-slide-up' : ''}` : 'opacity-75'
                  }`}
                  style={index < 8 ? { animationDelay: `${index * 30}ms` } : undefined}
                >
                  <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden">
                    <MenuImage
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                    {!isAvailable && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <span className="bg-red-600 text-white text-xs font-black px-2 py-0.5 rounded-full uppercase">
                          {t(lang, 'soldOut')}
                        </span>
                      </div>
                    )}
                    {/* Calo badge */}
                    {item.calories && (
                      <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded-md font-bold">
                        {item.calories} kcal
                      </div>
                    )}
                    {/* Rating */}
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded-lg flex items-center gap-1 font-bold">
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                      {item.rating || 4.8}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 p-3 flex flex-col justify-between">
                    <div>
                      <h4 className={`font-extrabold leading-tight line-clamp-2 min-h-10 ${
                          largeText ? 'text-base' : 'text-[15px]'
                      } ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
                        {item.name}
                      </h4>
                      {(item.labels?.length > 0 || item.availableFrom || (item.remainingStock > 0 && item.remainingStock <= 5)) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {MENU_LABELS.filter(label => item.labels?.includes(label.id)).slice(0, 2).map(label => (
                            <span key={label.id} className="ui-badge ui-badge--brand !px-2 !py-0.5">
                              {label.icon} {MENU_TAG_I18N[label.id]?.[lang] || label.name}
                            </span>
                          ))}
                          {item.availableFrom && (
                            <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                              🌙 {t(lang, 'availableFromPrefix')} {item.availableFrom}
                            </span>
                          )}
                          {item.remainingStock > 0 && item.remainingStock <= 5 && (
                            <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              {t(lang, 'limitedStock')} {item.remainingStock} {t(lang, 'portionUnit')}
                            </span>
                          )}
                        </div>
                      )}
                      <p className={`line-clamp-2 mt-1 ${
                        largeText ? 'text-base' : 'text-[15px]'
                      } ${darkMode ? 'text-gray-400' : 'text-gray-400'}`}>
                        {item.description}
                      </p>
                      {/* Nhãn cảnh báo dị ứng trên thẻ món */}
                      {item.allergens?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {item.allergens.map(al => {
                            const meta = ALLERGEN_LABELS_I18N[al];
                            if (!meta) return null;
                            return (
                              <span
                                key={al}
                                title={`${t(lang, 'allergenWarning')}: ${meta[lang] || meta.vi}`}
                                className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                                  darkMode ? 'bg-red-900/50 text-red-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {meta.icon} {meta[lang] || meta.vi}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className={`flex items-center justify-between mt-2.5 pt-2 border-t ${darkMode ? 'border-gray-800' : 'border-gray-50'}`}>
                      <div>
                        <span className={`price-vnd font-black text-[#8A3100] ${largeText ? 'text-lg' : 'text-base'}`}>
                          {formatPrice(item.price)}
                        </span>
                        <span className="block text-[10px] text-gray-400">
                          {settings.priceIncludesVat ? t(lang, 'vatIncludedNote') : t(lang, 'vatExcludedNote')}
                        </span>
                      </div>
                      {!isAvailable ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            subscribeRestockAlert(item);
                          }}
                          className="rounded-xl border border-orange-200 bg-orange-50 px-2.5 py-2 text-[11px] font-black text-orange-800"
                        >
                          🔔 Báo khi có lại
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openItemModal(item);
                          }}
                          className="h-11 w-11 min-w-[44px] flex-none rounded-full bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] flex items-center justify-center font-bold text-xl shadow-sm btn-press"
                        >
                          +
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= 3. BOTTOM FLOATING CART & BILL BAR ================= */}
      <div className="fixed left-1/2 -translate-x-1/2 z-30 w-full px-3 max-w-md" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}>
        <div className="bg-white rounded-full p-2 shadow-lg flex items-center justify-between gap-1.5 border border-[var(--border)]">
          <button
            onClick={() => setShowBillModal(true)}
            className="min-h-11 flex items-center gap-1 bg-white hover:bg-[var(--bg)] border border-[var(--border)] text-[var(--text)] px-2.5 rounded-xl text-sm font-bold transition-all btn-press"
            title={t(lang, 'billBtn')}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{t(lang, 'billBtn')}</span>
          </button>

          <button
            onClick={() => setShowTrackingModal(true)}
            className="min-h-11 flex items-center gap-1 bg-white hover:bg-[var(--bg)] border border-[var(--border)] text-[var(--text)] px-2.5 rounded-xl text-sm font-bold transition-all btn-press"
            title={t(lang, 'tracking')}
          >
            <Clock className="w-3.5 h-3.5 text-orange-400" />
            <span>{t(lang, 'tracking')}</span>
            {sentOrdersCount > 0 && (
              <span className="bg-[var(--brand-soft)] text-[#8A3100] text-xs px-1.5 rounded-full font-bold">{sentOrdersCount}</span>
            )}
          </button>

          {cartCount > 0 && <button
            key={cartCount}
            onClick={() => setShowCart(true)}
            className="min-h-11 flex items-center gap-2 bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] px-3 rounded-full btn-press shadow-sm flex-1 justify-between motion-bump"
            aria-label={`${t(lang, 'viewCart')}: ${formatPrice(cartTotal)}`}
          >
            <div className="flex items-center gap-1.5">
              <div className="bg-white text-[#8A3100] w-6 h-6 rounded-full flex items-center justify-center font-black text-xs">
                <span key={cartCount} className="motion-bump">{cartCount}</span>
              </div>
              <span className="font-bold text-sm">{t(lang, 'viewCart')}</span>
            </div>
            <span className="font-bold text-sm tracking-wide tabular-nums">{formatPrice(displayedCartTotal)} ›</span>
          </button>}
        </div>
      </div>

      {/* ================= MODALS ================= */}
      {/* 1. Item Customization Modal */}
      {selectedItem && (
        <ItemModal
          key={selectedItem.id}
          item={selectedItem}
          allItems={itemsPool}
          kitchenHistory={kitchenHistory}
          settings={settings}
          isOpen={itemModalOpen}
          onClose={closeItemModal}
          onAdd={handleAddToCartWithUser}
          onQuickAddPaired={handleQuickAddPaired}
          onNotifyRestock={subscribeRestockAlert}
          hasRestockAlert={restockAlerts.some(a => Number(a.itemId) === Number(selectedItem.id) && Number(a.tableId) === Number(activeTable))}
          lang={lang}
          darkMode={darkMode}
          largeText={largeText}
        />
      )}

      {/* 2. Cart + Gửi bếp + Lượt gọi Modal */}
      <CustomerCartModal
        isOpen={showCart}
        onClose={() => setShowCart(false)}
        cart={cart}
        sentOrders={currentTableData?.currentOrder || []}
        takeawayOrders={takeawayOrders}
        orderMode={orderMode}
        deliveryInfo={deliveryInfo}
        onChangeDeliveryInfo={setDeliveryInfo}
        tableName={currentTableInfo?.name || `Bàn ${activeTable}`}
        onUpdateCartItem={updateCartItem}
        onClearCart={clearCart}
        onSubmitOrder={payload => {
          const currentAccess = validateTableAccess(routeTableId, routeToken);
          const codeAccess = manualTableAccess && manualSession && new Date(manualSession.expiresAt).getTime() > Date.now();
          if (!currentAccess.valid && !codeAccess) {
            throw new Error(currentAccess.reason || 'Phiên bàn đã kết thúc. Vui lòng gọi nhân viên.');
          }
          if (!canSubmitOrder && orderMode === 'dinein') {
            throw new Error(`${t(lang, 'hostOnlyNotice')} (${tableHostMember?.name || 'Chủ bàn'}).`);
          }
          return api.createOrder(payload);
        }}
        onRefreshCartPrice={refreshCartPrice}
        currentMenuItems={menuItems}
        promotions={promotions}
        settings={settings}
        canSubmitOrder={canSubmitOrder}
        tableHostName={tableHostMember?.name || 'Chủ bàn'}
        onOpenTracking={() => setShowTrackingModal(true)}
        onNotify={addToast}
        lang={lang}
        darkMode={darkMode}
        largeText={largeText}
      />

      {/* 3. Hóa đơn tạm tính & Thanh toán từ điện thoại */}
      <CustomerBillModal
        isOpen={showBillModal}
        onClose={() => setShowBillModal(false)}
        table={currentTableData}
        cart={cart}
        appliedDiscount={appliedDiscount}
        activeMember={activeMember}
        settings={settings}
        companyInvoice={tableInvoiceInfos[activeSessionId || String(activeTable)] || {}}
        onSaveCompanyInvoice={(info) => {
          setTableInvoiceInfo(activeSessionId || String(activeTable), info);
          addToast('🧾 Đã lưu thông tin xuất hóa đơn công ty!', 'success');
        }}
        onLookupMember={(phone) => {
          const found = lookupMember(phone);
          if (found && activeSessionId) setTableMemberPhone(activeSessionId, found.phone);
          return found;
        }}
        onClearDiscount={() => setAppliedDiscount(null)}
        onRequestCashier={() => requestAttention(activeTable, 'payment', { serviceKey: 'payment_request', label: 'Khách yêu cầu thanh toán tại bàn' })}
        onOpenVietQR={(amt) => {
          setVietQrAmount(amt);
          setShowVietQR(true);
        }}
        onOpenBillSplitter={() => setShowBillSplitter(true)}
        onOpenMember={() => setShowMemberModal(true)}
        lang={lang}
        darkMode={darkMode}
        largeText={largeText}
      />

      {/* 4. Chia hóa đơn nhóm & Tích điểm */}
      {showBillSplitter && (
        <BillSplitter
          table={currentTableData}
          mode="customer"
          groupMembers={sessionMembers.map((m, idx) => ({ id: `m${idx}`, name: m.name }))}
          onClose={() => setShowBillSplitter(false)}
          onApplyDiscount={(pct) => {
            setAppliedDiscount({ code: 'LOYALTY', label: `Thành viên (-${pct}%)`, type: 'discount', value: pct });
          }}
        />
      )}

      {/* 5. Trang Thành viên & Kho Voucher */}
      <CustomerMemberModal
        isOpen={showMemberModal}
        onClose={() => setShowMemberModal(false)}
        activeMember={activeMember}
        onLookupMember={(phone) => {
          const found = lookupMember(phone);
          if (found && activeSessionId) setTableMemberPhone(activeSessionId, found.phone);
          return found;
        }}
        onRegisterMember={(payload) => {
          const created = registerMember(payload);
          if (created && activeSessionId) setTableMemberPhone(activeSessionId, created.phone);
          return created;
        }}
        wonVouchers={wonVouchers}
        appliedDiscount={appliedDiscount}
        onApplyVoucher={(v) => {
          setAppliedDiscount(v);
          addToast(`🎁 Đã áp dụng ưu đãi: ${v.label}!`, 'success');
        }}
        darkMode={darkMode}
        largeText={largeText}
      />

      {/* 6. Đánh giá & Góp ý riêng tư sau bữa ăn */}
      <CustomerReviewModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        tableName={currentTableInfo?.name || `Bàn ${activeTable}`}
        orderedItems={currentTableData?.currentOrder || []}
        googleMapsUrl={restaurantInfo?.googleMapsUrl || ''}
        onSubmitReview={submitPrivateReview}
        darkMode={darkMode}
        largeText={largeText}
      />

      {/* 7. Service Call Modal */}
      <ServiceCallModal
        isOpen={showServiceModal}
        onClose={() => setShowServiceModal(false)}
        tableId={activeTable}
        serviceRequests={serviceRequests}
        onCallService={handleQuickService}
        lang={lang}
      />

      {/* 8. Order Tracking Modal */}
      <OrderTrackingModal
        isOpen={showTrackingModal}
        onClose={() => setShowTrackingModal(false)}
        orders={currentTableData?.currentOrder}
        tableNumber={activeTable}
        menuItems={menuItems}
        kitchenHistory={kitchenHistory}
        cancelMinutes={settings.customerCancelMinutes ?? 2}
        onSelfCancelItem={(orderId, itemId) => cancelCustomerOrderItem(activeTable, orderId, itemId)}
        onRequestCancelWithStaff={(item) => {
          requestAttention(activeTable, 'waiter', {
            serviceKey: `cancel_${item.id || item.name}`,
            label: `Khách gọi nhân viên hỗ trợ hủy món: ${item.name}`,
          });
        }}
        lang={lang}
        darkMode={darkMode}
      />

      {/* 9. VietQR Payment Modal (Khách chỉ báo thu ngân đối soát, không tự chốt đã thanh toán) */}
      <VietQRPaymentModal
        isOpen={showVietQR}
        tableNumber={activeTable}
        orderId={`HD-${String(activeSessionId || activeTable).slice(-4).toUpperCase()}`}
        amount={vietQrAmount ?? currentTableData?.totalAmount ?? cartTotal ?? 150000}
        mode="customer"
        allowTip
        onNotifyTransfer={(info) => {
          requestPaymentVerification({
            tableId: activeTable,
            amount: info.amount,
            tipAmount: info.tipAmount,
            transferContent: info.transferContent,
          });
        }}
        onClose={() => {
          setShowVietQR(false);
          setVietQrAmount(null);
        }}
      />

      {/* 10. AI Recommender Modal */}
      {showAI && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40 text-white">Đang tải gợi ý món…</div>}>
          <AIRecommender
            isOpen={showAI}
            menuItems={itemsPool}
            onClose={() => setShowAI(false)}
            onAddCombo={(comboItems) => {
              comboItems.forEach(it => addToCart({ ...it, added_by: currentUser }));
              setShowAI(false);
              addToast(`🎉 Đã thêm trọn combo ${comboItems.length} món gợi ý vào giỏ hàng!`, 'success');
            }}
          />
        </Suspense>
      )}

      {/* 11. Spin Wheel Modal */}
      {showSpin && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40 text-white">Đang tải vòng quay…</div>}>
          <SpinWheel
            alreadySpun={Boolean(spinRecords[activeSessionId || `table-${activeTable}`])}
            lockedPrize={spinRecords[activeSessionId || `table-${activeTable}`]?.prize || null}
            onClose={() => setShowSpin(false)}
            onWin={(prize) => {
              const res = spinForSession(activeSessionId, prize);
              if (res.voucher) {
                setAppliedDiscount(res.voucher);
                addToast(`🎁 Chúc mừng bạn đã trúng: ${prize.label}! Đã lưu vào Ví Voucher & tự áp dụng.`, 'success');
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default QROrderView;
