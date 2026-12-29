import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  RESTAURANT_INFO, LOYALTY_MEMBERS, roundToNearestThousand, getLocalDateKey,
} from '../data/mockData';
import { createSeedData } from '../data/seed';
import { configureRestaurantApi } from '../services/api';
import { createSequentialId, mergeCartLines, selectRevenueByPaymentMethod, getVietnamDateKey } from '../utils/restaurantSelectors';
import {
  DEFAULT_BOOKING_CONFIG,
  normalizeBookingConfig,
  isTableAvailable as evaluateTableAvailability,
  getBookingWindow,
  createBookingCode,
  calculateBookingDeposit,
  calculateCancelRefund,
  getBookingTableIds,
  normalizePhone,
  isValidVietnamPhone,
  toVietnamTimestamp,
  rangesOverlap,
  findTableSuggestions,
} from '../utils/bookingEngine';
import { resolveItemStation, triggerEscPosCashDrawer } from '../utils/kitchenUtils';
import { calculateOrderPricing } from '../utils/pricingEngine';
import { pushSyncKey, resetRemoteSyncStore, startRealtimeSync } from '../utils/syncClient';

const RestaurantContext = createContext(null);
const STORAGE_PREFIX = 'restaurant-pos:store:v2:';
const LEGACY_STORAGE_PREFIX = 'restaurant-pos:v1:';
const STORE_VERSION_KEY = 'restaurant-pos:store:version';
const STORE_VERSION = 2;
const INITIAL_SEED = createSeedData();

const createDefaultShiftState = () => ({
  shiftId: 'CA-SANG-01',
  cashierName: 'Nguyễn Thu Ngân',
  openingCash: 2000000,
  openedAt: new Date(Date.now() - 240 * 60000).toISOString(),
  status: 'open',
});

if (INITIAL_SEED && typeof window !== 'undefined') {
  try {
    const snapshotKey = `${STORAGE_PREFIX}snapshot`;
    const hasPersistedData = Object.keys(window.localStorage).some(key => (
      key.startsWith(STORAGE_PREFIX) || key.startsWith(LEGACY_STORAGE_PREFIX)
    ));
    if (!window.localStorage.getItem(snapshotKey) && !hasPersistedData) {
      const defaultShift = createDefaultShiftState();
      const state = {
        ...INITIAL_SEED,
        bookings: INITIAL_SEED.reservations,
        kitchenOrders: INITIAL_SEED.orders,
        shiftState: defaultShift,
        shiftHistory: [],
        shifts: [defaultShift],
        kitchenHistory: [],
        cart: [],
        takeawayOrders: [],
      };
      window.localStorage.setItem(snapshotKey, JSON.stringify({
        schemaVersion: STORE_VERSION,
        updatedAt: new Date().toISOString(),
        state,
      }));
    }
  } catch (error) {
    console.warn('Could not initialize the POS sample store.', error);
  }
}

