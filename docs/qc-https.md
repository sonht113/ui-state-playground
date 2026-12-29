# Thử Claude Desktop với trang test HTTPS

Dành cho QC. Mục đích: kiểm tra Claude Desktop trên máy của bạn đổi được dữ liệu giả của **đúng một tab** đang mở trang test HTTPS, và chỉ đổi sau khi bạn đồng ý.

- Trang test: `https://DIA-CHI-TEST`
- Bản build: `MA-BAN-BUILD`

Trang chỉ có dữ liệu giả. Mỗi lúc chỉ một người thử, vì mọi người dùng chung một bộ đếm request.

## 1. Chuẩn bị

1. Cần có **Chrome**, **Claude Desktop** và **Node.js 24.11 trở lên**. Mở ứng dụng Terminal, gõ `node --version` để xem phiên bản.
2. Tạo thư mục `playground` trong thư mục cá nhân của bạn (cùng chỗ với Desktop, Downloads), rồi chép file `playground-mcp.mjs` vào đó.
3. Lấy đường dẫn của file: kéo file `playground-mcp.mjs` thả vào cửa sổ Terminal, đường dẫn sẽ hiện ra, ví dụ `/Users/ten-ban/playground/playground-mcp.mjs`. Sao chép lại, không cần nhấn Enter.
4. Trong Claude Desktop, mở **Settings → Developer → Edit Config**, rồi mở file `claude_desktop_config.json`.
5. Khai báo như dưới đây, thay dòng `args` bằng đường dẫn vừa lấy:

   ```json
   {
     "mcpServers": {
       "playground": {
         "command": "node",
         "args": ["/Users/ten-ban/playground/playground-mcp.mjs"],
         "env": { "PLAYGROUND_ORIGINS": "https://DIA-CHI-TEST" }
       }
     }
   }
   ```

   - Đã có mục `playground` từ lần thử trước: chỉ sửa `args` và `PLAYGROUND_ORIGINS`, giữ nguyên `command`.
   - File đang có nội dung khác: giữ lại, chỉ thêm mục `playground` vào `mcpServers`. Không chắc thì gửi dev xem giúp.
   - Địa chỉ phải đúng từng chữ, không có dấu `/` ở cuối.

6. Lưu file. Thoát hẳn Claude Desktop (**Cmd + Q**) rồi mở lại. Nếu máy có Claude Code đang chạy thì đóng đi.

## 2. Kiểm tra bộ đếm

1. Mở `https://DIA-CHI-TEST/?real` bằng Chrome. Đây là chế độ không dùng dữ liệu giả. Dòng **Request thật tới server** cuối trang phải là **1 trở lên**.
2. Bấm **Đặt lại server test**. Số phải về **0**.
3. Đóng tab này.

## 3. Ghép một tab với Claude

1. Mở `https://DIA-CHI-TEST` ở **hai tab**. Gọi tab đầu là **A**, tab sau là **B**. Cả hai thấy 2 người: Minh Anh và Lan Hương.
2. Ở tab A, bấm nút **Dữ liệu giả** ở góc dưới để mở bảng điều khiển, rồi chọn mục **Claude**. Bỏ qua bước 1 ở đó vì bạn đã khai báo rồi.
3. Bấm **Mở trang mã ghép**. Một tab mới hiện mã 8 ký tự. Ghi lại mã này ra giấy, lát nữa dùng lại. **Không gửi mã cho Claude.**
4. Quay lại tab A, nhập mã vào ô **Mã ghép** rồi bấm **Kết nối**. Mã chỉ dùng được trong 2 phút, quá thì lấy mã mới.
5. Chrome hỏi có cho trang này truy cập mạng cục bộ hoặc ứng dụng trên máy không. Chọn **Cho phép**. Chụp lại hộp hỏi này nếu được.
6. Bảng điều khiển phải hiện **Đã ghép với Claude**.

## 4. Nhờ Claude đổi dữ liệu

Mở cuộc trò chuyện mới trong Claude Desktop. Claude có thể hỏi quyền dùng công cụ `playground`, hãy cho phép.

