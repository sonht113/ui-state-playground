# Dùng panel

Nút **Dữ liệu giả** ở góc dưới cho biết app đang dùng dữ liệu giả và kịch bản nào đang chạy. Bấm để mở panel.

Panel che mất nút cần bấm? Dùng nút mũi tên ngang để chuyển sang góc kia, hoặc bấm <kbd>Esc</kbd> để thu gọn.

Nút **Dữ liệu giả** cũng che thì kéo nó lên, xuống hoặc sang mép bên kia. Dùng bàn phím: bấm <kbd>Tab</kbd> tới nút rồi bấm phím mũi tên. Tab đang mở nhớ chỗ bạn đặt.

App đang mở hộp thoại thì panel vẫn dùng được, hộp thoại không bị đóng. <kbd>Esc</kbd> trong panel chỉ thu gọn panel.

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

## Tạo kịch bản

Bấm **Tạo kịch bản** ở đầu danh sách. Kịch bản mới lấy dữ liệu và API của một kịch bản có sẵn, bạn đổi được ở ô đầu tiên. Rồi chọn một trong hai cách:

- **Chọn mẫu**: danh sách rỗng, chậm 3 giây, mất mạng, lỗi 500, lỗi rồi thử lại được, không có quyền. Bấm một lần là lưu và chạy luôn. Mẫu đổi mọi API, muốn thử một API thì chọn API đó ở ô **Áp dụng mẫu cho**.
- **Tự soạn**, ở đáy panel: đặt tên, chọn từng API trả về gì, sửa dữ liệu, rồi bấm **Tạo và chạy**.

![Màn hình tạo kịch bản, có ô chọn kịch bản gốc, các mẫu và nút Tự soạn](/images/create.png)

## Sửa kịch bản

Bấm **Sửa** trong kịch bản đang chạy. Kịch bản có sẵn trong app không bị ghi đè, bạn luôn sửa trên một bản sao.

![Màn hình sửa kịch bản, phần dữ liệu hiện dạng bảng](/images/editor.png)

- **Làm gì để thấy**: ghi việc cần làm trong app, mỗi dòng một bước. Để trống cũng được.
- **API trả về gì**: mở từng API rồi bấm chọn nhanh **Thành công**, **Lỗi 500**, **Không có quyền 403**, **Không tìm thấy 404**, **Mất mạng**, **Chậm 3 giây**. **Thêm lượt** để lần gọi sau trả về khác lần đầu.
- **Thành công** ở API thêm, sửa, xóa làm danh sách đổi theo khi app gọi.
- **Chi tiết** trong từng lượt: tự nhập mã, thời gian chờ, nội dung trả về, chọn danh sách sẽ đổi theo, đổi thứ tự lượt.
- **Nâng cao** trong từng API: chỉ áp dụng cho một `id`, chọn việc xảy ra khi hết lượt, bỏ API khỏi kịch bản.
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
| `501, API chưa khai báo` | Thêm API vào `endpoints` trong config                                           |
| `mất mạng`               | Kịch bản cho request này hỏng, không có mã trả về                               |
| `đã hủy`                 | App bỏ request, hoặc bạn đổi kịch bản khi nó đang chờ                           |
