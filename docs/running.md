# Chạy demo với Claude

Claude đề xuất một kịch bản API giả, người dùng duyệt trong tab, chỉ tab đó đổi dữ liệu. Không có Claude vẫn chọn được kịch bản trong panel.

Panel là nút nổi **Dữ liệu giả** ở góc dưới màn hình. Bấm để mở, **Esc** hoặc nút mũi tên xuống để thu gọn, nút mũi tên ngang để chuyển góc khi nó che mất nút cần bấm. Kéo cạnh trên, cạnh bên hoặc góc để đổi kích thước, bấm đúp để về cỡ gốc. Panel có ba mục:

- **Kịch bản**: bấm một kịch bản thì app đổi theo ngay. Nhãn bên phải cho biết kịch bản làm gì, ví dụ `lỗi 500 rồi được` hay `chờ 3 giây`. **Tạo kịch bản** ở đầu danh sách làm ra trạng thái rỗng, chậm, mất mạng, lỗi 500, lỗi rồi thử lại được và 403 từ kịch bản bạn chọn, hoặc mở màn hình **Tự soạn**. Nhóm **Cho màn hình này** có sẵn các tình huống cho API của màn hình đang mở, bấm để thử, bấm lần nữa để về cũ. Mẫu lỗi rồi được giữ lỗi tới khi bấm gì đó trong app, nên app tự gọi lại vẫn thấy lỗi.
- **Nhật ký**: từng lượt gọi API, mới nhất ở trên, nên app tự gọi lại vẫn thấy được lượt lỗi.
- **Claude**: các bước ghép tab, có sẵn lệnh để sao chép.

 Các ca cần thử nằm trong [hướng dẫn PoC](mcp-poc.md).

## Nhập file API và test case

- **Nhập file** nhận file OpenAPI 3 dạng JSON, file kịch bản và file test case Markdown. App pilot có tùy chọn **Không khai báo API nào trong code** để thử một app chỉ chạy bằng file API.
- Mục **Test case** nhận test case dán từ sheet hoặc từ câu trả lời của AI. Panel không gọi AI, chỉ tạo câu lệnh để sao chép.

Cách dùng nằm ở [Nhập file API](../apps/site/guide/file-api.md) và [Test theo test case](../apps/site/guide/test-case.md).

## Sửa kịch bản trong tab

Bấm **Sửa** trong kịch bản đang chạy. Kịch bản có sẵn của app không bị ghi đè. Bấm **Áp dụng** thì bản sửa được lưu và chạy ngay, nằm trong nhóm **Đã lưu trên trình duyệt này**.

- **API trả về gì**: mở từng API để chọn nhanh phản hồi (thành công, 500, 403, 404, chậm 3 giây) hoặc mở **Chi tiết** để tự đổi status, thời gian chờ, nội dung, thứ tự các lượt. Việc cần làm khi hết lượt nằm trong **Nâng cao**.
- **Dữ liệu**: sửa trong bảng, chuyển sang **JSON** khi cần sửa phần lồng nhau, hoặc **Tạo người dùng giả** theo ngôn ngữ, số người, số người không có avatar và số tên dài. Cùng seed và cùng lựa chọn thì ra cùng dữ liệu.
- Ô sai báo lỗi ngay bên dưới. **Áp dụng** chỉ bấm được khi không còn lỗi, trước đó kịch bản đang chạy giữ nguyên.

Nút **⋯** có **Nhân bản** để tạo bản sao. Kịch bản của bạn có thêm **Đổi tên** và **Xóa**.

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

Chạy được trên macOS, Linux và Windows. Lệnh nào trong tài liệu có `TÊN=giá trị` ở đầu, ví dụ `BROWSER=firefox pnpm test:e2e`, thì trên PowerShell viết `$env:BROWSER = 'firefox'; pnpm test:e2e`.

Không cần tự chạy MCP server. Claude sẽ khởi chạy nó qua stdio.

Khi commit, các file sắp commit được ESLint sửa lỗi tự sửa được và Prettier định dạng lại. Còn lỗi thì commit dừng lại và báo ở đâu. Bước này tự cài khi chạy `pnpm install`. Muốn làm cho cả repo thì chạy `pnpm format`. CI chạy `pnpm lint` và dừng nếu còn lỗi hoặc sai định dạng.

Kiểm tra code: `pnpm lint`, `pnpm typecheck`, `pnpm test`, và `pnpm test:e2e` sau `pnpm build`. `pnpm test:example` kiểm tra package đã đóng gói, xem [đóng gói và phát hành](release.md). E2E dùng cổng riêng nên không cần tắt demo hay Claude. Chạy E2E trên Firefox và WebKit (nhân của Safari): `pnpm exec playwright install firefox webkit` một lần, rồi `BROWSER=firefox pnpm test:e2e` hoặc `BROWSER=webkit pnpm test:e2e`. CI chạy E2E trên cả ba trình duyệt.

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

