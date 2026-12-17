import React, { useState, useMemo, useEffect } from 'react';
import {
  Search, ShoppingCart, Bell, CreditCard, Star, Plus, Minus, X, ChevronUp,
  Clock, CheckCircle, ChefHat, Utensils, Shield, QrCode, Users, Sparkles,
  Flame, Leaf, Coffee, Wine, RefreshCw, MessageSquare, AlertCircle, Droplets,
  IceCream, FileText, Check, ChevronLeft, ChevronRight, Gift, Tag, Zap,
  Receipt, Crown, Moon, Sun, Globe, ShoppingBag, Bike
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { MENU_CATEGORIES, MENU_LABELS, formatPrice } from '../data/mockData';
import { LANGUAGES, CATEGORY_LABELS_I18N, MENU_TAG_I18N, ALLERGEN_LABELS_I18N, t } from '../data/i18n';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import { AIRecommender } from '../components/AIRecommender';
import { SpinWheel } from '../components/SpinWheel';
import CustomerCartModal from '../components/CustomerCartModal';
import CustomerBillModal from '../components/CustomerBillModal';
import CustomerMemberModal from '../components/CustomerMemberModal';
import CustomerReviewModal from '../components/CustomerReviewModal';
import BillSplitter from '../components/BillSplitter';

// Mock Token Bàn ăn bảo mật (tránh sửa URL gian lận)
const TABLE_TOKENS = {
  'TOKEN-TBL01-FL01': { id: 1, name: 'Bàn 01', floor: 'Tầng 1', area: 'Trong nhà', capacity: 2 },
  'TOKEN-TBL02-FL01': { id: 2, name: 'Bàn 02', floor: 'Tầng 1', area: 'Trong nhà', capacity: 4 },
  'TOKEN-TBL03-FL01': { id: 3, name: 'Bàn 03', floor: 'Tầng 1', area: 'Trong nhà', capacity: 4 },
  'TOKEN-TBL05-FL02': { id: 5, name: 'Bàn 05 (VIP)', floor: 'Tầng 2', area: 'Phòng VIP', capacity: 8 },
  'TOKEN-TBL07-GRD':  { id: 7, name: 'Bàn 07', floor: 'Sân vườn', area: 'Ngoài trời', capacity: 4 },
  'TOKEN-TBL08-GRD':  { id: 8, name: 'Bàn 08', floor: 'Sân vườn', area: 'Ngoài trời', capacity: 4 },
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
    bgGradient: 'from-orange-600 via-red-600 to-rose-600',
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
    bgGradient: 'from-indigo-600 via-purple-600 to-pink-600',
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
    bgGradient: 'from-amber-500 via-orange-500 to-red-500',
    actionText: 'Quay thưởng',
    type: 'spin',
  },
];

