<?php
// restaurant/api.php - REST API cho Smart Restaurant POS kết nối trực tiếp MySQL
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/db.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';

try {
    switch ($action) {
        // 1. Lấy danh mục & danh sách món ăn
        case 'get_menu':
            $catCode = $_GET['category'] ?? 'all';
            if ($catCode === 'all') {
                $stmt = $pdo->query("SELECT * FROM `menu_items` ORDER BY `id` ASC");
            } else {
                $stmt = $pdo->prepare("SELECT * FROM `menu_items` WHERE `category_code` = ? ORDER BY `id` ASC");
                $stmt->execute([$catCode]);
            }
            $items = $stmt->fetchAll();

            $categories = $pdo->query("SELECT * FROM `categories` ORDER BY `id` ASC")->fetchAll();

            echo json_encode(['status' => 'success', 'data' => $items, 'categories' => $categories], JSON_UNESCAPED_UNICODE);
            break;

        // 2. Thêm món ăn mới vào Database
        case 'add_menu_item':
            $name = trim($_POST['name'] ?? '');
            $category_code = trim($_POST['category_code'] ?? 'main');
            $price = (int)($_POST['price'] ?? 0);
            $description = trim($_POST['description'] ?? '');
            $image = trim($_POST['image'] ?? 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop');
            $calories = (int)($_POST['calories'] ?? 350);
            $spice_level = (int)($_POST['spice_level'] ?? 0);
            $allergens = trim($_POST['allergens'] ?? '');

            if (empty($name) || $price <= 0) {
                echo json_encode(['status' => 'error', 'message' => 'Vui lòng nhập tên món và giá hợp lệ.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $stmt = $pdo->prepare("INSERT INTO `menu_items` (`category_code`, `name`, `price`, `description`, `image`, `calories`, `spice_level`, `allergens`, `is_available`, `rating`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 5.0)");
            $stmt->execute([$category_code, $name, $price, $description, $image, $calories, $spice_level, $allergens]);

            echo json_encode(['status' => 'success', 'message' => "Đã thêm món '$name' vào database thành công!", 'item_id' => $pdo->lastInsertId()], JSON_UNESCAPED_UNICODE);
            break;

        // 3. Lấy danh sách bàn & trạng thái
        case 'get_tables':
            $tables = $pdo->query("SELECT * FROM `restaurant_tables` ORDER BY `table_number` ASC")->fetchAll();
            echo json_encode(['status' => 'success', 'data' => $tables], JSON_UNESCAPED_UNICODE);
            break;

        // 4. Lấy đơn hàng hiện tại của bàn
        case 'get_table_orders':
            $tableId = (int)($_GET['table_id'] ?? 1);
            $order = $pdo->prepare("SELECT * FROM `orders` WHERE `table_id` = ? AND `status` != 'completed' AND `status` != 'cancelled' ORDER BY `id` DESC LIMIT 1");
            $order->execute([$tableId]);
            $currentOrder = $order->fetch();

            $items = [];
            if ($currentOrder) {
                $stmt = $pdo->prepare("SELECT * FROM `order_items` WHERE `order_id` = ? ORDER BY `id` ASC");
                $stmt->execute([$currentOrder['id']]);
                $items = $stmt->fetchAll();
            }

            echo json_encode(['status' => 'success', 'order' => $currentOrder, 'items' => $items], JSON_UNESCAPED_UNICODE);
            break;

        // 5. Khách gửi đơn gọi món qua QR (Lưu vào orders & order_items)
        case 'submit_qr_order':
            $rawInput = file_get_contents('php://input');
            $data = json_decode($rawInput, true);

            $tableId = (int)($data['table_id'] ?? 1);
            $customerName = trim($data['customer_name'] ?? 'Khách tại bàn');
            $cartItems = $data['items'] ?? [];

            if (empty($cartItems)) {
                echo json_encode(['status' => 'error', 'message' => 'Giỏ hàng đang trống!'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            // Tính tổng tiền các món mới
            $addTotal = 0;
            foreach ($cartItems as $it) {
                $addTotal += ($it['price'] * $it['quantity']);
            }

            // Tìm order đang mở của bàn này, nếu chưa có thì tạo mới
            $stmt = $pdo->prepare("SELECT * FROM `orders` WHERE `table_id` = ? AND `status` != 'completed' AND `status` != 'cancelled' LIMIT 1");
            $stmt->execute([$tableId]);
            $existingOrder = $stmt->fetch();

            if ($existingOrder) {
                $orderId = $existingOrder['id'];
                $newTotal = $existingOrder['total_amount'] + $addTotal;
                $pdo->prepare("UPDATE `orders` SET `total_amount` = ?, `status` = 'cooking', `updated_at` = NOW() WHERE `id` = ?")
                    ->execute([$newTotal, $orderId]);
            } else {
                $orderCode = 'ORD-' . date('ymd') . '-' . rand(100, 999);
                $stmt = $pdo->prepare("INSERT INTO `orders` (`order_code`, `table_id`, `customer_name`, `total_amount`, `status`) VALUES (?, ?, ?, ?, 'cooking')");
                $stmt->execute([$orderCode, $tableId, $customerName, $addTotal]);
                $orderId = $pdo->lastInsertId();
            }

            // Chèn từng món vào order_items
            $itemStmt = $pdo->prepare("INSERT INTO `order_items` (`order_id`, `table_id`, `item_id`, `item_name`, `price`, `quantity`, `size`, `toppings`, `note`, `added_by`, `status`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'cooking')");

            foreach ($cartItems as $item) {
                $itemStmt->execute([
                    $orderId,
                    $tableId,
                    $item['itemId'] ?? $item['id'] ?? 0,
                    $item['name'],
                    $item['price'],
                    $item['quantity'] ?? 1,
                    $item['size'] ?? 'Vừa (M)',
                    is_array($item['toppings'] ?? '') ? implode(', ', array_column($item['toppings'], 'name')) : ($item['toppings'] ?? ''),
                    $item['note'] ?? '',
                    $item['added_by'] ?? 'Bạn'
                ]);
            }

            // Cập nhật trạng thái bàn thành occupied và tổng tiền
            $totalStmt = $pdo->prepare("SELECT SUM(price * quantity) FROM `order_items` WHERE `order_id` = ?");
            $totalStmt->execute([$orderId]);
            $currentTotal = $totalStmt->fetchColumn() ?: 0;

            $pdo->prepare("UPDATE `restaurant_tables` SET `status` = 'occupied', `current_order_total` = ?, `seat_time` = IFNULL(seat_time, 'Vừa ngồi') WHERE `id` = ?")
                ->execute([$currentTotal, $tableId]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Đã gửi thực đơn xuống Bếp thành công!',
                'order_id' => $orderId,
                'total' => $currentTotal
            ], JSON_UNESCAPED_UNICODE);
            break;

        // 6. Đặt bàn trực tuyến
        case 'submit_booking':
            $rawInput = file_get_contents('php://input');
            $data = json_decode($rawInput, true);

            $customerName = trim($data['customer_name'] ?? '');
            $phone = trim($data['phone'] ?? '');
            $bookingDate = $data['booking_date'] ?? date('Y-m-d');
            $bookingTime = $data['booking_time'] ?? '18:30';
            $guestsCount = (int)($data['guests_count'] ?? 2);
            $area = $data['area'] ?? 'indoor';
            $tableId = (int)($data['table_id'] ?? 6);
            $decorPackage = $data['decor_package'] ?? 'none';
            $notes = trim($data['notes'] ?? '');

            if (empty($customerName) || empty($phone)) {
                echo json_encode(['status' => 'error', 'message' => 'Vui lòng nhập họ tên và số điện thoại!'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $bookingCode = 'BKG-' . strtoupper(substr(md5(uniqid()), 0, 6));

            $stmt = $pdo->prepare("INSERT INTO `bookings` (`booking_code`, `customer_name`, `phone`, `booking_date`, `booking_time`, `guests_count`, `area`, `table_id`, `decor_package`, `notes`, `status`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')");
            $stmt->execute([$bookingCode, $customerName, $phone, $bookingDate, $bookingTime, $guestsCount, $area, $tableId, $decorPackage, $notes]);

            // Đổi trạng thái bàn thành reserved
            $pdo->prepare("UPDATE `restaurant_tables` SET `status` = 'reserved', `seat_time` = ? WHERE `id` = ?")
                ->execute(["$bookingTime Hôm nay", $tableId]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Đặt bàn thành công! Mã xác nhận của bạn là: ' . $bookingCode,
                'booking_code' => $bookingCode
            ], JSON_UNESCAPED_UNICODE);
            break;

        // 7. Bếp: Lấy danh sách phiếu gọi món (KDS)
        case 'get_kitchen_orders':
            $stmt = $pdo->query("SELECT o.id as order_id, o.order_code, o.table_id, o.customer_name, o.created_at, o.status as order_status, t.name as table_name 
                                 FROM `orders` o 
                                 JOIN `restaurant_tables` t ON o.table_id = t.id 
                                 WHERE o.status IN ('pending', 'cooking', 'ready') 
                                 ORDER BY o.created_at ASC");
            $orders = $stmt->fetchAll();

            foreach ($orders as &$ord) {
                $itStmt = $pdo->prepare("SELECT * FROM `order_items` WHERE `order_id` = ?");
                $itStmt->execute([$ord['order_id']]);
                $ord['items'] = $itStmt->fetchAll();
            }

            echo json_encode(['status' => 'success', 'data' => $orders], JSON_UNESCAPED_UNICODE);
            break;

        // 8. Bếp: Đổi trạng thái món / phiếu (bắt đầu nấu -> hoàn thành -> đã bưng)
        case 'update_kitchen_status':
            $orderId = (int)($_POST['order_id'] ?? 0);
            $newStatus = $_POST['status'] ?? 'ready'; // cooking, ready, served

            $pdo->prepare("UPDATE `orders` SET `status` = ?, `updated_at` = NOW() WHERE `id` = ?")->execute([$newStatus, $orderId]);
            $pdo->prepare("UPDATE `order_items` SET `status` = ? WHERE `order_id` = ?")->execute([$newStatus, $orderId]);

            echo json_encode(['status' => 'success', 'message' => "Đã cập nhật trạng thái phiếu thành '$newStatus'!"], JSON_UNESCAPED_UNICODE);
            break;

        // 9. Bếp: Báo hết hàng / Còn hàng (Sold-out toggle)
        case 'toggle_sold_out':
            $itemId = (int)($_POST['item_id'] ?? 0);
            $stmt = $pdo->prepare("SELECT `is_available`, `name` FROM `menu_items` WHERE `id` = ?");
            $stmt->execute([$itemId]);
            $item = $stmt->fetch();

            if (!$item) {
                echo json_encode(['status' => 'error', 'message' => 'Không tìm thấy món ăn!'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $newAvailable = $item['is_available'] ? 0 : 1;
            $pdo->prepare("UPDATE `menu_items` SET `is_available` = ? WHERE `id` = ?")->execute([$newAvailable, $itemId]);

            $msg = $newAvailable ? "Món '{$item['name']}' đã mở bán trở lại!" : "Món '{$item['name']}' đã được đánh dấu TẠM HẾT (Sold-out)!";
            echo json_encode(['status' => 'success', 'message' => $msg, 'is_available' => $newAvailable], JSON_UNESCAPED_UNICODE);
            break;

        // 10. Khách gọi nhân viên hoặc yêu cầu thanh toán
        case 'request_attention':
            $tableId = (int)($_POST['table_id'] ?? 1);
            $type = $_POST['type'] ?? 'waiter'; // waiter / payment
            $pdo->prepare("UPDATE `restaurant_tables` SET `status` = 'attention' WHERE `id` = ?")->execute([$tableId]);

            $msg = ($type === 'payment') ? 'Bàn đã gửi yêu cầu thanh toán!' : 'Bàn đã gọi nhân viên phục vụ!';
            echo json_encode(['status' => 'success', 'message' => $msg], JSON_UNESCAPED_UNICODE);
            break;

        // 11. Thu ngân: Thanh toán bàn (Checkout)
        case 'checkout_table':
            $tableId = (int)($_POST['table_id'] ?? 1);
            $discountPercent = (int)($_POST['discount_percent'] ?? 0);
            $paymentMethod = $_POST['payment_method'] ?? 'vietqr'; // cash, vietqr, card

            $stmt = $pdo->prepare("SELECT * FROM `orders` WHERE `table_id` = ? AND `status` != 'completed' AND `status` != 'cancelled' ORDER BY `id` DESC LIMIT 1");
            $stmt->execute([$tableId]);
            $order = $stmt->fetch();

            if (!$order) {
                echo json_encode(['status' => 'error', 'message' => 'Bàn này hiện không có đơn hàng cần thanh toán!'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $subtotal = $order['total_amount'];
            $discountAmount = (int)($subtotal * ($discountPercent / 100));
            $afterDiscount = $subtotal - $discountAmount;
            $vatAmount = (int)($afterDiscount * 0.08); // 8% VAT
            $finalAmount = $afterDiscount + $vatAmount;

            $pdo->prepare("UPDATE `orders` SET `discount_percent` = ?, `discount_amount` = ?, `vat_amount` = ?, `final_amount` = ?, `payment_method` = ?, `status` = 'completed', `updated_at` = NOW() WHERE `id` = ?")
                ->execute([$discountPercent, $discountAmount, $vatAmount, $finalAmount, $paymentMethod, $order['id']]);

            // Trả bàn về trạng thái available
            $pdo->prepare("UPDATE `restaurant_tables` SET `status` = 'available', `current_order_total` = 0, `seat_time` = NULL WHERE `id` = ?")
                ->execute([$tableId]);

            echo json_encode([
                'status' => 'success',
                'message' => 'Thanh toán thành công hóa đơn ' . $order['order_code'],
                'data' => [
                    'order_code' => $order['order_code'],
                    'subtotal' => $subtotal,
                    'discount_amount' => $discountAmount,
                    'vat_amount' => $vatAmount,
                    'final_amount' => $finalAmount,
                    'payment_method' => $paymentMethod
                ]
            ], JSON_UNESCAPED_UNICODE);
            break;

        // 12. Tra cứu thành viên Loyalty bằng số điện thoại
        case 'check_loyalty':
            $phone = trim($_GET['phone'] ?? '');
            $stmt = $pdo->prepare("SELECT * FROM `loyalty_members` WHERE `phone` = ? LIMIT 1");
            $stmt->execute([$phone]);
            $member = $stmt->fetch();

            if ($member) {
                echo json_encode(['status' => 'success', 'data' => $member], JSON_UNESCAPED_UNICODE);
            } else {
                echo json_encode(['status' => 'not_found', 'message' => 'Số điện thoại chưa đăng ký hội viên.'], JSON_UNESCAPED_UNICODE);
            }
            break;

        // 13. Thống kê Analytics cho POS
        case 'get_analytics':
            $todayRevenue = $pdo->query("SELECT SUM(final_amount) FROM `orders` WHERE `status` = 'completed'")->fetchColumn() ?: 2450000;
            $completedOrders = $pdo->query("SELECT COUNT(*) FROM `orders` WHERE `status` = 'completed'")->fetchColumn() ?: 14;
            $activeTables = $pdo->query("SELECT COUNT(*) FROM `restaurant_tables` WHERE `status` = 'occupied'")->fetchColumn() ?: 3;
            $upcomingBookings = $pdo->query("SELECT COUNT(*) FROM `bookings` WHERE `status` = 'confirmed'")->fetchColumn() ?: 4;

            // Top sellers
            $topItems = $pdo->query("SELECT name, price, rating, calories FROM `menu_items` ORDER BY `rating` DESC LIMIT 5")->fetchAll();

            echo json_encode([
                'status' => 'success',
                'data' => [
                    'revenue' => (int)$todayRevenue,
                    'completed_orders' => (int)$completedOrders,
                    'active_tables' => (int)$activeTables,
                    'upcoming_bookings' => (int)$upcomingBookings,
                    'top_sellers' => $topItems
                ]
            ], JSON_UNESCAPED_UNICODE);
            break;

        default:
            echo json_encode(['status' => 'error', 'message' => 'Hành động không hợp lệ!'], JSON_UNESCAPED_UNICODE);
            break;
    }
} catch (Exception $e) {
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
