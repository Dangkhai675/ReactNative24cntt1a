import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding for Smart Restaurant POS...');

  // 1. Clean existing records
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.tableSession.deleteMany();
  await prisma.productOption.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.table.deleteMany();
  await prisma.user.deleteMany();

  // 2. Create Users
  const hashedPassword = await bcrypt.hash('123456', 10);

  const admin = await prisma.user.create({
    data: {
      username: 'admin',
      password: hashedPassword,
      fullName: 'Quản Trị Viên (Admin)',
      role: 'ADMIN',
    },
  });

  const cashier = await prisma.user.create({
    data: {
      username: 'cashier',
      password: hashedPassword,
      fullName: 'Thu Ngân 01',
      role: 'CASHIER',
    },
  });

  const kitchen = await prisma.user.create({
    data: {
      username: 'kitchen',
      password: hashedPassword,
      fullName: 'Bếp Trưởng',
      role: 'KITCHEN',
    },
  });

  console.log('✅ Created default users: admin, cashier, kitchen (password: 123456)');

  // 3. Create 12 Restaurant Tables
  for (let i = 1; i <= 12; i++) {
    const tableNumber = i;
    const qrToken = `qr-token-table-${i.toString().padStart(2, '0')}-${Date.now()}`;
    await prisma.table.create({
      data: {
        tableNumber,
        qrToken,
        capacity: i <= 4 ? 4 : i <= 8 ? 6 : 10,
        status: i === 2 || i === 5 ? 'OCCUPIED' : 'AVAILABLE',
      },
    });
  }
  console.log('✅ Created 12 restaurant tables with dynamic QR tokens');

  // 4. Create Categories
  const catKhaiVi = await prisma.category.create({
    data: { name: '🥗 Khai Vị', description: 'Các món nhẹ bụng mở đầu bữa ăn', displayOrder: 1 },
  });
  const catMonChinh = await prisma.category.create({
    data: { name: '🥩 Món Chính', description: 'Món ăn đặc sắc phong phú', displayOrder: 2 },
  });
  const catDoUong = await prisma.category.create({
    data: { name: '🍹 Đồ Uống', description: 'Trà tươi, nước ép & cà phê', displayOrder: 3 },
  });
  const catTrangMieng = await prisma.category.create({
    data: { name: '🍨 Tráng Miệng', description: 'Kem, chè & hoa quả mùa', displayOrder: 4 },
  });

  // 5. Create Products & Options
  const p1 = await prisma.product.create({
    data: {
      categoryId: catMonChinh.id,
      name: 'Lẩu Thái Hải Sản TomYum',
      description: 'Nước lẩu TomYum đậm đà thơm mùi sả chanh, kèm mực, tôm tươi & nghêu.',
      price: 299000,
      imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=500',
      options: {
        create: [
          { optionName: 'Kích thước Nhỏ (2 người)', priceAdjustment: 0 },
          { optionName: 'Kích thước Lớn (4 người)', priceAdjustment: 100000 },
          { optionName: 'Thêm đĩa Tôm Sú tươi', priceAdjustment: 50000 },
        ],
      },
    },
  });

  const p2 = await prisma.product.create({
    data: {
      categoryId: catMonChinh.id,
      name: 'Bò Mỹ Nướng Sốt Tiêu Xanh',
      description: 'Thịt bò Ribeye Mỹ mềm ngọt nướng trên than hoa kèm sốt tiêu xanh đậm đà.',
      price: 189000,
      imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500',
      options: {
        create: [
          { optionName: 'Độ chín: Chín vừa (Medium)', priceAdjustment: 0 },
          { optionName: 'Độ chín: Chín kỹ (Well-done)', priceAdjustment: 0 },
          { optionName: 'Thêm Sốt Tiêu Xanh đặc biệt', priceAdjustment: 20000 },
        ],
      },
    },
  });

  const p3 = await prisma.product.create({
    data: {
      categoryId: catKhaiVi.id,
      name: 'Gỏi Cuốn Tôm Thịt (4 Cuốn)',
      description: 'Tôm tươi cuộn bánh tráng, rau sống thanh mát kèm nước chấm tương đen dừa.',
      price: 65000,
      imageUrl: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=500',
    },
  });

  const p4 = await prisma.product.create({
    data: {
      categoryId: catDoUong.id,
      name: 'Trà Đào Cam Sả Tươi',
      description: 'Vị trà đào thanh mát kết hợp hương cam sả tươi sảng khoái ngày hè.',
      price: 45000,
      imageUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=500',
      options: {
        create: [
          { optionName: '70% Đá / 50% Đường', priceAdjustment: 0 },
          { optionName: 'Thêm Thạch Đào miếng', priceAdjustment: 10000 },
        ],
      },
    },
  });

  const p5 = await prisma.product.create({
    data: {
      categoryId: catTrangMieng.id,
      name: 'Kem Bơ Sáp Dừa Tươi',
      description: 'Bơ dầm mịn sánh ăn kèm kem dừa béo mậy & dừa khô sấy giòn tan.',
      price: 39000,
      imageUrl: 'https://images.unsplash.com/photo-1570197788417-0e82375c9371?w=500',
    },
  });

  console.log('✅ Created sample categories, products, and options');
  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
