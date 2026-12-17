<?php
// restaurant/config.php - Cấu hình hệ thống Smart Restaurant POS cho Tên miền & Web Server
// Hỗ trợ tự động đọc biến môi trường (Environment Variables) hoặc thiết lập thủ công

$dbHost = getenv('DB_HOST') ?: '127.0.0.1';
$dbPort = getenv('DB_PORT') ?: '3306';
$dbName = getenv('DB_NAME') ?: 'smart_restaurant_pos';
$dbUser = getenv('DB_USER') ?: 'root';
$dbPass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';

// Cấu hình ngân hàng VietQR
$vcbBank = 'VCB';
$vcbAccount = '9326986694';
$vcbAccountName = 'NGUYEN DANG KHAI';

return [
    'db' => [
        'host' => $dbHost,
        'port' => $dbPort,
        'name' => $dbName,
        'user' => $dbUser,
        'pass' => $dbPass,
        'charset' => 'utf8mb4'
    ],
    'vietqr' => [
        'bank' => $vcbBank,
        'account' => $vcbAccount,
        'name' => $vcbAccountName
    ]
];
