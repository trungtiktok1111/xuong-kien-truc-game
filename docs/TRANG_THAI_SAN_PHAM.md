# Trạng thái sản phẩm và điều kiện gọi là hoàn chỉnh

Tài liệu này áp dụng cho nhánh `main` hiện tại. README mô tả cách dùng; các mục V13–V15 là lịch sử. Các tài liệu `PACK_SPEC.md` và phân tích Kenney là đặc tả/dữ liệu tham khảo, không tự chứng minh tính năng đã triển khai.

## Những luồng có mã

| Luồng | Mã chính | Phạm vi hiện tại |
|---|---|---|
| Dựng bản đồ 2D, đường bao, vùng mặt nước, đồi, mái và vật thể | `src/ed2d.js`, `src/outlineEditor.js`, `src/outlineWater.js`, `src/constructionRules2d.js` | Có trình sửa và phép kiểm hình học. Vật thể nhập từ PNG không có hình chặn chính xác nếu gói không khai báo; vùng chặn suy từ ảnh chỉ là ước lượng. |
| Chơi thử 2D và chuyển màn | `src/play2d.js`, `src/mapCollision.js`, `src/mapLinks2d.js` | Có điều khiển, tìm đường, camera, bản đồ nhỏ và lớn. Cần kiểm từng cảnh ráp về mép tường, cầu thang, che khuất và đường đi. |
| Dựng và chơi thử 3D | `src/ed3d.js`, `src/play3d.js` | Có công cụ voxel và nhập GLB. Không đồng nghĩa mọi quy tắc 2D đã có bản tương đương 3D. |
| Sân Kenney | `src/kenneyGame.js` | Mẫu riêng 10×10 với va chạm đơn giản và tuyến cầu thang; không phải cảnh sinh từ editor, không có luật chiến thắng hoặc chiến đấu. |
| Nhập và lưu tài nguyên | `src/pack.js`, `src/scenePacks.js`, `src/util.js` | Có nhập từ máy và lưu trình duyệt. Kho gói `packs/index.json` không nằm trong repo; giao diện phụ thuộc kho này phải báo thiếu thay vì hứa có sẵn. |
| Phát hành web và Windows | `build.sh`, `.github/workflows/`, `desktop/main.cjs` | Web dựng từ mã thành `index.html` và sao chép dữ liệu. Windows cần kèm các thư mục tài nguyên tải theo đường dẫn lúc chạy. |

Nút **Dự án game → Xuất HTML** và nút **🚀 Xuất → Game 2D** lấy cùng dữ liệu dự án, gồm danh sách màn, màn bắt đầu và định danh lưu tiến độ. Tên trong gói phát hành được dùng cho trang vào game; cảnh và liên kết màn không bị chuyển thành một bản đồ đơn lẻ.
Thanh chính dẫn vào **Dự án game** để mở Ráp cảnh 2D, Đường bao/vật liệu, thư viện cảnh ZIP và sân thử trong trình sửa. Nút **Kiểm** khi ở 2D mở báo cáo toàn dự án gồm các màn và liên kết; báo cáo kiểm màn riêng vẫn dùng ở ngữ cảnh chỉnh màn. Mẫu Kenney là ví dụ kỹ thuật bên trong Dự án game.
Ảnh tùy chỉnh mang URL tạm `blob:` được chuyển thành dữ liệu nhúng khi xuất, để file game tiếp tục hiển thị ảnh sau khi chuyển sang máy khác. Nếu ảnh tạm đã mất, việc xuất phải báo lỗi thay vì tạo bản game thiếu ảnh.
Tệp dự án `.xuong.json` dùng cùng phép chuyển ảnh khi lưu, tương thích với điều kiện nhập `data:image/` của trình mở dự án; không ghi URL `blob:` chỉ tồn tại trong phiên trình duyệt.

## Hợp đồng môi trường game

1. Mỗi mảnh có ảnh, phép chiếu, điểm neo và diện tích đặt. Vật cản cần hình chặn theo dấu chân; vật cao cần cao độ và quy tắc che khuất. Khoảng chừa khi đặt tách khỏi vùng va chạm khi chơi.
2. Sàn, nước, vách núi, tường và đạo cụ phải dùng cùng hình học khi vẽ lớp kiểm, di chuyển trực tiếp và tự tìm đường. Cửa đổi trạng thái phải đổi cả hình lẫn vùng chặn.
3. Mặt cao chỉ nối với mặt thấp bằng bậc, dốc hoặc cầu có đầu nối phù hợp. Điểm nhấp trên màn hình phải chọn đúng bề mặt và tầng.
4. Camera theo chân nhân vật, mức phóng có thể khóa. Bản đồ nhỏ có mục tiêu tầm nhìn gấp 3 và bản đồ lớn gấp 6 khung game, giới hạn theo biên bản đồ.
5. Không tự suy nhiệm vụ, điều kiện thắng hoặc rương tương tác từ một cảnh thử môi trường. Chỉ thêm luật chơi khi dự án game định nghĩa chúng.

## Điều kiện nghiệm thu trước khi gọi là công cụ hoàn chỉnh

- Từ ZIP có manifest, nhập đủ mảnh và lưu/mở lại dự án mà không mất neo, hình chặn, hướng hoặc tầng. Với gói thiếu dữ liệu phải báo đúng trường còn thiếu.
- Ráp một cảnh có tường, cổng đóng/mở, vật thể lớn, cầu và cầu thang; cho nhân vật thử trực tiếp và tự đi từ mọi phía, qua đúng khe và lên/xuống đúng tầng. Không xuyên cạnh, không đứng dưới nền hoặc kẹt góc.
- Ở chế độ xem toàn cảnh và theo nhân vật, kiểm hình ảnh, che khuất, vị trí bấm, mức zoom khóa, bản đồ nhỏ/lớn trên cả cảnh nhỏ lẫn cảnh lớn.
- Lưu, đóng, mở lại và xuất game; kiểm cùng cảnh trên build web và bản cài Windows. Dùng cùng dữ liệu va chạm và hình ảnh trong editor, chơi thử và bản xuất.
- Ghi bằng chứng theo phiên bản build. Test hàm hình học hoặc GitHub Actions thành công chỉ chứng minh phần đã chạy; không thay cho kiểm tương tác cảnh thật.

## Cách dựng ứng dụng

Web: `npm ci`, `npm run build`; mở qua máy chủ HTTP để các JSON ngoài HTML tải được. GitHub Pages chạy workflow `pages.yml` với `npm test` và build trước khi triển khai. Windows: `npm run dist:win` trên Windows hoặc workflow `windows-installer.yml`; tải artifact của lần chạy đó. Dữ liệu dự án lưu trong trình duyệt/hồ sơ Electron, không tự xuất hiện trong repo. `packs/` và `scenery/Settlement-Trees.zip` không có trong mã nguồn này; những tính năng cần đúng các gói đó phải nhập tài nguyên hợp lệ trước.

**Trạng thái hiện tại:** công cụ đang phát triển. Những điều kiện nghiệm thu đầu cuối ở trên chưa có bằng chứng đầy đủ trên tất cả cảnh; không ghi là đã hoàn chỉnh cho tới khi có bản build và biên bản kiểm thực tế.
