<?php
// restaurant/install.php - Trình cài đặt tự động 1-Click Cơ sở dữ liệu Smart Restaurant POS
header('Content-Type: text/html; charset=utf-8');

$config = file_exists(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : [];
$host = $_POST['host'] ?? $config['db']['host'] ?? '127.0.0.1';
$port = $_POST['port'] ?? $config['db']['port'] ?? '3306';
$name = $_POST['name'] ?? $config['db']['name'] ?? 'smart_restaurant_pos';
$user = $_POST['user'] ?? $config['db']['user'] ?? 'root';
$pass = $_POST['pass'] ?? $config['db']['pass'] ?? '';

$message = '';
$status = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        $pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
        ]);

        $pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("USE `$name`");

        $sqlFile = __DIR__ . '/database.sql';
        if (file_exists($sqlFile)) {
            $sql = file_get_contents($sqlFile);
            $pdo->exec($sql);
            $status = 'success';
            $message = "🎉 Cài đặt & Khởi tạo cơ sở dữ liệu `$name` thành công! Bạn có thể sử dụng hệ thống ngay bây giờ.";
        } else {
            $status = 'error';
            $message = "❌ Không tìm thấy file `database.sql` trong thư mục.";
        }
    } catch (Exception $e) {
        $status = 'error';
        $message = "❌ Lỗi kết nối MySQL: " . htmlspecialchars($e->getMessage());
    }
}
?>
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cài Đặt Hệ Thống - Smart Restaurant POS</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700;900&display=swap" rel="stylesheet">
    <style>body { font-family: 'Be Vietnam Pro', sans-serif; }</style>
</head>
<body class="bg-gray-100 min-h-screen flex items-center justify-center p-4">
    <div class="max-w-md w-full bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-200">
        <div class="bg-gradient-to-r from-orange-600 to-amber-500 p-6 text-white text-center">
            <span class="text-4xl block mb-2">🍽️</span>
            <h1 class="text-2xl font-black">Smart Restaurant POS</h1>
            <p class="text-xs text-orange-100 mt-1">Trình cài đặt cơ sở dữ liệu tự động cho Tên miền & Hosting</p>
        </div>

        <div class="p-6">
            <?php if ($status === 'success'): ?>
                <div class="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold leading-relaxed mb-6">
                    <?= $message ?>
                </div>
                <div class="space-y-3">
                    <a href="index.php" class="block w-full py-3 bg-orange-600 hover:bg-orange-700 text-white text-center font-bold text-xs rounded-xl transition-all shadow">
                        Truy cập Ứng Dụng Ngay →
                    </a>
                    <a href="api.php?action=get_menu" target="_blank" class="block w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-center font-bold text-xs rounded-xl transition-all">
                        Kiểm tra API JSON
                    </a>
                </div>
            <?php else: ?>
                <?php if ($status === 'error'): ?>
                    <div class="p-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-xs font-bold leading-relaxed mb-4">
                        <?= $message ?>
                    </div>
                <?php endif; ?>

                <form method="POST" class="space-y-3">
                    <div>
                        <label class="text-xs font-bold text-gray-700 block mb-1">MySQL Host:</label>
                        <input type="text" name="host" value="<?= htmlspecialchars($host) ?>" class="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" required>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-gray-700 block mb-1">Cổng Port:</label>
                            <input type="text" name="port" value="<?= htmlspecialchars($port) ?>" class="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" required>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-gray-700 block mb-1">Tên Database:</label>
                            <input type="text" name="name" value="<?= htmlspecialchars($name) ?>" class="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" required>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-gray-700 block mb-1">Username:</label>
                            <input type="text" name="user" value="<?= htmlspecialchars($user) ?>" class="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold" required>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-gray-700 block mb-1">Password:</label>
                            <input type="password" name="pass" value="<?= htmlspecialchars($pass) ?>" class="w-full px-3 py-2 border rounded-xl text-xs font-mono font-bold">
                        </div>
                    </div>

                    <button type="submit" class="w-full mt-4 py-3 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs rounded-xl shadow-lg shadow-orange-500/20 transition-all">
                        ⚡ TIẾN HÀNH KHỞI TẠO CƠ SỞ DỮ LIỆU
                    </button>
                </form>
            <?php endif; ?>
        </div>

        <div class="p-4 bg-gray-50 border-t border-gray-100 text-center text-[10px] text-gray-400">
            Lưu ý: Sau khi cài đặt thành công trên tên miền chính thức, bạn nên xóa hoặc đổi tên file <code>install.php</code> để bảo mật.
        </div>
    </div>
</body>
</html>
