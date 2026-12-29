import { getVietnamDateKey } from './restaurantSelectors.js';

export const BOOKING_AREAS = [
  { id: 'indoor', name: 'Trong nhà', icon: '❄️', desc: 'Không gian máy lạnh ấm cúng, sang trọng' },
  { id: 'garden', name: 'Sân vườn', icon: '🌿', desc: 'Thoáng đãng, nhiều cây xanh tự nhiên' },
  { id: 'balcony', name: 'Ban công', icon: '🌆', desc: 'Ngắm hoàng hôn & phố đêm lãng mạn' },
  { id: 'vip', name: 'Phòng VIP', icon: '👑', desc: 'Riêng tư, cách âm cho tiệc & tiếp khách' },
];

export const BOOKING_STATUS_META = {
  pending_deposit: {
    id: 'pending_deposit',
    label: 'Chờ cọc',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    timelineClass: 'bg-amber-500 text-white border-amber-600',
  },
  pending: {
    id: 'pending',
    label: 'Chờ duyệt',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    timelineClass: 'bg-amber-500 text-white border-amber-600',
  },
  confirmed: {
    id: 'confirmed',
    label: 'Đã xác nhận',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300',
    timelineClass: 'bg-blue-600 text-white border-blue-700',
  },
  checked_in: {
    id: 'checked_in',
    label: 'Đã check-in',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    timelineClass: 'bg-emerald-600 text-white border-emerald-700',
  },
  completed: {
    id: 'completed',
    label: 'Hoàn tất',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    timelineClass: 'bg-slate-600 text-white border-slate-700',
  },
  cancelled: {
    id: 'cancelled',
    label: 'Đã hủy',
    badgeClass: 'bg-gray-200 text-gray-600 border-gray-300',
    timelineClass: 'bg-gray-400 text-white border-gray-500',
  },
  no_show: {
    id: 'no_show',
    label: 'No-show',
    badgeClass: 'bg-red-100 text-red-800 border-red-300',
    timelineClass: 'bg-red-600 text-white border-red-700',
  },
};

export const getBookingStatusMeta = (status) => (
  BOOKING_STATUS_META[status] || BOOKING_STATUS_META.confirmed
);

export const SPECIAL_OCCASIONS = [
  { id: 'none', label: 'Bữa ăn thông thường', icon: '🍽️' },
  { id: 'birthday', label: 'Sinh nhật', icon: '🎂' },
  { id: 'anniversary', label: 'Kỷ niệm', icon: '💐' },
  { id: 'corporate', label: 'Tiệc công ty', icon: '🥂' },
];

export const DIETARY_OPTIONS = [
  { id: 'seafood', label: 'Dị ứng hải sản' },
  { id: 'peanut', label: 'Dị ứng đậu phộng' },
  { id: 'dairy', label: 'Kiêng sữa / bơ' },
  { id: 'gluten', label: 'Kiêng Gluten' },
  { id: 'no_onion', label: 'Không hành / tỏi' },
  { id: 'vegetarian', label: 'Ăn chay' },
];

export const DEFAULT_OPENING_HOURS = {
  1: { label: 'Thứ 2', openTime: '10:00', closeTime: '22:00', closed: false },
  2: { label: 'Thứ 3', openTime: '10:00', closeTime: '22:00', closed: false },
  3: { label: 'Thứ 4', openTime: '10:00', closeTime: '22:00', closed: false },
  4: { label: 'Thứ 5', openTime: '10:00', closeTime: '22:00', closed: false },
  5: { label: 'Thứ 6', openTime: '10:00', closeTime: '22:30', closed: false },
  6: { label: 'Thứ 7', openTime: '09:30', closeTime: '23:00', closed: false },
  0: { label: 'Chủ nhật', openTime: '09:30', closeTime: '22:30', closed: false },
};

