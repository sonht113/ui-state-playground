# Nhật ký thay đổi

Ghi những thay đổi mà người dùng `@ui-state-playground/core` và `@ui-state-playground/mcp` nhận thấy. Hai package luôn phát hành cùng số phiên bản.

Trình bày theo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Đang là bản beta, cách khai báo có thể thay đổi giữa các phiên bản.

## [0.1.0-beta.8] - 2027-01-02

File kịch bản có `untilAction`, có `query`, có rule riêng đứng cạnh rule chung của cùng một API, có `update` cho API `POST`, hoặc có `remove` với status khác 204, chỉ nhập được từ bản này trở đi. File cũ vẫn dùng được.

### Thêm

- `core`: nhập file API trong panel. Dev gửi file OpenAPI 3 dạng JSON, QC bấm **Nhập file** là mọi API trong đó có dữ liệu mẫu đúng kiểu. Nhập bản mới cùng tên thì thay bản cũ, panel cho xem trước API nào mới, đổi hoặc bị bỏ. Dev cũng đưa được file vào `api.openapi` cho cả team.
- `core`: mục **Test case** trong panel. Dán các dòng trong sheet, sao chép câu lệnh cho một AI bất kỳ, dán câu trả lời vào. AI trả thiếu thì panel báo thiếu cái nào và sao chép được câu lệnh cho phần còn lại. Bấm từng test case thì app hiện đúng tình huống, ghi **Đạt** hoặc **Không đạt**, rồi sao chép kết quả về sheet. Dev đưa sẵn được test case bằng `testCases`.
- `core`: nhóm **Cho màn hình này** trong panel. Panel nhận ra màn hình đang mở gọi API nào và có sẵn tình huống cho từng API: rỗng, chậm, mất mạng, lỗi 500, lỗi rồi được, không có quyền, không tìm thấy. Bấm để thử mà không phải lưu, bấm lần nữa để về cũ, bấm **Lưu** để giữ lại.
- `core`: `query` trong rule để chỉ một trang, một bộ lọc hoặc lúc tìm kiếm trả về khác, các lần gọi còn lại vẫn bình thường. Trong panel, app gọi `?page=2` rồi thì cạnh tên API có ô chọn **Chỉ page=2**. Test case ghi được `GET /users?page=2: lỗi 500`.
- `core`: một API có được rule chung và rule riêng cho một dòng hay một query trong cùng kịch bản. Rule riêng thắng. Trước đây hai rule như vậy bị báo trùng.
- `core`: `handle` trong khai báo API, cho API mà `respond` và `toRow` không làm được: một request đổi nhiều dòng hoặc nhiều danh sách, câu trả lời tính từ nội dung app gửi lên, tải file, tải ảnh lên.
- `core`: trong panel, mở một dòng rồi thì chọn được **Chỉ id=42** để riêng dòng đó bị lỗi.
- `core`: `update` dùng được với `POST` khi đường dẫn có tên dòng, ví dụ `POST /orders/:id/cancel`.
- `core`: với file API, `PATCH /orders/:id/status` gửi `{ "to": "shipped" }` và `POST /orders/:id/cancel` đổi đúng trạng thái của đơn. Trước đây app nhận thành công mà dữ liệu không đổi.
- `core`: kiểu `Scenario` và `MockData` cho TypeScript.
- `core`: công tắc **Dữ liệu giả** ở đầu panel. Tắt thì tab đó dùng API thật, bật lại bằng nút ở góc dưới. Mỗi tab bật tắt riêng.
- `core`: `startOff` để app mở lên dùng API thật, ai cần dữ liệu giả thì tự bật. Nên khai báo cho bản dev mà cả team dùng chung.
- `core`: không bật được dữ liệu giả, ví dụ trang không phải HTTPS, thì có khung nêu lý do và nút **Dùng API thật**. Trước đây trang có thể trắng mà không báo gì.
- `core`: panel báo khi màn hình gọi API chưa khai báo, có nút nhập file API và đoạn cấu hình để chép cho dev.
- `core`: `untilAction` giữ một phản hồi tới khi người dùng bấm hoặc gõ gì đó trong app. App tự gọi lại, ví dụ vì dùng React Query, vẫn thấy lỗi trên màn hình. Mẫu **Lỗi 500, thử lại thì được** và test case dùng sẵn, màn hình **Sửa** có nút **Giữ tới khi thử lại**.
- `core`: `essential` cho từng API, ví dụ đăng nhập hay người đang đăng nhập. Mẫu cho mọi API bỏ qua các API này, nên chọn lỗi 500 không còn làm cả app không mở được.
- `core`: mẫu **Không tìm thấy 404** cho API của một dòng, ví dụ trang chi tiết.
- `core`: QC tạo ticket Nulab Backlog ngay trong màn hình **Chia sẻ** sau khi xem lại báo lỗi. Ticket có file kịch bản JSON để dev chạy lại.
- `core`: panel và console báo khi app gọi API thật trước lúc Playground bật, ví dụ vì router tải dữ liệu ngay khi được import. Hướng dẫn cài đặt giờ import app sau cùng, app đang dùng nên sửa `main.tsx` theo.
- `core`: kéo được nút **Dữ liệu giả** lên, xuống hoặc sang mép bên kia khi nó che nút của app. Dùng được bằng phím mũi tên.
- `core`: `remove` dùng được với mọi status 2xx, kèm `body` nếu cần. Trước đây chỉ nhận 204.

