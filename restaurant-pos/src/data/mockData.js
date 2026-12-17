// Mock data for the Smart Restaurant POS system

export const MENU_CATEGORIES = [
  { id: 'all', name: 'Tất cả', icon: '🍽️' },
  { id: 'appetizer', name: 'Khai vị', icon: '🥗' },
  { id: 'main', name: 'Món chính', icon: '🍛' },
  { id: 'hotpot', name: 'Lẩu/Nướng', icon: '🫕' },
  { id: 'drinks', name: 'Đồ uống', icon: '🧃' },
  { id: 'dessert', name: 'Tráng miệng', icon: '🍮' },
];

export const MENU_LABELS = [
  { id: 'bestseller', name: 'Bán chạy', color: 'bg-orange-500', icon: '🔥' },
  { id: 'spicy', name: 'Món cay', color: 'bg-red-500', icon: '🌶️' },
  { id: 'vegetarian', name: 'Món chay', color: 'bg-green-500', icon: '🌿' },
];

export const MENU_ITEMS = [
  {
    id: 1,
    name: 'Gỏi Cuốn Tôm Thịt',
    category: 'appetizer',
    description: 'Gỏi cuốn tươi với tôm luộc, thịt heo, rau sống, bún, cuốn bánh tráng. Ăn kèm tương hoisin đặc biệt.',
    price: 75000,
    image: 'https://images.unsplash.com/photo-1562802378-063ec186a863?w=400&q=80',
    labels: ['bestseller', 'vegetarian'],
    sizes: ['Phần đôi (2 cuốn)', 'Phần bốn (4 cuốn)', 'Phần sáu (6 cuốn)'],
    toppings: [
      { name: 'Tôm thêm', price: 20000 },
      { name: 'Nem chua', price: 15000 },
    ],
    available: true,
    rating: 4.8,
    calories: 220,
    allergens: ['seafood', 'gluten'],
  },
  {
    id: 2,
    name: 'Chả Giò Hải Sản',
    category: 'appetizer',
    description: 'Chả giò giòn rụm nhân tôm, mực, cua biển, nấm, miến. Chấm tương ớt chua ngọt.',
    price: 95000,
    image: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?w=400&q=80',
    labels: ['bestseller', 'spicy'],
    sizes: ['4 cái', '6 cái', '10 cái'],
    toppings: [
      { name: 'Tương ớt extra', price: 5000 },
      { name: 'Rau ăn kèm', price: 10000 },
    ],
    available: true,
    rating: 4.6,
    calories: 380,
    allergens: ['seafood', 'gluten'],
  },
  {
    id: 3,
    name: 'Cơm Gà Nướng Mật Ong',
    category: 'main',
    description: 'Gà ta nướng mật ong thơm lừng, da giòn vàng óng. Ăn kèm cơm trắng, dưa leo, cà chua bi và xốt tiêu xanh.',
    price: 145000,
    image: 'https://images.unsplash.com/photo-1518492104633-130d0cc84637?w=400&q=80',
    labels: ['bestseller'],
    sizes: ['Nửa con', 'Nguyên con'],
    toppings: [
      { name: 'Xốt tiêu đen', price: 10000 },
      { name: 'Phô mai phủ', price: 25000 },
    ],
    available: true,
    rating: 4.9,
    calories: 560,
    allergens: [],
  },
  {
    id: 4,
    name: 'Bò Nướng Lá Lốt',
    category: 'main',
    description: 'Thịt bò tươi tẩm ướp gia vị đặc biệt, cuốn lá lốt và nướng trên than hoa. Hương thơm nức mũi.',
    price: 175000,
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80',
    labels: ['bestseller', 'spicy'],
    sizes: ['200g', '350g', '500g'],
    toppings: [
      { name: 'Tỏi nướng', price: 10000 },
      { name: 'Rau sống thêm', price: 15000 },
    ],
    available: true,
    rating: 4.7,
    calories: 490,
    allergens: ['peanut'],
  },
  {
    id: 5,
    name: 'Mì Quảng Tôm Thịt',
    category: 'main',
    description: 'Đặc sản Quảng Nam. Mì được làm thủ công, chan nước nhân tôm thịt đậm đà, thêm rau sống và bánh đa.',
    price: 85000,
    image: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=400&q=80',
    labels: [],
    sizes: ['Tô nhỏ', 'Tô thường', 'Tô lớn'],
    toppings: [
      { name: 'Thêm tôm', price: 25000 },
      { name: 'Thêm trứng cút', price: 10000 },
      { name: 'Ít cay', price: 0 },
    ],
    available: true,
    rating: 4.5,
    calories: 450,
    allergens: ['seafood', 'peanut', 'gluten'],
  },
  {
    id: 6,
    name: 'Lẩu Thái Hải Sản',
    category: 'hotpot',
    description: 'Lẩu Thái chua cay đặc trưng với tôm, mực, ngao, cá fillet. Rau lẩu tươi xanh và nước dùng đỏ au thơm ngon.',
    price: 345000,
    image: 'https://images.unsplash.com/photo-1569050467447-ce54b3bbc37d?w=400&q=80',
    labels: ['bestseller', 'spicy'],
    sizes: ['Nhỏ (2 người)', 'Vừa (4 người)', 'Lớn (6 người)'],
    toppings: [
      { name: 'Thêm tôm sú', price: 80000 },
      { name: 'Thêm bạch tuộc', price: 60000 },
      { name: 'Thêm nấm đặc biệt', price: 35000 },
    ],
    available: true,
    rating: 4.8,
    calories: 780,
    allergens: ['seafood'],
  },
  {
    id: 7,
    name: 'Bò Nhúng Dấm',
    category: 'hotpot',
    description: 'Bò tươi thái mỏng nhúng giấm nóng, cuốn bánh tráng với rau sống phong phú. Chấm tương đặc biệt.',
    price: 295000,
    image: 'https://images.unsplash.com/photo-1555126634-323283e090fa?w=400&q=80',
    labels: ['bestseller'],
    sizes: ['300g', '500g', '700g'],
    toppings: [
      { name: 'Thêm bò', price: 75000 },
      { name: 'Thêm bánh tráng', price: 15000 },
    ],
    available: true,
    rating: 4.9,
    calories: 680,
    allergens: ['peanut', 'seafood'],
  },
  {
    id: 8,
    name: 'Nước Ép Dưa Hấu',
    category: 'drinks',
    description: 'Dưa hấu tươi ép lạnh, ngọt mát không đường. Thêm lá bạc hà tươi.',
    price: 45000,
    image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&q=80',
    labels: ['vegetarian'],
    sizes: ['300ml', '500ml'],
    toppings: [
      { name: 'Thêm đường', price: 0 },
      { name: 'Thêm đá', price: 0 },
      { name: 'Thêm sữa dừa', price: 10000 },
    ],
    available: true,
    rating: 4.4,
    calories: 120,
    allergens: [],
  },
  {
    id: 9,
    name: 'Trà Vải Đào Lạnh',
    category: 'drinks',
    description: 'Trà xanh hảo hạng pha cùng vải thiều và đào tươi. Thanh mát, hương thơm dịu nhẹ.',
    price: 55000,
    image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&q=80',
    labels: ['bestseller', 'vegetarian'],
    sizes: ['S', 'M', 'L'],
    toppings: [
      { name: 'Thêm trân châu', price: 10000 },
      { name: 'Ít đường', price: 0 },
      { name: 'Không đá', price: 0 },
    ],
    available: true,
    rating: 4.7,
    calories: 140,
    allergens: [],
  },
  {
    id: 10,
    name: 'Bia Thủ Công IPA',
    category: 'drinks',
    description: 'Bia thủ công nhập khẩu vị IPA đậm đà, vị đắng dễ chịu. Uống kèm đồ nướng cực kỳ hợp.',
    price: 65000,
    image: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&q=80',
    labels: [],
    sizes: ['330ml', '500ml'],
    toppings: [],
    available: true,
    rating: 4.5,
    calories: 190,
    allergens: ['gluten'],
  },
  {
    id: 11,
    name: 'Bánh Flan Caramel',
    category: 'dessert',
    description: 'Bánh flan tự làm mềm mịn tan trong miệng, caramel đắng nhẹ thơm ngon. Trứng gà sạch nguyên chất.',
    price: 35000,
    image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=400&q=80',
    labels: ['bestseller', 'vegetarian'],
    sizes: ['Miếng nhỏ', 'Miếng lớn'],
    toppings: [
      { name: 'Thêm kem tươi', price: 15000 },
      { name: 'Thêm dâu tây', price: 20000 },
    ],
    available: true,
    rating: 4.8,
    calories: 240,
    allergens: ['dairy'],
  },
  {
    id: 12,
    name: 'Chè Ba Màu',
    category: 'dessert',
    description: 'Chè ba màu truyền thống: đậu xanh, đậu đỏ, thạch pandan. Chan nước cốt dừa béo ngậy lên trên.',
    price: 40000,
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80',
    labels: ['vegetarian'],
    sizes: ['Tô nhỏ', 'Tô lớn'],
    toppings: [
      { name: 'Thêm nước cốt dừa', price: 10000 },
      { name: 'Thêm đá bào', price: 5000 },
    ],
    available: true,
    rating: 4.6,
    calories: 280,
    allergens: ['dairy'],
  },
  {
    id: 13,
    name: 'Cơm Chiên Dương Châu',
    category: 'main',
    description: 'Cơm gạo thơm chiên giòn cùng tôm, trứng, lạp xưởng, đậu Hà Lan. Màu vàng óng đẹp mắt, thơm ngon.',
    price: 95000,
    image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=400&q=80',
    labels: ['bestseller'],
    sizes: ['Nhỏ', 'Thường', 'Lớn'],
    toppings: [
      { name: 'Thêm trứng', price: 10000 },
      { name: 'Thêm tôm', price: 25000 },
    ],
    available: true,
    rating: 4.5,
    calories: 540,
    allergens: ['seafood'],
  },
  {
    id: 14,
    name: 'Súp Bí Đỏ Kem',
    category: 'appetizer',
    description: 'Súp bí đỏ hầm cùng kem tươi và sốt kem phô mai. Thêm hạt bí rang vàng. Vừa béo vừa thơm.',
    price: 65000,
    image: 'https://images.unsplash.com/photo-1476718406336-bb5a9690ee2a?w=400&q=80',
    labels: ['vegetarian'],
    sizes: ['Tô nhỏ', 'Tô lớn'],
    toppings: [
      { name: 'Thêm kem phô mai', price: 15000 },
      { name: 'Bánh mì giòn', price: 10000 },
    ],
    available: true,
    rating: 4.4,
    calories: 210,
    allergens: ['dairy', 'gluten'],
  },
  {
    id: 15,
    name: 'Cà Phê Trứng Hà Nội',
    category: 'drinks',
    description: 'Cà phê đặc sản Hà Nội - cà phê đen đặc pha cùng trứng gà đánh bông. Vị béo ngậy, thơm cà phê.',
    price: 55000,
    image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400&q=80',
    labels: ['bestseller'],
    sizes: ['Nóng', 'Đá'],
    toppings: [
      { name: 'Thêm trứng', price: 10000 },
      { name: 'Đường thêm', price: 0 },
    ],
    available: true,
    rating: 4.9,
    calories: 230,
    allergens: ['dairy'],
  },
];

