import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType } from 'docx';
import fs from 'fs';
import path from 'path';

const createDocument = () => {
  const primaryColor = "EA580C"; // Orange 600
  const darkColor = "1E293B";
  const lightBg = "F8FAFC";

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Arial",
            size: 24, // 12pt
            color: darkColor,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children: [
          // Header Đề Cương
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: "BẢN ĐỀ CƯƠNG BÁO CÁO ĐỒ ÁN CHUYÊN NGÀNH CNTT",
                bold: true,
                size: 28,
                color: primaryColor,
              }),
            ],
            spacing: { after: 120 },
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: "ĐỀ TÀI: XÂY DỰNG VÀ PHÁT TRIỂN HỆ THỐNG QUẢN LÝ NHÀ HÀNG THÔNG MINH THẾ HỆ MỚI (SMART RESTAURANT POS & QR DINE-IN SYSTEM)",
                bold: true,
                size: 26,
              }),
            ],
            spacing: { after: 200 },
          }),

          // Thông tin sinh viên & giảng viên
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: "Sinh viên thực hiện: ", bold: true }),
              new TextRun({ text: "NGUYỄN ĐĂNG KHẢI    |    " }),
              new TextRun({ text: "Chuyên ngành: ", bold: true }),
              new TextRun({ text: "Công nghệ Thông tin    |    " }),
              new TextRun({ text: "GVHD: ", bold: true }),
              new TextRun({ text: "Cô hướng dẫn đồ án" }),
            ],
            spacing: { after: 300 },
          }),

          // Phân cách
          new Paragraph({
            children: [
              new TextRun({
                text: "_________________________________________________________________________________",
                color: "CBD5E1",
              }),
            ],
            spacing: { after: 300 },
          }),

          // 1. Lý do chọn đề tài
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: "1. LÝ DO CHỌN ĐỀ TÀI & TÍNH CẤP THIẾT",
                bold: true,
                color: primaryColor,
                size: 26,
              }),
            ],
            spacing: { before: 200, after: 120 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "• Thực trạng quản lý nhà hàng truyền thống:\n", bold: true }),
              new TextRun({
                text: "  - Khách hàng mất trung bình 10 - 15 phút chờ nhân viên mang menu giấy, chờ gọi món và chờ thanh toán (đặc biệt vào giờ cao điểm).\n" +
                      "  - Sai sót đơn hàng: Ghi chép nhầm món, sót các lưu ý quan trọng (không cay, không hành, dị ứng hải sản/đậu phộng), gây lãng phí nguyên liệu và giảm mức độ hài lòng của khách.\n" +
                      "  - Quầy Bar và Bếp thiếu sự kết nối đồng bộ theo thời gian thực (vẫn dùng giấy viết tay), dẫn tới trễ món, chồng chéo phiếu order.\n" +
                      "  - Khó khăn trong việc chia hóa đơn cho các nhóm bạn bè đi ăn chung và chậm trễ tổng hợp báo cáo doanh thu cuối ngày.",
              }),
            ],
            spacing: { after: 120 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "• Giải pháp công nghệ đột phá của đề tài:\n", bold: true }),
              new TextRun({
                text: "  - Xây dựng hệ thống Smart Restaurant POS đa nền tảng kết hợp giữa Web App tương tác và Mobile App React Native.\n" +
                      "  - Thực khách không cần cài app, chỉ cần mở Camera điện thoại hoặc Zalo quét mã QR tại bàn là vào ngay thực đơn số, gọi món theo nhóm và thanh toán VietQR động.\n" +
                      "  - Bếp và Quầy Bar vận hành trên màn hình điều phối KDS thông minh, tự động phân luồng chế biến và phát cảnh báo trễ món quá 15 phút.",
              }),
            ],
            spacing: { after: 250 },
          }),

          // 2. Công nghệ áp dụng
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: "2. CÔNG NGHỆ VÀ CÔNG CỤ SỬ DỤNG TRONG ĐỒ ÁN",
                bold: true,
                color: primaryColor,
                size: 26,
              }),
            ],
            spacing: { before: 200, after: 120 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "• Frontend Web Khách & POS: ", bold: true }),
              new TextRun({ text: "ReactJS 18, Vite, Tailwind CSS, Lucide Icons (Tối ưu tốc độ cao, hỗ trợ PWA di động).\n" }),
              new TextRun({ text: "• Ứng dụng Di động Native: ", bold: true }),
              new TextRun({ text: "React Native (Quản lý và hỗ trợ nhân viên phục vụ).\n" }),
              new TextRun({ text: "• Backend & API Server: ", bold: true }),
              new TextRun({ text: "PHP 8.2 kiến trúc RESTful API (Nhẹ, tương thích cao với mọi hosting/VPS cPanel).\n" }),
              new TextRun({ text: "• Cơ sở dữ liệu: ", bold: true }),
              new TextRun({ text: "MySQL / MariaDB (smart_restaurant_pos gồm 8 bảng chuẩn hóa quan hệ).\n" }),
              new TextRun({ text: "• Cổng thanh toán số: ", bold: true }),
              new TextRun({ text: "VietQR Dynamic API (Tự động tạo mã QR Vietcombank chuẩn xác từng đồng).\n" }),
              new TextRun({ text: "• Cơ chế đồng bộ: ", bold: true }),
              new TextRun({ text: "React Global Context State (Đồng bộ thời gian thực giữa Khách - Bếp - Thu Ngân)." }),
            ],
            spacing: { after: 250 },
          }),

          // 3. Nội dung 3 phân hệ chính
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: "3. NỘI DUNG CHÍNH & CÁC CHỨC NĂNG ĐỘT PHÁ (3 PHÂN HỆ)",
                bold: true,
                color: primaryColor,
                size: 26,
              }),
            ],
            spacing: { before: 200, after: 120 },
          }),

          // 3.1 Phân hệ khách
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [
              new TextRun({
                text: "3.1. Phân hệ Khách hàng (Mobile QR Dine-in & Đặt bàn Online)",
                bold: true,
                color: "C2410C",
                size: 24,
              }),
            ],
            spacing: { before: 120, after: 80 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "1. Định danh bàn tự động qua Token: ", bold: true }),
              new TextRun({ text: "Mã QR chứa token bảo mật riêng cho từng bàn, ngăn chặn khách tự ý sửa số bàn trên thanh địa chỉ URL.\n" }),
              new TextRun({ text: "2. Gọi món theo nhóm (Group Order): ", bold: true }),
              new TextRun({ text: "Nhiều người cùng ngồi tại 1 bàn có thể cùng chọn món. Giỏ hàng hiển thị rõ ai là người chọn (VD: Bò bít tết - Minh chọn).\n" }),
              new TextRun({ text: "3. Tùy biến món chuyên sâu (Modifiers): ", bold: true }),
              new TextRun({ text: "Khách chọn khẩu phần (S/M/L), độ cay (số ớt 🌶️), lượng đá/đường, thêm topping và ghi chú không hành.\n" }),
              new TextRun({ text: "4. Trợ lý AI gợi ý món (AI Food Recommender): ", bold: true }),
              new TextRun({ text: "Khách chọn số người ăn + ngân sách + khẩu vị (thanh đạm, cay nồng, ăn nhậu) -> Hệ thống tự động đề xuất 1 Combo hoàn chỉnh và thêm tất cả vào giỏ chỉ với 1 chạm.\n" }),
              new TextRun({ text: "5. Tự động gợi ý bán chéo (Cross-sell): ", bold: true }),
              new TextRun({ text: "Khi chọn Lẩu hoặc Bò nướng, hệ thống tự động gợi ý Nấm kim châm hoặc Trà đào cam sả đi kèm.\n" }),
              new TextRun({ text: "6. Chia tiền thông minh (Smart Bill Splitter) & Tích điểm: ", bold: true }),
              new TextRun({ text: "Công cụ chia đều theo số người hoặc chia chuẩn xác theo món từng thành viên đã gọi. Tích hợp tra cứu SĐT hội viên để áp dụng mức giảm giá (Đồng, Bạc, Vàng, Kim Cương).\n" }),
              new TextRun({ text: "7. Vòng quay may mắn (Gamification): ", bold: true }),
              new TextRun({ text: "Trong lúc chờ bếp nấu, khách được quay thưởng trúng món tráng miệng 0đ hoặc voucher giảm giá.\n" }),
              new TextRun({ text: "8. Đặt bàn trực tuyến: ", bold: true }),
              new TextRun({ text: "Chọn ngày giờ, số lượng người, khu vực (Trong nhà, Sân vườn, Phòng VIP) và gọi món trước để không phải chờ đợi." }),
            ],
            spacing: { after: 150 },
          }),

          // 3.2 Phân hệ Bếp
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [
              new TextRun({
                text: "3.2. Phân hệ Màn hình Bếp & Quầy Bar (KDS - Kitchen Display System)",
                bold: true,
                color: "047857",
                size: 24,
              }),
            ],
            spacing: { before: 120, after: 80 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "1. Phân luồng trạm chế biến: ", bold: true }),
              new TextRun({ text: "Tự động phân tách phiếu gọi món giữa Trạm Bếp (món ăn, đồ nướng) và Quầy Bar (nước ngọt, cocktail, cà phê).\n" }),
              new TextRun({ text: "2. Thứ tự ưu tiên FIFO & Cảnh báo trễ món: ", bold: true }),
              new TextRun({ text: "Đơn vào trước xếp lên trước. Đồng hồ đếm giây thời gian thực tự động chuyển sang màu đỏ rực và nhấp nháy chuông báo động nếu đơn quá 15 phút chưa ra món.\n" }),
              new TextRun({ text: "3. Thao tác một chạm: ", bold: true }),
              new TextRun({ text: "Nhân viên bấm chuyển trạng thái: Đang nấu -> Sẵn sàng bưng lên -> Đã phục vụ.\n" }),
              new TextRun({ text: "4. Báo hết món (86 / Sold-Out) tức thì: ", bold: true }),
              new TextRun({ text: "Khi đầu bếp gạt công tắc báo hết món, ngay lập tức menu trên điện thoại của khách sẽ bị làm mờ và khóa nút đặt.\n" }),
              new TextRun({ text: "5. In phiếu bếp nhiệt KOT: ", bold: true }),
              new TextRun({ text: "Xuất phiếu in nhiệt 80mm với toàn bộ lưu ý của khách (ít cay, không hành) được in hoa đậm màu đỏ." }),
            ],
            spacing: { after: 150 },
          }),

          // 3.3 Phân hệ POS
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [
              new TextRun({
                text: "3.3. Phân hệ Thu ngân & Quản trị POS",
                bold: true,
                color: "1D4ED8",
                size: 24,
              }),
            ],
            spacing: { before: 120, after: 80 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "1. Sơ đồ 12 bàn động: ", bold: true }),
              new TextRun({ text: "Trực quan hóa trạng thái: Trống, Có khách, Đã đặt trước, Khách yêu cầu phục vụ / thanh toán.\n" }),
              new TextRun({ text: "2. Chuyển bàn & Gộp bàn (Merge Tables): ", bold: true }),
              new TextRun({ text: "Chuyển khách sang bàn trống hoặc gộp chung 2 bàn thành một hóa đơn duy nhất.\n" }),
              new TextRun({ text: "3. Thanh toán VietQR động: ", bold: true }),
              new TextRun({ text: "Tự động sinh mã Vietcombank đúng số tiền đến từng đồng và số bàn. Thu ngân xác nhận thanh toán giải phóng bàn tự động.\n" }),
              new TextRun({ text: "4. Bộ tạo Standee mã QR để bàn: ", bold: true }),
              new TextRun({ text: "Xuất file thẻ bàn khổ A5/A6 có logo, Wifi và Hotline để in ra giấy ảnh đặt tại bàn.\n" }),
              new TextRun({ text: "5. Báo cáo & Thống kê Analytics: ", bold: true }),
              new TextRun({ text: "Biểu đồ doanh thu theo từng khung giờ trong ngày, Top 5 món bán chạy nhất và cảnh báo tồn kho nguyên vật liệu sắp cạn." }),
            ],
            spacing: { after: 250 },
          }),

          // 4. Kết quả & Hướng phát triển
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: "4. KẾT QUẢ ĐÃ ĐẠT ĐƯỢC & HƯỚNG PHÁT TRIỂN TIẾP THEO",
                bold: true,
                color: primaryColor,
                size: 26,
              }),
            ],
            spacing: { before: 200, after: 120 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "• Kết quả thực tế: ", bold: true }),
              new TextRun({
                text: "Hệ thống đã được xây dựng hoàn chỉnh, chạy thực nghiệm thông suốt cả trên máy tính và điện thoại thông minh qua mạng Wi-Fi nội bộ (http://192.168.1.109:5173/) với đầy đủ 4 luồng nghiệp vụ khép kín.\n",
              }),
              new TextRun({ text: "• Hướng phát triển tiếp theo của đồ án:\n", bold: true }),
              new TextRun({
                text: "  1. Tích hợp Webhook tự động biến động số dư ngân hàng (SePAY / Casso): Khi khách quét mã chuyển khoản thành công, hệ thống tự động hoàn tất đơn mà thu ngân không cần bấm tay.\n" +
                      "  2. Mở rộng phiên bản Zalo Mini App: Cho phép khách hàng gọi món và nhận khuyến mãi trực tiếp từ Zalo Official Account của nhà hàng.\n" +
                      "  3. Ứng dụng mô hình AI (Machine Learning): Phân tích lịch sử gọi món để dự báo chính xác lượng nguyên vật liệu cần nhập cho từng tuần/tháng, giảm thiểu tối đa tình trạng lãng phí thực phẩm.",
              }),
            ],
            spacing: { after: 200 },
          }),
        ],
      },
    ],
  });

  return doc;
};

const doc = createDocument();
const outputPath1 = "c:\\Users\\Admin\\ReactNative24cntt1a\\DE_CUONG_DO_AN_SMART_RESTAURANT_POS.docx";
const outputPath2 = "C:\\Users\\Admin\\OneDrive\\Desktop\\DE_CUONG_DO_AN_SMART_RESTAURANT_POS.docx";

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(outputPath1, buffer);
  fs.writeFileSync(outputPath2, buffer);
  console.log("SUCCESS: Word document created successfully at both paths!");
}).catch((err) => {
  console.error("ERROR:", err);
});
