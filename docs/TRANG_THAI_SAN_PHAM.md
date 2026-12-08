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
Thanh chính dẫn vào **Dự án game** để mở Ráp cảnh 2D, Thiết kế mặt bằng, thư viện cảnh ZIP và sân thử trong trình sửa. Vật liệu riêng vẫn chỉnh trong bảng dựng cảnh/mặt bằng. Nút **Kiểm** khi ở 2D mở báo cáo toàn dự án gồm các màn và liên kết; báo cáo kiểm màn riêng vẫn dùng ở ngữ cảnh chỉnh màn. Mẫu Kenney là ví dụ kỹ thuật bên trong Dự án game.
Ảnh tùy chỉnh mang URL tạm `blob:` được chuyển thành dữ liệu nhúng khi xuất, để file game tiếp tục hiển thị ảnh sau khi chuyển sang máy khác. Nếu ảnh tạm đã mất, việc xuất phải báo lỗi thay vì tạo bản game thiếu ảnh.
Tệp dự án `.xuong.json` dùng cùng phép chuyển ảnh khi lưu, tương thích với điều kiện nhập `data:image/` của trình mở dự án; không ghi URL `blob:` chỉ tồn tại trong phiên trình duyệt.

## Hợp đồng môi trường game

1. Mỗi mảnh có ảnh, phép chiếu, điểm neo và diện tích đặt. Vật cản cần hình chặn theo dấu chân; vật cao cần cao độ và quy tắc che khuất. Khoảng chừa khi đặt tách khỏi vùng va chạm khi chơi.
2. Sàn, nước, vách núi, tường và đạo cụ phải dùng cùng hình học khi vẽ lớp kiểm, di chuyển trực tiếp và tự tìm đường. Cửa đổi trạng thái phải đổi cả hình lẫn vùng chặn.
3. Mặt cao chỉ nối với mặt thấp bằng bậc, dốc hoặc cầu có đầu nối phù hợp. Điểm nhấp trên màn hình phải chọn đúng bề mặt và tầng.
4. Camera theo chân nhân vật, mức phóng có thể khóa. Bản đồ nhỏ có mục tiêu tầm nhìn gấp 3 và bản đồ lớn gấp 6 khung game, giới hạn theo biên bản đồ.
5. Không tự suy nhiệm vụ, điều kiện thắng hoặc rương tương tác từ một cảnh thử môi trường. Chỉ thêm luật chơi khi dự án game định nghĩa chúng.

## Đích kiểm chứng cho cảnh nhập vai 2D góc chéo

Các ảnh tham chiếu chỉ xác định kiểu cảnh và nhu cầu của công cụ; không suy ra engine, cỡ ô hoặc góc chiếu chính xác của game trong ảnh. Mỗi chức năng dưới đây phải dùng chung dữ liệu dự án khi sửa, chơi thử, lưu và xuất. Không tạo thêm một trình dựng riêng cho từng bộ ảnh.

| Khả năng | Hợp đồng tích hợp và phép thử | Trạng thái bằng chứng |
|---|---|---|
| Nhập bộ nền, đường, mép, công trình và nhân vật | Gói khai báo phép chiếu, tỷ lệ, điểm chân, lớp, footprint, hướng và trạng thái; thiếu trường phải báo rõ. Lưu/mở lại và xuất giữ đúng các giá trị này. | Có bộ nhập và một số trường; gói PNG không manifest còn dùng ước lượng. Chưa nghiệm thu trọn chu trình. |
| Dựng đường, tường và nhiều cảnh | Nối mép, độ rộng, tường/cổng và vị trí liên kết màn do người thiết kế kiểm soát; cùng một bản đồ cho editor và runtime. | Có công cụ tuyến và liên kết; chưa nghiệm thu cảnh đông với nhiều bộ ảnh. |
| Va chạm và tầng cao | Vùng chặn theo chân, cửa động, cầu/bậc/dốc nối đúng cao độ; click-to-move phải theo đúng mặt đi được. Báo cáo kiểm tuyến dùng biên liên tục và bán kính nhân vật, không chỉ xét ô thô. | Có mã di chuyển và phép kiểm biên; đã có test khe đường bao mỏng. Chưa chứng minh tất cả cầu thang/cầu bằng chơi thử. |
| Che khuất và đông nhân vật | Đặt người, ngựa, cây, mái, vật cao theo điểm chân và chiều cao; thay đổi thứ tự trước/sau khi di chuyển. | Có một số quy tắc mái/chiều cao; cưỡi ngựa và cảnh đông chưa nghiệm thu. |
| Hiệu ứng, kỹ năng và giao diện | VFX bám điểm phát và thời gian; ô kỹ năng, trang bị, chat, nhóm và bản đồ nhỏ đọc cùng dữ liệu runtime. | Đã thêm chế độ giao diện nhập vai lấy máu, clip kỹ năng và tên NPC/quái từ dữ liệu thật. Chưa có trang bị, nhóm, chat hay kiểm trực quan toàn luồng; không coi ảnh giao diện mẫu là chức năng. |
| Hiệu năng và phát hành | Cảnh đông nhân vật/hiệu ứng vẫn thao tác được; web và Windows mở cùng dự án, không mất ảnh tùy chỉnh. | Có build và kiểm hàm; cần đo khung hình và thử bản cài với cảnh thực tế. |

## Điều kiện nghiệm thu trước khi gọi là công cụ hoàn chỉnh

- Từ ZIP có manifest, nhập đủ mảnh và lưu/mở lại dự án mà không mất neo, hình chặn, hướng hoặc tầng. Với gói thiếu dữ liệu phải báo đúng trường còn thiếu.
- Ráp một cảnh có tường, cổng đóng/mở, vật thể lớn, cầu và cầu thang; cho nhân vật thử trực tiếp và tự đi từ mọi phía, qua đúng khe và lên/xuống đúng tầng. Không xuyên cạnh, không đứng dưới nền hoặc kẹt góc.
- Ở chế độ xem toàn cảnh và theo nhân vật, kiểm hình ảnh, che khuất, vị trí bấm, mức zoom khóa, bản đồ nhỏ/lớn trên cả cảnh nhỏ lẫn cảnh lớn.
- Lưu, đóng, mở lại và xuất game; kiểm cùng cảnh trên build web và bản cài Windows. Dùng cùng dữ liệu va chạm và hình ảnh trong editor, chơi thử và bản xuất.
- Ghi bằng chứng theo phiên bản build. Test hàm hình học hoặc GitHub Actions thành công chỉ chứng minh phần đã chạy; không thay cho kiểm tương tác cảnh thật.

## Cách dựng ứng dụng

Web: `npm ci`, `npm run build`; mở qua máy chủ HTTP để các JSON ngoài HTML tải được. GitHub Pages chạy workflow `pages.yml` với `npm test` và build trước khi triển khai. Windows: `npm run dist:win` trên Windows hoặc workflow `windows-installer.yml`; tải artifact của lần chạy đó. Dữ liệu dự án lưu trong trình duyệt/hồ sơ Electron, không tự xuất hiện trong repo. `packs/` và `scenery/Settlement-Trees.zip` không có trong mã nguồn này; những tính năng cần đúng các gói đó phải nhập tài nguyên hợp lệ trước.

**Trạng thái hiện tại:** công cụ đang phát triển. Những điều kiện nghiệm thu đầu cuối ở trên chưa có bằng chứng đầy đủ trên tất cả cảnh; không ghi là đã hoàn chỉnh cho tới khi có bản build và biên bản kiểm thực tế.
