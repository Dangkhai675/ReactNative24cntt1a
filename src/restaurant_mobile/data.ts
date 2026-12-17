// src/restaurant_mobile/data.ts - Dữ liệu thực đơn và bàn ăn cho Ứng dụng Di động
export interface MenuItem {
  id: number;
  name: string;
  category_code: string;
  price: number;
  description: string;
  image: string;
  calories: number;
  spice_level: number;
  allergens: string;
  is_available: boolean;
  rating: number;
}

export interface TableItem {
  id: number;
  table_number: number;
  name: string;
  area: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'attention';
  current_order_total: number;
  seat_time?: string;
}

export interface CartItem {
  cartId: string;
  itemId: number;
  name: string;
  price: number;
  quantity: number;
  size: string;
  toppings: string[];
  note: string;
  added_by: string;
}

export const INITIAL_MENU: MenuItem[] = [
  {
    id: 1,
    category_code: 'appetizer',
    name: 'Gỏi Ngó Sen Tôm Thịt',
    price: 95000,
    description: 'Ngó sen tươi giòn, tôm sú bóc nõn cùng thịt ba chỉ đậm vị chua ngọt.',
    image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop',
    calories: 280,
    spice_level: 1,
    allergens: 'Hải sản',
    is_available: true,
    rating: 4.9
  },
  {
    id: 2,
    category_code: 'appetizer',
    name: 'Nem Lụi Huế Nướng Than Hoa',
    price: 85000,
    description: 'Thịt nướng thơm lừng cuộn que sả, chấm nước lèo mè đậu phộng gia truyền.',
    image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop',
    calories: 340,
    spice_level: 1,
    allergens: 'Đậu phộng',
    is_available: true,
    rating: 4.8
  },
  {
    id: 3,
    category_code: 'appetizer',
    name: 'Salad Cá Hồi Xông Khói',
    price: 125000,
    description: 'Cá hồi Na Uy thượng hạng xông khói kết hợp rau arugula và sốt chanh leo.',
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop',
    calories: 310,
    spice_level: 0,
    allergens: 'Hải sản',
    is_available: true,
    rating: 4.7
  },
  {
    id: 4,
    category_code: 'main',
    name: 'Bò Bít Tết Sốt Tiêu Đen',
    price: 215000,
    description: 'Thăn ngoại bò Úc áp chảo mềm mọng, sốt tiêu đen cay nồng ăn kèm khoai tây.',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop',
    calories: 580,
    spice_level: 2,
    allergens: 'Sữa',
    is_available: true,
    rating: 4.9
  },
  {
    id: 5,
    category_code: 'main',
    name: 'Sườn Heo Nướng Sốt BBQ Khói',
    price: 185000,
    description: 'Dẻ sườn non ướp mật ong và sốt BBQ đặc biệt, nướng chậm mềm tan trong miệng.',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop',
    calories: 620,
    spice_level: 1,
    allergens: '',
    is_available: true,
    rating: 4.8
  },
  {
    id: 6,
    category_code: 'main',
    name: 'Cơm Chiên Hải Sản Hoàng Kim',
    price: 115000,
    description: 'Hạt cơm dẻo tơi óng ánh trứng muối, tôm tươi, mực giòn và hành phi thơm lừng.',
    image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=600&auto=format&fit=crop',
    calories: 490,
    spice_level: 0,
    allergens: 'Hải sản',
    is_available: true,
    rating: 4.7
  },
  {
    id: 7,
    category_code: 'hotpot',
    name: 'Lẩu Thái Hải Sản Chua Cay',
    price: 299000,
    description: 'Nước lẩu cốt dừa béo ngậy, tôm càng xanh, mực ống, nấm linh chi và rau tổng hợp.',
    image: 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop',
    calories: 680,
    spice_level: 3,
    allergens: 'Hải sản',
    is_available: true,
    rating: 5.0
  },
  {
    id: 8,
    category_code: 'hotpot',
    name: 'Ba Chỉ Bò Mỹ Nướng Tảng',
    price: 179000,
    description: 'Ba chỉ bò Mỹ vân mỡ đều tăm tắp ướp sốt Tare Nhật Bản nướng xèo xèo.',
    image: 'https://images.unsplash.com/photo-1558030006-450675393462?w=600&auto=format&fit=crop',
    calories: 590,
    spice_level: 1,
    allergens: '',
    is_available: true,
    rating: 4.8
  },
  {
    id: 9,
    category_code: 'drinks',
    name: 'Trà Đào Cam Sả Tươi Mát',
    price: 45000,
    description: 'Trà đen thơm ủ lạnh cùng cam vàng Ai Cập, đào miếng giòn sần sật và sả thơm.',
    image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&auto=format&fit=crop',
    calories: 120,
    spice_level: 0,
    allergens: '',
    is_available: true,
    rating: 4.8
  },
  {
    id: 10,
    category_code: 'drinks',
    name: 'Sinh Tố Bơ Sầu Riêng Sữa Dừa',
    price: 58000,
    description: 'Bơ sáp Đắk Lắk dẻo quánh xay nhuyễn với cơm sầu riêng Ri6 và sữa béo ngậy.',
    image: 'https://images.unsplash.com/photo-1577805947697-89e18249d767?w=600&auto=format&fit=crop',
    calories: 290,
    spice_level: 0,
    allergens: 'Sữa',
    is_available: true,
    rating: 4.9
  },
  {
    id: 11,
    category_code: 'dessert',
    name: 'Chè Khúc Bạch Hạnh Nhân',
    price: 45000,
    description: 'Khúc bạch phô mai béo ngậy, nhãn lồng mọng nước và hạnh nhân rang giòn.',
    image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&auto=format&fit=crop',
    calories: 210,
    spice_level: 0,
    allergens: 'Sữa',
    is_available: true,
    rating: 4.9
  },
  {
    id: 12,
    category_code: 'dessert',
    name: 'Bánh Mousse Xoài Chanh Leo',
    price: 49000,
    description: 'Lớp bánh mềm mượt như mây, vị chua ngọt thanh tao giải ngấy sau bữa tiệc.',
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop',
    calories: 240,
    spice_level: 0,
    allergens: 'Sữa',
    is_available: true,
    rating: 4.8
  }
];