export const DEFAULT_BOOKING_CONFIG = {
  openingHours: DEFAULT_OPENING_HOURS,
  holidays: [], // [{ date: 'YYYY-MM-DD', label: 'Nghỉ lễ' }]
  lunchShift: { start: '11:00', end: '14:00' },
  dinnerShift: { start: '17:00', end: '21:30' },
  slotIntervalMinutes: 30,
  minAdvanceMinutes: 120, // tối thiểu trước 2 giờ
  maxAdvanceDays: 30, // tối đa trước 30 ngày
  tableDurationMinutes: 90, // thời lượng giữ bàn 90 phút
  gracePeriodMinutes: 15, // ân hạn trễ 15 phút
  holdMinutes: 10, // giữ chỗ tạm 10 phút
  depositRules: {
    vipAmount: 500000,
    groupMinGuests: 5,
    groupAmount: 200000,
    preOrderPercent: 30,
  },
  cancelPolicy: {
    freeCancelHours: 2,
    refundPercentBefore: 100,
    refundPercentAfter: 0,
  },
  noShowWarningThreshold: 2,
};

export const normalizeBookingConfig = (settingsOrConfig = {}) => {
  const raw = settingsOrConfig?.bookingConfig || settingsOrConfig || {};
  const openingHours = {};
  Object.keys(DEFAULT_OPENING_HOURS).forEach((dayKey) => {
    openingHours[dayKey] = {
      ...DEFAULT_OPENING_HOURS[dayKey],
      ...(raw.openingHours?.[dayKey] || {}),
    };
  });
  return {
    ...DEFAULT_BOOKING_CONFIG,
    ...raw,
    openingHours,
    holidays: Array.isArray(raw.holidays) ? raw.holidays : [],
    lunchShift: { ...DEFAULT_BOOKING_CONFIG.lunchShift, ...(raw.lunchShift || {}) },
    dinnerShift: { ...DEFAULT_BOOKING_CONFIG.dinnerShift, ...(raw.dinnerShift || {}) },
    depositRules: { ...DEFAULT_BOOKING_CONFIG.depositRules, ...(raw.depositRules || {}) },
    cancelPolicy: { ...DEFAULT_BOOKING_CONFIG.cancelPolicy, ...(raw.cancelPolicy || {}) },
    slotIntervalMinutes: Math.max(15, Number(raw.slotIntervalMinutes) || 30),
    minAdvanceMinutes: Math.max(0, Number(raw.minAdvanceMinutes ?? 120)),
    maxAdvanceDays: Math.max(1, Number(raw.maxAdvanceDays || 30)),
    tableDurationMinutes: Math.max(30, Number(raw.tableDurationMinutes || 90)),
    gracePeriodMinutes: Math.max(0, Number(raw.gracePeriodMinutes ?? 15)),
    holdMinutes: Math.max(1, Number(raw.holdMinutes || 10)),
    noShowWarningThreshold: Math.max(1, Number(raw.noShowWarningThreshold || 2)),
  };
};

export const normalizePhone = (phone = '') => {
  const digits = String(phone || '').replace(/[\s.-]/g, '');
  if (digits.startsWith('+84')) return `0${digits.slice(3)}`;
  if (digits.startsWith('84') && digits.length === 11) return `0${digits.slice(2)}`;
  return digits;
};

export const isValidVietnamPhone = (phone = '') => {
  const cleaned = normalizePhone(phone);
  return /^0(3|5|7|8|9)[0-9]{8}$/.test(cleaned);
};

export const parseTimeToMinutes = (hhmm = '') => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
};

