import React, { useState } from 'react';
import {
  Calendar, Clock, Users, MapPin, User, Phone, MessageSquare, CheckCircle,
  ChevronRight, Star, X, Coffee, Leaf, Crown, QrCode, Shield, Utensils,
  CreditCard, AlertCircle, ArrowRight, Check, Send, Sparkles, Building
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { MENU_ITEMS, formatPrice } from '../data/mockData';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import Modal from '../components/ui/Modal';

// Danh sách các khu vực
const BOOKING_AREAS = [
  { id: 'indoor', name: 'Trong nhà máy lạnh', icon: '❄️', desc: 'Không gian ấm cúng, sang trọng' },
  { id: 'garden', name: 'Ngoài trời sân vườn', icon: '🌿', desc: 'Thoáng đãng, nhiều cây xanh' },
  { id: 'balcony', name: 'Ban công view phố', icon: '🌆', desc: 'Ngắm hoàng hôn & phố đêm lãng mạn' },
  { id: 'vip', name: 'Phòng VIP riêng tư', icon: '👑', desc: 'Cách âm hoàn hảo cho tiệc riêng' },
];

// Khung giờ dùng bữa
const TIME_SLOTS_LUNCH = ['11:00', '11:30', '12:00', '12:30', '13:00'];
const TIME_SLOTS_DINNER = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30'];

// Sơ đồ bàn theo khu vực
const TABLES_MAP = [
  { id: 1, name: 'Bàn 01', area: 'indoor', capacity: 2, shape: 'round', status: 'available' },
  { id: 2, name: 'Bàn 02', area: 'indoor', capacity: 4, shape: 'square', status: 'available' },
  { id: 3, name: 'Bàn 03', area: 'indoor', capacity: 4, shape: 'square', status: 'available' },
  { id: 4, name: 'Bàn 04', area: 'indoor', capacity: 6, shape: 'rect', status: 'available' },
  { id: 5, name: 'Bàn 05 (VIP)', area: 'vip', capacity: 8, shape: 'rect', status: 'available' },
  { id: 6, name: 'Bàn 06 (VIP)', area: 'vip', capacity: 10, shape: 'rect', status: 'available' },
  { id: 7, name: 'Bàn 07', area: 'garden', capacity: 4, shape: 'square', status: 'available' },
  { id: 8, name: 'Bàn 08', area: 'garden', capacity: 4, shape: 'square', status: 'available' },
  { id: 9, name: 'Bàn 09', area: 'garden', capacity: 6, shape: 'rect', status: 'available' },
  { id: 10, name: 'Bàn 10', area: 'balcony', capacity: 2, shape: 'round', status: 'available' },
  { id: 11, name: 'Bàn 11', area: 'balcony', capacity: 4, shape: 'square', status: 'available' },
  { id: 12, name: 'Bàn 12', area: 'balcony', capacity: 4, shape: 'square', status: 'available' },
];

const BookingView = () => {
  const { addBooking, addToast } = useRestaurant();

  // Wizard Steps: 1: Thời gian & Khách -> 2: Khu vực & Chọn bàn -> 3: Gọi món trước -> 4: Đặt cọc & Xác nhận
  const [currentStep, setCurrentStep] = useState(1);

  // Form State
  const [bookingDate, setBookingDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const [bookingTime, setBookingTime] = useState('19:00');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [selectedArea, setSelectedArea] = useState('indoor');
  const [selectedTableId, setSelectedTableId] = useState(2);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');

  // Pre-order state
  const [preOrderItems, setPreOrderItems] = useState([]);

  // Deposit & VietQR state
  const [showDepositQR, setShowDepositQR] = useState(false);
  const [depositPaid, setDepositPaid] = useState(false);

  // Success Confirmation State
  const [bookingPass, setBookingPass] = useState(null);

  const totalGuests = adults + children;
  const dateStripStart = new Date();
  dateStripStart.setHours(12, 0, 0, 0);
  const dateChoices = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(dateStripStart);
    date.setDate(date.getDate() + index);
    return {
      value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
      weekday: date.toLocaleDateString('vi-VN', { weekday: 'short' }),
      label: date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
    };
  });

  // Tính tiền cọc: Nhóm đông > 4 người hoặc Phòng VIP -> Cọc 200.000đ - 500.000đ
  const isVipOrGroup = totalGuests >= 5 || selectedArea === 'vip';
  const preOrderTotal = preOrderItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const requiredDeposit = isVipOrGroup ? (selectedArea === 'vip' ? 500000 : 200000) : (preOrderTotal > 0 ? Math.round(preOrderTotal * 0.3) : 0);
  const bookingQrUrl = bookingPass
    ? `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(bookingPass.code)}`
    : '';

  // Toggle pre-order item
  const togglePreOrderItem = (item) => {
    setPreOrderItems(prev => {
      const exist = prev.find(p => p.id === item.id);
      if (exist) {
        return prev.filter(p => p.id !== item.id);
      } else {
        return [...prev, { ...item, quantity: 1 }];
      }
    });
  };

  const changePreOrderQty = (id, delta) => {
    setPreOrderItems(prev =>
      prev
        .map(p => (p.id === id ? { ...p, quantity: Math.max(1, p.quantity + delta) } : p))
        .filter(p => p.quantity > 0)
    );
  };

  // Hoàn tất đặt bàn
  const handleFinalSubmit = () => {
    if (!customerName || !phone) {
      addToast('❌ Vui lòng nhập họ tên và số điện thoại liên hệ!', 'error');
      return;
    }

    if (requiredDeposit > 0 && !depositPaid) {
      setShowDepositQR(true);
      return;
    }

    const bkgCode = 'VN-' + Math.floor(100000 + Math.random() * 900000);
    const newBooking = {
      code: bkgCode,
      name: customerName,
      phone,
      email,
      date: bookingDate,
      time: bookingTime,
      adults,
      children,
      area: selectedArea,
      tableId: selectedTableId,
      deposit: requiredDeposit,
      depositPaid: depositPaid || requiredDeposit === 0,
      preOrders: preOrderItems,
      notes: specialNotes,
      status: 'confirmed'
    };

    addBooking(newBooking);
    setBookingPass(newBooking);
    addToast('🎉 Đặt bàn thành công! Đã gửi thông báo xác nhận Zalo ZNS / SMS.', 'success');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6" style={{ fontFamily: 'Be Vietnam Pro, sans-serif' }}>
      {/* Header */}
      <div className="text-center max-w-xl mx-auto mb-8">
        <div className="inline-flex items-center gap-2 bg-[var(--brand-soft)] border border-orange-200 text-[#8A3100] text-sm px-3.5 py-2 rounded-full font-bold uppercase tracking-wider mb-2">
          <span>📅</span> HỆ THỐNG ĐẶT BÀN TRỰC TUYẾN
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
          Giữ Chỗ Trước Tại Vị Ngon Restaurant
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Chọn vị trí ngồi yêu thích, đặt món trước & nhận thẻ QR Check-in tức thì
        </p>

        {/* Wizard Progress Steps */}
        <div className="mx-auto mt-5 max-w-sm text-left" aria-label={`Bước ${currentStep} trên 4`}>
          <div className="mb-2 flex items-center justify-between text-sm font-bold text-[var(--text-muted)]">
            <span>Bước {currentStep}/4</span>
            <span>{Math.round(currentStep * 25)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
            <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${currentStep * 25}%` }} />
          </div>
        </div>
      </div>

      {/* ================= STEP 1: THỜI GIAN & SỐ LƯỢNG KHÁCH ================= */}
      {currentStep === 1 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-6">
          <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-orange-500" /> 1. Chọn ngày & khung giờ dùng bữa
          </h2>

          {/* Chọn ngày */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Ngày dùng bữa
            </label>
            <div className="mobile-horizontal-scroll flex gap-2 overflow-x-auto pb-2">
              {dateChoices.map(date => (
                <button
                  key={date.value}
                  type="button"
                  onClick={() => setBookingDate(date.value)}
                  aria-pressed={bookingDate === date.value}
                  className={`min-w-[72px] min-h-16 snap-start rounded-xl border px-3 py-2 text-center ${
                    bookingDate === date.value
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[#8A3100]'
                      : 'border-[var(--border)] bg-white text-[var(--text)]'
                  }`}
                >
                  <span className="block text-xs font-semibold capitalize">{date.weekday}</span>
                  <span className="mt-1 block text-sm font-bold">{date.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Time-slots */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Khung giờ trưa
            </label>
            <div className="grid grid-cols-3 gap-2">
              {TIME_SLOTS_LUNCH.map(slot => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setBookingTime(slot)}
                  className={`py-2 rounded-xl text-xs font-extrabold border-2 transition-all ${
                    bookingTime === slot
                      ? 'border-orange-500 bg-orange-50 text-orange-600 shadow-sm'
                      : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>

            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 mt-4">
              Khung giờ tối (Giờ cao điểm)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {TIME_SLOTS_DINNER.map(slot => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setBookingTime(slot)}
                  className={`py-2 rounded-xl text-xs font-extrabold border-2 transition-all ${
                    bookingTime === slot
                      ? 'border-orange-500 bg-orange-50 text-orange-600 shadow-sm'
                      : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {/* Steppers: Người lớn & Trẻ em */}
          <div className="border-t border-gray-100 pt-5">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
              Số lượng người dùng bữa
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Người lớn */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
                <div>
                  <p className="font-extrabold text-xs text-gray-800">Người lớn</p>
                  <p className="text-[11px] text-gray-400">Từ 12 tuổi trở lên</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAdults(Math.max(1, adults - 1))}
                    className="w-11 h-11 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-black btn-press"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-black text-sm text-gray-900">{adults}</span>
                  <button
                    type="button"
                    onClick={() => setAdults(adults + 1)}
                    className="w-11 h-11 rounded-lg bg-[var(--brand)] text-[#1F1B16] flex items-center justify-center font-black btn-press"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Trẻ em */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
                <div>
                  <p className="font-extrabold text-xs text-gray-800">Trẻ em</p>
                  <p className="text-[11px] text-gray-400">Dưới 12 tuổi (chuẩn bị ghế riêng)</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setChildren(Math.max(0, children - 1))}
                    className="w-11 h-11 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-black btn-press"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-black text-sm text-gray-900">{children}</span>
                  <button
                    type="button"
                    onClick={() => setChildren(children + 1)}
                    className="w-11 h-11 rounded-lg bg-[var(--brand)] text-[#1F1B16] flex items-center justify-center font-black btn-press"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 sm:mx-0 bg-white/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
          <button
            type="button"
            onClick={() => setCurrentStep(2)}
            className="w-full min-h-12 bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press flex items-center justify-center gap-2 text-sm"
          >
            Tiếp tục chọn khu vực & bàn <ArrowRight className="w-4 h-4" />
          </button>
          </div>
        </div>
      )}

      {/* ================= STEP 2: KHU VỰC & CHỌN BÀN CỤ THỂ ================= */}
      {currentStep === 2 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-orange-500" /> 2. Chọn khu vực & vị trí bàn
            </h2>
            <span className="text-xs text-gray-500 font-bold">
              {totalGuests} khách ({adults} lớn, {children} trẻ) · {bookingTime} {bookingDate}
            </span>
          </div>

          {/* 4 Khu vực lựa chọn */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {BOOKING_AREAS.map(area => (
              <button
                key={area.id}
                type="button"
                onClick={() => {
                  setSelectedArea(area.id);
                  const firstAreaTable = TABLES_MAP.find(table => table.area === area.id);
                  if (firstAreaTable) setSelectedTableId(firstAreaTable.id);
                }}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all btn-press flex flex-col justify-between ${
                  selectedArea === area.id
                    ? 'border-orange-500 bg-orange-50/70 shadow-md shadow-orange-500/10'
                    : 'border-gray-100 bg-gray-50 hover:border-gray-200'
                }`}
              >
                <span className="text-2xl mb-1">{area.icon}</span>
                <div>
                  <h4 className={`font-black text-xs ${selectedArea === area.id ? 'text-orange-900' : 'text-gray-800'}`}>
                    {area.name}
                  </h4>
                  <p className="text-[10px] text-gray-400 mt-0.5 line-clamp-1">{area.desc}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Danh sách bàn theo khu vực */}
          <div className="bg-gray-50 p-5 rounded-3xl border border-gray-100">
            <h3 className="text-xs font-black text-gray-700 uppercase tracking-wider mb-3 flex items-center justify-between">
              <span>Bàn thuộc khu vực "{BOOKING_AREAS.find(a => a.id === selectedArea)?.name}"</span>
              <span className="text-emerald-700 font-bold text-xs">Chọn bàn</span>
            </h3>

            <div className="grid grid-cols-1 gap-2">
              {TABLES_MAP.filter(t => t.area === selectedArea).map(tbl => {
                const isSelected = selectedTableId === tbl.id;
                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => setSelectedTableId(tbl.id)}
                    className={`min-h-16 p-3 rounded-2xl border-2 text-left transition-all btn-press relative flex items-center gap-3 ${
                      isSelected
                        ? 'border-orange-500 bg-white shadow-lg ring-2 ring-orange-500/20'
                        : 'border-emerald-200 bg-white hover:border-emerald-400'
                    }`}
                  >
                    <span className="text-xl">{tbl.shape === 'round' ? '⭕' : tbl.shape === 'rect' ? '🔲' : '⏹️'}</span>
                    <span className="min-w-0 flex-1">
                      <h5 className="font-black text-sm text-gray-900">{tbl.name}</h5>
                      <span className="text-sm text-gray-600">Sức chứa {tbl.capacity} khách · Còn trống</span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${isSelected ? 'bg-[var(--brand-soft)] text-[#8A3100]' : 'bg-green-50 text-green-800'}`}>
                      {isSelected ? 'Đã chọn' : 'Trống'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 sm:mx-0 flex gap-3 bg-white/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="py-4 px-6 rounded-2xl border-2 border-gray-200 font-bold text-xs text-gray-600 hover:bg-gray-100"
            >
              Quay lại
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="flex-1 min-h-11 bg-[var(--brand)] text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2"
            >
              Tiếp tục gọi món trước <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= STEP 3: GỌI MÓN TRƯỚC (PRE-ORDER) ================= */}
      {currentStep === 3 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <Utensils className="w-5 h-5 text-orange-500" /> 3. Gọi món trước (Pre-order tùy chọn)
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Đầu bếp sẽ chuẩn bị sẵn để lên món ngay khi quý khách vừa đến bàn
              </p>
            </div>
            {preOrderItems.length > 0 && (
              <span className="bg-orange-100 text-orange-700 text-xs font-black px-3 py-1 rounded-full">
                {preOrderItems.length} món · {formatPrice(preOrderTotal)}
              </span>
            )}
          </div>

          {/* Danh sách món chọn trước */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
            {MENU_ITEMS.map(item => {
              const selected = preOrderItems.find(p => p.id === item.id);
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-2xl border-2 flex items-center gap-3 transition-all ${
                    selected ? 'border-orange-500 bg-orange-50/50' : 'border-gray-100 bg-gray-50'
                  }`}
                >
                  <img src={item.image} alt={item.name} className="w-14 h-14 rounded-xl object-cover" />
                  <div className="flex-1">
                    <h5 className="font-black text-xs text-gray-900 line-clamp-1">{item.name}</h5>
                    <p className="text-xs font-bold text-orange-600 mt-0.5">{formatPrice(item.price)}</p>
                  </div>
                  {selected ? (
                    <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl shadow-sm">
                      <button
                        type="button"
                        onClick={() => changePreOrderQty(item.id, -1)}
                        className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center font-bold text-sm"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-black text-xs">{selected.quantity}</span>
                      <button
                        type="button"
                        onClick={() => changePreOrderQty(item.id, 1)}
                        className="w-11 h-11 rounded-lg bg-[var(--brand)] text-[#1F1B16] flex items-center justify-center font-bold text-sm"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => togglePreOrderItem(item)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold hover:border-orange-500 hover:text-orange-600 btn-press"
                    >
                      + Chọn
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 sm:mx-0 flex gap-3 bg-white/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="py-4 px-6 rounded-2xl border-2 border-gray-200 font-bold text-xs text-gray-600 hover:bg-gray-100"
            >
              Quay lại
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(4)}
              className="flex-1 min-h-11 bg-[var(--brand)] text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2"
            >
              {preOrderItems.length > 0 ? `Tiếp tục (${preOrderItems.length} món)` : 'Bỏ qua & Sang bước xác nhận'} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= STEP 4: THÔNG TIN LIÊN HỆ & ĐẶT CỌC GIỮ CHỖ ================= */}
      {currentStep === 4 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-6">
          <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
            <User className="w-5 h-5 text-orange-500" /> 4. Thông tin liên lạc & Xác nhận
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Họ và tên quý khách *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                placeholder="VD: Nguyễn Đăng Khải"
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm font-semibold focus:border-orange-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Số điện thoại nhận xác nhận (Zalo/SMS) *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="09326986694"
                  className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm font-semibold focus:border-orange-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Email nhận vé Check-in QR
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="khachhang@gmail.com"
                  className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm font-semibold focus:border-orange-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Ghi chú cho nhà hàng (sinh nhật, dị ứng, trang trí...)
              </label>
              <textarea
                rows={2}
                value={specialNotes}
                onChange={e => setSpecialNotes(e.target.value)}
                placeholder="VD: Bàn kỷ niệm ngày cưới, chuẩn bị 1 ghế trẻ em..."
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-2.5 text-xs focus:border-orange-500 outline-none resize-none"
              />
            </div>
          </div>

          {/* Tóm tắt đặt bàn & Tiền cọc (Deposit) */}
          <div className="sticky bottom-0 z-20 -mx-6 sm:-mx-8 p-4 pb-[calc(16px+env(safe-area-inset-bottom))] bg-white/95 backdrop-blur border-t border-orange-200 shadow-[0_-8px_24px_rgba(31,27,22,0.08)] space-y-3">
          <div className="bg-[var(--brand-soft)] border border-orange-200 rounded-2xl p-4 space-y-3">
            <h4 className="font-bold text-sm text-[#6B2B00] uppercase tracking-wider">
              TỔNG KẾT ĐẶT BÀN & TIỀN CỌC GIỮ CHỖ
            </h4>
            <div className="space-y-1.5 text-xs text-gray-700 border-b border-orange-200/60 pb-3">
              <div className="flex justify-between">
                <span>Thời gian:</span>
                <span className="font-extrabold">{bookingTime} · {bookingDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Số khách:</span>
                <span className="font-extrabold">{adults} Người lớn, {children} Trẻ em</span>
              </div>
              <div className="flex justify-between">
                <span>Vị trí:</span>
                <span className="font-extrabold">{BOOKING_AREAS.find(a => a.id === selectedArea)?.name} · Bàn số {selectedTableId}</span>
              </div>
              {preOrderItems.length > 0 && (
                <div className="flex justify-between text-orange-700">
                  <span>Món gọi trước ({preOrderItems.length} món):</span>
                  <span className="font-extrabold">{formatPrice(preOrderTotal)}</span>
                </div>
              )}
            </div>

            {/* Tiền cọc */}
            {requiredDeposit > 0 ? (
              <div className="pt-1">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-black text-sm text-gray-900">Tiền cọc giữ chỗ:</p>
                    <p className="text-xs text-gray-600">
                      {selectedArea === 'vip' ? 'Phòng VIP tiêu chuẩn cọc 500k' : 'Đoàn đông cọc 200k (trừ vào hóa đơn ăn)'}
                    </p>
                  </div>
                  <span className="font-black text-xl text-[#A53F08]">{formatPrice(requiredDeposit)}</span>
                </div>

                {depositPaid ? (
                  <div className="mt-3 bg-emerald-100 border border-emerald-300 text-emerald-800 p-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Đã thanh toán tiền cọc qua VietQR thành công!
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowDepositQR(true)}
                    className="mt-3 w-full min-h-11 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl text-sm shadow-sm btn-press flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" />
                    Thanh toán cọc VietQR ({formatPrice(requiredDeposit)})
                  </button>
                )}

                <p className="text-[10px] text-gray-400 mt-2 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-emerald-600" />
                  Chính sách: Hoàn cọc 100% nếu hủy trước 2 tiếng qua hotline nhà hàng.
                </p>
              </div>
            ) : (
              <p className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                ✓ Miễn phí đặt cọc cho lượt đặt bàn này.
              </p>
            )}
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="min-h-11 py-3 px-6 rounded-xl border border-gray-300 font-bold text-sm text-gray-700 hover:bg-gray-100"
            >
              Quay lại
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="flex-1 min-h-11 bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-4 h-4" /> Hoàn tất & Nhận mã Check-in QR
            </button>
          </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: THẺ QR CHECK-IN NHẬN BÀN & THÔNG BÁO TỰ ĐỘNG ================= */}
      {bookingPass && (
        <Modal
          isOpen
          onClose={() => setBookingPass(null)}
          title="Mã nhận bàn (Check-in)"
          description="Lưu mã QR và xuất trình khi đến nhà hàng."
          width="440px"
          footer={(
            <button
              type="button"
              onClick={() => {
                setBookingPass(null);
                setCurrentStep(1);
              }}
              className="ui-button ui-button--primary w-full"
            >
              Hoàn tất & Về trang chủ
            </button>
          )}
        >
          <div className="text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[10px] bg-orange-100 text-orange-700 px-3 py-1 rounded-full font-black uppercase tracking-wider">
                ĐẶT BÀN THÀNH CÔNG
              </span>
              <p className="font-mono text-2xl font-black text-orange-600 tracking-widest mt-1">
                {bookingPass.code}
              </p>
            </div>

            {/* Check-in QR Pass */}
            <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-3xl p-4 flex flex-col items-center">
              <img
                src={bookingQrUrl}
                alt="Check-in QR"
                loading="lazy"
                decoding="async"
                className="h-56 w-56 max-w-full rounded-xl object-contain"
              />
              <p className="text-[10px] text-gray-400 mt-2">Đưa mã này cho lễ tân khi quý khách tới nơi</p>
            </div>
            <a href={bookingQrUrl} download={`check-in-${bookingPass.code}.png`} target="_blank" rel="noopener noreferrer" className="ui-button ui-button--secondary w-full">
              Lưu ảnh QR
            </a>

            {/* Thông báo đa kênh mô phỏng */}
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-left text-xs space-y-1">
              <p className="font-bold text-blue-900 flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-blue-600" /> Đã gửi xác nhận tự động:
              </p>
              <p className="text-[11px] text-blue-700">📱 Zalo ZNS / SMS gửi đến: <b>{bookingPass.phone}</b></p>
              {bookingPass.email && <p className="text-[11px] text-blue-700">📧 Email gửi vé đến: <b>{bookingPass.email}</b></p>}
            </div>

          </div>
        </Modal>
      )}

      {/* ================= MODAL: THANH TOÁN TIỀN CỌC VIETQR ================= */}
      <VietQRPaymentModal
        isOpen={showDepositQR}
        tableNumber={selectedTableId}
        orderId={`COC-${bookingTime.replace(':', '')}`}
        amount={requiredDeposit}
        onClose={() => setShowDepositQR(false)}
        onSuccess={() => {
          setDepositPaid(true);
          setShowDepositQR(false);
          addToast('🎉 Đã xác nhận thanh toán tiền cọc thành công!', 'success');
        }}
      />
    </div>
  );
};

export default BookingView;
