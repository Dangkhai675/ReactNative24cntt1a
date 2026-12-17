<?php
// Smart Restaurant POS - Navigation & Role Selector (PHP Entry Point)
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Smart POS - Hệ Thống Đặt Bàn & Gọi Món Tại Bàn</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    body {
      background-color: #0b0f19;
      color: #f8fafc;
      font-family: 'Plus Jakarta Sans', sans-serif;
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: center;
      margin: 0;
      padding: 20px;
    }
    .container {
      background: #151c2c;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 24px;
      padding: 36px;
      max-width: 480px;
      width: 100%;
      text-align: center;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5);
    }
    h1 {
      font-size: 26px;
      font-weight: 800;
      color: #f97316;
      margin-bottom: 8px;
    }
    p {
      color: #94a3b8;
      font-size: 14px;
      margin-bottom: 28px;
    }
    .role-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .role-btn {
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.08);
      color: white;
      text-decoration: none;
      padding: 16px 20px;
      border-radius: 16px;
      font-weight: 700;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      transition: all 0.2s ease;
    }
    .role-btn:hover {
      border-color: #f97316;
      background: linear-gradient(135deg, #1e293b, #2a1b14);
      transform: translateY(-2px);
    }
  </style>
</head>
<body>

  <div class="container">
    <h1>🚀 SMART POS (PHP)</h1>
    <p>Hệ thống đặt bàn & tự gọi món tại bàn qua mã QR động (PHP Version)</p>

    <div class="role-list">
      <a href="customer.php?table=05&token=sess-demo-123" class="role-btn">
        <span>📱 Khách Gọi Món (Customer QR)</span>
        <span style="color: #f97316;">→</span>
      </a>

      <a href="kitchen.php" class="role-btn">
        <span>👨‍🍳 Màn Hình Bếp (Kitchen KDS)</span>
        <span style="color: #f97316;">→</span>
      </a>

      <a href="admin.php" class="role-btn">
        <span>💳 Dashboard Thu Ngân & Admin</span>
        <span style="color: #f97316;">→</span>
      </a>
    </div>
  </div>

</body>
</html>