export const minutesToTime = (totalMinutes) => {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

export const toVietnamTimestamp = (dateStr, timeStr = '00:00') => {
  if (!dateStr) return NaN;
  const normalizedTime = String(timeStr || '00:00').length === 5 ? `${timeStr}:00` : timeStr;
  return new Date(`${dateStr}T${normalizedTime}+07:00`).getTime();
};

export const getBookingWindow = (dateStr, timeStr, durationMinutes = 90) => {
  const start = toVietnamTimestamp(dateStr, timeStr);
  const end = start + Math.max(15, Number(durationMinutes) || 90) * 60000;
  return { start, end };
};

const toMillis = (value) => {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  return new Date(value).getTime();
};

export const rangesOverlap = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

export const getBookingTableIds = (booking) => {
  if (Array.isArray(booking?.tableIds) && booking.tableIds.length > 0) {
    return booking.tableIds.map(Number).filter(Boolean);
  }
  return booking?.tableId ? [Number(booking.tableId)] : [];
};

export const createBookingCode = (existingBookings = []) => {
  const existingCodes = new Set(
    (existingBookings || []).flatMap(b => [b?.code, b?.id].filter(Boolean).map(s => String(s).toUpperCase()))
  );
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const candidate = `VN-${num}`;
    if (!existingCodes.has(candidate)) return candidate;
  }
  return `VN-${String(Date.now()).slice(-6)}`;
};

export const getDayScheduleStatus = (dateStr, bookingConfig, blockedSlots = []) => {
  const cfg = normalizeBookingConfig(bookingConfig);
  if (!dateStr) return { isOpen: false, reason: 'Ngày không hợp lệ', dayHours: null };

  const holiday = cfg.holidays.find(h => h.date === dateStr);
  if (holiday) {
    return { isOpen: false, reason: `Ngày nghỉ / lễ: ${holiday.label || 'Nhà hàng nghỉ lễ'}`, dayHours: null };
  }

  const fullDayBlock = (blockedSlots || []).find(b => (
    b.date === dateStr && b.area === 'all' && !b.tableId &&
    (parseTimeToMinutes(b.startTime) ?? 0) <= 0 && (parseTimeToMinutes(b.endTime) ?? 1440) >= 23 * 60 + 59
  ));
  if (fullDayBlock) {
    return { isOpen: false, reason: fullDayBlock.reason || 'Nhà hàng đóng cửa sự kiện riêng', dayHours: null };
  }

  const dayAnchor = new Date(`${dateStr}T12:00:00+07:00`);
  const weekday = dayAnchor.getUTCDay(); // safe because 12:00+07:00 is 05:00 UTC same date
  const dayHours = cfg.openingHours[weekday] || cfg.openingHours[1];
  if (!dayHours || dayHours.closed) {
    return { isOpen: false, reason: `${dayHours?.label || 'Ngày này'} nhà hàng đóng cửa`, dayHours };
  }

  return { isOpen: true, reason: '', dayHours };
};

/**
 * Hàm duy nhất kiểm tra tính khả dụng của một bàn trong khoảng [start, end)
 * Dựa trên: trạng thái khóa bàn, blockedSlots, các đặt bàn hiện có, hold tạm còn hiệu lực, và phiên bàn đang chạy.
 */
