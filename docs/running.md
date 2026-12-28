# Chạy demo với Claude

Claude đề xuất một kịch bản API giả, người dùng duyệt trong tab, chỉ tab đó đổi dữ liệu. Không có Claude vẫn chọn được kịch bản trong panel.

Panel là nút nổi **MOCK ĐANG BẬT** ở góc dưới màn hình. Bấm để mở, **Esc** hoặc **Thu gọn** để đóng, **Sang trái** / **Sang phải** khi nó che mất nút cần bấm. **Nhật ký gọi API** ghi từng lượt, mới nhất ở trên, nên app tự gọi lại vẫn thấy được lượt lỗi. Các ca cần thử nằm trong [hướng dẫn PoC](mcp-poc.md).

## Sửa kịch bản trong tab

Bấm **Sửa** cạnh kịch bản đang chạy. Kịch bản có sẵn của app không bị ghi đè. Bấm **Áp dụng** thì bản sửa được lưu và chạy ngay, nằm trong nhóm **Đã lưu trên trình duyệt này**.

- **API trả về gì**: mở từng API để đổi status, thời gian chờ, nội dung, thứ tự các lượt và việc cần làm khi hết lượt.
- **Dữ liệu**: sửa thẳng JSON, hoặc **Tạo người dùng giả** theo ngôn ngữ, số người, số người không có avatar và số tên dài. Cùng seed và cùng lựa chọn thì ra cùng dữ liệu.
- Ô sai báo lỗi ngay bên dưới. **Áp dụng** chỉ bấm được khi không còn lỗi, trước đó kịch bản đang chạy giữ nguyên.

**Nhân bản** tạo bản sao để sửa thử. Kịch bản của bạn có thêm **Đổi tên** và **Xóa**.

Kịch bản đã lưu dùng được ở mọi tab của cùng địa chỉ, tối đa 100 cái. Nếu trình duyệt không cho lưu, panel báo rõ và kịch bản chỉ nằm trong tab này: tải file về để giữ.

## Chuyển lỗi cho dev

QC:

1. Chạy kịch bản và làm cho lỗi xảy ra, rồi bấm **Chia sẻ**.
2. Bấm **Tải file**. File chỉ chứa dữ liệu giả ban đầu và thứ tự phản hồi.
3. Điền tiếp **Các bước**, **Kết quả thực tế**, **Kết quả mong đợi**. Kiểm tra phần xem trước rồi bấm **Sao chép nội dung**.
4. Tạo ticket Backlog, dán nội dung và đính kèm file. Playground không tự gửi gì lên Backlog.

Dev:

1. Mở đúng bản build và màn hình ghi trong ticket. Không cần Claude.
2. Mở panel, bấm **Nhập file**, chọn file, xem phần thay đổi rồi bấm **Lưu và chạy**.
3. Làm theo các bước. **Chạy lại** đưa mọi thứ về đầu. Sửa UI xong thì chạy lại đúng file đó.

File sai thì panel chỉ ra chỗ sai và không đổi gì. Trùng mã với kịch bản đang có thì bạn chọn lưu riêng hoặc thay.

## Cài đặt

Cần Node.js 24.11 trở lên (đã thử với 26), pnpm và Chrome. Chạy ở thư mục gốc của repo:

```sh
pnpm install
pnpm build        # tạo MCP server và các package, chạy lại sau mỗi lần lấy code mới
pnpm demo         # mở http://localhost:5173
```

Không cần tự chạy MCP server. Claude sẽ khởi chạy nó qua stdio.

Kiểm tra code: `pnpm lint`, `pnpm typecheck`, `pnpm test`, và `pnpm test:e2e` sau `pnpm build`. E2E dùng cổng riêng nên không cần tắt demo hay Claude.

E2E chạy 4 luồng cùng lúc. Test không ghép với Claude thì lấy `test` từ `tests/e2e/servers.ts` và bật `mode: 'parallel'`: mỗi luồng có server và bộ đếm request riêng. Test có ghép với Claude nằm ở file riêng và chạy lần lượt, vì cổng kết nối được ghi cố định trong bản build.

## Khai báo server

Thay `/duong-dan/repo` bằng đường dẫn tuyệt đối tới repo. Nếu đã khai báo bản PoC cũ (`poc/server/mcp.ts`), gỡ rồi khai báo lại vì file đó đã chuyển chỗ.

**Claude Code**

```sh
claude mcp add playground --scope local -- node /duong-dan/repo/packages/playground-mcp/dist/cli.js
claude mcp remove playground --scope local   # gỡ
```

**Claude Desktop**: thêm vào `claude_desktop_config.json` (Settings → Developer → Edit Config), rồi thoát hẳn và mở lại ứng dụng. Trên Windows viết đường dẫn với `\\`. Nếu ứng dụng không tìm thấy `node`, dùng đường dẫn tuyệt đối của Node.

```json
{
  "mcpServers": {
    "playground": {
      "command": "node",
      "args": ["/duong-dan/repo/packages/playground-mcp/dist/cli.js"],
      "env": { "PLAYGROUND_ORIGINS": "http://localhost:5173" }
    }
  }
}
```

