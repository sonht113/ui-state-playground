# PR 00 · Thử MCP trên máy dev và máy QC

**POC-01 đã có code và test tự động ngày 28/12/2026. POC-02 đã thử localhost trên máy dev và máy QC. Chưa thử HTTPS trên máy QC (P05).** Xem [cách chạy](running.md). Dành 8–12 giờ FE, lấy 10 giờ làm mốc dự kiến. Hai ticket đầu tiên là POC-01 và POC-02. Kết quả cần bàn giao là demo nhỏ, hướng dẫn chạy lại, biên bản thử và quyết định có tiếp tục hay không. Xem [kế hoạch sau PoC](mvp-plan.md).

## Cần chứng minh điều gì?

QC dùng Claude Desktop trên máy công ty để đổi dữ liệu của đúng một tab đang mở URL test HTTPS. Dev dùng Claude Code với cùng server trên máy mình. Mỗi người đăng nhập bằng tài khoản được cấp. Playground không nhận API key, cookie hay thông tin đăng nhập AI. Lượt chat vẫn phụ thuộc hạn mức và chính sách tài khoản.

```text
Claude Desktop hoặc Claude Code
       │ MCP qua stdio
       ▼
MCP server local trên cùng máy
       │ WebSocket chỉ nghe ở 127.0.0.1
       ▼
Tab đã ghép nối → xem trước → QC xác nhận → MSW → GET danh sách
```

