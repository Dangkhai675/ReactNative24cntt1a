<?php
// restaurant/db.php - Kết nối cơ sở dữ liệu MySQL và tự động khởi tạo bảng & dữ liệu
$config = file_exists(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];

$host = $config['db']['host'] ?? '127.0.0.1';
$port = $config['db']['port'] ?? '3306';
$user = $config['db']['user'] ?? 'root';
$pass = $config['db']['pass'] ?? '';
$dbname = $config['db']['name'] ?? 'smart_restaurant_pos';

try {
    // 1. Kết nối MySQL server
    $pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);

    // 2. Tạo database nếu chưa có
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$dbname` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `$dbname`");

    // 3. Tạo bảng categories
    $pdo->exec("CREATE TABLE IF NOT EXISTS `categories` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `code` VARCHAR(50) UNIQUE NOT NULL,
        `name` VARCHAR(100) NOT NULL,
        `icon` VARCHAR(50) DEFAULT '🍽️'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 4. Tạo bảng menu_items
    $pdo->exec("CREATE TABLE IF NOT EXISTS `menu_items` (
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
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 5. Tạo bảng restaurant_tables
    $pdo->exec("CREATE TABLE IF NOT EXISTS `restaurant_tables` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `table_number` INT UNIQUE NOT NULL,
        `name` VARCHAR(50) NOT NULL,
        `area` VARCHAR(50) DEFAULT 'indoor',
        `capacity` INT DEFAULT 4,
        `status` ENUM('available', 'occupied', 'reserved', 'attention') DEFAULT 'available',
        `current_order_total` INT DEFAULT 0,
        `seat_time` VARCHAR(50) DEFAULT NULL,
        `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 6. Tạo bảng orders
    $pdo->exec("CREATE TABLE IF NOT EXISTS `orders` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `order_code` VARCHAR(50) UNIQUE NOT NULL,
        `table_id` INT NOT NULL,
        `customer_name` VARCHAR(100) DEFAULT 'Khách tại bàn',
        `total_amount` INT DEFAULT 0,
        `discount_percent` INT DEFAULT 0,
        `discount_amount` INT DEFAULT 0,
        `vat_amount` INT DEFAULT 0,
        `final_amount` INT DEFAULT 0,
        `payment_method` VARCHAR(50) DEFAULT 'cash',
        `status` ENUM('pending', 'cooking', 'ready', 'served', 'completed', 'cancelled') DEFAULT 'pending',
        `notes` TEXT,
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 7. Tạo bảng order_items
    $pdo->exec("CREATE TABLE IF NOT EXISTS `order_items` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `order_id` INT NOT NULL,
        `table_id` INT NOT NULL,
        `item_id` INT NOT NULL,
        `item_name` VARCHAR(255) NOT NULL,
        `price` INT NOT NULL,
        `quantity` INT NOT NULL DEFAULT 1,
        `size` VARCHAR(50) DEFAULT 'Vừa (M)',
        `toppings` VARCHAR(255) DEFAULT '',
        `note` TEXT,
        `added_by` VARCHAR(100) DEFAULT 'Bạn',
        `status` ENUM('pending', 'cooking', 'ready', 'served') DEFAULT 'pending',
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 8. Tạo bảng bookings
    $pdo->exec("CREATE TABLE IF NOT EXISTS `bookings` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `booking_code` VARCHAR(50) UNIQUE NOT NULL,
        `customer_name` VARCHAR(100) NOT NULL,
        `phone` VARCHAR(20) NOT NULL,
        `booking_date` DATE NOT NULL,
        `booking_time` VARCHAR(20) NOT NULL,
        `guests_count` INT NOT NULL DEFAULT 2,
        `area` VARCHAR(50) DEFAULT 'indoor',
        `table_id` INT DEFAULT NULL,
        `decor_package` VARCHAR(100) DEFAULT 'none',
        `pre_orders` TEXT,
        `notes` TEXT,
        `status` ENUM('confirmed', 'seated', 'cancelled') DEFAULT 'confirmed',
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 9. Tạo bảng loyalty_members
    $pdo->exec("CREATE TABLE IF NOT EXISTS `loyalty_members` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `phone` VARCHAR(20) UNIQUE NOT NULL,
        `name` VARCHAR(100) NOT NULL,
        `tier` ENUM('bronze', 'silver', 'gold', 'platinum') DEFAULT 'bronze',
        `points` INT DEFAULT 0,
        `discount` INT DEFAULT 5,
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // 10. Tạo bảng users (nhân viên & quản lý)
    $pdo->exec("CREATE TABLE IF NOT EXISTS `users` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `username` VARCHAR(50) UNIQUE NOT NULL,
        `password` VARCHAR(255) NOT NULL,
        `full_name` VARCHAR(100) NOT NULL,
        `role` ENUM('admin', 'pos', 'kitchen') DEFAULT 'pos',
        `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

    // ================= SEED DỮ LIỆU BAN ĐẦU NẾU TRỐNG =================
    // Categories
    $chkCat = $pdo->query("SELECT COUNT(*) FROM `categories`")->fetchColumn();
    if ($chkCat == 0) {
        $cats = [
            ['appetizer', 'Khai vị', '🥗'],
            ['main', 'Món chính', '🥩'],
            ['hotpot', 'Lẩu & Nướng', '🍲'],
            ['drinks', 'Đồ uống', '🍹'],
            ['dessert', 'Tráng miệng', '🍨']
        ];
        $st = $pdo->prepare("INSERT INTO `categories` (`code`, `name`, `icon`) VALUES (?, ?, ?)");
        foreach ($cats as $c) $st->execute($c);
    }

    // Menu Items (16 món chuẩn đẹp)
    $chkMenu = $pdo->query("SELECT COUNT(*) FROM `menu_items`")->fetchColumn();
    if ($chkMenu == 0) {
        $items = [
            ['appetizer', 'Gỏi Ngó Sen Tôm Thịt', 95000, 'Ngó sen tươi giòn, tôm sú bóc nõn cùng thịt ba chỉ đậm vị chua ngọt.', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&auto=format&fit=crop', 280, 1, 'Hải sản', 1, 4.9],
            ['appetizer', 'Nem Lụi Huế Nướng Than Hoa', 85000, 'Thịt nướng thơm lừng cuộn que sả, chấm nước lèo mè đậu phộng gia truyền.', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop', 340, 1, 'Đậu phộng', 1, 4.8],
            ['appetizer', 'Salad Cá Hồi Xông Khói', 125000, 'Cá hồi Na Uy thượng hạng xông khói kết hợp rau arugula và sốt chanh leo.', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop', 310, 0, 'Hải sản', 1, 4.7],
            ['main', 'Bò Bít Tết Sốt Tiêu Đen', 215000, 'Thăn ngoại bò Úc áp chảo mềm mọng, sốt tiêu đen cay nồng ăn kèm khoai tây nghiền.', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop', 580, 2, 'Sữa', 1, 4.9],
            ['main', 'Sườn Heo Nướng Sốt BBQ Khói', 185000, 'Dẻ sườn non ướp mật ong và sốt BBQ đặc biệt, nướng chậm mềm tan trong miệng.', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop', 620, 1, '', 1, 4.8],
            ['main', 'Cơm Chiên Hải Sản Hoàng Kim', 115000, 'Hạt cơm dẻo tơi óng ánh trứng muối, tôm tươi, mực giòn và hành phi thơm lừng.', 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=600&auto=format&fit=crop', 490, 0, 'Hải sản', 1, 4.7],
            ['main', 'Gà Đồi Nướng Muối Ớt Lá Chanh', 165000, 'Gà tre thả vườn thịt săn chắc, da giòn cay rực rỡ thơm nồng hương lá chanh.', 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=600&auto=format&fit=crop', 510, 3, '', 1, 4.8],
            ['hotpot', 'Lẩu Thái Hải Sản Chua Cay', 299000, 'Nước lẩu cốt dừa béo ngậy, tôm càng xanh, mực ống, nấm linh chi và rau tổng hợp.', 'https://images.unsplash.com/photo-1547496502-affa22d38842?w=600&auto=format&fit=crop', 680, 3, 'Hải sản', 1, 5.0],
            ['hotpot', 'Lẩu Nấm Chim Câu Bổ Dưỡng', 345000, 'Chim câu hầm kỳ tử, táo đỏ, đông trùng hạ thảo cùng 6 loại nấm tươi quý.', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&auto=format&fit=crop', 420, 0, '', 1, 4.9],
            ['hotpot', 'Ba Chỉ Bò Mỹ Nướng Tảng', 179000, 'Ba chỉ bò Mỹ vân mỡ đều tăm tắp ướp sốt Tare Nhật Bản nướng xèo xèo.', 'https://images.unsplash.com/photo-1558030006-450675393462?w=600&auto=format&fit=crop', 590, 1, '', 1, 4.8],
            ['drinks', 'Trà Đào Cam Sả Tươi Mát', 45000, 'Trà đen thơm ủ lạnh cùng cam vàng Ai Cập, đào miếng giòn sần sật và sả đập dập.', 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&auto=format&fit=crop', 120, 0, '', 1, 4.8],
            ['drinks', 'Nước Ép Dưa Hấu Bạc Hà', 42000, '100% dưa hấu nguyên chất ép lạnh, không thêm đường, the mát lá bạc hà tự nhiên.', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600&auto=format&fit=crop', 95, 0, '', 1, 4.7],
            ['drinks', 'Sinh Tố Bơ Sầu Riêng Sữa Dừa', 58000, 'Bơ sáp Đắk Lắk dẻo quánh xay nhuyễn với cơm sầu riêng Ri6 và sữa béo ngậy.', 'https://images.unsplash.com/photo-1577805947697-89e18249d767?w=600&auto=format&fit=crop', 290, 0, 'Sữa', 1, 4.9],
            ['drinks', 'Bia Thủ Công Jasmine IPA', 65000, 'Bia craft lên men tự nhiên với hoa bia nhập khẩu và hương hoa lài tinh tế.', 'https://images.unsplash.com/photo-1608270119864-70498b049b49?w=600&auto=format&fit=crop', 180, 0, '', 1, 4.6],
            ['dessert', 'Chè Khúc Bạch Hạnh Nhân', 45000, 'Khúc bạch phô mai béo ngậy, nhãn lồng mọng nước và hạnh nhân rang giòn.', 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&auto=format&fit=crop', 210, 0, 'Sữa', 1, 4.9],
            ['dessert', 'Bánh Mousse Xoài Chanh Leo', 49000, 'Lớp bánh mềm mượt như mây, vị chua ngọt thanh tao giải ngấy sau bữa tiệc.', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop', 240, 0, 'Sữa', 1, 4.8]
        ];
        $st = $pdo->prepare("INSERT INTO `menu_items` (`category_code`, `name`, `price`, `description`, `image`, `calories`, `spice_level`, `allergens`, `is_available`, `rating`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        foreach ($items as $it) $st->execute($it);
    }

    // 12 Bàn ăn
    $chkTbl = $pdo->query("SELECT COUNT(*) FROM `restaurant_tables`")->fetchColumn();
    if ($chkTbl == 0) {
        $tables = [
            [1, 'Bàn 01', 'indoor', 2, 'available', 0, NULL],
            [2, 'Bàn 02', 'indoor', 4, 'occupied', 380000, '35 phút trước'],
            [3, 'Bàn 03', 'indoor', 4, 'attention', 510000, '50 phút trước'],
            [4, 'Bàn 04', 'indoor', 6, 'available', 0, NULL],
            [5, 'Bàn 05 (VIP)', 'vip', 8, 'occupied', 820000, '1 giờ trước'],
            [6, 'Bàn 06 (VIP)', 'vip', 10, 'reserved', 0, '19:00 Hôm nay'],
            [7, 'Bàn 07', 'garden', 4, 'available', 0, NULL],
            [8, 'Bàn 08', 'garden', 4, 'occupied', 260000, '20 phút trước'],
            [9, 'Bàn 09', 'garden', 6, 'available', 0, NULL],
            [10, 'Bàn 10', 'garden', 8, 'reserved', 0, '19:30 Hôm nay'],
            [11, 'Bàn 11', 'indoor', 4, 'available', 0, NULL],
            [12, 'Bàn 12', 'indoor', 6, 'available', 0, NULL]
        ];
        $st = $pdo->prepare("INSERT INTO `restaurant_tables` (`table_number`, `name`, `area`, `capacity`, `status`, `current_order_total`, `seat_time`) VALUES (?, ?, ?, ?, ?, ?, ?)");
        foreach ($tables as $t) $st->execute($t);
    }

    // Loyalty members
    $chkLoyal = $pdo->query("SELECT COUNT(*) FROM `loyalty_members`")->fetchColumn();
    if ($chkLoyal == 0) {
        $members = [
            ['0901234567', 'Nguyễn Văn An', 'gold', 1450, 15],
            ['0987654321', 'Trần Thị Bình', 'platinum', 3820, 20],
            ['0912345678', 'Lê Minh Cường', 'silver', 720, 10],
            ['0933456789', 'Hoàng Mai Phương', 'bronze', 260, 5],
            ['0977112233', 'Đặng Quốc Huy', 'platinum', 5100, 20]
        ];
        $st = $pdo->prepare("INSERT INTO `loyalty_members` (`phone`, `name`, `tier`, `points`, `discount`) VALUES (?, ?, ?, ?, ?)");
        foreach ($members as $m) $st->execute($m);
    }

    // Users (admin / pos / kitchen)
    $chkUsers = $pdo->query("SELECT COUNT(*) FROM `users`")->fetchColumn();
    if ($chkUsers == 0) {
        $users = [
            ['admin', 'admin123', 'Quản Lý Trưởng', 'admin'],
            ['pos', 'pos123', 'Thu Ngân 01', 'pos'],
            ['kitchen', 'bep123', 'Bếp Trưởng Tuấn', 'kitchen']
        ];
        $st = $pdo->prepare("INSERT INTO `users` (`username`, `password`, `full_name`, `role`) VALUES (?, ?, ?, ?)");
        foreach ($users as $u) $st->execute($u);
    }

} catch (PDOException $e) {
    die(json_encode([
        'status' => 'error',
        'message' => 'Lỗi kết nối cơ sở dữ liệu: ' . $e->getMessage()
    ], JSON_UNESCAPED_UNICODE));
}