### Thay đổi

- `core`: `api.endpoints` và `scenarios` không còn bắt buộc.
- `core`: một kịch bản có tối đa 200 rule, trước đây là 50.
- `core`: file kịch bản tối đa 5 MB, trước đây là 1 MB.
- `core`: kịch bản không làm màn hình đang mở thay đổi được gom vào **Kịch bản cho màn hình khác**, ở cuối danh sách.
- `mcp`: tăng số phiên bản cho khớp với `core`.

### Sửa

- `core`: app có đường dẫn dạng `/#/users` thì nội dung báo lỗi ghi đúng màn hình. Trước đây chỉ có phần trước dấu `#`.
- `core`: code trong config bị lỗi thì **Nhật ký** và nội dung báo lỗi ghi rõ `lỗi trong config`, Console ghi API nào. Trước đây app chỉ nhận 500 nên dễ tưởng app sai.

## [0.1.0-beta.7] - 2026-12-30

File kịch bản có `hint` chỉ nhập được từ bản này trở đi. File cũ vẫn dùng được.

### Thêm

- `core`: dòng **Làm gì để thấy** dưới tên kịch bản đang chạy, để tester biết phải bấm gì. Dev ghi ở trường `hint`, hoặc ai cũng ghi được trong màn hình **Sửa**. Kịch bản không ghi thì panel gợi ý theo API bị lỗi hoặc chậm.
- `core`: khi bấm **Chia sẻ**, các bước trong **Làm gì để thấy** được điền sẵn vào nội dung báo lỗi.

### Thay đổi

- `core`: nhãn trong danh sách kịch bản viết bằng chữ thay cho mã số, ví dụ `lỗi 500 rồi được` thay cho `500 → 204`.
- `core`: màn hình **Tạo kịch bản** đưa các mẫu lên trước. **Tự soạn** nằm ở đáy panel, không phải cuộn mới thấy.
- `core`: màn hình **Sửa** gọn hơn. Mở một API chỉ thấy các nút chọn nhanh, phần còn lại nằm trong **Chi tiết** và **Nâng cao**. **Tạo người dùng giả** cũng gập lại.
- `core`: **Thêm API** chọn sẵn API chưa có trong kịch bản, không còn vừa bấm đã báo trùng.
- `core`: bấm **Bỏ thay đổi** hoặc **Hủy** khi đang soạn thì panel hỏi lại, nếu bạn đã sửa gì đó.
- `mcp`: tăng số phiên bản cho khớp với `core`.

### Sửa

- `core`: tạo kịch bản xong, các nút **Chạy lại**, **Sửa**, **Chia sẻ** của nó bị thanh ở đáy panel che mất.

