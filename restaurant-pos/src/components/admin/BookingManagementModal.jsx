import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar, QrCode, CheckCircle, XCircle, AlertTriangle, Search, Clock,
  Phone, MessageSquare, Edit3, Plus, Ban, Users, ShieldAlert, Crown,
  Camera, Utensils, BellRing, Trash2
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { formatPrice } from '../../data/mockData';
import { getVietnamDateKey } from '../../utils/restaurantSelectors';
import {
  BOOKING_AREAS,
  getBookingStatusMeta,
  getBookingAlerts,
  getBookingTableIds,
  getBookingWindow,
  parseTimeToMinutes,
  normalizePhone,
  calculateBookingDeposit,
} from '../../utils/bookingEngine';
import Modal, { useModalPresence } from '../ui/Modal';

const TIMELINE_START_HOUR = 10;
const TIMELINE_END_HOUR = 23;
const TIMELINE_HOURS = Array.from({ length: TIMELINE_END_HOUR - TIMELINE_START_HOUR }, (_, i) => TIMELINE_START_HOUR + i);

const BookingManagementModal = ({ isOpen, onClose }) => {
  const {
    bookings,
    tables,
    tableSessions,
    bookingHolds,
    blockedSlots,
    bookingWaitlist,
    customerProfiles,
    bookingConfig,
    isTableAvailable,
    createBooking,
    updateBooking,
    approveBooking,
    confirmBookingDeposit,
    settleBookingDeposit,
    cancelBooking,
    markBookingNoShow,
    checkInBooking,
    dispatchBookingPreOrders,
    addWaitlistEntry,
    notifyWaitlistEntry,
    updateWaitlistStatus,
    addBlockedSlot,
    removeBlockedSlot,
    emergencyCloseAndCancel,
    updateCustomerProfile,
    addToast,
  } = useRestaurant();

  const isPresent = useModalPresence(isOpen);
  const todayStr = getVietnamDateKey(new Date());
  const tomorrowDate = new Date(`${todayStr}T12:00:00+07:00`);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = getVietnamDateKey(tomorrowDate);

  // Main section tabs: 'list' | 'timeline' | 'waitlist' | 'blocks' | 'customers'
  const [viewMode, setViewMode] = useState('list');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [timelineDate, setTimelineDate] = useState(todayStr);

  // Quick Check-in & Camera QR Scanner (BarcodeDetector + manual fallback)
  const [checkInCode, setCheckInCode] = useState('');
  const [checkInTableIds, setCheckInTableIds] = useState([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Manual counter booking form
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualForm, setManualForm] = useState({
    name: '',
    phone: '',
    date: todayStr,
    time: '19:00',
    adults: 2,
    children: 0,
    area: 'indoor',
    tableIds: [],
    note: '',
    depositPaid: true,
    manualDeposit: '',
  });

  // Inline Edit / Reassign table modal state
  const [editingBooking, setEditingBooking] = useState(null);
  const [editPatch, setEditPatch] = useState({ date: '', time: '', adults: 2, children: 0, tableIds: [], note: '' });

  // Waitlist form
  const [waitlistForm, setWaitlistForm] = useState({ name: '', phone: '', guests: 2, area: 'indoor', preferredTime: '19:00', note: '' });

  // Event block & emergency closure state
  const [blockForm, setBlockForm] = useState({ date: todayStr, startTime: '18:00', endTime: '22:00', area: 'vip', tableId: '', reason: 'Tiệc riêng công ty' });
  const [emergencyForm, setEmergencyForm] = useState({ date: todayStr, startTime: '00:00', endTime: '23:59', area: 'all', reason: 'Sự cố kỹ thuật / Đóng cửa đột xuất' });

  // Customer search
  const [customerSearch, setCustomerSearch] = useState('');
  const [activeWaitlistId, setActiveWaitlistId] = useState(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return undefined;
    setNowTick(Date.now());
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  // Stop camera stream cleanly
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  };

  useEffect(() => {
    if (!isOpen) stopCamera();
    return () => stopCamera();
  }, [isOpen]);

  useEffect(() => {
    if (!scannerOpen) return undefined;
    let active = true;
    let rafId = null;

    const startScan = async () => {
      setScannerError('');
      if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
        setScannerError('Trình duyệt này chưa hỗ trợ BarcodeDetector. Vui lòng nhập mã VN-xxxxxx thủ công.');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError('Không thể truy cập camera trên thiết bị này. Vui lòng nhập mã thủ công.');
        return;
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const tick = async () => {
          if (!active || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                setCheckInCode(String(codes[0].rawValue).trim().toUpperCase());
                stopCamera();
                addToast(`📷 Đã quét mã: ${codes[0].rawValue}`, 'success');
                return;
              }
            }
          } catch {
            // keep scanning
          }
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      } catch {
        setScannerError('Không mở được camera (thiếu quyền hoặc không có camera). Hãy nhập mã thủ công.');
      }
    };

    startScan();
    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [scannerOpen, addToast]);

  const alerts = useMemo(
    () => getBookingAlerts({ bookings, bookingConfig, now: nowTick }),
    [bookings, bookingConfig, nowTick]
  );

  // Match check-in code preview
  const matchedCheckInBooking = useMemo(() => {
    const clean = checkInCode.trim().toUpperCase();
    if (!clean) return null;
    return bookings.find(b => (
      String(b.code || '').toUpperCase() === clean || String(b.id || '').toUpperCase() === clean
    )) || null;
  }, [checkInCode, bookings]);

  useEffect(() => {
    if (matchedCheckInBooking) {
      const assigned = getBookingTableIds(matchedCheckInBooking);
      setCheckInTableIds(assigned.length > 0 ? assigned : [tables.find(t => t.status === 'available')?.id || 1]);
    }
  }, [matchedCheckInBooking, tables]);

  const getCustomerProfile = (phone) => {
    const norm = normalizePhone(phone);
    return customerProfiles.find(p => normalizePhone(p.phone) === norm) || null;
  };

  // Manual form auto-lookup profile
  const manualMatchedProfile = useMemo(
    () => (manualForm.phone.length >= 9 ? getCustomerProfile(manualForm.phone) : null),
    [manualForm.phone, customerProfiles]
  );

  useEffect(() => {
    if (manualMatchedProfile && !manualForm.name) {
      setManualForm(f => ({ ...f, name: manualMatchedProfile.name }));
    }
  }, [manualMatchedProfile, manualForm.name]);

  // Filtered bookings list
  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings
      .filter(b => {
        const matchStatus = statusFilter === 'all' || b.status === statusFilter;
        const matchDate = !dateFilter || b.date === dateFilter;
        const matchQ = !q
          || String(b.name || '').toLowerCase().includes(q)
          || String(b.phone || '').toLowerCase().includes(q)
          || String(b.code || b.id || '').toLowerCase().includes(q);
        return matchStatus && matchDate && matchQ;
      })
      .sort((a, b) => {
        const da = `${a.date || ''} ${a.time || ''}`;
        const db = `${b.date || ''} ${b.time || ''}`;
        return db.localeCompare(da);
      });
  }, [bookings, statusFilter, dateFilter, searchQuery]);

  const statusCounts = useMemo(() => ({
    all: bookings.length,
    pending_deposit: bookings.filter(b => b.status === 'pending_deposit').length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    checked_in: bookings.filter(b => b.status === 'checked_in').length,
    completed: bookings.filter(b => b.status === 'completed').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length,
    no_show: bookings.filter(b => b.status === 'no_show').length,
  }), [bookings]);

  if (!isPresent) return null;

  const handleQuickCheckIn = (e) => {
    e.preventDefault();
    if (!checkInCode.trim()) return;
    const ok = checkInBooking(checkInCode, checkInTableIds.length > 0 ? checkInTableIds : undefined);
    if (ok) {
      setCheckInCode('');
      setCheckInTableIds([]);
    }
  };

  const handleCreateManualBooking = (e) => {
    e.preventDefault();
    const totalGuests = Number(manualForm.adults || 1) + Number(manualForm.children || 0);
    const calcDep = calculateBookingDeposit({ area: manualForm.area, totalGuests, bookingConfig });
    const res = createBooking({
      name: manualForm.name,
      phone: manualForm.phone,
      date: manualForm.date,
      time: manualForm.time,
      adults: Number(manualForm.adults),
      children: Number(manualForm.children),
      area: manualForm.area,
      tableIds: manualForm.tableIds,
      tableId: manualForm.tableIds[0] || null,
      note: manualForm.note,
      notes: manualForm.note,
      manualDeposit: manualForm.manualDeposit !== '' ? Number(manualForm.manualDeposit) : calcDep.amount,
      depositPaid: manualForm.depositPaid,
      status: 'confirmed',
      isManualStaffBooking: true,
      allowBlacklisted: true,
    });
    if (!res.ok) {
      addToast(`❌ ${res.error}`, 'error');
      return;
    }
    if (activeWaitlistId) {
      updateWaitlistStatus(activeWaitlistId, 'seated');
      setActiveWaitlistId(null);
    }
    setShowManualForm(false);
    setManualForm({
      name: '', phone: '', date: todayStr, time: '19:00', adults: 2, children: 0,
      area: 'indoor', tableIds: [], note: '', depositPaid: true, manualDeposit: '',
    });
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingBooking) return;
    const res = updateBooking(editingBooking.id, {
      date: editPatch.date,
      time: editPatch.time,
      adults: Number(editPatch.adults),
      children: Number(editPatch.children),
      tableIds: editPatch.tableIds,
      tableId: editPatch.tableIds[0] || null,
      note: editPatch.note,
      notes: editPatch.note,
      isManualStaffEdit: true,
    });
    if (!res.ok) {
      addToast(`❌ ${res.error}`, 'error');
      return;
    }
    setEditingBooking(null);
  };

  const manualWindow = getBookingWindow(manualForm.date, manualForm.time, bookingConfig.tableDurationMinutes);
  const editWindow = editingBooking ? getBookingWindow(editPatch.date, editPatch.time, bookingConfig.tableDurationMinutes) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Quản lý Đặt bàn, Check-in & Điều phối bàn"
      description="Danh sách, lịch timeline theo bàn, quét QR check-in, xử lý cọc, waitlist & chặn sự kiện."
      width="1240px"
      className="animate-scale-up"
    >
      <div className="flex flex-col h-full space-y-3">
        {/* Cảnh báo thông minh (Sắp đến 30p, Trễ quá ân hạn 15p, Chờ cọc sắp hết hạn) */}
        {(alerts.upcomingSoon.length > 0 || alerts.latePastGrace.length > 0 || alerts.expiringDepositHolds.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            {alerts.latePastGrace.length > 0 && (
              <div className="bg-red-50 border border-red-300 rounded-xl p-2.5 space-y-1">
                <p className="font-black text-red-800 flex items-center gap-1">
                  <AlertTriangle className="w-4 h-4" /> Trễ quá ân hạn ({alerts.latePastGrace.length})
                </p>
                {alerts.latePastGrace.slice(0, 2).map(({ booking, lateMinutes }) => (
                  <div key={booking.id} className="flex items-center justify-between gap-2 bg-white rounded-lg px-2 py-1 border border-red-200">
                    <span className="truncate font-semibold">{booking.name} ({booking.time} · trễ {lateMinutes}p)</span>
                    <button type="button" onClick={() => markBookingNoShow(booking.id)} className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded font-black flex-shrink-0">
                      No-show
                    </button>
                  </div>
                ))}
              </div>
            )}
            {alerts.upcomingSoon.length > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 space-y-1">
                <p className="font-black text-blue-900 flex items-center gap-1">
                  <BellRing className="w-4 h-4" /> Khách sắp đến trong 30p ({alerts.upcomingSoon.length})
                </p>
                {alerts.upcomingSoon.slice(0, 2).map(({ booking, minutesUntil }) => (
                  <div key={booking.id} className="flex items-center justify-between gap-2 bg-white rounded-lg px-2 py-1 border border-blue-100">
                    <span className="truncate font-semibold">{booking.name} · còn {minutesUntil}p</span>
                    <button type="button" onClick={() => setCheckInCode(booking.code)} className="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded font-black flex-shrink-0">
                      Check-in
                    </button>
                  </div>
                ))}
              </div>
            )}
            {alerts.expiringDepositHolds.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 space-y-1">
                <p className="font-black text-amber-900 flex items-center gap-1">
                  <Clock className="w-4 h-4" /> Chờ nhận cọc sắp hết hạn ({alerts.expiringDepositHolds.length})
                </p>
                {alerts.expiringDepositHolds.slice(0, 2).map(({ booking, minutesLeft, expired }) => (
                  <div key={booking.id} className="flex items-center justify-between gap-2 bg-white rounded-lg px-2 py-1 border border-amber-200">
                    <span className="truncate font-semibold">
                      {booking.code} · {formatPrice(booking.deposit)} ({expired ? 'Hết hạn giữ' : `còn ${minutesLeft}p`})
                    </span>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button type="button" onClick={() => confirmBookingDeposit(booking.id)} className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-black">
                        Đã nhận cọc
                      </button>
                      {expired && (
                        <button type="button" onClick={() => cancelBooking(booking.id, 'none', 'staff', 'Hết hạn giữ bàn chờ cọc')} className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded font-black">
                          Nhả bàn
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Thanh Check-in nhanh & Quét QR + Nút đặt bàn thủ công */}
        <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3 space-y-2.5">
          <form onSubmit={handleQuickCheckIn} className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-purple-900">
              <QrCode className="w-4 h-4 text-purple-600" />
              <span>Check-in nhanh:</span>
            </div>
            <input
              type="text"
              value={checkInCode}
              onChange={e => setCheckInCode(e.target.value)}
              placeholder="Nhập / quét mã VN-xxxxxx..."
              className="flex-1 min-w-[180px] px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs font-mono font-bold outline-none focus:border-purple-500"
            />
            <button
              type="button"
              onClick={() => (scannerOpen ? stopCamera() : setScannerOpen(true))}
              className="px-3 py-1.5 rounded-xl bg-white border border-purple-300 text-purple-800 text-xs font-bold flex items-center gap-1"
            >
              <Camera className="w-3.5 h-3.5" /> {scannerOpen ? 'Tắt Camera' : 'Quét QR'}
            </button>
            <select
              value={checkInTableIds[0] || ''}
              onChange={e => setCheckInTableIds(e.target.value ? [Number(e.target.value)] : [])}
              className="bg-white border border-purple-200 rounded-xl px-2.5 py-1.5 text-xs font-bold"
            >
              <option value="">Tự động theo lịch / Bàn trống</option>
              {tables.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.capacity} chỗ · {t.status === 'occupied' ? 'Có khách' : 'Trống'})
                </option>
              ))}
            </select>
            <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-1.5 rounded-xl text-xs font-black btn-press">
              Check-in & Mở bàn
            </button>
            <button
              type="button"
              onClick={() => setShowManualForm(v => !v)}
              className="bg-[var(--brand)] text-[#1F1B16] px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 btn-press"
            >
              <Plus className="w-3.5 h-3.5" /> Đặt bàn tại quầy
            </button>
          </form>

          {scannerOpen && (
            <div className="bg-white border border-purple-200 rounded-xl p-3 flex flex-col sm:flex-row items-center gap-3 text-xs">
              <video ref={videoRef} className="w-48 h-36 rounded-lg bg-black object-cover" muted playsInline />
              <div className="space-y-1">
                <p className="font-bold text-purple-900">Đưa mã QR của khách vào trước camera để quét tự động</p>
                {scannerError && <p className="text-red-600 font-semibold">{scannerError}</p>}
              </div>
            </div>
          )}

          {matchedCheckInBooking && (
            <div className="bg-white border border-purple-200 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-black text-purple-900">
                  Khớp đặt bàn {matchedCheckInBooking.code}: {matchedCheckInBooking.name} ({matchedCheckInBooking.phone}) · {(matchedCheckInBooking.adults || 0) + (matchedCheckInBooking.children || 0)} khách
                </p>
                <p className="text-gray-600">
                  Giờ hẹn: <b>{matchedCheckInBooking.time}</b> · Cọc: <b>{formatPrice(matchedCheckInBooking.deposit || 0)}</b> ({matchedCheckInBooking.depositPaid ? 'Đã thu' : 'Chưa thu'})
                  {matchedCheckInBooking.preOrders?.length > 0 && ` · Có ${matchedCheckInBooking.preOrders.length} món đặt trước`}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {tables.filter(t => t.status === 'available' || t.status === 'reserved').map(t => {
                  const selected = checkInTableIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCheckInTableIds(prev => (
                        selected ? prev.filter(id => id !== t.id) : [...prev, t.id]
                      ))}
                      className={`px-2 py-1 rounded-lg border font-bold ${
                        selected ? 'bg-purple-600 text-white border-purple-600' : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      {t.name} ({t.capacity})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Form Đặt bàn thủ công tại quầy */}
        {showManualForm && (
          <form onSubmit={handleCreateManualBooking} className="bg-orange-50 border border-orange-200 rounded-2xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-orange-950 uppercase">➕ Tạo đặt bàn thủ công tại quầy (Khách gọi điện / Khách quen)</h4>
              <button type="button" onClick={() => setShowManualForm(false)} className="text-gray-500 font-bold">Đóng</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input type="tel" required placeholder="SĐT *" value={manualForm.phone} onChange={e => setManualForm(f => ({ ...f, phone: e.target.value }))} className="px-3 py-2 bg-white border rounded-xl font-bold" />
              <input type="text" required placeholder="Họ tên *" value={manualForm.name} onChange={e => setManualForm(f => ({ ...f, name: e.target.value }))} className="px-3 py-2 bg-white border rounded-xl font-bold" />
              <input type="date" required value={manualForm.date} onChange={e => setManualForm(f => ({ ...f, date: e.target.value }))} className="px-3 py-2 bg-white border rounded-xl font-bold" />
              <input type="time" required value={manualForm.time} onChange={e => setManualForm(f => ({ ...f, time: e.target.value }))} className="px-3 py-2 bg-white border rounded-xl font-bold" />
              <label className="font-bold">Người lớn
                <input type="number" min="1" value={manualForm.adults} onChange={e => setManualForm(f => ({ ...f, adults: e.target.value }))} className="mt-0.5 w-full px-3 py-1.5 bg-white border rounded-xl" />
              </label>
              <label className="font-bold">Trẻ em
                <input type="number" min="0" value={manualForm.children} onChange={e => setManualForm(f => ({ ...f, children: e.target.value }))} className="mt-0.5 w-full px-3 py-1.5 bg-white border rounded-xl" />
              </label>
              <label className="font-bold">Khu vực
                <select value={manualForm.area} onChange={e => setManualForm(f => ({ ...f, area: e.target.value, tableIds: [] }))} className="mt-0.5 w-full px-3 py-1.5 bg-white border rounded-xl">
                  {BOOKING_AREAS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              <label className="font-bold">Tiền cọc (để trống = tự tính)
                <input type="number" min="0" step="50000" placeholder="Tự động" value={manualForm.manualDeposit} onChange={e => setManualForm(f => ({ ...f, manualDeposit: e.target.value }))} className="mt-0.5 w-full px-3 py-1.5 bg-white border rounded-xl" />
              </label>
            </div>
            {manualMatchedProfile && (
              <div className={`rounded-xl px-3 py-2 font-bold flex items-center gap-2 ${
                manualMatchedProfile.blacklisted || manualMatchedProfile.noShowCount >= bookingConfig.noShowWarningThreshold
                  ? 'bg-red-100 text-red-800 border border-red-300'
                  : 'bg-blue-100 text-blue-900'
              }`}>
                <span>Hồ sơ khách: <b>{manualMatchedProfile.name}</b></span>
                {manualMatchedProfile.vip && <span className="bg-amber-400 text-black px-1.5 py-0.5 rounded text-[10px]">👑 VIP</span>}
                {manualMatchedProfile.blacklisted && <span className="bg-red-600 text-white px-1.5 py-0.5 rounded text-[10px]">🚫 BLACKLIST</span>}
                {manualMatchedProfile.noShowCount > 0 && <span>· Đã No-show: {manualMatchedProfile.noShowCount} lần</span>}
              </div>
            )}
            <div>
              <p className="font-bold text-gray-700 mb-1">Chọn bàn trống (chọn nhiều để ghép bàn):</p>
              <div className="flex flex-wrap gap-1.5">
                {tables.filter(t => isTableAvailable(t.id, manualWindow.start, manualWindow.end)).map(t => {
                  const active = manualForm.tableIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setManualForm(f => ({
                        ...f,
                        tableIds: active ? f.tableIds.filter(id => id !== t.id) : [...f.tableIds, t.id],
                      }))}
                      className={`px-2.5 py-1 rounded-lg border font-bold ${
                        active ? 'bg-orange-600 text-white border-orange-600' : 'bg-white border-gray-200'
                      }`}
                    >
                      {t.name} ({t.capacity} chỗ · {t.area})
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input type="text" placeholder="Ghi chú (sinh nhật, dị ứng...)" value={manualForm.note} onChange={e => setManualForm(f => ({ ...f, note: e.target.value }))} className="flex-1 min-w-[200px] px-3 py-2 bg-white border rounded-xl" />
              <label className="flex items-center gap-1.5 font-bold">
                <input type="checkbox" checked={manualForm.depositPaid} onChange={e => setManualForm(f => ({ ...f, depositPaid: e.target.checked }))} className="accent-emerald-600" />
                Đã thu cọc / Miễn cọc
              </label>
              <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-black">Lưu đặt bàn</button>
            </div>
          </form>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-gray-200 flex-shrink-0">
          {[
            { id: 'list', label: `Danh sách (${bookings.length})` },
            { id: 'timeline', label: 'Lịch Timeline theo bàn' },
            { id: 'waitlist', label: `Danh sách chờ (${bookingWaitlist.filter(w => w.status === 'waiting' || w.status === 'notified').length})` },
            { id: 'blocks', label: `Chặn lịch & Đóng cửa (${blockedSlots.length})` },
            { id: 'customers', label: `Hồ sơ khách (${customerProfiles.length})` },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                viewMode === tab.id ? 'bg-dark-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ================= TAB 1: DANH SÁCH ĐẶT BÀN ================= */}
        {viewMode === 'list' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            {/* Filters & Search */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-3 rounded-2xl border border-gray-200">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {[
                  { id: 'all', label: `Tất cả (${statusCounts.all})` },
                  { id: 'pending_deposit', label: `Chờ cọc (${statusCounts.pending_deposit})` },
                  { id: 'confirmed', label: `Đã xác nhận (${statusCounts.confirmed})` },
                  { id: 'checked_in', label: `Đã check-in (${statusCounts.checked_in})` },
                  { id: 'completed', label: `Hoàn tất (${statusCounts.completed})` },
                  { id: 'cancelled', label: `Đã hủy (${statusCounts.cancelled})` },
                  { id: 'no_show', label: `No-show (${statusCounts.no_show})` },
                ].map(st => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${
                      statusFilter === st.id ? 'bg-orange-600 text-white' : 'bg-white border border-gray-200 text-gray-600'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên, SĐT, mã VN-..."
                    className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium"
                  />
                </div>
                <button type="button" onClick={() => setDateFilter(todayStr)} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border ${dateFilter === todayStr ? 'bg-dark-900 text-white' : 'bg-white'}`}>Hôm nay</button>
                <button type="button" onClick={() => setDateFilter(tomorrowStr)} className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border ${dateFilter === tomorrowStr ? 'bg-dark-900 text-white' : 'bg-white'}`}>Ngày mai</button>
                <input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-2 py-1 text-xs font-bold" />
                {dateFilter && <button type="button" onClick={() => setDateFilter('')} className="text-xs text-red-600 font-bold">Tất cả ngày</button>}
              </div>
            </div>

            {/* Inline Edit Form */}
            {editingBooking && (
              <form onSubmit={handleSaveEdit} className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex justify-between items-center">
                  <h4 className="font-black text-blue-900">Sửa / Đổi bàn cho {editingBooking.code} ({editingBooking.name})</h4>
                  <button type="button" onClick={() => setEditingBooking(null)} className="font-bold text-gray-500">Đóng</button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input type="date" value={editPatch.date} onChange={e => setEditPatch(p => ({ ...p, date: e.target.value }))} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                  <input type="time" value={editPatch.time} onChange={e => setEditPatch(p => ({ ...p, time: e.target.value }))} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                  <input type="number" min="1" value={editPatch.adults} onChange={e => setEditPatch(p => ({ ...p, adults: e.target.value }))} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                  <input type="number" min="0" value={editPatch.children} onChange={e => setEditPatch(p => ({ ...p, children: e.target.value }))} className="px-2.5 py-1.5 bg-white border rounded-xl font-bold" />
                  <input type="text" value={editPatch.note} onChange={e => setEditPatch(p => ({ ...p, note: e.target.value }))} placeholder="Ghi chú" className="px-2.5 py-1.5 bg-white border rounded-xl" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tables.filter(t => editWindow && isTableAvailable(t.id, editWindow.start, editWindow.end, { excludeBookingId: editingBooking.id })).map(t => {
                    const active = editPatch.tableIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setEditPatch(p => ({
                          ...p,
                          tableIds: active ? p.tableIds.filter(id => id !== t.id) : [...p.tableIds, t.id],
                        }))}
                        className={`px-2.5 py-1 rounded-lg border font-bold ${active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-200'}`}
                      >
                        {t.name} ({t.capacity})
                      </button>
                    );
                  })}
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-black">Lưu thay đổi</button>
              </form>
            )}

            {/* Booking Rows */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[52vh]">
              {filteredBookings.length === 0 ? (
                <p className="text-center text-gray-400 py-10 text-sm">Không có lịch đặt bàn phù hợp.</p>
              ) : (
                filteredBookings.map(b => {
                  const stMeta = getBookingStatusMeta(b.status);
                  const profile = getCustomerProfile(b.phone);
                  const hasNoShowWarning = (profile?.noShowCount || 0) >= bookingConfig.noShowWarningThreshold;
                  const bTableIds = getBookingTableIds(b);
                  const tableLabel = bTableIds.map(id => tables.find(t => Number(t.id) === id)?.name || `Bàn ${id}`).join(' + ');
                  const lateEntry = alerts.latePastGrace.find(x => x.booking.id === b.id);
                  const canEditOrCancel = ['pending_deposit', 'pending', 'confirmed'].includes(b.status);

                  return (
                    <div
                      key={b.id}
                      className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                        lateEntry ? 'bg-red-50/70 border-red-300' : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black bg-dark-900 text-white px-2 py-0.5 rounded-lg">{b.code}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${stMeta.badgeClass}`}>{stMeta.label}</span>
                          <span className="font-black text-sm">{b.name}</span>
                          <span className="text-xs text-gray-600">{b.phone}</span>
                          {profile?.vip && <span className="text-[10px] font-black bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">👑 VIP</span>}
                          {profile?.blacklisted && <span className="text-[10px] font-black bg-black text-white px-2 py-0.5 rounded-full">🚫 Blacklist</span>}
                          {hasNoShowWarning && (
                            <span className="text-[10px] font-black bg-red-100 text-red-800 px-2 py-0.5 rounded-full border border-red-300">
                              ⚠️ {profile.noShowCount} lần No-show
                            </span>
                          )}
                          {lateEntry && (
                            <span className="text-[10px] font-black bg-red-600 text-white px-2 py-0.5 rounded-full">
                              Trễ {lateEntry.lateMinutes} phút
                            </span>
                          )}
                          {b.customerConfirmed && (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                              ✓ Khách đã xác nhận đến
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-gray-700 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>📅 {b.date}</span>
                          <span>⏰ <b>{b.time}</b></span>
                          <span>👥 {(b.adults || 0) + (b.children || 0)} khách</span>
                          <span className="text-orange-700 font-bold">🪑 {tableLabel || 'Chưa gán bàn'}</span>
                          {b.deposit > 0 && (
                            <span className={`font-bold ${
                              b.depositAction === 'applied_to_bill'
                                ? 'text-blue-700'
                                : b.depositAction === 'refund'
                                ? 'text-teal-700'
                                : b.depositAction === 'forfeited' || b.depositAction === 'keep'
                                ? 'text-red-700'
                                : b.depositPaid
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}>
                              💰 Cọc: {formatPrice(b.deposit)} (
                              {b.depositAction === 'applied_to_bill'
                                ? 'Đã trừ hóa đơn'
                                : b.depositAction === 'refund'
                                ? `Đã hoàn ${formatPrice(b.refundAmount ?? b.deposit)}`
                                : b.depositAction === 'forfeited'
                                ? 'Mất cọc (No-show)'
                                : b.depositAction === 'keep'
                                ? 'Đã giữ cọc'
                                : b.depositPaid
                                ? 'Đã thu'
                                : b.depositClaimed
                                ? 'Khách báo đã CK'
                                : 'Chưa thu'}
                              )
                            </span>
                          )}
                          {b.preOrders?.length > 0 && (
                            <span className="text-purple-700 font-bold">🍽️ {b.preOrders.length} món đặt trước</span>
                          )}
                        </p>

                        {(b.note || b.notes || b.dietaryTags?.length > 0 || (b.occasion && b.occasion !== 'none')) && (
                          <p className="text-[11px] text-gray-600 italic">
                            {b.occasion && b.occasion !== 'none' ? `🎉 ${b.occasion}${b.decorOptions?.length ? ` (${b.decorOptions.join(', ')})` : ''} · ` : ''}
                            {b.dietaryTags?.length > 0 ? `⚠️ ${b.dietaryTags.join(', ')} · ` : ''}
                            {b.note || b.notes}
                          </p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                        {b.phone && (
                          <>
                            <a href={`tel:${b.phone}`} className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1" title="Gọi điện">
                              <Phone className="w-3.5 h-3.5 text-emerald-600" /> Gọi
                            </a>
                            <a href={`sms:${b.phone}`} className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1" title="Nhắn tin SMS">
                              <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> SMS
                            </a>
                          </>
                        )}

                        {b.status === 'pending_deposit' && (
                          <button
                            type="button"
                            onClick={() => confirmBookingDeposit(b.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1"
                            title="TODO(6F): Tự động qua webhook ngân hàng"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Xác nhận đã nhận cọc
                          </button>
                        )}

                        {b.status === 'pending' && (
                          <>
                            <button type="button" onClick={() => approveBooking(b.id)} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                              Duyệt
                            </button>
                            <button type="button" onClick={() => cancelBooking(b.id, 'refund', 'staff', 'Từ chối đặt bàn')} className="px-2.5 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold">
                              Từ chối
                            </button>
                          </>
                        )}

                        {canEditOrCancel && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBooking(b);
                                setEditPatch({
                                  date: b.date,
                                  time: b.time,
                                  adults: b.adults || 2,
                                  children: b.children || 0,
                                  tableIds: bTableIds,
                                  note: b.note || b.notes || '',
                                });
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-blue-600" /> Sửa / Đổi bàn
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (b.status === 'pending_deposit' && b.deposit > 0 && !b.depositPaid) {
                                  if (window.confirm(`Khách chưa xác nhận cọc ${formatPrice(b.deposit)}. Đánh dấu đã thu cọc tại quầy và Check-in ngay?`)) {
                                    confirmBookingDeposit(b.id);
                                    checkInBooking(b.code, bTableIds.length > 0 ? bTableIds : undefined);
                                  }
                                  return;
                                }
                                checkInBooking(b.code, bTableIds.length > 0 ? bTableIds : undefined);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
                            >
                              Check-in
                            </button>
                            <button
                              type="button"
                              onClick={() => markBookingNoShow(b.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                            >
                              No-show
                            </button>
                            <button
                              type="button"
                              onClick={() => cancelBooking(b.id, b.depositPaid && b.deposit > 0 ? 'refund' : 'none')}
                              className="px-2.5 py-1.5 rounded-xl bg-white border border-red-200 text-red-600 text-xs font-bold"
                            >
                              {b.depositPaid && b.deposit > 0 ? 'Hủy & Hoàn cọc' : 'Hủy / Nhả bàn'}
                            </button>
                            {b.deposit > 0 && b.depositPaid && (
                              <button
                                type="button"
                                onClick={() => cancelBooking(b.id, 'keep')}
                                className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold"
                              >
                                Hủy (Giữ cọc)
                              </button>
                            )}
                          </>
                        )}

                        {['cancelled', 'no_show'].includes(b.status) && b.deposit > 0 && b.depositPaid && (
                          <>
                            {b.depositAction !== 'refund' && (
                              <button
                                type="button"
                                onClick={() => settleBookingDeposit(b.id, 'refund')}
                                className="px-2.5 py-1 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-bold"
                              >
                                Hoàn cọc
                              </button>
                            )}
                            {b.depositAction === 'refund' && (
                              <button
                                type="button"
                                onClick={() => settleBookingDeposit(b.id, 'keep')}
                                className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold"
                              >
                                Đánh dấu giữ cọc
                              </button>
                            )}
                          </>
                        )}

                        {b.status === 'checked_in' && b.preOrders?.length > 0 && !b.preOrdersDispatched && (
                          <button
                            type="button"
                            onClick={() => dispatchBookingPreOrders(b.id)}
                            className="px-3 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
                          >
                            <Utensils className="w-3.5 h-3.5" /> Gửi món đặt trước xuống bếp
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: TIMELINE THEO BÀN ================= */}
        {viewMode === 'timeline' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-700">Ngày xem Timeline:</span>
                <input type="date" value={timelineDate} onChange={e => setTimelineDate(e.target.value)} className="rounded-xl border border-gray-200 px-2.5 py-1 font-bold" />
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-amber-500 text-white font-bold">Chờ cọc</span>
                <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-bold">Đã xác nhận</span>
                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold">Đã check-in</span>
                <span className="px-2 py-0.5 rounded bg-purple-200 text-purple-900 border border-purple-400 font-bold">Đang giữ tạm</span>
                <span className="px-2 py-0.5 rounded bg-rose-200 text-rose-900 border border-rose-400 font-bold">Đang phục vụ (Walk-in)</span>
                <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold">Bị chặn / No-show</span>
              </div>
            </div>

            <div className="overflow-x-auto border border-gray-200 rounded-2xl bg-white">
              <div className="min-w-[820px]">
                {/* Header hours */}
                <div className="grid border-b border-gray-200 bg-gray-50 font-bold text-gray-600" style={{ gridTemplateColumns: `140px repeat(${TIMELINE_HOURS.length}, minmax(50px, 1fr))` }}>
                  <div className="p-2.5 border-r border-gray-200">Bàn</div>
                  {TIMELINE_HOURS.map(h => (
                    <div key={h} className="p-2 text-center border-r border-gray-100">{String(h).padStart(2, '0')}:00</div>
                  ))}
                </div>

                {/* Table rows */}
                {tables.map(tbl => {
                  const totalMins = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60;
                  const dayBookings = bookings.filter(b => (
                    b.date === timelineDate
                    && b.status !== 'cancelled'
                    && getBookingTableIds(b).includes(Number(tbl.id))
                  ));
                  const dayBlocks = blockedSlots.filter(bl => (
                    bl.date === timelineDate
                    && (!bl.area || bl.area === 'all' || bl.area === tbl.area)
                    && (!bl.tableId || Number(bl.tableId) === Number(tbl.id))
                  ));
                  const dayHolds = (bookingHolds || []).filter(h => (
                    h
                    && h.date === timelineDate
                    && new Date(h.expiresAt).getTime() > nowTick
                    && (h.tableIds || [h.tableId]).map(Number).includes(Number(tbl.id))
                  ));
                  const activeWalkInSession = timelineDate === todayStr
                    ? (tableSessions || []).find(s => (
                        Number(s.tableId) === Number(tbl.id)
                        && s.status === 'open'
                        && !s.bookingId
                      ))
                    : null;

                  return (
                    <div key={tbl.id} className="grid border-b border-gray-100 items-center" style={{ gridTemplateColumns: `140px 1fr` }}>
                      <div className="p-2.5 border-r border-gray-200 font-bold text-gray-800 truncate">
                        {tbl.name} <span className="text-[10px] text-gray-400">({tbl.capacity})</span>
                      </div>
                      <div className="relative h-11 bg-gray-50/40">
                        {activeWalkInSession && (() => {
                          const openDate = new Date(activeWalkInSession.openedAt);
                          const vnTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(openDate);
                          const startMin = parseTimeToMinutes(vnTime) ?? TIMELINE_START_HOUR * 60;
                          const dur = bookingConfig.tableDurationMinutes || 90;
                          const leftPct = Math.max(0, ((startMin - TIMELINE_START_HOUR * 60) / totalMins) * 100);
                          const widthPct = Math.min(100 - leftPct, Math.max(5, (dur / totalMins) * 100));
                          return (
                            <div
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              className="absolute top-1 bottom-1 rounded-lg bg-rose-200/80 border border-rose-400 text-[10px] font-bold text-rose-900 px-1.5 flex items-center truncate"
                              title={`Khách đang ngồi từ ${vnTime}`}
                            >
                              🪑 {vnTime} Walk-in
                            </div>
                          );
                        })()}
                        {dayHolds.map(h => {
                          const startMin = parseTimeToMinutes(h.time) ?? TIMELINE_START_HOUR * 60;
                          const dur = bookingConfig.tableDurationMinutes || 90;
                          const leftPct = Math.max(0, ((startMin - TIMELINE_START_HOUR * 60) / totalMins) * 100);
                          const widthPct = Math.min(100 - leftPct, Math.max(4, (dur / totalMins) * 100));
                          return (
                            <div
                              key={h.id}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              className="absolute top-1 bottom-1 rounded-lg bg-purple-200/80 border border-purple-400 border-dashed text-[10px] font-bold text-purple-900 px-1.5 flex items-center truncate"
                              title={`Đang giữ chỗ tạm 10 phút (${h.time})`}
                            >
                              ⏳ Giữ {h.time}
                            </div>
                          );
                        })}
                        {dayBlocks.map(bl => {
                          const s = Math.max(TIMELINE_START_HOUR * 60, parseTimeToMinutes(bl.startTime) ?? TIMELINE_START_HOUR * 60);
                          const e = Math.min(TIMELINE_END_HOUR * 60, parseTimeToMinutes(bl.endTime) ?? TIMELINE_END_HOUR * 60);
                          const leftPct = ((s - TIMELINE_START_HOUR * 60) / totalMins) * 100;
                          const widthPct = Math.max(4, ((e - s) / totalMins) * 100);
                          return (
                            <div
                              key={bl.id}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              className="absolute top-1 bottom-1 rounded-lg bg-red-200/80 border border-red-400 text-[10px] font-bold text-red-900 px-1.5 flex items-center truncate"
                              title={bl.reason}
                            >
                              🚫 {bl.reason}
                            </div>
                          );
                        })}
                        {dayBookings.map(b => {
                          const startMin = parseTimeToMinutes(b.time) ?? TIMELINE_START_HOUR * 60;
                          const dur = Number(b.durationMinutes) || bookingConfig.tableDurationMinutes;
                          const leftPct = Math.max(0, ((startMin - TIMELINE_START_HOUR * 60) / totalMins) * 100);
                          const widthPct = Math.min(100 - leftPct, (dur / totalMins) * 100);
                          const meta = getBookingStatusMeta(b.status);
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setViewMode('list');
                                setSearchQuery(b.code);
                              }}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              className={`absolute top-1 bottom-1 rounded-lg border px-1.5 text-[10px] font-black truncate text-left shadow-xs ${meta.timelineClass}`}
                              title={`${b.time} - ${b.name} (${b.code})`}
                            >
                              {b.time} {b.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: DANH SÁCH CHỜ (WAITLIST) ================= */}
        {viewMode === 'waitlist' && (
          <div className="space-y-4 text-xs">
            <form
              onSubmit={e => {
                e.preventDefault();
                addWaitlistEntry({ ...waitlistForm, date: todayStr });
                setWaitlistForm({ name: '', phone: '', guests: 2, area: 'indoor', preferredTime: '19:00', note: '' });
              }}
              className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 grid grid-cols-2 sm:grid-cols-6 gap-2"
            >
              <input type="text" required placeholder="Tên khách *" value={waitlistForm.name} onChange={e => setWaitlistForm(f => ({ ...f, name: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold" />
              <input type="tel" required placeholder="SĐT *" value={waitlistForm.phone} onChange={e => setWaitlistForm(f => ({ ...f, phone: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold" />
              <input type="number" min="1" placeholder="Số khách" value={waitlistForm.guests} onChange={e => setWaitlistForm(f => ({ ...f, guests: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold" />
              <select value={waitlistForm.area} onChange={e => setWaitlistForm(f => ({ ...f, area: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold">
                {BOOKING_AREAS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <input type="text" placeholder="Ghi chú" value={waitlistForm.note} onChange={e => setWaitlistForm(f => ({ ...f, note: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl" />
              <button type="submit" className="bg-amber-600 text-white rounded-xl font-black px-3 py-2">+ Thêm chờ</button>
            </form>

            <div className="space-y-2 max-h-[45vh] overflow-y-auto">
              {bookingWaitlist.length === 0 ? (
                <p className="text-center text-gray-400 py-8">Danh sách chờ đang trống.</p>
              ) : (
                bookingWaitlist.map(w => (
                  <div key={w.id} className="p-3 rounded-2xl border border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-black text-sm">
                        {w.name} <span className="text-xs font-normal text-gray-600">· {w.phone} · {w.guests} khách</span>
                      </p>
                      <p className="text-gray-500">
                        KV: {w.area} · Giờ mong muốn: {w.preferredTime || 'Sớm nhất'} {w.note && `· ${w.note}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        w.status === 'notified' ? 'bg-blue-100 text-blue-800' : w.status === 'seated' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {w.status === 'notified' ? 'Đã báo có bàn' : w.status === 'seated' ? 'Đã xếp bàn' : 'Đang chờ'}
                      </span>
                      {w.status !== 'seated' && (
                        <>
                          <button type="button" onClick={() => notifyWaitlistEntry(w.id)} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold">
                            Báo có bàn
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveWaitlistId(w.id);
                              setShowManualForm(true);
                              setManualForm(f => ({ ...f, name: w.name, phone: w.phone, adults: w.guests, children: 0, area: w.area === 'all' ? 'indoor' : w.area }));
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                          >
                            Xếp bàn ngay
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: CHẶN LỊCH & ĐÓNG CỬA ĐỘT XUẤT ================= */}
        {viewMode === 'blocks' && (
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            {/* Chặn sự kiện riêng */}
            <div className="space-y-3">
              <form
                onSubmit={e => {
                  e.preventDefault();
                  addBlockedSlot(blockForm);
                }}
                className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2.5"
              >
                <h4 className="font-black text-gray-900 uppercase">🚫 Chặn ngày / giờ / khu vực (Sự kiện riêng)</h4>
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" required value={blockForm.date} onChange={e => setBlockForm(f => ({ ...f, date: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold" />
                  <select value={blockForm.area} onChange={e => setBlockForm(f => ({ ...f, area: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold">
                    <option value="all">Toàn bộ nhà hàng</option>
                    {BOOKING_AREAS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <input type="time" value={blockForm.startTime} onChange={e => setBlockForm(f => ({ ...f, startTime: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold" />
                  <input type="time" value={blockForm.endTime} onChange={e => setBlockForm(f => ({ ...f, endTime: e.target.value }))} className="px-2.5 py-2 bg-white border rounded-xl font-bold" />
                </div>
                <select value={blockForm.tableId} onChange={e => setBlockForm(f => ({ ...f, tableId: e.target.value }))} className="w-full px-2.5 py-2 bg-white border rounded-xl font-bold">
                  <option value="">Áp dụng cho cả khu vực đã chọn</option>
                  {tables.map(t => (
                    <option key={t.id} value={t.id}>Chỉ chặn bàn: {t.name} ({t.area})</option>
                  ))}
                </select>
                <input type="text" required placeholder="Lý do (VD: Tiệc cưới riêng)" value={blockForm.reason} onChange={e => setBlockForm(f => ({ ...f, reason: e.target.value }))} className="w-full px-3 py-2 bg-white border rounded-xl" />
                <button type="submit" className="w-full py-2.5 rounded-xl bg-dark-900 text-white font-black">Chặn khung lịch này</button>
              </form>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {blockedSlots.map(bl => (
                  <div key={bl.id} className="p-2.5 rounded-xl border border-gray-200 bg-white flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">{bl.date} ({bl.startTime} - {bl.endTime}) · KV: {bl.area}</p>
                      <p className="text-gray-500">{bl.reason}</p>
                    </div>
                    <button type="button" onClick={() => removeBlockedSlot(bl.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Đột xuất đóng cửa -> Hủy hàng loạt + Hoàn cọc + Tạo tin nhắn */}
            <form
              onSubmit={e => {
                e.preventDefault();
                if (window.confirm(`Xác nhận đóng cửa ngày ${emergencyForm.date} (${emergencyForm.startTime}-${emergencyForm.endTime}) và HỦY HÀNG LOẠT các đặt bàn bị ảnh hưởng kèm hoàn 100% cọc?`)) {
                  emergencyCloseAndCancel(emergencyForm);
                }
              }}
              className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-2.5 h-fit"
            >
              <h4 className="font-black text-red-900 uppercase flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> Đột xuất đóng cửa & Hủy hàng loạt
              </h4>
              <p className="text-red-800">
                Hệ thống sẽ chặn khung giờ này, tự động hủy tất cả đặt bàn liên quan, hoàn 100% tiền cọc và tạo tin nhắn xin lỗi gửi khách trong hàng đợi thông báo.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" required value={emergencyForm.date} onChange={e => setEmergencyForm(f => ({ ...f, date: e.target.value }))} className="px-2.5 py-2 bg-white border border-red-200 rounded-xl font-bold" />
                <select value={emergencyForm.area} onChange={e => setEmergencyForm(f => ({ ...f, area: e.target.value }))} className="px-2.5 py-2 bg-white border border-red-200 rounded-xl font-bold">
                  <option value="all">Toàn bộ nhà hàng</option>
                  {BOOKING_AREAS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <input type="time" value={emergencyForm.startTime} onChange={e => setEmergencyForm(f => ({ ...f, startTime: e.target.value }))} className="px-2.5 py-2 bg-white border border-red-200 rounded-xl font-bold" />
                <input type="time" value={emergencyForm.endTime} onChange={e => setEmergencyForm(f => ({ ...f, endTime: e.target.value }))} className="px-2.5 py-2 bg-white border border-red-200 rounded-xl font-bold" />
              </div>
              <input type="text" required value={emergencyForm.reason} onChange={e => setEmergencyForm(f => ({ ...f, reason: e.target.value }))} placeholder="Lý do đóng cửa..." className="w-full px-3 py-2 bg-white border border-red-200 rounded-xl" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black">
                Đóng cửa & Hủy hàng loạt + Hoàn cọc
              </button>
            </form>
          </div>
        )}

        {/* ================= TAB 5: HỒ SƠ KHÁCH (VIP / BLACKLIST / NO-SHOW) ================= */}
        {viewMode === 'customers' && (
          <div className="space-y-3 text-xs">
            <input
              type="text"
              value={customerSearch}
              onChange={e => setCustomerSearch(e.target.value)}
              placeholder="Tìm hồ sơ khách theo tên hoặc SĐT..."
              className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
            />
            <div className="space-y-2 max-h-[45vh] overflow-y-auto">
              {customerProfiles
                .filter(p => {
                  const q = customerSearch.trim().toLowerCase();
                  return !q || String(p.name || '').toLowerCase().includes(q) || String(p.phone || '').includes(q);
                })
                .map(p => (
                  <div key={p.phone} className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${
                    p.blacklisted ? 'bg-red-50 border-red-300' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm">{p.name}</span>
                        <span className="text-gray-600 font-mono">{p.phone}</span>
                        {p.vip && <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full text-[10px] font-black">👑 VIP</span>}
                        {p.blacklisted && <span className="bg-black text-white px-2 py-0.5 rounded-full text-[10px] font-black">🚫 Danh sách đen</span>}
                        {p.noShowCount >= bookingConfig.noShowWarningThreshold && (
                          <span className="bg-red-600 text-white px-2 py-0.5 rounded-full text-[10px] font-black">⚠️ {p.noShowCount} No-show</span>
                        )}
                      </div>
                      <p className="text-gray-600 mt-0.5">
                        Hoàn tất: <b>{p.completedCount || 0}</b> lượt · No-show: <b className={p.noShowCount > 0 ? 'text-red-600' : ''}>{p.noShowCount || 0}</b> lượt
                      </p>
                      {p.history?.length > 0 && (
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Gần nhất: {p.history.slice(0, 2).map(h => `${h.action}${h.code ? ` (${h.code})` : ''}${h.forfeitedDeposit ? ` · Mất cọc ${formatPrice(h.forfeitedDeposit)}` : ''}`).join(' · ')}
                        </p>
                      )}
                      <input
                        type="text"
                        defaultValue={p.note || ''}
                        onBlur={e => {
                          if (e.target.value !== (p.note || '')) {
                            updateCustomerProfile(p.phone, { note: e.target.value });
                          }
                        }}
                        placeholder="Ghi chú hồ sơ (VD: thích ngồi yên tĩnh, hay đi nhóm)..."
                        className="mt-1.5 w-full max-w-md px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-[11px]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCustomerProfile(p.phone, { vip: !p.vip })}
                        className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 ${p.vip ? 'bg-amber-400 text-black' : 'bg-white border border-gray-200'}`}
                      >
                        <Crown className="w-3.5 h-3.5" /> {p.vip ? 'Bỏ VIP' : 'Gắn VIP'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCustomerProfile(p.phone, { blacklisted: !p.blacklisted })}
                        className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 ${p.blacklisted ? 'bg-black text-white' : 'bg-red-50 text-red-700 border border-red-200'}`}
                      >
                        <Ban className="w-3.5 h-3.5" /> {p.blacklisted ? 'Gỡ Blacklist' : 'Chặn (Blacklist)'}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default BookingManagementModal;
