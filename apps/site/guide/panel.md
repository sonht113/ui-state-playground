# Dùng panel

Nút **Dữ liệu giả** ở góc dưới cho biết app đang dùng dữ liệu giả và kịch bản nào đang chạy. Bấm để mở panel.

Panel che mất nút cần bấm? Dùng nút mũi tên ngang để chuyển sang góc kia, hoặc bấm <kbd>Esc</kbd> để thu gọn.

Nút **Dữ liệu giả** cũng che thì kéo nó lên, xuống hoặc sang mép bên kia. Dùng bàn phím: bấm <kbd>Tab</kbd> tới nút rồi bấm phím mũi tên. Tab đang mở nhớ chỗ bạn đặt.

App đang mở hộp thoại thì panel vẫn dùng được, hộp thoại không bị đóng. <kbd>Esc</kbd> trong panel chỉ thu gọn panel.

## Tắt, bật dữ liệu giả

Bấm công tắc **Dữ liệu giả** ở đầu panel để tắt. Trang tải lại và app dùng API thật. Góc dưới còn nút **Dữ liệu giả, Đang tắt**, bấm vào đó để bật lại. Kịch bản đang chạy lúc tắt vẫn được nhớ.

- Mỗi tab bật tắt riêng. Tải lại trang thì tab vẫn giữ lựa chọn, mở tab mới thì về mặc định của app.
- **Khi đang tắt, thêm, sửa, xóa trong app là làm trên dữ liệu thật.**
- Trang tải lại nên những gì bạn đang nhập dở trong app sẽ mất.
- Phiên đăng nhập dùng chung cho cả hai chế độ. Bạn đăng nhập lúc đang bật dữ liệu giả thì tắt đi có thể phải đăng nhập lại.
- Đang tạo, sửa, nhập hoặc chia sẻ kịch bản thì không có công tắc, để bạn không lỡ tay làm mất phần đang soạn.

## Đổi kích thước

Kéo vạch nhỏ ở cạnh trên để đổi chiều cao, ở cạnh bên để đổi chiều rộng, hoặc kéo góc giữa hai cạnh đó để đổi cả hai. Bấm đúp vào chỗ kéo để về cỡ gốc.

Dùng bàn phím: bấm <kbd>Tab</kbd> tới vạch, đổi bằng phím mũi tên, <kbd>Enter</kbd> để về cỡ gốc.

Trình duyệt nhớ kích thước bạn chọn cho mọi tab của cùng địa chỉ.

## Đổi kịch bản

Bấm một kịch bản, app đổi theo ngay. Nhãn bên phải cho biết kịch bản đó làm gì:

| Nhãn               | Ý nghĩa                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| `3 dòng`           | Có dữ liệu                                                                 |
| `rỗng`             | Danh sách không có dòng nào                                                |
| `chờ 3 giây`       | Có API trả lời chậm                                                        |
| `lỗi 500 rồi được` | Lần gọi đầu lỗi 500, lần sau thành công                                    |
| `không có quyền`   | API trả về 403. Tương tự có `chưa đăng nhập` (401), `không tìm thấy` (404) |
| `mất mạng`         | Request hỏng, app không nhận được mã nào                                   |

Dưới tên kịch bản đang chạy có dòng **Làm gì để thấy**, ví dụ "Bấm Xóa ở một dòng bất kỳ". Nhiều kịch bản chỉ khác khi bạn làm đúng thao tác đó. Không có dòng này thì thường mở màn hình lên là thấy.

**Chạy lại** đưa dữ liệu và số lượt về ban đầu. Dùng nó sau mỗi lần thử.

Nhóm **Có sẵn trong app** do dev viết trong config, ai mở app cũng thấy. Kịch bản bạn tạo nằm ở nhóm **Đã lưu trên trình duyệt này**, chỉ mình bạn thấy cho tới khi bạn bấm **Chia sẻ**.

## Thử nhanh cho màn hình đang mở

Nhóm **Cho màn hình này** liệt kê các API mà màn hình đang mở có gọi, mỗi API có sẵn vài tình huống: **Rỗng**, **Chậm 3 giây**, **Mất mạng**, **Lỗi 500**, **Lỗi rồi được**, **Không có quyền**, **Không tìm thấy**. Chuyển sang màn hình khác thì nhóm này đổi theo.

![Panel có nhóm Cho màn hình này với các nút tình huống của API Danh sách đơn hàng](/images/panel.png)

- Bấm một tình huống để thử. Chỉ API đó đổi, dữ liệu và các API khác giữ nguyên.
- Bấm lần nữa để về kịch bản trước đó.
- Chỉ muốn một trang, một bộ lọc hay lúc tìm kiếm bị lỗi? Làm việc đó trong app một lần, ví dụ bấm sang trang 2. Cạnh tên API sẽ có ô chọn: **Mọi lần gọi**, **Chỉ page=2**, **Chỉ page bất kỳ**. Chọn xong rồi bấm tình huống. Phần mà lần gọi nào cũng giống nhau thì không hiện. Giá trị bạn chọn, kể cả từ khóa tìm kiếm, nằm trong kịch bản nên người nhận file chia sẻ cũng thấy.
- Chỉ muốn một dòng bị lỗi? Mở dòng đó trong app trước, ví dụ đơn 42. Ô chọn cạnh API xem, sửa, xóa đơn có thêm **Chỉ id=42**.
- Tình huống đang thử không nằm trong danh sách kịch bản và mất khi bạn chạy cái khác. Muốn giữ thì bấm **Lưu**. Vẫn **Sửa** và **Chia sẻ** được như kịch bản khác.
- **Thêm, sửa, xóa có thể có ở đây** là phần Playground đoán theo đường dẫn, vì các API này chỉ được gọi khi bạn bấm nút trong app.
- Màn hình hiện dữ liệu còn lại từ lần mở trước thì có thể chưa gọi API nào. Bấm **Chạy lại** để Playground nhận ra.

