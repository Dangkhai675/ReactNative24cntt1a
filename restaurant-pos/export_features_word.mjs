import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
} from 'docx';
import fs from 'fs';
import path from 'path';

const primaryColor = 'EA580C'; // Cam thương hiệu
const secondaryColor = '1E293B'; // Xám đậm
const mutedColor = '64748B';
const headerBg = 'FFF7ED';
const tableHeaderBg = '1E293B';
const altRowBg = 'F8FAFC';

const cellBorders = {
  top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
};

const makeHeading = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 120 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 28,
        color: primaryColor,
      }),
    ],
  });

const makeSubHeading = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 80 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24,
        color: secondaryColor,
      }),
    ],
  });

const makeBullet = (title, desc) =>
  new Paragraph({
    spacing: { before: 40, after: 60 },
    indent: { left: 360 },
    children: [
      new TextRun({ text: '• ', bold: true, color: primaryColor }),
      new TextRun({ text: `${title}: `, bold: true, color: secondaryColor }),
      new TextRun({ text: desc, color: '334155' }),
    ],
  });

const makeTable = (headers, rows, colWidths) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h, idx) =>
          new TableCell({
            width: colWidths ? { size: colWidths[idx], type: WidthType.PERCENTAGE } : undefined,
            shading: { type: ShadingType.SOLID, color: tableHeaderBg },
            borders: cellBorders,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              new Paragraph({
                children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 21 })],
              }),
            ],
          })
        ),
      }),
      ...rows.map((row, rIdx) =>
        new TableRow({
          children: row.map((cellText, cIdx) =>
            new TableCell({
              width: colWidths ? { size: colWidths[cIdx], type: WidthType.PERCENTAGE } : undefined,
              shading: rIdx % 2 === 1 ? { type: ShadingType.SOLID, color: altRowBg } : undefined,
              borders: cellBorders,
              margins: { top: 90, bottom: 90, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: cellText,
                      bold: cIdx === 0,
                      size: 20,
                      color: cIdx === 0 ? secondaryColor : '334155',
                    }),
                  ],
                }),
              ],
            })
          ),
        })
      ),
    ],
  });

