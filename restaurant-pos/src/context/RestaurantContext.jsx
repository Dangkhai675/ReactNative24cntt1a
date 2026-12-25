import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  RESTAURANT_INFO, LOYALTY_MEMBERS, roundToNearestThousand, getLocalDateKey,
} from '../data/mockData';
import { createSeedData } from '../data/seed';
import { configureRestaurantApi } from '../services/api';
import { createSequentialId, selectRevenueByPaymentMethod } from '../utils/restaurantSelectors';

const RestaurantContext = createContext(null);
const STORAGE_PREFIX = 'restaurant-pos:store:v2:';
const LEGACY_STORAGE_PREFIX = 'restaurant-pos:v1:';
const STORE_VERSION_KEY = 'restaurant-pos:store:version';
const STORE_VERSION = 2;
const INITIAL_SEED = import.meta.env.DEV ? createSeedData() : null;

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

    window.addEventListener('storage', handleStorage);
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
  });
  const [kitchenHistory, setKitchenHistory] = usePersistedState('kitchenHistory', []);
  const [toasts, setToasts] = useState([]);
  const [activeTable, setActiveTable] = useState(5);
  const [storedCart, setStoredCart] = usePersistedState('cart', []);
  const [menuItems, setMenuItems] = usePersistedState('menuItems', INITIAL_SEED?.menuItems || []);
  const [autoPrintKOT, setAutoPrintKOT] = useState(false);
  const activeTableSession = tableSessions.find(session => (
    session.tableId === activeTable && session.status === 'open'
  )) || null;
  const cartKey = `${activeTable}:${activeTableSession?.id || 'unopened'}`;
  const cart = Array.isArray(storedCart) ? storedCart : storedCart[cartKey] || [];
  const setCart = useCallback(updater => {
    setStoredCart(previous => {
      const currentCart = Array.isArray(previous) ? previous : previous[cartKey] || [];
      const nextCart = typeof updater === 'function' ? updater(currentCart) : updater;
      return { ...(Array.isArray(previous) ? {} : previous), [cartKey]: nextCart };
    });
  }, [cartKey, setStoredCart]);
  const reservations = bookings;

  useEffect(() => {
    const activeTables = tables.filter(table => (
      ['open', 'occupied', 'attention'].includes(table.status)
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
  const [wonVouchers, setWonVouchers] = useState([
    { id: 'VCH-WELCOME', code: 'VIP20', label: 'Giảm 20% VIP', type: 'discount', value: 20, wonAt: new Date(Date.now() - 86400000), used: false },
  ]);
  const [appliedDiscount, setAppliedDiscount] = useState(null); // { code, label, type, value }
  const [membersList, setMembersList] = useState(
    LOYALTY_MEMBERS.map(m => ({
      ...m,
      history: [
        { date: '10/12/2026', action: 'Thanh toán Bàn 04', points: '+120 điểm' },
        { date: '02/12/2026', action: 'Đặt bàn VIP sinh nhật', points: '+250 điểm' },
      ],
    }))
  );
  const [activeMember, setActiveMember] = useState(null);
  const [privateReviews, setPrivateReviews] = useState([]);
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

  // Báo hết món (86 / Sold-out)
  const toggleSoldOut = useCallback((itemId) => {
    setMenuItems(prev => prev.map(it => {
      if (it.id === itemId) {
        const nextAvailable = it.available === false ? true : false;
        return { ...it, available: nextAvailable };
      }
      return it;
    }));
  }, []);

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
    const table = tables.find(item => item.id === Number(tableId));
    const session = tableSessions.find(item => (
      item.tableId === Number(tableId) && item.status === 'open' && item.id === table?.tableSessionId
    ));
    if (!session || new Date(session.expiresAt).getTime() <= Date.now() || session.openCode !== String(code).trim()) return false;
    setActiveTable(table.id);
    return true;
  }, [tables, tableSessions]);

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
    addToast('Đã nạp lại dữ liệu mẫu nhất quán.', 'success');
  }, [
    setTables, setBookings, setKitchenOrders, setOrders, setOrderItems, setTableSessions,
    setMenuItems, setInvoices, setPayments, setServiceRequests, setCashMovements,
    setPromotions, setStaffAccounts, setAuditLogs, setSettings, setShiftHistory, setShiftState,
    setStoredCart, setTakeawayOrders, setKitchenHistory, addToast,
  ]);

  // Cart management (for QR customer)
  const addToCart = useCallback((item) => {
    const maxQuantity = Math.max(1, Number(settings.maxItemQuantity) || 20);
    setCart(prev => {
      const key = `${item.itemId}-${item.size}-${JSON.stringify(item.toppings)}`;
      const existing = prev.find(c => c.key === key);
      const otherQuantity = prev
        .filter(cartItem => cartItem.itemId === item.itemId && cartItem.key !== key)
        .reduce((sum, cartItem) => sum + Number(cartItem.quantity || 0), 0);
      const maxForVariant = Math.max(0, maxQuantity - otherQuantity);
      if (existing) {
        if (existing.quantity + item.quantity > maxForVariant) {
          addToast(`Mỗi món chỉ được gọi tối đa ${maxQuantity} phần.`, 'warning');
        }
        return prev.map(c => c.key === key
          ? { ...c, quantity: Math.min(maxForVariant, c.quantity + item.quantity) }
          : c);
      }
      if (maxForVariant === 0) {
        addToast(`Mỗi món chỉ được gọi tối đa ${maxQuantity} phần.`, 'warning');
        return prev;
      }
      return [...prev, { ...item, quantity: Math.min(maxForVariant, item.quantity), key, cartId: createId() }];
    });
  }, [settings.maxItemQuantity, setCart, addToast]);

  const updateCartItem = useCallback((cartId, quantity) => {
    const maxQuantity = Math.max(1, Number(settings.maxItemQuantity) || 20);
    if (quantity <= 0) {
      setCart(prev => prev.filter(c => c.cartId !== cartId));
    } else {
      setCart(prev => {
        const target = prev.find(item => item.cartId === cartId);
        if (!target) return prev;
        const otherQuantity = prev
          .filter(item => item.itemId === target.itemId && item.cartId !== cartId)
          .reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        const allowed = Math.max(1, maxQuantity - otherQuantity);
        return prev.map(item => item.cartId === cartId
          ? { ...item, quantity: Math.min(quantity, allowed) }
          : item);
      });
    }
  }, [setCart, settings.maxItemQuantity]);

  const refreshCartPrice = useCallback(cartId => {
    setCart(previous => previous.map(item => {
      if (item.cartId !== cartId) return item;
      const currentItem = menuItems.find(menuItem => menuItem.id === item.itemId);
      if (!currentItem) return item;
      const toppingTotal = (item.toppings || []).reduce((sum, topping) => sum + Number(topping.price || 0), 0);
      return { ...item, basePrice: currentItem.price, price: currentItem.price + toppingTotal };
    }));
  }, [setCart, menuItems]);

  const clearCart = useCallback(() => setCart([]), [setCart]);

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
    // Tự động trừ kho nguyên liệu theo định mức món
    setIngredients(prevIng => {
      const next = prevIng.map(ing => ({ ...ing }));
      cart.forEach(c => {
        const recipe = menuRecipes[c.itemId] || [];
        recipe.forEach(r => {
          const target = next.find(x => x.id === r.ingredientId);
          if (target) {
            target.stock = Math.max(0, Number((target.stock - r.qty * c.quantity).toFixed(2)));
          }
        });
      });
      return next;
    });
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

  // Kitchen actions
  const startCooking = useCallback((orderId) => {
    const startedAt = new Date().toISOString();
    setKitchenOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'cooking',
          startedAt: o.startedAt || startedAt,
          items: o.items.map(i => i.status === 'cancelled' ? i : { ...i, status: 'cooking' }),
        };
      }
      return o;
    }));
    setOrders(prev => prev.map(order => order.id === orderId
      ? { ...order, status: 'cooking', startedAt: order.startedAt || startedAt, items: order.items.map(item => item.status === 'cancelled' ? item : { ...item, status: 'cooking' }) }
      : order));
    setOrderItems(prev => prev.map(item => item.orderId === orderId && item.status !== 'cancelled'
      ? { ...item, status: 'cooking' }
      : item));
    // Update table order status
    const order = kitchenOrders.find(o => o.id === orderId);
    if (order) {
      const activeItems = order.items.filter(i => i.status !== 'cancelled');
      setTables(prev => prev.map(t => {
        if (t.id === order.tableId) {
          return {
            ...t,
            currentOrder: t.currentOrder.map(oi =>
              activeItems.some(item => matchesKitchenItem(oi, item)) && oi.status === 'pending'
                ? { ...oi, status: 'cooking' } : oi
            ),
          };
        }
        return t;
      }));
    }
    addToast(`👨‍🍳 Bắt đầu chế biến phiếu ${orderId}`, 'info');
  }, [kitchenOrders, addToast, setOrders, setOrderItems]);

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
    setKitchenHistory(prev => [{
      id: order.id,
      tableName: order.tableName,
      startedAt: order.startedAt || order.createdAt,
      completedAt,
    }, ...prev].slice(0, 100));
    addToast(`🔔 Phiếu ${orderId} hoàn thành! Phục vụ bưng món.`, 'success');
  }, [kitchenOrders, addToast, setOrders, setOrderItems]);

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

  // POS table management
  const requestAttention = useCallback((tableId, type) => {
    setTables(prev => prev.map(t =>
      t.id === tableId ? { ...t, status: 'attention', attentionType: type } : t
    ));
    const request = {
      id: createId(),
      tableId,
      type,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setServiceRequests(previous => [request, ...previous]);
    if (type === 'waiter') addToast(`🙋 Bàn ${tableId} gọi phục vụ!`, 'warning');
    if (type === 'payment') addToast(`💳 Bàn ${tableId} yêu cầu thanh toán!`, 'warning');
  }, [setTables, setServiceRequests, addToast]);

  const clearAttention = useCallback((tableId) => {
    setTables(prev => prev.map(t =>
      t.id === tableId ? { ...t, status: 'occupied', attentionType: null } : t
    ));
  }, [setTables]);

  const checkoutTable = useCallback((tableId, discount = 0, paymentMethod = 'cash', promoCode = '') => {
    const table = tables.find(t => t.id === tableId);
    if (!table) return;
    const subtotal = table.totalAmount;
    const discountAmount = Math.round(subtotal * (discount / 100));
    const discountedSubtotal = subtotal - discountAmount;
    const serviceFee = Math.round(discountedSubtotal * (Number(settings.serviceFeePercent) || 0) / 100);
    const vat = Math.round((discountedSubtotal + serviceFee) * (Number(settings.vatRate) || 0) / 100);
    const totalBeforeRounding = discountedSubtotal + serviceFee + vat;
    const total = roundToNearestThousand(totalBeforeRounding, settings.roundingUnit);
    const roundingAdjustment = total - totalBeforeRounding;
    const now = new Date();
    const session = tableSessions.find(item => item.tableId === tableId && item.status === 'open');

    const newInvoice = {
      id: createSequentialId('invoice', invoices, now),
      tableSessionId: session?.id || table.tableSessionId || null,
      tableName: table.name,
      cashierName: currentStaff?.name || 'Thu ngân',
      items: table.currentOrder.filter(it => it.status !== 'cancelled').map(it => ({ ...it })),
      subtotal,
      discountPercent: discount,
      discountCode: promoCode || (discount > 0 ? `GIAM${discount}` : ''),
      discountAmount,
      serviceFeePercent: Number(settings.serviceFeePercent) || 0,
      serviceFee,
      vat,
      roundingAdjustment,
      total,
      paymentMethod,
      status: 'paid',
      refundReason: '',
      createdAt: now.toISOString(),
    };
    setInvoices(prev => [newInvoice, ...prev]);
    setPayments(previous => [{
      id: createId(),
      invoiceId: newInvoice.id,
      amount: total,
      method: paymentMethod,
      status: 'paid',
      paidAt: now.toISOString(),
    }, ...previous]);
    if (paymentMethod === 'cash') {
      setCashMovements(previous => [{
        id: createId(),
        type: 'sale',
        amount: total,
        invoiceId: newInvoice.id,
        createdAt: now.toISOString(),
      }, ...previous]);
    }
    setTableSessions(previous => previous.map(item => (
      item.tableId === tableId && item.status === 'open'
        ? { ...item, status: 'closed', closedAt: now.toISOString(), token: null }
        : item
    )));

    setStaffAccounts(prev => prev.map(s =>
      s.name === (currentStaff?.name || '') ? { ...s, revenueGenerated: (s.revenueGenerated || 0) + total } : s
    ));

    addAuditLog('Thanh toán hóa đơn', `${newInvoice.id} (${table.name}) · ${new Intl.NumberFormat('vi-VN').format(total)}đ qua ${paymentMethod}`);

    setTables(prev => prev.map(t =>
      t.id === tableId ? {
        ...t,
        status: 'cleaning',
        currentOrder: [],
        totalAmount: 0,
        tableSessionId: null,
        attentionType: null,
      } : t
    ));

    addToast(`💰 Thanh toán ${table.name} (${newInvoice.id}) thành công! ${new Intl.NumberFormat('vi-VN').format(total)}đ`, 'success', 5000);
    return { subtotal, discountAmount, serviceFee, vat, roundingAdjustment, total, paymentMethod, invoice: newInvoice };
  }, [tables, invoices, tableSessions, currentStaff, settings, addAuditLog, addToast, setInvoices, setPayments, setCashMovements, setTableSessions, setStaffAccounts, setTables]);

  const addItemToTable = useCallback((tableId, item) => {
    setTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;
      const newOrder = [...t.currentOrder, { ...item, status: 'pending' }];
      const total = newOrder.reduce((sum, oi) => {
        if (oi.status === 'cancelled') return sum;
        const toppingCost = (oi.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
        return sum + (oi.price + toppingCost) * oi.quantity;
      }, 0);
      return { ...t, currentOrder: newOrder, totalAmount: total };
    }));
  }, []);

  const removeItemFromTable = useCallback((tableId, index) => {
    setTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;
      const newOrder = t.currentOrder.filter((_, i) => i !== index);
      const total = newOrder.reduce((sum, oi) => {
        if (oi.status === 'cancelled') return sum;
        const toppingCost = (oi.toppings || []).reduce((s, tp) => s + (tp.price || 0), 0);
        return sum + (oi.price + toppingCost) * oi.quantity;
      }, 0);
      return { ...t, currentOrder: newOrder, totalAmount: total };
    }));
  }, []);

  const addBooking = useCallback((booking) => {
    const code = createSequentialId('booking', bookings);
    const newBooking = { ...booking, id: code, code, status: 'confirmed', createdAt: new Date().toISOString() };
    setBookings(prev => [...prev, newBooking]);
    if (booking.tableId) {
      setTables(prev => prev.map(t =>
        t.id === booking.tableId ? {
          ...t, status: 'reserved',
          reservedBy: booking.name,
          reservedTime: booking.time,
          reservedGuests: booking.adults + booking.children,
        } : t
      ));
    }
    addToast(`📅 Đặt bàn thành công! Mã: ${code}`, 'success', 6000);
    return newBooking;
  }, [bookings, addToast]);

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

  // Lưu voucher quay trúng từ SpinWheel
  const addWonVoucher = useCallback((prize) => {
    if (!prize || prize.type === 'nothing') return null;
    const code = prize.type === 'discount'
      ? `SPIN${prize.value}`
      : prize.type === 'voucher'
      ? `GIFT50K`
      : `FREEDESSERT`;
    const newVch = {
      id: `VCH-${Date.now()}`,
      code,
      label: prize.label,
      type: prize.type,
      value: prize.value,
      wonAt: new Date(),
      used: false,
    };
    setWonVouchers(prev => [newVch, ...prev]);
    return newVch;
  }, []);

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
        addAuditLog('Đổi giá món', `"${it.name}": ${it.price}đ -> ${patch.price}đ`);
      } else {
        addAuditLog('Cập nhật món', `Chỉnh sửa thông tin "${it.name}"`);
      }
      return { ...it, ...patch };
    }));
    addToast('✅ Đã cập nhật thông tin món ăn!', 'success');
  }, [addAuditLog, addToast]);

  const deleteMenuItem = useCallback((id) => {
    const target = menuItems.find(it => it.id === id);
    setMenuItems(prev => prev.filter(it => it.id !== id));
    if (target) {
      addAuditLog('Xóa món thực đơn', `Xóa món "${target.name}"`);
      addToast(`🗑️ Đã xóa món "${target.name}"`, 'info');
    }
  }, [menuItems, addAuditLog, addToast]);

  // Quản lý đặt bàn
  const approveBooking = useCallback((bookingId) => {
    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'confirmed' } : b));
    addAuditLog('Duyệt đặt bàn', `Xác nhận lịch đặt bàn ${bookingId}`);
    addToast('✅ Đã duyệt lịch đặt bàn!', 'success');
  }, [addAuditLog, addToast]);

  const cancelBooking = useCallback((bookingId, depositAction = 'refund') => {
    setBookings(prev => prev.map(b =>
      b.id === bookingId ? { ...b, status: 'cancelled', depositAction } : b
    ));
    const bk = bookings.find(b => b.id === bookingId);
    if (bk?.tableId) {
      setTables(prev => prev.map(t => t.id === bk.tableId && t.status === 'reserved' ? { ...t, status: 'available', reservedBy: null, reservedTime: null } : t));
    }
    addAuditLog('Hủy đặt bàn', `Hủy ${bookingId} · Cọc: ${depositAction === 'refund' ? 'Hoàn cọc' : 'Giữ cọc'}`);
    addToast(`❌ Đã hủy đặt bàn (${depositAction === 'refund' ? 'Đã hoàn cọc' : 'Giữ tiền cọc'})`, 'info');
  }, [bookings, addAuditLog, addToast]);

  const checkInBooking = useCallback((codeOrId, fallbackTableId) => {
    const clean = (codeOrId || '').trim().toUpperCase();
    const bk = bookings.find(b =>
      b.id.toUpperCase() === clean || (b.code && b.code.toUpperCase() === clean)
    );
    if (!bk) {
      addToast('❌ Không tìm thấy mã đặt bàn khớp!', 'error');
      return null;
    }
    const targetTableId = bk.tableId || Number(fallbackTableId) || 1;
    const session = {
      id: createId(),
      tableId: targetTableId,
      guestCount: Number(bk.adults || 0) + Number(bk.children || 0) || 1,
      openedAt: new Date().toISOString(),
      openCode: String(Math.floor(1000 + Math.random() * 9000)),
      token: createId(),
      expiresAt: new Date(Date.now() + Math.max(1, Number(settings.qrTokenTtlHours) || 12) * 3600000).toISOString(),
      status: 'open',
    };
    setTableSessions(previous => [...previous, session]);
    setBookings(prev => prev.map(b => b.id === bk.id ? { ...b, status: 'checked_in', tableId: targetTableId } : b));
    setTables(prev => prev.map(t =>
      t.id === targetTableId ? {
        ...t,
        status: 'occupied',
        seatTime: new Date(),
        tableSessionId: session.id,
        guestCount: session.guestCount,
        reservedBy: bk.name,
        reservedTime: bk.time,
      } : t
    ));
    addAuditLog('Check-in đặt bàn', `Khách ${bk.name} (${bk.code}) nhận Bàn ${targetTableId}`);
    addToast(`🎉 Check-in thành công khách ${bk.name} vào Bàn ${targetTableId}!`, 'success');
    return bk;
  }, [bookings, settings.qrTokenTtlHours, setTableSessions, setBookings, setTables, addAuditLog, addToast]);

  // Hoàn tiền / Hủy hóa đơn (yêu cầu lý do)
  const refundInvoice = useCallback((invoiceId, reason) => {
    const inv = invoices.find(i => i.id === invoiceId);
    if (!inv || inv.status === 'refunded') return;
    setInvoices(prev => prev.map(i =>
      i.id === invoiceId ? { ...i, status: 'refunded', refundReason: reason, refundedAt: new Date() } : i
    ));
    setPayments(prev => prev.map(payment => payment.invoiceId === invoiceId
      ? { ...payment, status: 'refunded', refundedAt: new Date().toISOString() }
      : payment));
    addAuditLog('Hủy / Hoàn tiền hóa đơn', `${invoiceId} (${inv.tableName}) - ${inv.total}đ · Lý do: ${reason}`);
    addToast(`↩️ Đã hủy & hoàn tiền hóa đơn ${invoiceId}`, 'warning');
  }, [invoices, setInvoices, setPayments, addAuditLog, addToast]);

  // Kết ca thu ngân
  const openShift = useCallback((openingCash, cashierName) => {
    const next = {
      shiftId: `CA-${Date.now().toString().slice(-4)}`,
      cashierName: cashierName || currentStaff?.name || 'Thu ngân',
      openingCash: Number(openingCash) || 0,
      openedAt: new Date(),
      status: 'open',
    };
    setShiftState(next);
    addAuditLog('Mở ca thu ngân', `${next.shiftId} · Tiền đầu ca: ${next.openingCash}đ`);
    addToast('✅ Đã mở ca thu ngân mới!', 'success');
  }, [currentStaff, addAuditLog, addToast]);

  const closeShift = useCallback(({ countedCash, note = '' }) => {
    const shiftOpenedAt = new Date(shiftState.openedAt || 0).getTime();
    const paidInvoices = invoices.filter(i =>
      i.status === 'paid' && new Date(i.createdAt).getTime() >= shiftOpenedAt
    );
    const sales = selectRevenueByPaymentMethod(paidInvoices, payments);
    const cashSales = sales.cash;
    const transferSales = sales.transfer;
    const cardSales = sales.card;
    const expectedCash = shiftState.openingCash + cashSales;
    const diff = Number(countedCash) - expectedCash;

    const record = {
      ...shiftState,
      closedAt: new Date(),
      cashSales,
      transferSales,
      cardSales,
      expectedCash,
      countedCash: Number(countedCash),
      diff,
      note,
      invoiceCount: paidInvoices.length,
    };
    setShiftHistory(prev => [record, ...prev]);
    setShiftState(prev => ({ ...prev, status: 'closed' }));
    addAuditLog('Chốt ca thu ngân', `${shiftState.shiftId} · Thực đếm: ${countedCash}đ · Chênh lệch: ${diff}đ`);
    addToast('🧾 Đã chốt ca thu ngân & lưu biên bản đối soát!', 'success');
    return record;
  }, [invoices, payments, shiftState, addAuditLog, addToast]);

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

  // Kho nguyên liệu
  const restockIngredient = useCallback((id, addQty) => {
    setIngredients(prev => prev.map(ing =>
      ing.id === id ? { ...ing, stock: Number((ing.stock + Number(addQty)).toFixed(2)) } : ing
    ));
    addAuditLog('Nhập kho', `Nhập thêm +${addQty} cho nguyên liệu ${id}`);
    addToast('📦 Đã nhập kho bổ sung!', 'success');
  }, [addAuditLog, addToast]);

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
    requestAttention,
    clearAttention,
    checkoutTable,
    addItemToTable,
    removeItemFromTable,
    addBooking,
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