export const isTableAvailable = (tableId, start, end, context = {}) => {
  const targetId = Number(tableId);
  const startMs = toMillis(start);
  const endMs = toMillis(end);
  if (!targetId || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return false;
  }

  const {
    tables = [],
    bookings = [],
    tableSessions = [],
    bookingHolds = [],
    blockedSlots = [],
    bookingConfig,
    excludeBookingId = null,
    excludeHoldId = null,
    excludeClientTabId = null,
    now = Date.now(),
  } = context;

  const cfg = normalizeBookingConfig(bookingConfig);
  const durationMs = cfg.tableDurationMinutes * 60000;
  const nowMs = toMillis(now);
  const table = tables.find(t => Number(t.id) === targetId);
  if (!table || table.status === 'locked') return false;

  const dateStr = getVietnamDateKey(new Date(startMs));

  // 1. Check day schedule / holidays
  const dayStatus = getDayScheduleStatus(dateStr, cfg, blockedSlots);
  if (!dayStatus.isOpen) return false;

  // 2. Check blocked slots (sự kiện riêng / đóng cửa đột xuất theo ngày/giờ/khu vực/bàn)
  const hasBlock = (blockedSlots || []).some(block => {
    if (block.date !== dateStr) return false;
    const areaMatch = !block.area || block.area === 'all' || block.area === table.area;
    const tableMatch = !block.tableId || Number(block.tableId) === targetId;
    if (!areaMatch || !tableMatch) return false;
    const bStart = toVietnamTimestamp(dateStr, block.startTime || '00:00');
    const bEnd = toVietnamTimestamp(dateStr, block.endTime || '23:59');
    return rangesOverlap(startMs, endMs, bStart, bEnd);
  });
  if (hasBlock) return false;

  // 3. Check active table sessions (phiên bàn đang chạy hoặc bàn đang có khách)
  const openSessions = (tableSessions || []).filter(s => Number(s.tableId) === targetId && s.status === 'open');
  const isOccupiedNow = ['open', 'occupied', 'attention'].includes(table.status);
  if (openSessions.length > 0 || isOccupiedNow) {
    const openedAtMs = openSessions[0]?.openedAt
      ? toMillis(openSessions[0].openedAt)
      : table.seatTime
      ? toMillis(table.seatTime)
      : nowMs;
    const sessionEndMs = Math.max(nowMs + durationMs, openedAtMs + durationMs);
    if (rangesOverlap(startMs, endMs, openedAtMs, sessionEndMs)) {
      return false;
    }
  }
  if (table.status === 'cleaning' && rangesOverlap(startMs, endMs, nowMs, nowMs + 20 * 60000)) {
    return false;
  }

  // 4. Check existing active bookings
  const occupyingStatuses = new Set(['pending_deposit', 'pending', 'confirmed', 'checked_in']);
  const hasBookingConflict = (bookings || []).some(b => {
    if (!b || !occupyingStatuses.has(b.status)) return false;
    if (excludeBookingId && (b.id === excludeBookingId || b.code === excludeBookingId)) return false;
    const bTableIds = getBookingTableIds(b);
    if (!bTableIds.includes(targetId)) return false;
    const bDuration = Number(b.durationMinutes) || cfg.tableDurationMinutes;
    if (b.status === 'pending_deposit' && !b.depositPaid && !b.depositClaimed && b.holdExpiresAt && toMillis(b.holdExpiresAt) <= nowMs) {
      return false;
    }
    const { start: bStart, end: bEnd } = getBookingWindow(b.date, b.time, bDuration);
    return rangesOverlap(startMs, endMs, bStart, bEnd);
  });
  if (hasBookingConflict) return false;

  // 5. Check active temporary holds (giữ chỗ tạm 10 phút)
  const hasHoldConflict = (bookingHolds || []).some(hold => {
    if (!hold) return false;
    if (excludeHoldId && hold.id === excludeHoldId) return false;
    if (excludeClientTabId && hold.clientTabId === excludeClientTabId) return false;
    if (toMillis(hold.expiresAt) <= nowMs) return false;
    const hTableIds = (hold.tableIds || [hold.tableId]).map(Number).filter(Boolean);
    if (!hTableIds.includes(targetId)) return false;
    return rangesOverlap(startMs, endMs, toMillis(hold.start), toMillis(hold.end));
  });
  if (hasHoldConflict) return false;

  return true;
};

/**
 * Tìm tổ hợp ghép bàn tối ưu khi đoàn đông vượt sức chứa bàn đơn
 */