export const INITIAL_TABLES: TableItem[] = [
  { id: 1, table_number: 1, name: 'Bàn 01', area: 'Trong nhà', capacity: 2, status: 'available', current_order_total: 0 },
  { id: 2, table_number: 2, name: 'Bàn 02', area: 'Trong nhà', capacity: 4, status: 'occupied', current_order_total: 380000, seat_time: '35 phút trước' },
  { id: 3, table_number: 3, name: 'Bàn 03', area: 'Trong nhà', capacity: 4, status: 'attention', current_order_total: 510000, seat_time: '50 phút trước' },
  { id: 4, table_number: 4, name: 'Bàn 04', area: 'Trong nhà', capacity: 6, status: 'available', current_order_total: 0 },
  { id: 5, table_number: 5, name: 'Bàn 05 (VIP)', area: 'Phòng VIP', capacity: 8, status: 'occupied', current_order_total: 820000, seat_time: '1 giờ trước' },
  { id: 6, table_number: 6, name: 'Bàn 06 (VIP)', area: 'Phòng VIP', capacity: 10, status: 'reserved', current_order_total: 0, seat_time: '19:00' },
  { id: 7, table_number: 7, name: 'Bàn 07', area: 'Sân vườn', capacity: 4, status: 'available', current_order_total: 0 },
  { id: 8, table_number: 8, name: 'Bàn 08', area: 'Sân vườn', capacity: 4, status: 'occupied', current_order_total: 260000, seat_time: '20 phút trước' },
  { id: 9, table_number: 9, name: 'Bàn 09', area: 'Sân vườn', capacity: 6, status: 'available', current_order_total: 0 },
  { id: 10, table_number: 10, name: 'Bàn 10', area: 'Sân vườn', capacity: 8, status: 'reserved', current_order_total: 0, seat_time: '19:30' },
  { id: 11, table_number: 11, name: 'Bàn 11', area: 'Trong nhà', capacity: 4, status: 'available', current_order_total: 0 },
  { id: 12, table_number: 12, name: 'Bàn 12', area: 'Trong nhà', capacity: 6, status: 'available', current_order_total: 0 }
];

export const CATEGORIES = [
  { code: 'all', name: 'Tất cả món', icon: '🍽️' },
  { code: 'appetizer', name: 'Khai vị', icon: '🥗' },
  { code: 'main', name: 'Món chính', icon: '🥩' },
  { code: 'hotpot', name: 'Lẩu & Nướng', icon: '🍲' },
  { code: 'drinks', name: 'Đồ uống', icon: '🍹' },
  { code: 'dessert', name: 'Tráng miệng', icon: '🍨' }
];

export function formatVND(amount: number): string {
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
}
