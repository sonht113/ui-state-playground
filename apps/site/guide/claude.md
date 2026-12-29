# Dùng với Claude

Bạn nói với Claude muốn xem trạng thái nào, Claude đề xuất kịch bản, bạn duyệt trong tab. Phần này không bắt buộc.

Claude nối với tab qua một **MCP server**: một chương trình nhỏ chạy trên máy bạn, cho Claude dùng thêm công cụ. Cần [Node.js](https://nodejs.org) 24.11 trở lên.

## 1. Khai báo cho Claude

Chỉ làm một lần. Mục **Claude** trong panel có sẵn lệnh với đúng địa chỉ app của bạn, bấm **Sao chép** là được.

::: code-group

```sh [Claude Code]
claude mcp add playground --env PLAYGROUND_ORIGINS=http://localhost:5173 -- npx -y @ui-state-playground/mcp@beta
```

```json [Claude Desktop]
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

:::

Claude Desktop: mở **Settings → Developer → Edit Config**, dán vào, rồi thoát hẳn và mở lại.

`PLAYGROUND_ORIGINS` là địa chỉ app, đúng từng chữ và không có `/` ở cuối. Nhiều địa chỉ thì cách nhau bằng dấu phẩy.

## 2. Ghép tab

1. Mở panel, chọn mục **Claude**.
2. Bấm **Mở trang mã ghép** để lấy mã 8 ký tự.
3. Nhập mã vào panel và bấm **Kết nối**.

Mã dùng một lần và hết hạn sau 2 phút. Đừng gửi mã cho Claude. Nếu trình duyệt hỏi quyền truy cập ứng dụng trên máy, chọn **Cho phép**.

Safari chặn trang HTTPS nối tới Claude trên máy. App chạy ở `localhost` thì không bị, còn app đặt trên HTTPS thì ghép bằng Chrome hoặc Firefox.

## 3. Nhờ Claude

Thử các câu này:

> Liệt kê các API và kịch bản của tab đang kết nối.

> Đổi sang kịch bản danh sách rỗng, tôi sẽ xác nhận trong tab.

> Kiểm tra lại trạng thái của tab.

Đề xuất hiện ở đầu panel cùng nội dung sẽ thay đổi. Tab chỉ đổi khi bạn bấm **Xác nhận**.

## Claude làm được gì

| Công cụ              | Việc                                                        |
| -------------------- | ----------------------------------------------------------- |
| `list_endpoints`     | Đọc tên API và danh sách kịch bản                           |
| `get_scenario_state` | Đọc kịch bản đang chạy, số dòng dữ liệu, trạng thái đề xuất |
| `apply_scenario`     | Đề xuất chuyển sang một kịch bản đã có                      |

Claude chưa tự viết được kịch bản mới. Bạn tạo trong panel trước, rồi Claude dùng được ngay.

MCP server chỉ nghe ở `127.0.0.1`, tức chỉ máy bạn truy cập được. Mỗi lúc chỉ một ứng dụng Claude giữ được kết nối, nên đóng Claude Code trước khi thử Claude Desktop.