## [0.1.0-beta.6] - 2026-12-30

File kịch bản dùng `add`, `update`, `remove` không có `id`, hoặc `networkError` chỉ nhập được từ bản này trở đi. File cũ vẫn dùng được.

### Thêm

- `core`: thêm và sửa dữ liệu giả như app thật. App gọi POST thì danh sách có dòng mới, gọi PUT hoặc PATCH thì dòng đó đổi theo. Trong kịch bản dùng `add` và `update`, trong panel bấm **Thành công** ở API tương ứng.
- `core`: giả lập mất mạng. Request hỏng mà app không nhận được mã nào, như khi rớt kết nối. Trong panel có mẫu và nút chọn nhanh **Mất mạng**, trong kịch bản ghi `status: 'networkError'`.
- `core`: cài được vào app dùng React 18 và Vite 7. Trước đây phải có React 19 và Vite 8.
- `core`: `remove` không cần `id`. Khi đó API xóa đúng dòng mà app yêu cầu, kể cả dòng vừa thêm.
- `core`: trường `toRow` cho từng API, để đổi thứ app gửi lên thành một dòng dữ liệu.

### Thay đổi

- `core`: đặt `VITE_PLAYGROUND=1` trong file `.env` thì Vite dừng và báo lý do. Trước đây app mở lên rồi mới báo lỗi.
- `mcp`: chỉ tăng số phiên bản cho khớp với `core`.

### Sửa

- `core`: trên Safari, mở nhiều tab của app cùng lúc ở lần đầu tiên thì có tab trắng trang 10 giây rồi báo service worker chưa sẵn sàng. Bản này tự tải lại tab đó sau khoảng 1 giây.

## [0.1.0-beta.5] - 2026-12-29

### Thay đổi

- `mcp`: chỉ tăng số phiên bản cho khớp với `core`.

### Sửa

- `core`: trên Firefox, request mà app gửi đúng lúc trang đang đóng, tải lại hoặc chuyển trang có thể tới API thật. Bản này chặn cả những request đó.
- `core`: trên Safari, request đang gửi đúng lúc tab khác đăng ký service worker riêng của app có thể tới API thật. Bản này hủy những request đó.
- `core`: trên Safari, bấm chuột trong panel rồi bấm Esc không thu gọn được panel, và có thể đóng hộp thoại của app.
- `core`: trên Safari, kéo để đổi kích thước panel làm bôi đen chữ của app.
- `core`: trên Firefox, bấm Esc trong panel không thu gọn được panel. Lỗi này chỉ có ở `0.1.0-beta.4`.
- `core`: khi soạn JSON trên Firefox và Safari, thông báo chỉ đúng dòng và cột bị sai như trên Chrome.
- `core`: trang HTTPS mở bằng Safari không ghép được với Claude, vì Safari chặn. Panel giờ nói rõ lý do này.

## [0.1.0-beta.4] - 2026-12-29

### Thêm

- `core`: ô **Áp dụng mẫu cho** ở màn hình **Tạo kịch bản**. Mẫu như **Lỗi server 500** đổi được đúng một API, các API khác trả lời như cũ.
- `core`: trường `label` cho từng API, ví dụ `Danh sách thành viên`. Panel và nội dung báo lỗi hiện tên này kèm tên ngắn. Không khai báo thì hiện tên ngắn như trước.

### Thay đổi

- `mcp`: chỉ tăng số phiên bản cho khớp với `core`.

### Sửa

- `core`: panel dùng được khi app đang mở hộp thoại, kể cả hộp thoại mở bằng `showModal()`. Trước đây panel bị khóa hoặc không gõ được chữ, có thư viện còn đóng luôn hộp thoại khi bấm vào panel.
- `core`: bấm Esc trong panel chỉ thu gọn panel, không đóng hộp thoại của app.

## [0.1.0-beta.3] - 2026-12-29

### Thêm

- `core`: kéo cạnh trên, cạnh bên hoặc góc để đổi kích thước panel. Bấm đúp để về cỡ gốc, dùng được bằng bàn phím. Trình duyệt nhớ kích thước đã chọn.
- `mcp`: trang mã ghép liệt kê các địa chỉ đang được nhận.