export const INITIAL_TABLES = [
  { id: 1, name: 'Bàn 01', capacity: 2, area: 'indoor', status: 'available', currentOrder: [], totalAmount: 0, seatTime: null },
  { id: 2, name: 'Bàn 02', capacity: 4, area: 'indoor', status: 'occupied', currentOrder: [
    { itemId: 3, name: 'Cơm Gà Nướng Mật Ong', quantity: 2, price: 145000, status: 'ready', note: '', size: 'Nửa con', toppings: [] },
    { itemId: 8, name: 'Nước Ép Dưa Hấu', quantity: 2, price: 45000, status: 'served', note: 'Không đá', size: '500ml', toppings: [] },
  ], totalAmount: 380000, seatTime: new Date(Date.now() - 45 * 60000) },
  { id: 3, name: 'Bàn 03', capacity: 4, area: 'garden', status: 'reserved', currentOrder: [], totalAmount: 0, seatTime: null, reservedBy: 'Nguyễn Văn An', reservedTime: '19:00', reservedGuests: 4 },
  { id: 4, name: 'Bàn 04', capacity: 6, area: 'indoor', status: 'occupied', currentOrder: [
    { itemId: 6, name: 'Lẩu Thái Hải Sản', quantity: 1, price: 345000, status: 'cooking', note: 'Ít cay hơn bình thường', size: 'Vừa (4 người)', toppings: [{ name: 'Thêm tôm sú', price: 80000 }] },
    { itemId: 9, name: 'Trà Vải Đào Lạnh', quantity: 4, price: 55000, status: 'served', note: '', size: 'L', toppings: [] },
    { itemId: 1, name: 'Gỏi Cuốn Tôm Thịt', quantity: 1, price: 75000, status: 'ready', note: '', size: 'Phần sáu (6 cuốn)', toppings: [] },
  ], totalAmount: 640000, seatTime: new Date(Date.now() - 72 * 60000) },
  { id: 5, name: 'Bàn 05', capacity: 4, area: 'indoor', status: 'available', currentOrder: [], totalAmount: 0, seatTime: null },
  { id: 6, name: 'Bàn 06', capacity: 2, area: 'garden', status: 'attention', currentOrder: [
    { itemId: 13, name: 'Cơm Chiên Dương Châu', quantity: 2, price: 95000, status: 'served', note: '', size: 'Thường', toppings: [] },
    { itemId: 10, name: 'Bia Thủ Công IPA', quantity: 2, price: 65000, status: 'served', note: '', size: '500ml', toppings: [] },
  ], totalAmount: 320000, seatTime: new Date(Date.now() - 90 * 60000), attentionType: 'payment' },
  { id: 7, name: 'Bàn 07', capacity: 8, area: 'vip', status: 'reserved', currentOrder: [], totalAmount: 0, seatTime: null, reservedBy: 'Trần Thị Bình', reservedTime: '20:30', reservedGuests: 6 },
  { id: 8, name: 'Bàn 08', capacity: 4, area: 'indoor', status: 'available', currentOrder: [], totalAmount: 0, seatTime: null },
  { id: 9, name: 'Bàn 09', capacity: 6, area: 'garden', status: 'occupied', currentOrder: [
    { itemId: 7, name: 'Bò Nhúng Dấm', quantity: 1, price: 295000, status: 'cooking', note: '', size: '500g', toppings: [] },
    { itemId: 2, name: 'Chả Giò Hải Sản', quantity: 1, price: 95000, status: 'ready', note: 'Thêm tương ớt', size: '6 cái', toppings: [] },
  ], totalAmount: 390000, seatTime: new Date(Date.now() - 30 * 60000) },
  { id: 10, name: 'Bàn 10', capacity: 4, area: 'indoor', status: 'attention', currentOrder: [
    { itemId: 5, name: 'Mì Quảng Tôm Thịt', quantity: 2, price: 85000, status: 'served', note: '', size: 'Tô thường', toppings: [] },
  ], totalAmount: 170000, seatTime: new Date(Date.now() - 60 * 60000), attentionType: 'waiter' },
  { id: 11, name: 'Bàn 11', capacity: 2, area: 'garden', status: 'available', currentOrder: [], totalAmount: 0, seatTime: null },
  { id: 12, name: 'Bàn 12', capacity: 10, area: 'vip', status: 'available', currentOrder: [], totalAmount: 0, seatTime: null },
];

