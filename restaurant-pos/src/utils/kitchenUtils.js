export const KITCHEN_STATIONS = [
  { id: 'all', label: 'Tất cả trạm', icon: '🍽️', color: 'bg-orange-600' },
  { id: 'hot', label: 'Bếp nóng', icon: '🔥', color: 'bg-red-600' },
  { id: 'cold', label: 'Bếp lạnh', icon: '🥗', color: 'bg-cyan-600' },
  { id: 'grill', label: 'Nướng', icon: '♨️', color: 'bg-amber-600' },
  { id: 'bar', label: 'Bar / Nước', icon: '🍹', color: 'bg-purple-600' },
  { id: 'dessert', label: 'Tráng miệng', icon: '🍰', color: 'bg-pink-600' },
];

export const STATION_MAP = Object.fromEntries(
  KITCHEN_STATIONS.filter(s => s.id !== 'all').map(s => [s.id, s])
);

export const ORDER_CHANNELS = [
  { id: 'dinein', label: 'Tại bàn', icon: '🪑' },
  { id: 'takeaway', label: 'Mang về', icon: '🛍️' },
  { id: 'delivery', label: 'Giao hàng', icon: '🛵' },
  { id: 'counter', label: 'Tại quầy', icon: '🧾' },
];

export const CASH_DENOMINATIONS = [
  500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000,
];

export const PAYMENT_METHOD_LABELS = {
  cash: 'Tiền mặt',
  transfer: 'VietQR',
  card: 'Thẻ',
  wallet: 'Ví điện tử',
  mixed: 'Hỗn hợp',
};

export const resolveItemStation = (item = {}, menuItems = []) => {
  if (item.station && STATION_MAP[item.station]) return item.station;
  const menuMatch = (menuItems || []).find(m => Number(m.id) === Number(item.itemId || item.id));
  if (menuMatch?.station && STATION_MAP[menuMatch.station]) return menuMatch.station;

  const cat = String(item.category || menuMatch?.category || '').toLowerCase();
  const name = String(item.name || menuMatch?.name || '').toLowerCase();

  if (cat === 'drinks') return 'bar';
  if (cat === 'dessert') return 'dessert';
  if (name.includes('nướng') || name.includes('bbq') || name.includes('lẩu') || cat === 'hotpot') return 'grill';
  if (cat === 'appetizer' || name.includes('gỏi') || name.includes('salad')) return 'cold';
  return 'hot';
};

const ALLERGY_KEYWORDS = [
  'dị ứng', 'di ung', 'allergy', 'kiêng', 'không hành', 'khong hanh',
  'không tỏi', 'đậu phộng', 'hải sản', 'gluten', 'không sữa', 'ăn chay',
  'chay', 'không cay', 'ít cay',
];

export const detectAllergyOrSpecialNote = (item = {}) => {
  const note = String(item.note || '').toLowerCase();
  if (!note) return false;
  return ALLERGY_KEYWORDS.some(k => note.includes(k));
};

export const getCashSuggestions = (amountDue = 0) => {
  const amt = Math.max(0, Math.round(Number(amountDue) || 0));
  if (amt === 0) return [];
  const candidates = new Set([amt]);
  [10000, 20000, 50000, 100000, 200000, 500000].forEach(step => {
    const rounded = Math.ceil(amt / step) * step;
    if (rounded >= amt) candidates.add(rounded);
  });
  return [...candidates].sort((a, b) => a - b).slice(0, 5);
};

export const formatPaymentBreakdownSummary = (inv = {}) => {
  if (inv.paymentBreakdown && Object.keys(inv.paymentBreakdown).length > 0) {
    return Object.entries(inv.paymentBreakdown)
      .filter(([, val]) => Number(val) > 0)
      .map(([k, val]) => `${PAYMENT_METHOD_LABELS[k] || k}: ${new Intl.NumberFormat('vi-VN').format(val)}đ`)
      .join(', ');
  }
  return PAYMENT_METHOD_LABELS[inv.paymentMethod] || inv.paymentMethod || 'Tiền mặt';
};

export const exportInvoicesToCsv = (invoices = [], filename = 'danh-sach-hoa-don.csv') => {
  if (typeof document === 'undefined') return false;
  const headers = [
    'Mã hóa đơn',
    'Thời gian',
    'Ca',
    'Bàn / Kênh',
    'Thu ngân',
    'Trạng thái',
    'Tạm tính',
    'Giảm giá',
    'Phụ thu',
    'Phí phục vụ',
    'VAT',
    'Tổng hóa đơn',
    'Trừ cọc',
    'Thực thu',
    'Phương thức',
    'Tiền khách đưa',
    'Tiền thối',
    'Lý do hoàn tiền',
  ];
  const escape = (val) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const rows = invoices.map(inv => [
    inv.id,
    inv.createdAt ? new Date(inv.createdAt).toLocaleString('vi-VN') : '',
    inv.shiftId || '',
    inv.tableName || inv.orderChannel || '',
    inv.cashierName || '',
    inv.status === 'refunded' ? 'Đã hủy/Hoàn tiền' : 'Đã thanh toán',
    inv.subtotal || 0,
    inv.discountAmount || 0,
    inv.surcharge || 0,
    inv.serviceFee || 0,
    inv.vat || 0,
    inv.total || 0,
    inv.depositDeducted || 0,
    inv.amountDue ?? Math.max(0, (inv.total || 0) - (inv.depositDeducted || 0)),
    formatPaymentBreakdownSummary(inv),
    inv.cashReceived || '',
    inv.changeGiven || '',
    inv.refundReason || '',
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map(r => r.map(escape).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
};

/**
 * Quy tắc gửi lệnh mở két tiền ESC/POS (0x1B 0x70 0x00 0x19 0xFA).
 * Nếu trình duyệt có cổng WebSerial kết nối máy in nhiệt sẽ gửi xung; nếu không chỉ ghi nhận nhật ký.
 */
export const triggerEscPosCashDrawer = async () => {
  // TODO(6F): Kết nối bridge máy in nhiệt ESC/POS thực tế (LAN/USB agent hoặc WebSerial đã cấp quyền).
  try {
    if (typeof navigator !== 'undefined' && navigator.serial?.getPorts) {
      const ports = await navigator.serial.getPorts();
      if (ports.length > 0) {
        const port = ports[0];
        if (!port.readable) await port.open({ baudRate: 9600 });
        const writer = port.writable?.getWriter();
        if (writer) {
          await writer.write(new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]));
          writer.releaseLock();
          return { hardwareTriggered: true, message: 'Đã gửi lệnh ESC/POS mở két tiền!' };
        }
      }
    }
  } catch {
    // Fallback to logged-only mode when printer is absent
  }
  return { hardwareTriggered: false, message: 'Đã ghi nhận thao tác mở két tiền (chưa kết nối máy in ESC/POS).' };
};
