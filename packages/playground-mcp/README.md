# @ui-state-playground/mcp

**Nhờ Claude đổi dữ liệu giả, bạn vẫn là người quyết định.** MCP server này chạy trên máy của bạn, giúp Claude đọc danh sách API và đề xuất kịch bản cho **một tab** đang dùng [`@ui-state-playground/core`](https://www.npmjs.com/package/@ui-state-playground/core). Tab chỉ đổi khi bạn bấm **Xác nhận**.

[Hướng dẫn đầy đủ](https://sonht113.github.io/ui-state-playground/guide/claude) · [Xử lý sự cố](https://sonht113.github.io/ui-state-playground/guide/xu-ly-su-co) · [Mã nguồn](https://github.com/sonht113/ui-state-playground)

Cần Node.js 24.11 trở lên và một app đã gắn `@ui-state-playground/core`. Đang là bản beta.

## Khai báo

**Claude Code**

```sh
claude mcp add playground --env PLAYGROUND_ORIGINS=http://localhost:5173 -- npx -y @ui-state-playground/mcp@beta
```

**Claude Desktop** (Settings → Developer → Edit Config, sau đó thoát hẳn và mở lại)

```json
{
  "mcpServers": {
    "playground": {
      "command": "npx",
      "args": ["-y", "@ui-state-playground/mcp@beta"],
      "env": { "PLAYGROUND_ORIGINS": "http://localhost:5173" }
    }
  }
}
```

| Biến                 | Ý nghĩa                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `PLAYGROUND_ORIGINS` | Địa chỉ của app, đúng từng chữ, không có `/` ở cuối. Nhiều địa chỉ cách nhau bằng dấu phẩy |
| `PLAYGROUND_PORT`    | Cổng nối với tab, mặc định 4319. Đổi thì phải đổi cả `bridgePort` trong app                |

## Ghép

1. Mở app, bấm nút **Dữ liệu giả**, chọn mục **Claude** rồi bấm **Mở trang mã ghép**. Mục này cũng có sẵn lệnh khai báo cho đúng địa chỉ app.
2. Nhập mã vào panel và bấm **Kết nối**. Mã dùng một lần, đừng gửi cho Claude.
3. Hỏi Claude: “Liệt kê các API và kịch bản của tab đang kết nối.”

## Claude làm được gì

| Công cụ              | Việc                                                        |
| -------------------- | ----------------------------------------------------------- |
| `list_endpoints`     | Đọc tên API và danh sách kịch bản                           |
| `get_scenario_state` | Đọc kịch bản đang chạy, số dòng dữ liệu, trạng thái đề xuất |
| `apply_scenario`     | Đề xuất chuyển sang một kịch bản đã có, chờ bạn xác nhận    |

Claude chưa tự viết được kịch bản mới. Bạn tạo trong panel trước, rồi Claude dùng được ngay.

Server chỉ nghe ở `127.0.0.1`. Mỗi lúc chỉ một client giữ được cổng.

## Giấy phép

MIT. Giấy phép của các thư viện đi kèm nằm trong `dist/THIRD-PARTY-LICENSES.txt`.
