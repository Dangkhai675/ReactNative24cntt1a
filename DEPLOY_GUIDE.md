# 🚀 HƯỚNG DẪN TRIỂN KHAI SMART RESTAURANT POS LÊN TÊN MIỀN CHÍNH THỨC

Tài liệu này cung cấp toàn bộ quy trình đưa hệ thống **Smart Restaurant POS (Hệ thống Nhà hàng Thông minh Thế hệ mới)** lên tên miền riêng (ví dụ: `https://nhahangcuaban.com` hoặc `https://pos.nhahangcuaban.com`).

---

## 📦 1. TỔNG QUAN BỘ MÃ NGUỒN SẴN SÀNG TRIỂN KHAI

Hệ thống cung cấp sẵn 2 gói triển khai tối ưu:

| Thư mục | Định dạng | Công nghệ | Mục đích triển khai |
| :--- | :--- | :--- | :--- |
| `restaurant-pos/dist/` | SPA Web App | React 18, Vite, Tailwind CSS | Giao diện hiện đại siêu tốc, hỗ trợ PWA di động, in mã QR standee theo tên miền. |
| `restaurant/` | Full-stack PHP | PHP 8.x + MySQL + REST API | Backend lưu trữ đơn hàng, bàn ăn, khách đặt bàn và API đồng bộ dữ liệu. |

---

## 🌐 2. HƯỚNG DẪN TRIỂN KHAI TRÊN HOSTING (cPanel / DirectAdmin / Shared Hosting)

### Bước 1: Khởi tạo Cơ sở Dữ liệu MySQL
1. Đăng nhập vào cPanel/DirectAdmin $\rightarrow$ Mục **MySQL Databases**.
2. Tạo mới Database (ví dụ: `u12345_smart_restaurant_pos`).
3. Tạo MySQL User & Mật khẩu, gán **All Privileges** vào Database vừa tạo.
4. Mở **phpMyAdmin** $\rightarrow$ Chọn Database vừa tạo $\rightarrow$ Bấm tab **Import (Nhập)** $\rightarrow$ Chọn file `restaurant/database.sql` và bấm **Go**.
   *(Hoặc bạn có thể dùng trình cài đặt 1-Click tại `restaurant/install.php`)*.

### Bước 2: Cập nhật thông tin kết nối Database
Mở file `restaurant/config.php` và điền thông số Database của hosting:
```php
return [
    'db' => [
        'host' => 'localhost',
        'port' => '3306',
        'name' => 'u12345_smart_restaurant_pos',
        'user' => 'u12345_dbuser',
        'pass' => 'MatKhauCuaBan123@',
        'charset' => 'utf8mb4'
    ],
    'vietqr' => [
        'bank' => 'VCB',
        'account' => '9326986694',
        'name' => 'NGUYEN DANG KHAI'
    ]
];
```

### Bước 3: Upload mã nguồn lên thư mục gốc tên miền (`public_html`)
1. Mở thư mục `restaurant-pos/` trên máy và chạy lệnh build:
   ```bash
   npm run build
   ```
2. Upload toàn bộ nội dung trong thư mục `restaurant-pos/dist/` (bao gồm file `.htaccess`, `index.html`, thư mục `assets/`, `manifest.json`) vào thư mục `public_html/`.
3. Upload thư mục `restaurant/` vào thư mục `public_html/restaurant/` (để phục vụ API backend).

---

## 🖥️ 3. HƯỚNG DẪN TRIỂN KHAI TRÊN VPS (Ubuntu / Debian / Nginx)

Nếu bạn sử dụng VPS riêng với Nginx và PHP-FPM:
1. Sao chép cấu hình từ file `restaurant/nginx.conf` vào `/etc/nginx/sites-available/restaurant.conf`.
2. Thay đổi `server_name yourdomain.com;` thành tên miền của bạn.
3. Kích hoạt site và nạp lại Nginx:
   ```bash
   sudo ln -s /etc/nginx/sites-available/restaurant.conf /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```
4. Cài đặt chứng chỉ SSL miễn phí (HTTPS) với Let's Encrypt Certbot:
   ```bash
   sudo apt install certbot python3-certbot-nginx -y
   sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
   ```

---

## 🖨️ 4. TẠO & IN BỘ STANDEE MÃ QR ĐỂ BÀN CHO TÊN MIỀN MỚI

Khi hệ thống đã chạy trên tên miền (ví dụ `https://nhahangcuaban.com`):

1. Truy cập vào phân hệ **💻 Thu ngân POS**.
2. Trên thanh tiêu đề, bấm vào nút **"In mã QR bàn"**.
3. Hệ thống sẽ **tự động điền tên miền hiện tại** (hoặc bạn có thể tự nhập tên miền tùy ý).
4. Xem trước 12 thẻ Standee để bàn (khổ chuẩn A5/A6) gồm:
   - Logo & Tên nhà hàng của bạn.
   - Số bàn (BÀN 01, BÀN 02,...).
   - Ảnh mã QR nét cao chứa token bảo mật chống sửa URL:  
     `https://nhahangcuaban.com/?table=1&token=tok_b01_secure_a89f&view=qr`
   - Thông tin Tên Wifi & Mật khẩu quán.
   - Hotline hỗ trợ khách.
5. Bấm nút **"IN BẢN STANDEE"** để in trực tiếp ra máy in màu và đặt vào chân đế mica để tại bàn cho thực khách quét mã!

---

## 💳 5. THIẾT LẬP TÀI KHOẢN VIETQR NHẬN TIỀN TRỰC TIẾP

Hệ thống đã tích hợp sẵn tài khoản mặc định:
- **Ngân hàng:** Vietcombank (VCB)
- **Số tài khoản:** `9326986694`
- **Tên chủ tài khoản:** `NGUYEN DANG KHAI`

### Cách thay đổi hoặc cập nhật thông tin nhà hàng:
- Tại màn hình **💻 POS Thu ngân**, bấm nút **"Cài đặt & VietQR"**.
- Chỉnh sửa Tên nhà hàng, Địa chỉ, Hotline, Wifi Quán, Số tài khoản ngân hàng và bấm **"Lưu cấu hình"**.
- Mọi hóa đơn in ra và mã QR thanh toán của khách sẽ lập tức cập nhật theo thông tin mới!

---

## 📱 6. CÀI ĐẶT ỨNG DỤNG DI ĐỘNG (PWA / ADD TO HOME SCREEN)

Khi khách hàng hoặc nhân viên mở link trên Safari (iOS) hoặc Chrome (Android):
- Hệ thống hỗ trợ chế độ **PWA (Progressive Web App)** toàn màn hình.
- Trên iPhone: Bấm nút **Chia sẻ (Share)** $\rightarrow$ Chọn **"Thêm vào Màn hình chính" (Add to Home Screen)**.
- Ứng dụng sẽ hoạt động mượt mà như một ứng dụng Native không hiển thị thanh URL trình duyệt.
