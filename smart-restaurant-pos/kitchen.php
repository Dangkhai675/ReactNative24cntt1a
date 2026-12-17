<?php
// Kitchen Display System (KDS) Page (PHP Version)
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Smart POS - Kitchen Display System (KDS Bếp PHP)</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #090d16;
      --panel: #131b2e;
      --card-bg: #1c2841;
      --border: rgba(255, 255, 255, 0.1);
      --accent: #f97316;
      --green: #10b981;
      --blue: #3b82f6;
      --text: #f8fafc;
      --text-sub: #94a3b8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', sans-serif; }
    body { background-color: var(--bg); color: var(--text); min-height: 100vh; padding: 20px; }

    .topbar {
      display: flex; justify-content: space-between; align-items: center;
      background: var(--panel); border: 1px solid var(--border);
      padding: 16px 24px; border-radius: 18px; margin-bottom: 20px;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px; }
    .card {
      background: var(--card-bg); border: 1px solid var(--border); border-radius: 18px;
      padding: 18px; display: flex; flex-direction: column; gap: 14px;
    }
    .card-head { display: flex; justify-content: space-between; font-weight: 800; font-size: 18px; color: var(--accent); }
    .btn { padding: 10px; border: none; border-radius: 12px; font-weight: 700; cursor: pointer; color: white; }
  </style>
</head>
<body>

  <div class="topbar">
    <h2 style="font-size: 20px; font-weight: 800;">👨‍🍳 MÀN HÌNH BẾP KDS (PHP VERSION)</h2>
    <span style="color: var(--green); font-weight: 700;">● Web Engine Ready</span>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-head">
        <span>BÀN 05</span>
        <span style="font-size: 13px; color: var(--text-sub);">ORD-8821</span>
      </div>
      <div>
        <div style="font-weight: 700;">• x1 Lẩu Thái Hải Sản TomYum</div>
        <div style="font-size: 12px; color: #f59e0b;">📝 Không cay</div>
        <div style="font-weight: 700; margin-top: 8px;">• x2 Trà Đào Cam Sả Tươi</div>
      </div>
      <button class="btn" style="background: var(--blue);" onclick="this.innerText='✅ Đã Hoàn Thành'; this.style.background='var(--green)';">🔥 Bắt Đầu Nấu</button>
    </div>

    <div class="card">
      <div class="card-head">
        <span>BÀN 02</span>
        <span style="font-size: 13px; color: var(--text-sub);">ORD-8822</span>
      </div>
      <div>
        <div style="font-weight: 700;">• x2 Bò Mỹ Nướng Sốt Tiêu Xanh</div>
        <div style="font-size: 12px; color: #f59e0b;">📝 Nướng chín vừa</div>
      </div>
      <button class="btn" style="background: var(--green);">✅ Đã Hoàn Thành</button>
    </div>
  </div>

</body>
</html>