// ============= ITEM CUSTOMIZATION MODAL (MODIFIERS / TOPPINGS / ALLERGENS) =============
const ItemModal = ({ item, onClose, onAdd, lang = 'vi', darkMode = false, largeText = false }) => {
  const [selectedSize, setSelectedSize] = useState(item.sizes?.[0] || 'Vừa (M)');
  const [selectedToppings, setSelectedToppings] = useState([]);
  const [sugarLevel, setSugarLevel] = useState('100%');
  const [iceLevel, setIceLevel] = useState('100% (Bình thường)');
  const [spiceLevel, setSpiceLevel] = useState('Cay vừa');
  const [note, setNote] = useState('');
  const [quantity, setQuantity] = useState(1);

  const isDrink = item.category === 'drinks';
  const isSpicy = item.labels?.includes('spicy') || item.category === 'hotpot';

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
    <div className="fixed inset-0 z-50 flex items-end justify-center modal-overlay" onClick={onClose}>
      <div
        className={`w-full max-w-md rounded-t-3xl animate-slide-up overflow-hidden shadow-2xl ${darkMode ? 'bg-gray-900 text-gray-100' : 'bg-white text-gray-900'}`}
        style={{ maxHeight: '92vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Item image */}
        <div className="relative h-48 overflow-hidden">
          <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-all"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-4 right-4">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] bg-orange-500 text-white font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                {CATEGORY_LABELS_I18N[item.category]?.[lang] || item.category?.toUpperCase()}
              </span>
              {item.calories && (
                <span className="text-[10px] bg-black/60 text-amber-300 font-bold px-2 py-0.5 rounded-full">
                  🔥 {item.calories} kcal
                </span>
              )}
            </div>
            <h2 className="text-white font-black text-xl leading-tight mt-1">{item.name}</h2>
            <p className="text-white/80 text-xs mt-0.5 line-clamp-1">{item.description}</p>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-4" style={{ maxHeight: 'calc(92vh - 200px)' }}>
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
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-gray-200 text-xs focus:border-orange-500 outline-none"
            />
          </div>

          {/* Quantity & Add button */}
          <div className="flex items-center gap-3 pt-2">
            <div className="flex items-center gap-2 bg-gray-100 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setQuantity(q => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center font-black btn-press"
              >
                <Minus className="w-3.5 h-3.5 text-gray-700" />
              </button>
              <span className="w-7 text-center font-black text-gray-900 text-sm">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity(q => q + 1)}
                className="w-8 h-8 rounded-lg bg-orange-500 shadow-sm flex items-center justify-center text-white font-black btn-press"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              className="flex-1 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white py-3.5 rounded-xl font-black text-xs transition-all btn-press shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Thêm vào giỏ · {formatPrice(totalPrice)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============= SERVICE CALL MODAL (NÚT GỌI PHỤC VỤ NHANH) =============
const ServiceCallModal = ({ isOpen, onClose, onCallService }) => {
  if (!isOpen) return null;

  const quickActions = [
    { id: 'water', label: 'Xin tiếp nước lọc', icon: <Droplets className="w-5 h-5 text-blue-500" />, desc: 'Bình nước mát lạnh miễn phí' },
    { id: 'ice', label: 'Xin thêm xô đá', icon: <IceCream className="w-5 h-5 text-cyan-500" />, desc: 'Đá bi tinh khiết' },
    { id: 'napkin', label: 'Xin khăn lạnh / Giấy ăn', icon: <FileText className="w-5 h-5 text-amber-500" />, desc: 'Giấy lụa mềm & khăn thơm' },
    { id: 'utensils', label: 'Đổi chén / dĩa / muỗng nĩa', icon: <Utensils className="w-5 h-5 text-emerald-500" />, desc: 'Bộ đồ ăn sạch khử khuẩn' },
    { id: 'check', label: 'Yêu cầu kiểm đồ / kiểm món', icon: <CheckCircle className="w-5 h-5 text-purple-500" />, desc: 'Đối chiếu các món đã ra' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl animate-scale-up" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-sm text-gray-900">Gọi Nhân Viên Nhanh</h3>
              <p className="text-[11px] text-gray-400">Chọn yêu cầu để phục vụ tức thì</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 mb-4">
          {quickActions.map(act => (
            <button
              key={act.id}
              type="button"
              onClick={() => onCallService(act.label)}
              className="w-full flex items-center gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-orange-50 border border-gray-100 hover:border-orange-200 transition-all text-left btn-press group"
            >
              <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                {act.icon}
              </div>
              <div className="flex-1">
                <p className="font-extrabold text-xs text-gray-800 group-hover:text-orange-600">{act.label}</p>
                <p className="text-[10px] text-gray-400">{act.desc}</p>
              </div>
              <span className="text-gray-300 group-hover:text-orange-500 font-bold text-sm">›</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => onCallService('Gặp nhân viên trực tiếp')}
          className="w-full bg-gray-900 hover:bg-black text-white font-extrabold py-3 rounded-xl text-xs btn-press"
        >
          🙋 Gọi nhân viên đến bàn ngay
        </button>
      </div>
    </div>
  );
};

// ============= ORDER TRACKING MODAL (TIẾN ĐỘ 3 BƯỚC & LƯỢT GỌI) =============
const OrderTrackingModal = ({ isOpen, onClose, orders, tableNumber, darkMode = false }) => {
  if (!isOpen) return null;

  const statusMeta = {
    pending: { label: '⏳ Chờ bếp', cls: 'bg-amber-100 text-amber-800' },
    cooking: { label: '🔥 Đang chế biến', cls: 'bg-orange-100 text-orange-800' },
    ready: { label: '✅ Sẵn sàng bưng', cls: 'bg-emerald-100 text-emerald-800' },
    served: { label: '🍽️ Đã lên bàn', cls: 'bg-blue-100 text-blue-800' },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className={`rounded-3xl p-5 max-w-md w-full shadow-2xl animate-scale-up ${darkMode ? 'bg-gray-900 text-gray-100' : 'bg-white text-gray-900'}`} onClick={e => e.stopPropagation()}>
        <div className={`flex items-center justify-between border-b pb-3 mb-3 ${darkMode ? 'border-gray-800' : 'border-gray-100'}`}>
          <div>
            <h3 className="font-black text-sm flex items-center gap-1.5">
              <span>📋</span> Tiến Độ Món Ăn Bàn {String(tableNumber).padStart(2, '0')}
            </h3>
            <p className="text-[11px] text-gray-400">Cập nhật trực tiếp từ nhà bếp</p>
          </div>
          <button onClick={onClose} className={`w-7 h-7 rounded-full flex items-center justify-center ${darkMode ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-500'}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Progress Header */}
        <div className={`border rounded-2xl p-3 mb-4 ${darkMode ? 'bg-orange-950/30 border-orange-800/40' : 'bg-orange-50 border-orange-100'}`}>
          <div className="flex items-center justify-between text-center relative">
            <div className="flex-1 flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow">✓</div>
              <span className="text-[10px] font-bold mt-1">1. Đã nhận</span>
            </div>
            <div className="w-8 h-0.5 bg-orange-300"></div>
            <div className="flex-1 flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-xs shadow animate-pulse">🍳</div>
              <span className="text-[10px] font-bold text-orange-500 mt-1">2. Đang nấu</span>
            </div>
            <div className="w-8 h-0.5 bg-gray-300"></div>
            <div className="flex-1 flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center font-bold text-xs">🍽️</div>
              <span className="text-[10px] font-bold text-gray-400 mt-1">3. Lên món</span>
            </div>
          </div>
        </div>

        {/* List of ordered items */}
        <div className="space-y-2.5 max-h-60 overflow-y-auto mb-4 pr-1">
          {(!orders || orders.length === 0) ? (
            <div className="text-center py-8 text-xs text-gray-400">Chưa có món nào được đặt tại bàn này.</div>
          ) : (
            orders.map((it, idx) => {
              const st = statusMeta[it.status] || statusMeta.cooking;
              const toppingCost = (it.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
              return (
                <div key={idx} className={`flex items-center justify-between p-2.5 rounded-2xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-100'}`}>
                  <div className="flex-1 pr-2">
                    <p className="font-extrabold text-xs">
                      {it.name} x {it.quantity}{' '}
                      {it.round && <span className="text-[10px] text-orange-500 font-bold">(Lượt #{it.round})</span>}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      {it.size} · {it.addedBy || it.added_by ? `👤 ${it.addedBy || it.added_by}` : 'Bạn'}
                      {it.note ? ` · 📝 ${it.note}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${st.cls}`}>
                      {st.label}
                    </span>
                    <p className="text-[11px] font-bold text-orange-500 mt-1">{formatPrice((it.price + toppingCost) * it.quantity)}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button onClick={onClose} className="w-full bg-gray-900 text-white font-extrabold py-3 rounded-xl text-xs btn-press">
          Đóng cửa sổ
        </button>
      </div>
    </div>
  );
};

// ============= MAIN COMPONENT PHÂN HỆ KHÁCH HÀNG =============
const QROrderView = () => {
  const {
    cart,
    activeTable,
    setActiveTable,
    requestAttention,
    tables,
    menuItems,
    addToast,
    addToCart,
    updateCartItem,
    clearCart,
    submitOrder,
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
  } = useRestaurant();

  const { lang, darkMode, largeText } = customerPrefs || { lang: 'vi', darkMode: false, largeText: false };

  // 1. Định danh bàn qua QR Token hoặc URL ?table=
  const [qrToken, setQrToken] = useState('TOKEN-TBL05-FL02');
  const [currentTableInfo, setCurrentTableInfo] = useState(TABLE_TOKENS['TOKEN-TBL05-FL02']);
  const [orderMode, setOrderMode] = useState('dinein'); // 'dinein' | 'takeaway' | 'delivery'
  const [deliveryInfo, setDeliveryInfo] = useState({ name: '', phone: '', address: '', pickupTime: 'Ngay khi xong (15-20p)' });

  // 2. Collaborative Group Ordering State
  const [currentUser, setCurrentUser] = useState('Bạn');
  const [tableMembers, setTableMembers] = useState([
    { name: 'Bạn', avatar: '👤', color: 'bg-orange-500' },
    { name: 'Minh', avatar: '👨', color: 'bg-blue-500' },
    { name: 'Lan', avatar: '👩', color: 'bg-pink-500' },
  ]);
  const [recentGroupActivity, setRecentGroupActivity] = useState(null);

  // 3. Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLabel, setSelectedLabel] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);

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
  const [isScrolled, setIsScrolled] = useState(false);

  // Đồng bộ tham số ?table= từ QR Code trên URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tblParam = Number(params.get('table'));
    if (tblParam >= 1 && tblParam <= 12) {
      setActiveTable(tblParam);
      const found = tables.find(tb => tb.id === tblParam);
      if (found) {
        setCurrentTableInfo({
          id: found.id,
          name: found.name,
          floor: found.area === 'vip' ? 'Tầng 2' : 'Tầng 1',
          area: found.area === 'vip' ? 'Phòng VIP' : found.area === 'garden' ? 'Sân vườn' : 'Trong nhà',
          capacity: found.capacity,
        });
      }
    }
  }, []);

  // Lắng nghe sự kiện cuộn trang để tự động thu nhỏ banner phía trên
  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY || document.documentElement.scrollTop;
      setIsScrolled(scrollPos > 35);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Auto-play banner carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setBannerIndex(prev => (prev + 1) % HERO_BANNERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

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

  // Đồng bộ số bàn từ token nếu chưa set qua URL
  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('table')) return;
    if (TABLE_TOKENS[qrToken]) {
      const info = TABLE_TOKENS[qrToken];
      setCurrentTableInfo(info);
      setActiveTable(info.id);
    }
  }, [qrToken]);

  // Giả lập Real-time Collaborative Cart (Bạn cùng bàn vừa thêm món)
  useEffect(() => {
    const timer = setTimeout(() => {
      setRecentGroupActivity({
        user: 'Minh',
        item: 'Bò Bít Tết Sốt Tiêu Đen',
        action: 'vừa thêm vào giỏ chung'
      });
      setTimeout(() => setRecentGroupActivity(null), 5000);
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  const itemsPool = menuItems;

  const filteredItems = useMemo(() => {
    return itemsPool.filter(item => {
      const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          item.description?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const matchLabel = !selectedLabel || item.labels?.includes(selectedLabel);
      return matchSearch && matchCategory && matchLabel;
    });
  }, [itemsPool, searchQuery, selectedCategory, selectedLabel]);

  // Xử lý gọi phục vụ nhanh
  const handleQuickService = (serviceName) => {
    requestAttention(activeTable, 'waiter');
    setShowServiceModal(false);
    addToast(`🛎️ Đã gửi yêu cầu: "${serviceName}"! Nhân viên phục vụ đến ngay.`, 'success');
  };

  const handleAddToCartWithUser = (itemData) => {
    addToCart({ ...itemData, added_by: currentUser });
    setSelectedItem(null);
    addToast(`✅ Đã thêm ${itemData.name} vào giỏ (${currentUser} chọn)!`, 'success');
  };

  const currentTableData = tables.find(t => t.id === activeTable);
  const sentOrdersCount = (currentTableData?.currentOrder || []).length;

  return (
    <div className={`max-w-md mx-auto min-h-screen flex flex-col relative shadow-xl border transition-colors duration-300 ${
      darkMode ? 'bg-gray-950 text-gray-100 border-gray-800' : 'bg-white text-gray-900 border-gray-100'
    }`}>
      {/* ================= 1. HEADER & QR TOKEN IDENTITY (TỰ ĐỘNG THU NHỎ KHI LƯỚT XUỐNG) ================= */}
      <div className={`sticky top-0 z-30 border-b shadow-sm transition-all duration-300 ${
        darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'
      }`}>
        {/* Thanh Tiện ích: Ngôn ngữ (VI/EN/KO/ZH), Chế độ Tối, Cỡ chữ lớn, Thành viên, Đánh giá */}
        <div className={`px-3 py-1.5 border-b flex items-center justify-between gap-1 text-[10px] transition-all ${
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
        <div className={`bg-gradient-to-r from-orange-500 via-amber-500 to-red-500 text-white transition-all duration-300 ${
          isScrolled ? 'px-3 py-1.5 shadow-sm' : 'px-4 pt-3 pb-3'
        }`}>
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-xl">🍴</span>
                <h1 className={`text-white font-black tracking-wide leading-tight truncate ${
                  isScrolled ? 'text-xs' : largeText ? 'text-lg' : 'text-sm sm:text-base'
                }`}>
                  VỊ NGON RESTAURANT
                </h1>
              </div>

              {/* Định danh bàn bảo mật hoặc Mang về / Giao hàng */}
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 bg-white/20 backdrop-blur-md text-white text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-full border border-white/30 truncate">
                  <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-300 flex-shrink-0" />
                  <span>
                    {orderMode === 'dinein'
                      ? `${currentTableInfo?.name} · ${currentTableInfo?.floor}`
                      : orderMode === 'takeaway'
                      ? `🛍️ ${t(lang, 'modeTakeaway')}`
                      : `🛵 ${t(lang, 'modeDelivery')}`}
                  </span>
                </span>
                {!isScrolled && orderMode === 'dinein' && (
                  <span className="text-[10px] text-orange-100 truncate hidden xs:inline">
                    ({currentTableInfo?.area})
                  </span>
                )}
              </div>
            </div>

            {/* Header Action Buttons: Tinh gọn khi lướt */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                onClick={() => setShowServiceModal(true)}
                className={`bg-white/20 hover:bg-white/30 text-white rounded-xl transition-all btn-press flex items-center justify-center gap-1 shadow-sm ${
                  isScrolled ? 'px-2 py-1 text-[10px] font-bold' : 'p-2 sm:p-2.5 flex-col'
                }`}
                title={t(lang, 'callWaiter')}
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold leading-none">{t(lang, 'callWaiter')}</span>
              </button>
              <button
                onClick={() => setShowBillModal(true)}
                className={`bg-white/20 hover:bg-white/30 text-white rounded-xl transition-all btn-press flex items-center justify-center gap-1 shadow-sm ${
                  isScrolled ? 'px-2 py-1 text-[10px] font-bold' : 'p-2 sm:p-2.5 flex-col'
                }`}
                title={t(lang, 'payBill')}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold leading-none">{t(lang, 'payBill')}</span>
              </button>
            </div>
          </div>

          {/* Chọn Hình thức: Tại bàn / Mang về / Giao hàng & Nhóm gọi món (Tự thu gọn khi lướt) */}
          <div className={`transition-all duration-300 ease-in-out overflow-hidden ${
            isScrolled ? 'max-h-0 opacity-0 mt-0 py-0' : 'max-h-40 opacity-100 mt-2.5 space-y-2'
          }`}>
            {/* Chuyển luồng Tại bàn / Mang về / Giao hàng */}
            <div className="grid grid-cols-3 gap-1 bg-black/20 p-1 rounded-xl">
              {[
                { id: 'dinein', label: t(lang, 'modeDineIn'), icon: '🍽️' },
                { id: 'takeaway', label: t(lang, 'modeTakeaway'), icon: '🛍️' },
                { id: 'delivery', label: t(lang, 'modeDelivery'), icon: '🛵' },
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOrderMode(m.id)}
                  className={`py-1 rounded-lg text-[11px] font-black transition-all flex items-center justify-center gap-1 ${
                    orderMode === m.id ? 'bg-white text-orange-600 shadow' : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            {orderMode === 'dinein' && (
              <div className="bg-black/20 backdrop-blur-md rounded-2xl p-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Users className="w-3.5 h-3.5 text-orange-200 flex-shrink-0" />
                  <span className="text-orange-100 text-[11px] font-medium flex-shrink-0">{t(lang, 'youAre')}</span>
                  <div className="flex gap-1 overflow-x-auto scrollbar-none">
                    {tableMembers.map(m => (
                      <button
                        key={m.name}
                        type="button"
                        onClick={() => setCurrentUser(m.name)}
                        className={`px-2 py-0.5 rounded-lg font-bold text-[11px] transition-all whitespace-nowrap ${
                          currentUser === m.name ? 'bg-white text-orange-600 shadow' : 'text-white/80 hover:bg-white/10'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    const name = prompt('Nhập tên người bạn cùng bàn mới:');
                    if (name) {
                      setTableMembers(prev => [...prev, { name, avatar: '👤', color: 'bg-emerald-500' }]);
                      setCurrentUser(name);
                      addToast(`Đã thêm "${name}" vào nhóm gọi món chung!`, 'success');
                    }
                  }}
                  className="bg-white/30 hover:bg-white/40 text-white text-[10px] font-bold px-2 py-1 rounded-lg flex-shrink-0 ml-1"
                >
                  {t(lang, 'addFriend')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ================= HERO PROMOTION CAROUSEL BANNER: TỰ ĐỘNG THU NHỎ VỀ PHÍA TRÊN KHI LƯỚT XUỐNG ================= */}
        <div className={`transition-all duration-300 ease-in-out overflow-hidden ${
          isScrolled ? 'max-h-0 opacity-0 py-0 my-0' : 'max-h-72 opacity-100 px-3 pt-3 pb-1 bg-gradient-to-b from-orange-50/70 to-white'
        }`}>
          <div className="relative rounded-3xl overflow-hidden shadow-lg shadow-orange-500/10 border border-orange-100 transition-all">
            {/* Slide Content */}
            <div
              className={`p-4 text-white bg-gradient-to-r ${HERO_BANNERS[bannerIndex].bgGradient} relative overflow-hidden flex flex-col justify-between min-h-[142px] cursor-pointer`}
              onClick={() => handleBannerAction(HERO_BANNERS[bannerIndex])}
            >
              {/* Animated Light Shimmer Effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 animate-pulse pointer-events-none" />
              
              {/* Floating Background Icon */}
              <div className="absolute -right-2 -bottom-2 text-6xl opacity-20 pointer-events-none select-none animate-float">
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
                        setBannerIndex(idx);
                      }}
                      className={`h-1.5 rounded-full transition-all ${
                        bannerIndex === idx ? 'w-5 bg-white shadow' : 'w-1.5 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Discovery Pills: Tự động thu gọn khi cuộn xuống */}
        <div className={`transition-all duration-300 ease-in-out overflow-hidden ${
          isScrolled ? 'max-h-0 opacity-0 py-0' : 'max-h-16 opacity-100 px-3 pb-2 pt-1 flex items-center gap-1.5 overflow-x-auto scrollbar-none'
        }`}>
          <button
            type="button"
            onClick={() => setShowAI(true)}
            className="flex items-center gap-1 bg-gradient-to-r from-purple-500 to-indigo-600 text-white px-2.5 py-1 rounded-xl text-[11px] font-black shadow-sm whitespace-nowrap btn-press transition-all hover:brightness-110 flex-shrink-0 animate-pulse-ring"
          >
            <Sparkles className="w-3 h-3 text-yellow-300" />
            <span>{t(lang, 'aiCombo')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSpin(true)}
            className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-2.5 py-1 rounded-xl text-[11px] font-black shadow-sm whitespace-nowrap btn-press transition-all hover:brightness-110 flex-shrink-0"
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

        {/* Real-time Group Notification Banner */}
        {recentGroupActivity && (
          <div className="bg-gradient-to-r from-blue-500 to-indigo-600 px-3 py-1.5 text-white text-[11px] font-bold flex items-center justify-between animate-slide-down">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              <b>{recentGroupActivity.user}</b> {recentGroupActivity.action}: <i>{recentGroupActivity.item}</i>
            </span>
            <span className="text-[9px] bg-white/20 px-1.5 py-0.5 rounded">Vừa xong</span>
          </div>
        )}

        {/* Search Bar */}
        <div className="px-4 mt-1 mb-2">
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
        <div className="px-4 pb-2 overflow-x-auto scrollbar-none">
          <div className="flex gap-2" style={{ minWidth: 'max-content' }}>
            {MENU_CATEGORIES.map(cat => (
              <button
                key={cat.id}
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

        {/* Labels / Filter Badges (Bán chạy, Món chay, Cay) */}
        <div className="px-4 pb-2.5 flex gap-2 overflow-x-auto scrollbar-none">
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
        </div>
      </div>

      {/* ================= 2. MENU ITEMS GRID ================= */}
      <div className="flex-1 p-4 pb-32">
        {filteredItems.length === 0 ? (
          <div className="text-center py-16">
            <Search className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-400 font-bold text-sm">{t(lang, 'noItemsFound')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredItems.map(item => {
              const isAvailable = item.available !== false;
              return (
                <div
                  key={item.id}
                  onClick={() => isAvailable && setSelectedItem(item)}
                  className={`rounded-2xl border overflow-hidden shadow-sm flex flex-col justify-between transition-all ${
                    darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100'
                  } ${
                    isAvailable ? 'card-hover cursor-pointer' : 'opacity-50 grayscale cursor-not-allowed'
                  }`}
                >
                  <div className="relative h-32 overflow-hidden">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    {!isAvailable && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <span className="bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                          {t(lang, 'soldOut')}
                        </span>
                      </div>
                    )}
                    {/* Calo badge */}
                    {item.calories && (
                      <div className="absolute top-2 left-2 bg-black/60 text-amber-300 text-[9px] px-1.5 py-0.5 rounded-md font-bold">
                        {item.calories} kcal
                      </div>
                    )}
                    {/* Rating */}
                    <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded-lg flex items-center gap-1 font-bold">
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                      {item.rating || 4.8}
                    </div>
                  </div>
                  <div className="p-2.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className={`font-extrabold leading-tight line-clamp-1 ${
                        largeText ? 'text-sm' : 'text-xs'
                      } ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
                        {item.name}
                      </h4>
                      <p className={`line-clamp-2 mt-1 ${
                        largeText ? 'text-xs' : 'text-[10px]'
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
                                className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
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
                      <span className={`price-vnd font-black text-orange-500 ${largeText ? 'text-sm' : 'text-xs'}`}>
                        {formatPrice(item.price)}
                      </span>
                      <button
                        type="button"
                        disabled={!isAvailable}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isAvailable) setSelectedItem(item);
                        }}
                        className="w-7 h-7 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-orange-500/20 btn-press"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= 3. BOTTOM FLOATING CART & BILL BAR ================= */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-full px-3 max-w-md">
        <div className="bg-gray-900/95 backdrop-blur-md rounded-2xl p-2 shadow-2xl flex items-center justify-between gap-1.5 border border-white/10">
          <button
            onClick={() => setShowBillModal(true)}
            className="flex items-center gap-1 bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 px-2.5 py-2.5 rounded-xl text-[11px] font-black transition-all btn-press"
            title={t(lang, 'billBtn')}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{t(lang, 'billBtn')}</span>
          </button>

          <button
            onClick={() => setShowTrackingModal(true)}
            className="flex items-center gap-1 bg-white/10 hover:bg-white/20 text-white px-2.5 py-2.5 rounded-xl text-[11px] font-bold transition-all btn-press"
            title={t(lang, 'tracking')}
          >
            <Clock className="w-3.5 h-3.5 text-orange-400" />
            <span>{t(lang, 'tracking')}</span>
            {sentOrdersCount > 0 && (
              <span className="bg-orange-500 text-white text-[9px] px-1.5 rounded-full font-black">{sentOrdersCount}</span>
            )}
          </button>

          <button
            onClick={() => setShowCart(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white px-3 py-2.5 rounded-xl transition-all btn-press shadow-lg shadow-orange-500/30 flex-1 justify-between"
          >
            <div className="flex items-center gap-1.5">
              <div className="bg-white text-orange-600 w-5 h-5 rounded-full flex items-center justify-center font-black text-[11px]">
                {cartCount}
              </div>
              <span className="font-extrabold text-xs">{t(lang, 'viewCart')}</span>
            </div>
            <span className="font-black text-xs tracking-wide">{formatPrice(cartTotal)} ›</span>
          </button>
        </div>
      </div>

      {/* ================= MODALS ================= */}
      {/* 1. Item Customization Modal */}
      {selectedItem && (
        <ItemModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onAdd={handleAddToCartWithUser}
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
        onSubmitOrder={submitOrder}
        onOpenTracking={() => setShowTrackingModal(true)}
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
        onClearDiscount={() => setAppliedDiscount(null)}
        onRequestCashier={() => requestAttention(activeTable, 'payment')}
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
          groupMembers={tableMembers.map((m, idx) => ({ id: `m${idx}`, name: m.name }))}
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
        onLookupMember={lookupMember}
        onRegisterMember={registerMember}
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
        onSubmitReview={submitPrivateReview}
        darkMode={darkMode}
        largeText={largeText}
      />

      {/* 7. Service Call Modal */}
      <ServiceCallModal
        isOpen={showServiceModal}
        onClose={() => setShowServiceModal(false)}
        onCallService={handleQuickService}
      />

      {/* 8. Order Tracking Modal */}
      <OrderTrackingModal
        isOpen={showTrackingModal}
        onClose={() => setShowTrackingModal(false)}
        orders={currentTableData?.currentOrder}
        tableNumber={activeTable}
        darkMode={darkMode}
      />

      {/* 9. VietQR Payment Modal */}
      <VietQRPaymentModal
        isOpen={showVietQR}
        tableNumber={activeTable}
        orderId={`ORD-B${activeTable}-${Date.now().toString().slice(-4)}`}
        amount={vietQrAmount ?? currentTableData?.totalAmount ?? cartTotal ?? 150000}
        onClose={() => {
          setShowVietQR(false);
          setVietQrAmount(null);
        }}
        onSuccess={() => {
          addToast('🎉 Đã xác nhận chuyển khoản VietQR thành công! Nhân viên sẽ đến hỗ trợ ngay.', 'success');
        }}
      />

      {/* 10. AI Recommender Modal */}
      {showAI && (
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
      )}

      {/* 11. Spin Wheel Modal */}
      {showSpin && (
        <SpinWheel
          onClose={() => setShowSpin(false)}
          onWin={(prize) => {
            const vch = addWonVoucher(prize);
            if (vch) {
              setAppliedDiscount(vch);
            }
            addToast(`🎁 Chúc mừng bạn đã trúng: ${prize.label}! Đã lưu vào Trang Thành viên & tự áp dụng ưu đãi.`, 'success');
          }}
        />
      )}
    </div>
  );
};

export default QROrderView;