Mỗi lúc chỉ một client giữ được cổng 4319. Đóng Claude Code trước khi thử Claude Desktop.

## Thử

1. Mở `http://localhost:5173/?real`. Bộ đếm request thật phải tăng. Bấm **Đặt lại server test**.
2. Mở `http://localhost:5173` ở hai tab A và B. Cả hai thấy 2 người.
3. Ở tab A mở panel, bấm **Mở trang mã ghép**, nhập mã vào tab A rồi bấm **Kết nối**.
4. Hỏi Claude: “Liệt kê các API đã đăng ký của tab đang kết nối và cho biết preset hiện tại.”
5. Yêu cầu: “Đổi danh sách thành viên sang rỗng. Sau khi tôi xác nhận trong tab, hãy kiểm tra lại trạng thái.” Lần đầu bấm **Từ chối**, lần sau bấm **Xác nhận**.
6. Tab A còn 0 người. Tải lại danh sách ở tab B vẫn thấy 2 người. Bộ đếm vẫn là 0.

So sánh UI trước và sau khi sửa: chọn kịch bản **Xóa thất bại một lần rồi thành công**, bật **Dùng bản UI bị lỗi** ở cuối trang rồi xóa Lan Hương, dòng mất ngay dù nhật ký ghi 500. Tắt tùy chọn, bấm **Chạy lại** và xóa lại, dòng chỉ mất sau khi **Thử lại** được 204.

Ghi kết quả vào [biên bản](mcp-poc.md#biên-bản-và-quyết-định).

## App pilot

`pnpm pilot` mở app "Quản lý thành viên" ở `http://localhost:5174`, có tìm kiếm, phân trang, trang chi tiết, cache và tự gọi lại. Ghép với Claude giống demo. Phần **Tùy chọn thử nghiệm** cuối trang bật được bản xóa bị lỗi, tự gọi lại khi xóa, service worker riêng và tắt mock.

Khi bật mock, mọi trang có dữ liệu giả. Chọn kịch bản trong panel, hoặc nhờ Claude:

- **Bình thường**, **Danh sách rỗng**, **Tải chậm 3 giây**, **Không có quyền xóa**.
- **Tên tiếng Nhật dài**: 50 người, 10 người không có avatar, 3 tên từ 40 ký tự. Một tên dài nằm ngay trang đầu.
- **Xóa Lan Hương lỗi một lần rồi thành công**: vào **Thành viên**, bấm **Xóa** ở dòng Lan Hương sẽ lỗi 500 và dòng vẫn còn, bấm **Thử lại** thì mất. **Chạy lại** đưa về ban đầu.

Sửa code pilot và xem ngay: để `pnpm pilot` chạy, mở thêm `VITE_PLAYGROUND=1 pnpm --filter pilot exec vite`. Muốn ghép với Claude ở bản này thì thêm cổng Vite in ra vào `PLAYGROUND_ORIGINS`.

## Đặt lên URL HTTPS test

1. Chạy `pnpm demo` trên máy test, đặt HTTPS reverse proxy trỏ tới `127.0.0.1:5173` (đổi cổng bằng `PORT`). Demo phải nằm ở gốc của origin.
2. Trên máy QC, đặt `PLAYGROUND_ORIGINS` thành đúng origin HTTPS, ví dụ `https://playground-test.example`. Nhiều origin cách nhau bằng dấu phẩy.
3. Nếu host có CSP, `connect-src` của riêng bản test cần `'self' ws://127.0.0.1:4319`.
4. Khi bấm **Kết nối**, Chrome hỏi quyền truy cập mạng cục bộ. Phải chọn **Cho phép**, nếu không Chrome chặn kết nối tới MCP server. Nếu lỡ từ chối, mở lại quyền trong cài đặt trang ở thanh địa chỉ. Nếu không thấy hộp hỏi, có thể chính sách máy của công ty đã chặn, hãy hỏi IT.

`pnpm build` tạo bản thường ở `apps/demo-react/dist`, không chứa worker, panel hay bridge. Bản test nằm riêng ở `dist-test`.

## Giới hạn

- Trang mã ghép chỉ mở được trên máy đang chạy server, nhưng chương trình khác trên cùng máy vẫn đọc được mã.
- Tải lại tab làm mất phiên ghép. Kịch bản đang chọn được giữ, nhưng dữ liệu và bộ đếm lượt chạy lại từ đầu.
- API không có trong kịch bản bị chặn và báo 501, không tới server.
- Mock không chặn WebSocket, và link mở tab mới có `rel="noreferrer"` vẫn đi tới server thật.
- Hộp thoại của app mở kiểu modal sẽ khóa cả panel cho đến khi đóng.
- Phần đang sửa mà chưa **Áp dụng** sẽ mất khi tải lại trang.
- Kịch bản đã lưu nằm trong trình duyệt của từng người. Xóa dữ liệu trang web là mất, muốn giữ lâu thì tải file.
- Chưa có bộ cài `.mcpb`.
