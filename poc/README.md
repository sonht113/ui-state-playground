# PoC MCP

Bản thử cho [PR 00](../docs/mcp-poc.md): Claude đề xuất đổi `users.list`, người dùng duyệt trong tab, chỉ tab đó đổi dữ liệu.

## Cài đặt

Cần Node.js 24 trở lên (đã thử với 26), pnpm và Chrome. Chạy trong thư mục `poc`:

```sh
pnpm install
pnpm start        # build demo và mở http://localhost:5173
pnpm test         # tắt pnpm start và mọi client MCP trước khi chạy
pnpm typecheck
```

Không cần tự chạy MCP server. Claude sẽ khởi chạy nó qua stdio.

## Khai báo server

Thay `/duong-dan/poc` bằng đường dẫn tuyệt đối tới thư mục này.

**Claude Code**

```sh
claude mcp add playground --scope local -- node /duong-dan/poc/server/mcp.ts
claude mcp remove playground --scope local   # gỡ
```

**Claude Desktop**: thêm vào `claude_desktop_config.json` (Settings → Developer → Edit Config), rồi thoát hẳn và mở lại ứng dụng. Trên Windows viết đường dẫn với `\\`. Nếu ứng dụng không tìm thấy `node`, dùng đường dẫn tuyệt đối của Node.

```json
{
  "mcpServers": {
    "playground": {
      "command": "node",
      "args": ["/duong-dan/poc/server/mcp.ts"],
      "env": { "PLAYGROUND_ORIGINS": "http://localhost:5173" }
    }
  }
}
```

Mỗi lúc chỉ một client giữ được cổng 4319. Đóng Claude Code trước khi thử Claude Desktop.

## Thử

1. Mở `http://localhost:5173/?real`. Bộ đếm request thật phải tăng. Bấm **Đặt về 0**.
2. Mở `http://localhost:5173` ở hai tab A và B. Cả hai thấy 2 người.
3. Ở tab A bấm **Mở trang mã ghép**, nhập mã vào tab A rồi bấm **Kết nối**.
4. Hỏi Claude: “Liệt kê các API đã đăng ký của tab đang kết nối và cho biết preset hiện tại.”
5. Yêu cầu: “Đổi danh sách thành viên sang rỗng. Sau khi tôi xác nhận trong tab, hãy kiểm tra lại trạng thái.” Lần đầu bấm **Từ chối**, lần sau bấm **Xác nhận**.
6. Tab A còn 0 người. Tải lại danh sách ở tab B vẫn thấy 2 người. Bộ đếm vẫn là 0.

Ghi kết quả vào [biên bản](../docs/mcp-poc.md#biên-bản-và-quyết-định).

## Đặt lên URL HTTPS test

1. Chạy `pnpm start` trên máy test, đặt HTTPS reverse proxy trỏ tới `127.0.0.1:5173` (đổi cổng bằng `PORT`). Demo phải nằm ở gốc của origin.
2. Trên máy QC, đặt `PLAYGROUND_ORIGINS` thành đúng origin HTTPS, ví dụ `https://playground-test.example`. Nhiều origin cách nhau bằng dấu phẩy.
3. Nếu host có CSP, `connect-src` của riêng bản test cần `'self' ws://127.0.0.1:4319`.
4. Chrome có thể hỏi quyền truy cập mạng cục bộ khi bấm **Kết nối**. Ghi lại lựa chọn và lỗi nếu có.

`pnpm build` không có `VITE_PLAYGROUND=1` sẽ tạo bản không chứa worker, panel hay bridge.

## Giới hạn

- Trang mã ghép chỉ mở được trên máy đang chạy server, nhưng chương trình khác trên cùng máy vẫn đọc được mã.
- Tải lại tab làm mất phiên ghép và đưa preset về `normal`.
- Chưa có kịch bản JSON, panel đầy đủ hay bộ cài `.mcpb`.
