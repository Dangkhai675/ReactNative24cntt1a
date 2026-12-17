<?php
// Admin & Cashier Dashboard (PHP Version)
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Smart POS - Dashboard Thu Ngân & Admin (PHP)</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #090d16;
      --card: #1c2541;
      --border: rgba(255, 255, 255, 0.08);
      --primary: #f97316;
      --green: #10b981;
      --text: #f8fafc;
      --text-sub: #94a3b8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', sans-serif; }
    body { background-color: var(--bg); color: var(--text); min-height: 100vh; padding: 28px; }

    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 20px; }
    .card {
      background: var(--card); border: 1px solid var(--border); border-radius: 20px;
      padding: 20px; display: flex; flex-direction: column; gap: 14px;
    }
    .btn {
      background: rgba(249, 115, 22, 0.15); color: var(--primary); border: 1px solid rgba(249, 115, 22, 0.3);
      padding: 10px; border-radius: 12px; font-weight: 700; cursor: pointer; text-align: center;
    }
  </style>
</head>
<body>

  <div class="header">
    <div>
      <h2 style="font-size: 24px; font-weight: 800; color: var(--primary);">🚀 DASHBOARD THU NGÂN (PHP VERSION)</h2>
      <p style="color: var(--text-sub); font-size: 13px;">Quản lý sơ đồ bàn & xuất hóa đơn thanh toán VietQR động</p>
    </div>
    <span style="color: var(--green); font-weight: 700;">● Server PHP Active</span>
  </div>

  <div class="grid">
    <div class="card" style="border-color: var(--primary);">
      <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 20px;">
        <span>BÀN 05</span>
        <span style="font-size: 12px; color: var(--primary);">● Đang ăn</span>
      </div>
      <div>
        <div style="font-size: 12px; color: var(--text-sub);">Tạm tính:</div>
        <div style="font-size: 20px; font-weight: 800; color: var(--primary);">344.000 ₫</div>
      </div>
      <button class="btn" onclick="openVietQR('BILL-8821', 344000)">💳 Thanh Toán VietQR</button>
    </div>

    <div class="card">
      <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 20px;">
        <span>BÀN 02</span>
        <span style="font-size: 12px; color: var(--primary);">● Đang ăn</span>
      </div>
      <div>
        <div style="font-size: 12px; color: var(--text-sub);">Tạm tính:</div>
        <div style="font-size: 20px; font-weight: 800; color: var(--primary);">443.000 ₫</div>
      </div>
      <button class="btn" onclick="openVietQR('BILL-8822', 443000)">💳 Thanh Toán VietQR</button>
    </div>

    <div class="card">
      <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 20px;">
        <span>BÀN 01</span>
        <span style="font-size: 12px; color: var(--green);">○ Bàn trống</span>
      </div>
      <div>
        <div style="font-size: 12px; color: var(--text-sub);">Tạm tính:</div>
        <div style="font-size: 20px; font-weight: 800; color: var(--primary);">0 ₫</div>
      </div>
      <button class="btn" onclick="alert('🔑 Đã sinh mã QR Token mới cho Bàn 01')">🔑 Tạo Mã QR Bàn</button>
    </div>
  </div>

  <script>
    function openVietQR(code, amount) {
      const url = `https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=${amount}&addInfo=${code}&accountName=NHA%20HANG%20SMART%20POS`;
      window.open(url, '_blank');
    }
  </script>
</body>
</html>
