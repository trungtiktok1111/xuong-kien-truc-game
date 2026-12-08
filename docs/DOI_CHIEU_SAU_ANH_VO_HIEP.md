# Đối chiếu sáu ảnh tham chiếu với Xưởng kiến trúc game

Ngày kiểm tra: 08/12/2026. Sáu ảnh chỉ chứng minh những thành phần **nhìn thấy**; không xác định được máy chủ, luật chiến đấu, dữ liệu vật phẩm hay cách tạo nội dung nội bộ. Vì vậy trạng thái dưới đây tách khả năng dựng/biên tập, khả năng chạy và chất lượng hình ảnh. Ảnh là tham chiếu phong cách, không phải tài nguyên được phép sao chép.

| Thành phần nhìn thấy | Ảnh | Trong app hiện tại | Việc còn thiếu để tạo cảnh cùng mức độ |
| --- | --- | --- | --- |
| Mặt đất đá lát, đường thành, sân và bờ, chiều sâu isometric | 2, 4, 5, 6 | Có lớp tileset, bản đồ isometric, vật thể, lối đi và vùng chặn; chưa có bộ tranh cùng phong cách và cảnh hoàn chỉnh | Bộ tile đồng bộ, mép/đường nối, kiểm chứng 100% ô ghép ở các mức zoom |
| Hang động, vách đá, cửa và chỗ tối | 3 | Có đường hầm, viền, mái/vách, va chạm và che khuất một phần | Bộ tranh hang hoàn chỉnh, đèn/đổ bóng, kiểm chứng trên cảnh nhiều lớp |
| Nhân vật nhiều hướng, đứng/đi/đánh, tên và thanh máu | 2–6 | Có nhập sprite/clip, NPC/quái, tên và máu trong giao diện RPG | Bộ sprite thống nhất và kiểm chứng chuyển trạng thái, tỉ lệ, điểm chân trên nhiều bản đồ |
| Đám đông nhiều người, cưỡi ngựa, phân biệt người/ngựa | 2–6 | Có nhiều NPC/quái; đang có thú cưỡi gắn với người bằng điểm chân, ảnh/clip và bán kính chặn; chưa kiểm chứng bộ hoạt ảnh/tỉ lệ ở cảnh đông | Kiểm chứng đồ họa ngựa/người tám hướng, điểm ngồi, đường đi nơi hẹp, culling và hiệu năng ở cảnh đông |
| Tổ đội hiển thị bên trái | 3 | NPC có thể được đánh dấu thành viên, đi theo qua tìm đường/va chạm; bảng tổ đội cục bộ | Máu/kỹ năng của đồng đội, chiến đấu hỗ trợ, thêm/rời tổ đội khi chơi, đồng bộ nhiều người |
| Trụ sáng, lửa, vòng chân, tia chiêu, sát thương nổi, thanh boss | 2, 3, 5 | Có clip tấn công, số sát thương nổi và thanh máu thủ lĩnh được đánh dấu; chưa có hệ VFX/âm thanh/timeline hoàn chỉnh | Bộ phát hiệu ứng theo frame/hitbox, thứ tự lớp, ngân sách hạt, boss UI và số sát thương |
| Bản đồ nhỏ, ký hiệu, thanh trạng thái, thanh phím tắt | 2–6 | Có minimap ×3/×6, camera zoom/khóa, máu, nút kỹ năng từ clip | Ký hiệu nhiều loại, bố cục UI có thể tùy biến, hỗ trợ màn hình nhỏ |
| Bảng kỹ năng theo môn phái và cấp, nhiều tab, điểm kỹ năng | 1 | Có clip, bộ võ công, nút 1–9 và điều kiện học/nâng cấp theo cấp, điểm, chiêu tiên quyết; chưa có cây nhiều môn phái đầy đủ | Nhánh/môn phái, mô tả, hiệu ứng, cân bằng và kiểm chứng giao diện với nhiều kỹ năng |
| Bảng nhân vật/trang bị và chú giải nhiều dòng, chỉ số | 5, 6 | Có 5 ô trang bị, icon, máu/sát thương cộng; chưa có kho đồ, yêu cầu trang bị, thuộc tính và tooltip đầy đủ | Danh mục vật phẩm, độ hiếm, ô đồ, trang bị/tháo, thuộc tính/điều kiện, lưu trạng thái |
| Chat nhiều kênh, hệ thống, tổ đội | 2, 3, 5, 6 | Có nhật ký cục bộ từ thoại/hạ quái/mở rương; **chưa có chat mạng** | Máy chủ/phiên, xác thực, kênh, lọc, lưu và quy tắc hiển thị |
| NPC giao dịch, cửa hàng, bảng vật phẩm | 4, 5 | Có NPC thoại, rương; chưa có giao dịch có giá/tiền/tồn kho | Cửa hàng, kho đồ, tiền, mua/bán, kiểm tra giao dịch |
| Các thanh HP/MP/EXP, cấp, thông báo nhiệm vụ | 3, 5, 6 | Có HP và logic sự kiện; chưa có MP/EXP/cấp và UI nhiệm vụ có dữ liệu thống nhất | Hệ chỉ số/tiến trình, nhiệm vụ và liên kết UI/logic/lưu |

## Quy tắc tích hợp

Một chức năng chỉ được tính là hoàn thành khi người tạo cấu hình được trong dự án, dữ liệu lưu/nhập/xuất được, chế độ chơi xử lý thật, va chạm/che khuất/neo hình đúng ở cảnh mẫu, và bản web/bộ cài chạy được. Chức năng mạng cần máy chủ và kiểm thử nhiều phiên; nhật ký cục bộ không được gọi là chat nhiều người. Không sao chép logo, giao diện hay asset của game trong ảnh.
