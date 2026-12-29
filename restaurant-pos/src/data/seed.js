import {
  INITIAL_BOOKINGS,
  INITIAL_KITCHEN_ORDERS,
  INITIAL_TABLES,
  LOYALTY_MEMBERS,
  MENU_ITEMS,
  RESTAURANT_INFO,
} from './mockData';
import { DEFAULT_BOOKING_CONFIG } from '../utils/bookingEngine';

const makeId = () => (
  globalThis.crypto?.randomUUID?.()
  || `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
);

export const createSeedData = (now = new Date()) => {
  const year = Number(new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
  }).format(now));
  const invoices = [
    {
      id: `HD-${year}-0001`,
      tableName: 'Bàn 03',
      cashierName: 'Nguyễn Thu Ngân',
      items: [
        { itemId: 3, name: 'Cơm Gà Nướng Mật Ong', quantity: 2, price: 145000 },
        { itemId: 9, name: 'Trà Vải Đào Lạnh', quantity: 2, price: 55000 },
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
      createdAt: new Date(now.getTime() - 120 * 60000).toISOString(),
    },
    {
      id: `HD-${year}-0002`,
      tableName: 'Bàn 08',
      cashierName: 'Lê Thị Manager',
      items: [
        { itemId: 6, name: 'Lẩu Thái Hải Sản', quantity: 1, price: 345000 },
        { itemId: 10, name: 'Bia Thủ Công IPA', quantity: 4, price: 65000 },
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
      createdAt: new Date(now.getTime() - 65 * 60000).toISOString(),
    },
  ];
  const tables = INITIAL_TABLES.map(table => (
    table.id === 5 ? { ...table, status: 'open' } : { ...table }
  ));
  tables.forEach(table => {
    table.totalAmount = table.currentOrder.reduce((total, item) => {
      if (item.status === 'cancelled') return total;
      const toppings = (item.toppings || []).reduce((sum, topping) => sum + Number(topping.price || 0), 0);
      return total + (Number(item.price || 0) + toppings) * Number(item.quantity || 0);
    }, 0);
  });
  const tableSessions = tables
    .filter(table => table.status === 'occupied' || table.status === 'attention' || table.status === 'open')
    .map(table => ({
      id: makeId(),
      tableId: table.id,
      guestCount: Math.min(table.capacity, 2),
      openedAt: table.seatTime ? new Date(table.seatTime).toISOString() : now.toISOString(),
      openCode: String(Math.floor(1000 + Math.random() * 9000)),
      token: makeId(),
      expiresAt: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString(),
      status: 'open',
    }));
  tableSessions.forEach(session => {
    const table = tables.find(item => item.id === session.tableId);
    if (table) table.tableSessionId = session.id;
  });

  return {
    menuItems: MENU_ITEMS.map(item => ({ ...item })),
    tables,
    tableSessions,
    orders: INITIAL_KITCHEN_ORDERS.map(order => ({ ...order })),
    orderItems: INITIAL_KITCHEN_ORDERS.flatMap(order => (
      order.items.map((item, index) => ({
        ...item,
        id: item.id ?? `${order.id}-${index + 1}`,
        orderId: order.id,
        tableSessionId: tableSessions.find(session => session.tableId === order.tableId)?.id || null,
      }))
    )),
    invoices,
    payments: invoices.map(invoice => ({
      id: `${invoice.id}-PAY`,
      invoiceId: invoice.id,
      amount: invoice.total,
      method: invoice.paymentMethod,
      status: 'paid',
      paidAt: invoice.createdAt,
    })),
    reservations: INITIAL_BOOKINGS.map(booking => ({ ...booking })),
    bookingHolds: [],
    blockedSlots: [],
    bookingWaitlist: [],
    customerProfiles: LOYALTY_MEMBERS.map(member => ({
      phone: member.phone,
      name: member.name,
      vip: member.tier === 'platinum' || member.tier === 'gold',
      blacklisted: false,
      noShowCount: 0,
      completedCount: member.tier === 'platinum' ? 6 : 2,
      note: '',
      history: [],
    })),
    bookingNotifications: [],
    serviceRequests: [],
    shifts: [],
    cashMovements: [],
    promotions: [
      { id: 'PM01', code: 'SALE10', label: 'Giảm 10% toàn bàn', type: 'percent', value: 10, minOrder: 0, expiry: `${year}-12-31`, active: true },
      { id: 'PM02', code: 'VIP20', label: 'Ưu đãi VIP giảm 20%', type: 'percent', value: 20, minOrder: 300000, expiry: `${year}-12-31`, active: true },
    ],
    staff: [
      { id: 'NV01', username: 'admin', password: 'admin123', role: 'pos', staffRole: 'cashier', name: 'Nguyễn Thu Ngân', title: 'Thu ngân ca sáng', checkedIn: true, revenueGenerated: 0 },
      { id: 'NV02', username: 'manager', password: 'manager123', role: 'pos', staffRole: 'manager', name: 'Lê Thị Manager', title: 'Quản lý nhà hàng', checkedIn: true, revenueGenerated: 0 },
      { id: 'NV03', username: 'kitchen', password: 'bep123', role: 'kitchen', staffRole: 'kitchen', name: 'Trần Văn Bếp', title: 'Bếp trưởng KDS', checkedIn: true, revenueGenerated: 0 },
      { id: 'NV04', username: 'phucvu', password: '123456', role: 'pos', staffRole: 'cashier', name: 'Phạm Minh Phục Vụ', title: 'Nhân viên chạy bàn', checkedIn: false, revenueGenerated: 0 },
    ],
    auditLogs: [],
    settings: {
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
    },
    privateReviews: [],
    spinRecords: {},
    splitPayments: {},
    paymentClaims: [],
    tableInvoiceInfos: {},
    tableGroupMembers: {},
    restockAlerts: [],
    ingredients: [],
    restaurantInfo: { ...RESTAURANT_INFO },
    loyaltyMembers: LOYALTY_MEMBERS.map(member => ({ ...member })),
  };
};

export const SEED_VERSION = 1;
