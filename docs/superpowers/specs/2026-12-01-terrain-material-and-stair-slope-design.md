# Vật liệu xây cho địa hình (đồi/thang/nước) + bậc thang khắc vào sườn đồi

## Bối cảnh / vì sao làm

Trong bảng "Đường Bao 3D" (thực chất vẫn là game isometric 2D, độ cao chỉ là đẩy hình lên theo
trục màn hình, không có mesh 3D thật), người dùng có thể vẽ "Đồi núi" (vùng đa giác + chiều cao),
và nối lên đồi bằng "Cầu thang lên đồi" / "Đường mòn lên đồi" (một đoạn thẳng route, leo từ độ cao 0
ở mép đồi tới độ cao mục tiêu ở điểm click). Hiện tại:

- Đồi được vẽ bằng 3 vòng đường viền co dần vào tâm (chân – giữa – đỉnh), mỗi dải giữa hai vòng là
  một loạt tứ giác tô màu phẳng cố định (`drawRaisedHills`, `src/outlineWater.js`).
- Bậc thang là một dải quad riêng, độ cao tăng **tuyến tính đều theo chiều dài route** bất kể độ dốc
  thật của đồi tại đó (`drawElevationPiece`), tô màu đá/gỗ cố định, không liên quan màu đồi.
- Vì độ cao không khớp với vòng đỉnh thật (vòng đỉnh là một đa giác NHỎ hơn đáy), người dùng bấm
  điểm cuối thang ở đâu trong đồi cũng hợp lệ về game-logic, nhưng nếu điểm đó rơi vào phần sườn dốc
  (ngoài đa giác đỉnh thật), hình vẽ cho cảm giác thang dừng giữa chừng, không tới đỉnh.
- Không có bề mặt địa hình nào (đồi, thang/đường mòn, mặt nước) được gắn vật liệu ảnh thật. Tất cả
  đều là tô màu cứng trong code. Trong khi đó **tường bao đã làm được việc này**: chọn một vật liệu
  từ kho ảnh (gói Kenney...) sẽ dựng tường bằng chính các khối ảnh đó, xếp lặp lại dọc theo tường,
  cỡ từng khối tự tính theo chiều cao tường và tỉ lệ khung ảnh gốc (`stoneWall`, modules,
  `src/outline2d.js`).

Người dùng muốn: (1) bậc thang leo đúng tới đúng mặt bằng cao nhất, nhìn liền một khối với sườn đồi,
không phải vật thể rời nổi bên cạnh; (2) đồi, thang/đường mòn, và mặt nước đều chọn được vật liệu ảnh
thật y như tường đang làm (không phải dán đè một ảnh phẳng, mà dựng bằng chính các khối vật liệu đó),
và vật liệu của mỗi bề mặt (đồi / thang / nước) chỉnh **độc lập**, không khoá theo nhau.

## Mục tiêu

1. Bậc thang (stair/trail) leo đúng độ dốc thật của đồi tại từng điểm dọc route, bậc cuối luôn rơi
   đúng vào vùng mặt bằng đỉnh thật (vòng trong cùng), không dừng giữa chừng.
2. Phần sườn đồi ngay dưới chân bậc thang không còn vẽ đè lên thang (không lộ viền/khe màu đồi xen
   giữa các bậc) — nhìn liền khối với đồi.
3. Đồi (sườn dốc + các mặt bằng chân/đỉnh), thang/đường mòn (bậc + tay vịn/mép), và mặt nước, mỗi
   loại có một ô chọn "Vật liệu xây" riêng, dùng đúng kho ảnh + giao diện chọn đang có cho tường.
   Chọn vật liệu nào thì bề mặt đó dựng bằng chính khối ảnh đó (kiểu lặp khối như tường), không phải
   một ảnh bị kéo giãn.
4. Không chọn vật liệu thì giữ nguyên hành vi tô màu phẳng hiện tại (không phá bản đồ cũ đã lưu).

## Phi mục tiêu (non-goals)

- Hệ "tầng" (layer) tường minh cho việc xếp cầu nối giữa 2 đồi có độ cao khác nhau — đây là dự án
  **riêng, làm sau**, đã thống nhất với người dùng.
- Không chuyển sang mesh 3D thật; vẫn là isometric 2D vẽ bằng canvas 2D context, độ cao vẫn là đẩy
  lên theo trục Y màn hình.
- Không đổi thuật toán sinh hình học 3 vòng đường viền của đồi (`hillContours`) — chỉ bổ sung cách tô
  bề mặt và sửa đường leo của thang; hình dạng tổng thể ngọn đồi giữ nguyên.
- Không làm vật liệu cho "Xếp tầng trên đồi" (stack) trong dự án này — nó đã dùng chung cơ chế tô nền
  phẳng với sàn/phủ nền sẵn có, không nằm trong phạm vi lần sửa này trừ khi phát sinh tự nhiên.

## Ràng buộc

- Phải dùng lại đúng kho ảnh + UI chọn vật liệu đã có cho tường (không tạo kho ảnh/giao diện riêng).
- Phải tương thích ngược: bản đồ cũ không có trường vật liệu mới vẫn hiển thị đúng như trước.
- Giữ nguyên engine isometric 2D hiện tại (billboard sprite, không shear ảnh theo phối cảnh thật).

## Các phương án đã cân nhắc