export const findMergedTableCombos = (availableTables = [], totalGuests = 1) => {
  const guests = Math.max(1, Number(totalGuests) || 1);
  if (availableTables.length < 2) return [];

  const sorted = [...availableTables].sort((a, b) => Number(b.capacity) - Number(a.capacity));
  const combos = [];

  // Pairs
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const pair = [sorted[i], sorted[j]];
      const cap = pair.reduce((s, t) => s + Number(t.capacity || 0), 0);
      if (cap >= guests) {
        combos.push({
          tables: pair,
          tableIds: pair.map(t => t.id),
          totalCapacity: cap,
          waste: cap - guests,
          label: pair.map(t => `${t.name} (${t.capacity})`).join(' + '),
        });
      }
    }
  }

  // Triples if pairs cannot cover
  if (combos.length === 0 && sorted.length >= 3) {
    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        for (let k = j + 1; k < sorted.length; k += 1) {
          const triple = [sorted[i], sorted[j], sorted[k]];
          const cap = triple.reduce((s, t) => s + Number(t.capacity || 0), 0);
          if (cap >= guests) {
            combos.push({
              tables: triple,
              tableIds: triple.map(t => t.id),
              totalCapacity: cap,
              waste: cap - guests,
              label: triple.map(t => `${t.name} (${t.capacity})`).join(' + '),
            });
          }
        }
      }
    }
  }

  return combos
    .sort((a, b) => a.tables.length - b.tables.length || a.waste - b.waste)
    .slice(0, 4);
};

export const findTableSuggestions = (dateStr, timeStr, totalGuests, area = 'all', context = {}) => {
  const cfg = normalizeBookingConfig(context.bookingConfig);
  const { start, end } = getBookingWindow(dateStr, timeStr, cfg.tableDurationMinutes);
  const guests = Math.max(1, Number(totalGuests) || 1);
  const candidateTables = (context.tables || []).filter(t => area === 'all' || t.area === area);
  const availableTables = candidateTables.filter(t => isTableAvailable(t.id, start, end, context));

  const fittingSingles = availableTables
    .filter(t => Number(t.capacity) >= guests)
    .sort((a, b) => Number(a.capacity) - Number(b.capacity));

  const recommendedSingle = fittingSingles[0] || null;
  const mergedCombos = recommendedSingle ? [] : findMergedTableCombos(availableTables, guests);

  // Also check all-area merges if specific area didn't have enough
  const allAreaAvailable = area === 'all'
    ? availableTables
    : (context.tables || []).filter(t => isTableAvailable(t.id, start, end, context));
  const allAreaFittingSingle = allAreaAvailable
    .filter(t => Number(t.capacity) >= guests)
    .sort((a, b) => Number(a.capacity) - Number(b.capacity))[0] || null;

  return {
    start,
    end,
    availableTables,
    fittingSingles,
    recommendedSingle,
    mergedCombos,
    canAccommodate: Boolean(recommendedSingle || mergedCombos.length > 0),
    otherAreaSuggestion: !recommendedSingle && mergedCombos.length === 0 ? allAreaFittingSingle : null,
  };
};

export const generateShiftSlots = (startTime, endTime, intervalMinutes = 30) => {
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  if (s === null || e === null || e < s) return [];
  const slots = [];
  for (let m = s; m <= e; m += Math.max(15, intervalMinutes)) {
    slots.push(minutesToTime(m));
  }
  return slots;
};

