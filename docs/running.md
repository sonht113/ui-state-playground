# Chạy demo với Claude

Claude đề xuất đổi `users.list`, người dùng duyệt trong tab, chỉ tab đó đổi dữ liệu. Các ca cần thử nằm trong [hướng dẫn PoC](mcp-poc.md).

## Cài đặt

Cần Node.js 24.11 trở lên (đã thử với 26), pnpm và Chrome. Chạy ở thư mục gốc của repo:

```sh
pnpm install
pnpm build        # tạo MCP server và các package, chạy lại sau mỗi lần lấy code mới
pnpm demo         # mở http://localhost:5173
```

Không cần tự chạy MCP server. Claude sẽ khởi chạy nó qua stdio.

Kiểm tra code: `pnpm lint`, `pnpm typecheck`, `pnpm test`, và `pnpm test:e2e` sau `pnpm build`. E2E dùng cổng riêng nên không cần tắt demo hay Claude.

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
3. Ở tab A bấm **Mở trang mã ghép**, nhập mã vào tab A rồi bấm **Kết nối**.
4. Hỏi Claude: “Liệt kê các API đã đăng ký của tab đang kết nối và cho biết preset hiện tại.”
5. Yêu cầu: “Đổi danh sách thành viên sang rỗng. Sau khi tôi xác nhận trong tab, hãy kiểm tra lại trạng thái.” Lần đầu bấm **Từ chối**, lần sau bấm **Xác nhận**.
6. Tab A còn 0 người. Tải lại danh sách ở tab B vẫn thấy 2 người. Bộ đếm vẫn là 0.

Ghi kết quả vào [biên bản](mcp-poc.md#biên-bản-và-quyết-định).

## App pilot

`pnpm pilot` mở app "Quản lý thành viên" ở `http://localhost:5174`, có tìm kiếm, phân trang, trang chi tiết, cache và tự gọi lại. Ghép với Claude giống demo. Phần **Tùy chọn thử nghiệm** cuối trang bật được bản xóa bị lỗi, tự gọi lại khi xóa, service worker riêng và tắt mock.

Khi bật mock, chỉ danh sách thành viên có dữ liệu. Trang tổng quan, chi tiết và nút **Xóa** báo lỗi 501 cho đến PR 03. Muốn dùng đầy đủ thì chọn **Tắt mock**.

## Đặt lên URL HTTPS test

1. Chạy `pnpm demo` trên máy test, đặt HTTPS reverse proxy trỏ tới `127.0.0.1:5173` (đổi cổng bằng `PORT`). Demo phải nằm ở gốc của origin.
2. Trên máy QC, đặt `PLAYGROUND_ORIGINS` thành đúng origin HTTPS, ví dụ `https://playground-test.example`. Nhiều origin cách nhau bằng dấu phẩy.
3. Nếu host có CSP, `connect-src` của riêng bản test cần `'self' ws://127.0.0.1:4319`.
4. Khi bấm **Kết nối**, Chrome hỏi quyền truy cập mạng cục bộ. Phải chọn **Cho phép**, nếu không Chrome chặn kết nối tới MCP server. Nếu lỡ từ chối, mở lại quyền trong cài đặt trang ở thanh địa chỉ. Nếu không thấy hộp hỏi, có thể chính sách máy của công ty đã chặn, hãy hỏi IT.

`pnpm build` tạo bản thường ở `apps/demo-react/dist`, không chứa worker, panel hay bridge. Bản test nằm riêng ở `dist-test`.

## Giới hạn

- Trang mã ghép chỉ mở được trên máy đang chạy server, nhưng chương trình khác trên cùng máy vẫn đọc được mã.
- Tải lại tab làm mất phiên ghép và đưa preset về `normal`.
- Nút **Xóa** khi bật mock luôn báo lỗi vì DELETE chưa có kịch bản, request bị chặn chứ không tới server. Kịch bản 500 rồi 204 đã chạy được trong unit test, có trong tab từ PR 03.
- Chưa có kịch bản JSON, panel đầy đủ hay bộ cài `.mcpb`.