Có API mà panel chưa biết thì có báo ngay trong nhóm này. Bấm **Nhập file API** để đưa vào [file API](./file-api) dev gửi, hoặc sao chép đoạn cấu hình có sẵn cho dev.

Kịch bản không làm màn hình đang mở thay đổi được gom vào **Kịch bản cho màn hình khác**, ở cuối danh sách. Kịch bản đổi API mà cả app dùng chung, ví dụ người đang đăng nhập, thì màn hình nào cũng thấy.

## Nhập file

Nút **Nhập file** nhận ba loại, panel tự nhận ra loại nào:

- [File API](./file-api) dev gửi, dạng OpenAPI `.json`.
- [File kịch bản](./chia-se-loi) người khác chia sẻ, dạng `.json`.
- [Test case](./test-case) đã chuyển sang Markdown, dạng `.md`.

Chưa có gì đổi cho tới khi bạn xem trước và bấm lưu.

## Tạo kịch bản

Bấm **Tạo kịch bản** ở đầu danh sách. Kịch bản mới lấy dữ liệu và API của một kịch bản có sẵn, bạn đổi được ở ô đầu tiên. Rồi chọn một trong hai cách:

- **Chọn mẫu**: danh sách rỗng, chậm 3 giây, mất mạng, lỗi 500, lỗi rồi thử lại được, không có quyền. Bấm một lần là lưu và chạy luôn. Mẫu đổi mọi API, trừ [API thiết yếu](./cau-hinh#api-thiet-yeu) như đăng nhập. Muốn thử một API thì chọn API đó ở ô **Áp dụng mẫu cho**.
- **Tự soạn**, ở đáy panel: đặt tên, chọn từng API trả về gì, sửa dữ liệu, rồi bấm **Tạo và chạy**.

![Màn hình tạo kịch bản, có ô chọn kịch bản gốc, các mẫu và nút Tự soạn](/images/create.png)

## Sửa kịch bản

Bấm **Sửa** trong kịch bản đang chạy. Kịch bản có sẵn trong app không bị ghi đè, bạn luôn sửa trên một bản sao.

![Màn hình sửa kịch bản, phần dữ liệu hiện dạng bảng](/images/editor.png)

- **Làm gì để thấy**: ghi việc cần làm trong app, mỗi dòng một bước. Để trống cũng được.
- **API trả về gì**: mở từng API rồi bấm chọn nhanh **Thành công**, **Lỗi 500**, **Không có quyền 403**, **Không tìm thấy 404**, **Mất mạng**, **Chậm 3 giây**. **Thêm lượt** để lần gọi sau trả về khác lần đầu.
- **Thành công** ở API thêm, sửa, xóa làm danh sách đổi theo khi app gọi.
- **Chi tiết** trong từng lượt: tự nhập mã, thời gian chờ, nội dung trả về, chọn danh sách sẽ đổi theo, đổi thứ tự lượt.
- **Nâng cao** trong từng API: chỉ áp dụng cho một `id` hoặc một query như `page=2`, chọn việc xảy ra khi hết lượt, bỏ API khỏi kịch bản.
- **Dữ liệu**: sửa thẳng trong bảng, thêm hoặc xóa dòng. Chuyển sang **JSON** khi cần sửa phần lồng nhau.
- Ô sai báo lỗi ngay bên dưới. App chỉ đổi khi bạn bấm **Áp dụng**.
- **Bỏ thay đổi** hỏi lại trước khi bỏ những gì bạn đã sửa. Tải lại trang thì mất luôn, không hỏi.

Kịch bản đã lưu dùng được ở mọi tab của cùng địa chỉ, tối đa 100 cái. Dữ liệu nằm trong trình duyệt của bạn, không gửi đi đâu.

Nút **⋯** có thêm **Nhân bản**, và với kịch bản của bạn thì có **Đổi tên**, **Xóa**.

## Xem app đã gọi gì

Mục **Nhật ký** ghi từng lượt gọi API, mới nhất ở trên: gọi API nào, lượt thứ mấy, nhận mã gì. Bấm dòng **Vừa gọi** ở đáy panel cũng tới đây.

| Kết quả                  | Cần làm gì                                                                      |
| ------------------------ | ------------------------------------------------------------------------------- |
| `501, ngoài kịch bản`    | API đã khai báo nhưng kịch bản không có rule khớp. Bấm **Sửa** rồi **Thêm API** |
| `501, đã hết lượt`       | Rule đặt `block` và app gọi thêm một lần                                        |
| `501, API chưa khai báo` | [Nhập file API](./file-api), hoặc dev thêm API vào `endpoints` trong config     |
| `500, lỗi trong config`  | Code dev viết cho Playground bị lỗi, app không sai. Gửi dev xem Console         |
| `mất mạng`               | Kịch bản cho request này hỏng, không có mã trả về                               |
| `đã hủy`                 | App bỏ request, hoặc bạn đổi kịch bản khi nó đang chờ                           |