export const INITIAL_BOOKINGS = [
  { id: 'BK001', name: 'Nguyễn Văn An', phone: '0901234567', date: '2026-10-14', time: '19:00', adults: 4, children: 0, area: 'indoor', tableId: 3, note: 'Sinh nhật vợ', status: 'confirmed', code: 'BK-001-AN' },
  { id: 'BK002', name: 'Trần Thị Bình', phone: '0987654321', date: '2026-10-14', time: '20:30', adults: 5, children: 1, area: 'vip', tableId: 7, note: 'Kỷ niệm ngày cưới, cần decor hoa', status: 'confirmed', code: 'BK-002-BINH' },
  { id: 'BK003', name: 'Lê Minh Cường', phone: '0912345678', date: '2026-10-15', time: '12:00', adults: 2, children: 0, area: 'garden', tableId: null, note: '', status: 'pending', code: 'BK-003-CUONG' },
];

export const INITIAL_KITCHEN_ORDERS = [
  {
    id: 'KD001',
    tableId: 4,
    tableName: 'Bàn 04',
    items: [
      { id: 1, name: 'Lẩu Thái Hải Sản', quantity: 1, note: 'Ít cay hơn bình thường', size: 'Vừa (4 người)', toppings: ['Thêm tôm sú'], status: 'cooking' },
    ],
    createdAt: new Date(Date.now() - 72 * 60000),
    status: 'cooking',
  },
  {
    id: 'KD002',
    tableId: 9,
    tableName: 'Bàn 09',
    items: [
      { id: 1, name: 'Bò Nhúng Dấm', quantity: 1, note: '', size: '500g', toppings: [], status: 'cooking' },
      { id: 2, name: 'Chả Giò Hải Sản', quantity: 1, note: 'Thêm tương ớt', size: '6 cái', toppings: [], status: 'ready' },
    ],
    createdAt: new Date(Date.now() - 30 * 60000),
    status: 'cooking',
  },
];