1. Gửi: *Liệt kê các API đã đăng ký của tab đang kết nối và cho biết preset hiện tại.*
   → Claude nêu `users.list` và `users.delete`, preset hiện tại là `normal`.
2. Gửi: *Đổi danh sách thành viên sang rỗng. Sau khi tôi xác nhận trong tab, hãy kiểm tra lại trạng thái.*
   → Tab A hiện đề xuất. Bấm **Từ chối**. Cả hai tab vẫn có 2 người.
3. Gửi lại câu ở bước 2. Lần này bấm **Xác nhận**.
   → Tab A còn 0 người.
4. Sang tab B, bấm **Tải lại danh sách**.
   → Tab B vẫn có 2 người.
5. Xem **Request thật tới server** ở cả hai tab.
   → Vẫn là **0**.

## 5. Ngắt kết nối

1. Ở tab A, bấm **Ngắt kết nối**.
2. Gửi Claude: *Kiểm tra lại trạng thái của tab.*
   → Claude báo không còn tab nào được ghép.
3. Ở tab A, nhập lại **mã cũ** đã ghi rồi bấm **Kết nối**.
   → Bị từ chối với dòng **Mã sai, đã dùng hoặc hết hạn**.

## 6. Gửi kết quả

Sao chép phần dưới, điền rồi gửi dev kèm ảnh chụp. Hãy ghi theo những gì **bạn nhìn thấy trên trang**, không theo câu trả lời của Claude.

```text
Ngày thử:
Bản build: MA-BAN-BUILD
Phiên bản macOS:
Phiên bản Chrome:
Phiên bản Claude Desktop:
Phiên bản Node.js:

(Ghi Đạt / Không đạt / Bị chặn)
Bộ đếm tăng ở chế độ ?real, đặt lại về 0:
Chrome có hỏi quyền mạng cục bộ, bấm Cho phép được:
Ghép được tab A:
Claude nêu đúng API và preset:
Từ chối: cả hai tab vẫn 2 người:
Xác nhận: tab A còn 0, tab B vẫn 2:
Request thật tới server vẫn là 0:
Ngắt kết nối: Claude báo không còn tab:
Mã cũ bị từ chối:

Từ lúc mở Claude đến lần đổi đầu tiên mất khoảng (phút):
Chỗ bị vướng hoặc khó hiểu:
```

## Khi gặp lỗi

| Bạn thấy | Cách xử lý |
|---|---|
| Claude không có công cụ `playground` | Kiểm tra đường dẫn trong `args`, thoát hẳn Claude (Cmd + Q) rồi mở lại. Nếu Claude báo không tìm thấy `node`: gõ `which node` trong Terminal, đặt kết quả vào `command` |
| Trang mã ghép không mở được | Claude Desktop chưa chạy hoặc chưa nhận khai báo. Xem dòng trên |
| Claude báo cổng đang bận | Đóng Claude Code hoặc Claude khác trên máy, rồi hỏi lại |
| **Claude chưa nhận địa chỉ của trang này** | Địa chỉ trong `PLAYGROUND_ORIGINS` khác địa chỉ panel báo. Sửa cho giống hệt rồi thoát hẳn Claude (Cmd + Q) và mở lại |
| **Không kết nối được MCP server** | Bấm biểu tượng bên trái thanh địa chỉ, mở cài đặt trang, cho phép quyền mạng cục bộ rồi tải lại |
| Chrome không hỏi quyền và vẫn không kết nối được | Có thể công ty đã chặn bằng chính sách. Mở `chrome://policy`, tìm mục có chữ `LocalNetworkAccess`, chụp lại gửi dev. **Không** tự tắt bảo vệ của Chrome |
| **Mã sai, đã dùng hoặc hết hạn** | Lấy mã mới ở trang mã ghép |
| **Không khởi động được mock, app test đã dừng** | Chụp lại nguyên dòng lỗi, gửi dev |

Bị chặn ở bước nào thì dừng ở đó và gửi kết quả. Đó cũng là thông tin dev cần.