Client khởi chạy server theo [giao thức stdio của MCP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Tab chủ động mở kết nối WebSocket tới server. Đó là giao thức riêng của Playground. Thử từng client lần lượt để tránh tranh cổng. Dùng [MCP local của Claude Desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) và [Claude Code](https://code.claude.com/docs/en/mcp). [Connector web của Claude](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) gọi từ hạ tầng Anthropic nên không trỏ connector này vào localhost của QC.

## Chuẩn bị trước buổi thử

- Dev chọn một màn hình có REST từ browser cùng QC. Ghi nơi phát sinh fetch, cache, retry và worker hiện có. Nếu chỉ có Server Action hoặc Server Component, chọn màn hình client khác. Demo Vite chỉ xác minh đường kết nối.
- Máy QC cần Claude Desktop, quyền chạy MCP local và Node.js cùng phiên bản major với máy dev, vì PoC khởi chạy server bằng Node và mở demo trên localhost. Ngày 28/12/2026 đã được báo là máy QC cài được và HTTPS không bị chặn. Thông tin này chưa thay cho kết quả P05. QC ghi phiên bản trình duyệt và URL HTTPS test cô lập. Dùng bản demo cùng commit trên localhost và host test đã được phép. Không dùng URL production hoặc đưa server local ra Internet.
- Ghi chính xác lệnh build, đường dẫn entry Node và cách khai báo server local cho hai client khi có code. Lần thử đầu dùng cấu hình thủ công được quản trị viên cho phép. Hoãn bộ cài .mcpb, panel đầy đủ, editor, sinh dữ liệu và backend dùng chung.
- Kiểm tra [quyền Local Network Access của Chrome](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access) và [CSP connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src) trên máy QC. Nếu bị chặn, ghi chính sách và lỗi đã lọc. Không tắt bảo vệ của browser hoặc mở rộng CSP toàn hệ thống.

## POC-01 · Dựng đường kết nối tối thiểu · 5 giờ

1. Dựng demo React nhỏ. Chỉ có GET danh sách, hai preset `normal` (ID 7 và 42) và `empty` (mảng rỗng). Có nút kết nối, xem trước, xác nhận, từ chối và ngắt. Một server test độc lập đếm request API. Tắt mock, gọi GET một lần để chứng minh bộ đếm tăng rồi đặt về 0.
2. Chờ MSW sẵn sàng trước request đầu. Khi mock bật, chặn request ngoài rule trong phạm vi API. Nếu worker không lên, dừng app test. Mở hai tab A và B, cả hai cùng thấy hai người.
3. Chạy server bằng client. Chỉ cho phép đúng Host loopback và Origin test đã cấu hình. Ghép tab A bằng mã ngẫu nhiên dùng một lần, hết hạn nhanh, trao đổi ngoài hội thoại AI. Hiển thị mã trong giao diện local tin cậy để người dùng nhập ở tab. Không đưa mã vào URL, log hoặc kết quả tool. Giới hạn số lần thử. Tab B không có quyền.
4. Chỉ cung cấp ba tool bên dưới. Xác thực tham số ở server và browser. Không nhận URL, mã JavaScript hay dữ liệu tùy ý. Lệnh ghi chỉ tạo đề xuất cho tab A. Nếu phiên đổi hoặc tab ngắt, hủy đề xuất.

| Tool PoC | Kết quả dự kiến |
|---|---|
| `list_endpoints()` | Trả alias `users.list`, method GET và tên hai preset từ registry của tab đã ghép |
| `apply_scenario(preset)` | Chỉ nhận `normal` hoặc `empty`. Trả `pending` khi chờ xác nhận. Khi đồng ý, tab cập nhật mock và gọi lại GET |
| `get_scenario_state()` | Trả preset, số dòng mock và trạng thái đề xuất mới nhất. Chỉ báo `applied` sau phản hồi từ tab. Nếu mất kết nối, báo `disconnected` |

## POC-02 · Thử với người dùng thật · 5 giờ

Dùng hai câu lệnh sau, không copy JSON thủ công trong lượt nghiệm thu.

> Liệt kê các API đã đăng ký của tab đang kết nối và cho biết preset hiện tại.

> Đổi danh sách thành viên sang rỗng. Sau khi tôi xác nhận trong tab, hãy kiểm tra lại trạng thái.

Thử **Claude Code + localhost**, tiếp theo **Claude Desktop + localhost**, cuối cùng **Claude Desktop + HTTPS trên máy QC**. Mỗi lượt dùng phiên mới. Đầu tiên từ chối, sau đó yêu cầu lại và đồng ý. Quan sát trực tiếp UI, kết quả tool và bộ đếm độc lập. Xác nhận quay về `normal` cũng cần người dùng duyệt. Ghi lại thời gian từ khi mở client đến lần đổi đầu tiên.

| ID | Thao tác | Kết quả quan sát được |
|---|---|---|
| P01 | Khởi chạy từ Claude Desktop trên máy QC | Client thấy đủ ba tool qua stdio, không cần key AI riêng |
| P02 | Khởi chạy cùng bản server từ Claude Code | Dev thấy ba tool và đổi được preset local sau khi xác nhận |
| P03 | Đọc registry từ tab A, sau đó ngắt kết nối | Chỉ có users.list khi đã ghép. Không lộ URL, mã ghép hay thông tin thật. Sau khi ngắt không đọc được phiên cũ |
| P04 | Ghép lại A, từ chối rồi chấp nhận đổi sang empty. Thử dùng lại mã đã dùng và Origin lạ | Khi từ chối cả hai tab còn 2 người. Khi duyệt chỉ A về 0, B vẫn 2. Kết nối sai bị chặn. Bộ đếm API thật bằng 0 suốt thời gian bật mock |
| P05 | Lặp P03–P04 bằng Claude Desktop trên URL HTTPS của công ty | QC tự kết nối và đổi đúng tab. Đã ghi quyền mạng, CSP, phiên bản, kết quả UI và bộ đếm API thật bằng 0 |

## Biên bản và quyết định

Ghi ngày, commit, người thử, hệ điều hành, phiên bản client/browser, cấu hình đã ẩn thông tin nội bộ và link bằng chứng đã lọc. Với từng ca chọn Đạt, Không đạt hoặc Bị chặn. Không suy ra kết quả từ lời trả lời của Claude.

| Môi trường | Ca cần ghi | Kết quả | Thời gian, số dòng A/B, request thật, lỗi hoặc bằng chứng |
|---|---|---|---|
| Dev · Claude Code · local | P02–P04 | Đạt các bước thử tay. Còn thiếu một bước P03 | 28/12/2026, dev tự thử và báo đạt. macOS 27.2.1, Firefox 162.0, Claude Code 2.1.358, Node 26.13.1. Commit 00cdd89. Từ chối: tab đã ghép (A) vẫn 2 dòng. Duyệt: A về 0, tab còn lại (B) vẫn 2. Bộ đếm request thật đọc sau buổi thử bằng 0. Chưa có xác nhận thử tay cho bước ngắt kết nối rồi đọc lại (P03). Bước này, dùng lại mã và Origin lạ (P04) mới đạt trong test tự động trên Chrome. Không ghi thời gian, chưa có ảnh chụp. |
| QC · Claude Desktop · local | P01, P03–P04 | Đạt các bước thử tay | 28/12/2026, QC thử và dev báo lại là đạt, gồm cả ngắt kết nối rồi Claude báo disconnected. macOS bản gần đây, chưa ghi số phiên bản macOS, trình duyệt và Claude Desktop. Dùng lại mã và Origin lạ (P04) mới đạt trong test tự động. Chưa có ảnh chụp. |
| QC · Claude Desktop · HTTPS | P05, gồm P03–P04 | Chưa chạy | Chưa thử trên máy QC, đã có [các bước cho QC](qc-https.md). Ngày 28/12/2026 dev giả lập trang HTTPS công khai trên Chrome 159 với client MCP giả lập. Khi chưa cấp quyền mạng cục bộ, Chrome chặn với lỗi ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS. Khi đã cấp quyền, ghép và đổi 2 dòng về 0 được, request thật bằng 0. |

- **Tiếp tục** khi P01–P05 đều đạt và có bằng chứng. Chuyển sang PR 01, xác minh tích hợp app thật rồi mới mở rộng panel và bộ tool.
- **Chỉ thử local** khi P01–P04 đạt nhưng P05 bị chặn do môi trường. Ghi rõ người phụ trách, nguyên nhân, phương án được phép và lịch thử lại. Có thể làm phần lõi local sau khi ghi quyết định thu hẹp. Chưa triển khai cho QC trên HTTPS hay bắt đầu PR 07a.
- **Dừng mở rộng** nếu sai tab, lộ dữ liệu, lọt request thật, bỏ qua xác nhận hoặc client không chạy được. Sửa và chạy lại các ca liên quan. Nếu hết 12 giờ, ghi phần còn thiếu và ước tính lại trước khi tiếp tục. Không tự chuyển sang remote MCP.

**Quyết định hiện tại** — Tiếp tục phần lõi local từ PR 01 đến PR 06, ghi ngày 28/12/2026. Lý do: hai lượt localhost trên máy dev và máy QC được báo đạt, P05 chưa chạy vì chưa có URL HTTPS test. Bắt buộc P05 đạt trên máy QC trước PR 07a. Cần bổ sung người phụ trách và ngày thử P05.