export const AREAS = [
  { id: 'indoor', name: 'Trong nhà', icon: '🏠', description: 'Không gian sang trọng, máy lạnh mát mẻ' },
  { id: 'garden', name: 'Sân vườn', icon: '🌿', description: 'Không gian thoáng đãng, gần gũi thiên nhiên' },
  { id: 'vip', name: 'Phòng VIP', icon: '👑', description: 'Phòng riêng tư, tiện nghi cao cấp' },
];

export const TIME_SLOTS = [
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '17:00', '17:30', '18:00',
  '18:30', '19:00', '19:30', '20:00', '20:30', '21:00',
];

export const formatPrice = (price) => {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
};

export const roundToNearestThousand = (amount) => Math.round(Number(amount || 0) / 1000) * 1000;

export const getLocalDateKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export const formatTime = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
};

export const getElapsedTime = (date) => {
  if (!date) return '';
  const diff = Math.floor((Date.now() - new Date(date)) / 60000);
  if (diff < 60) return `${diff} phút`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return `${h}g ${m}p`;
};

export const LOYALTY_MEMBERS = [
  { phone: '0901234567', name: 'Nguyễn Văn An', tier: 'gold', points: 1450, discount: 15 },
  { phone: '0987654321', name: 'Trần Thị Bình', tier: 'platinum', points: 3820, discount: 20 },
  { phone: '0912345678', name: 'Lê Minh Cường', tier: 'silver', points: 720, discount: 10 },
  { phone: '0933456789', name: 'Hoàng Mai Phương', tier: 'bronze', points: 260, discount: 5 },
  { phone: '0977112233', name: 'Đặng Quốc Huy', tier: 'platinum', points: 5100, discount: 20 },
];