`pnpm pilot` mở app "Quản lý thành viên" ở `http://localhost:5174`, có tìm kiếm, phân trang, trang chi tiết, cache và tự gọi lại. Ghép với Claude giống demo. Phần **Tùy chọn thử nghiệm** cuối trang bật được bản xóa bị lỗi, tự gọi lại khi xóa, service worker riêng, tắt mock và mở lên dùng API thật (`startOff`).

Khi bật mock, mọi trang có dữ liệu giả. Chọn kịch bản trong panel, hoặc nhờ Claude:

- **Bình thường**, **Danh sách rỗng**: thêm, sửa, xóa được từng người, mọi trang đổi theo.
- **Tải chậm 3 giây**, **Không có quyền xóa**.
- **Tên tiếng Nhật dài**: 50 người, 10 người không có avatar, 3 tên từ 40 ký tự. Một tên dài nằm ngay trang đầu.
- **Xóa Lan Hương lỗi một lần rồi thành công**: vào **Thành viên**, bấm **Xóa** ở dòng Lan Hương sẽ lỗi 500 và dòng vẫn còn, bấm **Thử lại** thì mất. **Chạy lại** đưa về ban đầu.

Sửa code pilot và xem ngay: để `pnpm pilot` chạy, mở thêm `VITE_PLAYGROUND=1 pnpm --filter pilot exec vite`. Muốn ghép với Claude ở bản này thì thêm cổng Vite in ra vào `PLAYGROUND_ORIGINS`.

## Đặt lên URL HTTPS test

1. Chọn một địa chỉ HTTPS chỉ dùng để test, ví dụ `https://playground-test.example`. Demo phải nằm ở gốc của địa chỉ, không nằm trong thư mục con. Trang chỉ có dữ liệu giả nhưng không có đăng nhập, nên đặt trong mạng nội bộ nếu được.
2. Tạo bộ file:

   ```sh
   pnpm https-kit https://playground-test.example
   ```

3. Chép `dist-https/server` lên máy test (cần Node.js 24.11 trở lên, không cần cài thêm gói nào), vào thư mục đó rồi chạy:

   ```sh
   PORT=5173 node server/test-server.js
   ```

   Server chỉ nghe ở `127.0.0.1`. Nếu phần HTTPS nằm ở máy hoặc container khác thì thêm `HOST=0.0.0.0`.
4. Trỏ HTTPS về server đó. Ví dụ với Caddy, tự lấy chứng chỉ khi địa chỉ ra được Internet:

   ```text
   playground-test.example {
     reverse_proxy 127.0.0.1:5173
   }
   ```

   Chứng chỉ phải được Chrome trên máy QC tin. Trang còn cảnh báo chứng chỉ thì không chạy được mock.
5. Nếu host có CSP, `connect-src` của riêng bản test cần `'self' ws://127.0.0.1:4319`.
6. Tự mở địa chỉ một lần: thấy 2 người và nút **Dữ liệu giả** là được. Rồi nén `dist-https/qc` gửi QC. Trong đó có MCP server gói trong một file, QC không cần lấy repo, và [các bước cho QC](qc-https.md) đã điền sẵn địa chỉ.
7. Nhận kết quả từ QC, ghi vào dòng P05 của [biên bản](mcp-poc.md#biên-bản-và-quyết-định).

`pnpm build` tạo bản thường ở `apps/demo-react/dist`, không chứa worker, panel hay bridge. Bản test nằm riêng ở `dist-test`.

## Giới hạn

- Trang mã ghép chỉ mở được trên máy đang chạy server, nhưng chương trình khác trên cùng máy vẫn đọc được mã.
- Tải lại tab làm mất phiên ghép. Kịch bản đang chọn được giữ, nhưng dữ liệu và bộ đếm lượt chạy lại từ đầu.
- API không có trong kịch bản bị chặn và báo 501, không tới server.
- Phiên đăng nhập và những gì app lưu trong trình duyệt dùng chung cho lúc bật và lúc tắt dữ liệu giả.
- Mock không chặn WebSocket, và link mở tab mới có `rel="noreferrer"` vẫn đi tới server thật.
- Phần đang sửa mà chưa **Áp dụng** sẽ mất khi tải lại trang.
- Kịch bản đã lưu nằm trong trình duyệt của từng người. Xóa dữ liệu trang web là mất, muốn giữ lâu thì tải file.
- Chưa có bộ cài `.mcpb`.
