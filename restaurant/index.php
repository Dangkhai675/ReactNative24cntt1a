<?php
// restaurant/index.php - Smart Restaurant POS (Hệ thống Nhà hàng Thông minh Thế hệ mới)
// Backend: PHP 8.2 + MySQL (smart_restaurant_pos)
require_once __DIR__ . '/db.php';
?>
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Smart Restaurant POS - Hệ thống Nhà hàng Thông minh</title>
    <!-- Tailwind CSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    colors: {
                        primary: {
                            50: '#fff7ed',
                            100: '#ffedd5',
                            500: '#FF6B35',
                            600: '#ea580c',
                            700: '#c2410c'
                        },
                        dark: {
                            800: '#2B2B36',
                            900: '#1E1E24'
                        }
                    }
                }
            }
        }
    </script>
    <!-- Lucide Icons -->
    <script src="https://unpkg.com/lucide@latest"></script>
    <!-- Google Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
    <!-- SweetAlert2 -->
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>
    <!-- Canvas Confetti -->
    <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.6.0/dist/confetti.browser.min.js"></script>

    <style>
        body {
            font-family: 'Be Vietnam Pro', sans-serif;
            background-color: #F8F9FA;
            color: #1E1E24;
        }
        .btn-press:active { transform: scale(0.97); }
        .card-hover { transition: all 0.25s ease; }
        .card-hover:hover { transform: translateY(-3px); box-shadow: 0 12px 24px -10px rgba(0,0,0,0.1); }
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes pulse-fast { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        .animate-attention { animation: pulse-fast 1.2s infinite; }
        .modal-overlay { background: rgba(15, 15, 20, 0.6); backdrop-filter: blur(4px); }
        .thermal-paper {
            background: #fff;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            font-family: 'Courier New', Courier, monospace;
        }
    </style>
</head>
<body class="bg-[#F8F9FA] min-h-screen pb-16">

    <!-- ================= FIXED ROLE SWITCHER ================= -->
    <div class="fixed top-3 left-1/2 -translate-x-1/2 z-50 shadow-2xl">
        <div class="bg-gray-900/95 backdrop-blur-md border border-white/10 rounded-2xl p-1.5 flex items-center gap-1">
            <span class="text-xs text-gray-400 font-bold px-3 hidden sm:inline">VAI TRÒ:</span>
            <button onclick="switchRole('qr')" id="btn-role-qr" class="role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg">
                <span>📱</span> <span>Khách QR</span>
            </button>
            <button onclick="switchRole('booking')" id="btn-role-booking" class="role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-gray-400 hover:text-white hover:bg-white/10">
                <span>📅</span> <span>Đặt bàn</span>
            </button>
            <button onclick="switchRole('pos')" id="btn-role-pos" class="role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-gray-400 hover:text-white hover:bg-white/10">
                <span>💻</span> <span>Thu ngân POS</span>
            </button>
            <button onclick="switchRole('kitchen')" id="btn-role-kitchen" class="role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-gray-400 hover:text-white hover:bg-white/10">
                <span>👨‍🍳</span> <span>Màn hình Bếp</span>
            </button>
            <button onclick="switchRole('admin_menu')" id="btn-role-admin" class="role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-gray-400 hover:text-white hover:bg-white/10">
                <span>➕</span> <span>Thêm món vào DB</span>
            </button>
        </div>
    </div>

    <!-- PADDING FOR FIXED HEADER -->
    <div class="h-16"></div>

    <!-- ================= 1. GIAO DIỆN KHÁCH QR (MOBILE VIEW) ================= -->
    <div id="view-qr" class="view-panel max-w-md mx-auto bg-white min-h-[90vh] shadow-xl border border-gray-100 flex flex-col relative rounded-3xl overflow-hidden mb-8">
        <!-- Top Bar -->
        <div class="bg-gradient-to-r from-orange-500 to-red-500 p-4 text-white">
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-2">
                    <div class="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center font-black">🍴</div>
                    <div>
                        <h1 class="font-black text-sm tracking-wide">VỊ NGON RESTAURANT</h1>
                        <p class="text-[11px] text-orange-100">Smart QR Ordering v3.0</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <button onclick="callWaiter('waiter')" class="bg-white/20 hover:bg-white/30 px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 btn-press">
                        <i data-lucide="bell" class="w-3.5 h-3.5"></i> Gọi phục vụ
                    </button>
                    <button onclick="callWaiter('payment')" class="bg-white/20 hover:bg-white/30 px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 btn-press">
                        <i data-lucide="credit-card" class="w-3.5 h-3.5"></i> Trả tiền
                    </button>
                </div>
            </div>

            <!-- Table Selector & Group Order Bar -->
            <div class="flex items-center justify-between bg-black/20 p-2 rounded-2xl backdrop-blur-sm">
                <div class="flex items-center gap-1.5">
                    <span class="text-xs text-orange-200">Đang ngồi:</span>
                    <select id="qr-table-select" onchange="onTableChange(this.value)" class="bg-white text-gray-900 font-extrabold text-xs px-2 py-1 rounded-lg border-0 shadow">
                        <!-- Populated by JS -->
                    </select>
                </div>
                <!-- Killer Feature 1: Group Ordering (Chọn người đặt) -->
                <div class="flex items-center gap-1">
                    <span class="text-[11px] text-orange-200">Bạn là:</span>
                    <select id="group-member-select" class="bg-orange-100 text-orange-800 font-bold text-xs px-2 py-1 rounded-lg border-0">
                        <option value="Bạn">👤 Bạn</option>
                        <option value="Minh">👨 Minh</option>
                        <option value="Lan">👩 Lan</option>
                        <option value="Hùng">🧔 Hùng</option>
                    </select>
                    <button onclick="promptAddFriend()" class="w-6 h-6 rounded-lg bg-white/30 flex items-center justify-center text-xs font-bold hover:bg-white/40" title="Thêm bạn cùng bàn">+</button>
                </div>
            </div>
        </div>

        <!-- Killer Feature 2: Banner AI Recommender -->
        <div class="p-4 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-orange-100 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
                <div class="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-md">
                    <i data-lucide="sparkles" class="w-5 h-5"></i>
                </div>
                <div>
                    <h3 class="font-extrabold text-xs text-gray-800">✨ AI Gợi ý thực đơn hôm nay</h3>
                    <p class="text-[11px] text-gray-500">Tự động chọn Combo theo khẩu vị & ngân sách</p>
                </div>
            </div>
            <button onclick="openAIModal()" class="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow btn-press flex items-center gap-1">
                Thử ngay <i data-lucide="arrow-right" class="w-3 h-3"></i>
            </button>
        </div>

        <!-- Category Horizontal Filter -->
        <div class="p-3 border-b border-gray-100 overflow-x-auto scrollbar-none flex gap-2" id="qr-categories">
            <button onclick="filterCategory('all')" class="cat-btn active px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-orange-500 text-white">
                Tất cả món
            </button>
            <button onclick="filterCategory('appetizer')" class="cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-600">
                🥗 Khai vị
            </button>
            <button onclick="filterCategory('main')" class="cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-600">
                🥩 Món chính
            </button>
            <button onclick="filterCategory('hotpot')" class="cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-600">
                🍲 Lẩu & Nướng
            </button>
            <button onclick="filterCategory('drinks')" class="cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-600">
                🍹 Đồ uống
            </button>
            <button onclick="filterCategory('dessert')" class="cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-600">
                🍨 Tráng miệng
            </button>
        </div>

        <!-- Menu Cards Grid -->
        <div class="p-4 grid grid-cols-2 gap-3 flex-1 overflow-y-auto max-h-[58vh]" id="qr-menu-grid">
            <!-- Dynamically populated from MySQL API -->
            <div class="col-span-2 text-center py-10 text-gray-400">Đang tải thực đơn từ Database...</div>
        </div>

        <!-- Floating Cart & Tracking Sheet Trigger -->
        <div class="p-3 bg-white border-t border-gray-100 flex items-center justify-between shadow-2xl">
            <button onclick="openCartModal()" class="flex-1 bg-gray-900 hover:bg-black text-white p-3 rounded-2xl flex items-center justify-between btn-press shadow-lg mr-2">
                <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-lg bg-orange-500 text-white flex items-center justify-center font-bold text-xs" id="cart-count">0</div>
                    <span class="font-bold text-xs">Xem giỏ hàng</span>
                </div>
                <span class="font-extrabold text-orange-400 text-sm" id="cart-total">0đ</span>
            </button>
            <button onclick="openTrackingModal()" class="bg-orange-100 hover:bg-orange-200 text-orange-700 p-3 rounded-2xl font-bold text-xs flex items-center gap-1 btn-press">
                <i data-lucide="clock" class="w-4 h-4"></i> Món đã gọi
            </button>
        </div>
    </div>

    <!-- ================= 2. GIAO DIỆN ĐẶT BÀN (BOOKING VIEW) ================= -->
    <div id="view-booking" class="view-panel max-w-4xl mx-auto bg-white p-6 rounded-3xl shadow-xl border border-gray-100 hidden">
        <div class="text-center max-w-xl mx-auto mb-8">
            <div class="inline-flex items-center gap-2 bg-purple-50 text-purple-700 text-xs px-3 py-1 rounded-full font-bold mb-2">
                📅 ĐẶT BÀN TRỰC TUYẾN
            </div>
            <h2 class="text-2xl font-black text-gray-900">Giữ chỗ trước tại Vị Ngon Restaurant</h2>
            <p class="text-xs text-gray-500 mt-1">Trực quan hóa sơ đồ bàn, chọn gói sự kiện & nhận mã xác nhận tức thì</p>
        </div>

        <form id="booking-form" onsubmit="handleBookingSubmit(event)" class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Left Column: Form info -->
            <div class="space-y-4">
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Họ & tên người đặt</label>
                    <input type="text" id="bk-name" required placeholder="Nguyễn Văn A" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Số điện thoại liên hệ</label>
                    <input type="tel" id="bk-phone" required placeholder="0901234567" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Ngày dùng bữa</label>
                        <input type="date" id="bk-date" required value="<?= date('Y-m-d') ?>" class="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-orange-500 outline-none">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Khung giờ</label>
                        <select id="bk-time" class="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-orange-500 outline-none">
                            <option value="11:30">11:30 - Trưa</option>
                            <option value="12:30">12:30 - Trưa</option>
                            <option value="18:00">18:00 - Tối</option>
                            <option value="19:00" selected>19:00 - Tối</option>
                            <option value="20:00">20:00 - Tối</option>
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Số lượng khách</label>
                        <input type="number" id="bk-guests" min="1" max="30" value="4" class="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-orange-500 outline-none">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Khu vực bàn</label>
                        <select id="bk-area" onchange="filterFloorPlan(this.value)" class="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-orange-500 outline-none">
                            <option value="indoor">Trong nhà máy lạnh</option>
                            <option value="garden">Sân vườn thoáng mát</option>
                            <option value="vip">Phòng VIP riêng tư</option>
                        </select>
                    </div>
                </div>

                <!-- Killer Feature 6: Gói Decor sự kiện -->
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Gói trang trí sự kiện</label>
                    <div class="grid grid-cols-3 gap-2">
                        <label class="border border-gray-200 p-2.5 rounded-xl cursor-pointer hover:border-orange-500 flex flex-col items-center text-center">
                            <input type="radio" name="decor" value="none" checked class="hidden peer">
                            <span class="text-xl">🍽️</span>
                            <span class="text-[11px] font-bold mt-1 text-gray-700">Tiêu chuẩn</span>
                            <span class="text-[10px] text-gray-400">0đ</span>
                        </label>
                        <label class="border border-gray-200 p-2.5 rounded-xl cursor-pointer hover:border-orange-500 flex flex-col items-center text-center">
                            <input type="radio" name="decor" value="birthday" class="hidden peer">
                            <span class="text-xl">🎂</span>
                            <span class="text-[11px] font-bold mt-1 text-gray-700">Sinh nhật</span>
                            <span class="text-[10px] text-orange-600 font-bold">+150.000đ</span>
                        </label>
                        <label class="border border-gray-200 p-2.5 rounded-xl cursor-pointer hover:border-orange-500 flex flex-col items-center text-center">
                            <input type="radio" name="decor" value="romantic" class="hidden peer">
                            <span class="text-xl">🌹</span>
                            <span class="text-[11px] font-bold mt-1 text-gray-700">Kỷ niệm</span>
                            <span class="text-[10px] text-purple-600 font-bold">+200.000đ</span>
                        </label>
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Ghi chú đặc biệt</label>
                    <textarea id="bk-notes" rows="2" placeholder="VD: Cần ghế trẻ em, dị ứng hải sản..." class="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-orange-500 outline-none resize-none"></textarea>
                </div>
            </div>

            <!-- Right Column: Interactive Floor Map -->
            <div class="bg-gray-50 border border-gray-200 rounded-2xl p-4 flex flex-col">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="font-extrabold text-xs text-gray-700 uppercase">SƠ ĐỒ BÀN (CHỌN VỊ TRÍ)</h3>
                    <div class="flex items-center gap-2 text-[10px]">
                        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500"></span> Trống</span>
                        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500"></span> Có khách</span>
                        <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-amber-500"></span> Đã đặt</span>
                    </div>
                </div>

                <!-- Grid of tables -->
                <div class="grid grid-cols-3 gap-2.5 flex-1" id="booking-tables-grid">
                    <!-- Populated by JS -->
                </div>

                <div class="mt-4 pt-3 border-t border-gray-200">
                    <button type="submit" class="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-orange-500/30 btn-press flex items-center justify-center gap-2">
                        <i data-lucide="check-circle" class="w-5 h-5"></i> Xác nhận đặt bàn ngay
                    </button>
                </div>
            </div>
        </form>
    </div>

    <!-- ================= 3. GIAO DIỆN THU NGÂN / POS ================= -->
    <div id="view-pos" class="view-panel max-w-7xl mx-auto px-4 hidden">
        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
                <div class="w-12 h-12 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                    <i data-lucide="dollar-sign" class="w-6 h-6"></i>
                </div>
                <div>
                    <p class="text-xs text-gray-400 font-bold uppercase">Doanh thu hôm nay</p>
                    <h3 class="text-xl font-black text-gray-900" id="kpi-revenue">2.450.000đ</h3>
                </div>
            </div>
            <div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
                <div class="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                    <i data-lucide="check-circle-2" class="w-6 h-6"></i>
                </div>
                <div>
                    <p class="text-xs text-gray-400 font-bold uppercase">Đơn hoàn thành</p>
                    <h3 class="text-xl font-black text-gray-900" id="kpi-orders">14 đơn</h3>
                </div>
            </div>
            <div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
                <div class="w-12 h-12 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                    <i data-lucide="users" class="w-6 h-6"></i>
                </div>
                <div>
                    <p class="text-xs text-gray-400 font-bold uppercase">Bàn đang phục vụ</p>
                    <h3 class="text-xl font-black text-gray-900" id="kpi-tables">3 / 12 bàn</h3>
                </div>
            </div>
            <div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-3">
                <div class="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold">
                    <i data-lucide="calendar" class="w-6 h-6"></i>
                </div>
                <div>
                    <p class="text-xs text-gray-400 font-bold uppercase">Khách đặt trước</p>
                    <h3 class="text-xl font-black text-gray-900" id="kpi-bookings">4 bàn</h3>
                </div>
            </div>
        </div>

        <!-- POS Workspace: Left Tables Grid + Right Bill Checkout -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <!-- Left 7 cols: Floor Grid -->
            <div class="lg:col-span-7 bg-white p-5 rounded-3xl shadow-sm border border-gray-100">
                <div class="flex items-center justify-between mb-4">
                    <h2 class="font-black text-base text-gray-900 flex items-center gap-2">
                        <i data-lucide="layout-grid" class="w-5 h-5 text-orange-500"></i> SƠ ĐỒ 12 BÀN ĂN
                    </h2>
                    <div class="flex items-center gap-3 text-xs font-semibold">
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Trống</span>
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-red-500"></span> Đang ăn</span>
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Đã đặt</span>
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span> Cần phục vụ</span>
                    </div>
                </div>

                <div class="grid grid-cols-3 sm:grid-cols-4 gap-3.5" id="pos-tables-grid">
                    <!-- Populated by JS -->
                </div>
            </div>

            <!-- Right 5 cols: Active Table Bill & Actions -->
            <div class="lg:col-span-5 bg-white p-5 rounded-3xl shadow-sm border border-gray-100 flex flex-col justify-between" id="pos-bill-panel">
                <div>
                    <div class="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
                        <div>
                            <h3 class="font-black text-lg text-gray-900" id="bill-table-title">Chi tiết Bàn 02</h3>
                            <p class="text-xs text-gray-400" id="bill-order-code">Mã đơn: ORD-2410-829</p>
                        </div>
                        <!-- Killer Feature 8: Chuyển bàn / Ghép bàn -->
                        <div class="flex items-center gap-1.5">
                            <button onclick="promptTransferTable()" class="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold btn-press">
                                🔀 Chuyển bàn
                            </button>
                            <button onclick="promptMergeTable()" class="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold btn-press">
                                ➕ Ghép bàn
                            </button>
                        </div>
                    </div>

                    <!-- Bill Items List -->
                    <div class="space-y-2 max-h-[38vh] overflow-y-auto pr-1" id="pos-bill-items">
                        <!-- Populated by JS -->
                    </div>
                </div>

                <!-- Checkout calculation -->
                <div class="mt-4 pt-4 border-t border-gray-100 space-y-2">
                    <div class="flex justify-between text-xs text-gray-500">
                        <span>Tiền món (Tạm tính):</span>
                        <span class="font-bold text-gray-800" id="calc-subtotal">0đ</span>
                    </div>
                    <div class="flex justify-between text-xs text-gray-500 items-center">
                        <span class="flex items-center gap-1">Ưu đãi / Voucher:</span>
                        <div class="flex items-center gap-1">
                            <select id="pos-discount-select" onchange="recalculateBill()" class="text-xs border border-gray-200 rounded px-1.5 py-0.5 font-bold text-orange-600">
                                <option value="0">0% (Không áp dụng)</option>
                                <option value="5">5% (Hội viên Đồng)</option>
                                <option value="10">10% (Hội viên Bạc)</option>
                                <option value="15">15% (Hội viên Vàng)</option>
                                <option value="20">20% (VIP Platinum)</option>
                            </select>
                            <span class="font-bold text-orange-600" id="calc-discount">-0đ</span>
                        </div>
                    </div>
                    <div class="flex justify-between text-xs text-gray-500">
                        <span>Thuế VAT (8%):</span>
                        <span class="font-bold text-gray-800" id="calc-vat">0đ</span>
                    </div>
                    <div class="flex justify-between text-base font-black text-gray-900 pt-2 border-t border-gray-100">
                        <span>TỔNG THANH TOÁN:</span>
                        <span class="text-orange-600 text-xl" id="calc-final">0đ</span>
                    </div>

                    <!-- Payment Methods -->
                    <div class="grid grid-cols-3 gap-2 pt-2">
                        <button onclick="setPaymentMethod('vietqr')" id="pm-vietqr" class="pm-btn border-2 border-orange-500 bg-orange-50 text-orange-700 font-bold text-xs py-2 rounded-xl flex flex-col items-center gap-1">
                            <span>📲</span> <span>VietQR</span>
                        </button>
                        <button onclick="setPaymentMethod('cash')" id="pm-cash" class="pm-btn border-2 border-gray-200 text-gray-700 font-bold text-xs py-2 rounded-xl flex flex-col items-center gap-1">
                            <span>💵</span> <span>Tiền mặt</span>
                        </button>
                        <button onclick="setPaymentMethod('card')" id="pm-card" class="pm-btn border-2 border-gray-200 text-gray-700 font-bold text-xs py-2 rounded-xl flex flex-col items-center gap-1">
                            <span>💳</span> <span>Thẻ</span>
                        </button>
                    </div>

                    <div class="grid grid-cols-2 gap-2 pt-2">
                        <button onclick="previewThermalReceipt()" class="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-1.5 btn-press">
                            <i data-lucide="printer" class="w-4 h-4"></i> In Hóa đơn
                        </button>
                        <button onclick="executeCheckout()" class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/30 btn-press">
                            <i data-lucide="check" class="w-4 h-4"></i> Thu tiền ngay
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- ================= 4. GIAO DIỆN BẾP (KDS VIEW) ================= -->
    <div id="view-kitchen" class="view-panel max-w-7xl mx-auto px-4 hidden">
        <div class="flex items-center justify-between mb-4">
            <div>
                <h2 class="text-xl font-black text-gray-900 flex items-center gap-2">
                    <i data-lucide="chef-hat" class="w-6 h-6 text-emerald-600"></i> MÀN HÌNH BẾP (KDS - KITCHEN DISPLAY)
                </h2>
                <p class="text-xs text-gray-400">Phiếu gọi món tự động đồng bộ theo thời gian thực (FIFO)</p>
            </div>

            <!-- Killer Feature 7: Nút Mở bảng Quản lý tồn kho / Sold-out 86 -->
            <button onclick="openInventoryModal()" class="bg-red-500 hover:bg-red-600 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-lg shadow-red-500/20 btn-press flex items-center gap-1.5">
                <i data-lucide="alert-triangle" class="w-4 h-4"></i> BÁO HẾT MÓN (SOLD-OUT / 86)
            </button>
        </div>

        <!-- Kitchen tickets queue -->
        <div class="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4" id="kitchen-tickets-grid">
            <!-- Populated by JS -->
        </div>
    </div>

    <!-- ================= 5. FORM THÊM MÓN ĂN VÀO DATABASE ================= -->
    <div id="view-admin" class="view-panel max-w-2xl mx-auto bg-white p-6 rounded-3xl shadow-xl border border-gray-100 hidden">
        <div class="flex items-center gap-3 border-b border-gray-100 pb-4 mb-5">
            <div class="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center font-bold">
                <i data-lucide="plus-circle" class="w-6 h-6"></i>
            </div>
            <div>
                <h2 class="text-lg font-black text-gray-900">THÊM MÓN MỚI VÀO CƠ SỞ DỮ LIỆU</h2>
                <p class="text-xs text-gray-400">Dữ liệu sẽ được lưu trực tiếp vào bảng `menu_items` trong MySQL</p>
            </div>
        </div>

        <form id="add-item-form" onsubmit="handleAddItemSubmit(event)" class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Tên món ăn</label>
                    <input type="text" id="new-item-name" required placeholder="VD: Lẩu Bò Ba Toa" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Danh mục</label>
                    <select id="new-item-category" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                        <option value="appetizer">🥗 Khai vị</option>
                        <option value="main" selected>🥩 Món chính</option>
                        <option value="hotpot">🍲 Lẩu & Nướng</option>
                        <option value="drinks">🍹 Đồ uống</option>
                        <option value="dessert">🍨 Tráng miệng</option>
                    </select>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Giá bán (VNĐ)</label>
                    <input type="number" id="new-item-price" required min="1000" step="1000" placeholder="VD: 159000" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Chỉ số Calo (kcal)</label>
                    <input type="number" id="new-item-calories" value="450" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Độ cay (0 - 3 trái ớt)</label>
                    <select id="new-item-spice" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                        <option value="0">Không cay</option>
                        <option value="1">🌶️ Cay nhẹ</option>
                        <option value="2">🌶️🌶️ Cay vừa</option>
                        <option value="3">🌶️🌶️🌶️ Cay nồng</option>
                    </select>
                </div>
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Cảnh báo dị ứng (nếu có)</label>
                    <input type="text" id="new-item-allergens" placeholder="Hải sản, Đậu phộng, Sữa..." class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
                </div>
            </div>

            <div>
                <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Link ảnh Unsplash (hoặc URL)</label>
                <input type="url" id="new-item-image" value="https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop" class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none">
            </div>

            <div>
                <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Mô tả món ăn</label>
                <textarea id="new-item-desc" rows="3" placeholder="Mô tả nguyên liệu, hương vị đặc sắc..." class="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-orange-500 outline-none resize-none"></textarea>
            </div>

            <button type="submit" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-orange-500/30 btn-press flex items-center justify-center gap-2">
                <i data-lucide="database" class="w-5 h-5"></i> Lưu trực tiếp vào Database MySQL
            </button>
        </form>
    </div>

    <!-- ================= MODAL: GIỎ HÀNG & CHIA TIỀN ================= -->
    <div id="modal-cart" class="fixed inset-0 z-50 flex items-end justify-center modal-overlay hidden" onclick="closeCartModal()">
        <div class="bg-white w-full max-w-md rounded-t-3xl overflow-hidden shadow-2xl p-5" onclick="event.stopPropagation()">
            <div class="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
                <h3 class="font-extrabold text-base text-gray-900 flex items-center gap-2">
                    🛒 Giỏ hàng Bàn <span id="cart-table-badge">05</span>
                </h3>
                <button onclick="closeCartModal()" class="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">✕</button>
            </div>

            <!-- Items list -->
            <div class="space-y-2.5 max-h-[40vh] overflow-y-auto mb-4" id="cart-modal-items">
                <!-- Dynamically rendered -->
            </div>

            <!-- Killer Feature 4: Chia tiền thông minh (Split Bill) -->
            <div class="bg-gray-50 border border-gray-200 rounded-2xl p-3 mb-4">
                <div class="flex items-center justify-between text-xs font-bold text-gray-700 mb-2">
                    <span class="flex items-center gap-1">➗ CHIA TIỀN BÀN ĂN</span>
                    <select id="split-mode" onchange="updateSplitCalculation()" class="border-0 bg-white shadow-sm rounded px-2 py-0.5 text-xs text-orange-600">
                        <option value="equal">Chia đều theo người</option>
                        <option value="item">Chia theo món đã gọi</option>
                    </select>
                </div>
                <div id="split-result" class="text-xs text-gray-600 flex items-center justify-between font-semibold">
                    <span>Mỗi người (2 người):</span>
                    <span class="font-extrabold text-orange-600" id="split-per-person">0đ</span>
                </div>
            </div>

            <!-- Loyalty Phone input -->
            <div class="flex gap-2 mb-4">
                <input type="tel" id="loyalty-phone-input" placeholder="Nhập SĐT tích điểm (VD: 0901234567)" class="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none">
                <button onclick="checkLoyaltyCustomer()" class="bg-gray-800 text-white px-3 py-2 rounded-xl text-xs font-bold btn-press">Kiểm tra</button>
            </div>
            <div id="loyalty-info" class="hidden mb-4 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 font-medium"></div>

            <button onclick="sendOrderToKitchen()" class="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-orange-500/30 btn-press flex items-center justify-center gap-2">
                <i data-lucide="chef-hat" class="w-5 h-5"></i> GỬI THỰC ĐƠN XUỐNG BẾP
            </button>
        </div>
    </div>

    <!-- ================= MODAL: THEO DÕI ĐƠN & VÒNG QUAY MAY MẮN ================= -->
    <div id="modal-tracking" class="fixed inset-0 z-50 flex items-center justify-center modal-overlay hidden" onclick="closeTrackingModal()">
        <div class="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl p-6 m-4" onclick="event.stopPropagation()">
            <div class="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
                <h3 class="font-black text-base text-gray-900 flex items-center gap-2">
                    📋 Món đã gọi tại Bàn <span id="track-table-num">05</span>
                </h3>
                <button onclick="closeTrackingModal()" class="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">✕</button>
            </div>

            <div class="space-y-2.5 max-h-[35vh] overflow-y-auto mb-4" id="tracking-items-list">
                <!-- Dynamically rendered -->
            </div>

            <!-- Killer Feature 5: Vòng Quay May Mắn (Lucky Spin) -->
            <div class="bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl p-4 text-white text-center shadow-lg relative overflow-hidden">
                <div class="relative z-10">
                    <span class="text-xs uppercase tracking-wider font-extrabold text-purple-200">🎁 CHỜ MÓN KHÔNG LO BUỒN</span>
                    <h4 class="font-black text-base mt-0.5">Vòng Quay May Mắn 100% Trúng Quà</h4>
                    <p class="text-[11px] text-purple-100 mt-1 mb-3">Tặng 1 món tráng miệng, voucher 50k hoặc giảm 10%</p>
                    <button onclick="triggerSpinWheel()" id="btn-spin" class="bg-amber-400 hover:bg-amber-300 text-gray-900 font-black px-6 py-2.5 rounded-xl text-xs shadow-md btn-press flex items-center gap-2 mx-auto">
                        <i data-lucide="gift" class="w-4 h-4"></i> QUAY THƯỞNG NGAY
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- ================= MODAL: AI FOOD RECOMMENDER ================= -->
    <div id="modal-ai" class="fixed inset-0 z-50 flex items-center justify-center modal-overlay hidden" onclick="closeAIModal()">
        <div class="bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl p-6 m-4" onclick="event.stopPropagation()">
            <div class="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
                <div class="flex items-center gap-2">
                    <div class="w-7 h-7 rounded-lg bg-orange-500 text-white flex items-center justify-center font-bold text-xs">✨</div>
                    <h3 class="font-black text-base text-gray-900">AI Gợi ý thực đơn hôm nay</h3>
                </div>
                <button onclick="closeAIModal()" class="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">✕</button>
            </div>

            <div class="space-y-4">
                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Số lượng người ăn:</label>
                    <div class="grid grid-cols-4 gap-2">
                        <button onclick="setAIDiners(1)" class="ai-diner-btn border border-gray-200 py-2 rounded-xl text-xs font-bold">1 người</button>
                        <button onclick="setAIDiners(2)" class="ai-diner-btn active border-2 border-orange-500 bg-orange-50 text-orange-600 py-2 rounded-xl text-xs font-bold">2 người</button>
                        <button onclick="setAIDiners(4)" class="ai-diner-btn border border-gray-200 py-2 rounded-xl text-xs font-bold">4 người</button>
                        <button onclick="setAIDiners(6)" class="ai-diner-btn border border-gray-200 py-2 rounded-xl text-xs font-bold">6+ người</button>
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Ngân sách dự kiến / người:</label>
                    <select id="ai-budget" class="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold">
                        <option value="120000">Tiết kiệm (< 150.000đ/người)</option>
                        <option value="250000" selected>Thoải mái (150k - 300.000đ/người)</option>
                        <option value="450000">Thượng hạng (> 300.000đ/người)</option>
                    </select>
                </div>

                <div>
                    <label class="block text-xs font-bold text-gray-700 uppercase mb-1">Sở thích & Khẩu vị:</label>
                    <div class="grid grid-cols-3 gap-2">
                        <button onclick="setAITaste('spicy')" class="ai-taste-btn border border-gray-200 p-2 rounded-xl text-xs font-bold flex flex-col items-center">
                            <span>🌶️</span> <span>Thích cay</span>
                        </button>
                        <button onclick="setAITaste('light')" class="ai-taste-btn active border-2 border-orange-500 bg-orange-50 text-orange-600 p-2 rounded-xl text-xs font-bold flex flex-col items-center">
                            <span>🥗</span> <span>Thanh đạm</span>
                        </button>
                        <button onclick="setAITaste('bbq')" class="ai-taste-btn border border-gray-200 p-2 rounded-xl text-xs font-bold flex flex-col items-center">
                            <span>🍺</span> <span>Nhậu lai rai</span>
                        </button>
                    </div>
                </div>

                <div id="ai-result-combo" class="bg-gray-50 border border-gray-200 rounded-2xl p-3 space-y-2">
                    <p class="text-[11px] font-bold text-gray-500">COMBO ĐỀ XUẤT TỐI ƯU:</p>
                    <div id="ai-combo-items" class="space-y-1.5 text-xs">
                        <!-- Populated by JS -->
                    </div>
                </div>

                <button onclick="applyAIComboToCart()" class="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold py-3 rounded-xl shadow-lg shadow-orange-500/30 btn-press flex items-center justify-center gap-1.5 text-xs">
                    <i data-lucide="shopping-bag" class="w-4 h-4"></i> THÊM TẤT CẢ VÀO GIỎ HÀNG
                </button>
            </div>
        </div>
    </div>

    <!-- ================= MODAL: IN HÓA ĐƠN NHIỆT (THERMAL RECEIPT) ================= -->
    <div id="modal-receipt" class="fixed inset-0 z-50 flex items-center justify-center modal-overlay hidden" onclick="closeReceiptModal()">
        <div class="thermal-paper w-full max-w-sm rounded-2xl p-6 m-4 text-xs leading-relaxed" onclick="event.stopPropagation()">
            <div class="text-center border-b border-dashed border-gray-400 pb-3 mb-3">
                <h2 class="text-base font-black">VỊ NGON RESTAURANT</h2>
                <p class="text-[11px]">Đ/C: 123 Đường Ẩm Thực, Quận 1, TP.HCM</p>
                <p class="text-[11px]">Hotline: 1900 6868</p>
                <p class="font-bold text-sm mt-2">PHIẾU THANH TOÁN</p>
                <p class="text-[10px]" id="rec-code">Số HĐ: ORD-2410-829 | Bàn 02</p>
            </div>

            <div class="space-y-1 border-b border-dashed border-gray-400 pb-3 mb-3" id="rec-items">
                <!-- Populated by JS -->
            </div>

            <div class="space-y-1 text-right border-b border-dashed border-gray-400 pb-3 mb-3">
                <div class="flex justify-between"><span>Tạm tính:</span><span id="rec-subtotal">380.000đ</span></div>
                <div class="flex justify-between"><span>Giảm giá:</span><span id="rec-discount">-0đ</span></div>
                <div class="flex justify-between"><span>Thuế VAT (8%):</span><span id="rec-vat">30.400đ</span></div>
                <div class="flex justify-between font-bold text-sm text-black pt-1">
                    <span>TỔNG CỘNG:</span><span id="rec-total">410.400đ</span>
                </div>
            </div>

            <!-- VietQR dynamic display -->
            <div class="text-center pt-2">
                <p class="font-bold text-[11px] mb-1">QUÉT MÃ VIETQR ĐỂ THANH TOÁN</p>
                <img id="rec-qr-img" src="" alt="VietQR" class="w-36 h-36 mx-auto border border-gray-200 rounded-lg p-1">
                <p class="text-[10px] text-gray-500 mt-2">Cảm ơn quý khách & Hẹn gặp lại!</p>
            </div>

            <div class="mt-4 flex gap-2">
                <button onclick="window.print()" class="flex-1 bg-gray-900 text-white font-bold py-2 rounded-xl btn-press">In ngay</button>
                <button onclick="closeReceiptModal()" class="flex-1 bg-gray-200 text-gray-800 font-bold py-2 rounded-xl btn-press">Đóng</button>
            </div>
        </div>
    </div>

    <!-- ================= MODAL: BẾP QUẢN LÝ TỒN KHO (SOLD OUT) ================= -->
    <div id="modal-inventory" class="fixed inset-0 z-50 flex items-center justify-center modal-overlay hidden" onclick="closeInventoryModal()">
        <div class="bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl p-6 m-4" onclick="event.stopPropagation()">
            <div class="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
                <div>
                    <h3 class="font-black text-base text-red-600 flex items-center gap-2">
                        <i data-lucide="alert-triangle" class="w-5 h-5"></i> BÁO HẾT MÓN THỜI GIAN THỰC (SOLD-OUT / 86)
                    </h3>
                    <p class="text-xs text-gray-400">Gạt công tắc để khóa món trên điện thoại của khách ngay lập tức</p>
                </div>
                <button onclick="closeInventoryModal()" class="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">✕</button>
            </div>

            <div class="space-y-2 max-h-[50vh] overflow-y-auto pr-1" id="inventory-items-list">
                <!-- Populated by JS -->
            </div>
        </div>
    </div>

    <!-- ================= APPLICATION LOGIC (JAVASCRIPT) ================= -->
    <script>
        // API Base Endpoint
        const API_URL = 'api.php';

        // Global State
        let allMenuItems = [];
        let allTables = [];
        let currentRole = 'qr';
        let currentTableId = 1;
        let cart = [];
        let activePosTableId = 2;
        let aiSelectedDiners = 2;
        let aiSelectedTaste = 'light';
        let activePaymentMethod = 'vietqr';

        // Format VNĐ
        function formatPrice(num) {
            return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num).replace('₫', 'đ');
        }

        // Initialize App
        document.addEventListener('DOMContentLoaded', () => {
            lucide.createIcons();
            loadMenu();
            loadTables();
            loadKitchenOrders();
            loadAnalytics();

            // Auto polling for real-time sync every 5s
            setInterval(() => {
                if (currentRole === 'kitchen') loadKitchenOrders();
                if (currentRole === 'pos') { loadTables(); loadAnalytics(); }
            }, 5000);
        });

        // Switch role tabs
        function switchRole(role) {
            currentRole = role;
            document.querySelectorAll('.view-panel').forEach(el => el.classList.add('hidden'));
            document.querySelectorAll('.role-btn').forEach(btn => {
                btn.className = 'role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all text-gray-400 hover:text-white hover:bg-white/10';
            });

            if (role === 'qr') {
                document.getElementById('view-qr').classList.remove('hidden');
                document.getElementById('btn-role-qr').className = 'role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg';
            } else if (role === 'booking') {
                document.getElementById('view-booking').classList.remove('hidden');
                document.getElementById('btn-role-booking').className = 'role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg';
            } else if (role === 'pos') {
                document.getElementById('view-pos').classList.remove('hidden');
                document.getElementById('btn-role-pos').className = 'role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg';
                loadPosTableDetails(activePosTableId);
            } else if (role === 'kitchen') {
                document.getElementById('view-kitchen').classList.remove('hidden');
                document.getElementById('btn-role-kitchen').className = 'role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg';
                loadKitchenOrders();
            } else if (role === 'admin_menu') {
                document.getElementById('view-admin').classList.remove('hidden');
                document.getElementById('btn-role-admin').className = 'role-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg';
            }
            lucide.createIcons();
        }

        // ================= DATA FETCHING =================
        async function loadMenu(cat = 'all') {
            try {
                const res = await fetch(`${API_URL}?action=get_menu&category=${cat}`);
                const data = await res.json();
                if (data.status === 'success') {
                    allMenuItems = data.data;
                    renderQRMenu(allMenuItems);
                }
            } catch (err) {
                console.error('Error loading menu:', err);
            }
        }

        async function loadTables() {
            try {
                const res = await fetch(`${API_URL}?action=get_tables`);
                const data = await res.json();
                if (data.status === 'success') {
                    allTables = data.data;
                    renderTableSelectors(allTables);
                    renderPOSTables(allTables);
                    renderBookingFloorPlan(allTables);
                }
            } catch (err) {
                console.error('Error loading tables:', err);
            }
        }

        // ================= QR ORDER VIEW LOGIC =================
        function renderQRMenu(items) {
            const container = document.getElementById('qr-menu-grid');
            if (!items.length) {
                container.innerHTML = '<div class="col-span-2 text-center py-10 text-gray-400">Không có món ăn trong danh mục này</div>';
                return;
            }

            container.innerHTML = items.map(item => {
                const isSoldOut = !item.is_available;
                const spices = '🌶️'.repeat(item.spice_level || 0);

                return `
                    <div class="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm flex flex-col justify-between ${isSoldOut ? 'opacity-50 grayscale' : 'card-hover'}">
                        <div class="relative h-28 overflow-hidden">
                            <img src="${item.image}" alt="${item.name}" class="w-full h-full object-cover">
                            ${isSoldOut ? '<span class="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow">TẠM HẾT HÀNG</span>' : ''}
                            <span class="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">★ ${item.rating}</span>
                        </div>
                        <div class="p-2.5 flex-1 flex flex-col justify-between">
                            <div>
                                <h4 class="font-extrabold text-xs text-gray-900 leading-tight">${item.name}</h4>
                                <div class="flex items-center gap-1.5 text-[10px] text-gray-400 mt-1">
                                    <span>🔥 ${item.calories || 350} kcal</span>
                                    ${spices ? `<span>${spices}</span>` : ''}
                                </div>
                                ${item.allergens ? `<span class="text-[9px] text-amber-600 bg-amber-50 px-1 py-0.5 rounded mt-1 inline-block">⚠️ ${item.allergens}</span>` : ''}
                            </div>
                            <div class="flex items-center justify-between mt-2.5 pt-2 border-t border-gray-50">
                                <span class="font-black text-xs text-orange-600">${formatPrice(item.price)}</span>
                                <button onclick="addToCart(${item.id})" ${isSoldOut ? 'disabled' : ''} class="w-7 h-7 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white flex items-center justify-center font-bold text-sm shadow btn-press">
                                    +
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
            lucide.createIcons();
        }

        function filterCategory(cat) {
            document.querySelectorAll('.cat-btn').forEach(btn => {
                btn.className = 'cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-600';
            });
            event.target.className = 'cat-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-orange-500 text-white';
            loadMenu(cat);
        }

        function renderTableSelectors(tables) {
            const select = document.getElementById('qr-table-select');
            select.innerHTML = tables.map(t => `
                <option value="${t.id}" ${t.id === currentTableId ? 'selected' : ''}>
                    Bàn ${String(t.table_number).padStart(2, '0')} (${t.area})
                </option>
            `).join('');
            document.getElementById('cart-table-badge').innerText = String(currentTableId).padStart(2, '0');
            document.getElementById('track-table-num').innerText = String(currentTableId).padStart(2, '0');
        }

        function onTableChange(val) {
            currentTableId = parseInt(val);
            document.getElementById('cart-table-badge').innerText = String(currentTableId).padStart(2, '0');
            document.getElementById('track-table-num').innerText = String(currentTableId).padStart(2, '0');
            Swal.fire({
                icon: 'info',
                title: `Đã đổi sang Bàn ${String(currentTableId).padStart(2, '0')}`,
                toast: true,
                position: 'top-end',
                timer: 1500,
                showConfirmButton: false
            });
        }

        function promptAddFriend() {
            Swal.fire({
                title: 'Thêm bạn cùng bàn (Group Order)',
                input: 'text',
                inputPlaceholder: 'Nhập tên người bạn...',
                showCancelButton: true,
                confirmButtonText: 'Thêm vào',
                cancelButtonText: 'Hủy'
            }).then((res) => {
                if (res.isConfirmed && res.value) {
                    const sel = document.getElementById('group-member-select');
                    const opt = document.createElement('option');
                    opt.value = res.value;
                    opt.innerText = '👤 ' + res.value;
                    opt.selected = true;
                    sel.appendChild(opt);
                    Swal.fire({
                        icon: 'success',
                        title: `Đã thêm bạn "${res.value}" vào nhóm gọi món!`,
                        toast: true,
                        position: 'top-end',
                        timer: 2000,
                        showConfirmButton: false
                    });
                }
            });
        }

        // Cart Actions
        function addToCart(itemId) {
            const item = allMenuItems.find(i => i.id === itemId);
            if (!item) return;

            const member = document.getElementById('group-member-select').value || 'Bạn';
            const exist = cart.find(c => c.itemId === itemId && c.added_by === member);

            if (exist) {
                exist.quantity += 1;
            } else {
                cart.push({
                    itemId: item.id,
                    name: item.name,
                    price: item.price,
                    quantity: 1,
                    size: 'Vừa (M)',
                    added_by: member
                });
            }

            updateCartUI();

            // Killer Feature 3: Upsell popup notification
            const suggestions = allMenuItems.filter(i => (i.category_code === 'drinks' || i.category_code === 'dessert') && i.id !== itemId);
            if (suggestions.length > 0 && Math.random() > 0.4) {
                const upsellItem = suggestions[Math.floor(Math.random() * suggestions.length)];
                Swal.fire({
                    title: '💡 Món ngon dùng kèm:',
                    html: `Món <b>${item.name}</b> sẽ ngon tuyệt khi dùng kèm <b>${upsellItem.name}</b> (+${formatPrice(upsellItem.price)})!`,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Thêm luôn (+)',
                    cancelButtonText: 'Không, cảm ơn',
                    confirmButtonColor: '#FF6B35'
                }).then((r) => {
                    if (r.isConfirmed) {
                        addToCart(upsellItem.id);
                    }
                });
            } else {
                Swal.fire({
                    icon: 'success',
                    title: `Đã thêm ${item.name} (${member} chọn)!`,
                    toast: true,
                    position: 'bottom',
                    timer: 1500,
                    showConfirmButton: false
                });
            }
        }

        function updateCartUI() {
            const count = cart.reduce((s, i) => s + i.quantity, 0);
            const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);

            document.getElementById('cart-count').innerText = count;
            document.getElementById('cart-total').innerText = formatPrice(total);

            // Render modal cart
            const container = document.getElementById('cart-modal-items');
            if (!cart.length) {
                container.innerHTML = '<div class="text-center py-6 text-gray-400 text-xs">Giỏ hàng đang trống</div>';
            } else {
                container.innerHTML = cart.map((item, idx) => `
                    <div class="flex items-center justify-between p-2.5 bg-gray-50 rounded-xl">
                        <div class="flex-1">
                            <h5 class="font-extrabold text-xs text-gray-800">${item.name}</h5>
                            <span class="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.2 rounded font-bold">👤 ${item.added_by}</span>
                            <span class="text-[11px] text-gray-500 ml-1">${formatPrice(item.price)}</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <button onclick="changeCartQty(${idx}, -1)" class="w-6 h-6 rounded-lg bg-white border border-gray-200 flex items-center justify-center font-bold text-xs">-</button>
                            <span class="text-xs font-bold w-4 text-center">${item.quantity}</span>
                            <button onclick="changeCartQty(${idx}, 1)" class="w-6 h-6 rounded-lg bg-orange-500 text-white flex items-center justify-center font-bold text-xs">+</button>
                        </div>
                    </div>
                `).join('');
            }

            updateSplitCalculation();
        }

        function changeCartQty(idx, delta) {
            cart[idx].quantity += delta;
            if (cart[idx].quantity <= 0) cart.splice(idx, 1);
            updateCartUI();
        }

        function openCartModal() {
            document.getElementById('modal-cart').classList.remove('hidden');
        }
        function closeCartModal() {
            document.getElementById('modal-cart').classList.add('hidden');
        }

        // Send order to kitchen via MySQL API
        async function sendOrderToKitchen() {
            if (!cart.length) {
                Swal.fire('Thông báo', 'Giỏ hàng đang trống!', 'warning');
                return;
            }

            try {
                const res = await fetch(`${API_URL}?action=submit_qr_order`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        table_id: currentTableId,
                        customer_name: 'Khách Bàn ' + currentTableId,
                        items: cart
                    })
                });

                const data = await res.json();
                if (data.status === 'success') {
                    cart = [];
                    updateCartUI();
                    closeCartModal();

                    Swal.fire({
                        title: 'Thành công! 🎉',
                        text: 'Phiếu đã được gửi xuống Bếp & lưu vào cơ sở dữ liệu!',
                        icon: 'success',
                        confirmButtonText: 'Theo dõi & Quay thưởng',
                        confirmButtonColor: '#FF6B35'
                    }).then(() => {
                        openTrackingModal();
                    });

                    loadTables();
                } else {
                    Swal.fire('Lỗi', data.message, 'error');
                }
            } catch (err) {
                console.error(err);
                Swal.fire('Lỗi', 'Không thể gửi đơn hàng đến máy chủ!', 'error');
            }
        }

        // Open Tracking Modal
        async function openTrackingModal() {
            document.getElementById('modal-tracking').classList.remove('hidden');
            const container = document.getElementById('tracking-items-list');
            container.innerHTML = '<div class="text-center py-4 text-xs text-gray-400">Đang tải trạng thái món...</div>';

            try {
                const res = await fetch(`${API_URL}?action=get_table_orders&table_id=${currentTableId}`);
                const data = await res.json();

                if (data.status === 'success' && data.items && data.items.length) {
                    container.innerHTML = data.items.map(it => {
                        let statusBadge = '<span class="bg-amber-100 text-amber-700 text-[10px] px-2 py-0.5 rounded-full font-bold">Chờ nấu</span>';
                        if (it.status === 'cooking') statusBadge = '<span class="bg-blue-100 text-blue-700 text-[10px] px-2 py-0.5 rounded-full font-bold">Đang nấu</span>';
                        if (it.status === 'ready') statusBadge = '<span class="bg-emerald-100 text-emerald-700 text-[10px] px-2 py-0.5 rounded-full font-bold">Đã lên món</span>';

                        return `
                            <div class="flex items-center justify-between p-2.5 bg-gray-50 rounded-xl">
                                <div>
                                    <h5 class="font-bold text-xs text-gray-800">${it.item_name} x ${it.quantity}</h5>
                                    <span class="text-[10px] text-gray-400">Người gọi: ${it.added_by}</span>
                                </div>
                                <div class="text-right">
                                    ${statusBadge}
                                    <p class="text-[11px] font-bold text-gray-700 mt-1">${formatPrice(it.price * it.quantity)}</p>
                                </div>
                            </div>
                        `;
                    }).join('');
                } else {
                    container.innerHTML = '<div class="text-center py-4 text-xs text-gray-400">Chưa có món nào được đặt tại bàn này</div>';
                }
            } catch (err) {
                container.innerHTML = '<div class="text-center py-4 text-xs text-red-500">Lỗi kết nối cơ sở dữ liệu</div>';
            }
        }

        function closeTrackingModal() {
            document.getElementById('modal-tracking').classList.add('hidden');
        }

        // Killer Feature 5: Lucky Spin Wheel
        function triggerSpinWheel() {
            const btn = document.getElementById('btn-spin');
            btn.disabled = true;
            btn.innerText = 'Đang quay... 🎲';

            setTimeout(() => {
                confetti({
                    particleCount: 100,
                    spread: 70,
                    origin: { y: 0.6 }
                });

                const prizes = [
                    '🍨 TẶNG 1 TRÁNG MIỆNG CHÈ KHÚC BẠCH (0đ)',
                    '🎟️ VOUCHER GIẢM 50.000đ CHO LẦN SAU',
                    '🏷️ GIẢM TRỰC TIẾP 10% TỔNG HÓA ĐƠN NÀY'
                ];
                const wonPrize = prizes[Math.floor(Math.random() * prizes.length)];

                Swal.fire({
                    title: 'CHÚC MỪNG BẠN! 🎊',
                    html: `Bạn đã trúng phần quà:<br><b class="text-orange-600 text-base mt-2 inline-block">${wonPrize}</b>`,
                    icon: 'success',
                    confirmButtonText: 'Nhận quà ngay',
                    confirmButtonColor: '#FF6B35'
                });

                btn.innerText = 'Đã quay xong! ✓';
            }, 1800);
        }

        // Killer Feature 4: Split Bill Calculation
        function updateSplitCalculation() {
            const mode = document.getElementById('split-mode')?.value || 'equal';
            const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);

            if (mode === 'equal') {
                const membersCount = 2; // Default 2
                const per = Math.round(total / membersCount);
                document.getElementById('split-per-person').innerText = formatPrice(per);
            } else {
                // By item
                const myItems = cart.filter(c => c.added_by === 'Bạn').reduce((s, i) => s + i.price * i.quantity, 0);
                document.getElementById('split-per-person').innerText = formatPrice(myItems) + ' (Phần của Bạn)';
            }
        }

        // Loyalty check
        async function checkLoyaltyCustomer() {
            const phone = document.getElementById('loyalty-phone-input').value.trim();
            if (!phone) return;

            try {
                const res = await fetch(`${API_URL}?action=check_loyalty&phone=${phone}`);
                const data = await res.json();
                const box = document.getElementById('loyalty-info');

                if (data.status === 'success') {
                    box.classList.remove('hidden');
                    box.innerHTML = `
                        <b>👑 Hội viên: ${data.data.name}</b> (${data.data.tier.toUpperCase()})<br>
                        ✨ Điểm thưởng: <b>${data.data.points} pts</b> | Chiết khấu: <b>-${data.data.discount}%</b>
                    `;
                    document.getElementById('pos-discount-select').value = data.data.discount;
                    recalculateBill();
                } else {
                    box.classList.remove('hidden');
                    box.innerHTML = '⚠️ Số điện thoại chưa là thành viên. Bạn sẽ được tích lũy điểm sau hóa đơn này!';
                }
            } catch (e) {
                console.error(e);
            }
        }

        // Call waiter
        async function callWaiter(type) {
            try {
                const form = new FormData();
                form.append('table_id', currentTableId);
                form.append('type', type);

                const res = await fetch(`${API_URL}?action=request_attention`, {
                    method: 'POST',
                    body: form
                });
                const data = await res.json();

                Swal.fire({
                    icon: 'success',
                    title: data.message,
                    toast: true,
                    position: 'top-end',
                    timer: 2000,
                    showConfirmButton: false
                });

                loadTables();
            } catch (e) {
                console.error(e);
            }
        }

        // ================= AI RECOMMENDER LOGIC =================
        function openAIModal() {
            document.getElementById('modal-ai').classList.remove('hidden');
            generateAICombo();
        }
        function closeAIModal() {
            document.getElementById('modal-ai').classList.add('hidden');
        }

        function setAIDiners(d) {
            aiSelectedDiners = d;
            document.querySelectorAll('.ai-diner-btn').forEach(b => b.className = 'ai-diner-btn border border-gray-200 py-2 rounded-xl text-xs font-bold');
            event.target.className = 'ai-diner-btn active border-2 border-orange-500 bg-orange-50 text-orange-600 py-2 rounded-xl text-xs font-bold';
            generateAICombo();
        }

        function setAITaste(t) {
            aiSelectedTaste = t;
            document.querySelectorAll('.ai-taste-btn').forEach(b => b.className = 'ai-taste-btn border border-gray-200 p-2 rounded-xl text-xs font-bold flex flex-col items-center');
            event.target.closest('button').className = 'ai-taste-btn active border-2 border-orange-500 bg-orange-50 text-orange-600 p-2 rounded-xl text-xs font-bold flex flex-col items-center';
            generateAICombo();
        }

        let recommendedCombo = [];
        function generateAICombo() {
            const container = document.getElementById('ai-combo-items');
            recommendedCombo = [];

            // Simple recommendation heuristic
            let filtered = [...allMenuItems];
            if (aiSelectedTaste === 'spicy') {
                filtered.sort((a,b) => (b.spice_level || 0) - (a.spice_level || 0));
            } else if (aiSelectedTaste === 'light') {
                filtered.sort((a,b) => (a.calories || 300) - (b.calories || 300));
            }

            recommendedCombo = filtered.slice(0, aiSelectedDiners > 2 ? 4 : 3);
            const total = recommendedCombo.reduce((s, i) => s + i.price, 0);

            container.innerHTML = recommendedCombo.map(i => `
                <div class="flex justify-between items-center py-1 border-b border-gray-100">
                    <span>${i.name}</span>
                    <span class="font-bold text-orange-600">${formatPrice(i.price)}</span>
                </div>
            `).join('') + `
                <div class="flex justify-between font-extrabold pt-1 text-gray-900">
                    <span>Tổng Combo:</span>
                    <span>${formatPrice(total)}</span>
                </div>
            `;
        }

        function applyAIComboToCart() {
            recommendedCombo.forEach(it => {
                cart.push({
                    itemId: it.id,
                    name: it.name,
                    price: it.price,
                    quantity: 1,
                    size: 'Vừa (M)',
                    added_by: 'Gợi ý AI'
                });
            });
            updateCartUI();
            closeAIModal();
            Swal.fire({
                title: 'Đã thêm Combo AI vào giỏ hàng!',
                icon: 'success',
                toast: true,
                position: 'bottom',
                timer: 2000,
                showConfirmButton: false
            });
        }

        // ================= BOOKING VIEW LOGIC =================
        function renderBookingFloorPlan(tables) {
            const grid = document.getElementById('booking-tables-grid');
            grid.innerHTML = tables.map(t => {
                let color = 'border-emerald-500 bg-emerald-50 text-emerald-800';
                let statusText = 'Trống';
                let disabled = '';

                if (t.status === 'occupied') {
                    color = 'border-red-400 bg-red-50 text-red-700 opacity-60 cursor-not-allowed';
                    statusText = 'Có khách';
                    disabled = 'disabled';
                } else if (t.status === 'reserved') {
                    color = 'border-amber-400 bg-amber-50 text-amber-700 opacity-60 cursor-not-allowed';
                    statusText = 'Đã đặt';
                    disabled = 'disabled';
                }

                return `
                    <label class="border-2 ${color} p-2 rounded-xl flex flex-col justify-between cursor-pointer text-center relative ${disabled ? '' : 'hover:scale-105 transition-all'}">
                        <input type="radio" name="booking_table" value="${t.id}" ${disabled} class="hidden peer">
                        <span class="text-xs font-black">${t.name}</span>
                        <span class="text-[10px]">${t.capacity} chỗ</span>
                        <span class="text-[9px] font-bold mt-1">${statusText}</span>
                    </label>
                `;
            }).join('');
        }

        async function handleBookingSubmit(e) {
            e.preventDefault();
            const selectedTable = document.querySelector('input[name="booking_table"]:checked');
            if (!selectedTable) {
                Swal.fire('Vui lòng chọn bàn!', 'Hãy click chọn một bàn còn trống trên sơ đồ bên phải', 'warning');
                return;
            }

            const body = {
                customer_name: document.getElementById('bk-name').value,
                phone: document.getElementById('bk-phone').value,
                booking_date: document.getElementById('bk-date').value,
                booking_time: document.getElementById('bk-time').value,
                guests_count: parseInt(document.getElementById('bk-guests').value),
                area: document.getElementById('bk-area').value,
                table_id: parseInt(selectedTable.value),
                decor_package: document.querySelector('input[name="decor"]:checked')?.value || 'none',
                notes: document.getElementById('bk-notes').value
            };

            try {
                const res = await fetch(`${API_URL}?action=submit_booking`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
                const data = await res.json();

                if (data.status === 'success') {
                    Swal.fire({
                        title: 'Đặt bàn thành công! 🎊',
                        html: `Mã xác nhận của quý khách:<br><b class="text-purple-600 text-2xl my-2 inline-block">${data.booking_code}</b><br>Nhân viên sẽ liên hệ qua SĐT ${body.phone} để xác nhận.`,
                        icon: 'success',
                        confirmButtonColor: '#FF6B35'
                    });
                    document.getElementById('booking-form').reset();
                    loadTables();
                } else {
                    Swal.fire('Lỗi', data.message, 'error');
                }
            } catch (err) {
                console.error(err);
                Swal.fire('Lỗi', 'Không thể kết nối máy chủ!', 'error');
            }
        }

        // ================= POS VIEW LOGIC =================
        function renderPOSTables(tables) {
            const grid = document.getElementById('pos-tables-grid');
            grid.innerHTML = tables.map(t => {
                let badgeClass = 'bg-emerald-500 text-white';
                let borderClass = 'border-emerald-200 hover:border-emerald-500';

                if (t.status === 'occupied') {
                    badgeClass = 'bg-red-500 text-white';
                    borderClass = 'border-red-200 hover:border-red-500';
                } else if (t.status === 'reserved') {
                    badgeClass = 'bg-amber-500 text-white';
                    borderClass = 'border-amber-200 hover:border-amber-500';
                } else if (t.status === 'attention') {
                    badgeClass = 'bg-blue-500 text-white animate-attention';
                    borderClass = 'border-blue-400 ring-2 ring-blue-300';
                }

                const isActive = t.id === activePosTableId;

                return `
                    <div onclick="selectPosTable(${t.id})" class="bg-gray-50 border-2 ${borderClass} ${isActive ? 'ring-2 ring-orange-500 shadow-md' : ''} p-3 rounded-2xl cursor-pointer card-hover flex flex-col justify-between h-28">
                        <div class="flex justify-between items-start">
                            <span class="font-extrabold text-xs text-gray-800">${t.name}</span>
                            <span class="text-[9px] px-1.5 py-0.5 rounded-full font-bold ${badgeClass}">
                                ${t.status.toUpperCase()}
                            </span>
                        </div>
                        <div class="my-auto">
                            <p class="font-black text-sm text-gray-900">${formatPrice(t.current_order_total || 0)}</p>
                            <p class="text-[10px] text-gray-400">${t.seat_time || 'Chưa ngồi'}</p>
                        </div>
                        <div class="text-[10px] text-gray-500 flex justify-between border-t border-gray-200 pt-1">
                            <span>${t.area}</span>
                            <span>${t.capacity} ghế</span>
                        </div>
                    </div>
                `;
            }).join('');
        }

        async function selectPosTable(tableId) {
            activePosTableId = tableId;
            loadTables();
            loadPosTableDetails(tableId);
        }

        async function loadPosTableDetails(tableId) {
            const table = allTables.find(t => t.id === tableId);
            document.getElementById('bill-table-title').innerText = table ? `Chi tiết ${table.name}` : `Chi tiết Bàn ${tableId}`;

            try {
                const res = await fetch(`${API_URL}?action=get_table_orders&table_id=${tableId}`);
                const data = await res.json();

                const container = document.getElementById('pos-bill-items');
                if (data.status === 'success' && data.order && data.items.length) {
                    document.getElementById('bill-order-code').innerText = `Mã đơn: ${data.order.order_code}`;
                    container.innerHTML = data.items.map(it => `
                        <div class="flex items-center justify-between p-2 bg-gray-50 rounded-xl text-xs">
                            <div>
                                <p class="font-bold text-gray-800">${it.item_name}</p>
                                <span class="text-[10px] text-gray-400">${formatPrice(it.price)} x ${it.quantity} (${it.added_by})</span>
                            </div>
                            <span class="font-bold text-gray-900">${formatPrice(it.price * it.quantity)}</span>
                        </div>
                    `).join('');

                    document.getElementById('calc-subtotal').innerText = formatPrice(data.order.total_amount);
                    recalculateBill();
                } else {
                    document.getElementById('bill-order-code').innerText = 'Bàn chưa có đơn hàng hoạt động';
                    container.innerHTML = '<div class="text-center py-8 text-xs text-gray-400">Bàn đang trống</div>';
                    document.getElementById('calc-subtotal').innerText = '0đ';
                    document.getElementById('calc-discount').innerText = '-0đ';
                    document.getElementById('calc-vat').innerText = '0đ';
                    document.getElementById('calc-final').innerText = '0đ';
                }
            } catch (e) {
                console.error(e);
            }
        }

        function recalculateBill() {
            const subtotalStr = document.getElementById('calc-subtotal').innerText.replace(/[^\d]/g, '');
            const subtotal = parseInt(subtotalStr) || 0;
            const discountPct = parseInt(document.getElementById('pos-discount-select').value) || 0;

            const discountAmount = Math.round(subtotal * (discountPct / 100));
            const afterDiscount = subtotal - discountAmount;
            const vatAmount = Math.round(afterDiscount * 0.08);
            const finalAmount = afterDiscount + vatAmount;

            document.getElementById('calc-discount').innerText = '-' + formatPrice(discountAmount);
            document.getElementById('calc-vat').innerText = formatPrice(vatAmount);
            document.getElementById('calc-final').innerText = formatPrice(finalAmount);
        }

        function setPaymentMethod(method) {
            activePaymentMethod = method;
            document.querySelectorAll('.pm-btn').forEach(b => b.className = 'pm-btn border-2 border-gray-200 text-gray-700 font-bold text-xs py-2 rounded-xl flex flex-col items-center gap-1');
            document.getElementById(`pm-${method}`).className = 'pm-btn border-2 border-orange-500 bg-orange-50 text-orange-700 font-bold text-xs py-2 rounded-xl flex flex-col items-center gap-1';
        }

        async function executeCheckout() {
            const discountPct = parseInt(document.getElementById('pos-discount-select').value) || 0;

            const form = new FormData();
            form.append('table_id', activePosTableId);
            form.append('discount_percent', discountPct);
            form.append('payment_method', activePaymentMethod);

            try {
                const res = await fetch(`${API_URL}?action=checkout_table`, {
                    method: 'POST',
                    body: form
                });
                const data = await res.json();

                if (data.status === 'success') {
                    Swal.fire({
                        title: 'Thanh toán thành công! 💰',
                        text: `Đã thu số tiền: ${formatPrice(data.data.final_amount)} qua ${activePaymentMethod.toUpperCase()}`,
                        icon: 'success',
                        confirmButtonColor: '#FF6B35'
                    });
                    loadTables();
                    loadAnalytics();
                    loadPosTableDetails(activePosTableId);
                } else {
                    Swal.fire('Lỗi', data.message, 'warning');
                }
            } catch (err) {
                console.error(err);
            }
        }

        function previewThermalReceipt() {
            const subtotal = document.getElementById('calc-subtotal').innerText;
            const discount = document.getElementById('calc-discount').innerText;
            const vat = document.getElementById('calc-vat').innerText;
            const final = document.getElementById('calc-final').innerText;
            const itemsHtml = document.getElementById('pos-bill-items').innerHTML;

            document.getElementById('rec-subtotal').innerText = subtotal;
            document.getElementById('rec-discount').innerText = discount;
            document.getElementById('rec-vat').innerText = vat;
            document.getElementById('rec-total').innerText = final;
            document.getElementById('rec-items').innerHTML = itemsHtml;

            // Generate VietQR dynamic code (VCB - 9326986694 - NGUYEN DANG KHAI)
            const rawFinal = parseInt(final.replace(/[^\d]/g, '')) || 100000;
            const tableStr = String(activePosTableId).padStart(2, '0');
            const qrUrl = `https://img.vietqr.io/image/VCB-9326986694-compact2.png?amount=${rawFinal}&addInfo=BAN${tableStr}%20ORD-B${tableStr}&accountName=NGUYEN%20DANG%20KHAI`;
            document.getElementById('rec-qr-img').src = qrUrl;

            document.getElementById('modal-receipt').classList.remove('hidden');
        }
        function closeReceiptModal() {
            document.getElementById('modal-receipt').classList.add('hidden');
        }

        function promptTransferTable() {
            Swal.fire({
                title: 'Chuyển bàn',
                text: `Chuyển toàn bộ món từ Bàn ${activePosTableId} sang Bàn số:`,
                input: 'number',
                inputAttributes: { min: 1, max: 12 },
                showCancelButton: true,
                confirmButtonText: 'Chuyển ngay'
            }).then((r) => {
                if (r.isConfirmed && r.value) {
                    Swal.fire('Thành công', `Đã chuyển khách sang Bàn ${r.value}!`, 'success');
                }
            });
        }

        function promptMergeTable() {
            Swal.fire({
                title: 'Ghép bàn',
                text: `Ghép hóa đơn của Bàn ${activePosTableId} với Bàn số:`,
                input: 'number',
                inputAttributes: { min: 1, max: 12 },
                showCancelButton: true,
                confirmButtonText: 'Ghép ngay'
            }).then((r) => {
                if (r.isConfirmed && r.value) {
                    Swal.fire('Thành công', `Đã gộp hóa đơn với Bàn ${r.value}!`, 'success');
                }
            });
        }

        async function loadAnalytics() {
            try {
                const res = await fetch(`${API_URL}?action=get_analytics`);
                const data = await res.json();
                if (data.status === 'success') {
                    document.getElementById('kpi-revenue').innerText = formatPrice(data.data.revenue);
                    document.getElementById('kpi-orders').innerText = `${data.data.completed_orders} đơn`;
                    document.getElementById('kpi-tables').innerText = `${data.data.active_tables} / 12 bàn`;
                    document.getElementById('kpi-bookings').innerText = `${data.data.upcoming_bookings} bàn`;
                }
            } catch (e) {
                console.error(e);
            }
        }

        // ================= KITCHEN (KDS) LOGIC =================
        async function loadKitchenOrders() {
            try {
                const res = await fetch(`${API_URL}?action=get_kitchen_orders`);
                const data = await res.json();
                const grid = document.getElementById('kitchen-tickets-grid');

                if (data.status === 'success' && data.data && data.data.length) {
                    grid.innerHTML = data.data.map(ord => {
                        let borderColor = 'border-amber-400 bg-amber-50/20';
                        let actionBtn = `
                            <button onclick="updateKitchenStatus(${ord.order_id}, 'ready')" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2 rounded-xl text-xs shadow btn-press">
                                ✓ Hoàn thành / Báo bưng món
                            </button>
                        `;

                        if (ord.order_status === 'ready') {
                            borderColor = 'border-emerald-500 bg-emerald-50/20';
                            actionBtn = `
                                <button onclick="updateKitchenStatus(${ord.order_id}, 'served')" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-2 rounded-xl text-xs shadow btn-press">
                                    🍽️ Đã phục vụ khách
                                </button>
                            `;
                        }

                        return `
                            <div class="bg-white border-2 ${borderColor} rounded-3xl p-4 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div class="flex justify-between items-start border-b border-gray-100 pb-2 mb-2">
                                        <div>
                                            <h3 class="font-black text-sm text-gray-900">${ord.table_name}</h3>
                                            <p class="text-[10px] text-gray-400">${ord.order_code}</p>
                                        </div>
                                        <span class="bg-gray-100 text-gray-600 text-[10px] px-2 py-0.5 rounded font-bold">12 phút trước</span>
                                    </div>
                                    <div class="space-y-2 mb-3">
                                        ${ord.items.map(it => `
                                            <div class="text-xs">
                                                <div class="flex justify-between font-bold text-gray-800">
                                                    <span>${it.item_name}</span>
                                                    <span>x${it.quantity}</span>
                                                </div>
                                                ${it.note ? `<p class="text-[11px] text-red-600 font-extrabold">⚠️ Ghi chú: ${it.note}</p>` : ''}
                                                <p class="text-[10px] text-gray-400">Người gọi: ${it.added_by}</p>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                                ${actionBtn}
                            </div>
                        `;
                    }).join('');
                } else {
                    grid.innerHTML = '<div class="col-span-4 text-center py-12 text-gray-400 text-sm">Hiện không có phiếu gọi món nào đang chờ nấu! 🎉</div>';
                }
            } catch (e) {
                console.error(e);
            }
        }

        async function updateKitchenStatus(orderId, status) {
            const form = new FormData();
            form.append('order_id', orderId);
            form.append('status', status);

            try {
                const res = await fetch(`${API_URL}?action=update_kitchen_status`, {
                    method: 'POST',
                    body: form
                });
                const data = await res.json();
                Swal.fire({
                    icon: 'success',
                    title: data.message,
                    toast: true,
                    position: 'top-end',
                    timer: 1500,
                    showConfirmButton: false
                });
                loadKitchenOrders();
            } catch (e) {
                console.error(e);
            }
        }

        // Inventory Sold Out Modal
        function openInventoryModal() {
            document.getElementById('modal-inventory').classList.remove('hidden');
            const container = document.getElementById('inventory-items-list');
            container.innerHTML = allMenuItems.map(it => `
                <div class="flex items-center justify-between p-3 bg-gray-50 rounded-2xl border border-gray-100">
                    <div class="flex items-center gap-3">
                        <img src="${it.image}" class="w-10 h-10 rounded-xl object-cover">
                        <div>
                            <h5 class="font-extrabold text-xs text-gray-800">${it.name}</h5>
                            <span class="text-[10px] text-gray-400">${formatPrice(it.price)}</span>
                        </div>
                    </div>
                    <button onclick="toggleSoldOut(${it.id})" class="px-3 py-1.5 rounded-xl text-xs font-black transition-all ${it.is_available ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-red-500 text-white shadow-md'}">
                        ${it.is_available ? 'Đang bán (Còn hàng)' : 'TẠM HẾT (Sold-out 86)'}
                    </button>
                </div>
            `).join('');
        }
        function closeInventoryModal() {
            document.getElementById('modal-inventory').classList.add('hidden');
        }

        async function toggleSoldOut(itemId) {
            const form = new FormData();
            form.append('item_id', itemId);

            try {
                const res = await fetch(`${API_URL}?action=toggle_sold_out`, {
                    method: 'POST',
                    body: form
                });
                const data = await res.json();
                Swal.fire({
                    icon: 'info',
                    title: data.message,
                    toast: true,
                    position: 'top-end',
                    timer: 1500,
                    showConfirmButton: false
                });
                await loadMenu();
                openInventoryModal();
            } catch (e) {
                console.error(e);
            }
        }

        // ================= FORM THÊM MÓN VÀO DATABASE =================
        async function handleAddItemSubmit(e) {
            e.preventDefault();
            const form = new FormData();
            form.append('name', document.getElementById('new-item-name').value);
            form.append('category_code', document.getElementById('new-item-category').value);
            form.append('price', document.getElementById('new-item-price').value);
            form.append('calories', document.getElementById('new-item-calories').value);
            form.append('spice_level', document.getElementById('new-item-spice').value);
            form.append('allergens', document.getElementById('new-item-allergens').value);
            form.append('image', document.getElementById('new-item-image').value);
            form.append('description', document.getElementById('new-item-desc').value);

            try {
                const res = await fetch(`${API_URL}?action=add_menu_item`, {
                    method: 'POST',
                    body: form
                });
                const data = await res.json();

                if (data.status === 'success') {
                    Swal.fire({
                        title: 'Đã thêm món mới!',
                        text: data.message,
                        icon: 'success',
                        confirmButtonColor: '#FF6B35'
                    });
                    document.getElementById('add-item-form').reset();
                    await loadMenu();
                    switchRole('qr'); // Switch to QR to see new item
                } else {
                    Swal.fire('Lỗi', data.message, 'error');
                }
            } catch (err) {
                console.error(err);
                Swal.fire('Lỗi', 'Không thể thêm dữ liệu vào cơ sở dữ liệu!', 'error');
            }
        }
    </script>
</body>
</html>
