<?php
// Customer Mobile-First QR Ordering Page (PHP Version)
$tableNum = isset($_GET['table']) ? $_GET['table'] : '05';
$qrToken = isset($_GET['token']) ? $_GET['token'] : 'sess-demo-123';
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Smart POS - Thực Đơn Gọi Món (Bàn <?php echo htmlspecialchars($tableNum); ?>)</title>
  <script src="https://cdn.socket.io/4.7.4/socket.io.min.js"></script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-main: #0b0f19;
      --surface: #151c2c;
      --surface-light: #1e293b;
      --border: rgba(255, 255, 255, 0.08);
      --primary: #f97316;
      --green: #10b981;
      --text: #f8fafc;
      --text-muted: #94a3b8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', sans-serif; }
    body { background-color: var(--bg-main); color: var(--text); min-height: 100vh; padding-bottom: 100px; }

    .top-navbar {
      position: sticky; top: 0; z-index: 100;
      background: rgba(11, 15, 25, 0.88); backdrop-filter: blur(16px);
      padding: 14px 18px; border-bottom: 1px solid var(--border);
      display: flex; justify-content: space-between; align-items: center;
    }
    .table-badge {
      background: linear-gradient(135deg, var(--primary), #d97706);
      color: #fff; font-weight: 800; font-size: 15px;
      padding: 6px 14px; border-radius: 12px;
      box-shadow: 0 4px 16px rgba(249, 115, 22, 0.35);
    }
    .cat-scroll { display: flex; gap: 10px; padding: 14px 18px; overflow-x: auto; scrollbar-width: none; }
    .cat-chip {
      background: var(--surface); border: 1px solid var(--border); color: var(--text-muted);
      padding: 8px 16px; border-radius: 20px; font-size: 13px; font-weight: 700;
      white-space: nowrap; cursor: pointer;
    }
    .cat-chip.active { background: var(--primary); color: white; border-color: var(--primary); }

    .menu-grid { padding: 10px 18px; display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 16px; }
    .menu-card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 18px;
      overflow: hidden; display: flex; flex-direction: column; justify-content: space-between;
    }
    .food-img { width: 100%; height: 120px; object-fit: cover; }
    .food-body { padding: 12px; display: flex; flex-direction: column; gap: 6px; flex-grow: 1; }
    .food-title { font-size: 14px; font-weight: 700; }
    .food-price { font-size: 15px; font-weight: 800; color: var(--primary); margin-top: auto; }
    .btn-add {
      background: rgba(249, 115, 22, 0.15); color: var(--primary); border: 1px solid rgba(249, 115, 22, 0.3);
      padding: 8px; border-radius: 10px; font-weight: 700; font-size: 12px; cursor: pointer; text-align: center;
    }

    .cart-bar {
      position: fixed; bottom: 20px; left: 18px; right: 18px; z-index: 90;
      background: linear-gradient(135deg, #1e293b, #0f172a);
      border: 1px solid var(--primary); border-radius: 20px;
      padding: 14px 20px; display: flex; justify-content: space-between; align-items: center;
    }
    .btn-submit {
      background: var(--primary); color: white; border: none; padding: 12px 22px; border-radius: 14px; font-weight: 800; cursor: pointer;
    }
  </style>
</head>
<body>

  <div class="top-navbar">
    <div style="display: flex; align-items: center; gap: 10px;">
      <div class="table-badge">BÀN <?php echo htmlspecialchars($tableNum); ?></div>
      <span style="font-size: 12px; color: var(--green); font-weight: 700;">● Phiên Kích Hoạt</span>
    </div>
    <button style="background: rgba(249, 115, 22, 0.15); color: var(--primary); border: 1px solid rgba(249, 115, 22, 0.3); padding: 8px 14px; border-radius: 12px; font-weight: 700; font-size: 13px;" onclick="requestPayment()">
      💳 Thanh Toán
    </button>
  </div>

  <div class="cat-scroll">
    <button class="cat-chip active">🔥 Tất Cả</button>
    <button class="cat-chip">🥗 Khai Vị</button>
    <button class="cat-chip">🥩 Món Chính</button>
    <button class="cat-chip">🍹 Đồ Uống</button>
  </div>

  <div class="menu-grid">
    <div class="menu-card">
      <img src="https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400" class="food-img">
      <div class="food-body">
        <div class="food-title">Lẩu Thái Hải Sản TomYum</div>
        <div class="food-price">299.000 ₫</div>
        <button class="btn-add" onclick="addToCart('Lẩu Thái TomYum', 299000)">+ Thêm Món</button>
      </div>
    </div>

    <div class="menu-card">
      <img src="https://images.unsplash.com/photo-1544025162-d76694265947?w=400" class="food-img">
      <div class="food-body">
        <div class="food-title">Bò Mỹ Nướng Sốt Tiêu Xanh</div>
        <div class="food-price">189.000 ₫</div>
        <button class="btn-add" onclick="addToCart('Bò Mỹ Nướng', 189000)">+ Thêm Món</button>
      </div>
    </div>

    <div class="menu-card">
      <img src="https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400" class="food-img">
      <div class="food-body">
        <div class="food-title">Trà Đào Cam Sả Tươi</div>
        <div class="food-price">45.000 ₫</div>
        <button class="btn-add" onclick="addToCart('Trà Đào Cam Sả', 45000)">+ Thêm Món</button>
      </div>
    </div>
  </div>

  <div class="cart-bar" id="cartBar" style="display: none;">
    <div>
      <div style="font-size: 12px; color: var(--text-muted);" id="cartQty">0 món</div>
      <div style="font-size: 18px; font-weight: 800; color: var(--primary);" id="cartPrice">0 ₫</div>
    </div>
    <button class="btn-submit" onclick="sendOrder()">🚀 Gửi Bếp Order</button>
  </div>

  <script>
    let cart = [];
    function addToCart(name, price) {
      cart.push({ name, price });
      document.getElementById('cartBar').style.display = 'flex';
      document.getElementById('cartQty').innerText = `${cart.length} món trong lượt`;
      const total = cart.reduce((sum, item) => sum + item.price, 0);
      document.getElementById('cartPrice').innerText = `${total.toLocaleString('vi-VN')} ₫`;
    }

    function sendOrder() {
      alert('🚀 Đã gửi order thành công cho Bếp!');
      cart = [];
      document.getElementById('cartBar').style.display = 'none';
    }

    function requestPayment() {
      const code = 'BILL-<?php echo time(); ?>';
      const vietqr = `https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=344000&addInfo=${code}&accountName=NHA%20HANG%20SMART%20POS`;
      window.open(vietqr, '_blank');
    }
  </script>
</body>
</html>