export const loyaltyMembers = LOYALTY_MEMBERS;

export const RESTAURANT_INFO = {
  name: 'Vị Ngon Restaurant',
  slogan: 'Ẩm Thực Tinh Hoa Việt & Quốc Tế',
  hotline: '0326.986.694',
  facebook: 'https://www.facebook.com/share/1A4Z3GzTxN/',
  zalo: 'https://zalo.me/0326986694',
  address: '123 Đường Ẩm Thực, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
  wifiSsid: 'ViNgon_Guest_5G',
  wifiPass: 'ViNgon@2026',
  bank: 'Vietcombank (VCB)',
  accountNumber: '9326986694',
  accountName: 'NGUYEN DANG KHAI',
};

export const ANALYTICS_DATA = {
  hourlyRevenue: [
    { hour: '10:00', revenue: 450000 },
    { hour: '11:00', revenue: 1250000 },
    { hour: '12:00', revenue: 3100000 },
    { hour: '13:00', revenue: 1850000 },
    { hour: '14:00', revenue: 620000 },
    { hour: '17:00', revenue: 1100000 },
    { hour: '18:00', revenue: 2950000 },
    { hour: '19:00', revenue: 4800000 },
    { hour: '20:00', revenue: 3600000 },
    { hour: '21:00', revenue: 1450000 },
  ],
  topSellers: [
    { id: 1, name: 'Bò Bít Tết Úc Sốt Tiêu Đen', count: 38, revenue: 9500000 },
    { id: 2, name: 'Lẩu Thái Hải Sản Tom Yum', count: 26, revenue: 8320000 },
    { id: 3, name: 'Sườn Nướng BBQ Tảng Lớn', count: 22, revenue: 6160000 },
    { id: 4, name: 'Gỏi Cuốn Tôm Thịt Đặc Biệt', count: 45, revenue: 3825000 },
    { id: 5, name: 'Trà Đào Cam Sả Tươi', count: 68, revenue: 3060000 },
  ],
  inventoryAlerts: [
    { name: 'Thịt bò Úc Ribeye', current: 3.5, min: 10, unit: 'kg', status: 'critical' },
    { name: 'Tôm sú tươi sống', current: 2.2, min: 5, unit: 'kg', status: 'warning' },
    { name: 'Nấm kim châm', current: 4, min: 8, unit: 'gói', status: 'warning' },
    { name: 'Trà đào túi lọc', current: 15, min: 30, unit: 'gói', status: 'normal' },
  ],
};