### Thay đổi

- `core`: khi Claude chưa nhận địa chỉ của app, panel nêu đúng địa chỉ đó kèm lệnh để khai báo lại. Trước đây chỉ báo chung là không kết nối được. Cần cả hai package từ bản này.
- `core`: khi không kết nối được MCP server, panel chỉ cách phân biệt Claude chưa chạy với trình duyệt đang chặn, và tự cuộn tới thông báo.
- README của hai package có phần giới thiệu, ảnh panel và link hướng dẫn. README của `mcp` có thêm bảng công cụ Claude dùng được.

## [0.1.0-beta.2] - 2026-12-29

### Thêm

- `core`: nút **Tạo kịch bản** ở đầu danh sách. Chọn kịch bản gốc, rồi **Tự soạn** hoặc dùng mẫu: danh sách rỗng, chậm 3 giây, lỗi 500, lỗi rồi thử lại được, không có quyền 403.

### Thay đổi

- `core`: màn hình tạo kịch bản thay cho mục **Tạo nhanh** ở cuối danh sách.
- `core`: kịch bản do dev khai báo luôn nằm dưới tiêu đề **Có sẵn trong app**.
- `mcp`: chỉ tăng số phiên bản cho khớp với `core`.

## [0.1.0-beta.1] - 2026-12-29

### Thêm

- `core`: mục **Tạo nhanh** làm ra trạng thái rỗng, chậm, lỗi 500, lỗi rồi thử lại được và 403 từ kịch bản đang chạy.
- `core`: sửa dữ liệu ngay trong bảng, vẫn chuyển sang JSON được. Có nút chọn nhanh phản hồi cho từng API.
- `core`: panel có giao diện sáng và tối.
- `core`: tùy chọn `workerUrl` cho app nằm dưới đường dẫn con.

### Thay đổi

- `core`: panel thiết kế lại. Mỗi kịch bản có nhãn cho biết nó làm gì, ví dụ `500 → 204`. **Nhật ký** và **Claude** thành hai mục riêng.
- `core`: mục **Claude** có các bước đánh số và lệnh khai báo đúng địa chỉ của trang.
- `mcp`: chỉ cập nhật README và số phiên bản.

## [0.1.0-beta.0] - 2026-12-28

Bản đầu tiên trên npm, giấy phép MIT.

### Thêm

- `core`: trả lời API bằng dữ liệu giả ngay trong một tab. API không có trong kịch bản bị chặn và báo 501.
- `core`: panel nổi để chọn và chạy lại kịch bản, kèm nhật ký từng lượt gọi API.
- `core`: sửa kịch bản trên bản sao và tạo người dùng giả.
- `core`: lưu kịch bản trong trình duyệt, tải ra file, nhập file và soạn sẵn nội dung báo lỗi.
- `core`: plugin Vite, chỉ hoạt động khi có `VITE_PLAYGROUND=1`.
- `mcp`: MCP server chạy trên máy, có ba công cụ `list_endpoints`, `get_scenario_state` và `apply_scenario`. Đề xuất của Claude chỉ áp dụng khi người dùng xác nhận trong tab.

[Chưa phát hành]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.8...master
[0.1.0-beta.8]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.7...v0.1.0-beta.8
[0.1.0-beta.7]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.6...v0.1.0-beta.7
[0.1.0-beta.6]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.5...v0.1.0-beta.6
[0.1.0-beta.5]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.4...v0.1.0-beta.5
[0.1.0-beta.4]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.3...v0.1.0-beta.4
[0.1.0-beta.3]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.2...v0.1.0-beta.3
[0.1.0-beta.2]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.1...v0.1.0-beta.2
[0.1.0-beta.1]: https://github.com/sonht113/ui-state-playground/compare/v0.1.0-beta.0...v0.1.0-beta.1
[0.1.0-beta.0]: https://github.com/sonht113/ui-state-playground/tree/v0.1.0-beta.0