const createId = () => (
  globalThis.crypto?.randomUUID?.()
  || `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
);

let WINDOW_CLIENT_TAB_ID = null;
const getClientTabId = () => {
  if (typeof window === 'undefined') return 'server-tab';
  if (!WINDOW_CLIENT_TAB_ID) {
    // Keep in memory (not sessionStorage) so Chrome "Duplicate Tab" gets a distinct tab ID
    WINDOW_CLIENT_TAB_ID = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return WINDOW_CLIENT_TAB_ID;
};

const readFreshStoreKey = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed;
    }
    const snapshotRaw = window.localStorage.getItem(`${STORAGE_PREFIX}snapshot`);
    if (snapshotRaw) {
      const snapshot = JSON.parse(snapshotRaw);
      if (snapshot?.state && Object.prototype.hasOwnProperty.call(snapshot.state, key)) {
        return snapshot.state[key];
      }
    }
  } catch {
    // ignore storage parse failures
  }
  return fallback;
};

const writeFreshStoreKey = (key, value) => {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(value);
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, serialized);
    const snapshotKey = `${STORAGE_PREFIX}snapshot`;
    const snapshot = JSON.parse(window.localStorage.getItem(snapshotKey) || '{"schemaVersion":2,"state":{}}');
    snapshot.schemaVersion = STORE_VERSION;
    snapshot.updatedAt = new Date().toISOString();
    snapshot.state = snapshot.state || {};
    snapshot.state[key] = value;
    if (key === 'bookings') snapshot.state.reservations = value;
    window.localStorage.setItem(snapshotKey, JSON.stringify(snapshot));
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('restaurant-pos:sync:v2');
      channel.postMessage({ key, value: serialized });
      channel.close();
    }
    pushSyncKey(key, value);
  } catch (error) {
    console.warn(`Could not sync fresh store key "${key}".`, error);
  }
};

const isValidStoredShape = (key, fallback, value) => {
  if (key === 'cart') return Array.isArray(value) || Boolean(value && typeof value === 'object');
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (fallback && typeof fallback === 'object') return Boolean(value && typeof value === 'object' && !Array.isArray(value));
  return true;
};

const readStoredValue = (key, initialValue) => {
  const fallback = typeof initialValue === 'function' ? initialValue() : initialValue;
  if (typeof window === 'undefined') return fallback;

  try {
    const storageKey = `${STORAGE_PREFIX}${key}`;
    const snapshotRaw = window.localStorage.getItem(`${STORAGE_PREFIX}snapshot`);
    if (snapshotRaw) {
      const snapshot = JSON.parse(snapshotRaw);
      if (snapshot?.schemaVersion === STORE_VERSION && Object.prototype.hasOwnProperty.call(snapshot.state || {}, key)) {
        const snapshotValue = snapshot.state[key];
        if (isValidStoredShape(key, fallback, snapshotValue)) return snapshotValue;
      }
    }
    const stored = window.localStorage.getItem(storageKey)
      || window.localStorage.getItem(`${LEGACY_STORAGE_PREFIX}${key}`);
    if (!stored) return fallback;
    const value = JSON.parse(stored);
    if (!isValidStoredShape(key, fallback, value)) return fallback;
    return value;
  } catch (error) {
    console.warn(`Could not load persisted POS data for "${key}".`, error);
    return fallback;
  }
};

const usePersistedState = (key, initialValue) => {
  const [value, setRawValue] = useState(() => readStoredValue(key, initialValue));
  const storageKey = `${STORAGE_PREFIX}${key}`;
  const fallbackRef = useRef(typeof initialValue === 'function' ? initialValue() : initialValue);
  const localUpdateRef = useRef(false);
  const setValue = useCallback(updater => {
    localUpdateRef.current = true;
    setRawValue(updater);
  }, []);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(value);
      const hasLocalUpdate = localUpdateRef.current;
      localUpdateRef.current = false;
      const storedValue = window.localStorage.getItem(storageKey);
      const legacyValue = window.localStorage.getItem(`${LEGACY_STORAGE_PREFIX}${key}`);
      const snapshotKey = `${STORAGE_PREFIX}snapshot`;
      const hasSnapshot = Boolean(window.localStorage.getItem(snapshotKey));
      const shouldPersist = hasLocalUpdate
        || (!storedValue && !hasSnapshot)
        || (!storedValue && Boolean(legacyValue));
      if (!shouldPersist) return;

      if (storedValue !== serialized) {
        window.localStorage.setItem(storageKey, serialized);
      }
      const snapshot = JSON.parse(window.localStorage.getItem(snapshotKey) || '{"schemaVersion":2,"state":{}}');
      snapshot.schemaVersion = STORE_VERSION;
      snapshot.updatedAt = new Date().toISOString();
      snapshot.state = snapshot.state || {};
      snapshot.state[key] = value;
      if (key === 'bookings') snapshot.state.reservations = value;
      if (key === 'shiftState' || key === 'shiftHistory') {
        const currentShift = key === 'shiftState' ? value : snapshot.state.shiftState;
        const shiftHistory = key === 'shiftHistory' ? value : snapshot.state.shiftHistory || [];
        snapshot.state.shifts = [currentShift, ...shiftHistory].filter(Boolean);
      }
      window.localStorage.setItem(snapshotKey, JSON.stringify(snapshot));
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('restaurant-pos:sync:v2');
        channel.postMessage({ key, value: serialized });
        channel.close();
      }
      if (hasLocalUpdate) {
        pushSyncKey(key, value);
      }
    } catch (error) {
      console.warn(`Could not persist POS data for "${key}".`, error);
    }
  }, [key, storageKey, value]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.storageArea !== window.localStorage || event.key !== storageKey) return;

      if (event.newValue === null) {
        setValue(fallbackRef.current);
        return;
      }

      try {
        const nextValue = JSON.parse(event.newValue);
        const fallback = fallbackRef.current;
        if (!isValidStoredShape(key, fallback, nextValue)) return;
        setRawValue(current => JSON.stringify(current) === event.newValue ? current : nextValue);
      } catch (error) {
        console.warn(`Could not sync persisted POS data for "${key}".`, error);
      }
    };

    const handleRemoteSync = (event) => {
      if (event.detail?.key !== key || typeof event.detail?.serialized !== 'string') return;
      try {
        const nextValue = event.detail.value;
        if (!isValidStoredShape(key, fallbackRef.current, nextValue)) return;
        setRawValue(current => JSON.stringify(current) === event.detail.serialized ? current : nextValue);
      } catch (error) {
        console.warn(`Could not apply remote sync for "${key}".`, error);
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('restaurant-pos:remote-sync', handleRemoteSync);
    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('restaurant-pos:sync:v2');
      channel.onmessage = event => {
        if (event.data?.key !== key || typeof event.data?.value !== 'string') return;
        try {
          const nextValue = JSON.parse(event.data.value);
          if (!isValidStoredShape(key, fallbackRef.current, nextValue)) return;
          setRawValue(current => JSON.stringify(current) === event.data.value ? current : nextValue);
        } catch (error) {
          console.warn(`Could not sync POS data for "${key}".`, error);
        }
      };
    }
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('restaurant-pos:remote-sync', handleRemoteSync);
      channel?.close();
    };
  }, [key, storageKey]);

  return [value, setValue];
};

export const useRestaurant = () => {
  const ctx = useContext(RestaurantContext);
  if (!ctx) throw new Error('useRestaurant must be used within RestaurantProvider');
  return ctx;
};

const matchesKitchenItem = (tableItem, kitchenItem) => (
  tableItem.id != null
    ? tableItem.id === kitchenItem.id
    : tableItem.name === kitchenItem.name
      && tableItem.size === kitchenItem.size
      && tableItem.note === kitchenItem.note
);

export const RestaurantProvider = ({ children }) => {
  const [tables, setTables] = usePersistedState('tables', INITIAL_SEED?.tables || []);
  const [bookings, setBookings] = usePersistedState('bookings', INITIAL_SEED?.reservations || []);
  const [kitchenOrders, setKitchenOrders] = usePersistedState('kitchenOrders', INITIAL_SEED?.orders || []);
  const [tableSessions, setTableSessions] = usePersistedState('tableSessions', INITIAL_SEED?.tableSessions || []);
  const [orderItems, setOrderItems] = usePersistedState('orderItems', INITIAL_SEED?.orderItems || []);
  const [orders, setOrders] = usePersistedState('orders', INITIAL_SEED?.orders || []);
  const [payments, setPayments] = usePersistedState('payments', INITIAL_SEED?.payments || []);
  const [serviceRequests, setServiceRequests] = usePersistedState('serviceRequests', INITIAL_SEED?.serviceRequests || []);
  const [cashMovements, setCashMovements] = usePersistedState('cashMovements', INITIAL_SEED?.cashMovements || []);
  const [settings, setSettings] = usePersistedState('settings', INITIAL_SEED?.settings || {
    vatRate: 8,
    serviceFeePercent: 0,
    roundingUnit: 1000,
    requireFirstOrderApproval: false,
    maxItemQuantity: 20,
    maxOrdersPerTenMinutes: 5,
    maxNoteLength: 200,
    qrTokenTtlHours: 12,
    customerCancelMinutes: 2,
    groupOrderSubmitMode: 'anyone',
    priceIncludesVat: false,
    bookingConfig: DEFAULT_BOOKING_CONFIG,
  });
  const [bookingHolds, setBookingHolds] = usePersistedState('bookingHolds', INITIAL_SEED?.bookingHolds || []);
  const [blockedSlots, setBlockedSlots] = usePersistedState('blockedSlots', INITIAL_SEED?.blockedSlots || []);
  const [bookingWaitlist, setBookingWaitlist] = usePersistedState('bookingWaitlist', INITIAL_SEED?.bookingWaitlist || []);
  const [customerProfiles, setCustomerProfiles] = usePersistedState('customerProfiles', INITIAL_SEED?.customerProfiles || []);
  const [bookingNotifications, setBookingNotifications] = usePersistedState('bookingNotifications', INITIAL_SEED?.bookingNotifications || []);
  const [kitchenChangeSlips, setKitchenChangeSlips] = usePersistedState('kitchenChangeSlips', []);
  const [optionGroups, setOptionGroups] = usePersistedState('optionGroups', [
    {
      id: 'OG-SIZE',
      name: 'Kích cỡ / Khẩu phần',
      required: true,
      minSelect: 1,
      maxSelect: 1,
      options: [
        { name: 'Nhỏ', priceDelta: 0 },
        { name: 'Vừa', priceDelta: 20000 },
        { name: 'Lớn', priceDelta: 45000 },
      ],
    },
    {
      id: 'OG-SPICE',
      name: 'Độ cay',
      required: false,
      minSelect: 0,
      maxSelect: 1,
      options: [
        { name: 'Không cay', priceDelta: 0 },
        { name: 'Ít cay', priceDelta: 0 },
        { name: 'Cay vừa', priceDelta: 0 },
        { name: 'Cay nồng', priceDelta: 0 },
      ],
    },
    {
      id: 'OG-SUGAR',
      name: 'Mức đường & Đá',
      required: false,
      minSelect: 0,
      maxSelect: 2,
      options: [
        { name: 'Ít đường', priceDelta: 0 },
        { name: 'Không đường', priceDelta: 0 },
        { name: 'Ít đá', priceDelta: 0 },
        { name: 'Không đá', priceDelta: 0 },
      ],
    },
  ]);
  const [priceHistory, setPriceHistory] = usePersistedState('priceHistory', []);
  const [suppliers, setSuppliers] = usePersistedState('suppliers', [
    { id: 'SUP-01', name: 'Thực phẩm Sạch Việt', phone: '0909111222', email: 'sales@tpviet.vn', note: 'Giao thịt, gà mỗi sáng 6h' },
    { id: 'SUP-02', name: 'Hải sản Biển Đông', phone: '0908333444', email: 'order@biendong.vn', note: 'Tôm sú, mực tươi' },
  ]);
  const [purchaseOrders, setPurchaseOrders] = usePersistedState('purchaseOrders', []);
  const [stockMovements, setStockMovements] = usePersistedState('stockMovements', []);
  const clientTabId = useMemo(() => getClientTabId(), []);

  useEffect(() => startRealtimeSync(), []);
  const bookingConfig = useMemo(() => normalizeBookingConfig(settings), [settings]);
  const [kitchenHistory, setKitchenHistory] = usePersistedState('kitchenHistory', []);
  const [toasts, setToasts] = useState([]);
  const [activeTable, setActiveTable] = useState(5);
  const [storedCart, setStoredCart] = usePersistedState('cart', {});
  const [menuItems, setMenuItems] = usePersistedState('menuItems', INITIAL_SEED?.menuItems || []);
  const [autoPrintKOT, setAutoPrintKOT] = useState(false);
  const activeTableSession = tableSessions.find(session => (
    session.tableId === activeTable && session.status === 'open'
  )) || null;
  const cartKey = `${activeTable}:${activeTableSession?.id || 'unopened'}`;
  const rawCartLines = Array.isArray(storedCart) ? storedCart : storedCart[cartKey] || [];
  const cart = useMemo(() => rawCartLines.filter(item => !item.removed), [rawCartLines]);
  const setCart = useCallback((updater, options = {}) => {
    setStoredCart(previous => {
      let latestStored = previous;
      try {
        const raw = window.localStorage.getItem(`${STORAGE_PREFIX}cart`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') latestStored = parsed;
        }
      } catch {
        // fallback to in-memory state
      }
      const currentLines = Array.isArray(latestStored) ? latestStored : latestStored[cartKey] || [];
      const activeLines = currentLines.filter(item => !item.removed);
      const nextLines = typeof updater === 'function' ? updater(activeLines, currentLines) : updater;
      const merged = options.replaceAll
        ? nextLines
        : mergeCartLines(currentLines, nextLines);
      return { ...(Array.isArray(latestStored) ? {} : latestStored), [cartKey]: merged };
    });
  }, [cartKey, setStoredCart]);
  const reservations = bookings;

  useEffect(() => {
    const activeTables = tables.filter(table => (
      ['open', 'occupied', 'attention'].includes(table.status)
      && !table.tableSessionId
      && !tableSessions.some(session => session.tableId === table.id && session.status === 'open')
    ));
    if (activeTables.length === 0) return;
    const now = new Date();
    const addedSessions = activeTables.map(table => {
      const existing = tableSessions.find(session => session.tableId === table.id && session.status === 'open');
      return existing || {
        id: `migrated-session-${table.id}`,
        tableId: table.id,
        guestCount: Math.max(1, Number(table.guestCount) || 1),
        openedAt: table.seatTime ? new Date(table.seatTime).toISOString() : now.toISOString(),
        openCode: String(Math.floor(1000 + Math.random() * 9000)),
        token: createId(),
        expiresAt: new Date(now.getTime() + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString(),
        status: 'open',
      };
    });
    setTableSessions(previous => [
      ...previous.filter(session => !addedSessions.some(next => next.id === session.id)),
      ...addedSessions,
    ]);
    setTables(previous => previous.map(table => {
      const session = addedSessions.find(item => item.tableId === table.id);
      return session ? { ...table, tableSessionId: session.id } : table;
    }));
  }, [tables, tableSessions, settings.qrTokenTtlHours, setTableSessions, setTables]);

  // Tùy chọn giao diện phía khách hàng (Ngôn ngữ, Chế độ tối, Cỡ chữ lớn)
  const [customerPrefs, setCustomerPrefs] = useState({
    lang: 'vi',
    darkMode: false,
    largeText: false,
  });
  const setCustomerLang = useCallback((lang) => setCustomerPrefs(p => ({ ...p, lang })), []);
  const toggleCustomerDarkMode = useCallback(() => setCustomerPrefs(p => ({ ...p, darkMode: !p.darkMode })), []);
  const toggleCustomerLargeText = useCallback(() => setCustomerPrefs(p => ({ ...p, largeText: !p.largeText })), []);

  // Kho Voucher quay trúng, Giảm giá đang áp dụng, Thành viên & Đánh giá riêng tư
  const [wonVouchers, setWonVouchers] = usePersistedState('wonVouchers', [
    {
      id: 'VCH-WELCOME',
      code: 'VIP20',
      label: 'Giảm 20% VIP',
      type: 'discount',
      value: 20,
      wonAt: new Date(Date.now() - 86400000).toISOString(),
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
      used: false,
    },
  ]);
  const [appliedDiscount, setAppliedDiscount] = useState(null); // { code, label, type, value }
  const [membersList, setMembersList] = usePersistedState('membersList',
    LOYALTY_MEMBERS.map(m => ({
      ...m,
      history: [
        { date: '10/12/2026', action: 'Thanh toán Bàn 04', points: '+120 điểm' },
        { date: '02/12/2026', action: 'Đặt bàn VIP sinh nhật', points: '+250 điểm' },
      ],
    }))
  );
  const [activeMember, setActiveMember] = useState(null);
  const [privateReviews, setPrivateReviews] = usePersistedState('privateReviews', []);
  const [spinRecords, setSpinRecords] = usePersistedState('spinRecords', {});
  const [splitPayments, setSplitPayments] = usePersistedState('splitPayments', {});
  const [paymentClaims, setPaymentClaims] = usePersistedState('paymentClaims', []);
  const [tableInvoiceInfos, setTableInvoiceInfos] = usePersistedState('tableInvoiceInfos', {});
  const [tableGroupMembers, setTableGroupMembers] = usePersistedState('tableGroupMembers', {});
  const [tableMemberPhones, setTableMemberPhones] = usePersistedState('tableMemberPhones', {});
  const [restockAlerts, setRestockAlerts] = usePersistedState('restockAlerts', []);
  const [takeawayOrders, setTakeawayOrders] = usePersistedState('takeawayOrders', []);

  // ====== PHÂN HỆ QUẢN LÝ & THU NGÂN NÂNG CAO ======
  const todayStr = getLocalDateKey(new Date());

  // 1. Nhân viên hiện tại & PIN Quản lý (Phân quyền chi tiết)
  const [currentStaff, setCurrentStaff] = useState({
    username: 'manager',
    name: 'Lê Thị Manager',
    role: 'pos',
    staffRole: 'manager',
    title: 'Quản lý nhà hàng',
  });
  const [managerPin, setManagerPin] = useState('1234');

  // 2. Quản lý tài khoản nhân viên & chấm công
  const [staffAccounts, setStaffAccounts] = usePersistedState('staff', INITIAL_SEED?.staff || []);

  // 3. Nhật ký thao tác (Audit Log)
  const [auditLogs, setAuditLogs] = usePersistedState('auditLogs', INITIAL_SEED?.auditLogs || [
    { id: 'LOG-01', actor: 'Lê Thị Manager', role: 'Quản lý', action: 'Mở ca làm việc', detail: 'Khởi tạo ca sáng · Tiền mặt đầu ca: 2.000.000đ', timestamp: new Date(Date.now() - 180 * 60000) },
    { id: 'LOG-02', actor: 'Nguyễn Thu Ngân', role: 'Thu ngân', action: 'Áp mã giảm giá', detail: 'Áp mã SALE10 (-10%) cho Bàn 03 (HD-001)', timestamp: new Date(Date.now() - 95 * 60000) },
  ]);

  // 4. Quản lý khuyến mãi (Promotions động)
  const [promotions, setPromotions] = usePersistedState('promotions', INITIAL_SEED?.promotions || [
    { id: 'PM01', code: 'SALE10', label: 'Giảm 10% toàn bàn', type: 'percent', value: 10, minOrder: 0, expiry: '2026-12-31', active: true },
    { id: 'PM02', code: 'VIP20', label: 'Ưu đãi VIP giảm 20%', type: 'percent', value: 20, minOrder: 300000, expiry: '2026-12-31', active: true },
    { id: 'PM03', code: 'WELCOME5', label: 'Khách mới giảm 5%', type: 'percent', value: 5, minOrder: 0, expiry: '2026-12-31', active: true },
    { id: 'PM04', code: 'GIAM50K', label: 'Trừ thẳng 50.000đ', type: 'fixed', value: 50000, minOrder: 250000, expiry: '2026-12-31', active: true },
  ]);

  // 5. Lịch sử hóa đơn (Invoices)
  const [invoices, setInvoices] = usePersistedState('invoices', INITIAL_SEED?.invoices || []);

  const todayKey = getLocalDateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);
  const todayStats = useMemo(() => {
    const todayPaidInvoices = invoices.filter(i => i.status === 'paid' && getLocalDateKey(i.createdAt) === todayKey);
    const yesterdayPaidInvoices = invoices.filter(i => i.status === 'paid' && getLocalDateKey(i.createdAt) === yesterdayKey);
    const currentTotals = selectRevenueByPaymentMethod(todayPaidInvoices, payments);
    const previousTotals = selectRevenueByPaymentMethod(yesterdayPaidInvoices, payments);
    const revenue = currentTotals.total;
    const previousRevenue = previousTotals.total;

    return {
      revenue,
      completedOrders: todayPaidInvoices.length,
      activeTableCount: tables.filter(t => t.status === 'occupied' || t.status === 'attention').length,
      cashRevenue: currentTotals.cash,
      transferRevenue: currentTotals.transfer,
      cardRevenue: currentTotals.card,
      revenueChangePercent: previousRevenue > 0 ? ((revenue - previousRevenue) / previousRevenue) * 100 : null,
      orderChange: todayPaidInvoices.length - yesterdayPaidInvoices.length,
      hasPreviousDayData: yesterdayPaidInvoices.length > 0,
    };
  }, [invoices, payments, tables, todayKey, yesterdayKey]);
  const sortedInvoices = useMemo(
    () => [...invoices].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [invoices]
  );

  // 6. Kết ca thu ngân (Shift State & History)
  const [shiftState, setShiftState] = usePersistedState('shiftState', {
    shiftId: 'CA-SANG-01',
    cashierName: 'Nguyễn Thu Ngân',
    openingCash: 2000000,
    openedAt: new Date(Date.now() - 240 * 60000),
    status: 'open',
  });
  const [shiftHistory, setShiftHistory] = usePersistedState('shiftHistory', []);
  const shifts = useMemo(() => [shiftState, ...shiftHistory].filter(Boolean), [shiftState, shiftHistory]);

  // 7. Quản lý kho & Định mức nguyên liệu theo món
  const [ingredients, setIngredients] = usePersistedState('ingredients', [
    { id: 'NL01', name: 'Thịt bò Úc Ribeye', stock: 8.5, min: 5, unit: 'kg', costPerUnit: 320000 },
    { id: 'NL02', name: 'Tôm sú tươi', stock: 4.2, min: 5, unit: 'kg', costPerUnit: 240000 },
    { id: 'NL03', name: 'Gà ta thả vườn', stock: 12, min: 4, unit: 'kg', costPerUnit: 135000 },
    { id: 'NL04', name: 'Nấm kim châm', stock: 6, min: 8, unit: 'gói', costPerUnit: 15000 },
    { id: 'NL05', name: 'Trà xanh túi lọc & siro', stock: 24, min: 15, unit: 'ly', costPerUnit: 12000 },
    { id: 'NL06', name: 'Gạo thơm & bún/mì', stock: 25, min: 10, unit: 'kg', costPerUnit: 22000 },
  ]);
  const [menuRecipes, setMenuRecipes] = usePersistedState('menuRecipes', {
    1: [{ ingredientId: 'NL02', qty: 0.15 }],
    2: [{ ingredientId: 'NL02', qty: 0.2 }],
    3: [{ ingredientId: 'NL03', qty: 0.5 }, { ingredientId: 'NL06', qty: 0.2 }],
    4: [{ ingredientId: 'NL01', qty: 0.3 }],
    6: [{ ingredientId: 'NL02', qty: 0.4 }, { ingredientId: 'NL04', qty: 1 }],
    7: [{ ingredientId: 'NL01', qty: 0.4 }],
    9: [{ ingredientId: 'NL05', qty: 1 }],
    13: [{ ingredientId: 'NL06', qty: 0.25 }, { ingredientId: 'NL02', qty: 0.1 }],
  });

  // Helper ghi nhật ký Audit Log
  const addAuditLog = useCallback((action, detail, customActor) => {
    setAuditLogs(prev => [{
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      actor: customActor || currentStaff?.name || 'Hệ thống',
      role: currentStaff?.title || 'Nhân viên',
      action,
      detail,
      timestamp: new Date(),
    }, ...prev]);
  }, [currentStaff]);

  // Báo hết món (86 / Sold-out) & Mở bán lại
  const toggleSoldOut = useCallback((itemId, forcedAvailable = undefined) => {
    setMenuItems(prev => prev.map(it => {
      if (Number(it.id) === Number(itemId)) {
        const nextAvailable = forcedAvailable !== undefined ? Boolean(forcedAvailable) : it.available === false;
        return {
          ...it,
          available: nextAvailable,
          lockedByIngredientIds: nextAvailable ? [] : (it.lockedByIngredientIds || []),
        };
      }
      return it;
    }));
  }, [setMenuItems]);

  const toastTimers = useRef({});

  // Toast notification
  const addToast = useCallback((message, type = 'success', duration = 3500) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type, exiting: false }]);
    toastTimers.current[id] = setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
        delete toastTimers.current[id];
      }, 300);
    }, duration);
  }, []);

  const dismissToast = useCallback((id) => {
    clearTimeout(toastTimers.current[id]);
    setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 300);
  }, []);

  // Báo hết NGUYÊN LIỆU -> tự khóa mọi món dùng nguyên liệu đó (dựa trên menuRecipes) & mở bán lại
  const toggleIngredientOutOfStock = useCallback((ingredientId) => {
    const ing = ingredients.find(i => i.id === ingredientId);
    if (!ing) return;
    const nextOutOfStock = !ing.outOfStock;
    const nextIngredients = ingredients.map(i => (
      i.id === ingredientId ? { ...i, outOfStock: nextOutOfStock } : i
    ));
    setIngredients(nextIngredients);
    const outIds = new Set(nextIngredients.filter(i => i.outOfStock).map(i => i.id));
    let affectedCount = 0;

    setMenuItems(prev => prev.map(item => {
      const recipe = menuRecipes[item.id] || [];
      const usesTarget = recipe.some(r => r.ingredientId === ingredientId);
      if (!usesTarget) return item;
      affectedCount += 1;
      const stillBlockedBy = recipe.filter(r => outIds.has(r.ingredientId)).map(r => r.ingredientId);
      if (nextOutOfStock) {
        return { ...item, available: false, lockedByIngredientIds: stillBlockedBy };
      }
      return {
        ...item,
        available: stillBlockedBy.length === 0 ? true : false,
        lockedByIngredientIds: stillBlockedBy,
      };
    }));
    addAuditLog(
      nextOutOfStock ? 'Báo hết nguyên liệu (86)' : 'Mở bán lại nguyên liệu',
      `${ing.name} (${ing.id}) · Ảnh hưởng ${affectedCount} món`
    );
    addToast(
      nextOutOfStock
        ? `⛔ Đã báo hết "${ing.name}" và tự khóa ${affectedCount} món liên quan!`
        : `✅ Đã mở bán lại "${ing.name}" và đồng bộ ${affectedCount} món!`,
      nextOutOfStock ? 'warning' : 'success'
    );
  }, [ingredients, menuRecipes, setIngredients, setMenuItems, addAuditLog, addToast]);

  const openTable = useCallback((tableId, guestCount) => {
    const table = tables.find(item => item.id === Number(tableId));
    if (!table || table.status === 'locked' || table.status === 'occupied' || table.status === 'attention') {
      addToast('Không thể mở bàn này khi bàn đang khóa hoặc có khách.', 'error');
      return null;
    }
    const now = new Date();
    const session = {
      id: createId(),
      tableId: table.id,
      guestCount: Math.max(1, Math.min(Number(guestCount) || 1, table.capacity)),
      openedAt: now.toISOString(),
      openCode: String(Math.floor(1000 + Math.random() * 9000)),
      token: createId(),
      expiresAt: new Date(now.getTime() + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString(),
      status: 'open',
    };
    setTableSessions(previous => [
      ...previous.map(item => item.tableId === table.id && item.status === 'open'
        ? { ...item, status: 'closed', closedAt: now.toISOString(), token: null }
        : item),
      session,
    ]);
    setTables(previous => previous.map(item => item.id === table.id ? {
      ...item,
      status: 'open',
      currentOrder: [],
      totalAmount: 0,
      seatTime: now.toISOString(),
      tableSessionId: session.id,
      guestCount: session.guestCount,
    } : item));
    setActiveTable(table.id);
    addAuditLog('Mở bàn', `${table.name} · ${session.guestCount} khách · Mã mở bàn ${session.openCode}`);
    return session;
  }, [tables, settings.qrTokenTtlHours, setTableSessions, setTables, addToast, addAuditLog]);

  const validateTableAccess = useCallback((tableId, token) => {
    const table = tables.find(item => String(item.id) === String(tableId));
    const session = tableSessions.find(item => (
      item.tableId === Number(tableId) && item.status === 'open' && item.id === table?.tableSessionId
    ));
    if (!table || !session) return { valid: false, reason: 'Bàn chưa mở hoặc phiên đã kết thúc.' };
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      return { valid: false, reason: 'Mã QR đã hết hạn. Vui lòng gọi nhân viên để mở lại bàn.' };
    }
    if (!token || session.token !== token) {
      return { valid: false, reason: 'Mã QR không hợp lệ hoặc đã cũ. Vui lòng gọi nhân viên để kiểm tra.' };
    }
    return { valid: true, table, session };
  }, [tables, tableSessions]);

  const enterTableByOpenCode = useCallback((tableId, code) => {
    const cleanCode = String(code || '').trim();
    if (!cleanCode) return false;
    const nowMs = Date.now();
    // 1. If a specific tableId was provided, check that table's open sessions
    if (tableId) {
      const table = tables.find(item => item.id === Number(tableId));
      const session = tableSessions.find(item => (
        item.tableId === Number(tableId)
        && item.status === 'open'
        && new Date(item.expiresAt).getTime() > nowMs
        && item.openCode === cleanCode
      ));
      if (session && table) {
        if (table.tableSessionId !== session.id) {
          setTables(prev => prev.map(t => (t.id === table.id ? { ...t, tableSessionId: session.id } : t)));
        }
        setActiveTable(table.id);
        return table.id;
      }
      return false;
    }
    // 2. No tableId in URL: find any open table session matching this 4-digit openCode
    const matchedSession = tableSessions.find(item => (
      item.status === 'open'
      && new Date(item.expiresAt).getTime() > nowMs
      && item.openCode === cleanCode
    ));
    if (!matchedSession) return false;
    const matchedTable = tables.find(t => t.id === matchedSession.tableId);
    if (matchedTable && matchedTable.tableSessionId !== matchedSession.id) {
      setTables(prev => prev.map(t => (t.id === matchedTable.id ? { ...t, tableSessionId: matchedSession.id } : t)));
    }
    setActiveTable(matchedSession.tableId);
    return matchedSession.tableId;
  }, [tables, tableSessions, setTables]);

  const closeTable = useCallback((tableId) => {
    const table = tables.find(item => item.id === Number(tableId));
    if (!table || Number(table.totalAmount || 0) > 0) {
      addToast('Thanh toán hóa đơn trước khi đóng bàn.', 'warning');
      return false;
    }
    const closedAt = new Date().toISOString();
    setTableSessions(previous => previous.map(session => (
      session.tableId === table.id && session.status === 'open'
        ? { ...session, status: 'closed', closedAt, token: null }
        : session
    )));
    setTables(previous => previous.map(item => item.id === table.id
      ? { ...item, status: 'cleaning', tableSessionId: null }
      : item));
    return true;
  }, [tables, setTableSessions, setTables, addToast]);

  const markTableClean = useCallback((tableId) => {
    setTables(previous => previous.map(item => item.id === Number(tableId) && item.status === 'cleaning'
      ? { ...item, status: 'available', currentOrder: [], totalAmount: 0, seatTime: null, guestCount: 0, attentionType: null }
      : item));
    addToast('Đã xác nhận dọn bàn, bàn đã sẵn sàng.', 'success');
  }, [setTables, addToast]);

  const toggleTableLock = useCallback(tableId => {
    const table = tables.find(item => item.id === Number(tableId));
    if (!table || !['available', 'locked'].includes(table.status)) {
      addToast('Chỉ có thể khóa hoặc mở khóa bàn đang trống.', 'warning');
      return false;
    }
    const status = table.status === 'locked' ? 'available' : 'locked';
    setTables(previous => previous.map(item => item.id === table.id ? { ...item, status } : item));
    addToast(status === 'locked' ? `Đã tạm khóa ${table.name}.` : `Đã mở khóa ${table.name}.`, 'success');
    return true;
  }, [tables, setTables, addToast]);

  const updateSettings = useCallback(patch => {
    setSettings(previous => ({ ...previous, ...patch }));
  }, [setSettings]);

  const loadSampleData = useCallback(() => {
    const seed = createSeedData();
    setTables(seed.tables);
    setBookings(seed.reservations);
    setKitchenOrders(seed.orders);
    setOrders(seed.orders);
    setOrderItems(seed.orderItems);
    setTableSessions(seed.tableSessions);
    setMenuItems(seed.menuItems);
    setInvoices(seed.invoices);
    setPayments(seed.payments);
    setServiceRequests(seed.serviceRequests);
    setCashMovements(seed.cashMovements);
    setPromotions(seed.promotions);
    setStaffAccounts(seed.staff);
    setAuditLogs(seed.auditLogs);
    setSettings(seed.settings);
    setRestaurantInfo(seed.restaurantInfo);
    setShiftHistory([]);
    setShiftState({
      shiftId: `CA-${new Date().getFullYear()}-0001`,
      cashierName: 'Nguyễn Thu Ngân',
      openingCash: 2000000,
      openedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      status: 'open',
    });
    setStoredCart({});
    setTakeawayOrders([]);
    setKitchenHistory([]);
    setPrivateReviews([]);
    setSpinRecords({});
    setSplitPayments({});
    setPaymentClaims([]);
    setTableInvoiceInfos({});
    setTableGroupMembers({});
    setTableMemberPhones({});
    setRestockAlerts([]);
    setBookingHolds([]);
    setBlockedSlots([]);
    setBookingWaitlist([]);
    setCustomerProfiles(seed.customerProfiles || []);
    setBookingNotifications([]);
    resetRemoteSyncStore({
      tables: seed.tables,
      bookings: seed.reservations,
      kitchenOrders: seed.orders,
      orders: seed.orders,
      orderItems: seed.orderItems,
      tableSessions: seed.tableSessions,
      menuItems: seed.menuItems,
      invoices: seed.invoices,
      payments: seed.payments,
      promotions: seed.promotions,
      staff: seed.staff,
      settings: seed.settings,
      restaurantInfo: seed.restaurantInfo,
      customerProfiles: seed.customerProfiles || [],
    });
    addToast('Đã nạp lại dữ liệu mẫu nhất quán.', 'success');
  }, [
    setTables, setBookings, setKitchenOrders, setOrders, setOrderItems, setTableSessions,
    setMenuItems, setInvoices, setPayments, setServiceRequests, setCashMovements,
    setPromotions, setStaffAccounts, setAuditLogs, setSettings, setShiftHistory, setShiftState,
    setStoredCart, setTakeawayOrders, setKitchenHistory, setPrivateReviews, setSpinRecords,
    setSplitPayments, setPaymentClaims, setTableInvoiceInfos, setTableGroupMembers,
    setTableMemberPhones, setRestockAlerts, setBookingHolds, setBlockedSlots,
    setBookingWaitlist, setCustomerProfiles, setBookingNotifications, addToast,
  ]);

  // Cart management (for QR customer — per-line last-write-wins merge for group ordering)
  const addToCart = useCallback((item) => {
    const maxQuantity = Math.max(1, Number(settings.maxItemQuantity) || 20);
    const menuItem = menuItems.find(m => Number(m.id) === Number(item.itemId));
    const stockCap = menuItem?.remainingStock != null ? Math.max(0, Number(menuItem.remainingStock)) : maxQuantity;
    const effectiveCap = Math.min(maxQuantity, stockCap);
    const nowTs = Date.now();
    setCart(prev => {
      const key = `${item.itemId}-${item.size}-${JSON.stringify(item.toppings || [])}-${item.added_by || 'Bạn'}`;
      const existing = prev.find(c => c.key === key);
      const otherQuantity = prev
        .filter(cartItem => cartItem.itemId === item.itemId && cartItem.key !== key)
        .reduce((sum, cartItem) => sum + Number(cartItem.quantity || 0), 0);
      const maxForVariant = Math.max(0, effectiveCap - otherQuantity);
      if (existing) {
        if (existing.quantity + item.quantity > maxForVariant) {
          addToast(stockCap < maxQuantity
            ? `Món này chỉ còn ${stockCap} phần.`
            : `Mỗi món chỉ được gọi tối đa ${maxQuantity} phần.`, 'warning');
        }
        return prev.map(c => c.key === key
          ? { ...c, quantity: Math.min(maxForVariant, c.quantity + item.quantity), updatedAt: nowTs }
          : c);
      }
      if (maxForVariant === 0) {
        addToast(stockCap < maxQuantity
          ? `Món này chỉ còn ${stockCap} phần.`
          : `Mỗi món chỉ được gọi tối đa ${maxQuantity} phần.`, 'warning');
        return prev;
      }
      return [...prev, { ...item, quantity: Math.min(maxForVariant, item.quantity), key, cartId: createId(), updatedAt: nowTs }];
    });
  }, [settings.maxItemQuantity, menuItems, setCart, addToast]);

  const updateCartItem = useCallback((cartId, quantity) => {
    const maxQuantity = Math.max(1, Number(settings.maxItemQuantity) || 20);
    const nowTs = Date.now();
    if (quantity <= 0) {
      setCart((_, currentLines) => currentLines.map(c => (
        c.cartId === cartId ? { ...c, removed: true, updatedAt: nowTs } : c
      )));
    } else {
      setCart(prev => {
        const target = prev.find(item => item.cartId === cartId);
        if (!target) return prev;
        const menuItem = menuItems.find(m => Number(m.id) === Number(target.itemId));
        const stockCap = menuItem?.remainingStock != null ? Math.max(0, Number(menuItem.remainingStock)) : maxQuantity;
        const effectiveCap = Math.min(maxQuantity, stockCap);
        const otherQuantity = prev
          .filter(item => item.itemId === target.itemId && item.cartId !== cartId)
          .reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        const allowed = Math.max(1, effectiveCap - otherQuantity);
        return prev.map(item => item.cartId === cartId
          ? { ...item, quantity: Math.min(quantity, allowed), updatedAt: nowTs }
          : item);
      });
    }
  }, [setCart, menuItems, settings.maxItemQuantity]);

  const refreshCartPrice = useCallback(cartId => {
    const nowTs = Date.now();
    setCart(previous => previous.map(item => {
      if (item.cartId !== cartId) return item;
      const currentItem = menuItems.find(menuItem => menuItem.id === item.itemId);
      if (!currentItem) return item;
      const toppingTotal = (item.toppings || []).reduce((sum, topping) => sum + Number(topping.price || 0), 0);
      return { ...item, basePrice: currentItem.price, price: currentItem.price + toppingTotal, updatedAt: nowTs };
    }));
  }, [setCart, menuItems]);

  const clearCart = useCallback(() => setCart([], { replaceAll: true }), [setCart]);

  // Send cart to kitchen (Hỗ trợ gọi nhiều lượt tại bàn + Mang về / Giao hàng)
  const submitOrder = useCallback((options = {}) => {
    if (cart.length === 0) return null;
    const { orderNote = '', orderMode = 'dinein', deliveryInfo = null } = options;
    const now = new Date();
    const tableId = activeTable;
    const table = tables.find(t => t.id === tableId);
    const idempotencyKey = options.idempotencyKey || createId();
    const duplicate = orders.find(order => order.idempotencyKey === idempotencyKey);
    if (duplicate) {
      return {
        orderId: duplicate.id,
        round: duplicate.round || 1,
        itemCount: duplicate.items?.reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0,
        totalAmount: duplicate.totalAmount || 0,
        orderMode: duplicate.orderMode || orderMode,
        createdAt: duplicate.createdAt,
      };
    }
    if (String(orderNote).length > Number(settings.maxNoteLength || 200)) {
      throw new Error(`Ghi chú không được vượt quá ${settings.maxNoteLength || 200} ký tự.`);
    }
    const currentSession = tableSessions.find(session => (
      session.tableId === tableId && session.status === 'open' && session.id === table?.tableSessionId
    ));
    if (orderMode === 'dinein' && !currentSession) {
      throw new Error('Bàn chưa mở hoặc phiên bàn đã kết thúc. Vui lòng gọi nhân viên.');
    }
    if (orderMode === 'dinein' && new Date(currentSession.expiresAt).getTime() <= Date.now()) {
      throw new Error('Phiên QR đã hết hạn. Vui lòng gọi nhân viên để mở lại bàn.');
    }
    const unavailableItem = cart.find(cartItem => {
      const currentItem = menuItems.find(item => item.id === cartItem.itemId);
      return !currentItem || currentItem.available === false;
    });
    if (unavailableItem) throw new Error(`${unavailableItem.name} vừa hết món. Hãy xóa món này khỏi giỏ rồi thử lại.`);
    const changedPriceItem = cart.find(cartItem => {
      const currentItem = menuItems.find(item => item.id === cartItem.itemId);
      return currentItem && Number(currentItem.price) !== Number(cartItem.basePrice ?? cartItem.price);
    });
    if (changedPriceItem) throw new Error(`Giá ${changedPriceItem.name} đã thay đổi. Hãy cập nhật món trong giỏ rồi thử lại.`);
    const recentOrders = orders.filter(order => (
      order.tableSessionId === currentSession?.id
      && Date.now() - new Date(order.createdAt).getTime() < 10 * 60 * 1000
      && order.status !== 'cancelled'
    ));
    if (recentOrders.length >= Number(settings.maxOrdersPerTenMinutes || 5)) {
      throw new Error(`Chỉ được gửi tối đa ${settings.maxOrdersPerTenMinutes || 5} đợt gọi trong 10 phút.`);
    }
    const existingRounds = (table?.currentOrder || []).map(i => i.round || 1);
    const nextRound = existingRounds.length > 0 ? Math.max(...existingRounds) + 1 : 1;
    const kitchenOrderId = createSequentialId('order', orders, now);
    const requiresApproval = orderMode === 'dinein'
      && settings.requireFirstOrderApproval
      && !orders.some(order => order.tableSessionId === currentSession?.id);

    const calcItemTotal = (c) => {
      const unitBase = c.basePrice !== undefined ? c.basePrice : c.price;
      const toppingCost = c.basePrice !== undefined
        ? (c.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0)
        : 0;
      return (unitBase + toppingCost) * c.quantity;
    };

    const batchTotal = cart.reduce((sum, c) => sum + calcItemTotal(c), 0);
    const batchCount = cart.reduce((sum, c) => sum + c.quantity, 0);
    const orderItems = cart.map(c => ({
      id: createId(),
      itemId: c.itemId,
      name: c.name,
      category: c.category,
      quantity: c.quantity,
      price: c.basePrice !== undefined ? c.basePrice : c.price,
      note: [c.note, orderNote ? `[Đơn] ${orderNote}` : ''].filter(Boolean).join(' · '),
      size: c.size || '',
      toppings: c.toppings || [],
      addedBy: c.added_by || 'Bạn',
    }));

    if (orderMode === 'dinein') {
      const newItems = orderItems.map(c => ({
        ...c,
        status: requiresApproval ? 'awaiting_approval' : 'pending',
        round: nextRound,
        orderedAt: now.toISOString(),
        orderId: kitchenOrderId,
        tableSessionId: currentSession?.id || null,
      }));

      setTables(prev => prev.map(t => {
        if (t.id === tableId) {
          const updatedOrder = [...t.currentOrder, ...newItems];
          const total = updatedOrder.reduce((sum, item) => {
            if (item.status === 'cancelled') return sum;
            const toppingCost = (item.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
            return sum + (item.price + toppingCost) * item.quantity;
          }, 0);
          return {
            ...t,
            status: 'occupied',
            currentOrder: updatedOrder,
            totalAmount: total,
            seatTime: t.seatTime || now,
          };
        }
        return t;
      }));
    } else {
      const modePrefix = orderMode === 'takeaway' ? '🛍️ Mang về' : '🛵 Giao hàng';
      const newTakeawayOrder = {
        id: kitchenOrderId,
        mode: orderMode,
        customerName: deliveryInfo?.name || 'Khách lẻ',
        phone: deliveryInfo?.phone || '',
        address: deliveryInfo?.address || '',
        pickupTime: deliveryInfo?.pickupTime || 'Ngay khi xong',
        note: orderNote,
        items: cart.map(c => ({ ...c })),
        totalAmount: batchTotal,
        status: 'pending',
        createdAt: now.toISOString(),
      };
      setTakeawayOrders(prev => [newTakeawayOrder, ...prev]);
      addToast(`${modePrefix} #${kitchenOrderId} đã gửi xuống bếp!`, 'success');
    }

    const kitchenLabel = orderMode === 'dinein'
      ? (table ? table.name : `Bàn ${tableId}`)
      : `${orderMode === 'takeaway' ? '🛍️ Mang về' : '🛵 Giao hàng'} · ${deliveryInfo?.name || 'Khách'}`;

    const kitchenOrder = {
      id: kitchenOrderId,
      tableId: orderMode === 'dinein' ? tableId : null,
      tableName: kitchenLabel,
      orderMode,
      deliveryInfo,
      orderNote,
      items: orderItems.map(c => ({
        ...c,
        status: requiresApproval ? 'awaiting_approval' : 'pending',
      })),
      tableSessionId: currentSession?.id || null,
      idempotencyKey,
      round: orderMode === 'dinein' ? nextRound : 1,
      totalAmount: batchTotal,
      createdAt: now.toISOString(),
      status: requiresApproval ? 'awaiting_approval' : 'pending',
    };

    setKitchenOrders(prev => [kitchenOrder, ...prev]);
    setOrders(prev => [kitchenOrder, ...prev]);
    setOrderItems(prev => [...prev, ...kitchenOrder.items.map(item => ({
      ...item,
      orderId: kitchenOrder.id,
      tableSessionId: kitchenOrder.tableSessionId,
    }))]);
    // Tự động trừ số lượng giới hạn món (nếu có remainingStock)
    setMenuItems(prevMenu => prevMenu.map(menuItem => {
      if (menuItem.remainingStock == null) return menuItem;
      const orderedQty = cart
        .filter(c => Number(c.itemId) === Number(menuItem.id))
        .reduce((sum, c) => sum + Number(c.quantity || 0), 0);
      if (!orderedQty) return menuItem;
      const nextStock = Math.max(0, Number(menuItem.remainingStock) - orderedQty);
      return {
        ...menuItem,
        remainingStock: nextStock,
        available: nextStock > 0 ? menuItem.available : false,
      };
    }));
    // (Stock deduction now happens when kitchen starts cooking / startCooking, and refunds if cancelled before cooking.)
    clearCart();
    if (orderMode === 'dinein') {
      addToast(`✅ Đã gửi ${batchCount} món (Lượt ${nextRound}) xuống bếp!`, 'success');
    }
    return {
      orderId: kitchenOrderId,
      round: orderMode === 'dinein' ? nextRound : 1,
      itemCount: batchCount,
      totalAmount: batchTotal,
      orderMode,
      deliveryInfo,
      createdAt: now.toISOString(),
    };
  }, [
    cart, activeTable, tables, tableSessions, menuItems, orders, settings, menuRecipes,
    setOrders, setOrderItems, clearCart, addToast,
  ]);

  const emitKitchenChangeSlip = useCallback(({ orderId, tableName, changeType, itemName, detail, reason, actor }) => {
    const slip = {
      id: `CHG-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      orderId: orderId || '',
      tableName: tableName || 'Bàn',
      changeType, // 'cancel' | 'modify' | 'qty' | 'resend' | 'urgent'
      itemName,
      detail,
      reason: reason || '',
      actor: actor || currentStaff?.name || 'Thu ngân',
      createdAt: new Date().toISOString(),
      acknowledged: false,
    };
    setKitchenChangeSlips(prev => [slip, ...prev].slice(0, 50));
    return slip;
  }, [currentStaff?.name, setKitchenChangeSlips]);

  const acknowledgeKitchenChangeSlip = useCallback((slipId) => {
    setKitchenChangeSlips(prev => prev.map(s => (s.id === slipId ? { ...s, acknowledged: true } : s)));
  }, [setKitchenChangeSlips]);

  const acceptOrder = useCallback((orderId) => {
    const acceptedAt = new Date().toISOString();
    const order = kitchenOrders.find(o => o.id === orderId);
    const update = o => (o.id !== orderId ? o : {
      ...o,
      status: 'accepted',
      acceptedAt: o.acceptedAt || acceptedAt,
      items: o.items.map(i => i.status === 'cancelled' || i.status === 'ready' || i.status === 'served' ? i : { ...i, status: 'accepted' }),
    });
    setKitchenOrders(prev => prev.map(update));
    setOrders(prev => prev.map(update));
    setOrderItems(prev => prev.map(item => (
      item.orderId === orderId && item.status === 'pending' ? { ...item, status: 'accepted' } : item
    )));
    if (order?.tableId) {
      const activeItems = order.items.filter(i => i.status !== 'cancelled');
      setTables(prev => prev.map(t => (t.id !== order.tableId ? t : {
        ...t,
        currentOrder: t.currentOrder.map(oi => (
          activeItems.some(item => matchesKitchenItem(oi, item)) && oi.status === 'pending'
            ? { ...oi, status: 'accepted' }
            : oi
        )),
      })));
    }
    addToast(`👍 Bếp đã nhận làm phiếu ${orderId}`, 'info');
  }, [kitchenOrders, setKitchenOrders, setOrders, setOrderItems, setTables, addToast]);

  const toggleOrderUrgent = useCallback((orderId) => {
    let nextFlag = false;
    const toggle = o => {
      if (o.id !== orderId) return o;
      nextFlag = !o.urgent;
      return { ...o, urgent: nextFlag };
    };
    setKitchenOrders(prev => prev.map(toggle));
    setOrders(prev => prev.map(toggle));
    const target = kitchenOrders.find(o => o.id === orderId);
    if (nextFlag && target) {
      emitKitchenChangeSlip({
        orderId,
        tableName: target.tableName,
        changeType: 'urgent',
        itemName: 'Toàn bộ phiếu',
        detail: 'Đánh dấu ĐƠN GẤP — ưu tiên chế biến trước',
        reason: 'Ưu tiên phục vụ',
      });
    }
    addToast(nextFlag ? `🚨 Đã đánh dấu gấp phiếu ${orderId}!` : `Đã bỏ đánh dấu gấp phiếu ${orderId}`, nextFlag ? 'warning' : 'info');
  }, [kitchenOrders, setKitchenOrders, setOrders, emitKitchenChangeSlip, addToast]);

  // Chuyển trạng thái cho 1 nhóm món giống nhau trên nhiều bàn ("5 x Cà phê sữa")
  const updateBatchItemsStatus = useCallback((matchFn, nextStatus) => {
    const nowIso = new Date().toISOString();
    const affectedOrderIds = new Set();
    setKitchenOrders(prev => prev.map(order => {
      let changed = false;
      const nextItems = order.items.map(item => {
        if (item.status !== 'cancelled' && matchFn(item, order)) {
          changed = true;
          return { ...item, status: nextStatus };
        }
        return item;
      });
      if (!changed) return order;
      affectedOrderIds.add(order.id);
      const allActive = nextItems.filter(i => i.status !== 'cancelled');
      let nextOrderStatus = order.status;
      if (allActive.length > 0 && allActive.every(i => i.status === 'ready' || i.status === 'served')) {
        nextOrderStatus = 'ready';
      } else if (nextStatus === 'cooking' && ['pending', 'accepted'].includes(order.status)) {
        nextOrderStatus = 'cooking';
      } else if (nextStatus === 'accepted' && order.status === 'pending') {
        nextOrderStatus = 'accepted';
      }
      return {
        ...order,
        status: nextOrderStatus,
        startedAt: order.startedAt || (nextStatus === 'cooking' ? nowIso : order.startedAt),
        completedAt: nextOrderStatus === 'ready' ? nowIso : order.completedAt,
        items: nextItems,
      };
    }));
    addToast(`⚡ Đã chuyển trạng thái nhóm món sang "${nextStatus}"!`, 'success');
    return affectedOrderIds.size;
  }, [setKitchenOrders, addToast]);

  // Restore a kitchen order snapshot for 5-second undo
  const restoreKitchenOrderSnapshot = useCallback((snapshot) => {
    if (!snapshot?.id) return;
    setKitchenOrders(prev => {
      const exists = prev.some(o => o.id === snapshot.id);
      return exists ? prev.map(o => (o.id === snapshot.id ? snapshot : o)) : [snapshot, ...prev];
    });
    setOrders(prev => prev.map(o => (o.id === snapshot.id ? snapshot : o)));
    if (snapshot.tableId) {
      setTables(prev => prev.map(t => {
        if (t.id !== snapshot.tableId) return t;
        return {
          ...t,
          currentOrder: t.currentOrder.map(oi => {
            const match = snapshot.items.find(si => matchesKitchenItem(oi, si));
            return match ? { ...oi, status: match.status } : oi;
          }),
        };
      }));
    }
    addToast(`↩️ Đã hoàn tác thao tác trên phiếu ${snapshot.id}!`, 'info');
  }, [setKitchenOrders, setOrders, setTables, addToast]);

  const applyRecipeStockDelta = useCallback((items = [], direction = -1, refLabel = '') => {
    const nowIso = new Date().toISOString();
    const movements = [];
    setIngredients(prevIng => {
      const next = prevIng.map(ing => ({ ...ing }));
      items.forEach(it => {
        const itemId = it.itemId || it.id;
        const recipe = menuRecipes[itemId] || [];
        recipe.forEach(r => {
          const target = next.find(x => x.id === r.ingredientId);
          if (target) {
            const delta = Number((r.qty * Number(it.quantity || 1) * direction).toFixed(3));
            const nextStock = Math.max(0, Number((target.stock + delta).toFixed(2)));
            target.stock = nextStock;
            if (nextStock === 0 && direction < 0) target.outOfStock = true;
            movements.push({
              id: createId(),
              ingredientId: target.id,
              ingredientName: target.name,
              type: direction < 0 ? 'sale_deduct' : 'sale_refund',
              qty: Math.abs(delta),
              unit: target.unit,
              reason: `${direction < 0 ? 'Trừ kho khi nấu' : 'Hoàn kho do hủy trước nấu'} · ${refLabel}`,
              createdAt: nowIso,
            });
          }
        });
      });
      const outIds = new Set(next.filter(i => i.outOfStock || i.stock <= 0).map(i => i.id));
      if (outIds.size > 0 && direction < 0) {
        setMenuItems(prevMenu => prevMenu.map(mi => {
          const recipe = menuRecipes[mi.id] || [];
          const hit = recipe.filter(r => outIds.has(r.ingredientId)).map(r => r.ingredientId);
          if (hit.length > 0 && mi.available !== false) {
            return { ...mi, available: false, lockedByIngredientIds: hit };
          }
          return mi;
        }));
      }
      return next;
    });
    if (movements.length > 0) {
      setStockMovements(prev => [...movements, ...prev].slice(0, 200));
    }
  }, [menuRecipes, setIngredients, setMenuItems, setStockMovements]);

  // Kitchen actions
  const startCooking = useCallback((orderId) => {
    const startedAt = new Date().toISOString();
    const order = kitchenOrders.find(o => o.id === orderId);
    const undeductedItems = (order?.items || []).filter(i => i.status !== 'cancelled' && !i.stockDeducted);
    if (undeductedItems.length > 0) {
      applyRecipeStockDelta(undeductedItems, -1, `${order?.tableName || ''} #${orderId}`);
    }
    setKitchenOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'cooking',
          startedAt: o.startedAt || startedAt,
          items: o.items.map(i => i.status === 'cancelled' ? i : { ...i, status: 'cooking', stockDeducted: true }),
        };
      }
      return o;
    }));
    setOrders(prev => prev.map(orderItem => orderItem.id === orderId
      ? { ...orderItem, status: 'cooking', startedAt: orderItem.startedAt || startedAt, items: orderItem.items.map(item => item.status === 'cancelled' ? item : { ...item, status: 'cooking', stockDeducted: true }) }
      : orderItem));
    setOrderItems(prev => prev.map(item => item.orderId === orderId && item.status !== 'cancelled'
      ? { ...item, status: 'cooking', stockDeducted: true }
      : item));
    // Update table order status
    if (order) {
      const activeItems = order.items.filter(i => i.status !== 'cancelled');
      setTables(prev => prev.map(t => {
        if (t.id === order.tableId) {
          return {
            ...t,
            currentOrder: t.currentOrder.map(oi =>
              activeItems.some(item => matchesKitchenItem(oi, item)) && oi.status === 'pending'
                ? { ...oi, status: 'cooking', stockDeducted: true } : oi
            ),
          };
        }
        return t;
      }));
    }
    addToast(`👨‍🍳 Bắt đầu chế biến phiếu ${orderId}`, 'info');
  }, [kitchenOrders, applyRecipeStockDelta, addToast, setOrders, setOrderItems]);

  const completeOrder = useCallback((orderId) => {
    const completedAt = new Date().toISOString();
    const order = kitchenOrders.find(o => o.id === orderId);
    if (!order || order.status === 'ready' || order.status === 'cancelled') return;

    setKitchenOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'ready',
          items: o.items.map(i => i.status === 'cancelled' ? i : { ...i, status: 'ready' }),
          completedAt,
        };
      }
      return o;
    }));
    setOrders(prev => prev.map(item => item.id === orderId ? {
      ...item,
      status: 'ready',
      completedAt,
      items: item.items.map(entry => entry.status === 'cancelled' ? entry : { ...entry, status: 'ready' }),
    } : item));
    setOrderItems(prev => prev.map(item => item.orderId === orderId && item.status !== 'cancelled'
      ? { ...item, status: 'ready' }
      : item));
    const activeItems = order.items.filter(i => i.status !== 'cancelled');
    setTables(prev => prev.map(t => t.id === order.tableId ? {
      ...t,
      currentOrder: t.currentOrder.map(oi =>
        activeItems.some(item => matchesKitchenItem(oi, item)) && (oi.status === 'cooking' || oi.status === 'pending')
          ? { ...oi, status: 'ready' } : oi
      ),
    } : t));
    setKitchenHistory(prev => {
      const nextHistory = [{
        id: order.id,
        tableName: order.tableName,
        items: activeItems.map(i => ({ itemId: i.itemId, name: i.name })),
        startedAt: order.startedAt || order.createdAt,
        completedAt,
      }, ...prev].slice(0, 100);
      // Update average prep time on menuItems for customer ETA estimates
      const durationMin = Math.max(1, Math.round((new Date(completedAt).getTime() - new Date(order.startedAt || order.createdAt).getTime()) / 60000));
      const finishedItemIds = new Set(activeItems.map(i => Number(i.itemId)).filter(Boolean));
      if (finishedItemIds.size > 0) {
        setMenuItems(prevMenu => prevMenu.map(mi => {
          if (!finishedItemIds.has(Number(mi.id))) return mi;
          const samples = nextHistory
            .filter(h => (h.items || []).some(it => Number(it.itemId) === Number(mi.id)))
            .map(h => Math.max(1, Math.round((new Date(h.completedAt).getTime() - new Date(h.startedAt).getTime()) / 60000)))
            .filter(v => Number.isFinite(v));
          const avgPrepTime = samples.length > 0
            ? Math.round(samples.reduce((s, v) => s + v, 0) / samples.length)
            : durationMin;
          return { ...mi, avgPrepTime };
        }));
      }
      return nextHistory;
    });
    addToast(`🔔 Phiếu ${orderId} hoàn thành! Phục vụ bưng món.`, 'success');
  }, [kitchenOrders, addToast, setOrders, setOrderItems, setMenuItems]);

  const markServed = useCallback((orderId) => {
    const order = kitchenOrders.find(o => o.id === orderId);
    setKitchenOrders(prev => prev.filter(o => o.id !== orderId));
    setOrders(prev => prev.map(item => item.id === orderId ? {
      ...item,
      status: 'served',
      servedAt: new Date().toISOString(),
      items: item.items.map(entry => entry.status === 'cancelled' ? entry : { ...entry, status: 'served' }),
    } : item));
    setOrderItems(prev => prev.map(item => item.orderId === orderId && item.status !== 'cancelled'
      ? { ...item, status: 'served' }
      : item));
    if (order) {
      const activeItems = order.items.filter(i => i.status !== 'cancelled');
      setTables(prev => prev.map(t => t.id === order.tableId ? {
        ...t,
        currentOrder: t.currentOrder.map(oi =>
          activeItems.some(item => matchesKitchenItem(oi, item)) ? { ...oi, status: 'served' } : oi
        ),
      } : t));
    }
    addToast(`🍽️ Món đã được phục vụ tới bàn!`, 'success');
  }, [kitchenOrders, addToast, setOrders, setOrderItems]);

  const approveOrder = useCallback(orderId => {
    const order = orders.find(item => item.id === orderId);
    if (!order || order.status !== 'awaiting_approval') return false;
    const update = item => item.id === orderId ? {
      ...item,
      status: 'pending',
      approvedAt: new Date().toISOString(),
      items: item.items.map(entry => entry.status === 'awaiting_approval' ? { ...entry, status: 'pending' } : entry),
    } : item;
    setOrders(previous => previous.map(update));
    setKitchenOrders(previous => previous.map(update));
    setOrderItems(previous => previous.map(item => item.orderId === orderId && item.status === 'awaiting_approval'
      ? { ...item, status: 'pending' }
      : item));
    addToast(`Đã duyệt đơn ${orderId}, bếp có thể tiếp nhận.`, 'success');
    return true;
  }, [orders, setOrders, setKitchenOrders, setOrderItems, addToast]);

  const rejectOrder = useCallback((orderId, reason = 'Không được duyệt') => {
    const update = item => item.id === orderId ? {
      ...item,
      status: 'cancelled',
      rejectionReason: reason,
      items: item.items.map(entry => ({ ...entry, status: 'cancelled' })),
    } : item;
    setOrders(previous => previous.map(update));
    setKitchenOrders(previous => previous.filter(item => item.id !== orderId));
    setOrderItems(previous => previous.map(item => item.orderId === orderId
      ? { ...item, status: 'cancelled', rejectionReason: reason }
      : item));
    setTables(previous => previous.map(table => {
      const rejected = table.currentOrder.filter(item => item.orderId === orderId);
      if (!rejected.length) return table;
      const currentOrder = table.currentOrder.map(item => item.orderId === orderId
        ? { ...item, status: 'cancelled', rejectionReason: reason }
        : item);
      const totalAmount = currentOrder.reduce((sum, item) => {
        if (item.status === 'cancelled') return sum;
        const toppings = (item.toppings || []).reduce((value, topping) => value + Number(topping.price || 0), 0);
        return sum + (Number(item.price || 0) + toppings) * Number(item.quantity || 0);
      }, 0);
      return { ...table, currentOrder, totalAmount };
    }));
    addToast(`Đã từ chối đơn ${orderId}.`, 'warning');
    return true;
  }, [setOrders, setKitchenOrders, setOrderItems, setTables, addToast]);

  const updateOrderItemStatus = useCallback((orderId, itemId, status) => {
    const allowed = ['pending', 'cooking', 'ready', 'served', 'cancelled'];
    if (!allowed.includes(status)) throw new Error(`Invalid order item status: ${status}`);
    const updateItems = items => items.map(item => (
      item.id === itemId && (!item.orderId || item.orderId === orderId) ? { ...item, status } : item
    ));
    setOrderItems(updateItems);
    setOrders(previous => previous.map(order => order.id !== orderId ? order : {
      ...order,
      items: updateItems(order.items),
    }));
    setKitchenOrders(previous => previous.map(order => order.id !== orderId ? order : {
      ...order,
      items: updateItems(order.items),
    }));
    return true;
  }, [setOrderItems, setOrders, setKitchenOrders]);

  const returnKitchenItem = useCallback((orderId, itemId, reason) => {
    const order = kitchenOrders.find(o => o.id === orderId);
    const targetItem = order?.items.find(i => i.id === itemId);
    const cleanReason = reason.trim();
    if (!order || !targetItem || !cleanReason || targetItem.status === 'cancelled') {
      addToast('Không thể ghi nhận trả món. Kiểm tra món và lý do rồi thử lại.', 'error');
      return false;
    }
    const returnedAt = new Date().toISOString();

    setKitchenOrders(prev => prev.map(o => o.id !== orderId ? o : {
      ...o,
      status: o.items.every(i => i.id === itemId || i.status === 'cancelled') ? 'cancelled' : o.status,
      items: o.items.map(i => i.id === itemId
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt }
        : i),
    }));
    const updateReturnedItem = item => item.id === itemId
      ? { ...item, status: 'cancelled', returnReason: cleanReason, returnedAt }
      : item;
    setOrders(prev => prev.map(current => current.id !== orderId ? current : {
      ...current,
      items: current.items.map(updateReturnedItem),
    }));
    setOrderItems(prev => prev.map(item => item.orderId === orderId ? updateReturnedItem(item) : item));
    setTables(prev => prev.map(t => {
      if (t.id !== order.tableId) return t;
      const currentOrder = t.currentOrder.map(i => i.id === itemId
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt }
        : i.orderId === orderId && i.name === targetItem.name && i.size === targetItem.size && i.note === targetItem.note
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt }
        : !i.orderId && i.name === targetItem.name && i.size === targetItem.size && i.note === targetItem.note
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt }
        : i);
      const totalAmount = currentOrder.reduce((sum, item) => {
        if (item.status === 'cancelled') return sum;
        const toppingCost = (item.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
        return sum + (item.price + toppingCost) * item.quantity;
      }, 0);
      return { ...t, currentOrder, totalAmount };
    }));
    addAuditLog('Trả / Hủy món tại bếp', `${targetItem.name} · ${order.tableName} · Lý do: ${cleanReason}`);
    addToast(`↩️ Đã ghi nhận trả món ${targetItem.name}: ${cleanReason}`, 'warning');
    return true;
  }, [kitchenOrders, addAuditLog, addToast, setOrders, setOrderItems]);

  // Khách tự hủy món trong thời gian cho phép (mặc định 2 phút) khi bếp chưa nhận làm
  const cancelCustomerOrderItem = useCallback((tableId, orderId, itemId) => {
    const cancelWindowMs = Math.max(1, Number(settings.customerCancelMinutes ?? 2)) * 60000;
    const table = tables.find(t => t.id === Number(tableId));
    const targetItem = table?.currentOrder?.find(i => (
      (itemId && i.id === itemId) || (orderId && i.orderId === orderId && i.id === itemId)
    ));
    if (!targetItem) return false;
    if (!['awaiting_approval', 'pending'].includes(targetItem.status)) {
      addToast('Bếp đã bắt đầu chế biến, vui lòng gọi nhân viên để hủy món.', 'warning');
      return false;
    }
    const orderedMs = new Date(targetItem.orderedAt || Date.now()).getTime();
    if (Date.now() - orderedMs > cancelWindowMs) {
      addToast('Đã quá thời gian tự hủy món. Vui lòng gọi nhân viên hỗ trợ.', 'warning');
      return false;
    }
    const returnedAt = new Date().toISOString();
    const reason = 'Khách tự hủy trong thời gian cho phép';
    const matchTarget = item => (item.id && item.id === targetItem.id);

    setTables(prev => prev.map(t => {
      if (t.id !== Number(tableId)) return t;
      const currentOrder = t.currentOrder.map(i => (
        matchTarget(i) ? { ...i, status: 'cancelled', returnReason: reason, returnedAt } : i
      ));
      const totalAmount = currentOrder.reduce((sum, item) => {
        if (item.status === 'cancelled') return sum;
        const toppingCost = (item.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
        return sum + (item.price + toppingCost) * item.quantity;
      }, 0);
      return { ...t, currentOrder, totalAmount };
    }));
    const applyOrderCancel = o => (o.id !== targetItem.orderId ? o : {
      ...o,
      status: o.items.every(i => matchTarget(i) || i.status === 'cancelled') ? 'cancelled' : o.status,
      items: o.items.map(i => matchTarget(i) ? { ...i, status: 'cancelled', returnReason: reason, returnedAt } : i),
    });
    setOrders(prev => prev.map(applyOrderCancel));
    setKitchenOrders(prev => prev.map(applyOrderCancel));
    setOrderItems(prev => prev.map(i => matchTarget(i) ? { ...i, status: 'cancelled', returnReason: reason, returnedAt } : i));
    addAuditLog('Khách tự hủy món', `${targetItem.name} · ${table.name}`);
    addToast(`Đã hủy món "${targetItem.name}".`, 'info');
    return true;
  }, [tables, settings.customerCancelMinutes, setTables, setOrders, setKitchenOrders, setOrderItems, addAuditLog, addToast]);

  // POS table management
  const requestAttention = useCallback((tableId, type, extra = {}) => {
    const serviceKey = extra.serviceKey || type;
    const nowMs = Date.now();
    if (extra.enforceCooldown) {
      const recent = serviceRequests.find(req => (
        Number(req.tableId) === Number(tableId)
        && req.serviceKey === serviceKey
        && (nowMs - new Date(req.createdAt).getTime()) < 120000
      ));
      if (recent) {
        const waitSec = Math.ceil((120000 - (nowMs - new Date(recent.createdAt).getTime())) / 1000);
        addToast(`Yêu cầu "${extra.label || serviceKey}" vừa được gửi. Vui lòng đợi ${waitSec}s.`, 'warning');
        return null;
      }
    }
    const table = tables.find(t => t.id === Number(tableId));
    setTables(prev => prev.map(t =>
      t.id === Number(tableId) ? { ...t, status: 'attention', attentionType: type } : t
    ));
    const request = {
      id: createId(),
      tableId: Number(tableId),
      tableName: table?.name || `Bàn ${String(tableId).padStart(2, '0')}`,
      type,
      serviceKey,
      label: extra.label || (type === 'payment' ? 'Yêu cầu thanh toán' : 'Gọi nhân viên'),
      status: 'new',
      createdAt: new Date(nowMs).toISOString(),
    };
    setServiceRequests(previous => [request, ...previous]);
    if (type === 'waiter') addToast(`🙋 ${request.tableName}: ${request.label}`, 'warning');
    if (type === 'payment') addToast(`💳 ${request.tableName} yêu cầu thanh toán!`, 'warning');
    return request;
  }, [tables, serviceRequests, setTables, setServiceRequests, addToast]);

  const acknowledgeServiceRequest = useCallback((requestId) => {
    const nowIso = new Date().toISOString();
    setServiceRequests(previous => previous.map(req => (
      req.id === requestId ? { ...req, status: 'acknowledged', acknowledgedAt: nowIso } : req
    )));
    addToast('👍 Đã báo cho khách: Nhân viên đã nhận yêu cầu.', 'info');
  }, [setServiceRequests, addToast]);

  const completeServiceRequest = useCallback((requestId) => {
    const nowIso = new Date().toISOString();
    let targetTableId = null;
    const nextRequests = serviceRequests.map(req => {
      if (req.id === requestId) {
        targetTableId = req.tableId;
        return { ...req, status: 'completed', completedAt: nowIso };
      }
      return req;
    });
    setServiceRequests(nextRequests);
    if (targetTableId != null) {
      const stillOpen = nextRequests.some(req => (
        Number(req.tableId) === Number(targetTableId) && req.status !== 'completed'
      ));
      if (!stillOpen) {
        setTables(prev => prev.map(t => (
          t.id === Number(targetTableId) && t.status === 'attention'
            ? { ...t, status: t.currentOrder?.length > 0 ? 'occupied' : 'open', attentionType: null }
            : t
        )));
      }
    }
    addToast('✅ Đã hoàn tất yêu cầu phục vụ.', 'success');
  }, [serviceRequests, setServiceRequests, setTables, addToast]);

  const clearAttention = useCallback((tableId) => {
    const nowIso = new Date().toISOString();
    setServiceRequests(previous => previous.map(req => (
      Number(req.tableId) === Number(tableId) && req.status !== 'completed'
        ? { ...req, status: 'completed', completedAt: nowIso }
        : req
    )));
    setTables(prev => prev.map(t =>
      t.id === Number(tableId)
        ? { ...t, status: t.currentOrder?.length > 0 ? 'occupied' : 'open', attentionType: null }
        : t
    ));
  }, [setServiceRequests, setTables]);

  /**
   * QUY TẮC HÓA ĐƠN THUỘC CA NÀO:
   * - Khi thanh toán, hóa đơn được gán trực tiếp `shiftId = shiftState.shiftId` và `cashierName`, `createdAt`.
   * - Khi đối soát chốt ca, hóa đơn thuộc ca hiện tại nếu:
   *   `inv.shiftId === shiftState.shiftId` HOẶC (dữ liệu cũ chưa có shiftId và `createdAt >= shiftState.openedAt`).
   */
  const checkoutTable = useCallback((tableId, discount = 0, paymentMethod = 'cash', promoCode = '', options = {}) => {
    const table = tables.find(t => t.id === tableId);
    if (!table) return;
    const rawItems = table.currentOrder.filter(it => it.status !== 'cancelled');
    const now = new Date();
    const session = tableSessions.find(item => item.tableId === tableId && item.status === 'open')
      || tableSessions.find(item => item.id === table.tableSessionId && item.status === 'open');
    const linkedBooking = session?.bookingId
      ? bookings.find(b => b.id === session.bookingId || b.code === session.bookingId)
      : null;
    const depositCredit = Number(session?.depositCredit ?? (linkedBooking?.depositPaid ? linkedBooking.deposit : 0)) || 0;
    const matchedPromo = promoCode
      ? promotions.find(p => String(p.code).toUpperCase() === String(promoCode).toUpperCase())
      : null;
    const discountMode = options.discountMode || 'percent';
    const pricing = calculateOrderPricing({
      items: rawItems,
      promotion: matchedPromo,
      manualDiscountMode: discountMode,
      manualDiscountValue: matchedPromo
        ? 0
        : (discountMode === 'fixed' ? (options.discountAmount ?? 0) : (options.discountPercent ?? discount)),
      surcharge: options.surcharge || 0,
      depositCredit,
      memberTier: activeMember?.tier || null,
      settings,
      now,
    });
    const subtotal = pricing.subtotal;
    const itemDiscountTotal = pricing.itemDiscountTotal;
    const orderDiscountAmount = pricing.promoDiscount + pricing.manualDiscountAmount;
    const discountAmount = pricing.discountAmount;
    const surcharge = pricing.surcharge;
    const serviceFee = pricing.serviceFee;
    const vat = pricing.vat;
    const roundingAdjustment = pricing.roundingAdjustment;
    const total = pricing.total;
    const depositDeducted = pricing.depositDeducted;
    const amountDue = pricing.amountDue;
    if (matchedPromo) {
      setPromotions(prev => prev.map(p => (
        p.id === matchedPromo.id ? { ...p, usedCount: Number(p.usedCount || 0) + 1 } : p
      )));
    }
    const paymentBreakdown = options.paymentBreakdown && typeof options.paymentBreakdown === 'object'
      ? Object.fromEntries(Object.entries(options.paymentBreakdown).map(([k, v]) => [k, Math.max(0, Math.round(Number(v) || 0))]))
      : { [paymentMethod]: amountDue };
    const cashPortion = Number(paymentBreakdown.cash || 0);
    const cashReceived = Number(options.cashReceived ?? (paymentMethod === 'cash' ? cashPortion : 0)) || 0;
    const changeGiven = cashPortion > 0 && cashReceived >= cashPortion ? cashReceived - cashPortion : 0;
    const infoKey = session?.id || String(tableId);
    const companyInvoice = tableInvoiceInfos[infoKey] || null;
    const linkedPhone = tableMemberPhones[infoKey] || activeMember?.phone || linkedBooking?.phone || '';

    const newInvoice = {
      id: createSequentialId('invoice', invoices, now),
      shiftId: shiftState?.shiftId || null,
      tableSessionId: session?.id || table.tableSessionId || null,
      bookingId: linkedBooking?.id || null,
      bookingCode: linkedBooking?.code || null,
      tableName: table.name,
      orderChannel: options.orderChannel || 'dinein',
      cashierName: currentStaff?.name || 'Thu ngân',
      items: rawItems.map(it => ({ ...it })),
      subtotal,
      itemDiscountTotal,
      discountPercent: discountMode === 'percent' ? (options.discountPercent ?? discount) : 0,
      discountCode: promoCode || (orderDiscountAmount > 0 ? (discountMode === 'fixed' ? 'GIAMTAY' : `GIAM${options.discountPercent ?? discount}`) : ''),
      discountAmount,
      surcharge,
      serviceFeePercent: Number(settings.serviceFeePercent) || 0,
      serviceFee,
      vat,
      roundingAdjustment,
      total,
      depositDeducted,
      amountDue,
      paymentMethod,
      paymentBreakdown,
      cashReceived,
      changeGiven,
      companyInvoice: companyInvoice?.taxCode || companyInvoice?.companyName ? companyInvoice : null,
      memberPhone: linkedPhone || null,
      status: 'paid',
      refundReason: '',
      createdAt: now.toISOString(),
    };
    setInvoices(prev => [newInvoice, ...prev]);
    const paymentEntries = Object.entries(paymentBreakdown)
      .filter(([, amt]) => Number(amt) > 0)
      .map(([method, amt]) => ({
        id: createId(),
        invoiceId: newInvoice.id,
        shiftId: shiftState?.shiftId || null,
        amount: Number(amt),
        depositDeducted: method === Object.keys(paymentBreakdown)[0] ? depositDeducted : 0,
        method,
        status: 'paid',
        paidAt: now.toISOString(),
      }));
    if (paymentEntries.length === 0) {
      paymentEntries.push({
        id: createId(),
        invoiceId: newInvoice.id,
        shiftId: shiftState?.shiftId || null,
        amount: 0,
        depositDeducted,
        method: paymentMethod,
        status: 'paid',
        paidAt: now.toISOString(),
      });
    }
    setPayments(previous => [...paymentEntries, ...previous]);
    if (linkedPhone) {
      const earnedPoints = Math.max(1, Math.floor(total / 10000));
      setMembersList(prev => prev.map(m => (
        m.phone === linkedPhone
          ? {
              ...m,
              points: m.points + earnedPoints,
              history: [{
                date: now.toLocaleDateString('vi-VN'),
                action: `Thanh toán ${table.name} (${newInvoice.id})`,
                points: `+${earnedPoints} điểm`,
              }, ...(m.history || [])],
            }
          : m
      )));
      setActiveMember(prev => prev?.phone === linkedPhone ? { ...prev, points: prev.points + earnedPoints } : prev);
    }
    setPaymentClaims(prev => prev.map(claim => (
      Number(claim.tableId) === Number(tableId) && claim.status === 'pending_verification'
        ? { ...claim, status: 'verified', verifiedAt: now.toISOString(), invoiceId: newInvoice.id }
        : claim
    )));
    setServiceRequests(prev => prev.map(req => (
      Number(req.tableId) === Number(tableId) && req.status !== 'completed'
        ? { ...req, status: 'completed', completedAt: now.toISOString() }
        : req
    )));
    if (cashPortion > 0) {
      setCashMovements(previous => [{
        id: createId(),
        shiftId: shiftState?.shiftId || null,
        type: 'sale',
        amount: cashPortion,
        reason: `Thu tiền mặt ${newInvoice.id}`,
        invoiceId: newInvoice.id,
        createdAt: now.toISOString(),
      }, ...previous]);
    }
    setTableSessions(previous => previous.map(item => (
      (item.tableId === tableId || item.id === session?.id) && item.status === 'open'
        ? { ...item, status: 'closed', closedAt: now.toISOString(), token: null }
        : item
    )));

    if (linkedBooking) {
      const nextBookings = bookings.map(b => b.id === linkedBooking.id ? {
        ...b,
        status: 'completed',
        completedAt: now.toISOString(),
        invoiceId: newInvoice.id,
        depositAction: depositDeducted > 0 ? 'applied_to_bill' : b.depositAction,
      } : b);
      setBookings(nextBookings);
      writeFreshStoreKey('bookings', nextBookings);
      const normPhone = normalizePhone(linkedBooking.phone);
      if (normPhone) {
        setCustomerProfiles(prev => {
          const exists = prev.some(p => normalizePhone(p.phone) === normPhone);
          const entry = { date: now.toISOString(), action: 'Hoàn tất bữa ăn', code: linkedBooking.code, invoiceId: newInvoice.id };
          if (!exists) {
            return [{
              phone: normPhone,
              name: linkedBooking.name || 'Khách hàng',
              vip: false,
              blacklisted: false,
              noShowCount: 0,
              completedCount: 1,
              note: '',
              history: [entry],
            }, ...prev];
          }
          return prev.map(p => (
            normalizePhone(p.phone) === normPhone
              ? { ...p, completedCount: (p.completedCount || 0) + 1, history: [entry, ...(p.history || [])] }
              : p
          ));
        });
      }
    }

    setStaffAccounts(prev => prev.map(s =>
      s.name === (currentStaff?.name || '') ? { ...s, revenueGenerated: (s.revenueGenerated || 0) + total } : s
    ));

    const depositNote = depositDeducted > 0
      ? ` (Đã trừ cọc ${new Intl.NumberFormat('vi-VN').format(depositDeducted)}đ, thực thu ${new Intl.NumberFormat('vi-VN').format(amountDue)}đ)`
      : '';
    addAuditLog('Thanh toán hóa đơn', `${newInvoice.id} (${table.name}) · ${new Intl.NumberFormat('vi-VN').format(total)}đ qua ${paymentMethod}${depositNote}`);

    const mergedTableIds = session?.mergedTableIds?.length ? session.mergedTableIds.map(Number) : [tableId];
    setTables(prev => prev.map(t =>
      mergedTableIds.includes(Number(t.id)) ? {
        ...t,
        status: 'cleaning',
        currentOrder: [],
        totalAmount: 0,
        tableSessionId: null,
        attentionType: null,
        reservedBy: null,
        reservedTime: null,
        reservedGuests: null,
        bookingId: null,
      } : t
    ));

    addToast(`💰 Thanh toán ${table.name} (${newInvoice.id}) thành công! Thực thu: ${new Intl.NumberFormat('vi-VN').format(amountDue)}đ`, 'success', 5000);
    return {
      subtotal,
      itemDiscountTotal,
      discountAmount,
      surcharge,
      serviceFee,
      vat,
      roundingAdjustment,
      total,
      depositDeducted,
      amountDue,
      paymentMethod,
      paymentBreakdown,
      cashReceived,
      changeGiven,
      invoice: newInvoice,
    };
  }, [tables, bookings, invoices, tableSessions, shiftState?.shiftId, currentStaff, settings, tableInvoiceInfos, tableMemberPhones, activeMember, addAuditLog, addToast, setInvoices, setPayments, setCashMovements, setTableSessions, setStaffAccounts, setTables, setBookings, setCustomerProfiles]);

  const addItemToTable = useCallback((tableId, item) => {
    const station = resolveItemStation(item, menuItems);
    const enriched = {
      ...item,
      id: item.id || createId(),
      station,
      status: item.status || 'pending',
      orderedAt: item.orderedAt || new Date().toISOString(),
    };
    setTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;
      const newOrder = [...t.currentOrder, enriched];
      const total = newOrder.reduce((sum, oi) => {
        if (oi.status === 'cancelled') return sum;
        const toppingCost = (oi.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
        return sum + (oi.price + toppingCost) * oi.quantity;
      }, 0);
      return { ...t, status: t.status === 'available' ? 'occupied' : t.status, seatTime: t.seatTime || new Date(), currentOrder: newOrder, totalAmount: total };
    }));
  }, [menuItems]);

  const recalcTableTotal = (orderList = []) => orderList.reduce((sum, oi) => {
    if (oi.status === 'cancelled') return sum;
    const toppingCost = (oi.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
    return sum + (Number(oi.price || 0) + toppingCost) * Number(oi.quantity || 1);
  }, 0);

  const editTableOrderItem = useCallback((tableId, index, patch = {}, reason = '') => {
    const table = tables.find(t => t.id === Number(tableId));
    const target = table?.currentOrder?.[index];
    if (!table || !target) return false;
    const nextItem = {
      ...target,
      ...patch,
      quantity: patch.quantity !== undefined ? Math.max(1, Number(patch.quantity) || 1) : target.quantity,
    };
    setTables(prev => prev.map(t => {
      if (t.id !== Number(tableId)) return t;
      const newOrder = t.currentOrder.map((oi, i) => (i === index ? nextItem : oi));
      return { ...t, currentOrder: newOrder, totalAmount: recalcTableTotal(newOrder) };
    }));
    if (target.orderId) {
      const updateOrderItem = oi => (oi.id === target.id ? { ...oi, ...patch, quantity: nextItem.quantity } : oi);
      setKitchenOrders(prev => prev.map(o => (o.id === target.orderId ? { ...o, items: o.items.map(updateOrderItem) } : o)));
      setOrders(prev => prev.map(o => (o.id === target.orderId ? { ...o, items: o.items.map(updateOrderItem) } : o)));
    }
    const isKitchenSent = ['pending', 'accepted', 'cooking', 'ready'].includes(target.status);
    if (isKitchenSent && (patch.quantity !== undefined || patch.note !== undefined || patch.urgent !== undefined)) {
      emitKitchenChangeSlip({
        orderId: target.orderId,
        tableName: table.name,
        changeType: patch.urgent ? 'urgent' : 'modify',
        itemName: target.name,
        detail: [
          patch.quantity !== undefined ? `SL: ${target.quantity} → ${nextItem.quantity}` : null,
          patch.note !== undefined ? `Ghi chú: ${nextItem.note}` : null,
          patch.urgent ? 'ĐÁNH DẤU GẤP' : null,
        ].filter(Boolean).join(' · '),
        reason,
      });
    }
    if (reason) {
      addAuditLog('Sửa món đã gọi', `${table.name} · ${target.name} · Lý do: ${reason}`);
    }
    return true;
  }, [tables, setTables, setKitchenOrders, setOrders, emitKitchenChangeSlip, addAuditLog]);

  const cancelSentTableItem = useCallback((tableId, index, reason = '') => {
    const table = tables.find(t => t.id === Number(tableId));
    const target = table?.currentOrder?.[index];
    if (!table || !target) return false;
    const cleanReason = String(reason || '').trim() || 'Thu ngân / Quản lý hủy món';
    const returnedAt = new Date().toISOString();
    setTables(prev => prev.map(t => {
      if (t.id !== Number(tableId)) return t;
      const newOrder = t.currentOrder.map((oi, i) => (
        i === index ? { ...oi, status: 'cancelled', returnReason: cleanReason, returnedAt } : oi
      ));
      return { ...t, currentOrder: newOrder, totalAmount: recalcTableTotal(newOrder) };
    }));
    if (target.orderId) {
      const cancelItem = oi => (oi.id === target.id ? { ...oi, status: 'cancelled', returnReason: cleanReason, returnedAt } : oi);
      setKitchenOrders(prev => prev.map(o => (o.id === target.orderId ? { ...o, items: o.items.map(cancelItem) } : o)));
      setOrders(prev => prev.map(o => (o.id === target.orderId ? { ...o, items: o.items.map(cancelItem) } : o)));
    }
    if (target.stockDeducted && ['pending', 'accepted'].includes(target.status)) {
      applyRecipeStockDelta([target], +1, `${table.name} #${target.orderId || ''}`);
    }
    emitKitchenChangeSlip({
      orderId: target.orderId,
      tableName: table.name,
      changeType: 'cancel',
      itemName: `${target.quantity}x ${target.name}`,
      detail: `HỦY MÓN trên ${table.name}`,
      reason: cleanReason,
    });
    addAuditLog('Hủy món trên bàn', `${table.name} · ${target.name} x${target.quantity} · Lý do: ${cleanReason}`);
    addToast(`🗑️ Đã hủy "${target.name}" & gửi phiếu báo bếp!`, 'warning');
    return true;
  }, [tables, setTables, setKitchenOrders, setOrders, emitKitchenChangeSlip, addAuditLog, addToast]);

  const resendTableItemToKitchen = useCallback((tableId, index) => {
    const table = tables.find(t => t.id === Number(tableId));
    const target = table?.currentOrder?.[index];
    if (!table || !target) return false;
    const now = new Date();
    const orderId = createSequentialId('order', orders, now);
    const station = resolveItemStation(target, menuItems);
    const itemCopy = {
      ...target,
      id: createId(),
      station,
      orderId,
      status: 'pending',
      orderedAt: now.toISOString(),
    };
    const kitchenOrder = {
      id: orderId,
      tableId: table.id,
      tableName: table.name,
      orderMode: 'dinein',
      orderNote: `[GỬI LẠI BẾP] ${target.name}`,
      urgent: true,
      items: [itemCopy],
      tableSessionId: table.tableSessionId || null,
      round: (target.round || 1) + 1,
      totalAmount: Number(target.price || 0) * Number(target.quantity || 1),
      createdAt: now.toISOString(),
      status: 'pending',
    };
    setKitchenOrders(prev => [kitchenOrder, ...prev]);
    setOrders(prev => [kitchenOrder, ...prev]);
    emitKitchenChangeSlip({
      orderId,
      tableName: table.name,
      changeType: 'resend',
      itemName: `${target.quantity}x ${target.name}`,
      detail: 'Gửi lại bếp làm gấp',
      reason: 'Phiếu gửi lại từ POS',
    });
    addToast(`🔁 Đã gửi lại "${target.name}" xuống bếp (${orderId})!`, 'info');
    return true;
  }, [tables, orders, menuItems, setKitchenOrders, setOrders, emitKitchenChangeSlip, addToast]);

  // Tạo đơn theo kênh (Mang về / Giao hàng / Tại quầy) và đẩy thẳng xuống bếp
  const createChannelOrder = useCallback(({ channel = 'takeaway', customerName = '', phone = '', address = '', pickupTime = '', note = '', items = [], urgent = false }) => {
    if (!items.length) {
      addToast('Vui lòng chọn ít nhất 1 món!', 'error');
      return null;
    }
    const now = new Date();
    const orderId = createSequentialId('order', orders, now);
    const prefix = channel === 'takeaway' ? '🛍️ Mang về' : channel === 'delivery' ? '🛵 Giao hàng' : '🧾 Tại quầy';
    const mappedItems = items.map(it => ({
      ...it,
      id: createId(),
      itemId: it.itemId || it.id,
      station: resolveItemStation(it, menuItems),
      orderId,
      status: 'pending',
      orderedAt: now.toISOString(),
    }));
    const totalAmount = recalcTableTotal(mappedItems);
    const orderLabel = `${prefix} · ${customerName || 'Khách lẻ'}`;
    const deliveryInfo = { name: customerName || 'Khách lẻ', phone, address, pickupTime: pickupTime || 'Sớm nhất' };
    const kitchenOrder = {
      id: orderId,
      tableId: null,
      tableName: orderLabel,
      customerName: customerName || 'Khách lẻ',
      orderMode: channel,
      deliveryInfo,
      orderNote: note,
      urgent: Boolean(urgent),
      items: mappedItems,
      tableSessionId: null,
      round: 1,
      totalAmount,
      createdAt: now.toISOString(),
      status: 'pending',
    };
    setKitchenOrders(prev => [kitchenOrder, ...prev]);
    setOrders(prev => [kitchenOrder, ...prev]);
    setOrderItems(prev => [...prev, ...mappedItems]);
    setTakeawayOrders(prev => [{
      id: orderId,
      mode: channel,
      ...deliveryInfo,
      note,
      items: mappedItems,
      totalAmount,
      status: 'pending',
      createdAt: now.toISOString(),
    }, ...prev]);
    addAuditLog('Tạo đơn theo kênh', `${orderId} · ${orderLabel} · ${mappedItems.length} món · ${new Intl.NumberFormat('vi-VN').format(totalAmount)}đ`);
    addToast(`✅ Đã tạo đơn ${orderLabel} (${orderId}) và gửi xuống bếp!`, 'success');
    return kitchenOrder;
  }, [orders, menuItems, setKitchenOrders, setOrders, setOrderItems, setTakeawayOrders, addAuditLog, addToast]);

  const removeItemFromTable = useCallback((tableId, index) => {
    setTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;
      const newOrder = t.currentOrder.filter((_, i) => i !== index);
      const total = recalcTableTotal(newOrder);
      return { ...t, currentOrder: newOrder, totalAmount: total };
    }));
  }, []);

  // Canonical table availability check exposed to views
  const isTableAvailable = useCallback((tableId, start, end, extraOptions = {}) => (
    evaluateTableAvailability(tableId, start, end, {
      tables,
      bookings,
      tableSessions,
      bookingHolds,
      blockedSlots,
      bookingConfig,
      ...extraOptions,
    })
  ), [tables, bookings, tableSessions, bookingHolds, blockedSlots, bookingConfig]);

  // Upsert customer profile by phone
  const upsertCustomerProfile = useCallback(({ phone, name, patch = {} }) => {
    const norm = normalizePhone(phone);
    if (!norm) return;
    setCustomerProfiles(prev => {
      const idx = prev.findIndex(p => normalizePhone(p.phone) === norm);
      if (idx === -1) {
        return [{
          phone: norm,
          name: name || 'Khách hàng',
          vip: false,
          blacklisted: false,
          noShowCount: 0,
          completedCount: 0,
          note: '',
          history: [],
          ...patch,
        }, ...prev];
      }
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        name: name || next[idx].name,
        ...patch,
      };
      return next;
    });
  }, [setCustomerProfiles]);

  // Atomic 10-minute temporary hold (prevents two browser tabs claiming the same table concurrently)
  const acquireBookingHold = useCallback(({ tableIds = [], date, time, area = 'indoor', guests = 2, holdId = null }) => {
    const targetIds = (Array.isArray(tableIds) ? tableIds : [tableIds]).map(Number).filter(Boolean);
    if (!targetIds.length || !date || !time) {
      return { ok: false, error: 'Thiếu thông tin bàn hoặc khung giờ giữ chỗ.' };
    }
    const freshTables = readFreshStoreKey('tables', tables);
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const freshSessions = readFreshStoreKey('tableSessions', tableSessions);
    const freshBlocked = readFreshStoreKey('blockedSlots', blockedSlots);
    const freshSettings = readFreshStoreKey('settings', settings);
    const cfg = normalizeBookingConfig(freshSettings);
    const nowMs = Date.now();
    const freshHolds = (readFreshStoreKey('bookingHolds', bookingHolds) || [])
      .filter(h => h && new Date(h.expiresAt).getTime() > nowMs);

    const { start, end } = getBookingWindow(date, time, cfg.tableDurationMinutes);
    const freshCtx = {
      tables: freshTables,
      bookings: freshBookings,
      tableSessions: freshSessions,
      bookingHolds: freshHolds,
      blockedSlots: freshBlocked,
      bookingConfig: cfg,
      excludeHoldId: holdId,
      excludeClientTabId: clientTabId,
      now: nowMs,
    };

    const conflicting = targetIds.filter(tid => !evaluateTableAvailability(tid, start, end, freshCtx));
    if (conflicting.length > 0) {
      const suggestions = findTableSuggestions(date, time, guests, area, freshCtx);
      writeFreshStoreKey('bookingHolds', freshHolds);
      setBookingHolds(freshHolds);
      return {
        ok: false,
        error: 'Bàn vừa có khách khác giữ chỗ hoặc đặt trùng khung giờ. Vui lòng chọn bàn khác.',
        conflictingTableIds: conflicting,
        suggestions,
      };
    }

    const nextHold = {
      id: holdId || createId(),
      clientTabId,
      tableIds: targetIds,
      tableId: targetIds[0],
      date,
      time,
      area,
      guests,
      start,
      end,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + cfg.holdMinutes * 60000).toISOString(),
    };
    const nextHolds = [
      ...freshHolds.filter(h => h.clientTabId !== clientTabId && h.id !== nextHold.id),
      nextHold,
    ];
    writeFreshStoreKey('bookingHolds', nextHolds);
    setBookingHolds(nextHolds);
    return { ok: true, hold: nextHold };
  }, [tables, bookings, tableSessions, bookingHolds, blockedSlots, settings, clientTabId, setBookingHolds]);

  const releaseBookingHold = useCallback((holdId = null) => {
    const nowMs = Date.now();
    const freshHolds = (readFreshStoreKey('bookingHolds', []) || [])
      .filter(h => h && new Date(h.expiresAt).getTime() > nowMs);
    const nextHolds = freshHolds.filter(h => (holdId ? h.id !== holdId : h.clientTabId !== clientTabId));
    writeFreshStoreKey('bookingHolds', nextHolds);
    setBookingHolds(nextHolds);
  }, [clientTabId, setBookingHolds]);

  const createBooking = useCallback((booking) => {
    const freshTables = readFreshStoreKey('tables', tables);
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const freshSessions = readFreshStoreKey('tableSessions', tableSessions);
    const freshBlocked = readFreshStoreKey('blockedSlots', blockedSlots);
    const freshSettings = readFreshStoreKey('settings', settings);
    const freshProfiles = readFreshStoreKey('customerProfiles', customerProfiles);
    const cfg = normalizeBookingConfig(freshSettings);
    const nowMs = Date.now();
    const freshHolds = (readFreshStoreKey('bookingHolds', bookingHolds) || [])
      .filter(h => h && new Date(h.expiresAt).getTime() > nowMs);

    const cleanPhone = normalizePhone(booking.phone || '');
    if (!booking.name?.trim() || !cleanPhone) {
      return { ok: false, error: 'Vui lòng nhập đầy đủ họ tên và số điện thoại.' };
    }
    if (!booking.skipPhoneValidation && !isValidVietnamPhone(cleanPhone)) {
      return { ok: false, error: 'Số điện thoại Việt Nam không hợp lệ (VD: 0901234567).' };
    }

    const profile = (freshProfiles || []).find(p => normalizePhone(p.phone) === cleanPhone);
    if (profile?.blacklisted && !booking.allowBlacklisted) {
      return {
        ok: false,
        error: 'Số điện thoại này đang nằm trong danh sách hạn chế đặt bàn của nhà hàng. Vui lòng liên hệ hotline.',
      };
    }

    const totalGuests = Math.max(1, Number(booking.adults || 0) + Number(booking.children || 0));
    const targetIds = getBookingTableIds(booking);
    const { start, end } = getBookingWindow(booking.date, booking.time, cfg.tableDurationMinutes);

    if (!booking.isManualStaffBooking) {
      if (start < nowMs + cfg.minAdvanceMinutes * 60000) {
        return { ok: false, error: `Cần đặt bàn trước ít nhất ${Math.round(cfg.minAdvanceMinutes / 60)} giờ.` };
      }
      if (start > nowMs + (cfg.maxAdvanceDays + 1) * 86400000) {
        return { ok: false, error: `Chỉ hỗ trợ đặt trước tối đa ${cfg.maxAdvanceDays} ngày.` };
      }
    }

    const freshCtx = {
      tables: freshTables,
      bookings: freshBookings,
      tableSessions: freshSessions,
      bookingHolds: freshHolds,
      blockedSlots: freshBlocked,
      bookingConfig: cfg,
      excludeHoldId: booking.holdId || null,
      excludeClientTabId: booking.isManualStaffBooking ? null : clientTabId,
      now: nowMs,
    };

    if (targetIds.length > 0) {
      const conflict = targetIds.some(tid => !evaluateTableAvailability(tid, start, end, freshCtx));
      if (conflict) {
        const suggestions = findTableSuggestions(booking.date, booking.time, totalGuests, booking.area || 'all', freshCtx);
        return {
          ok: false,
          error: 'Bàn vừa được khách khác giữ chỗ hoặc đặt trùng khung giờ. Vui lòng chọn bàn gợi ý khác.',
          suggestions,
        };
      }
    }

    const preOrderTotal = (booking.preOrders || []).reduce((sum, item) => {
      const toppings = (item.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
      return sum + (Number(item.price || 0) + toppings) * Number(item.quantity || 1);
    }, 0);
    const hasVipTable = targetIds.some(tid => freshTables.find(t => Number(t.id) === tid)?.area === 'vip');
    const effectiveArea = hasVipTable ? 'vip' : (booking.area || 'indoor');
    const depositInfo = calculateBookingDeposit({
      area: effectiveArea,
      totalGuests,
      preOrderTotal,
      bookingConfig: cfg,
    });
    const resolvedTableLabel = booking.tableLabel || targetIds
      .map(tid => freshTables.find(t => Number(t.id) === tid)?.name || `Bàn ${tid}`)
      .join(' + ');
    const deposit = booking.manualDeposit !== undefined ? Number(booking.manualDeposit) : depositInfo.amount;
    const depositPaid = booking.depositPaid !== undefined ? Boolean(booking.depositPaid) : deposit === 0;
    const status = booking.status || (deposit > 0 && !depositPaid ? 'pending_deposit' : 'confirmed');
    const code = booking.code || createBookingCode(freshBookings);
    const nowIso = new Date(nowMs).toISOString();

    const newBooking = {
      ...booking,
      id: code,
      code,
      phone: cleanPhone,
      area: effectiveArea,
      adults: Number(booking.adults) || 1,
      children: Number(booking.children) || 0,
      tableId: targetIds[0] || null,
      tableIds: targetIds,
      tableLabel: resolvedTableLabel,
      durationMinutes: cfg.tableDurationMinutes,
      deposit,
      depositBreakdown: depositInfo.breakdown,
      depositPaid,
      depositClaimed: Boolean(booking.depositClaimed),
      holdExpiresAt: status === 'pending_deposit'
        ? new Date(nowMs + (booking.depositClaimed ? 30 : cfg.holdMinutes) * 60000).toISOString()
        : null,
      status,
      customerConfirmed: Boolean(booking.isManualStaffBooking),
      createdAt: nowIso,
    };

    const nextBookings = [newBooking, ...freshBookings];
    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);

    // Release hold for this tab
    const nextHolds = freshHolds.filter(h => h.clientTabId !== clientTabId && h.id !== booking.holdId);
    writeFreshStoreKey('bookingHolds', nextHolds);
    setBookingHolds(nextHolds);

    // Queue reminder notifications (1 day & 2 hours before)
    // TODO(6F): Tích hợp gửi SMS / Zalo ZNS thực tế từ hàng đợi bookingNotifications
    const reminders = [
      {
        id: createId(),
        bookingId: code,
        bookingCode: code,
        phone: cleanPhone,
        customerName: booking.name.trim(),
        type: 'remind_1d',
        title: `Nhắc lịch trước 1 ngày · ${code}`,
        message: `Chào ${booking.name.trim()}, Vị Ngon nhắc bạn lịch đặt bàn ${totalGuests} khách lúc ${booking.time} ngày ${booking.date}. Bấm xác nhận hoặc hủy nếu có thay đổi.`,
        scheduledAt: new Date(start - 86400000).toISOString(),
        status: 'queued',
        createdAt: nowIso,
      },
      {
        id: createId(),
        bookingId: code,
        bookingCode: code,
        phone: cleanPhone,
        customerName: booking.name.trim(),
        type: 'remind_2h',
        title: `Nhắc lịch trước 2 giờ · ${code}`,
        message: `Còn 2 giờ nữa đến giờ hẹn (${booking.time} · ${booking.date}) tại Vị Ngon Restaurant. Vui lòng xác nhận đến đúng giờ (ân hạn ${cfg.gracePeriodMinutes} phút).`,
        scheduledAt: new Date(start - 2 * 3600000).toISOString(),
        status: 'queued',
        createdAt: nowIso,
      },
    ];
    setBookingNotifications(prev => [...reminders, ...prev]);
    upsertCustomerProfile({ phone: cleanPhone, name: booking.name.trim() });

    const todayDate = getVietnamDateKey(new Date(nowMs));
    if (booking.date === todayDate && targetIds.length > 0 && status === 'confirmed') {
      setTables(prev => prev.map(t => (
        targetIds.includes(Number(t.id)) && t.status === 'available'
          ? {
              ...t,
              status: 'reserved',
              reservedBy: booking.name.trim(),
              reservedTime: booking.time,
              reservedGuests: totalGuests,
              bookingId: code,
            }
          : t
      )));
    }

    addAuditLog(
      booking.isManualStaffBooking ? 'Tạo đặt bàn tại quầy' : 'Khách đặt bàn online',
      `${code} · ${booking.name.trim()} (${cleanPhone}) · ${booking.date} ${booking.time} · ${totalGuests} khách${deposit > 0 ? ` · Cọc ${new Intl.NumberFormat('vi-VN').format(deposit)}đ` : ''}`
    );
    addToast(`📅 Đặt bàn thành công! Mã: ${code}`, 'success', 5000);
    return { ok: true, booking: newBooking };
  }, [
    tables, bookings, tableSessions, bookingHolds, blockedSlots, settings, customerProfiles,
    clientTabId, setBookings, setBookingHolds, setBookingNotifications, setTables,
    upsertCustomerProfile, addAuditLog, addToast,
  ]);

  const addBooking = useCallback((booking) => {
    const res = createBooking(booking);
    return res.ok ? res.booking : null;
  }, [createBooking]);

  // Restaurant details (domain branding & bank account)
  const [restaurantInfo, setRestaurantInfo] = usePersistedState('restaurantInfo', RESTAURANT_INFO);

  const updateRestaurantInfo = useCallback((newInfo) => {
    setRestaurantInfo(prev => ({ ...prev, ...newInfo }));
    addToast('⚙️ Đã lưu cấu hình nhà hàng thành công!', 'success');
  }, [addToast]);

  // Chuyển bàn (Transfer table)
  const transferTable = useCallback((fromTableId, toTableId) => {
    const fromTable = tables.find(t => t.id === fromTableId);
    const toTable = tables.find(t => t.id === toTableId);
    if (!fromTable || !toTable) return;
    if (fromTable.currentOrder.length === 0) {
      addToast('❌ Bàn gốc chưa có món nào để chuyển!', 'error');
      return;
    }

    setTables(prev => prev.map(t => {
      if (t.id === toTableId) {
        return {
          ...t,
          status: 'occupied',
          currentOrder: [...t.currentOrder, ...fromTable.currentOrder],
          totalAmount: t.totalAmount + fromTable.totalAmount,
          seatTime: t.seatTime || fromTable.seatTime || new Date(),
        };
      }
      if (t.id === fromTableId) {
        return {
          ...t,
          status: 'available',
          currentOrder: [],
          totalAmount: 0,
          seatTime: null,
          attentionType: null,
        };
      }
      return t;
    }));

    addToast(`🔄 Đã chuyển ${fromTable.name} sang ${toTable.name} thành công!`, 'success');
  }, [tables, addToast]);

  // Gộp bàn (Merge tables)
  const mergeTables = useCallback((sourceTableId, targetTableId) => {
    const sourceTable = tables.find(t => t.id === sourceTableId);
    const targetTable = tables.find(t => t.id === targetTableId);
    if (!sourceTable || !targetTable) return;
    if (sourceTable.currentOrder.length === 0) {
      addToast('❌ Bàn nguồn không có đơn hàng để gộp!', 'error');
      return;
    }

    setTables(prev => prev.map(t => {
      if (t.id === targetTableId) {
        return {
          ...t,
          status: 'occupied',
          currentOrder: [...t.currentOrder, ...sourceTable.currentOrder],
          totalAmount: t.totalAmount + sourceTable.totalAmount,
          seatTime: t.seatTime || sourceTable.seatTime || new Date(),
        };
      }
      if (t.id === sourceTableId) {
        return {
          ...t,
          status: 'available',
          currentOrder: [],
          totalAmount: 0,
          seatTime: null,
          attentionType: null,
        };
      }
      return t;
    }));

    addToast(`🔀 Đã gộp hóa đơn ${sourceTable.name} vào ${targetTable.name}!`, 'success');
  }, [tables, addToast]);

  // Tách bàn / chuyển một số món chọn sang bàn khác
  const splitTableItems = useCallback((sourceTableId, targetTableId, itemIndices = []) => {
    const src = tables.find(t => t.id === Number(sourceTableId));
    const dst = tables.find(t => t.id === Number(targetTableId));
    const idxSet = new Set((itemIndices || []).map(Number));
    if (!src || !dst || src.id === dst.id || idxSet.size === 0) {
      addToast('❌ Vui lòng chọn bàn đích và ít nhất 1 món để tách/chuyển!', 'error');
      return false;
    }
    const movingItems = src.currentOrder.filter((_, i) => idxSet.has(i));
    const remainingItems = src.currentOrder.filter((_, i) => !idxSet.has(i));
    if (!movingItems.length) return false;

    const now = new Date();
    const targetSessionId = dst.tableSessionId || createId();
    if (!dst.tableSessionId) {
      setTableSessions(prev => [...prev, {
        id: targetSessionId,
        tableId: dst.id,
        guestCount: 1,
        openedAt: now.toISOString(),
        openCode: String(Math.floor(1000 + Math.random() * 9000)),
        token: createId(),
        expiresAt: new Date(now.getTime() + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString(),
        status: 'open',
      }]);
    }
    setTables(prev => prev.map(t => {
      if (t.id === dst.id) {
        const nextOrder = [...(t.currentOrder || []), ...movingItems.map(m => ({ ...m, tableSessionId: targetSessionId }))];
        return {
          ...t,
          status: 'occupied',
          seatTime: t.seatTime || now,
          tableSessionId: targetSessionId,
          currentOrder: nextOrder,
          totalAmount: recalcTableTotal(nextOrder),
        };
      }
      if (t.id === src.id) {
        const nextTotal = recalcTableTotal(remainingItems);
        return {
          ...t,
          status: remainingItems.length > 0 ? t.status : 'available',
          currentOrder: remainingItems,
          totalAmount: nextTotal,
          seatTime: remainingItems.length > 0 ? t.seatTime : null,
        };
      }
      return t;
    }));
    addAuditLog('Tách / Chuyển món giữa bàn', `Chuyển ${movingItems.length} món từ ${src.name} sang ${dst.name}`);
    addToast(`✂️ Đã chuyển ${movingItems.length} món từ ${src.name} sang ${dst.name}!`, 'success');
    return true;
  }, [tables, settings.qrTokenTtlHours, setTableSessions, setTables, addAuditLog, addToast]);

  // Ghép nhiều bàn lại cho đoàn đông (chia sẻ phiên chính)
  const joinTablesForGroup = useCallback((primaryTableId, memberTableIds = []) => {
    const primary = tables.find(t => t.id === Number(primaryTableId));
    const ids = [...new Set([Number(primaryTableId), ...memberTableIds.map(Number).filter(Boolean)])];
    if (!primary || ids.length < 2) {
      addToast('❌ Chọn ít nhất 1 bàn khác để ghép cùng bàn chính!', 'error');
      return false;
    }
    const now = new Date();
    const sessionId = primary.tableSessionId || createId();
    setTableSessions(prev => {
      const exists = prev.some(s => s.id === sessionId && s.status === 'open');
      if (exists) {
        return prev.map(s => (s.id === sessionId ? { ...s, mergedTableIds: ids } : s));
      }
      return [...prev, {
        id: sessionId,
        tableId: primary.id,
        mergedTableIds: ids,
        guestCount: Math.max(2, primary.guestCount || 2),
        openedAt: now.toISOString(),
        openCode: String(Math.floor(1000 + Math.random() * 9000)),
        token: createId(),
        expiresAt: new Date(now.getTime() + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString(),
        status: 'open',
      }];
    });
    const mergedLabel = ids.map(id => tables.find(t => t.id === id)?.name || `Bàn ${id}`).join(' + ');
    setTables(prev => prev.map(t => (
      ids.includes(t.id)
        ? {
            ...t,
            status: t.id === primary.id ? (t.currentOrder?.length > 0 ? 'occupied' : 'open') : 'open',
            tableSessionId: sessionId,
            seatTime: t.seatTime || now,
            mergedLabel,
          }
        : t
    )));
    addAuditLog('Ghép bàn đoàn đông', `Ghép nhóm: ${mergedLabel}`);
    addToast(`🔗 Đã ghép nhóm bàn: ${mergedLabel}!`, 'success');
    return true;
  }, [tables, settings.qrTokenTtlHours, setTableSessions, setTables, addAuditLog, addToast]);

  const openCashDrawer = useCallback(async (reason = 'Mở két tiền thủ công') => {
    const res = await triggerEscPosCashDrawer();
    addAuditLog('Mở két tiền', `${reason} · ${res.hardwareTriggered ? 'ESC/POS OK' : 'Chỉ ghi nhận log'}`);
    addToast(`💵 ${res.message}`, 'info');
    return res;
  }, [addAuditLog, addToast]);

  // Lưu voucher quay trúng từ SpinWheel (có hạn dùng & gắn SĐT hoặc phiên bàn)
  const addWonVoucher = useCallback((prize, meta = {}) => {
    if (!prize || prize.type === 'nothing') return null;
    const code = prize.type === 'discount'
      ? `SPIN${prize.value}`
      : prize.type === 'voucher'
      ? `GIFT50K`
      : `FREEDESSERT`;
    const now = new Date();
    const newVch = {
      id: `VCH-${Date.now()}`,
      code,
      label: prize.label,
      type: prize.type,
      value: prize.value,
      wonAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 30 * 86400000).toISOString(),
      phone: meta.phone || activeMember?.phone || null,
      tableSessionId: meta.tableSessionId || activeTableSession?.id || null,
      used: false,
    };
    setWonVouchers(prev => [newVch, ...prev]);
    return newVch;
  }, [activeMember?.phone, activeTableSession?.id, setWonVouchers]);

  const spinForSession = useCallback((sessionId, prize) => {
    const key = sessionId || `table-${activeTable}`;
    if (spinRecords[key]) {
      return { alreadySpun: true, record: spinRecords[key], voucher: null };
    }
    const nowIso = new Date().toISOString();
    const voucher = prize && prize.type !== 'nothing'
      ? addWonVoucher(prize, { tableSessionId: sessionId || null, phone: activeMember?.phone || null })
      : null;
    const record = { prize, spunAt: nowIso, voucherId: voucher?.id || null };
    setSpinRecords(prev => ({ ...prev, [key]: record }));
    return { alreadySpun: false, record, voucher };
  }, [activeTable, spinRecords, setSpinRecords, addWonVoucher, activeMember?.phone]);

  // Khách báo "Tôi đã chuyển khoản" — chỉ thông báo thu ngân đối soát, KHÔNG tự đánh dấu đã thanh toán
  const requestPaymentVerification = useCallback(({
    tableId,
    amount,
    tipAmount = 0,
    transferContent = '',
    splitPartId = null,
    splitLabel = '',
  }) => {
    // TODO(6F): Tích hợp webhook đối soát giao dịch ngân hàng (SePay / Casso / VietQR API) để tự động xác nhận đã thanh toán.
    const nowIso = new Date().toISOString();
    const table = tables.find(t => t.id === Number(tableId));
    const session = tableSessions.find(s => s.tableId === Number(tableId) && s.status === 'open');
    const claim = {
      id: createId(),
      tableId: Number(tableId),
      tableName: table?.name || `Bàn ${String(tableId).padStart(2, '0')}`,
      tableSessionId: session?.id || null,
      amount: Number(amount) || 0,
      tipAmount: Number(tipAmount) || 0,
      transferContent,
      splitPartId,
      splitLabel,
      status: 'pending_verification',
      createdAt: nowIso,
    };
    setPaymentClaims(prev => [claim, ...prev]);
    if (splitPartId && session?.id) {
      setSplitPayments(prev => {
        const current = prev[session.id] || { parts: [] };
        const parts = (current.parts || []).map(part => (
          part.id === splitPartId
            ? { ...part, status: 'pending_verification', claimedAt: nowIso, claimId: claim.id, method: 'vietqr' }
            : part
        ));
        return { ...prev, [session.id]: { ...current, parts } };
      });
    }
    const labelSuffix = splitLabel ? ` (${splitLabel})` : '';
    requestAttention(Number(tableId), 'payment', {
      serviceKey: `vietqr_claim_${splitPartId || 'full'}`,
      label: `Khách báo đã CK VietQR ${new Intl.NumberFormat('vi-VN').format(claim.amount)}đ${labelSuffix} · ND: ${transferContent} (Chờ đối soát)`,
    });
    return claim;
  }, [tables, tableSessions, setPaymentClaims, setSplitPayments, requestAttention]);

  const setSessionSplitPlan = useCallback((sessionId, plan) => {
    if (!sessionId) return;
    setSplitPayments(prev => ({ ...prev, [sessionId]: plan }));
  }, [setSplitPayments]);

  const markSplitPartPaid = useCallback((sessionId, partId, method = 'cash') => {
    if (!sessionId) return;
    const nowIso = new Date().toISOString();
    setSplitPayments(prev => {
      const current = prev[sessionId];
      if (!current) return prev;
      return {
        ...prev,
        [sessionId]: {
          ...current,
          parts: (current.parts || []).map(part => (
            part.id === partId ? { ...part, status: 'paid', method, paidAt: nowIso } : part
          )),
        },
      };
    });
    addToast('✅ Đã ghi nhận phần thanh toán chia bill!', 'success');
  }, [setSplitPayments, addToast]);

  const setTableInvoiceInfo = useCallback((sessionOrTableKey, info) => {
    if (!sessionOrTableKey) return;
    setTableInvoiceInfos(prev => ({ ...prev, [sessionOrTableKey]: info }));
  }, [setTableInvoiceInfos]);

  const setTableMemberPhone = useCallback((sessionOrTableKey, phone) => {
    if (!sessionOrTableKey) return;
    setTableMemberPhones(prev => ({ ...prev, [sessionOrTableKey]: phone }));
  }, [setTableMemberPhones]);

  const joinTableGroup = useCallback((sessionId, memberName) => {
    const clean = (memberName || '').trim();
    if (!sessionId || !clean) return;
    setTableGroupMembers(prev => {
      const list = prev[sessionId] || [];
      if (list.some(m => m.name.toLowerCase() === clean.toLowerCase())) return prev;
      const isHost = list.length === 0;
      return {
        ...prev,
        [sessionId]: [...list, { name: clean, isHost, joinedAt: new Date().toISOString() }],
      };
    });
  }, [setTableGroupMembers]);

  const subscribeRestockAlert = useCallback((item) => {
    if (!item) return;
    setRestockAlerts(prev => {
      if (prev.some(a => Number(a.itemId) === Number(item.id) && Number(a.tableId) === Number(activeTable))) {
        return prev;
      }
      return [{ itemId: item.id, itemName: item.name, tableId: activeTable, createdAt: new Date().toISOString() }, ...prev];
    });
    addToast(`🔔 Đã đăng ký nhận thông báo khi "${item.name}" có lại!`, 'success');
  }, [activeTable, setRestockAlerts, addToast]);

  // Tra cứu hoặc đăng ký thành viên
  const lookupMember = useCallback((phone) => {
    const clean = (phone || '').trim();
    const found = membersList.find(m => m.phone === clean);
    if (found) {
      setActiveMember(found);
      return found;
    }
    return null;
  }, [membersList]);

  const registerMember = useCallback(({ name, phone }) => {
    const cleanPhone = (phone || '').trim();
    const existing = membersList.find(m => m.phone === cleanPhone);
    if (existing) {
      setActiveMember(existing);
      return existing;
    }
    const created = {
      phone: cleanPhone,
      name: name.trim(),
      tier: 'bronze',
      points: 100,
      discount: 5,
      history: [{ date: new Date().toLocaleDateString('vi-VN'), action: 'Tặng điểm chào mừng thành viên mới', points: '+100 điểm' }],
    };
    setMembersList(prev => [created, ...prev]);
    setActiveMember(created);
    addToast(`🎉 Chào mừng ${created.name} trở thành Thành viên Vị Ngon (+100 điểm)!`, 'success');
    return created;
  }, [membersList, addToast]);

  // Gửi đánh giá riêng tư cho Quản lý
  const submitPrivateReview = useCallback((review) => {
    const entry = {
      id: `REV-${Date.now()}`,
      ...review,
      createdAt: new Date(),
    };
    setPrivateReviews(prev => [entry, ...prev]);
    if (activeMember) {
      setMembersList(prev => prev.map(m =>
        m.phone === activeMember.phone
          ? {
              ...m,
              points: m.points + 50,
              history: [{ date: new Date().toLocaleDateString('vi-VN'), action: 'Gửi góp ý sau bữa ăn', points: '+50 điểm' }, ...(m.history || [])],
            }
          : m
      ));
      setActiveMember(prev => prev ? { ...prev, points: prev.points + 50 } : prev);
    }
    addToast('💌 Cảm ơn bạn! Góp ý đã được gửi riêng tới Quản lý nhà hàng.', 'success');
    return entry;
  }, [activeMember, addToast]);

  // ====== CÁC HÀM QUẢN TRỊ & THU NGÂN (CRUD, ĐẶT BÀN, HÓA ĐƠN, KẾT CA, KHO, CRM) ======
  const verifyManagerPin = useCallback((pin) => String(pin).trim() === managerPin, [managerPin]);

  // Thực đơn CRUD
  const addMenuItem = useCallback((item) => {
    const newItem = { ...item, id: Date.now(), available: true, rating: 4.8 };
    setMenuItems(prev => [newItem, ...prev]);
    addAuditLog('Thêm món thực đơn', `Thêm "${newItem.name}" · Giá ${newItem.price}đ`);
    addToast(`✅ Đã thêm món "${newItem.name}" vào thực đơn!`, 'success');
    return newItem;
  }, [addAuditLog, addToast]);

  const updateMenuItem = useCallback((id, patch) => {
    setMenuItems(prev => prev.map(it => {
      if (it.id !== id) return it;
      if (patch.price !== undefined && Number(patch.price) !== Number(it.price)) {
        const entry = {
          id: createId(),
          itemId: it.id,
          itemName: it.name,
          oldPrice: Number(it.price) || 0,
          newPrice: Number(patch.price) || 0,
          changedBy: currentStaff?.name || 'Quản lý',
          changedAt: new Date().toISOString(),
        };
        setPriceHistory(hist => [entry, ...hist].slice(0, 200));
        addAuditLog('Đổi giá món', `"${it.name}": ${it.price}đ -> ${patch.price}đ (hóa đơn cũ giữ nguyên giá snapshot)`);
      } else {
        addAuditLog('Cập nhật món', `Chỉnh sửa thông tin "${it.name}"`);
      }
      return { ...it, ...patch };
    }));
    addToast('✅ Đã cập nhật thông tin món ăn!', 'success');
  }, [currentStaff?.name, setPriceHistory, addAuditLog, addToast]);

  const bulkImportMenuItems = useCallback((rows = []) => {
    const created = rows.map((row, idx) => ({
      id: Date.now() + idx,
      available: true,
      rating: 4.8,
      labels: [],
      allergens: [],
      sizes: ['Tiêu chuẩn'],
      toppings: [],
      ...row,
    }));
    setMenuItems(prev => [...created, ...prev]);
    addAuditLog('Nhập thực đơn CSV/Excel', `Đã nhập ${created.length} món mới`);
    addToast(`📥 Đã nhập ${created.length} món vào thực đơn!`, 'success');
    return created.length;
  }, [setMenuItems, addAuditLog, addToast]);

  const addOptionGroup = useCallback((group) => {
    const created = { ...group, id: `OG-${Date.now().toString().slice(-6)}` };
    setOptionGroups(prev => [...prev, created]);
    addToast(`✅ Đã tạo nhóm tùy chọn "${created.name}"!`, 'success');
    return created;
  }, [setOptionGroups, addToast]);

  const updateOptionGroup = useCallback((id, patch) => {
    setOptionGroups(prev => prev.map(g => (g.id === id ? { ...g, ...patch } : g)));
    addToast('✅ Đã cập nhật nhóm tùy chọn!', 'success');
  }, [setOptionGroups, addToast]);

  const deleteOptionGroup = useCallback((id) => {
    setOptionGroups(prev => prev.filter(g => g.id !== id));
    addToast('🗑️ Đã xóa nhóm tùy chọn!', 'info');
  }, [setOptionGroups, addToast]);

  const rotateTableQrToken = useCallback((tableId) => {
    const now = new Date();
    const table = tables.find(t => t.id === Number(tableId));
    if (!table) return null;
    const newToken = createId();
    const expiresAt = new Date(now.getTime() + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString();
    const existingOpen = tableSessions.find(s => s.tableId === table.id && s.status === 'open' && s.id === table.tableSessionId);
    if (existingOpen) {
      setTableSessions(prev => prev.map(s => (s.id === existingOpen.id ? { ...s, token: newToken, expiresAt, rotatedAt: now.toISOString() } : s)));
    } else {
      const sessionId = createId();
      setTableSessions(prev => [...prev, {
        id: sessionId,
        tableId: table.id,
        guestCount: Math.max(1, table.guestCount || 2),
        openedAt: now.toISOString(),
        openCode: String(Math.floor(1000 + Math.random() * 9000)),
        token: newToken,
        expiresAt,
        status: 'open',
      }]);
      setTables(prev => prev.map(t => (t.id === table.id ? { ...t, tableSessionId: sessionId, status: t.status === 'available' ? 'open' : t.status } : t)));
    }
    addAuditLog('Đổi mã QR bàn', `${table.name} · Đã vô hiệu token QR cũ`);
    addToast(`🔑 Đã cấp token QR mới cho ${table.name} (QR cũ đã vô hiệu)!`, 'success');
    return newToken;
  }, [tables, tableSessions, settings.qrTokenTtlHours, setTableSessions, setTables, addAuditLog, addToast]);

  const deleteMenuItem = useCallback((id) => {
    const target = menuItems.find(it => it.id === id);
    setMenuItems(prev => prev.filter(it => it.id !== id));
    if (target) {
      addAuditLog('Xóa món thực đơn', `Xóa món "${target.name}"`);
      addToast(`🗑️ Đã xóa món "${target.name}"`, 'info');
    }
  }, [menuItems, addAuditLog, addToast]);

  // Gửi món đặt trước xuống bếp (tự động đúng giờ hoặc thủ công)
  const dispatchBookingPreOrders = useCallback((bookingId) => {
    const bk = bookings.find(b => b.id === bookingId || b.code === bookingId);
    if (!bk || !bk.preOrders?.length || bk.preOrdersDispatched) return false;
    const targetTableIds = getBookingTableIds(bk);
    const primaryTableId = targetTableIds[0];
    const table = tables.find(t => Number(t.id) === Number(primaryTableId));
    if (!table) return false;

    const now = new Date();
    const nowIso = now.toISOString();
    const kitchenOrderId = createSequentialId('order', orders, now);
    const existingRounds = (table.currentOrder || []).map(i => i.round || 1);
    const nextRound = existingRounds.length > 0 ? Math.max(...existingRounds) + 1 : 1;

    const mappedItems = bk.preOrders.map(item => ({
      id: createId(),
      itemId: item.itemId || item.id,
      name: item.name,
      category: item.category || 'main',
      quantity: Number(item.quantity) || 1,
      price: Number(item.price) || 0,
      size: item.size || '',
      toppings: item.toppings || [],
      note: [item.note, `[Đặt trước ${bk.code}]`].filter(Boolean).join(' · '),
      addedBy: bk.name || 'Đặt trước',
      status: 'pending',
      round: nextRound,
      orderedAt: nowIso,
      orderId: kitchenOrderId,
      tableSessionId: table.tableSessionId || null,
    }));

    const batchTotal = mappedItems.reduce((sum, it) => {
      const toppings = (it.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
      return sum + (it.price + toppings) * it.quantity;
    }, 0);

    const kitchenOrder = {
      id: kitchenOrderId,
      tableId: table.id,
      tableName: table.name,
      customerName: bk.name,
      orderMode: 'dinein',
      orderNote: `Món đặt trước (${bk.code})`,
      items: mappedItems,
      tableSessionId: table.tableSessionId || null,
      round: nextRound,
      totalAmount: batchTotal,
      createdAt: nowIso,
      status: 'pending',
    };

    setTables(prev => prev.map(t => {
      if (Number(t.id) !== Number(table.id)) return t;
      const updatedOrder = [...(t.currentOrder || []), ...mappedItems];
      const totalAmount = updatedOrder.reduce((sum, oi) => {
        if (oi.status === 'cancelled') return sum;
        const toppings = (oi.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
        return sum + (Number(oi.price || 0) + toppings) * Number(oi.quantity || 1);
      }, 0);
      return { ...t, currentOrder: updatedOrder, totalAmount };
    }));
    setKitchenOrders(prev => [kitchenOrder, ...prev]);
    setOrders(prev => [kitchenOrder, ...prev]);
    setOrderItems(prev => [...prev, ...mappedItems]);
    setBookings(prev => prev.map(b => (
      b.id === bk.id ? { ...b, preOrdersDispatched: true, preOrdersDispatchedAt: nowIso } : b
    )));
    addAuditLog('Chuyển món đặt trước xuống bếp', `${bk.code} · ${table.name} · ${mappedItems.length} món`);
    addToast(`🍳 Đã chuyển ${mappedItems.length} món đặt trước của ${bk.name} xuống bếp!`, 'success');
    return true;
  }, [bookings, tables, orders, setTables, setKitchenOrders, setOrders, setOrderItems, setBookings, addAuditLog, addToast]);

  // Quản lý đặt bàn
  const approveBooking = useCallback((bookingId) => {
    const next = bookings.map(b => b.id === bookingId ? { ...b, status: 'confirmed' } : b);
    setBookings(next);
    writeFreshStoreKey('bookings', next);
    addAuditLog('Duyệt đặt bàn', `Xác nhận lịch đặt bàn ${bookingId}`);
    addToast('✅ Đã duyệt lịch đặt bàn!', 'success');
  }, [bookings, setBookings, addAuditLog, addToast]);

  const confirmBookingDeposit = useCallback((bookingId) => {
    // TODO(6F): Tích hợp webhook ngân hàng (SePay / Casso / VietQR API) để tự động xác nhận nhận cọc đặt bàn.
    const nowIso = new Date().toISOString();
    const target = bookings.find(b => b.id === bookingId || b.code === bookingId);
    if (!target) return false;
    const nextBookings = bookings.map(b => (
      b.id === target.id
        ? {
            ...b,
            status: b.status === 'pending_deposit' || b.status === 'pending' ? 'confirmed' : b.status,
            depositPaid: true,
            depositPaidAt: nowIso,
            holdExpiresAt: null,
          }
        : b
    ));
    setBookings(nextBookings);
    writeFreshStoreKey('bookings', nextBookings);

    const todayDate = getVietnamDateKey(new Date());
    if (target.date === todayDate) {
      const targetIds = getBookingTableIds(target);
      setTables(prev => prev.map(t => (
        targetIds.includes(Number(t.id)) && t.status === 'available'
          ? {
              ...t,
              status: 'reserved',
              reservedBy: target.name,
              reservedTime: target.time,
              reservedGuests: (target.adults || 0) + (target.children || 0),
              bookingId: target.code,
            }
          : t
      )));
    }
    addAuditLog('Xác nhận đã nhận cọc', `${target.code} · ${target.name} · ${new Intl.NumberFormat('vi-VN').format(target.deposit || 0)}đ`);
    addToast(`💰 Đã xác nhận nhận cọc ${new Intl.NumberFormat('vi-VN').format(target.deposit || 0)}đ cho ${target.code}!`, 'success');
    return true;
  }, [bookings, setBookings, setTables, addAuditLog, addToast]);

  const updateBooking = useCallback((bookingId, patch = {}) => {
    const freshTables = readFreshStoreKey('tables', tables);
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const freshSessions = readFreshStoreKey('tableSessions', tableSessions);
    const freshHolds = readFreshStoreKey('bookingHolds', bookingHolds);
    const freshBlocked = readFreshStoreKey('blockedSlots', blockedSlots);
    const cfg = normalizeBookingConfig(readFreshStoreKey('settings', settings));

    const existing = freshBookings.find(b => b.id === bookingId || b.code === bookingId);
    if (!existing) return { ok: false, error: 'Không tìm thấy đặt bàn.' };

    const merged = { ...existing, ...patch };
    const nextTableIds = patch.tableIds
      ? patch.tableIds.map(Number).filter(Boolean)
      : patch.tableId !== undefined
      ? (patch.tableId ? [Number(patch.tableId)] : [])
      : getBookingTableIds(existing);
    merged.tableId = nextTableIds[0] || null;
    merged.tableIds = nextTableIds;
    merged.tableLabel = nextTableIds.length > 0
      ? nextTableIds.map(tid => freshTables.find(t => Number(t.id) === tid)?.name || `Bàn ${tid}`).join(' + ')
      : '';
    if (patch.date || patch.time) {
      const { start, end } = getBookingWindow(merged.date, merged.time, cfg.tableDurationMinutes);
      if (!Number.isFinite(start) || !Number.isFinite(end)) {
        return { ok: false, error: 'Ngày hoặc giờ đặt bàn không hợp lệ.' };
      }
      if (!patch.isManualStaffEdit && start < Date.now() + cfg.minAdvanceMinutes * 60000) {
        return { ok: false, error: `Cần đổi sang khung giờ trước ít nhất ${Math.round(cfg.minAdvanceMinutes / 60)} giờ.` };
      }
    }

    if (nextTableIds.length > 0 && ['pending_deposit', 'pending', 'confirmed'].includes(merged.status)) {
      const { start, end } = getBookingWindow(merged.date, merged.time, cfg.tableDurationMinutes);
      const freshCtx = {
        tables: freshTables,
        bookings: freshBookings,
        tableSessions: freshSessions,
        bookingHolds: freshHolds,
        blockedSlots: freshBlocked,
        bookingConfig: cfg,
        excludeBookingId: existing.id,
        now: Date.now(),
      };
      const conflict = nextTableIds.some(tid => !evaluateTableAvailability(tid, start, end, freshCtx));
      if (conflict) {
        const totalGuests = (merged.adults || 0) + (merged.children || 0) || 1;
        const suggestions = findTableSuggestions(merged.date, merged.time, totalGuests, merged.area || 'all', freshCtx);
        return { ok: false, error: 'Bàn hoặc khung giờ mới đã có lịch trùng.', suggestions };
      }
    }

    const nextBookings = freshBookings.map(b => (b.id === existing.id ? merged : b));
    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);

    // Refresh table reserved markers for old & new tables
    const oldTableIds = getBookingTableIds(existing);
    const todayDate = getVietnamDateKey(new Date());
    setTables(prev => prev.map(t => {
      if (oldTableIds.includes(Number(t.id)) && !nextTableIds.includes(Number(t.id)) && t.status === 'reserved' && t.bookingId === existing.code) {
        return { ...t, status: 'available', reservedBy: null, reservedTime: null, reservedGuests: null, bookingId: null };
      }
      if (merged.date === todayDate && merged.status === 'confirmed' && nextTableIds.includes(Number(t.id)) && (t.status === 'available' || t.status === 'reserved')) {
        return {
          ...t,
          status: 'reserved',
          reservedBy: merged.name,
          reservedTime: merged.time,
          reservedGuests: (merged.adults || 0) + (merged.children || 0),
          bookingId: merged.code,
        };
      }
      return t;
    }));

    addAuditLog('Cập nhật đặt bàn', `${existing.code} · ${merged.date} ${merged.time} · Bàn ${nextTableIds.join(', ') || 'Chưa gán'}`);
    addToast(`✅ Đã cập nhật lịch đặt bàn ${existing.code}!`, 'success');
    return { ok: true, booking: merged };
  }, [tables, bookings, tableSessions, bookingHolds, blockedSlots, settings, setBookings, setTables, addAuditLog, addToast]);

  const cancelBooking = useCallback((bookingId, depositAction = 'auto', cancelledBy = 'staff', reason = '') => {
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const cfg = normalizeBookingConfig(readFreshStoreKey('settings', settings));
    const bk = freshBookings.find(b => b.id === bookingId || b.code === bookingId);
    if (!bk) return null;

    const refundCalc = calculateCancelRefund({ booking: bk, bookingConfig: cfg });
    let finalAction = depositAction;
    let refundAmount = 0;
    if (depositAction === 'auto') {
      finalAction = refundCalc.depositAction;
      refundAmount = refundCalc.refundAmount;
    } else if (depositAction === 'refund') {
      refundAmount = bk.depositPaid ? Number(bk.deposit || 0) : 0;
    } else {
      refundAmount = 0;
    }

    const nowIso = new Date().toISOString();
    const nextBookings = freshBookings.map(b => (
      b.id === bk.id
        ? {
            ...b,
            status: 'cancelled',
            depositAction: finalAction,
            refundAmount,
            cancelledBy,
            cancelReason: reason,
            cancelledAt: nowIso,
          }
        : b
    ));
    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);

    const bkTableIds = getBookingTableIds(bk);
    if (bkTableIds.length > 0) {
      setTables(prev => prev.map(t => (
        bkTableIds.includes(Number(t.id)) && t.status === 'reserved'
          ? { ...t, status: 'available', reservedBy: null, reservedTime: null, reservedGuests: null, bookingId: null }
          : t
      )));
    }

    const actionLabel = finalAction === 'refund'
      ? `Hoàn cọc ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ`
      : finalAction === 'keep'
      ? 'Giữ tiền cọc theo chính sách'
      : 'Không có cọc';
    addAuditLog('Hủy đặt bàn', `Hủy ${bk.code} (${cancelledBy === 'customer' ? 'Khách tự hủy' : 'Quản lý/Thu ngân'}) · ${actionLabel}`);
    addToast(`❌ Đã hủy đặt bàn ${bk.code} (${actionLabel})`, 'info');
    return { bookingId: bk.id, depositAction: finalAction, refundAmount };
  }, [bookings, settings, setBookings, setTables, addAuditLog, addToast]);

    const settleBookingDeposit = useCallback((bookingId, depositAction, refundAmountOverride = null) => {
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const bk = freshBookings.find(b => b.id === bookingId || b.code === bookingId);
    if (!bk) return false;
    const refundAmount = depositAction === 'refund'
      ? (refundAmountOverride !== null ? Number(refundAmountOverride) : Number(bk.deposit || 0))
      : 0;
    const nextBookings = freshBookings.map(b => (
      b.id === bk.id
        ? { ...b, depositAction, refundAmount, depositSettledAt: new Date().toISOString() }
        : b
    ));
    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);
    const label = depositAction === 'refund'
      ? `Hoàn cọc ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ`
      : depositAction === 'keep'
      ? 'Giữ lại tiền cọc'
      : 'Mất cọc (No-show)';
    addAuditLog('Xử lý cọc đặt bàn', `${bk.code} · ${label}`);
    addToast(`💰 Đã cập nhật xử lý cọc cho ${bk.code}: ${label}`, 'success');
    return true;
  }, [bookings, setBookings, addAuditLog, addToast]);

  const markBookingNoShow = useCallback((bookingId) => {
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const bk = freshBookings.find(b => b.id === bookingId || b.code === bookingId);
    if (!bk) return false;
    const nowIso = new Date().toISOString();

    const nextBookings = freshBookings.map(b => (
      b.id === bk.id
        ? {
            ...b,
            status: 'no_show',
            depositAction: b.depositPaid && Number(b.deposit || 0) > 0 ? 'forfeited' : 'none',
            noShowAt: nowIso,
          }
        : b
    ));
    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);

    const bkTableIds = getBookingTableIds(bk);
    if (bkTableIds.length > 0) {
      setTables(prev => prev.map(t => (
        bkTableIds.includes(Number(t.id)) && t.status === 'reserved'
          ? { ...t, status: 'available', reservedBy: null, reservedTime: null, reservedGuests: null, bookingId: null }
          : t
      )));
    }

    const normPhone = normalizePhone(bk.phone);
    if (normPhone) {
      setCustomerProfiles(prev => {
        const exists = prev.some(p => normalizePhone(p.phone) === normPhone);
        const entry = { date: nowIso, action: 'No-show', code: bk.code, forfeitedDeposit: bk.depositPaid ? Number(bk.deposit || 0) : 0 };
        if (!exists) {
          return [{
            phone: normPhone,
            name: bk.name,
            vip: false,
            blacklisted: false,
            noShowCount: 1,
            completedCount: 0,
            note: '',
            history: [entry],
          }, ...prev];
        }
        return prev.map(p => (
          normalizePhone(p.phone) === normPhone
            ? { ...p, noShowCount: (p.noShowCount || 0) + 1, history: [entry, ...(p.history || [])] }
            : p
        ));
      });
    }

    addAuditLog('Đánh dấu No-show', `${bk.code} · ${bk.name} (${bk.phone}) · Mất cọc: ${new Intl.NumberFormat('vi-VN').format(bk.depositPaid ? bk.deposit || 0 : 0)}đ`);
    addToast(`⚠️ Đã đánh dấu No-show cho ${bk.code} và nhả bàn!`, 'warning');
    return true;
  }, [bookings, setBookings, setTables, setCustomerProfiles, addAuditLog, addToast]);

  const checkInBooking = useCallback((codeOrId, fallbackTableIds) => {
    const clean = (codeOrId || '').trim().toUpperCase();
    const bk = bookings.find(b => (
      b.id.toUpperCase() === clean || (b.code && b.code.toUpperCase() === clean)
    ));
    if (!bk) {
      addToast('❌ Không tìm thấy mã đặt bàn khớp!', 'error');
      return null;
    }
    if (bk.status === 'cancelled' || bk.status === 'no_show' || bk.status === 'completed') {
      addToast(`❌ Đặt bàn ${bk.code} đã ở trạng thái "${bk.status}", không thể check-in!`, 'error');
      return null;
    }
    if (bk.status === 'checked_in') {
      addToast(`ℹ️ Đặt bàn ${bk.code} đã check-in trước đó.`, 'info');
      return bk;
    }

    const explicitIds = Array.isArray(fallbackTableIds)
      ? fallbackTableIds.map(Number).filter(Boolean)
      : fallbackTableIds
      ? [Number(fallbackTableIds)]
      : [];
    const targetTableIds = explicitIds.length > 0 ? explicitIds : (getBookingTableIds(bk).length > 0 ? getBookingTableIds(bk) : [1]);
    const targetTableId = targetTableIds[0];

    const busyTable = targetTableIds
      .map(id => tables.find(t => Number(t.id) === id))
      .find(t => t && ['occupied', 'attention', 'open', 'locked'].includes(t.status));
    if (busyTable) {
      addToast(`⚠️ ${busyTable.name} đang có khách hoặc bị khóa. Vui lòng chọn bàn trống khác để check-in!`, 'error');
      return null;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const guestCount = Number(bk.adults || 0) + Number(bk.children || 0) || 1;
    const depositCredit = bk.depositPaid ? Number(bk.deposit || 0) : 0;

    // Pre-order scheduling calculation
    let preOrderServeAtMs = nowMs;
    if (bk.preOrders?.length > 0) {
      if (bk.preOrderServeMode === 'offset_15') preOrderServeAtMs = nowMs + 15 * 60000;
      else if (bk.preOrderServeMode === 'offset_30') preOrderServeAtMs = nowMs + 30 * 60000;
      else if (bk.preOrderServeMode === 'custom' && bk.preOrderServeTime) {
        const parsed = toVietnamTimestamp(bk.date, bk.preOrderServeTime);
        if (Number.isFinite(parsed)) preOrderServeAtMs = parsed;
      }
    }
    const shouldDispatchNow = Boolean(bk.preOrders?.length > 0 && preOrderServeAtMs <= nowMs + 60000);

    const sessionId = createId();
    const mappedPreOrders = shouldDispatchNow
      ? bk.preOrders.map(item => ({
          id: createId(),
          itemId: item.itemId || item.id,
          name: item.name,
          category: item.category || 'main',
          quantity: Number(item.quantity) || 1,
          price: Number(item.price) || 0,
          size: item.size || '',
          toppings: item.toppings || [],
          note: [item.note, `[Đặt trước ${bk.code}]`].filter(Boolean).join(' · '),
          addedBy: bk.name || 'Đặt trước',
          status: 'pending',
          round: 1,
          orderedAt: nowIso,
          tableSessionId: sessionId,
        }))
      : [];

    const preOrderTotal = mappedPreOrders.reduce((sum, it) => {
      const toppings = (it.toppings || []).reduce((s, tp) => s + Number(tp.price || 0), 0);
      return sum + (it.price + toppings) * it.quantity;
    }, 0);

    const session = {
      id: sessionId,
      tableId: targetTableId,
      mergedTableIds: targetTableIds,
      bookingId: bk.id,
      bookingCode: bk.code,
      depositCredit,
      guestCount,
      openedAt: nowIso,
      openCode: String(Math.floor(1000 + Math.random() * 9000)),
      token: createId(),
      expiresAt: new Date(nowMs + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString(),
      status: 'open',
    };

    if (shouldDispatchNow && mappedPreOrders.length > 0) {
      const kitchenOrderId = createSequentialId('order', orders, new Date(nowMs));
      const targetTable = tables.find(t => Number(t.id) === targetTableId);
      const itemsWithOrderId = mappedPreOrders.map(it => ({ ...it, orderId: kitchenOrderId }));
      const kitchenOrder = {
        id: kitchenOrderId,
        tableId: targetTableId,
        tableName: targetTable?.name || `Bàn ${targetTableId}`,
        customerName: bk.name,
        orderMode: 'dinein',
        orderNote: `Món đặt trước (${bk.code})`,
        items: itemsWithOrderId,
        tableSessionId: sessionId,
        round: 1,
        totalAmount: preOrderTotal,
        createdAt: nowIso,
        status: 'pending',
      };
      setKitchenOrders(prev => [kitchenOrder, ...prev]);
      setOrders(prev => [kitchenOrder, ...prev]);
      setOrderItems(prev => [...prev, ...itemsWithOrderId]);
    }

    setTableSessions(previous => [...previous, session]);
    const nextBookings = bookings.map(b => (
      b.id === bk.id
        ? {
            ...b,
            status: 'checked_in',
            checkedInAt: nowIso,
            tableId: targetTableId,
            tableIds: targetTableIds,
            preOrderServeAt: bk.preOrders?.length > 0 ? new Date(preOrderServeAtMs).toISOString() : null,
            preOrdersDispatched: shouldDispatchNow,
          }
        : b
    ));
    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);

    setTables(prev => prev.map(t => {
      const tId = Number(t.id);
      if (!targetTableIds.includes(tId)) return t;
      const isPrimary = tId === targetTableId;
      return {
        ...t,
        status: 'occupied',
        seatTime: new Date(nowMs),
        tableSessionId: session.id,
        bookingId: bk.code,
        guestCount: isPrimary ? guestCount : 0,
        reservedBy: bk.name,
        reservedTime: bk.time,
        currentOrder: isPrimary ? [...(t.currentOrder || []), ...mappedPreOrders] : [],
        totalAmount: isPrimary ? (t.totalAmount || 0) + preOrderTotal : 0,
      };
    }));

    const tableLabel = targetTableIds.map(id => tables.find(t => Number(t.id) === id)?.name || `Bàn ${String(id).padStart(2, '0')}`).join(' + ');
    const deferredPreOrderMsg = bk.preOrders?.length > 0 && !shouldDispatchNow
      ? ` · Món đặt trước hẹn lên lúc ${new Date(preOrderServeAtMs).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
      : '';
    addAuditLog('Check-in đặt bàn', `Khách ${bk.name} (${bk.code}) nhận ${tableLabel}${depositCredit > 0 ? ` · Cọc sẵn ${new Intl.NumberFormat('vi-VN').format(depositCredit)}đ` : ''}${deferredPreOrderMsg}`);
    addToast(
      shouldDispatchNow
        ? `🎉 Check-in ${bk.name} vào ${tableLabel} & đã chuyển ${mappedPreOrders.length} món đặt trước xuống bếp!`
        : `🎉 Check-in thành công khách ${bk.name} vào ${tableLabel}!${deferredPreOrderMsg}`,
      'success',
      5000
    );
    return bk;
  }, [
    bookings, tables, orders, settings.qrTokenTtlHours,
    setTableSessions, setBookings, setTables, setKitchenOrders, setOrders, setOrderItems,
    addAuditLog, addToast,
  ]);

  // Waitlist CRUD
  const addWaitlistEntry = useCallback((entry) => {
    const newEntry = {
      id: `WL-${Date.now().toString().slice(-5)}`,
      name: entry.name?.trim() || 'Khách vãng lai',
      phone: normalizePhone(entry.phone || ''),
      guests: Number(entry.guests) || 2,
      area: entry.area || 'all',
      date: entry.date || getVietnamDateKey(new Date()),
      preferredTime: entry.preferredTime || '',
      note: entry.note || '',
      status: 'waiting', // waiting | notified | seated | cancelled
      createdAt: new Date().toISOString(),
    };
    setBookingWaitlist(prev => [newEntry, ...prev]);
    addAuditLog('Thêm danh sách chờ', `${newEntry.name} (${newEntry.phone}) · ${newEntry.guests} khách`);
    addToast(`⏳ Đã thêm ${newEntry.name} vào danh sách chờ!`, 'success');
    return newEntry;
  }, [setBookingWaitlist, addAuditLog, addToast]);

  const notifyWaitlistEntry = useCallback((waitlistId) => {
    const target = bookingWaitlist.find(w => w.id === waitlistId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    setBookingWaitlist(prev => prev.map(w => (
      w.id === waitlistId ? { ...w, status: 'notified', notifiedAt: nowIso } : w
    )));
    setBookingNotifications(prev => [{
      id: createId(),
      bookingId: waitlistId,
      bookingCode: waitlistId,
      phone: target.phone,
      customerName: target.name,
      type: 'waitlist_ready',
      title: `Báo có bàn cho ${target.name}`,
      message: `Vị Ngon Restaurant thông báo đã có bàn trống cho ${target.guests} khách. Quý khách vui lòng phản hồi trong 10 phút.`,
      scheduledAt: nowIso,
      status: 'sent',
      createdAt: nowIso,
    }, ...prev]);
    addAuditLog('Báo có bàn (Waitlist)', `Đã gửi thông báo có bàn tới ${target.name} (${target.phone})`);
    addToast(`📢 Đã gửi thông báo có bàn tới ${target.name} (${target.phone})!`, 'success');
  }, [bookingWaitlist, setBookingWaitlist, setBookingNotifications, addAuditLog, addToast]);

  const updateWaitlistStatus = useCallback((waitlistId, status) => {
    setBookingWaitlist(prev => prev.map(w => (w.id === waitlistId ? { ...w, status } : w)));
  }, [setBookingWaitlist]);

  // Chặn ngày/giờ/khu vực (Sự kiện riêng) & Đóng cửa đột xuất
  const addBlockedSlot = useCallback((block) => {
    const item = {
      id: `BLK-${Date.now().toString().slice(-6)}`,
      date: block.date,
      startTime: block.startTime || '00:00',
      endTime: block.endTime || '23:59',
      area: block.area || 'all',
      tableId: block.tableId ? Number(block.tableId) : null,
      reason: block.reason || 'Sự kiện riêng',
      createdAt: new Date().toISOString(),
    };
    setBlockedSlots(prev => [item, ...prev]);
    addAuditLog('Chặn lịch đặt bàn', `${item.date} ${item.startTime}-${item.endTime} · KV: ${item.area} · ${item.reason}`);
    addToast(`🚫 Đã chặn lịch ${item.date} (${item.startTime}-${item.endTime})`, 'info');
    return item;
  }, [setBlockedSlots, addAuditLog, addToast]);

  const removeBlockedSlot = useCallback((blockId) => {
    setBlockedSlots(prev => prev.filter(b => b.id !== blockId));
    addToast('✅ Đã gỡ bỏ lịch chặn.', 'info');
  }, [setBlockedSlots, addToast]);

  const emergencyCloseAndCancel = useCallback(({ date, startTime = '00:00', endTime = '23:59', area = 'all', reason = 'Đóng cửa đột xuất' }) => {
    addBlockedSlot({ date, startTime, endTime, area, reason });
    const blockStart = toVietnamTimestamp(date, startTime);
    const blockEnd = toVietnamTimestamp(date, endTime);
    const freshBookings = readFreshStoreKey('bookings', bookings);
    const cfg = normalizeBookingConfig(readFreshStoreKey('settings', settings));
    const nowIso = new Date().toISOString();

    const affected = [];
    const nextBookings = freshBookings.map(b => {
      if (b.date !== date || !['pending_deposit', 'pending', 'confirmed'].includes(b.status)) return b;
      const bTables = getBookingTableIds(b);
      const areaMatch = area === 'all' || b.area === area || bTables.some(tid => tables.find(t => Number(t.id) === tid)?.area === area);
      const { start: bStart, end: bEnd } = getBookingWindow(b.date, b.time, cfg.tableDurationMinutes);
      if (!areaMatch || !rangesOverlap(blockStart, blockEnd, bStart, bEnd)) return b;

      const refundAmount = b.depositPaid ? Number(b.deposit || 0) : 0;
      affected.push({ booking: b, refundAmount });
      return {
        ...b,
        status: 'cancelled',
        depositAction: refundAmount > 0 ? 'refund' : 'none',
        refundAmount,
        cancelledBy: 'emergency_closure',
        cancelReason: reason,
        cancelledAt: nowIso,
      };
    });

    writeFreshStoreKey('bookings', nextBookings);
    setBookings(nextBookings);

    // Free affected reserved tables
    const affectedTableIds = new Set(affected.flatMap(a => getBookingTableIds(a.booking)));
    if (affectedTableIds.size > 0) {
      setTables(prev => prev.map(t => (
        affectedTableIds.has(Number(t.id)) && t.status === 'reserved'
          ? { ...t, status: 'available', reservedBy: null, reservedTime: null, reservedGuests: null, bookingId: null }
          : t
      )));
    }

    // Create bulk notification messages
    if (affected.length > 0) {
      const notices = affected.map(({ booking: b, refundAmount }) => ({
        id: createId(),
        bookingId: b.id,
        bookingCode: b.code,
        phone: b.phone,
        customerName: b.name,
        type: 'emergency_closure',
        title: `Thông báo hủy & hoàn cọc ${b.code}`,
        message: `Kính gửi ${b.name}, nhà hàng buộc phải tạm đóng cửa ngày ${b.date} (${startTime}-${endTime}) do: ${reason}. Lịch ${b.code} đã được hủy${refundAmount > 0 ? ` và hoàn 100% cọc ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ` : ''}. Thành thật xin lỗi quý khách!`,
        scheduledAt: nowIso,
        status: 'queued',
        createdAt: nowIso,
      }));
      setBookingNotifications(prev => [...notices, ...prev]);
    }

    addAuditLog('Đóng cửa đột xuất & hủy hàng loạt', `${date} (${startTime}-${endTime}) · Hủy ${affected.length} đặt bàn · Lý do: ${reason}`);
    addToast(`🚨 Đã đóng lịch ${date} và hủy hàng loạt ${affected.length} đặt bàn kèm hoàn 100% cọc!`, 'warning', 6000);
    return affected;
  }, [addBlockedSlot, bookings, settings, tables, setBookings, setTables, setBookingNotifications, addAuditLog, addToast]);

  const updateCustomerProfile = useCallback((phone, patch = {}) => {
    const norm = normalizePhone(phone);
    if (!norm) return;
    setCustomerProfiles(prev => {
      const exists = prev.some(p => normalizePhone(p.phone) === norm);
      if (!exists) {
        return [{ phone: norm, name: patch.name || 'Khách hàng', vip: false, blacklisted: false, noShowCount: 0, completedCount: 0, note: '', history: [], ...patch }, ...prev];
      }
      return prev.map(p => (normalizePhone(p.phone) === norm ? { ...p, ...patch } : p));
    });
    addToast('✅ Đã cập nhật hồ sơ khách hàng.', 'success');
  }, [setCustomerProfiles, addToast]);

  const respondBookingNotification = useCallback((notifId, action) => {
    const target = bookingNotifications.find(n => n.id === notifId);
    if (!target) return;
    const relatedBooking = bookings.find(b => b.id === target.bookingId || b.code === target.bookingCode);
    if (relatedBooking && !['pending_deposit', 'pending', 'confirmed'].includes(relatedBooking.status)) {
      addToast(`ℹ️ Đặt bàn ${target.bookingCode} không còn ở trạng thái chờ đến.`, 'info');
      setBookingNotifications(prev => prev.map(n => (
        n.id === notifId ? { ...n, status: 'dismissed', respondedAt: new Date().toISOString() } : n
      )));
      return;
    }
    const nowIso = new Date().toISOString();
    setBookingNotifications(prev => prev.map(n => (
      n.id === notifId ? { ...n, status: action === 'confirm' ? 'confirmed' : 'cancelled_by_customer', respondedAt: nowIso } : n
    )));
    if (action === 'confirm') {
      setBookings(prev => prev.map(b => (
        b.id === target.bookingId || b.code === target.bookingCode
          ? { ...b, customerConfirmed: true, customerConfirmedAt: nowIso }
          : b
      )));
      addToast(`✅ Đã xác nhận quý khách sẽ đến đúng giờ (${target.bookingCode})!`, 'success');
    } else if (action === 'cancel') {
      cancelBooking(target.bookingId, 'auto', 'customer', 'Khách hủy qua nhắc lịch');
    }
  }, [bookingNotifications, bookings, setBookingNotifications, setBookings, cancelBooking, addToast]);

  // Periodic cleanup for expired 10-min holds, expired unpaid deposit holds + auto-dispatch timed pre-orders for checked-in tables
  useEffect(() => {
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      setBookingHolds(prev => {
        const active = (prev || []).filter(h => h && new Date(h.expiresAt).getTime() > nowMs);
        if (active.length !== (prev || []).length) {
          writeFreshStoreKey('bookingHolds', active);
          return active;
        }
        return prev;
      });
      const expiredUnclaimed = bookings.filter(b => (
        b.status === 'pending_deposit'
        && !b.depositPaid
        && !b.depositClaimed
        && b.holdExpiresAt
        && new Date(b.holdExpiresAt).getTime() <= nowMs
      ));
      if (expiredUnclaimed.length > 0) {
        const expiredIds = new Set(expiredUnclaimed.map(b => b.id));
        const releasedTableIds = new Set(expiredUnclaimed.flatMap(b => getBookingTableIds(b)));
        const nextBookings = bookings.map(b => (
          expiredIds.has(b.id)
            ? {
                ...b,
                status: 'cancelled',
                depositAction: 'none',
                refundAmount: 0,
                cancelledBy: 'system_expired',
                cancelReason: 'Hết thời gian giữ chỗ chờ cọc',
                cancelledAt: new Date(nowMs).toISOString(),
              }
            : b
        ));
        writeFreshStoreKey('bookings', nextBookings);
        setBookings(nextBookings);
        if (releasedTableIds.size > 0) {
          setTables(prev => prev.map(t => (
            releasedTableIds.has(Number(t.id)) && t.status === 'reserved'
              ? { ...t, status: 'available', reservedBy: null, reservedTime: null, reservedGuests: null, bookingId: null }
              : t
          )));
        }
      }
      bookings.forEach(b => {
        if (
          b.status === 'checked_in'
          && b.preOrders?.length > 0
          && !b.preOrdersDispatched
          && b.preOrderServeAt
          && new Date(b.preOrderServeAt).getTime() <= nowMs
        ) {
          dispatchBookingPreOrders(b.id);
        }
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [bookings, setBookingHolds, setBookings, setTables, dispatchBookingPreOrders]);

  // Hoàn tiền / Hủy hóa đơn (yêu cầu lý do & trừ khỏi két tiền mặt nếu hóa đơn có phần tiền mặt)
  const refundInvoice = useCallback((invoiceId, reason) => {
    const inv = invoices.find(i => i.id === invoiceId);
    if (!inv || inv.status === 'refunded') return;
    const nowIso = new Date().toISOString();
    setInvoices(prev => prev.map(i =>
      i.id === invoiceId ? { ...i, status: 'refunded', refundReason: reason, refundedAt: nowIso } : i
    ));
    setPayments(prev => prev.map(payment => payment.invoiceId === invoiceId
      ? { ...payment, status: 'refunded', refundedAt: nowIso }
      : payment));
    const cashPortion = inv.paymentBreakdown?.cash !== undefined
      ? Number(inv.paymentBreakdown.cash || 0)
      : (inv.paymentMethod === 'cash' ? Number(inv.amountDue ?? inv.total ?? 0) : 0);
    if (cashPortion > 0) {
      setCashMovements(prev => [{
        id: createId(),
        shiftId: shiftState?.shiftId || inv.shiftId || null,
        type: 'refund',
        amount: cashPortion,
        reason: `Hoàn tiền mặt ${invoiceId}: ${reason}`,
        invoiceId,
        createdAt: nowIso,
      }, ...prev]);
    }
    addAuditLog('Hủy / Hoàn tiền hóa đơn', `${invoiceId} (${inv.tableName}) - ${inv.total}đ · Lý do: ${reason}${cashPortion > 0 ? ` · Trừ két ${cashPortion}đ` : ''}`);
    addToast(`↩️ Đã hủy & hoàn tiền hóa đơn ${invoiceId}`, 'warning');
  }, [invoices, shiftState?.shiftId, setInvoices, setPayments, setCashMovements, addAuditLog, addToast]);

  // Phiếu thu / chi tiền mặt trong ca
  const addCashMovement = useCallback(({ type = 'out', amount = 0, reason = '' }) => {
    const amt = Math.max(0, Math.round(Number(amount) || 0));
    const cleanReason = String(reason || '').trim();
    if (amt <= 0 || !cleanReason) {
      addToast('❌ Vui lòng nhập số tiền > 0 và lý do phiếu thu/chi!', 'error');
      return false;
    }
    const entry = {
      id: `TC-${Date.now().toString().slice(-6)}`,
      shiftId: shiftState?.shiftId || null,
      type, // 'in' | 'out'
      amount: amt,
      reason: cleanReason,
      actor: currentStaff?.name || 'Thu ngân',
      createdAt: new Date().toISOString(),
    };
    setCashMovements(prev => [entry, ...prev]);
    addAuditLog(type === 'in' ? 'Phiếu thu tiền mặt' : 'Phiếu chi tiền mặt', `${new Intl.NumberFormat('vi-VN').format(amt)}đ · Lý do: ${cleanReason}`);
    addToast(`💵 Đã ghi nhận phiếu ${type === 'in' ? 'THU' : 'CHI'} ${new Intl.NumberFormat('vi-VN').format(amt)}đ!`, 'success');
    return true;
  }, [shiftState?.shiftId, currentStaff?.name, setCashMovements, addAuditLog, addToast]);

  // Kết ca thu ngân
  const openShift = useCallback((openingCash, cashierName) => {
    const next = {
      shiftId: `CA-${Date.now().toString().slice(-4)}`,
      cashierName: cashierName || currentStaff?.name || 'Thu ngân',
      openingCash: Number(openingCash) || 0,
      openedAt: new Date().toISOString(),
      status: 'open',
      locked: true,
    };
    setShiftState(next);
    addAuditLog('Mở ca thu ngân', `${next.shiftId} · Tiền đầu ca: ${next.openingCash}đ`);
    addToast('✅ Đã mở ca thu ngân mới!', 'success');
  }, [currentStaff, addAuditLog, addToast]);

  const updateShiftOpeningCash = useCallback((newAmount, reason = 'Quản lý điều chỉnh đầu ca') => {
    const amt = Math.max(0, Math.round(Number(newAmount) || 0));
    setShiftState(prev => ({ ...prev, openingCash: amt }));
    addAuditLog('Sửa tiền đầu ca (PIN Quản lý)', `${shiftState?.shiftId} · Đổi thành ${amt}đ · ${reason}`);
    addToast(`✅ Đã cập nhật tiền đầu ca thành ${new Intl.NumberFormat('vi-VN').format(amt)}đ`, 'success');
  }, [shiftState?.shiftId, setShiftState, addAuditLog, addToast]);

  const closeShift = useCallback(({ countedCash, denominations = null, note = '', carriedTables = [] }) => {
    const shiftOpenedAt = new Date(shiftState.openedAt || 0).getTime();
    const shiftInvoices = invoices.filter(i => (
      i.status === 'paid' && (i.shiftId === shiftState.shiftId || (!i.shiftId && new Date(i.createdAt).getTime() >= shiftOpenedAt))
    ));
    const sales = selectRevenueByPaymentMethod(shiftInvoices, payments);
    const walletSales = shiftInvoices.reduce((s, inv) => {
      if (inv.paymentBreakdown?.wallet) return s + Number(inv.paymentBreakdown.wallet);
      return inv.paymentMethod === 'wallet' ? s + Number(inv.amountDue ?? inv.total ?? 0) : s;
    }, 0);
    const shiftMovements = cashMovements.filter(m => (
      m.shiftId === shiftState.shiftId || (!m.shiftId && new Date(m.createdAt).getTime() >= shiftOpenedAt)
    ));
    const cashIn = shiftMovements.filter(m => m.type === 'in').reduce((s, m) => s + Number(m.amount || 0), 0);
    const cashOut = shiftMovements.filter(m => m.type === 'out').reduce((s, m) => s + Number(m.amount || 0), 0);
    const cashRefunds = shiftMovements.filter(m => m.type === 'refund').reduce((s, m) => s + Number(m.amount || 0), 0);
    const cashSales = sales.cash;
    const transferSales = sales.transfer;
    const cardSales = sales.card;
    const expectedCash = shiftState.openingCash + cashSales + cashIn - cashOut - cashRefunds;
    const diff = Number(countedCash) - expectedCash;

    const record = {
      ...shiftState,
      closedAt: new Date().toISOString(),
      cashSales,
      transferSales,
      cardSales,
      walletSales,
      cashIn,
      cashOut,
      cashRefunds,
      expectedCash,
      countedCash: Number(countedCash),
      denominations,
      diff,
      note,
      carriedTables,
      invoiceCount: shiftInvoices.length,
    };
    setShiftHistory(prev => [record, ...prev]);
    setShiftState(prev => ({ ...prev, status: 'closed' }));
    addAuditLog('Chốt ca thu ngân', `${shiftState.shiftId} · Thực đếm: ${countedCash}đ · Chênh lệch: ${diff}đ${carriedTables.length ? ` · Bàn chuyển ca: ${carriedTables.length}` : ''}`);
    addToast('🧾 Đã chốt ca thu ngân & lưu biên bản đối soát!', 'success');
    return record;
  }, [invoices, payments, cashMovements, shiftState, addAuditLog, addToast]);

  // Sơ đồ bàn CRUD & Kéo thả sắp xếp
  const addTable = useCallback(({ name, capacity, area }) => {
    const nextId = tables.length > 0 ? Math.max(...tables.map(t => t.id)) + 1 : 1;
    const newTbl = {
      id: nextId,
      name: name || `Bàn ${String(nextId).padStart(2, '0')}`,
      capacity: Number(capacity) || 4,
      area: area || 'indoor',
      status: 'available',
      currentOrder: [],
      totalAmount: 0,
      seatTime: null,
    };
    setTables(prev => [...prev, newTbl]);
    addAuditLog('Thêm bàn mới', `${newTbl.name} (${newTbl.capacity} chỗ - ${newTbl.area})`);
    addToast(`✅ Đã thêm ${newTbl.name}!`, 'success');
  }, [tables, addAuditLog, addToast]);

  const updateTableInfo = useCallback((id, patch) => {
    const currentTable = tables.find(t => t.id === id);
    setTables(prev => prev.map(t => t.id === id ? { ...t, ...patch } : t));
    if (currentTable) {
      const changes = Object.entries(patch)
        .filter(([key, value]) => currentTable[key] !== value)
        .map(([key, value]) => `${key}: ${currentTable[key]} → ${value}`);
      addAuditLog('Cập nhật bàn', `${currentTable.name}: ${changes.join(', ') || 'không thay đổi'}`);
    }
    addToast('✅ Đã cập nhật thông tin bàn!', 'success');
  }, [tables, addAuditLog, addToast]);

  const deleteTable = useCallback((id) => {
    const target = tables.find(t => t.id === id);
    if (target && (target.status === 'occupied' || target.status === 'attention')) {
      addToast('❌ Không thể xóa bàn đang có khách!', 'error');
      return;
    }
    setTables(prev => prev.filter(t => t.id !== id));
    if (target) addAuditLog('Xóa bàn', `Đã xóa ${target.name}`);
    addToast('🗑️ Đã xóa bàn khỏi sơ đồ!', 'info');
  }, [tables, addAuditLog, addToast]);

  const reorderTables = useCallback((fromIdx, toIdx) => {
    setTables(prev => {
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  }, []);

  // Khuyến mãi CRUD
  const addPromotion = useCallback((promo) => {
    const created = { ...promo, id: `PM-${Date.now()}`, code: promo.code.trim().toUpperCase(), active: true };
    setPromotions(prev => [created, ...prev]);
    addAuditLog('Tạo khuyến mãi', `Mã ${created.code} (${created.label})`);
    addToast(`🎉 Đã tạo mã ${created.code}!`, 'success');
  }, [addAuditLog, addToast]);

  const togglePromotion = useCallback((id) => {
    setPromotions(prev => prev.map(p => p.id === id ? { ...p, active: !p.active } : p));
  }, []);

  const deletePromotion = useCallback((id) => {
    setPromotions(prev => prev.filter(p => p.id !== id));
    addToast('🗑️ Đã xóa mã khuyến mãi', 'info');
  }, [addToast]);

  // Nhân viên & Chấm công
  const addStaffAccount = useCallback((acc) => {
    const created = {
      id: `NV${String(staffAccounts.length + 1).padStart(2, '0')}`,
      ...acc,
      role: acc.staffRole === 'kitchen' ? 'kitchen' : 'pos',
      checkedIn: false,
      checkInTime: null,
      totalHours: 0,
      revenueGenerated: 0,
    };
    setStaffAccounts(prev => [...prev, created]);
    addAuditLog('Thêm nhân viên', `${created.name} (${created.title})`);
    addToast(`✅ Đã tạo tài khoản "${created.username}"!`, 'success');
  }, [staffAccounts.length, addAuditLog, addToast]);

  const resetStaffPassword = useCallback((id, newPass) => {
    setStaffAccounts(prev => prev.map(s => s.id === id ? { ...s, password: newPass } : s));
    addAuditLog('Đặt lại mật khẩu', `Đổi mật khẩu cho nhân viên ID ${id}`);
    addToast('🔑 Đã đặt lại mật khẩu thành công!', 'success');
  }, [addAuditLog, addToast]);

  const toggleAttendance = useCallback((id) => {
    const nowTime = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setStaffAccounts(prev => prev.map(s => {
      if (s.id !== id) return s;
      const nextIn = !s.checkedIn;
      return {
        ...s,
        checkedIn: nextIn,
        checkInTime: nextIn ? nowTime : null,
        totalHours: nextIn ? s.totalHours : s.totalHours + 4,
      };
    }));
    addToast('⏰ Đã cập nhật chấm công nhân viên!', 'success');
  }, [addToast]);

  // Kho nguyên liệu, nhà cung cấp & đơn đặt hàng
  const addIngredient = useCallback((ing) => {
    const created = {
      id: `NL${String(ingredients.length + 1).padStart(2, '0')}`,
      stock: 0,
      min: 5,
      unit: 'kg',
      costPerUnit: 0,
      expiryDate: '',
      outOfStock: false,
      ...ing,
    };
    setIngredients(prev => [...prev, created]);
    addAuditLog('Thêm nguyên liệu', `${created.name} (${created.unit})`);
    addToast(`✅ Đã thêm nguyên liệu "${created.name}"!`, 'success');
    return created;
  }, [ingredients.length, setIngredients, addAuditLog, addToast]);

  const adjustIngredientStock = useCallback((id, type, qty, reason = '') => {
    const numQty = Number(qty) || 0;
    const ing = ingredients.find(i => i.id === id);
    if (!ing || numQty < 0) return false;
    let nextStock = ing.stock;
    if (type === 'in') nextStock = Number((ing.stock + numQty).toFixed(2));
    else if (type === 'out' || type === 'waste') nextStock = Math.max(0, Number((ing.stock - numQty).toFixed(2)));
    else if (type === 'audit') nextStock = Number(numQty.toFixed(2));

    setIngredients(prev => prev.map(i => (
      i.id === id ? { ...i, stock: nextStock, outOfStock: nextStock <= 0 } : i
    )));
    setStockMovements(prev => [{
      id: createId(),
      ingredientId: id,
      ingredientName: ing.name,
      type,
      qty: numQty,
      unit: ing.unit,
      reason: reason || (type === 'in' ? 'Nhập kho' : type === 'waste' ? 'Hao hụt' : type === 'audit' ? 'Kiểm kho' : 'Xuất kho'),
      createdAt: new Date().toISOString(),
    }, ...prev].slice(0, 200));
    addAuditLog(`Kho: ${type}`, `${ing.name}: ${ing.stock} -> ${nextStock} ${ing.unit} (${reason})`);
    addToast(`📦 Đã cập nhật tồn kho ${ing.name}: ${nextStock} ${ing.unit}`, 'success');
    return true;
  }, [ingredients, setIngredients, setStockMovements, addAuditLog, addToast]);

  const restockIngredient = useCallback((id, addQty) => {
    adjustIngredientStock(id, 'in', Number(addQty), 'Nhập kho bổ sung');
  }, [adjustIngredientStock]);

  const addSupplier = useCallback((sup) => {
    const created = { id: `SUP-${Date.now().toString().slice(-5)}`, ...sup };
    setSuppliers(prev => [created, ...prev]);
    addToast(`✅ Đã thêm nhà cung cấp "${created.name}"!`, 'success');
    return created;
  }, [setSuppliers, addToast]);

  const createPurchaseOrder = useCallback((po) => {
    const created = {
      id: `PO-${Date.now().toString().slice(-5)}`,
      status: 'pending', // pending | received
      createdAt: new Date().toISOString(),
      ...po,
    };
    setPurchaseOrders(prev => [created, ...prev]);
    addAuditLog('Tạo đơn đặt hàng NCC', `${created.id} · ${created.ingredientName} x${created.qty}`);
    addToast(`📋 Đã tạo đơn đặt hàng ${created.id}!`, 'success');
    return created;
  }, [setPurchaseOrders, addAuditLog, addToast]);

  const receivePurchaseOrder = useCallback((poId) => {
    const po = purchaseOrders.find(p => p.id === poId);
    if (!po || po.status === 'received') return false;
    adjustIngredientStock(po.ingredientId, 'in', po.qty, `Nhận hàng từ đơn ${po.id}`);
    setPurchaseOrders(prev => prev.map(p => (p.id === poId ? { ...p, status: 'received', receivedAt: new Date().toISOString() } : p)));
    return true;
  }, [purchaseOrders, adjustIngredientStock, setPurchaseOrders]);

  const updatePromotion = useCallback((id, patch) => {
    setPromotions(prev => prev.map(p => (p.id === id ? { ...p, ...patch } : p)));
    addToast('✅ Đã cập nhật chương trình khuyến mãi!', 'success');
  }, [setPromotions, addToast]);

  const updateMemberProfile = useCallback((phone, patch) => {
    setMembersList(prev => prev.map(m => (m.phone === phone ? { ...m, ...patch } : m)));
    addToast('✅ Đã cập nhật thông tin thành viên!', 'success');
  }, [setMembersList, addToast]);

  const redeemMemberPoints = useCallback((phone, pointsCost, rewardLabel) => {
    const member = membersList.find(m => m.phone === phone);
    const cost = Math.max(1, Number(pointsCost) || 0);
    if (!member || member.points < cost) {
      addToast('❌ Điểm thành viên không đủ để đổi quà!', 'error');
      return false;
    }
    const nowStr = new Date().toLocaleDateString('vi-VN');
    setMembersList(prev => prev.map(m => (
      m.phone === phone
        ? { ...m, points: m.points - cost, history: [{ date: nowStr, action: `Đổi quà: ${rewardLabel}`, points: `-${cost} điểm` }, ...(m.history || [])] }
        : m
    )));
    addToast(`🎁 Đã đổi "${rewardLabel}" (-${cost} điểm) cho ${member.name}!`, 'success');
    return true;
  }, [membersList, setMembersList, addToast]);

  const issueBirthdayVoucher = useCallback((phone) => {
    const member = membersList.find(m => m.phone === phone);
    if (!member) return null;
    const code = `BDAY-${String(phone).slice(-4)}`;
    const expiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    addPromotion({
      code,
      label: `Voucher sinh nhật ${member.name} (-15%)`,
      type: 'percent',
      value: 15,
      minOrder: 0,
      maxUses: 1,
      usedCount: 0,
      expiry,
      memberTiers: [member.tier],
    });
    return code;
  }, [membersList, addPromotion]);

  const deleteMemberData = useCallback((phone) => {
    setMembersList(prev => prev.filter(m => m.phone !== phone));
    addAuditLog('Xóa dữ liệu cá nhân thành viên', `Xóa hồ sơ SĐT ${phone} theo yêu cầu khách`);
    addToast(`🗑️ Đã xóa dữ liệu cá nhân của SĐT ${phone}.`, 'info');
  }, [setMembersList, addAuditLog, addToast]);

  const updateRecipe = useCallback((itemId, ingredientId, qty) => {
    setMenuRecipes(prev => ({
      ...prev,
      [itemId]: [{ ingredientId, qty: Number(qty) || 0 }],
    }));
    addToast('📝 Đã cập nhật định mức nguyên liệu!', 'success');
  }, [addToast]);

  // CRM gửi tin nhắn khuyến mãi
  const sendPromoCampaign = useCallback((targetCount, message) => {
    addAuditLog('Chiến dịch CRM', `Gửi tin nhắn KM tới ${targetCount} thành viên: "${message.slice(0, 40)}..."`);
    addToast(`📨 Đã gửi tin nhắn khuyến mãi Zalo/SMS tới ${targetCount} thành viên!`, 'success');
  }, [addAuditLog, addToast]);

  const storeSnapshot = useMemo(() => ({
    schemaVersion: STORE_VERSION,
    updatedAt: new Date().toISOString(),
    state: {
      menuItems,
      tables,
      tableSessions,
      orders,
      orderItems,
      kitchenOrders,
      invoices,
      payments,
      reservations: bookings,
      bookings,
      serviceRequests,
      shifts,
      shiftState,
      shiftHistory,
      cashMovements,
      optionGroups,
    addOptionGroup,
    updateOptionGroup,
    deleteOptionGroup,
    priceHistory,
    bulkImportMenuItems,
    rotateTableQrToken,
    suppliers,
    addSupplier,
    purchaseOrders,
    createPurchaseOrder,
    receivePurchaseOrder,
    stockMovements,
    addIngredient,
    adjustIngredientStock,
    updatePromotion,
    updateMemberProfile,
    redeemMemberPoints,
    issueBirthdayVoucher,
    deleteMemberData,
    promotions,
      staff: staffAccounts,
      auditLogs,
      settings,
    },
  }), [
    menuItems, tables, tableSessions, orders, orderItems, kitchenOrders, invoices, payments,
    bookings, serviceRequests, shifts, shiftState, shiftHistory, cashMovements, promotions,
    staffAccounts, auditLogs, settings,
  ]);

  useEffect(() => {
    try {
      const snapshotKey = `${STORAGE_PREFIX}snapshot`;
      if (!window.localStorage.getItem(snapshotKey)) {
        window.localStorage.setItem(snapshotKey, JSON.stringify(storeSnapshot));
      }
    } catch (error) {
      console.warn('Could not persist the complete POS store snapshot.', error);
    }
  }, [storeSnapshot]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_VERSION_KEY, String(STORE_VERSION));
    } catch (error) {
      console.warn('Could not update POS store version metadata.', error);
    }
  }, []);

  useEffect(() => {
    configureRestaurantApi({
      getMenu: async () => menuItems,
      getTables: async () => tables,
      getOrders: async () => orders,
      createOrder: async options => submitOrder(options),
      updateOrderItemStatus: async (...args) => updateOrderItemStatus(...args),
      openTable: async (...args) => openTable(...args),
      closeTable: async (...args) => closeTable(...args),
      checkoutTable: async (...args) => checkoutTable(...args),
    });
  }, [menuItems, tables, orders, submitOrder, updateOrderItemStatus, openTable, closeTable, checkoutTable]);

  const value = {
    tables,
    setTables,
    bookings,
    reservations,
    kitchenOrders,
    orders,
    orderItems,
    tableSessions,
    activeTableSession,
    payments,
    serviceRequests,
    cashMovements,
    settings,
    updateSettings,
    loadSampleData,
    kitchenHistory,
    toasts,
    addToast,
    dismissToast,
    activeTable,
    setActiveTable,
    cart,
    addToCart,
    updateCartItem,
    refreshCartPrice,
    clearCart,
    submitOrder,
    openTable,
    closeTable,
    markTableClean,
    toggleTableLock,
    validateTableAccess,
    enterTableByOpenCode,
    approveOrder,
    rejectOrder,
    updateOrderItemStatus,
    startCooking,
    completeOrder,
    markServed,
    returnKitchenItem,
    cancelCustomerOrderItem,
    requestAttention,
    acknowledgeServiceRequest,
    completeServiceRequest,
    clearAttention,
    checkoutTable,
    requestPaymentVerification,
    paymentClaims,
    splitPayments,
    setSessionSplitPlan,
    markSplitPartPaid,
    tableInvoiceInfos,
    setTableInvoiceInfo,
    tableMemberPhones,
    setTableMemberPhone,
    tableGroupMembers,
    joinTableGroup,
    spinRecords,
    spinForSession,
    restockAlerts,
    subscribeRestockAlert,
    addItemToTable,
    removeItemFromTable,
    editTableOrderItem,
    cancelSentTableItem,
    resendTableItemToKitchen,
    createChannelOrder,
    splitTableItems,
    joinTablesForGroup,
    openCashDrawer,
    acceptOrder,
    toggleOrderUrgent,
    updateBatchItemsStatus,
    restoreKitchenOrderSnapshot,
    kitchenChangeSlips,
    acknowledgeKitchenChangeSlip,
    toggleIngredientOutOfStock,
    addCashMovement,
    updateShiftOpeningCash,
    addBooking,
    createBooking,
    updateBooking,
    confirmBookingDeposit,
    settleBookingDeposit,
    markBookingNoShow,
    dispatchBookingPreOrders,
    isTableAvailable,
    bookingConfig,
    bookingHolds,
    acquireBookingHold,
    releaseBookingHold,
    blockedSlots,
    addBlockedSlot,
    removeBlockedSlot,
    emergencyCloseAndCancel,
    bookingWaitlist,
    addWaitlistEntry,
    notifyWaitlistEntry,
    updateWaitlistStatus,
    customerProfiles,
    updateCustomerProfile,
    bookingNotifications,
    respondBookingNotification,
    clientTabId,
    todayStats,
    menuItems,
    setMenuItems,
    toggleSoldOut,
    autoPrintKOT,
    setAutoPrintKOT,
    restaurantInfo,
    updateRestaurantInfo,
    transferTable,
    mergeTables,
    customerPrefs,
    setCustomerLang,
    toggleCustomerDarkMode,
    toggleCustomerLargeText,
    wonVouchers,
    addWonVoucher,
    appliedDiscount,
    setAppliedDiscount,
    membersList,
    activeMember,
    setActiveMember,
    lookupMember,
    registerMember,
    privateReviews,
    submitPrivateReview,
    takeawayOrders,
    // Admin & Cashier additions
    currentStaff,
    setCurrentStaff,
    managerPin,
    verifyManagerPin,
    staffAccounts,
    addStaffAccount,
    resetStaffPassword,
    toggleAttendance,
    auditLogs,
    addAuditLog,
    optionGroups,
    addOptionGroup,
    updateOptionGroup,
    deleteOptionGroup,
    priceHistory,
    bulkImportMenuItems,
    rotateTableQrToken,
    suppliers,
    addSupplier,
    purchaseOrders,
    createPurchaseOrder,
    receivePurchaseOrder,
    stockMovements,
    addIngredient,
    adjustIngredientStock,
    updatePromotion,
    updateMemberProfile,
    redeemMemberPoints,
    issueBirthdayVoucher,
    deleteMemberData,
    promotions,
    addPromotion,
    togglePromotion,
    deletePromotion,
    invoices: sortedInvoices,
    refundInvoice,
    shiftState,
    shiftHistory,
    shifts,
    openShift,
    closeShift,
    ingredients,
    menuRecipes,
    restockIngredient,
    updateRecipe,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    approveBooking,
    cancelBooking,
    checkInBooking,
    addTable,
    updateTableInfo,
    deleteTable,
    reorderTables,
    sendPromoCampaign,
  };

  return (
    <RestaurantContext.Provider value={value}>
      {children}
    </RestaurantContext.Provider>
  );
};