**Sửa độ cao bậc thang (đã chọn cùng người dùng trước đó — cách 3):**
- *Cách 1 — chỉ đổi màuःkhớp hình*: rẻ nhưng vẫn có thể lộ viền giữa thang và đồi.
- *Cách 2 — khoét thật vào lưới đa giác đồi*: đúng nhất về hình học nhưng phải viết lại thuật toán
  dựng contour (`hillContours`) để nó tự biến dạng cục bộ theo từng thang — rủi ro vỡ hình với đồi
  dạng lõm/phức tạp, chi phí cao.
- **Cách 3 (đã chọn)** — giữ bậc thang là mảnh hình học riêng như hiện tại, nhưng (a) tính độ cao mỗi
  bậc theo đúng tỉ lệ bán kính/độ dốc thật của đồi tại đó thay vì tuyến tính đều theo chiều dài route,
  và (b) không vẽ phần mặt sườn đồi đè lên đúng dải thang (clip). Rẻ, không đụng vào thuật toán dựng
  hình đồi, đạt hiệu quả thị giác gần như cách 2.

**Vật liệu ảnh thật cho địa hình:**
- *Dán một ảnh kéo giãn lên mặt* (texture trải phẳng) — đã bị người dùng từ chối, vì tường không làm
  vậy.
- **Dựng bằng khối lặp lại (module), giống hệt tường (đã chọn)** — tái dùng nguyên cơ chế
  `moduleWall` trong `stoneWall`: với mỗi bề mặt cần tô, quy nó về một hoặc nhiều "đoạn thẳng" (như
  một đoạn tường), rồi dùng lại chính hàm lặp-khối đó để dựng. Bề mặt phẳng nằm ngang (mặt nước, mặt
  bằng chân/đỉnh đồi) không có "đoạn thẳng" tự nhiên để lặp khối dọc theo, nên dùng cơ chế lát-ô đang
  dùng cho sàn/phủ nền (clip theo đa giác, lặp ảnh theo lưới ô), vật liệu ảnh thật là một trong các ô
  có thể chọn. Hai cơ chế này đã tồn tại sẵn trong code, không phải viết mới từ đầu — chỉ nối dây.

## Phần người dùng đã quyết định

- Thang/đường mòn và sườn đồi là **hai nền có thể chỉnh riêng biệt**, không khoá vào nhau.
- Mặt nước cũng cần chọn vật liệu ảnh thật, không phải chỉ đồi/thang.
- Vật liệu dựng theo kiểu "khối lặp lại" như tường, không phải một ảnh dán phẳng kéo giãn.
- Thứ tự dự án: xong việc này mới sang hệ "tầng"/cầu nối đồi.

## Để lại cho người triển khai (builder)

- Cách chính xác quy đổi mỗi "vòng-giữa-hai-contour" của đồi và mỗi route thang thành chuỗi đoạn
  thẳng để tái dùng hàm lặp-khối của tường (có thể cần tách hàm lặp-khối ra khỏi `stoneWall` thành
  một hàm dùng chung, nhận vào một danh sách đoạn thẳng bất kỳ thay vì một `wall` cụ thể).
  Hàm chung này sau đó được gọi cho: từng đoạn của mỗi vòng sườn đồi, và route của mỗi thang/đường
  mòn.
- Cách tính "độ cao thật của đồi tại một điểm bất kỳ trên sườn" để thang leo đúng độ dốc — gợi ý:
  dùng chính tỉ lệ nội suy giữa các vòng contour (`hillContours`) theo khoảng cách từ tâm, thay vì
  phép nội suy tuyến tính `t*piece.elevation` hiện tại trong `elevationAt`/`drawElevationPiece`.
- Cơ chế clip "không vẽ sườn đồi đè lên dải thang": dùng `ctx.clip()` loại trừ (even-odd hoặc vẽ thứ
  tự ngược) ngay trước khi vẽ các quad sườn đồi bị thang cắt qua.
  (lát ô) đang dùng cho sàn/phủ nền, áp dụng cho mặt nước và mặt bằng chân/đỉnh đồi.
- Lưu trữ lựa chọn vật liệu mới: theo đúng mẫu `wallMaterial`/`wallModules` hiện có trên
  `map.cfg.outline`, nhân rộng cho hill/stair/trail/water (ví dụ `hillMaterial`, `stairMaterial`,
  `waterMaterial` cùng các mảng "modules" tương ứng) — đặt tên cụ thể là quyền quyết của người triển
  khai, miễn nhất quán với quy ước đặt tên hiện có.
- Vị trí thêm ô chọn "Vật liệu xây" trong UI (`outlineEditor.js`): đặt cạnh phần chỉnh "Cao" của từng
  loại mảnh (đồi/thang/đường mòn) và cạnh phần chỉnh mặt nước, tái dùng đúng component picker ảnh
  đang dùng cho tường (`refreshWallControls` hoặc phần chọn ảnh dùng chung).
- Viết test cho: (a) độ cao bậc thang khớp hillContours tại vài điểm mẫu dọc route, kể cả đồi hình
  lõm; (b) thang không còn hiện viền đồi chen giữa khi vật liệu đồi ≠ vật liệu thang; (c) bản đồ cũ
  (không có trường vật liệu mới) vẫn render y hệt trước khi có tính năng này.
