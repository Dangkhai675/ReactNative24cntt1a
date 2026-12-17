import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  INITIAL_TABLES, INITIAL_BOOKINGS, INITIAL_KITCHEN_ORDERS, MENU_ITEMS,
  RESTAURANT_INFO, LOYALTY_MEMBERS, roundToNearestThousand, getLocalDateKey,
} from '../data/mockData';

const RestaurantContext = createContext(null);
const STORAGE_PREFIX = 'restaurant-pos:v1:';

const readStoredValue = (key, initialValue) => {
  const fallback = typeof initialValue === 'function' ? initialValue() : initialValue;
  if (typeof window === 'undefined') return fallback;

  try {
    const stored = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!stored) return fallback;
    const value = JSON.parse(stored);
    if (Array.isArray(fallback) && !Array.isArray(value)) return fallback;
    if (fallback && typeof fallback === 'object' && (!value || typeof value !== 'object' || Array.isArray(value))) return fallback;
    return value;
  } catch (error) {
    console.warn(`Could not load persisted POS data for "${key}".`, error);
    return fallback;
  }
};

const usePersistedState = (key, initialValue) => {
  const [value, setValue] = useState(() => readStoredValue(key, initialValue));
  const storageKey = `${STORAGE_PREFIX}${key}`;
  const fallbackRef = useRef(typeof initialValue === 'function' ? initialValue() : initialValue);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(value);
      if (window.localStorage.getItem(storageKey) !== serialized) {
        window.localStorage.setItem(storageKey, serialized);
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
        if (Array.isArray(fallback) && !Array.isArray(nextValue)) return;
        if (fallback && typeof fallback === 'object'
          && (!nextValue || typeof nextValue !== 'object' || Array.isArray(nextValue))) return;
        setValue(current => JSON.stringify(current) === event.newValue ? current : nextValue);
      } catch (error) {
        console.warn(`Could not sync persisted POS data for "${key}".`, error);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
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
  const [tables, setTables] = usePersistedState('tables', INITIAL_TABLES);
  const [bookings, setBookings] = usePersistedState('bookings', INITIAL_BOOKINGS);
  const [kitchenOrders, setKitchenOrders] = usePersistedState('kitchenOrders', INITIAL_KITCHEN_ORDERS);
  const [kitchenHistory, setKitchenHistory] = usePersistedState('kitchenHistory', []);
  const [toasts, setToasts] = useState([]);
  const [activeTable, setActiveTable] = useState(5); // default QR table = 5
  const [cart, setCart] = usePersistedState('cart', []); // customer cart
  const [menuItems, setMenuItems] = usePersistedState('menuItems', MENU_ITEMS);
  const [autoPrintKOT, setAutoPrintKOT] = useState(false);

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
  const [staffAccounts, setStaffAccounts] = useState([
    { id: 'NV01', username: 'admin', password: 'admin123', role: 'pos', staffRole: 'cashier', name: 'Nguyễn Thu Ngân', title: 'Thu ngân ca sáng', checkedIn: true, checkInTime: '08:00', totalHours: 142, revenueGenerated: 2450000 },
    { id: 'NV02', username: 'manager', password: 'manager123', role: 'pos', staffRole: 'manager', name: 'Lê Thị Manager', title: 'Quản lý nhà hàng', checkedIn: true, checkInTime: '07:45', totalHours: 168, revenueGenerated: 2400000 },
    { id: 'NV03', username: 'kitchen', password: 'bep123', role: 'kitchen', staffRole: 'kitchen', name: 'Trần Văn Bếp', title: 'Bếp trưởng KDS', checkedIn: true, checkInTime: '08:15', totalHours: 160, revenueGenerated: 0 },
    { id: 'NV04', username: 'phucvu', password: '123456', role: 'pos', staffRole: 'cashier', name: 'Phạm Minh Phục Vụ', title: 'Nhân viên chạy bàn', checkedIn: false, checkInTime: null, totalHours: 112, revenueGenerated: 0 },
  ]);

  // 3. Nhật ký thao tác (Audit Log)
  const [auditLogs, setAuditLogs] = usePersistedState('auditLogs', [
    { id: 'LOG-01', actor: 'Lê Thị Manager', role: 'Quản lý', action: 'Mở ca làm việc', detail: 'Khởi tạo ca sáng · Tiền mặt đầu ca: 2.000.000đ', timestamp: new Date(Date.now() - 180 * 60000) },
    { id: 'LOG-02', actor: 'Nguyễn Thu Ngân', role: 'Thu ngân', action: 'Áp mã giảm giá', detail: 'Áp mã SALE10 (-10%) cho Bàn 03 (HD-001)', timestamp: new Date(Date.now() - 95 * 60000) },
  ]);

  // 4. Quản lý khuyến mãi (Promotions động)
  const [promotions, setPromotions] = usePersistedState('promotions', [
    { id: 'PM01', code: 'SALE10', label: 'Giảm 10% toàn bàn', type: 'percent', value: 10, minOrder: 0, expiry: '2026-12-31', active: true },
    { id: 'PM02', code: 'VIP20', label: 'Ưu đãi VIP giảm 20%', type: 'percent', value: 20, minOrder: 300000, expiry: '2026-12-31', active: true },
    { id: 'PM03', code: 'WELCOME5', label: 'Khách mới giảm 5%', type: 'percent', value: 5, minOrder: 0, expiry: '2026-12-31', active: true },
    { id: 'PM04', code: 'GIAM50K', label: 'Trừ thẳng 50.000đ', type: 'fixed', value: 50000, minOrder: 250000, expiry: '2026-12-31', active: true },
  ]);

  // 5. Lịch sử hóa đơn (Invoices)
  const [invoices, setInvoices] = usePersistedState('invoices', [
    {
      id: 'HD-2026-001',
      tableName: 'Bàn 03',
      cashierName: 'Nguyễn Thu Ngân',
      items: [
        { name: 'Cơm Gà Nướng Mật Ong', quantity: 2, price: 145000 },
        { name: 'Trà Vải Đào Lạnh', quantity: 2, price: 55000 },
      ],
      subtotal: 400000,
      discountPercent: 10,
      discountCode: 'SALE10',
      discountAmount: 40000,
      vat: 28800,
      roundingAdjustment: 200,
      total: 389000,
      paymentMethod: 'cash',
      status: 'paid',
      refundReason: '',
      createdAt: new Date(Date.now() - 120 * 60000),
    },
    {
      id: 'HD-2026-002',
      tableName: 'Bàn 08',
      cashierName: 'Lê Thị Manager',
      items: [
        { name: 'Lẩu Thái Hải Sản', quantity: 1, price: 345000 },
        { name: 'Bia Thủ Công IPA', quantity: 4, price: 65000 },
      ],
      subtotal: 605000,
      discountPercent: 0,
      discountCode: '',
      discountAmount: 0,
      vat: 48400,
      roundingAdjustment: -400,
      total: 653000,
      paymentMethod: 'transfer',
      status: 'paid',
      refundReason: '',
      createdAt: new Date(Date.now() - 65 * 60000),
    },
  ]);

  const todayKey = getLocalDateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);
  const todayStats = useMemo(() => {
    const todayPaidInvoices = invoices.filter(i => i.status === 'paid' && getLocalDateKey(i.createdAt) === todayKey);
    const yesterdayPaidInvoices = invoices.filter(i => i.status === 'paid' && getLocalDateKey(i.createdAt) === yesterdayKey);
    const sumInvoiceTotals = (records) => records.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
    const revenue = sumInvoiceTotals(todayPaidInvoices);
    const previousRevenue = sumInvoiceTotals(yesterdayPaidInvoices);

    return {
      revenue,
      completedOrders: todayPaidInvoices.length,
      activeTableCount: tables.filter(t => t.status === 'occupied' || t.status === 'attention').length,
      cashRevenue: sumInvoiceTotals(todayPaidInvoices.filter(i => i.paymentMethod === 'cash')),
      transferRevenue: sumInvoiceTotals(todayPaidInvoices.filter(i => i.paymentMethod === 'transfer')),
      cardRevenue: sumInvoiceTotals(todayPaidInvoices.filter(i => i.paymentMethod === 'card')),
      revenueChangePercent: previousRevenue > 0 ? ((revenue - previousRevenue) / previousRevenue) * 100 : null,
      orderChange: todayPaidInvoices.length - yesterdayPaidInvoices.length,
      hasPreviousDayData: yesterdayPaidInvoices.length > 0,
    };
  }, [invoices, tables, todayKey, yesterdayKey]);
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

  // Cart management (for QR customer)
  const addToCart = useCallback((item) => {
    setCart(prev => {
      const key = `${item.itemId}-${item.size}-${JSON.stringify(item.toppings)}`;
      const existing = prev.find(c => c.key === key);
      if (existing) {
        return prev.map(c => c.key === key ? { ...c, quantity: c.quantity + item.quantity } : c);
      }
      return [...prev, { ...item, key, cartId: Date.now() + Math.random() }];
    });
  }, []);

  const updateCartItem = useCallback((cartId, quantity) => {
    if (quantity <= 0) {
      setCart(prev => prev.filter(c => c.cartId !== cartId));
    } else {
      setCart(prev => prev.map(c => c.cartId === cartId ? { ...c, quantity } : c));
    }
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  // Send cart to kitchen (Hỗ trợ gọi nhiều lượt tại bàn + Mang về / Giao hàng)
  const submitOrder = useCallback((options = {}) => {
    if (cart.length === 0) return null;
    const { orderNote = '', orderMode = 'dinein', deliveryInfo = null } = options;
    const now = new Date();
    const tableId = activeTable;
    const table = tables.find(t => t.id === tableId);
    const existingRounds = (table?.currentOrder || []).map(i => i.round || 1);
    const nextRound = existingRounds.length > 0 ? Math.max(...existingRounds) + 1 : 1;
    const kitchenOrderId = `KD${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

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
      id: `${Date.now()}-${Math.random()}`,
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
        status: 'pending',
        round: nextRound,
        orderedAt: now,
        orderId: kitchenOrderId,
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
            status: t.status === 'available' ? 'occupied' : t.status,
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
        createdAt: now,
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
        status: 'pending',
      })),
      createdAt: now,
      status: 'pending',
    };

    setKitchenOrders(prev => [kitchenOrder, ...prev]);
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
      createdAt: now,
    };
  }, [cart, activeTable, tables, menuRecipes, clearCart, addToast]);

  // Kitchen actions
  const startCooking = useCallback((orderId) => {
    setKitchenOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'cooking',
          startedAt: o.startedAt || new Date(),
          items: o.items.map(i => i.status === 'cancelled' ? i : { ...i, status: 'cooking' }),
        };
      }
      return o;
    }));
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
  }, [kitchenOrders, addToast]);

  const completeOrder = useCallback((orderId) => {
    const completedAt = new Date();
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
  }, [kitchenOrders, addToast]);

  const markServed = useCallback((orderId) => {
    const order = kitchenOrders.find(o => o.id === orderId);
    setKitchenOrders(prev => prev.filter(o => o.id !== orderId));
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
  }, [kitchenOrders, addToast]);

  const returnKitchenItem = useCallback((orderId, itemId, reason) => {
    const order = kitchenOrders.find(o => o.id === orderId);
    const targetItem = order?.items.find(i => i.id === itemId);
    const cleanReason = reason.trim();
    if (!order || !targetItem || !cleanReason || targetItem.status === 'cancelled') {
      addToast('Không thể ghi nhận trả món. Kiểm tra món và lý do rồi thử lại.', 'error');
      return false;
    }

    setKitchenOrders(prev => prev.map(o => o.id !== orderId ? o : {
      ...o,
      status: o.items.every(i => i.id === itemId || i.status === 'cancelled') ? 'cancelled' : o.status,
      items: o.items.map(i => i.id === itemId
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt: new Date() }
        : i),
    }));
    setTables(prev => prev.map(t => {
      if (t.id !== order.tableId) return t;
      const currentOrder = t.currentOrder.map(i => i.id === itemId
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt: new Date() }
        : i.orderId === orderId && i.name === targetItem.name && i.size === targetItem.size && i.note === targetItem.note
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt: new Date() }
        : !i.orderId && i.name === targetItem.name && i.size === targetItem.size && i.note === targetItem.note
        ? { ...i, status: 'cancelled', returnReason: cleanReason, returnedAt: new Date() }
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
  }, [kitchenOrders, addAuditLog, addToast]);

  // POS table management
  const requestAttention = useCallback((tableId, type) => {
    setTables(prev => prev.map(t =>
      t.id === tableId ? { ...t, status: 'attention', attentionType: type } : t
    ));
    if (type === 'waiter') addToast(`🙋 Bàn ${tableId} gọi phục vụ!`, 'warning');
    if (type === 'payment') addToast(`💳 Bàn ${tableId} yêu cầu thanh toán!`, 'warning');
  }, [addToast]);

  const clearAttention = useCallback((tableId) => {
    setTables(prev => prev.map(t =>
      t.id === tableId ? { ...t, status: 'occupied', attentionType: null } : t
    ));
  }, []);

  const checkoutTable = useCallback((tableId, discount = 0, paymentMethod = 'cash', promoCode = '') => {
    const table = tables.find(t => t.id === tableId);
    if (!table) return;
    const subtotal = table.totalAmount;
    const discountAmount = Math.round(subtotal * (discount / 100));
    const vat = Math.round((subtotal - discountAmount) * 0.08);
    const totalBeforeRounding = subtotal - discountAmount + vat;
    const total = roundToNearestThousand(totalBeforeRounding);
    const roundingAdjustment = total - totalBeforeRounding;
    const now = new Date();
    const invoiceNumber = invoices.reduce((max, invoice) => {
      const match = String(invoice.id).match(/-(\d+)$/);
      return Math.max(max, match ? Number(match[1]) : 0);
    }, 0) + 1;

    const newInvoice = {
      id: `HD-${now.getFullYear()}-${String(invoiceNumber).padStart(3, '0')}`,
      tableName: table.name,
      cashierName: currentStaff?.name || 'Thu ngân',
      items: table.currentOrder.filter(it => it.status !== 'cancelled').map(it => ({ ...it })),
      subtotal,
      discountPercent: discount,
      discountCode: promoCode || (discount > 0 ? `GIAM${discount}` : ''),
      discountAmount,
      vat,
      roundingAdjustment,
      total,
      paymentMethod,
      status: 'paid',
      refundReason: '',
      createdAt: now,
    };
    setInvoices(prev => [newInvoice, ...prev]);

    setStaffAccounts(prev => prev.map(s =>
      s.name === (currentStaff?.name || '') ? { ...s, revenueGenerated: (s.revenueGenerated || 0) + total } : s
    ));

    addAuditLog('Thanh toán hóa đơn', `${newInvoice.id} (${table.name}) · ${new Intl.NumberFormat('vi-VN').format(total)}đ qua ${paymentMethod}`);

    setTables(prev => prev.map(t =>
      t.id === tableId ? {
        ...t,
        status: 'available',
        currentOrder: [],
        totalAmount: 0,
        seatTime: null,
        attentionType: null,
      } : t
    ));

    addToast(`💰 Thanh toán ${table.name} (${newInvoice.id}) thành công! ${new Intl.NumberFormat('vi-VN').format(total)}đ`, 'success', 5000);
    return { subtotal, discountAmount, vat, roundingAdjustment, total, paymentMethod, invoice: newInvoice };
  }, [tables, invoices, currentStaff, addAuditLog, addToast]);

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
    const code = `BK-${String(bookings.length + 1).padStart(3, '0')}-${booking.name.split(' ').pop().toUpperCase()}`;
    const newBooking = { ...booking, id: `BK${String(bookings.length + 1).padStart(3, '0')}`, code, status: 'confirmed' };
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
    setBookings(prev => prev.map(b => b.id === bk.id ? { ...b, status: 'checked_in', tableId: targetTableId } : b));
    setTables(prev => prev.map(t =>
      t.id === targetTableId ? {
        ...t,
        status: 'occupied',
        seatTime: new Date(),
        reservedBy: bk.name,
        reservedTime: bk.time,
      } : t
    ));
    addAuditLog('Check-in đặt bàn', `Khách ${bk.name} (${bk.code}) nhận Bàn ${targetTableId}`);
    addToast(`🎉 Check-in thành công khách ${bk.name} vào Bàn ${targetTableId}!`, 'success');
    return bk;
  }, [bookings, addAuditLog, addToast]);

  // Hoàn tiền / Hủy hóa đơn (yêu cầu lý do)
  const refundInvoice = useCallback((invoiceId, reason) => {
    const inv = invoices.find(i => i.id === invoiceId);
    if (!inv || inv.status === 'refunded') return;
    setInvoices(prev => prev.map(i =>
      i.id === invoiceId ? { ...i, status: 'refunded', refundReason: reason, refundedAt: new Date() } : i
    ));
    addAuditLog('Hủy / Hoàn tiền hóa đơn', `${invoiceId} (${inv.tableName}) - ${inv.total}đ · Lý do: ${reason}`);
    addToast(`↩️ Đã hủy & hoàn tiền hóa đơn ${invoiceId}`, 'warning');
  }, [invoices, addAuditLog, addToast]);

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
    const cashSales = paidInvoices.filter(i => i.paymentMethod === 'cash').reduce((s, i) => s + i.total, 0);
    const transferSales = paidInvoices.filter(i => i.paymentMethod === 'transfer').reduce((s, i) => s + i.total, 0);
    const cardSales = paidInvoices.filter(i => i.paymentMethod === 'card').reduce((s, i) => s + i.total, 0);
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
  }, [invoices, shiftState, addAuditLog, addToast]);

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

  const value = {
    tables,
    setTables,
    bookings,
    kitchenOrders,
    kitchenHistory,
    toasts,
    addToast,
    dismissToast,
    activeTable,
    setActiveTable,
    cart,
    addToCart,
    updateCartItem,
    clearCart,
    submitOrder,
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
