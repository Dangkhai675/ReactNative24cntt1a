import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar, Clock, Users, MapPin, User, Phone, CheckCircle,
  QrCode, Shield, Utensils, CreditCard, AlertCircle, ArrowRight,
  Send, Sparkles, Search, Download, Navigation, Car, Bell,
  RefreshCw, Edit3, XCircle, Accessibility, Baby, Gift
} from 'lucide-react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatPrice } from '../data/mockData';
import { getVietnamDateKey } from '../utils/restaurantSelectors';
import {
  BOOKING_AREAS,
  SPECIAL_OCCASIONS,
  DIETARY_OPTIONS,
  getBookingStatusMeta,
  getAvailableTimeSlots,
  findTableSuggestions,
  calculateBookingDeposit,
  calculateCancelRefund,
  generateBookingIcs,
  createBookingCode,
  getBookingWindow,
  isValidVietnamPhone,
  normalizePhone,
  getBookingTableIds,
} from '../utils/bookingEngine';
import { createQrSvgDataUrl, renderBookingTicketPng } from '../utils/qrGenerator';
import VietQRPaymentModal from '../components/VietQRPaymentModal';
import Modal from '../components/ui/Modal';

const DECOR_OPTIONS = ['Trang trí bàn', 'Bánh kem sinh nhật', 'Hoa tươi', 'Bảng tên chúc mừng'];

