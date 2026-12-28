# UI State Playground

**[Website: demo chạy thử và hướng dẫn sử dụng](https://sonht113.github.io/ui-state-playground/)**

QC mô tả tình huống bằng tiếng Việt trong Claude Desktop, xem trước thay đổi trên tab test rồi xác nhận. Dev dùng Claude Code với cùng bộ công cụ MCP. Hai bên chia sẻ dữ liệu giả và thứ tự phản hồi API bằng JSON v1 qua Backlog. Khi chạy lại, người nhận chỉ cần đúng bản build, file và các bước thao tác.

**Trạng thái ngày 28/12/2026** — Xong phần code PR 06 (mốc B): tab chạy được kịch bản nhiều API, có panel nổi và nhật ký từng lượt gọi, sửa được kịch bản, lưu lại, tải ra file, nhập file và soạn nội dung báo lỗi cho Backlog. Cần một QC và một dev thử chuyển file cho nhau. Demo và MCP server ba tool nằm trong workspace, có CI, xem [cách chạy](docs/running.md). Bản beta đã có trên npm, cài thử được bằng [project mẫu](example), xem [đóng gói và phát hành](docs/release.md). Chưa có app thật nên tạm dùng `apps/pilot` (`pnpm pilot`). USP-01 vẫn mở và phải xong trước PR 08. Đã thử localhost với Claude Code trên máy dev và Claude Desktop trên máy QC. Chưa thử URL HTTPS trên máy QC, bắt buộc trước PR 07a: đã có [bộ file và cách đặt lên HTTPS](docs/running.md#đặt-lên-url-https-test), còn thiếu địa chỉ test.

## Bắt đầu với PR 00 · PoC MCP

Dành **8–12 giờ FE** để trả lời một câu hỏi trước khi xây panel. Từ Claude trên máy công ty, QC có thể đổi phản hồi API của đúng tab trên URL test HTTPS không?

1. Dùng Claude Code và Claude Desktop lần lượt khởi chạy cùng MCP server local qua `stdio`. Dùng tài khoản đã được cấp, không đặt API key AI trong Playground.
2. Ghép một tab demo với server qua WebSocket loopback. Yêu cầu Claude đọc danh sách endpoint và đổi `users.list` từ hai người thành rỗng. Xác nhận trong tab và kiểm tra tab thứ hai không đổi.
3. Lặp lại bằng Claude Desktop trên máy QC với URL HTTPS của công ty. Ghi riêng kết quả local, HTTPS, quyền truy cập và bộ đếm request thật. Chỉ mở rộng theo [tiêu chí quyết định của PoC](docs/mcp-poc.md).

## Tài liệu triển khai

- [Hướng dẫn PoC và mẫu ghi kết quả](docs/mcp-poc.md) dành cho buổi thử đầu tiên với QC.
- [Kế hoạch MVP](docs/mvp-plan.md) gồm kiến trúc, 13 PR và 25 ca kiểm thử kể cả PoC.
- [Checklist HTML](docs/mvp-plan.html) có bộ lọc theo mốc và bản tải CSV, JSON. Mở offline trong trình duyệt để lưu tiến độ trên máy.
- [26 ticket cho Backlog](docs/mvp-tasks.csv) gồm ước tính, phụ thuộc và điều kiện nghiệm thu.

## Kịch bản hồi quy sau PoC

Với [delete-retry.v1.json](docs/delete-retry.v1.json), danh sách ban đầu có ID 7 và 42. Xóa ID 42 lần đầu nhận HTTP 500 và vẫn thấy hai người. Thử lại nhận 204, tải lại chỉ còn ID 7. Dev nhập cùng file trên trình duyệt sạch để kiểm tra trước và sau khi sửa UI, kể cả khi đã ngắt MCP.

## Giấy phép

[MIT](LICENSE).
