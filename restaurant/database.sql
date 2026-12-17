-- ==============================================================
-- CƠ SỞ DỮ LIỆU SMART RESTAURANT POS (HỆ THỐNG NHÀ HÀNG THÔNG MINH)
-- Dành cho cPanel, phpMyAdmin, MySQL 5.7+ / MariaDB 10.3+
-- Charset: utf8mb4_unicode_ci
-- ==============================================================

SET FOREIGN_KEY_CHECKS=0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+07:00";

-- --------------------------------------------------------------
-- 1. Bảng categories (Danh mục thực đơn)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `code` VARCHAR(50) UNIQUE NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `icon` VARCHAR(50) DEFAULT '🍽️'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `categories` (`code`, `name`, `icon`) VALUES
('appetizer', 'Khai Vị', '🥗'),
('main', 'Món Chính', '🥩'),
('hotpot', 'Lẩu & Nướng', '🍲'),
('drinks', 'Đồ Uống & Bar', '🍹'),
('dessert', 'Tráng Miệng', '🍰')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- --------------------------------------------------------------
-- 2. Bảng menu_items (Món ăn & Thực đơn tương tác)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `menu_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `category_code` VARCHAR(50) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `price` INT NOT NULL DEFAULT 0,
  `description` TEXT,
  `image` TEXT,
  `calories` INT DEFAULT 350,
  `spice_level` INT DEFAULT 0,
  `allergens` VARCHAR(255) DEFAULT '',
  `is_available` TINYINT(1) DEFAULT 1,
  `rating` DECIMAL(2,1) DEFAULT 4.8,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (`category_code`),
  INDEX (`is_available`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `menu_items` (`id`, `category_code`, `name`, `price`, `description`, `image`, `calories`, `spice_level`, `allergens`, `is_available`, `rating`) VALUES
(1, 'main', 'Bò Bít Tết Úc Sốt Tiêu Đen', 250000, 'Thịt thăn bò Úc nướng mềm, ăn kèm sốt tiêu đen Phú Quốc cay nồng, măng tây và khoai tây múi cau.', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop', 620, 1, 'Bơ sữa, Gluten', 1, 4.9),
(2, 'hotpot', 'Lẩu Thái Hải Sản Tom Yum', 320000, 'Nước dùng chua cay đậm vị cốt dừa sả ớt, kèm tôm càng, mực ống tươi, nghêu và rau nấm tươi.', 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&auto=format&fit=crop', 580, 2, 'Hải sản', 1, 4.8),
(3, 'main', 'Sườn Heo Nướng BBQ Tảng Lớn', 280000, 'Sườn non tẩm ướp sốt BBQ mật ong đậm đà nướng than hồng, bắp nướng mỡ hành.', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop', 750, 0, '', 1, 4.7),
(4, 'appetizer', 'Gỏi Cuốn Tôm Thịt Đặc Biệt', 85000, 'Tôm tươi, thịt ba chỉ luộc cuộn cùng bánh tráng, rau thơm, bún tươi chấm sốt tương đậu phộng.', 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=600&auto=format&fit=crop', 220, 0, 'Đậu phộng', 1, 4.9),
(5, 'drinks', 'Trà Đào Cam Sả Tươi', 45000, 'Trà đen ủ lạnh kết hợp đào miếng giòn ngọt, cam vàng mọng nước và sả tươi thanh mát giải nhiệt.', 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&auto=format&fit=crop', 120, 0, '', 1, 4.9),
(6, 'dessert', 'Bánh Tiramisu Ý Cacao', 65000, 'Bánh kem Mascarpone Ý mềm mịn xen kẽ cà phê Espresso đậm vị, phủ bột cacao nguyên chất.', 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600&auto=format&fit=crop', 380, 0, 'Bơ sữa, Trứng', 1, 4.8)
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- --------------------------------------------------------------
-- 3. Bảng restaurant_tables (Quản lý 12 bàn ăn)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `restaurant_tables` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `table_number` INT UNIQUE NOT NULL,
  `name` VARCHAR(50) NOT NULL,
  `area` VARCHAR(50) DEFAULT 'indoor',
  `capacity` INT DEFAULT 4,
  `status` ENUM('available', 'occupied', 'reserved', 'attention') DEFAULT 'available',
  `current_order_total` INT DEFAULT 0,
  `seat_time` VARCHAR(50) DEFAULT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (`status`),
  INDEX (`area`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `restaurant_tables` (`table_number`, `name`, `area`, `capacity`, `status`, `current_order_total`, `seat_time`) VALUES
(1, 'Bàn 01', 'indoor', 2, 'occupied', 335000, '45 phút trước'),
(2, 'Bàn 02', 'indoor', 4, 'occupied', 600000, '20 phút trước'),
(3, 'Bàn 03', 'indoor', 4, 'available', 0, NULL),
(4, 'Bàn 04', 'indoor', 6, 'available', 0, NULL),
(5, 'Bàn 05', 'garden', 4, 'attention', 250000, '15 phút trước'),
(6, 'Bàn 06', 'garden', 6, 'reserved', 0, '18:30 Hôm nay'),
(7, 'Bàn 07', 'garden', 8, 'available', 0, NULL),
(8, 'Bàn 08', 'garden', 4, 'available', 0, NULL),
(9, 'Bàn 09', 'vip', 10, 'occupied', 1250000, '1 giờ trước'),
(10, 'Bàn 10', 'vip', 8, 'available', 0, NULL),
(11, 'Bàn 11', 'vip', 6, 'available', 0, NULL),
(12, 'Bàn 12', 'vip', 12, 'available', 0, NULL)
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

-- --------------------------------------------------------------
-- 4. Bảng orders (Phiếu gọi món & Hóa đơn)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_code` VARCHAR(50) UNIQUE NOT NULL,
  `table_id` INT NOT NULL,
  `customer_name` VARCHAR(100) DEFAULT 'Khách tại bàn',
  `total_amount` INT NOT NULL DEFAULT 0,
  `discount_percent` INT DEFAULT 0,
  `discount_amount` INT DEFAULT 0,
  `vat_amount` INT DEFAULT 0,
  `final_amount` INT DEFAULT 0,
  `payment_method` VARCHAR(50) DEFAULT 'vietqr',
  `status` ENUM('pending', 'cooking', 'ready', 'served', 'completed', 'cancelled') DEFAULT 'pending',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (`table_id`),
  INDEX (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------
-- 5. Bảng order_items (Món chi tiết trong phiếu gọi món)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT NOT NULL,
  `table_id` INT NOT NULL,
  `item_id` INT NOT NULL,
  `item_name` VARCHAR(255) NOT NULL,
  `price` INT NOT NULL DEFAULT 0,
  `quantity` INT NOT NULL DEFAULT 1,
  `size` VARCHAR(50) DEFAULT 'Vừa (M)',
  `toppings` TEXT,
  `note` VARCHAR(255) DEFAULT '',
  `added_by` VARCHAR(100) DEFAULT 'Bạn',
  `status` ENUM('pending', 'cooking', 'ready', 'served') DEFAULT 'cooking',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (`order_id`),
  INDEX (`table_id`),
  INDEX (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------
-- 6. Bảng bookings (Đặt bàn trước trực tuyến)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bookings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `booking_code` VARCHAR(50) UNIQUE NOT NULL,
  `customer_name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `booking_date` DATE NOT NULL,
  `booking_time` VARCHAR(10) NOT NULL,
  `guests_count` INT NOT NULL DEFAULT 2,
  `area` VARCHAR(50) DEFAULT 'indoor',
  `table_id` INT DEFAULT NULL,
  `decor_package` VARCHAR(50) DEFAULT 'none',
  `deposit_amount` INT DEFAULT 0,
  `notes` TEXT,
  `status` ENUM('confirmed', 'checked_in', 'cancelled') DEFAULT 'confirmed',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (`phone`),
  INDEX (`booking_date`),
  INDEX (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `bookings` (`booking_code`, `customer_name`, `phone`, `booking_date`, `booking_time`, `guests_count`, `area`, `table_id`, `decor_package`, `notes`, `status`) VALUES
('BKG-VIP991', 'Trần Bảo Ngọc', '0912345678', CURDATE(), '18:30', 6, 'vip', 9, 'birthday', 'Tiệc sinh nhật, chuẩn bị nến thơm và bánh kem.', 'confirmed'),
('BKG-GARDEN2', 'Lê Hoàng Nam', '0988776655', CURDATE(), '19:00', 4, 'garden', 6, 'anniversary', 'Kỷ niệm ngày cưới, cần bàn thoáng mát ngắm đèn.', 'confirmed')
ON DUPLICATE KEY UPDATE `customer_name`=VALUES(`customer_name`);

-- --------------------------------------------------------------
-- 7. Bảng loyalty_members (Hội viên tích điểm)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `loyalty_members` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `phone` VARCHAR(20) UNIQUE NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `tier` ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
  `points` INT DEFAULT 0,
  `discount` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `loyalty_members` (`phone`, `name`, `tier`, `points`, `discount`) VALUES
('0901234567', 'Nguyễn Văn An', 'gold', 1450, 15),
('0987654321', 'Trần Thị Bình', 'platinum', 3820, 20),
('0912345678', 'Lê Minh Cường', 'silver', 720, 10),
('0933456789', 'Hoàng Mai Phương', 'bronze', 260, 5)
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`);

SET FOREIGN_KEY_CHECKS=1;
COMMIT;