const buildDoc = () => {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Arial',
            size: 22, // 11pt
            color: secondaryColor,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1100, right: 1100, bottom: 1100, left: 1100 },
          },
        },
        children: [
          // Tiêu đề chính
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'BÁO CÁO TỔNG HỢP CHỨC NĂNG & GIAO DIỆN HỆ THỐNG',
                bold: true,
                size: 32,
                color: primaryColor,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: 'VỊ NGON - SMART RESTAURANT POS & QR ORDERING SYSTEM',
                bold: true,
                size: 26,
                color: secondaryColor,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 260 },
            children: [
              new TextRun({
                text: 'Tài liệu rà soát hiện trạng giao diện, tính năng đã hoàn thiện và danh mục đề xuất bổ sung',
                italics: true,
                size: 20,
                color: mutedColor,
              }),
            ],
          }),

          // Mục I
          makeHeading('I. KIẾN TRÚC PHÂN HỆ & ĐIỀU HƯỚNG (App.jsx)'),
          makeTable(
            ['Phân hệ', 'Đường dẫn / Cách truy cập', 'Đối tượng sử dụng', 'Đặc điểm giao diện'],
            [
              [
                'Phân hệ Khách hàng (CustomerApp)',
                'Mặc định "/" hoặc link QR bàn "?table=5&token=...&view=qr"',
                'Thực khách ngồi tại bàn & khách đặt bàn trước',
                'Tách biệt hoàn toàn với quản trị; gồm 2 tab "Gọi món" & "Đặt bàn"; chân trang có nút kín đáo chuyển sang cổng nội bộ.',
              ],
              [
                'Phân hệ Nội bộ (AdminApp)',
                'URL chứa "?admin=1", "/admin", "mode=pos" hoặc "mode=kitchen"',
                'Chủ quán, Quản lý, Thu ngân, Đầu bếp / Quầy Bar',
                'Yêu cầu đăng nhập (lưu phiên trong localStorage). Desktop dùng tab trên đầu; điện thoại dùng Bottom Bar cố định dưới đáy.',
              ],
            ],
            [20, 26, 22, 32]
          ),

          // Mục II
          makeHeading('II. CHI TIẾT GIAO DIỆN & CHỨC NĂNG ĐÃ CÓ'),

          makeSubHeading('1. Giao diện Khách hàng Gọi món tại bàn (QROrderView.jsx)'),
          makeBullet('Header thông minh tự thu gọn khi cuộn', 'Khi lướt xuống xem món ăn, banner quảng cáo và thanh chọn nhóm tự động thu nhỏ gọn lên trên, giải phóng hơn 80% khung hình cho danh sách món.'),
          makeBullet('Định danh bàn theo QR Token & Gọi món nhóm', 'Hiển thị bàn & khu vực (VD: Bàn 05 VIP - Tầng 2), chọn người gọi món cùng bàn (Bạn, Minh, Lan, + Bạn) và thông báo hoạt động nhóm.'),
          makeBullet('Banner Carousel & Tiện ích nhanh', '3 banner tự chuyển động: Mã giảm giá VIP20 (-20%), Trợ lý AI Gợi Ý Combo, Vòng quay may mắn.'),
          makeBullet('Tìm kiếm & Lọc thực đơn', 'Tìm theo tên/mô tả; lọc 6 danh mục (Tất cả, Khai vị, Món chính, Lẩu/Nướng, Đồ uống, Tráng miệng) và 3 nhãn (Bán chạy, Món cay, Món chay).'),
          makeBullet('Modal Tùy biến món ăn (ItemModal)', 'Chọn kích cỡ (Size), mức đường & mức đá (đồ uống), độ cay (món cay/lẩu), chọn nhiều Topping ăn kèm, ghi chú cho bếp và chỉnh số lượng.'),
          makeBullet('Gọi nhân viên nhanh (ServiceCallModal)', 'Các nút 1 chạm: Xin nước lọc, Xô đá, Khăn lạnh/Giấy ăn, Đổi chén dĩa, Kiểm món, hoặc gọi nhân viên trực tiếp.'),
          makeBullet('Theo dõi tiến độ món (OrderTrackingModal)', 'Hiển thị tiến độ 3 bước (Đã nhận -> Đang nấu -> Lên món) và danh sách món bàn đang gọi.'),
          makeBullet('AI Gợi ý Combo (AIRecommender.jsx)', 'Chọn số người ăn, mức ngân sách (<150k, 150-300k, >300k) và khẩu vị (Thích cay, Thanh đạm, Nhậu lai rai, Dịp đặc biệt) để phối combo 3-5 món & thêm nhanh vào giỏ.'),
          makeBullet('Vòng quay may mắn (SpinWheel.jsx)', 'Vòng quay SVG 8 ô phần thưởng (Giảm 5%-20%, Voucher 50k, Tráng miệng miễn phí).'),
          makeBullet('Cụm nút liên hệ nổi góc trái (FloatingContactWidget.jsx)', '4 nút nổi: Gọi Hotline 0326.986.694, Zalo (bật popup Danh thiếp QR Zalo Đăng Khải + nút chat Zalo), Facebook Fanpage và nút cuộn lên đầu trang.'),

          makeSubHeading('2. Giao diện Khách hàng Đặt bàn trực tuyến (BookingView.jsx)'),
          makeBullet('Bước 1 - Thời gian & Số khách', 'Chọn ngày dùng bữa, khung giờ trưa (11:00-13:00) hoặc tối (17:30-20:30), tăng/giảm số lượng người lớn & trẻ em.'),
          makeBullet('Bước 2 - Khu vực & Sơ đồ bàn', 'Chọn 4 khu vực (Trong nhà máy lạnh, Sân vườn, Ban công, Phòng VIP) và chọn trực tiếp bàn mong muốn.'),
          makeBullet('Bước 3 - Gọi món trước (Pre-order)', 'Chọn trước các món từ thực đơn kèm số lượng để bếp chuẩn bị sẵn trước khi khách tới.'),
          makeBullet('Bước 4 - Thông tin, Đặt cọc VietQR & Vé Check-in', 'Tự tính tiền cọc (Phòng VIP 500k, đoàn >= 5 người 200k, hoặc 30% món đặt trước), thanh toán VietQR động và xuất Thẻ QR Check-in (VN-xxxxxx).'),

          makeSubHeading('3. Giao diện Đăng nhập & POS Thu ngân / Chủ quán (LoginView.jsx & POSDashboard.jsx)'),
          makeBullet('Cổng Đăng nhập nội bộ (LoginView.jsx)', 'Đăng nhập tách biệt với 3 tài khoản mẫu điền nhanh: admin (Thu ngân / Quản lý), kitchen (Đầu bếp), manager (Quản lý nhà hàng).'),
          makeBullet('Thanh Điều hành & Thống kê (Chủ & Thu ngân)', 'Hiển thị doanh thu trong ngày, tỷ trọng thanh toán VietQR / Tiền mặt, số đơn hoàn thành, số bàn phục vụ, lịch đặt bàn. Trên điện thoại tự thu gọn thành ribbon tiết kiệm diện tích.'),
          makeBullet('Cảnh báo bàn cần chú ý', 'Banner nổi bật khi có khách bấm chuông gọi phục vụ hoặc yêu cầu thanh toán từ điện thoại.'),
          makeBullet('Sơ đồ 12 bàn trực quan', 'Lọc trạng thái (Tất cả, Trống, Có khách, Đặt trước, Chú ý). Trên điện thoại hỗ trợ cuộn ngang mượt mà với 3 chế độ xem (2 Tầng, 3 Tầng, 1 Hàng).'),
          makeBullet('Chi tiết bàn & Thanh toán (TableDetailPanel)', 'Xem/xóa món, thêm món tại quầy, xác nhận đã xử lý yêu cầu bàn, áp mã giảm giá (SALE10, VIP20, WELCOME5), tự tính VAT 8%, thanh toán Tiền mặt / VietQR / Thẻ và in hóa đơn.'),
          makeBullet('Chuyển bàn & Gộp bàn (TableTransferModal.jsx)', 'Hỗ trợ chuyển khách sang bàn trống hoặc gộp hóa đơn vào bàn đang có khách.'),
          makeBullet('Thanh toán VietQR động (VietQRPaymentModal.jsx)', 'Sinh mã QR Vietcombank (STK 9326986694 - NGUYEN DANG KHAI) tự động điền số tiền và nội dung chuyển khoản theo bàn/mã đơn.'),
          makeBullet('Bộ in QR để bàn (TableQRPrintModal.jsx)', 'Tạo thẻ standee QR code cho từng bàn hoặc toàn bộ 12 bàn theo tên miền để in ấn.'),
          makeBullet('Báo cáo & Cài đặt (AnalyticsModal.jsx & SettingsModal.jsx)', 'Xem biểu đồ doanh thu theo giờ, Top 5 món bán chạy, cảnh báo tồn kho; chỉnh sửa thông tin nhà hàng, Wifi và tài khoản VietQR.'),

          makeSubHeading('4. Giao diện Bếp & Quầy Bar - KDS (KitchenDisplay.jsx)'),
          makeBullet('Hàng đợi FIFO & Bộ đếm thời gian chờ', 'Sắp xếp đơn theo thứ tự gọi trước làm trước; đếm giờ từng phiếu và tự đổi màu cảnh báo (<10p xanh, 10-15p vàng, >15p đỏ nhấp nháy).'),
          makeBullet('Phân tách trạm chế biến', 'Lọc hiển thị theo Tất cả trạm / Bếp (Đồ ăn) / Quầy Bar (Đồ uống & Tráng miệng) và theo trạng thái (Chờ, Đang nấu, Đã xong).'),
          makeBullet('Điều phối & Thao tác bếp', 'Tick hoàn thành từng món trên phiếu, chuyển trạng thái (Nhận làm -> Hoàn thành -> Đã bưng lên bàn), nút Rung chuông tiếp thực.'),
          makeBullet('Báo hết món (86) & In phiếu KOT', 'Bật/tắt trạng thái tạm hết món tức thì; xem trước và in phiếu chế biến KOT.'),

          // Mục III
          makeHeading('III. CÁC PHẦN CÒN THIẾU / ĐỀ XUẤT BỔ SUNG ĐỂ XEM XÉT'),
          makeTable(
            ['STT', 'Hạng mục / Chức năng', 'Hiện trạng trong mã nguồn', 'Mức độ ưu tiên đề xuất'],
            [
              [
                '1',
                'Modal Giỏ Hàng & Gửi đơn xuống Bếp (QROrderView)',
                'Nút "Xem Giỏ Hàng" mới bật state showCart, chưa có popup danh sách giỏ hàng để chỉnh sửa/xóa và gọi hàm submitOrder().',
                'Cao (Cần làm ngay để khách gửi đơn thật)',
              ],
              [
                '2',
                'Gắn module Chia Bill & Tích điểm thành viên',
                'Đã viết sẵn component BillSplitter.jsx (chia đều, chia theo món, tra cứu SĐT thành viên giảm 5%-20%) nhưng chưa gắn nút mở vào giao diện.',
                'Cao (Code đã có sẵn, chỉ cần nối nút)',
              ],
              [
                '3',
                'Đồng bộ trạng thái Báo hết món (86) sang Khách',
                'QROrderView đang đọc MENU_ITEMS tĩnh thay vì menuItems từ Context nên chưa tự khóa món khi Bếp báo hết.',
                'Cao (Sửa nhanh trong 1 bước)',
              ],
              [
                '4',
                'Quản lý Thực đơn (Thêm / Sửa / Xóa món)',
                'Admin chưa có màn hình thêm món mới, sửa giá, đổi hình ảnh hoặc quản lý danh mục món.',
                'Trung bình (Nên bổ sung cho Admin)',
              ],
              [
                '5',
                'Quản lý Đặt bàn & Check-in lễ tân',
                'Khách đặt bàn xong tạo mã VN-xxxxxx, nhưng Admin chưa có bảng duyệt/hủy đơn đặt và check-in nhận bàn.',
                'Trung bình (Hoàn thiện luồng đặt bàn)',
              ],
              [
                '6',
                'Lịch sử hóa đơn, Kết ca & Quản lý nhân viên',
                'Chưa có danh sách hóa đơn đã thanh toán trong ngày, chốt ca thu ngân và quản lý tài khoản nhân viên.',
                'Tùy chọn (Mở rộng quản trị)',
              ],
              [
                '7',
                'Đánh giá món ăn & Lưu dữ liệu Database thực tế',
                'Dữ liệu hiện lưu tạm trên RAM trình duyệt (tải lại trang sẽ reset); chưa lưu vào API PHP / MySQL.',
                'Tùy chọn (Nếu triển khai thực tế)',
              ],
            ],
            [8, 28, 42, 22]
          ),

          new Paragraph({
            spacing: { before: 240 },
            shading: { type: ShadingType.SOLID, color: headerBg },
            children: [
              new TextRun({
                text: 'Ghi chú: ',
                bold: true,
                color: primaryColor,
              }),
              new TextRun({
                text: 'Tài liệu được trích xuất trực tiếp từ mã nguồn dự án tại thư mục restaurant-pos để phục vụ việc rà soát và lựa chọn các tính năng cần bổ sung tiếp theo.',
                italics: true,
                color: secondaryColor,
              }),
            ],
          }),
        ],
      },
    ],
  });

  return doc;
};

const outPath = path.resolve('..', 'BaoCao_ChucNang_GiaoDien_SmartRestaurantPOS.docx');
const doc = buildDoc();
const buffer = await Packer.toBuffer(doc);
fs.writeFileSync(outPath, buffer);
console.log('EXPORTED_OK:', outPath, 'SIZE:', buffer.length);