const BookingView = () => {
  const {
    tables,
    menuItems,
    bookings,
    tableSessions,
    bookingHolds,
    blockedSlots,
    bookingConfig,
    bookingNotifications,
    restaurantInfo,
    clientTabId,
    isTableAvailable,
    acquireBookingHold,
    releaseBookingHold,
    createBooking,
    updateBooking,
    cancelBooking,
    addWaitlistEntry,
    respondBookingNotification,
    addToast,
  } = useRestaurant();

  // Top sub-views: 'wizard' | 'lookup' | 'notifications'
  const [subView, setSubView] = useState('wizard');

  // Wizard Steps: 1: Ngày/Giờ/Khách -> 2: Khu vực & Bàn -> 3: Dịp đặc biệt & Pre-order -> 4: Liên hệ & Cọc
  const [currentStep, setCurrentStep] = useState(1);

  // Date selection (7-day horizontal strip + custom date up to maxAdvanceDays)
  const todayStr = getVietnamDateKey(new Date());
  const [bookingDate, setBookingDate] = useState(todayStr);
  const [bookingTime, setBookingTime] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [needChildChair, setNeedChildChair] = useState(false);
  const [childChairCount, setChildChairCount] = useState(1);
  const [needWheelchair, setNeedWheelchair] = useState(false);

  // Step 2: Area & Table selection (single or merged)
  const [selectedArea, setSelectedArea] = useState('indoor');
  const [selectedTableIds, setSelectedTableIds] = useState([]);
  const [activeHold, setActiveHold] = useState(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState(0);
  const [conflictAlert, setConflictAlert] = useState(null);

  // Waitlist fallback when no tables available
  const [waitlistName, setWaitlistName] = useState('');
  const [waitlistPhone, setWaitlistPhone] = useState('');
  const [waitlistNote, setWaitlistNote] = useState('');

  // Step 3: Occasion, allergies & pre-order
  const [occasion, setOccasion] = useState('none');
  const [decorOptions, setDecorOptions] = useState([]);
  const [dietaryTags, setDietaryTags] = useState([]);
  const [specialNotes, setSpecialNotes] = useState('');
  const [preOrderItems, setPreOrderItems] = useState([]);
  const [preOrderServeMode, setPreOrderServeMode] = useState('immediate'); // immediate | offset_15 | offset_30 | custom
  const [preOrderServeTime, setPreOrderServeTime] = useState('19:15');

  // Step 4: Contact & Policies & Deposit
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [pendingBookingCode, setPendingBookingCode] = useState('');
  const [showDepositQR, setShowDepositQR] = useState(false);

  // Confirmed Pass Modal
  const [bookingPassId, setBookingPassId] = useState(null);

  // Lookup view state
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [lookupSearched, setLookupSearched] = useState(false);
  const [editingLookupId, setEditingLookupId] = useState(null);
  const [editForm, setEditForm] = useState({ date: '', time: '', adults: 2, children: 0, tableIds: [] });
  const [cancelConfirmId, setCancelConfirmId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [notifQuery, setNotifQuery] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const activeHoldRef = useRef(null);
  const releaseBookingHoldRef = useRef(releaseBookingHold);

  useEffect(() => {
    activeHoldRef.current = activeHold;
  }, [activeHold]);

  useEffect(() => {
    releaseBookingHoldRef.current = releaseBookingHold;
  }, [releaseBookingHold]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const totalGuests = adults + children;

  const availabilityCtx = useMemo(() => ({
    tables,
    bookings,
    tableSessions,
    bookingHolds,
    blockedSlots,
    bookingConfig,
    excludeHoldId: activeHold?.id || null,
    excludeClientTabId: clientTabId,
    now: nowTick,
  }), [tables, bookings, tableSessions, bookingHolds, blockedSlots, bookingConfig, activeHold?.id, clientTabId, nowTick]);

  // 7-day strip + maxAdvanceDays bounds
  const dateChoices = useMemo(() => {
    const anchor = new Date(`${todayStr}T12:00:00+07:00`);
    return Array.from({ length: 7 }, (_, index) => {
      const d = new Date(anchor.getTime() + index * 86400000);
      const val = getVietnamDateKey(d);
      return {
        value: val,
        weekday: index === 0 ? 'Hôm nay' : index === 1 ? 'Ngày mai' : d.toLocaleDateString('vi-VN', { weekday: 'short', timeZone: 'Asia/Ho_Chi_Minh' }),
        label: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }),
      };
    });
  }, [todayStr]);

  const maxBookingDate = useMemo(() => {
    const anchor = new Date(`${todayStr}T12:00:00+07:00`);
    return getVietnamDateKey(new Date(anchor.getTime() + (bookingConfig.maxAdvanceDays || 30) * 86400000));
  }, [todayStr, bookingConfig.maxAdvanceDays]);

  // Slots for Step 1
  const slotSchedule = useMemo(
    () => getAvailableTimeSlots(bookingDate, totalGuests, 'all', availabilityCtx),
    [bookingDate, totalGuests, availabilityCtx]
  );

  // Auto-select first available slot if current selected slot becomes invalid
  useEffect(() => {
    const validAvailable = slotSchedule.allSlots.filter(s => s.available);
    if (validAvailable.length === 0) {
      if (bookingTime) setBookingTime('');
      return;
    }
    const stillValid = validAvailable.some(s => s.time === bookingTime);
    if (!stillValid) {
      setBookingTime(validAvailable[0].time);
    }
  }, [slotSchedule, bookingTime]);

  // Areas present in tables
  const visibleAreas = useMemo(() => {
    const existingAreaIds = new Set(tables.map(t => t.area));
    return BOOKING_AREAS.filter(a => existingAreaIds.has(a.id));
  }, [tables]);

  useEffect(() => {
    if (visibleAreas.length > 0 && !visibleAreas.some(a => a.id === selectedArea)) {
      setSelectedArea(visibleAreas[0].id);
    }
  }, [visibleAreas, selectedArea]);

  // Available tables & merge suggestions for Step 2
  const tableSuggestions = useMemo(() => {
    if (!bookingDate || !bookingTime) {
      return { availableTables: [], fittingSingles: [], recommendedSingle: null, mergedCombos: [], canAccommodate: false };
    }
    return findTableSuggestions(bookingDate, bookingTime, totalGuests, selectedArea, availabilityCtx);
  }, [bookingDate, bookingTime, totalGuests, selectedArea, availabilityCtx]);

  // Also check total available across ALL areas to know if completely full
  const allAreaSuggestions = useMemo(() => {
    if (!bookingDate || !bookingTime) return { canAccommodate: false };
    return findTableSuggestions(bookingDate, bookingTime, totalGuests, 'all', availabilityCtx);
  }, [bookingDate, bookingTime, totalGuests, availabilityCtx]);

  // Auto-pick best fit table when area/slot changes in Step 2 (and alert if another tab took the selected table)
  useEffect(() => {
    if (currentStep !== 2) return;
    const hadSelection = selectedTableIds.length > 0;
    const stillAvailable = hadSelection && selectedTableIds.every(id => (
      tableSuggestions.availableTables.some(t => Number(t.id) === Number(id))
    ));
    if (stillAvailable) return;
    if (hadSelection) {
      const takenNames = selectedTableIds
        .map(id => tables.find(t => Number(t.id) === Number(id))?.name || `Bàn ${id}`)
        .join(', ');
      setConflictAlert({
        message: `${takenNames} vừa được khách khác giữ chỗ hoặc đặt trùng. Vui lòng chọn bàn gợi ý khác bên dưới.`,
        suggestions: tableSuggestions,
      });
    }
    if (tableSuggestions.recommendedSingle) {
      setSelectedTableIds([tableSuggestions.recommendedSingle.id]);
    } else if (tableSuggestions.mergedCombos[0]) {
      setSelectedTableIds(tableSuggestions.mergedCombos[0].tableIds);
    } else if (tableSuggestions.availableTables[0]) {
      setSelectedTableIds([tableSuggestions.availableTables[0].id]);
    } else {
      setSelectedTableIds([]);
    }
  }, [currentStep, tableSuggestions, selectedTableIds, tables]);

  // Countdown timer for active 10-min temporary hold
  useEffect(() => {
    if (!activeHold?.expiresAt) {
      setHoldSecondsLeft(0);
      return undefined;
    }
    const updateTick = () => {
      const secs = Math.max(0, Math.floor((new Date(activeHold.expiresAt).getTime() - Date.now()) / 1000));
      setHoldSecondsLeft(secs);
      if (secs <= 0) {
        const expiredId = activeHold.id;
        setActiveHold(null);
        setShowDepositQR(false);
        releaseBookingHoldRef.current(expiredId);
        if (currentStep >= 3) {
          addToast('⏰ Đã hết thời gian giữ chỗ tạm. Vui lòng chọn lại bàn.', 'warning');
          setCurrentStep(2);
        }
      }
    };
    updateTick();
    const timer = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(timer);
  }, [activeHold, currentStep, addToast]);

  // Release hold ONLY on true component unmount (not on activeHold state updates!)
  useEffect(() => () => {
    if (activeHoldRef.current?.id) {
      releaseBookingHoldRef.current(activeHoldRef.current.id);
    }
  }, []);

  const preOrderTotal = useMemo(
    () => preOrderItems.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 1), 0),
    [preOrderItems]
  );

  const depositInfo = useMemo(
    () => calculateBookingDeposit({
      area: selectedArea,
      totalGuests,
      preOrderTotal,
      bookingConfig,
    }),
    [selectedArea, totalGuests, preOrderTotal, bookingConfig]
  );

  const selectedTableLabels = useMemo(() => (
    selectedTableIds
      .map(id => tables.find(t => Number(t.id) === Number(id))?.name || `Bàn ${id}`)
      .join(' + ')
  ), [selectedTableIds, tables]);

  // Live booking pass object synced from context
  const liveBookingPass = useMemo(
    () => (bookingPassId ? bookings.find(b => b.id === bookingPassId || b.code === bookingPassId) || null : null),
    [bookingPassId, bookings]
  );

  // Lookup matching booking
  const lookupMatch = useMemo(() => {
    const cleanPhone = normalizePhone(lookupPhone);
    const cleanCode = lookupCode.trim().toUpperCase();
    if (!cleanPhone || !cleanCode) return null;
    return bookings.find(b => (
      normalizePhone(b.phone) === cleanPhone &&
      (String(b.code || '').toUpperCase() === cleanCode || String(b.id || '').toUpperCase() === cleanCode)
    )) || null;
  }, [bookings, lookupPhone, lookupCode]);

  const holdMinutesText = `${String(Math.floor(holdSecondsLeft / 60)).padStart(2, '0')}:${String(holdSecondsLeft % 60).padStart(2, '0')}`;

  // Step 2 -> Step 3: Claim atomic 10-minute hold
  const handleProceedFromStep2 = () => {
    if (!bookingDate || !bookingTime) {
      addToast('Vui lòng chọn ngày và khung giờ hợp lệ.', 'error');
      return;
    }
    if (selectedTableIds.length === 0) {
      addToast('Vui lòng chọn bàn hoặc tổ hợp bàn ghép.', 'error');
      return;
    }
    const res = acquireBookingHold({
      tableIds: selectedTableIds,
      date: bookingDate,
      time: bookingTime,
      area: selectedArea,
      guests: totalGuests,
      holdId: activeHold?.id || null,
    });
    if (!res.ok) {
      setConflictAlert({
        message: res.error,
        suggestions: res.suggestions,
      });
      addToast(`⚠️ ${res.error}`, 'error');
      return;
    }
    setConflictAlert(null);
    setActiveHold(res.hold);
    setCurrentStep(3);
  };

  const togglePreOrderItem = (item) => {
    setPreOrderItems(prev => {
      const exist = prev.find(p => p.id === item.id);
      if (exist) return prev.filter(p => p.id !== item.id);
      return [...prev, { ...item, itemId: item.id, quantity: 1 }];
    });
  };

  const changePreOrderQty = (id, delta) => {
    setPreOrderItems(prev =>
      prev
        .map(p => (p.id === id ? { ...p, quantity: Math.max(0, p.quantity + delta) } : p))
        .filter(p => p.quantity > 0)
    );
  };

  const toggleChip = (setter, value) => {
    setter(prev => (prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]));
  };

  const buildBookingPayload = ({ codeOverride, depositPaid, depositClaimed, status }) => ({
    code: codeOverride || undefined,
    name: customerName.trim(),
    phone: normalizePhone(phone),
    email: email.trim(),
    date: bookingDate,
    time: bookingTime,
    adults,
    children,
    needChildChair,
    childChairCount: needChildChair ? childChairCount : 0,
    needWheelchair,
    area: selectedArea,
    tableId: selectedTableIds[0] || null,
    tableIds: selectedTableIds,
    tableLabel: selectedTableLabels,
    occasion,
    decorOptions: occasion !== 'none' ? decorOptions : [],
    dietaryTags,
    notes: specialNotes.trim(),
    note: specialNotes.trim(),
    preOrders: preOrderItems,
    preOrderServeMode,
    preOrderServeTime: preOrderServeMode === 'custom' ? preOrderServeTime : '',
    agreedTerms,
    agreedPrivacy,
    holdId: activeHold?.id || null,
    depositPaid,
    depositClaimed,
    status,
  });

  const validateStep4BeforePay = () => {
    if (!customerName.trim()) {
      addToast('❌ Vui lòng nhập họ và tên quý khách!', 'error');
      return false;
    }
    if (!isValidVietnamPhone(phone)) {
      addToast('❌ Số điện thoại Việt Nam không hợp lệ (VD: 0901234567).', 'error');
      return false;
    }
    if (!agreedTerms || !agreedPrivacy) {
      addToast('❌ Vui lòng đồng ý chính sách hoàn/hủy cọc và xử lý dữ liệu cá nhân!', 'error');
      return false;
    }
    return true;
  };

  const resetWizardAfterSuccess = () => {
    setActiveHold(null);
    setPreOrderItems([]);
    setDecorOptions([]);
    setDietaryTags([]);
    setSpecialNotes('');
    setOccasion('none');
    setAgreedTerms(false);
    setAgreedPrivacy(false);
    setPendingBookingCode('');
    setCurrentStep(1);
  };

  const handleOpenDepositQR = () => {
    if (!validateStep4BeforePay()) return;
    // Re-verify table availability right before opening VietQR
    const holdRes = acquireBookingHold({
      tableIds: selectedTableIds,
      date: bookingDate,
      time: bookingTime,
      area: selectedArea,
      guests: totalGuests,
      holdId: activeHold?.id || null,
    });
    if (!holdRes.ok) {
      setConflictAlert({ message: holdRes.error, suggestions: holdRes.suggestions });
      addToast(`⚠️ ${holdRes.error}`, 'error');
      setCurrentStep(2);
      return;
    }
    setActiveHold(holdRes.hold);
    const code = pendingBookingCode || createBookingCode(bookings);
    setPendingBookingCode(code);
    setShowDepositQR(true);
  };

  const handleFinalSubmit = () => {
    if (!validateStep4BeforePay()) return;
    if (depositInfo.amount > 0) {
      handleOpenDepositQR();
      return;
    }
    const res = createBooking(buildBookingPayload({
      depositPaid: true,
      depositClaimed: false,
      status: 'confirmed',
    }));
    if (!res.ok) {
      setConflictAlert({ message: res.error, suggestions: res.suggestions });
      addToast(`❌ ${res.error}`, 'error');
      if (res.suggestions) setCurrentStep(2);
      return;
    }
    setBookingPassId(res.booking.code);
    resetWizardAfterSuccess();
  };

  const handleCustomerDepositTransferClaim = () => {
    const code = pendingBookingCode || createBookingCode(bookings);
    const res = createBooking(buildBookingPayload({
      codeOverride: code,
      depositPaid: false,
      depositClaimed: true,
      status: 'pending_deposit',
    }));
    setShowDepositQR(false);
    if (!res.ok) {
      setConflictAlert({ message: res.error, suggestions: res.suggestions });
      addToast(`❌ ${res.error}`, 'error');
      if (res.suggestions) setCurrentStep(2);
      return;
    }
    setBookingPassId(res.booking.code);
    resetWizardAfterSuccess();
    addToast('💳 Đã ghi nhận chuyển khoản cọc! Thu ngân đang kiểm tra để xác nhận lịch hẹn.', 'info', 6000);
  };

  const handleDownloadTicketPng = (booking) => {
    const dataUrl = renderBookingTicketPng(booking, restaurantInfo);
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ve-dat-ban-${booking.code}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    addToast('🖼️ Đã lưu ảnh thẻ đặt bàn!', 'success');
  };

  const handleDownloadIcs = (booking) => {
    const ics = generateBookingIcs(booking, restaurantInfo, bookingConfig.tableDurationMinutes);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dat-ban-${booking.code}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    addToast('📅 Đã tải file lịch (.ics)!', 'success');
  };

  const handleSubmitWaitlist = (e) => {
    e.preventDefault();
    if (!waitlistName.trim() || !isValidVietnamPhone(waitlistPhone)) {
      addToast('❌ Vui lòng nhập tên và SĐT Việt Nam hợp lệ.', 'error');
      return;
    }
    addWaitlistEntry({
      name: waitlistName,
      phone: waitlistPhone,
      guests: totalGuests,
      area: selectedArea,
      date: bookingDate,
      preferredTime: bookingTime,
      note: waitlistNote,
    });
    setWaitlistName('');
    setWaitlistPhone('');
    setWaitlistNote('');
  };

  const handleStartEditLookup = (bk) => {
    setEditingLookupId(bk.id);
    setEditForm({
      date: bk.date,
      time: bk.time,
      adults: bk.adults || 2,
      children: bk.children || 0,
      tableIds: getBookingTableIds(bk),
    });
  };

  const editSlotSchedule = useMemo(() => {
    if (!editingLookupId || !editForm.date) {
      return { isOpen: false, closedReason: '', allSlots: [] };
    }
    const guests = Math.max(1, Number(editForm.adults || 1) + Number(editForm.children || 0));
    return getAvailableTimeSlots(editForm.date, guests, 'all', {
      ...availabilityCtx,
      excludeBookingId: editingLookupId,
    });
  }, [editingLookupId, editForm.date, editForm.adults, editForm.children, availabilityCtx]);

  const editAvailableTables = useMemo(() => {
    if (!editingLookupId || !editForm.date || !editForm.time) return [];
    const { start, end } = getBookingWindow(editForm.date, editForm.time, bookingConfig.tableDurationMinutes);
    return tables.filter(t => isTableAvailable(t.id, start, end, {
      excludeBookingId: editingLookupId,
      excludeClientTabId: clientTabId,
    }));
  }, [editingLookupId, editForm.date, editForm.time, tables, isTableAvailable, bookingConfig.tableDurationMinutes, clientTabId]);

  const filteredNotifications = useMemo(() => {
    const q = notifQuery.trim().toLowerCase();
    if (!q) return bookingNotifications;
    return bookingNotifications.filter(n => (
      String(n.phone || '').toLowerCase().includes(q)
      || String(n.bookingCode || '').toLowerCase().includes(q)
      || String(n.customerName || '').toLowerCase().includes(q)
    ));
  }, [bookingNotifications, notifQuery]);

  const handleSaveLookupEdit = (bk) => {
    const res = updateBooking(bk.id, {
      date: editForm.date,
      time: editForm.time,
      adults: Number(editForm.adults),
      children: Number(editForm.children),
      tableIds: editForm.tableIds,
      tableId: editForm.tableIds[0] || null,
    });
    if (res.ok) {
      setEditingLookupId(null);
    } else {
      addToast(`❌ ${res.error}`, 'error');
    }
  };

  const stepLabels = ['Thời gian & Khách', 'Khu vực & Bàn', 'Dịp & Đặt món', 'Liên hệ & Cọc'];

  return (
    <div className="max-w-4xl mx-auto px-4 py-6" style={{ fontFamily: 'Be Vietnam Pro, sans-serif' }}>
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-6">
        <div className="inline-flex items-center gap-2 bg-[var(--brand-soft)] border border-orange-200 text-[#8A3100] text-xs px-3.5 py-1.5 rounded-full font-bold uppercase tracking-wider mb-2">
          <Calendar className="w-3.5 h-3.5" /> Đặt bàn trực tuyến · {restaurantInfo?.name || 'Vị Ngon Restaurant'}
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
          Đặt Bàn & Giữ Chỗ Theo Thời Gian Thực
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Đặt trước tối thiểu {Math.round(bookingConfig.minAdvanceMinutes / 60)} giờ · Giữ bàn {bookingConfig.tableDurationMinutes} phút · Ân hạn {bookingConfig.gracePeriodMinutes} phút
        </p>

        {/* Sub-view Switcher */}
        <div className="mt-4 inline-flex rounded-2xl bg-gray-100 p-1 border border-gray-200 gap-1">
          {[
            { id: 'wizard', label: 'Đặt bàn mới', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'lookup', label: 'Tra cứu đặt bàn', icon: <Search className="w-3.5 h-3.5" /> },
            {
              id: 'notifications',
              label: `Nhắc lịch (${bookingNotifications.filter(n => n.status === 'queued' || n.status === 'sent').length})`,
              icon: <Bell className="w-3.5 h-3.5" />,
            },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`min-h-10 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                subView === tab.id ? 'bg-white text-[#8A3100] shadow-sm border border-orange-200' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ================= VIEW 1: WIZARD 4 BƯỚC ================= */}
      {subView === 'wizard' && (
        <>
          {/* Wizard Progress Bar */}
          <div className="mx-auto mb-6 max-w-2xl bg-white rounded-2xl p-4 border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)] mb-2">
              <span>Bước {currentStep}/4: <b className="text-gray-900">{stepLabels[currentStep - 1]}</b></span>
              <span>{currentStep * 25}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100 mb-3">
              <div className="h-full rounded-full bg-[var(--brand)] transition-all duration-300" style={{ width: `${currentStep * 25}%` }} />
            </div>
            <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
              {stepLabels.map((lbl, idx) => (
                <div
                  key={lbl}
                  className={`truncate text-center py-1 rounded-lg ${
                    idx + 1 === currentStep
                      ? 'bg-[var(--brand-soft)] text-[#8A3100]'
                      : idx + 1 < currentStep
                      ? 'text-emerald-700'
                      : 'text-gray-400'
                  }`}
                >
                  {idx + 1}. {lbl}
                </div>
              ))}
            </div>
          </div>

          {/* Banner đếm ngược giữ chỗ tạm 10 phút ở Bước 3 & 4 */}
          {currentStep >= 3 && activeHold && holdSecondsLeft > 0 && (
            <div className="max-w-2xl mx-auto mb-4 bg-amber-50 border border-amber-300 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-amber-900 font-bold">
                <Clock className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>Đang giữ chỗ tạm <b>{selectedTableLabels}</b> ({bookingTime} · {bookingDate})</span>
              </div>
              <span className={`font-mono font-black px-2.5 py-1 rounded-lg ${holdSecondsLeft < 120 ? 'bg-red-600 text-white' : 'bg-white text-amber-900 border border-amber-200'}`}>
                ⏳ {holdMinutesText}
              </span>
            </div>
          )}

          {/* Conflict Alert with alternative suggestions */}
          {conflictAlert && (
            <div className="max-w-2xl mx-auto mb-4 bg-red-50 border border-red-300 rounded-2xl p-4 text-xs space-y-2">
              <div className="flex items-start gap-2 text-red-800 font-bold">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{conflictAlert.message}</span>
              </div>
              {conflictAlert.suggestions?.availableTables?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="font-bold text-gray-700">Gợi ý bàn trống ngay:</span>
                  {conflictAlert.suggestions.availableTables.slice(0, 4).map(tbl => (
                    <button
                      key={tbl.id}
                      type="button"
                      onClick={() => {
                        setSelectedArea(tbl.area);
                        setSelectedTableIds([tbl.id]);
                        setConflictAlert(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-800 font-bold hover:bg-red-100"
                    >
                      Chọn {tbl.name} ({tbl.capacity} chỗ)
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* -------- STEP 1: NGÀY, GIỜ & SỐ KHÁCH -------- */}
          {currentStep === 1 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-6">
              <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-orange-500" /> 1. Chọn ngày, khung giờ & số khách
              </h2>

              {/* Dải 7 ngày cuộn ngang + Chọn ngày xa hơn tới 30 ngày */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">Ngày dùng bữa</label>
                  <label className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
                    <span>Đặt xa hơn (tới {bookingConfig.maxAdvanceDays} ngày):</span>
                    <input
                      type="date"
                      min={todayStr}
                      max={maxBookingDate}
                      value={bookingDate}
                      onChange={e => e.target.value && setBookingDate(e.target.value)}
                      className="rounded-lg border border-gray-200 px-2 py-1 text-xs font-bold text-gray-900"
                    />
                  </label>
                </div>
                <div className="mobile-horizontal-scroll flex gap-2 overflow-x-auto pb-2 snap-x">
                  {dateChoices.map(date => (
                    <button
                      key={date.value}
                      type="button"
                      onClick={() => setBookingDate(date.value)}
                      aria-pressed={bookingDate === date.value}
                      className={`min-w-[84px] min-h-16 snap-start rounded-xl border-2 px-3 py-2 text-center transition-all ${
                        bookingDate === date.value
                          ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[#8A3100]'
                          : 'border-gray-200 bg-white text-[var(--text)] hover:border-gray-300'
                      }`}
                    >
                      <span className="block text-[11px] font-bold capitalize">{date.weekday}</span>
                      <span className="mt-1 block text-sm font-black">{date.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Số lượng người lớn & trẻ em */}
              <div className="border-t border-gray-100 pt-5 space-y-3">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Số lượng khách ({totalGuests} người)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
                    <div>
                      <p className="font-extrabold text-xs text-gray-800">Người lớn</p>
                      <p className="text-[11px] text-gray-500">Từ 12 tuổi trở lên</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setAdults(Math.max(1, adults - 1))}
                        className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-black">-</button>
                      <span className="w-7 text-center font-black text-sm text-gray-900">{adults}</span>
                      <button type="button" onClick={() => setAdults(Math.min(30, adults + 1))}
                        className="w-10 h-10 rounded-lg bg-[var(--brand)] text-[#1F1B16] flex items-center justify-center font-black">+</button>
                    </div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
                    <div>
                      <p className="font-extrabold text-xs text-gray-800">Trẻ em</p>
                      <p className="text-[11px] text-gray-500">Dưới 12 tuổi</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setChildren(Math.max(0, children - 1))}
                        className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-black">-</button>
                      <span className="w-7 text-center font-black text-sm text-gray-900">{children}</span>
                      <button type="button" onClick={() => setChildren(Math.min(20, children + 1))}
                        className="w-10 h-10 rounded-lg bg-[var(--brand)] text-[#1F1B16] flex items-center justify-center font-black">+</button>
                    </div>
                  </div>
                </div>

                {/* Ghế trẻ em & Xe lăn */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center justify-between rounded-xl border border-gray-200 px-3.5 py-2.5 text-xs">
                    <label className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
                      <input type="checkbox" checked={needChildChair} onChange={e => setNeedChildChair(e.target.checked)} className="h-4 w-4 accent-orange-600" />
                      <Baby className="w-4 h-4 text-orange-500" />
                      <span>Cần ghế trẻ em</span>
                    </label>
                    {needChildChair && (
                      <select value={childChairCount} onChange={e => setChildChairCount(Number(e.target.value))} className="rounded-lg border border-gray-200 px-2 py-1 font-bold">
                        {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n} ghế</option>)}
                      </select>
                    )}
                  </div>
                  <label className="flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2.5 text-xs font-bold text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={needWheelchair} onChange={e => setNeedWheelchair(e.target.checked)} className="h-4 w-4 accent-orange-600" />
                    <Accessibility className="w-4 h-4 text-blue-600" />
                    <span>Hỗ trợ lối đi xe lăn</span>
                  </label>
                </div>
              </div>

              {/* Khung giờ khả dụng */}
              <div className="border-t border-gray-100 pt-5">
                {!slotSchedule.isOpen ? (
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-bold text-red-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{slotSchedule.closedReason}. Vui lòng chọn ngày khác.</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Ca Trưa ({bookingConfig.lunchShift.start} – {bookingConfig.lunchShift.end})
                      </label>
                      {slotSchedule.lunchSlots.filter(s => s.available).length === 0 ? (
                        <p className="text-xs text-gray-400 italic">Không còn khung giờ ca trưa khả dụng cho ngày này.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {slotSchedule.lunchSlots.filter(s => s.available).map(slot => (
                            <button
                              key={slot.time}
                              type="button"
                              onClick={() => setBookingTime(slot.time)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition-all ${
                                bookingTime === slot.time
                                  ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-sm'
                                  : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300'
                              }`}
                            >
                              {slot.time}
                              <span className="ml-1 text-[10px] font-semibold text-emerald-700">({slot.availableCount} bàn)</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                        Ca Tối ({bookingConfig.dinnerShift.start} – {bookingConfig.dinnerShift.end})
                      </label>
                      {slotSchedule.dinnerSlots.filter(s => s.available).length === 0 ? (
                        <p className="text-xs text-gray-400 italic">Không còn khung giờ ca tối khả dụng cho ngày này.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {slotSchedule.dinnerSlots.filter(s => s.available).map(slot => (
                            <button
                              key={slot.time}
                              type="button"
                              onClick={() => setBookingTime(slot.time)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition-all ${
                                bookingTime === slot.time
                                  ? 'border-orange-500 bg-orange-50 text-orange-700 shadow-sm'
                                  : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300'
                              }`}
                            >
                              {slot.time}
                              <span className="ml-1 text-[10px] font-semibold text-emerald-700">
                                {slot.hasMergedOption ? '(Ghép bàn)' : `(${slot.availableCount} bàn)`}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 z-10 -mx-4 sm:mx-0 bg-white/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
                <button
                  type="button"
                  disabled={!slotSchedule.isOpen || !bookingTime}
                  onClick={() => setCurrentStep(2)}
                  className="w-full min-h-12 bg-[var(--brand)] hover:bg-[#D84F08] disabled:opacity-45 text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press flex items-center justify-center gap-2 text-sm"
                >
                  Tiếp tục chọn khu vực & bàn <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* -------- STEP 2: KHU VỰC & CHỌN BÀN (CHỈ HIỆN BÀN TRỐNG + TỰ GHÉP BÀN) -------- */}
          {currentStep === 2 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-orange-500" /> 2. Chọn khu vực & bàn trống
                </h2>
                <span className="text-xs text-gray-600 font-bold bg-gray-100 px-3 py-1 rounded-full">
                  {totalGuests} khách · {bookingTime} · {bookingDate}
                </span>
              </div>

              {/* Chọn khu vực */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {visibleAreas.map(area => {
                  const areaAvail = findTableSuggestions(bookingDate, bookingTime, totalGuests, area.id, availabilityCtx);
                  return (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => {
                        setSelectedArea(area.id);
                        setSelectedTableIds([]);
                      }}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all btn-press flex flex-col justify-between ${
                        selectedArea === area.id
                          ? 'border-orange-500 bg-orange-50/70 shadow-sm'
                          : 'border-gray-100 bg-gray-50 hover:border-gray-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{area.icon}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${areaAvail.canAccommodate ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'}`}>
                          {areaAvail.availableTables.length} bàn trống
                        </span>
                      </div>
                      <div className="mt-2">
                        <h4 className={`font-black text-xs ${selectedArea === area.id ? 'text-orange-900' : 'text-gray-800'}`}>
                          {area.name}
                        </h4>
                        <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-1">{area.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Danh sách bàn còn trống + Gợi ý ghép bàn */}
              <div className="bg-gray-50 p-4 sm:p-5 rounded-3xl border border-gray-100 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-gray-700 uppercase tracking-wider">
                    Bàn trống tại "{visibleAreas.find(a => a.id === selectedArea)?.name}"
                  </h3>
                  <span className="text-[11px] font-bold text-emerald-700">
                    Chỉ hiển thị bàn còn trống khung giờ này
                  </span>
                </div>

                {/* Tổ hợp ghép bàn tự động cho đoàn đông */}
                {tableSuggestions.mergedCombos.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-purple-800 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      Đoàn {totalGuests} khách — Gợi ý tự ghép bàn phù hợp:
                    </p>
                    <div className="space-y-2">
                      {tableSuggestions.mergedCombos.map((combo, idx) => {
                        const isSelected = combo.tableIds.length === selectedTableIds.length
                          && combo.tableIds.every(id => selectedTableIds.includes(id));
                        return (
                          <button
                            key={combo.tableIds.join('-')}
                            type="button"
                            onClick={() => setSelectedTableIds(combo.tableIds)}
                            className={`w-full p-3.5 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
                              isSelected ? 'border-purple-600 bg-purple-50 shadow-sm' : 'border-purple-200 bg-white hover:border-purple-400'
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-black text-sm text-gray-900">{combo.label}</span>
                                {idx === 0 && (
                                  <span className="text-[10px] font-black bg-purple-600 text-white px-2 py-0.5 rounded-full">Ghép tối ưu</span>
                                )}
                              </div>
                              <p className="text-xs text-gray-600 mt-0.5">Tổng sức chứa {combo.totalCapacity} khách · Còn trống</p>
                            </div>
                            <span className={`rounded-full px-3 py-1 text-xs font-bold ${isSelected ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-800'}`}>
                              {isSelected ? 'Đã chọn' : 'Chọn ghép'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Bàn đơn còn trống */}
                {tableSuggestions.fittingSingles.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2">
                    {tableSuggestions.fittingSingles.map(tbl => {
                      const isSelected = selectedTableIds.length === 1 && Number(selectedTableIds[0]) === Number(tbl.id);
                      const isRecommended = tableSuggestions.recommendedSingle?.id === tbl.id;
                      return (
                        <button
                          key={tbl.id}
                          type="button"
                          onClick={() => setSelectedTableIds([tbl.id])}
                          className={`min-h-16 p-3.5 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-orange-500 bg-white shadow-md ring-2 ring-orange-500/20'
                              : 'border-emerald-200 bg-white hover:border-emerald-400'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="font-black text-sm text-gray-900">{tbl.name}</h5>
                              {isRecommended && (
                                <span className="text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                                  Gợi ý phù hợp nhất
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600 mt-0.5">Sức chứa {tbl.capacity} khách · Còn trống</p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-bold ${isSelected ? 'bg-[var(--brand-soft)] text-[#8A3100]' : 'bg-green-50 text-green-800'}`}>
                            {isSelected ? 'Đã chọn' : 'Trống'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : tableSuggestions.mergedCombos.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-amber-200 p-4 space-y-3 text-xs">
                    <p className="font-bold text-amber-800 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      Khu vực này hiện hết bàn đủ {totalGuests} khách ở khung {bookingTime}.
                    </p>
                    {tableSuggestions.otherAreaSuggestion && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedArea(tableSuggestions.otherAreaSuggestion.area);
                          setSelectedTableIds([tableSuggestions.otherAreaSuggestion.id]);
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold"
                      >
                        Chuyển sang {tableSuggestions.otherAreaSuggestion.name} ({visibleAreas.find(a => a.id === tableSuggestions.otherAreaSuggestion.area)?.name})
                      </button>
                    )}

                    {/* Waitlist registration when completely full */}
                    {!allAreaSuggestions.canAccommodate && (
                      <form onSubmit={handleSubmitWaitlist} className="pt-2 border-t border-gray-100 space-y-2">
                        <p className="font-black text-gray-800">Đăng ký Danh sách chờ (Waitlist) — Báo ngay khi có bàn:</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input type="text" required value={waitlistName} onChange={e => setWaitlistName(e.target.value)} placeholder="Họ tên *" className="rounded-xl border border-gray-200 px-3 py-2" />
                          <input type="tel" required value={waitlistPhone} onChange={e => setWaitlistPhone(e.target.value)} placeholder="SĐT *" className="rounded-xl border border-gray-200 px-3 py-2" />
                        </div>
                        <input type="text" value={waitlistNote} onChange={e => setWaitlistNote(e.target.value)} placeholder="Ghi chú thêm (nếu có)" className="w-full rounded-xl border border-gray-200 px-3 py-2" />
                        <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-600 text-white font-bold">
                          Đăng ký danh sách chờ
                        </button>
                      </form>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="sticky bottom-0 z-10 -mx-4 sm:mx-0 flex gap-3 bg-white/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="py-3.5 px-6 rounded-2xl border-2 border-gray-200 font-bold text-xs text-gray-600 hover:bg-gray-100"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={selectedTableIds.length === 0}
                  onClick={handleProceedFromStep2}
                  className="flex-1 min-h-11 bg-[var(--brand)] disabled:opacity-45 text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2"
                >
                  Giữ chỗ {bookingConfig.holdMinutes} phút & Tiếp tục <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* -------- STEP 3: DỊP ĐẶC BIỆT, DỊ ỨNG & ĐẶT MÓN TRƯỚC -------- */}
          {currentStep === 3 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-6">
              <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <Gift className="w-5 h-5 text-orange-500" /> 3. Dịp đặc biệt, Lưu ý & Đặt món trước
              </h2>

              {/* Dịp đặc biệt */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">Dịp đặc biệt (tùy chọn)</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SPECIAL_OCCASIONS.map(occ => (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => setOccasion(occ.id)}
                      className={`p-3 rounded-2xl border-2 text-left text-xs font-bold transition-all ${
                        occasion === occ.id ? 'border-orange-500 bg-orange-50 text-orange-900' : 'border-gray-100 bg-gray-50 text-gray-700'
                      }`}
                    >
                      <span className="text-lg block mb-1">{occ.icon}</span>
                      {occ.label}
                    </button>
                  ))}
                </div>
                {occasion !== 'none' && (
                  <div className="bg-orange-50/70 border border-orange-200 rounded-2xl p-3.5 space-y-2">
                    <p className="text-xs font-bold text-orange-900">Yêu cầu chuẩn bị kèm theo:</p>
                    <div className="flex flex-wrap gap-2">
                      {DECOR_OPTIONS.map(opt => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleChip(setDecorOptions, opt)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                            decorOptions.includes(opt)
                              ? 'bg-orange-600 text-white border-orange-600'
                              : 'bg-white text-gray-700 border-orange-200'
                          }`}
                        >
                          {decorOptions.includes(opt) ? '✓ ' : '+ '}{opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dị ứng & Kiêng ăn */}
              <div className="space-y-2 border-t border-gray-100 pt-4">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">Dị ứng thực phẩm / Kiêng ăn</label>
                <div className="flex flex-wrap gap-2">
                  {DIETARY_OPTIONS.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleChip(setDietaryTags, opt.label)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                        dietaryTags.includes(opt.label)
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-gray-50 text-gray-700 border-gray-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={specialNotes}
                  onChange={e => setSpecialNotes(e.target.value)}
                  placeholder="Ghi chú thêm cho nhà hàng / bếp (VD: ít cay, ngồi gần cửa sổ...)"
                  className="w-full border border-gray-200 rounded-2xl px-4 py-2.5 text-xs focus:border-orange-500 outline-none resize-none"
                />
              </div>

              {/* Đặt món trước + Giờ lên món mong muốn */}
              <div className="space-y-3 border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-sm text-gray-900 flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-orange-500" /> Đặt món trước (tùy chọn)
                    </h3>
                    <p className="text-[11px] text-gray-500">Bếp chuẩn bị đúng giờ mong muốn khi quý khách check-in</p>
                  </div>
                  {preOrderItems.length > 0 && (
                    <span className="bg-orange-100 text-orange-800 text-xs font-black px-3 py-1 rounded-full">
                      {preOrderItems.length} món · {formatPrice(preOrderTotal)}
                    </span>
                  )}
                </div>

                {preOrderItems.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-2 text-xs">
                    <p className="font-bold text-amber-900">Giờ lên món mong muốn sau khi nhận bàn:</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { id: 'immediate', label: 'Ngay khi vào bàn' },
                        { id: 'offset_15', label: '+15 phút sau check-in' },
                        { id: 'offset_30', label: '+30 phút sau check-in' },
                        { id: 'custom', label: 'Chọn giờ cụ thể' },
                      ].map(mode => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setPreOrderServeMode(mode.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold border ${
                            preOrderServeMode === mode.id ? 'bg-amber-700 text-white border-amber-700' : 'bg-white text-gray-700 border-amber-200'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                      {preOrderServeMode === 'custom' && (
                        <input
                          type="time"
                          value={preOrderServeTime}
                          onChange={e => setPreOrderServeTime(e.target.value)}
                          className="rounded-xl border border-amber-300 bg-white px-2.5 py-1 font-bold"
                        />
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {menuItems.filter(m => m.available !== false).map(item => {
                    const selected = preOrderItems.find(p => p.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-2xl border-2 flex items-center gap-2.5 ${
                          selected ? 'border-orange-500 bg-orange-50/50' : 'border-gray-100 bg-gray-50'
                        }`}
                      >
                        <img src={item.image} alt={item.name} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <h5 className="font-black text-xs text-gray-900 truncate">{item.name}</h5>
                          <p className="text-xs font-bold text-orange-600">{formatPrice(item.price)}</p>
                        </div>
                        {selected ? (
                          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-orange-200">
                            <button type="button" onClick={() => changePreOrderQty(item.id, -1)} className="w-7 h-7 rounded-lg bg-gray-100 font-bold text-xs">-</button>
                            <span className="w-5 text-center font-black text-xs">{selected.quantity}</span>
                            <button type="button" onClick={() => changePreOrderQty(item.id, 1)} className="w-7 h-7 rounded-lg bg-[var(--brand)] text-[#1F1B16] font-bold text-xs">+</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => togglePreOrderItem(item)}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold hover:border-orange-500"
                          >
                            + Chọn
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="sticky bottom-0 z-10 -mx-4 sm:mx-0 flex gap-3 bg-white/95 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur">
                <button type="button" onClick={() => setCurrentStep(2)} className="py-3.5 px-6 rounded-2xl border-2 border-gray-200 font-bold text-xs text-gray-600">
                  Quay lại
                </button>
                <button type="button" onClick={() => setCurrentStep(4)} className="flex-1 min-h-11 bg-[var(--brand)] text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2">
                  Tiếp tục bước xác nhận <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* -------- STEP 4: THÔNG TIN LIÊN HỆ, CHÍNH SÁCH & CỌC VIETQR -------- */}
          {currentStep === 4 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-5">
              <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <User className="w-5 h-5 text-orange-500" /> 4. Thông tin liên lạc, Chính sách & Tiền cọc
              </h2>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Họ và tên quý khách *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    placeholder="VD: Nguyễn Văn An"
                    className="w-full border-2 border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-semibold focus:border-orange-500 outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Số điện thoại Việt Nam *</label>
                    <input
                      type="tel"
                      inputMode="tel"
                      required
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="0901234567"
                      className={`w-full border-2 rounded-2xl px-4 py-2.5 text-sm font-semibold outline-none ${
                        phone && !isValidVietnamPhone(phone) ? 'border-red-400 bg-red-50/40' : 'border-gray-200 focus:border-orange-500'
                      }`}
                    />
                    {phone && !isValidVietnamPhone(phone) && (
                      <p className="text-[11px] text-red-600 font-semibold mt-1">Nhập SĐT 10 số hợp lệ (03/05/07/08/09...)</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Email (tùy chọn)</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="khachhang@gmail.com"
                      className="w-full border-2 border-gray-200 rounded-2xl px-4 py-2.5 text-sm font-semibold focus:border-orange-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Tóm tắt đặt bàn & Cách tính tiền cọc */}
              <div className="bg-[var(--brand-soft)] border border-orange-200 rounded-2xl p-4 space-y-3 text-xs">
                <h4 className="font-black text-sm text-[#6B2B00] uppercase tracking-wider">Tóm tắt đặt bàn & Cách tính tiền cọc</h4>
                <div className="space-y-1 text-gray-800 border-b border-orange-200/70 pb-2.5">
                  <div className="flex justify-between"><span>Thời gian:</span><b>{bookingTime} · {bookingDate} (giữ {bookingConfig.tableDurationMinutes}p)</b></div>
                  <div className="flex justify-between"><span>Số khách:</span><b>{adults} người lớn, {children} trẻ em</b></div>
                  <div className="flex justify-between"><span>Bàn đã giữ:</span><b>{BOOKING_AREAS.find(a => a.id === selectedArea)?.name} · {selectedTableLabels}</b></div>
                  {needChildChair && <div className="flex justify-between"><span>Ghế trẻ em:</span><b>{childChairCount} ghế</b></div>}
                  {needWheelchair && <div className="flex justify-between"><span>Hỗ trợ:</span><b>Lối đi xe lăn</b></div>}
                  {occasion !== 'none' && (
                    <div className="flex justify-between">
                      <span>Dịp đặc biệt:</span>
                      <b>{SPECIAL_OCCASIONS.find(o => o.id === occasion)?.label}{decorOptions.length ? ` (${decorOptions.join(', ')})` : ''}</b>
                    </div>
                  )}
                  {dietaryTags.length > 0 && <div className="flex justify-between text-red-700"><span>Dị ứng / Kiêng:</span><b>{dietaryTags.join(', ')}</b></div>}
                  {preOrderItems.length > 0 && (
                    <div className="flex justify-between text-orange-800">
                      <span>Món đặt trước ({preOrderItems.length} món):</span>
                      <b>{formatPrice(preOrderTotal)}</b>
                    </div>
                  )}
                </div>

                {/* Chi tiết cách tính cọc */}
                <div className="space-y-1.5">
                  {depositInfo.breakdown.length > 0 ? (
                    <>
                      <p className="font-bold text-gray-700">Các mức cọc áp dụng (chọn mức cao nhất):</p>
                      {depositInfo.breakdown.map(row => (
                        <div key={row.id} className="flex justify-between text-gray-600">
                          <span>• {row.label}:</span>
                          <span className={row.amount === depositInfo.amount ? 'font-black text-[#A53F08]' : ''}>{formatPrice(row.amount)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-1.5 border-t border-orange-200">
                        <span className="font-black text-sm text-gray-900">Tiền cọc cần thanh toán (trừ vào hóa đơn):</span>
                        <span className="font-black text-xl text-[#A53F08]">{formatPrice(depositInfo.amount)}</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-emerald-700 font-bold">✓ Miễn phí đặt cọc cho lượt đặt bàn này.</p>
                  )}
                </div>
              </div>

              {/* Chính sách hủy / hoàn cọc & Checkbox đồng ý bắt buộc */}
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex items-start gap-2 text-gray-800">
                  <Shield className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-gray-900">Chính sách hủy & hoàn cọc:</p>
                    <p className="text-gray-600 mt-0.5">
                      • Hủy trước giờ hẹn từ <b>{bookingConfig.cancelPolicy.freeCancelHours} giờ</b> trở lên: hoàn <b>{bookingConfig.cancelPolicy.refundPercentBefore}%</b> tiền cọc.
                      <br />
                      • Hủy muộn hơn hoặc không đến sau ân hạn <b>{bookingConfig.gracePeriodMinutes} phút</b> (No-show): hoàn <b>{bookingConfig.cancelPolicy.refundPercentAfter}%</b> tiền cọc.
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-gray-200">
                  <input type="checkbox" checked={agreedTerms} onChange={e => setAgreedTerms(e.target.checked)} className="mt-0.5 h-4 w-4 accent-orange-600" />
                  <span className="font-semibold text-gray-800">
                    Tôi đã đọc và đồng ý với chính sách đặt bàn, tiền cọc và quy định hủy/hoàn cọc ở trên. *
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={agreedPrivacy} onChange={e => setAgreedPrivacy(e.target.checked)} className="mt-0.5 h-4 w-4 accent-orange-600" />
                  <span className="font-semibold text-gray-800">
                    Tôi đồng ý để nhà hàng xử lý dữ liệu cá nhân (Họ tên, SĐT, Email) nhằm xác nhận đặt bàn, gửi nhắc lịch và phục vụ tại quán. *
                  </span>
                </label>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setCurrentStep(3)} className="min-h-11 py-3 px-6 rounded-xl border border-gray-300 font-bold text-sm text-gray-700 hover:bg-gray-100">
                  Quay lại
                </button>
                {depositInfo.amount > 0 ? (
                  <button
                    type="button"
                    onClick={handleOpenDepositQR}
                    className="flex-1 min-h-12 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" /> Thanh toán cọc VietQR ({formatPrice(depositInfo.amount)})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinalSubmit}
                    className="flex-1 min-h-12 bg-[var(--brand)] hover:bg-[#D84F08] text-[#1F1B16] font-bold py-3 rounded-xl shadow-sm btn-press text-sm flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" /> Hoàn tất & Nhận mã Check-in QR
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ================= VIEW 2: TRA CỨU ĐẶT BÀN ================= */}
      {subView === 'lookup' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-6">
          <div>
            <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
              <Search className="w-5 h-5 text-orange-500" /> Tra cứu, Đổi lịch & Hủy đặt bàn
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Nhập số điện thoại và mã đặt bàn (VD: VN-202601) để xem hoặc thay đổi.</p>
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              setLookupSearched(true);
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <input
              type="tel"
              required
              value={lookupPhone}
              onChange={e => setLookupPhone(e.target.value)}
              placeholder="SĐT (VD: 0901234567)"
              className="rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-orange-500"
            />
            <input
              type="text"
              required
              value={lookupCode}
              onChange={e => setLookupCode(e.target.value)}
              placeholder="Mã đặt bàn (VD: VN-123456)"
              className="rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-orange-500"
            />
            <button type="submit" className="min-h-11 rounded-xl bg-[var(--brand)] text-[#1F1B16] font-bold text-sm px-4 btn-press">
              Tra cứu
            </button>
          </form>

          {lookupSearched && !lookupMatch && (
            <div className="rounded-2xl bg-gray-50 border border-gray-200 p-6 text-center text-xs text-gray-500">
              Không tìm thấy đặt bàn khớp với SĐT <b>{lookupPhone}</b> và mã <b>{lookupCode.toUpperCase()}</b>.
            </div>
          )}

          {lookupMatch && (() => {
            const stMeta = getBookingStatusMeta(lookupMatch.status);
            const canModify = ['pending_deposit', 'pending', 'confirmed'].includes(lookupMatch.status);
            const refundPreview = calculateCancelRefund({ booking: lookupMatch, bookingConfig });
            const tableNames = getBookingTableIds(lookupMatch)
              .map(id => tables.find(t => Number(t.id) === id)?.name || `Bàn ${id}`)
              .join(' + ');

            return (
              <div className="border border-gray-200 rounded-2xl p-5 space-y-4 bg-gray-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-3">
                  <div>
                    <span className="font-mono font-black text-lg text-orange-700">{lookupMatch.code}</span>
                    <p className="font-bold text-sm text-gray-900">{lookupMatch.name} · {lookupMatch.phone}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-black border ${stMeta.badgeClass}`}>
                    {stMeta.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                  <div>📅 Ngày giờ: <b>{lookupMatch.time} · {lookupMatch.date}</b></div>
                  <div>👥 Số khách: <b>{(lookupMatch.adults || 0) + (lookupMatch.children || 0)} khách</b></div>
                  <div>🪑 Bàn: <b>{tableNames || 'Sắp xếp tại quầy'}</b></div>
                  <div>💰 Tiền cọc: <b>{lookupMatch.deposit > 0 ? `${formatPrice(lookupMatch.deposit)} (${lookupMatch.depositPaid ? 'Đã thu' : 'Chờ xác nhận'})` : 'Miễn cọc'}</b></div>
                </div>

                {lookupMatch.status === 'cancelled' && (
                  <div className="rounded-xl bg-gray-100 border border-gray-300 p-3 text-xs text-gray-700 font-bold">
                    Đã hủy · {lookupMatch.depositAction === 'refund' ? `Hoàn cọc ${formatPrice(lookupMatch.refundAmount || 0)}` : lookupMatch.depositAction === 'keep' ? 'Giữ tiền cọc theo chính sách' : 'Không phát sinh hoàn cọc'}
                  </div>
                )}

                {lookupMatch.status === 'no_show' && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800 font-bold">
                    No-show (không đến sau thời gian ân hạn {bookingConfig.gracePeriodMinutes} phút)
                    {lookupMatch.depositPaid && lookupMatch.deposit > 0 ? ` · Mất cọc ${formatPrice(lookupMatch.deposit)}` : ''}
                  </div>
                )}

                {canModify && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => setBookingPassId(lookupMatch.code)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold flex items-center gap-1.5"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Xem mã QR
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEditLookup(lookupMatch)}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Đổi giờ / số khách / bàn
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelConfirmId(cancelConfirmId === lookupMatch.id ? null : lookupMatch.id)}
                      className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Hủy đặt bàn
                    </button>
                  </div>
                )}

                {/* Form đổi giờ / số khách / bàn */}
                {editingLookupId === lookupMatch.id && (
                  <div className="bg-white border border-blue-200 rounded-2xl p-4 space-y-3 text-xs">
                    <h4 className="font-black text-blue-900">Đổi thông tin lịch hẹn</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="font-bold">Ngày
                        <input type="date" min={todayStr} max={maxBookingDate} value={editForm.date}
                          onChange={e => setEditForm(f => ({ ...f, date: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-1.5" />
                      </label>
                      <label className="font-bold">Giờ
                        <input type="time" value={editForm.time}
                          onChange={e => setEditForm(f => ({ ...f, time: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-1.5" />
                      </label>
                      <label className="font-bold">Người lớn
                        <input type="number" min="1" value={editForm.adults}
                          onChange={e => setEditForm(f => ({ ...f, adults: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-1.5" />
                      </label>
                      <label className="font-bold">Trẻ em
                        <input type="number" min="0" value={editForm.children}
                          onChange={e => setEditForm(f => ({ ...f, children: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-gray-200 px-2 py-1.5" />
                      </label>
                    </div>
                    <div>
                      <p className="font-bold mb-1">Khung giờ còn trống ngày {editForm.date}:</p>
                      {!editSlotSchedule.isOpen ? (
                        <p className="text-red-600 font-semibold">{editSlotSchedule.closedReason}</p>
                      ) : editSlotSchedule.allSlots.filter(s => s.available).length === 0 ? (
                        <p className="text-amber-700 font-semibold">Không còn khung giờ trống hợp lệ cho số khách này.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {editSlotSchedule.allSlots.filter(s => s.available).map(slot => (
                            <button
                              key={slot.time}
                              type="button"
                              onClick={() => setEditForm(f => ({ ...f, time: slot.time, tableIds: [] }))}
                              className={`px-2.5 py-1 rounded-lg border font-bold ${
                                editForm.time === slot.time ? 'bg-orange-600 text-white border-orange-600' : 'bg-gray-50 border-gray-200 text-gray-700'
                              }`}
                            >
                              {slot.time}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-bold mb-1">Chọn bàn còn trống ({editAvailableTables.length} bàn):</p>
                      <div className="flex flex-wrap gap-1.5">
                        {editAvailableTables.map(t => {
                          const active = editForm.tableIds.includes(t.id);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setEditForm(f => ({
                                ...f,
                                tableIds: active ? f.tableIds.filter(id => id !== t.id) : [...f.tableIds, t.id],
                              }))}
                              className={`px-2.5 py-1 rounded-lg border font-bold ${
                                active ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 border-gray-200 text-gray-700'
                              }`}
                            >
                              {t.name} ({t.capacity} chỗ)
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleSaveLookupEdit(lookupMatch)} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">Lưu thay đổi</button>
                      <button type="button" onClick={() => setEditingLookupId(null)} className="px-4 py-2 rounded-xl bg-gray-100 font-bold">Đóng</button>
                    </div>
                  </div>
                )}

                {/* Khung hủy theo đúng chính sách (hiện số tiền hoàn) */}
                {cancelConfirmId === lookupMatch.id && (
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-2.5 text-xs">
                    <h4 className="font-black text-red-900">Xác nhận hủy đặt bàn theo chính sách</h4>
                    <p className="text-gray-700">
                      • Thời gian còn lại trước giờ hẹn: <b>{refundPreview.hoursUntilBooking > 0 ? `${refundPreview.hoursUntilBooking.toFixed(1)} giờ` : 'Đã quá giờ hẹn'}</b>
                      <br />
                      • Quy định: {refundPreview.policySummary}
                    </p>
                    <div className="bg-white rounded-xl p-2.5 border border-red-200 flex items-center justify-between">
                      <span className="font-bold text-gray-700">Số tiền cọc được hoàn:</span>
                      <span className="font-black text-base text-emerald-700">{formatPrice(refundPreview.refundAmount)}</span>
                    </div>
                    {refundPreview.retainedAmount > 0 && (
                      <p className="text-red-700 font-semibold">
                        ⚠️ Do hủy sát giờ (dưới {bookingConfig.cancelPolicy.freeCancelHours} giờ), tiền cọc không hoàn lại là {formatPrice(refundPreview.retainedAmount)}.
                      </p>
                    )}
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={e => setCancelReason(e.target.value)}
                      placeholder="Lý do hủy (tùy chọn)..."
                      className="w-full rounded-xl border border-red-200 bg-white px-3 py-2"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          cancelBooking(lookupMatch.id, 'auto', 'customer', cancelReason);
                          setCancelConfirmId(null);
                          setCancelReason('');
                        }}
                        className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold"
                      >
                        Xác nhận hủy ngay
                      </button>
                      <button type="button" onClick={() => setCancelConfirmId(null)} className="px-4 py-2 rounded-xl bg-white border border-gray-200 font-bold">
                        Giữ lại bàn
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ================= VIEW 3: HÀNG ĐỢI NHẮC LỊCH & THÔNG BÁO ================= */}
      {subView === 'notifications' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 max-w-2xl mx-auto space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-lg text-gray-900 flex items-center gap-2">
                <Bell className="w-5 h-5 text-orange-500" /> Hàng đợi Nhắc lịch & Thông báo
              </h2>
              <p className="text-xs text-gray-500">
                Nhắc lịch tự động trước 1 ngày & trước 2 giờ · TODO(6F): tích hợp gửi SMS/Zalo ZNS từ queue
              </p>
            </div>
            <input
              type="text"
              value={notifQuery}
              onChange={e => setNotifQuery(e.target.value)}
              placeholder="Lọc theo SĐT / mã VN-..."
              className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-medium outline-none focus:border-orange-500 sm:w-52"
            />
          </div>

          {filteredNotifications.length === 0 ? (
            <p className="text-center text-gray-400 py-10 text-xs">Chưa có nhắc lịch nào phù hợp trong hàng đợi.</p>
          ) : (
            <div className="space-y-3">
              {filteredNotifications.map(notif => (
                <div key={notif.id} className="p-4 rounded-2xl border border-gray-200 bg-gray-50 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-gray-900">{notif.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      notif.status === 'confirmed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : notif.status === 'cancelled_by_customer'
                        ? 'bg-gray-200 text-gray-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {notif.status === 'confirmed' ? 'Khách đã xác nhận đến' : notif.status === 'cancelled_by_customer' ? 'Đã hủy' : 'Đang chờ phản hồi'}
                    </span>
                  </div>
                  <p className="text-gray-700">{notif.message}</p>
                  <p className="text-[11px] text-gray-500">
                    📱 Gửi tới: <b>{notif.phone}</b> · Lịch gửi: {new Date(notif.scheduledAt).toLocaleString('vi-VN')}
                  </p>
                  {(notif.status === 'queued' || notif.status === 'sent') && (notif.type === 'remind_1d' || notif.type === 'remind_2h') && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => respondBookingNotification(notif.id, 'confirm')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                      >
                        ✓ Xác nhận sẽ đến
                      </button>
                      <button
                        type="button"
                        onClick={() => respondBookingNotification(notif.id, 'cancel')}
                        className="px-3 py-1.5 rounded-xl bg-white border border-red-200 text-red-700 font-bold"
                      >
                        Hủy lịch đặt bàn
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= MODAL: THẺ QR CHECK-IN ĐẶT BÀN ================= */}
      {liveBookingPass && (
        <Modal
          isOpen
          onClose={() => setBookingPassId(null)}
          title="Vé Đặt Bàn & Mã Check-in QR"
          description="Xuất trình mã QR này cho lễ tân khi đến nhà hàng."
          width="460px"
          footer={(
            <button
              type="button"
              onClick={() => setBookingPassId(null)}
              className="ui-button ui-button--primary w-full"
            >
              Đóng
            </button>
          )}
        >
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-black border ${getBookingStatusMeta(liveBookingPass.status).badgeClass}`}>
                {getBookingStatusMeta(liveBookingPass.status).label}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-bold text-gray-500 uppercase">Mã đặt bàn</p>
              <p className="font-mono text-3xl font-black text-orange-600 tracking-widest mt-0.5">
                {liveBookingPass.code}
              </p>
            </div>

            {/* Offline SVG QR Check-in lớn */}
            <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-3xl p-4 flex flex-col items-center">
              <img
                src={createQrSvgDataUrl(liveBookingPass.code)}
                alt={`QR Check-in ${liveBookingPass.code}`}
                className="h-56 w-56 max-w-full rounded-xl object-contain bg-white p-2 border border-gray-200"
              />
              <p className="text-[11px] text-gray-500 mt-2">
                {liveBookingPass.date} lúc <b>{liveBookingPass.time}</b> · {(liveBookingPass.adults || 0) + (liveBookingPass.children || 0)} khách
              </p>
            </div>

            {liveBookingPass.status === 'pending_deposit' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-900 font-semibold text-left">
                ⏳ Thu ngân đang đối soát khoản cọc <b>{formatPrice(liveBookingPass.deposit)}</b>. Trạng thái sẽ tự chuyển sang <b>Đã xác nhận</b> ngay sau khi thu ngân bấm xác nhận nhận cọc.
              </div>
            )}

            {/* Action buttons: Lưu ảnh, Thêm vào lịch (.ics), Chỉ đường */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDownloadTicketPng(liveBookingPass)}
                className="min-h-11 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold flex flex-col items-center justify-center gap-1 py-2"
              >
                <Download className="w-4 h-4 text-orange-600" />
                <span>Lưu ảnh</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadIcs(liveBookingPass)}
                className="min-h-11 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold flex flex-col items-center justify-center gap-1 py-2"
              >
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Thêm vào lịch</span>
              </button>
              <a
                href={restaurantInfo?.googleMapsUrl || 'https://maps.google.com'}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-11 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold flex flex-col items-center justify-center gap-1 py-2 text-gray-900"
              >
                <Navigation className="w-4 h-4 text-emerald-600" />
                <span>Chỉ đường</span>
              </a>
            </div>

            {/* Hướng dẫn đỗ xe */}
            {restaurantInfo?.parkingGuide && (
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 text-left text-xs space-y-1">
                <p className="font-bold text-blue-900 flex items-center gap-1.5">
                  <Car className="w-4 h-4 text-blue-600" /> Hướng dẫn đỗ xe:
                </p>
                <p className="text-[11px] text-blue-800">{restaurantInfo.parkingGuide}</p>
              </div>
            )}

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3 text-left text-[11px] text-gray-600 space-y-0.5">
              <p className="font-bold text-gray-800 flex items-center gap-1">
                <Send className="w-3.5 h-3.5 text-orange-600" /> Nhắc lịch tự động đã được xếp hàng đợi:
              </p>
              <p>📱 SĐT: <b>{liveBookingPass.phone}</b> (nhắc trước 1 ngày & 2 giờ)</p>
              {liveBookingPass.email && <p>📧 Email: <b>{liveBookingPass.email}</b></p>}
            </div>
          </div>
        </Modal>
      )}

      {/* ================= MODAL: THANH TOÁN TIỀN CỌC VIETQR ĐỘNG ================= */}
      <VietQRPaymentModal
        isOpen={showDepositQR}
        mode="customer"
        hideTip
        expiresAt={activeHold?.expiresAt || null}
        expiryLabel="Giữ chỗ & QR hết hạn sau"
        title="Thanh Toán Cọc Đặt Bàn"
        contextLabel={`MÃ ${pendingBookingCode || 'DATBAN'} · ${bookingTime} ${bookingDate}`}
        transferContentOverride={`COC ${pendingBookingCode || 'DATBAN'}`}
        claimButtonLabel="Tôi đã chuyển khoản cọc"
        tableNumber={selectedTableIds[0] || 1}
        orderId={`COC-${pendingBookingCode || 'DATBAN'}`}
        amount={depositInfo.amount}
        onClose={() => setShowDepositQR(false)}
        onNotifyTransfer={handleCustomerDepositTransferClaim}
      />
    </div>
  );
};

export default BookingView;