export const getAvailableTimeSlots = (dateStr, totalGuests = 2, area = 'all', context = {}) => {
  const cfg = normalizeBookingConfig(context.bookingConfig);
  const nowMs = toMillis(context.now ?? Date.now());
  const dayStatus = getDayScheduleStatus(dateStr, cfg, context.blockedSlots);
  if (!dayStatus.isOpen) {
    return { isOpen: false, closedReason: dayStatus.reason, lunchSlots: [], dinnerSlots: [], allSlots: [] };
  }

  const openMin = parseTimeToMinutes(dayStatus.dayHours.openTime) ?? 0;
  const closeMin = parseTimeToMinutes(dayStatus.dayHours.closeTime) ?? 23 * 60;
  const minStartMs = nowMs + cfg.minAdvanceMinutes * 60000;
  const maxDateMs = nowMs + cfg.maxAdvanceDays * 86400000;

  const evaluateSlot = (timeStr, shift) => {
    const slotMin = parseTimeToMinutes(timeStr);
    if (slotMin === null || slotMin < openMin || slotMin + 30 > closeMin) {
      return null;
    }
    const { start, end } = getBookingWindow(dateStr, timeStr, cfg.tableDurationMinutes);
    if (start < minStartMs) return null; // Chưa đạt tối thiểu trước 2 giờ
    if (start > maxDateMs + 86400000) return null;

    const suggestion = findTableSuggestions(dateStr, timeStr, totalGuests, area, context);
    return {
      time: timeStr,
      shift,
      start,
      end,
      available: suggestion.canAccommodate,
      availableCount: suggestion.availableTables.length,
      hasMergedOption: !suggestion.recommendedSingle && suggestion.mergedCombos.length > 0,
    };
  };

  const lunchSlots = generateShiftSlots(cfg.lunchShift.start, cfg.lunchShift.end, cfg.slotIntervalMinutes)
    .map(t => evaluateSlot(t, 'lunch'))
    .filter(Boolean);
  const dinnerSlots = generateShiftSlots(cfg.dinnerShift.start, cfg.dinnerShift.end, cfg.slotIntervalMinutes)
    .map(t => evaluateSlot(t, 'dinner'))
    .filter(Boolean);

  return {
    isOpen: true,
    closedReason: '',
    lunchSlots,
    dinnerSlots,
    allSlots: [...lunchSlots, ...dinnerSlots],
  };
};

export const calculateBookingDeposit = ({ area = 'indoor', totalGuests = 2, preOrderTotal = 0, bookingConfig } = {}) => {
  const cfg = normalizeBookingConfig(bookingConfig);
  const rules = cfg.depositRules;

  const vipFee = area === 'vip' ? Number(rules.vipAmount || 0) : 0;
  const groupFee = Number(totalGuests) >= Number(rules.groupMinGuests || 5) ? Number(rules.groupAmount || 0) : 0;
  const preOrderFee = Number(preOrderTotal) > 0
    ? Math.round((Number(preOrderTotal) * Number(rules.preOrderPercent || 30)) / 100)
    : 0;

  const breakdown = [
    vipFee > 0 ? { id: 'vip', label: 'Phòng VIP riêng tư', amount: vipFee } : null,
    groupFee > 0 ? { id: 'group', label: `Đoàn đông (>= ${rules.groupMinGuests} khách)`, amount: groupFee } : null,
    preOrderFee > 0 ? { id: 'preorder', label: `${rules.preOrderPercent}% món đặt trước`, amount: preOrderFee } : null,
  ].filter(Boolean);

  const amount = Math.max(0, vipFee, groupFee, preOrderFee);
  const applied = breakdown.find(item => item.amount === amount) || null;

  return {
    amount,
    breakdown,
    appliedRuleLabel: applied
      ? `Áp dụng mức cao nhất: ${applied.label} (${new Intl.NumberFormat('vi-VN').format(amount)}đ)`
      : 'Miễn phí đặt cọc',
  };
};

export const calculateCancelRefund = ({ booking, bookingConfig, now = Date.now() }) => {
  const cfg = normalizeBookingConfig(bookingConfig);
  const policy = cfg.cancelPolicy;
  const deposit = Number(booking?.deposit || 0);
  const startMs = toVietnamTimestamp(booking?.date, booking?.time);
  const hoursUntilBooking = Number.isFinite(startMs) ? (startMs - toMillis(now)) / 3600000 : 0;
  const isFreeCancel = hoursUntilBooking >= Number(policy.freeCancelHours || 2);
  const refundPercent = booking?.depositPaid
    ? (isFreeCancel ? Number(policy.refundPercentBefore ?? 100) : Number(policy.refundPercentAfter ?? 0))
    : 0;
  const refundAmount = Math.round((deposit * refundPercent) / 100);
  const retainedAmount = booking?.depositPaid ? Math.max(0, deposit - refundAmount) : 0;

  return {
    hoursUntilBooking,
    isFreeCancel,
    refundPercent,
    refundAmount,
    retainedAmount,
    depositAction: refundAmount > 0 ? 'refund' : deposit > 0 && booking?.depositPaid ? 'keep' : 'none',
    policySummary: `Hủy trước ${policy.freeCancelHours} giờ hoàn ${policy.refundPercentBefore}% cọc; sau đó hoàn ${policy.refundPercentAfter}%`,
  };
};

export const generateBookingIcs = (booking, restaurantInfo = {}, durationMinutes = 90) => {
  const { start, end } = getBookingWindow(booking.date, booking.time, durationMinutes);
  const formatIcsDate = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const escapeText = (txt = '') => String(txt).replace(/[,;\\]/g, '\\$&').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vi Ngon Restaurant//Booking//VI',
    'BEGIN:VEVENT',
    `UID:${booking.code || booking.id}@vingon.vn`,
    `DTSTAMP:${formatIcsDate(Date.now())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeText(`Đặt bàn ${restaurantInfo.name || 'Vị Ngon Restaurant'} - ${booking.code}`)}`,
    `LOCATION:${escapeText(restaurantInfo.address || '')}`,
    `DESCRIPTION:${escapeText(
      `Mã check-in: ${booking.code}\nKhách: ${booking.name} (${booking.phone})\nSố lượng: ${(booking.adults || 0) + (booking.children || 0)} khách\nHotline: ${restaurantInfo.hotline || ''}`
    )}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
};

export const getBookingAlerts = ({ bookings = [], bookingConfig, now = Date.now() }) => {
  const cfg = normalizeBookingConfig(bookingConfig);
  const nowMs = toMillis(now);
  const todayStr = getVietnamDateKey(new Date(nowMs));

  const upcomingSoon = [];
  const latePastGrace = [];
  const expiringDepositHolds = [];
  const tableBookingMap = {};

  (bookings || []).forEach((b) => {
    if (!b || !['confirmed', 'pending_deposit', 'pending'].includes(b.status)) return;
    const startMs = toVietnamTimestamp(b.date, b.time);
    if (!Number.isFinite(startMs)) return;

    const diffMinutes = (startMs - nowMs) / 60000;
    const lateMinutes = (nowMs - startMs) / 60000;

    if (b.status === 'confirmed' && diffMinutes > 0 && diffMinutes <= 30) {
      upcomingSoon.push({ booking: b, minutesUntil: Math.ceil(diffMinutes) });
    }
    if (b.status === 'confirmed' && b.date === todayStr && lateMinutes > cfg.gracePeriodMinutes) {
      latePastGrace.push({ booking: b, lateMinutes: Math.floor(lateMinutes) });
    }
    if (b.status === 'pending_deposit' && b.holdExpiresAt) {
      const minsLeft = (toMillis(b.holdExpiresAt) - nowMs) / 60000;
      if (minsLeft <= 5) {
        expiringDepositHolds.push({
          booking: b,
          minutesLeft: Math.max(0, Math.ceil(minsLeft)),
          expired: minsLeft <= 0,
        });
      }
    }

    if (b.date === todayStr) {
      const isLate = b.status === 'confirmed' && lateMinutes > cfg.gracePeriodMinutes;
      const isSoon = b.status === 'confirmed' && diffMinutes >= -cfg.gracePeriodMinutes && diffMinutes <= 120;
      getBookingTableIds(b).forEach((tblId) => {
        const current = tableBookingMap[tblId];
        if (!current || startMs < current.startMs) {
          tableBookingMap[tblId] = {
            booking: b,
            startMs,
            isLate,
            isSoon,
            lateMinutes: Math.max(0, Math.floor(lateMinutes)),
          };
        }
      });
    }
  });

  return { upcomingSoon, latePastGrace, expiringDepositHolds, tableBookingMap };
};
