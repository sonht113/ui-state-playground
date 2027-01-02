# UI State Playground — Kế hoạch MCP và MVP

Bản đề xuất ngày 27/12/2026 · 1 frontend developer chính · QC tham gia nghiệm thu · mục tiêu pilot nội bộ.

[Danh sách công việc cho Backlog](./mvp-tasks.csv) · [Kịch bản mẫu](./delete-retry.v1.json)

## 0. Quyết định đầu tiên · PR 00

**POC-01 đã có code và test tự động ngày 28/12/2026. POC-02 đã thử localhost trên máy dev và máy QC. Chưa thử HTTPS trên máy QC (P05).** Thử [PoC MCP trên máy dev và máy QC](mcp-poc.md) trước khi xây panel. Trong 8–12 giờ FE, dùng Claude Code và Claude Desktop lần lượt khởi chạy cùng MCP server local. Ghép một tab, đọc registry và đổi GET danh sách từ hai người sang rỗng sau khi QC duyệt. Kiểm tra độc lập tab thứ hai, bộ đếm request thật và URL HTTPS công ty.

- P01–P05 đạt thì chuyển sang PR 01. Local đạt nhưng HTTPS bị chặn do môi trường thì chỉ tiếp tục phần lõi local sau khi ghi quyết định. Thử lại P05 trước PR 07a.
- Dừng mở rộng nếu không chạy được client, nhầm tab, lộ dữ liệu, thay đổi khi chưa duyệt hoặc có request thật lọt ra ngoài. Ghi bằng chứng và ước tính lại khi hết thời gian.
- PR 00 thử ba tool và hai preset cố định. Mốc C mới mở rộng sang kịch bản tùy chỉnh và bộ cài. Tổng dự kiến 118–138 giờ FE, bao gồm PoC.

## 1. Thế nào là thành công?

QC mở màn hình thành viên, yêu cầu Claude Desktop tạo kịch bản “Xóa thất bại lần đầu”, duyệt trên tab test và phát hiện một dòng biến mất dù API trả lỗi. QC đính kèm JSON cùng các bước thao tác vào Backlog. Trên trình duyệt sạch, dev nhập file, bấm Xóa rồi Thử lại và nhận đúng 500 rồi 204. Cùng kịch bản chạy được trước và sau khi sửa UI. Không cần chỉnh DB, gọi Claude hoặc khởi động backend riêng để chạy lại.

**Tích hợp app thật.** Sau PoC, chọn một màn hình thật và xem request danh sách, xóa, tải lại phát sinh ở đâu. Giả định pilot dùng REST JSON từ trình duyệt, một API origin, không có service worker khác kiểm soát cùng scope. Nếu app chính là Next.js, ưu tiên xác minh luồng client trên Next ngay. Nếu phần cần test chỉ chạy trong Server Component hoặc Server Action, chọn màn hình client khác hoặc ước tính lại adapter server trước khi đầu tư panel. Demo Vite riêng chưa chứng minh app thật được hỗ trợ.

### Tiêu chí nghiệm thu đề xuất

- [ ] Một QC tạo hoặc chỉnh kịch bản, export rồi chuyển cho dev. Dev import trên profile sạch và tái hiện được trong 3 phút kể từ khi nhận file và hướng dẫn. Đo thực tế trong pilot.
- [ ] Trên cùng build, 5 lần khởi động lại kịch bản cho cùng thứ tự status, body và state sau retry. Thời gian mạng có dung sai.
- [ ] Từ lúc bật chế độ mock đến lúc thoát, số request thật tới API trong phạm vi mô phỏng bằng 0, kể cả request đầu tiên và khi handler lỗi.
- [ ] Một ứng dụng sạch cài được tarball, chạy hướng dẫn và mở panel. Kiểm tra riêng app thật của team.
- [ ] Bản production của ứng dụng thử nghiệm không có panel, worker, fixture, mã khởi động hay request của Playground.
- [ ] QC dùng tiếng Việt trong Claude Desktop, dev dùng Claude Code. Cả hai đọc được endpoint và đề xuất kịch bản qua cùng bộ tool. Tab đã ghép phải duyệt trước khi áp dụng. Khi ngắt MCP, panel, reset, import và export vẫn dùng được.

### Phạm vi

| Có trong MVP | Để sau pilot |
|---|---|
| React + MSW, demo Vite, một app thật, MCP server local và hợp đồng dùng chung | Hỗ trợ toàn diện Next.js SSR, PWA, Vue, plugin SDK |
| REST GET và DELETE, path có tham số, status, delay, chuỗi phản hồi, dữ liệu mẫu | GraphQL, mock API WebSocket, upload, giả lập mạng cấp hệ điều hành |
| Chọn preset, sửa cấu hình, lưu cục bộ, import/export JSON, ghi chú Backlog | Shared link tùy ý, backend, tài khoản, tự đăng Backlog |
| Claude Desktop cho QC, Claude Code cho dev, stdio và WebSocket loopback, extension .mcpb | Remote MCP, tích hợp Gemini qua Antigravity, API AI trực tiếp, Orval, Playwright MCP |
| Playwright kiểm thử chính package và ứng dụng mẫu | Ghi và phát lại chuột/phím, tự sinh bài test |

File chỉ tái tạo điều kiện mạng và dữ liệu giả. Cần ghi lại các bước thao tác, phiên bản app và điều kiện ngoài package. Dùng tài khoản test và môi trường cô lập. Không dùng mock quyền để kết luận backend đã kiểm tra quyền đúng.

## 2. Thiết kế tối thiểu

Dùng pnpm workspace. Ba package dự kiến là `@ui-state-playground/core` cho browser, `@ui-state-playground/mcp` cho Node và `@ui-state-playground/contracts` chứa schema dùng chung. Package cuối chỉ dùng trong repo và được gộp vào hai package kia. Không kéo mã Node, MCP SDK hay extension vào bundle React.

```text
apps/demo-react/                    Màn hình thành viên, server đếm request thật
packages/contracts/                 Zod schema v1, registry, lệnh và kết quả bridge
packages/playground-mcp/            MCP stdio, tools, quyền, phiên, WebSocket server
extensions/claude-desktop/          Manifest và bộ cài .mcpb nội bộ
packages/playground/
  src/bridge/                       Kết nối từ tab test, xem trước và xác nhận
  src/core/                         Matcher, bộ đếm và chuyển trạng thái
  src/browser/                      MSW, lifecycle, phạm vi API
  src/react/                        Panel, Shadow DOM, style, keyboard
  src/fixtures/                     Dữ liệu tổng hợp, generator, preset
  src/storage/                      IndexedDB, import/export và bản nháp
  src/cli/                          init, tài nguyên worker cho dev
  src/index.ts                      API khởi động
scenarios/                          JSON kiểm thử có version
tests/e2e/                          Playwright trên trình duyệt
example/                            App mẫu cài từ npm, test thì cài tarball
tests/example/                      Kiểm tra app đó ngoài repo
```

- TypeScript strict, tsdown, pnpm, ESLint, Prettier, Vitest và Playwright. Khóa phiên bản sau khi thử cài với React và Node của team. React và ReactDOM là peer dependencies của phần giao diện. Không bundle thêm React.
- Core nhận cấu hình và request đã chuẩn hóa, trả quyết định mock hoặc chặn. Không đọc DOM, không dùng singleton. Dùng Zustand vanilla cho trạng thái phiên và panel. Mỗi phiên có bộ đếm độc lập.
- React mount bằng root riêng trong Shadow DOM, inject CSS đã build vào root. Chỉ dùng một số icon Lucide nếu cần. Không kế thừa theme app ngoài các biến có chủ đích.
- Faker chỉ nạp khi tạo dữ liệu. Lưu snapshot dữ liệu giả khi export để tái hiện chính xác. Dexie cho thư viện scenario trên từng trình duyệt. Khi IndexedDB lỗi, cho phép chạy trong RAM và tải file, hiển thị rõ chưa lưu.
- CLI chỉ hỗ trợ init dev assets và ví dụ tích hợp. Dùng README trong repo, hoãn website docs và tự động phát hành. Không thêm server NestJS hoặc PostgreSQL cho pilot.

### Từ hội thoại đến tab test

QC chat trong Claude Desktop, dev dùng Claude Code. Client AI quản lý đăng nhập và hạn mức subscription. Playground không nhận API key AI hay tự gọi model. Dùng server local qua stdio theo [Claude Code MCP](https://code.claude.com/docs/en/mcp) và đóng gói [extension Claude Desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) sau khi xác minh chính sách công ty. Với Google AI Pro, chỉ thử [MCP trên Antigravity](https://antigravity.google/docs/mcp/?tab=cli) sau pilot, kiểm tra quyền tài khoản thực tế trước khi cam kết hỗ trợ.

1. Client khởi chạy server local. Server chỉ nghe WebSocket trên `127.0.0.1`. Tab test chủ động kết nối khi người dùng bật bridge. Kiểm tra Host, Origin theo danh sách cho phép, mã ghép một lần và thời hạn. Một phiên chỉ điều khiển một tab. Từ chối client thứ hai khi cổng đang bận.
2. Server ánh xạ lệnh vào phiên đã ghép. Tab giữ trạng thái chuẩn. Mỗi lệnh ghi có ID, phiên và phiên bản bản nháp. Kiểm tra schema và quyền ở cả hai đầu. Loại bỏ lệnh cũ, trùng, quá hạn hoặc thuộc phiên khác. Không dùng ID hiển thị làm bằng chứng cấp quyền.
3. AI chỉ đề xuất thay đổi. Tab hiển thị nội dung, đích và tác động trước khi QC duyệt Apply hoặc Reset. Trả `pending` khi chờ, `rejected` khi hủy. Chỉ trả `applied` khi browser xác nhận đã nạp đúng kịch bản. Quá hạn thì kiểm tra lại trạng thái, không tự gửi lại lệnh.
4. Nếu đổi kịch bản cần reload, lưu bản nháp đã duyệt trong tab, khởi động mock trước app và yêu cầu ghép lại trước khi nhận lệnh mới. Mất kết nối hủy đề xuất chưa duyệt, giữ mock và cho dùng panel thủ công. Không tự chuyển sang API thật.

### Tám tool ở mốc C

| Tool | Phạm vi |
|---|---|
| `list_endpoints` | Đọc alias và method đã đăng ký cho tab. Không tự khám phá API |
| `get_scenario_state` | Đọc preset, phiên bản, số dòng giả và kết quả lệnh gần nhất |
| `apply_scenario` | Đề xuất preset hoặc bản nháp hợp lệ. Áp dụng sau khi người dùng duyệt |
| `get_endpoint_schema` | Trả cấu trúc dữ liệu tổng hợp đã cho phép theo alias |
| `generate_fixture` | Sinh bằng Faker trong browser theo seed, số lượng, locale và ràng buộc. Trả ID tham chiếu, ID mẫu và số lượng, không gửi cả danh sách cho AI |
| `create_scenario` | Tạo bản nháp từ rule và fixture cùng phiên. Ghép dữ liệu thành JSON v1 rồi validate như import. Báo lỗi theo field, giữ nguyên phiên hiện tại |
| `reset_scenario` | Đề xuất đặt lại fixture, bộ đếm và cache về đầu kịch bản |
| `get_mock_logs` | Giới hạn số dòng, chỉ trả alias, lượt, status và thời gian mock |

Ba tool đầu dùng ngay ở PoC với preset cố định. Export do QC chủ động thực hiện trong browser. File JSON chỉ chứa scenario v1 và snapshot gốc, không chứa thông tin phiên, mã ghép hay lịch sử chat. Tool không đọc DOM, token, cookie, request thật hay file tùy ý, không chạy shell hoặc JavaScript. Kết quả tool có thể đi vào ngữ cảnh AI dù server chạy local. Chỉ trả dữ liệu giả đã lọc. Log mock chứng minh phản hồi API, QC vẫn phải đối chiếu UI.

### Hợp đồng tích hợp dự kiến

App sở hữu danh sách endpoint, đường dẫn, origin và cách refresh. Package sở hữu vòng đời worker, panel và scenario. File người dùng import chỉ được tham chiếu endpoint đã đăng ký. API dưới đây dùng để review thiết kế.

```ts
// Vite demo. Đây là file bootstrap đứng trước cả module gọi API.
if (import.meta.env.DEV && import.meta.env.VITE_PLAYGROUND === '1') {
  const { startPlayground } = await import('@ui-state-playground/core')
  const { config } = await import('./playground.config')
  const session = await startPlayground(config)
  import.meta.hot?.dispose(() => session.dispose())
}
await import('./mount-app')
```

- `config` khai báo API origin (mặc định là origin của trang), prefix `/api/`, endpoint `users.list = GET /api/users` và `users.delete = DELETE /api/users/:id`, preset mặc định và hook refresh nếu cần. Serve worker ở root của dev origin. Chỉ bật trên origin dành cho test. Ví dụ dưới đây dành cho dev local. Với HTTPS của QC, dùng build test cô lập có cờ riêng và worker cùng origin. Không phục vụ worker hoặc bridge từ build production.
- Khi bật, xác thực cấu hình, nạp scenario, chờ worker sẵn sàng rồi mới import app. Nếu worker thiếu hoặc có xung đột, hiển thị lỗi có hướng dẫn và dừng bootstrap app test. Không tự rơi về API thật. Khi tắt từ cấu hình, app chạy bình thường.
- Khi đổi scenario hoặc chạy lại, hủy tác vụ đang chờ của phiên cũ, đặt lại dữ liệu, bộ đếm và cache của app. Mặc định tải lại trang với ID bản nháp lưu cục bộ, hỗ trợ hook của host thay thế khi đã kiểm thử. Hiện app phải khai báo hook `refresh`, chưa có cách tải lại trang mặc định. Không để response cũ ghi đè response mới.
- `dispose()` thu hồi listener, timer và UI của phiên, giải phóng MSW theo lifecycle, không hủy service worker của ứng dụng khác. Thu gọn panel vẫn giữ chế độ mock và dấu hiệu đang bật. Thoát bằng cấu hình rồi khởi động lại app test.
- Với Next.js chỉ bật trong client boundary đã tách riêng cho test, chặn mount cây gọi API đến khi worker sẵn sàng. Không dùng biến Vite trong Next. Không thay đổi Server Component thành Client Component chỉ để thử tool.

### Hợp đồng scenario v1

Mẫu dùng cho test xuyên suốt. File độc lập phải trùng nội dung này.

```json
{
  "version": 1,
  "id": "users-delete-retry",
  "name": "Xóa thất bại một lần rồi thành công",
  "fixtures": {
    "users": [
      { "id": 7, "name": "Minh Anh" },
      { "id": 42, "name": "Lan Hương" }
    ]
  },
  "rules": [
    {
      "endpoint": "users.list",
      "responses": [
        { "status": 200, "delayMs": 0, "fixture": "users" }
      ],
      "afterLast": "repeatLast"
    },
    {
      "endpoint": "users.delete",
      "params": { "id": "42" },
      "responses": [
        { "status": 500, "delayMs": 300, "body": { "code": "DELETE_FAILED" } },
        { "status": 204, "delayMs": 100, "remove": { "fixture": "users", "id": 42 } }
      ],
      "afterLast": "block"
    }
  ]
}
```

**Quy tắc thực thi cần thống nhất trước khi viết UI**

1. Registry của app ánh xạ endpoint sang method, origin và path. So khớp path theo segment, params so sánh chuỗi chính xác. Trong pilot bỏ qua query cho list. Không cho hai rule trùng hoặc chồng lấn. Từ bản sau beta.7, rule có thêm `query` và được chồng lấn: rule có nhiều điều kiện khớp nhất thắng, chỉ cấm hai rule có điều kiện y hệt nhau. Từ chối endpoint lạ, origin tùy ý, code, regex do người dùng nhập và field ngoài schema.
2. Mỗi rule có con trỏ riêng cho một phiên. Cấp số lượt ngay khi request khớp, trước khi chờ delay. Request bị hủy vẫn tiêu thụ lượt nhưng không áp dụng thay đổi dữ liệu. Trong trình duyệt, MSW không báo khi app tự hủy request, nên quy tắc này mới đúng với request bị hủy do đổi kịch bản. DELETE do app tự hủy vẫn xóa dòng, giống server thật đã nhận lệnh. Request tới endpoint khác không làm nhảy lượt. Báo rõ khi thư viện host tự retry.
3. Khi bắt đầu phiên, tạo bản sao fixture. GET trả snapshot hiện tại. Chỉ sau DELETE 204 (từ bản sau beta.7 là mọi mã 2xx) hoàn tất mới xóa ID khỏi bản sao. Response 204 có body rỗng. Từ beta.6, POST và PUT, PATCH thành công cũng đổi bản sao qua `add` và `update`, áp dụng khi response được gửi đi. GET tiếp theo trả danh sách mới. Export lấy bản gốc, không lấy danh sách đã xóa hoặc vị trí bộ đếm.
4. Hết lượt thì lặp phản hồi cuối nếu chọn repeatLast hoặc trả lỗi mock có mã rõ nếu chọn block. Chặn mọi request không khớp trong phạm vi API đã cấu hình, kể cả khi cấu hình sai. Asset và HMR ngoài phạm vi vẫn hoạt động. Không coi MSW là lớp cách ly mạng cho toàn máy.
5. Giới hạn đề xuất cho pilot là 1 MiB mỗi file, 50 rule, 10 phản hồi mỗi rule, 1.000 bản ghi mỗi fixture và delay 0–10.000 ms. Từ beta.6, status nhận thêm `networkError`: request hỏng mà không có mã, dùng lượt và ghi log như một phản hồi. Validate cả lúc tạo, import và load từ storage. Từ chối version lạ, body trên 204, fixture không tồn tại, remove sai ID hoặc sai endpoint. remove chỉ đi với DELETE 204. Có ID thì phải trùng params của rule, để không xóa nhầm dòng khác. Không có ID thì xóa dòng app yêu cầu. add chỉ đi với POST 2xx, update với PUT hoặc PATCH 2xx. File lỗi không làm mất phiên đang chạy.
6. Chỉ lưu dữ liệu giả, không ghi request thật, header, token, cookie hoặc giá trị form. Dòng tạo từ form chỉ nằm trong bộ nhớ của tab, không vào file, log hay bộ nhớ trình duyệt. Log trong panel chỉ gồm alias endpoint, số lượt, mã phản hồi và thời gian. Chỉ render nội dung import dưới dạng text. Bản xuất được xem trước và do người dùng chủ động chia sẻ.

## 3. Lộ trình 13 PR

Giờ FE gồm code, test và tự review. Mỗi PR có hai ticket. Xem phụ thuộc và mã ca trong [CSV cho Backlog](mvp-tasks.csv). POC-01 và POC-02 mở đầu kế hoạch. MCP-01 đến MCP-06 thay thế USP-13 và USP-14 của bản cũ. Từ PR 01 chạy lint, typecheck, unit test và build. Từ PR 03 thêm E2E. PR 00 ghi bằng chứng chạy thực tế.

### PR 00 · PoC MCP trước khi xây panel · 10 giờ

- [x] POC-01 · 5h · Dựng demo GET hai preset, bộ đếm độc lập và MCP server stdio với ba tool. Ghép một tab qua WebSocket loopback, giới hạn Origin và mã dùng một lần. Đổi từ 2 dòng về 0 sau khi duyệt, giữ nguyên tab còn lại.
- [ ] POC-02 · 5h · Build demo PoC bằng cờ test riêng, đặt cùng commit lên URL HTTPS test cô lập. Chạy ba lượt trong hướng dẫn PoC bằng tài khoản hiện có. Ghi lệnh chạy, quyền mạng, CSP, số request thật và kết quả từng ca. Chốt tiếp tục, chỉ thử local hoặc dừng. PR 07a chỉ được bắt đầu khi P01–P05 đạt.

**Mốc P · 10 giờ.** Dùng [hướng dẫn PoC](mcp-poc.md) và đính kèm biên bản trong PR. Chỉ tiếp tục theo quyết định đã ghi. Kết quả local không thay thế P05 trên HTTPS.

### PR 01 · Xác minh app và dựng bộ khung · 10 giờ

- [ ] USP-01 · 4h · Dựa vào biên bản PR 00, chốt màn hình thật cùng QC. Kiểm tra fetch từ browser, cache, retry, worker và origin trên app thật. Ghi endpoint đã ẩn thông tin nhạy cảm và quyết định tiếp tục hoặc đổi màn hình. Chưa có app thật thì dùng apps/pilot cho PR 02–07. Ticket vẫn mở và phải xong trước PR 08.
- [x] USP-02 · 6h · Đưa demo PoC vào workspace, tạo package ESM và CI. Bổ sung thao tác xóa vào demo React + Vite. Giữ bộ đếm server độc lập. Build sạch có JS và declarations, demo vẫn chạy khi tắt Playground.

**Phát hiện từ app pilot, 28/12/2026.** `apps/pilot` do team tự viết nên không chứng minh app công ty chạy được. Các điểm cần giữ khi làm PR 02–03:

- API thật bọc danh sách trong `{ items, total }` và có tìm kiếm, phân trang. App khai báo hàm `respond` để dựng body từ fixture. JSON v1 vẫn chỉ chứa mảng. Đã làm.
- Tab có thể đang lọc nên không xác nhận bằng cách đếm số dòng. `refresh` phải bỏ cache cũ và báo lỗi khi app không nhận được phản hồi. Đã làm.
- App có service worker riêng thì Playground dừng và nêu tên worker, không ghi đè. Worker app đăng ký muộn cũng bị chặn và panel báo tên. Nếu tab khác thay worker, tab đang giả lập ngừng gửi request rồi tự tải lại để kiểm tra lại từ đầu. Đã làm.
- App tự gọi lại sẽ dùng mất lượt 500, QC không thấy lỗi. Engine đã ghi từng lượt, USP-07 hiện nhật ký trong panel. Hướng dẫn QC đặt số lượt 500 nhiều hơn số lần app tự gọi lại.
- Mỗi màn hình gọi nhiều API. App khai báo nhiều endpoint và nhiều kịch bản, các endpoint đọc chung một fixture nên xóa ở màn hình này thì mất ở màn hình khác. Đã làm.
- Trong lúc app tải dữ liệu mới, đề xuất ở trạng thái `applying` và không từ chối hay đề xuất chồng được. Màn hình không gọi API đó thì báo `applied_unused` thay vì `applied`, để QC không tưởng công cụ hỏng. Đã làm.
- Panel mở có thể che đúng nút cần bấm trong app. Có nút chuyển panel sang trái hoặc phải, và thu gọn. Kịch bản đang chọn được giữ khi tải lại trang, bộ đếm lượt chạy lại từ đầu. Đã làm.
- Mỗi app có cấu trúc người dùng riêng. Playground chỉ sinh người giả, app khai báo `people` gồm tên fixture và hàm đổi sang cấu trúc của mình. App không khai báo thì phần tạo dữ liệu không hiện. Preset thứ sáu nằm ở `apps/pilot`, vì demo nhỏ không có avatar. Đã làm.
- Sửa kịch bản có sẵn luôn tạo bản nháp mới, không ghi đè. Bấm Áp dụng là lưu vào thư viện của trình duyệt. Đã làm.
- Các tab dùng chung thư viện, nhưng mỗi tab chạy bản riêng của mình nên không lẫn dữ liệu hay lượt. Hai tab cùng sửa một kịch bản, hoặc file nhập trùng mã, thì giữ cả hai bản, trừ khi người dùng chọn thay. Đã làm.
- Bản nháp Backlog chỉ sao chép được khi đã điền đủ các bước, kết quả thực tế và mong đợi. Bản build do app khai báo `build`. Địa chỉ màn hình bỏ phần tìm kiếm. Đã làm.
- Tab khác cài worker lạ thì trình duyệt báo muộn vài mili giây, đủ để lọt request thật. Playground ngừng gửi ngay khi worker đó bắt đầu cài, chờ đổi xong mới tải lại. Đo 40 lần không lọt lần nào. Đã làm.
- MSW cho request đi thẳng khi trang gửi nó đã đóng hoặc tải lại, nên bấm Xóa rồi đóng tab ngay có thể xóa thật. Worker của Playground có thêm lớp chặn cho các tab đang giả lập, file gốc của MSW giữ nguyên. Đo 112 lần đóng tab không lọt lần nào. Đã làm.

Nghiệm thu bằng một lần khởi động sạch và một request tới server giả. Chọn một môi trường pilot sớm, vì QC có thể không chạy được localhost. Nếu cần URL dùng chung, chỉ dùng bản test cô lập có HTTPS và cấu hình riêng, kiểm tra tách biệt với production trước khi triển khai.

### PR 02 · Scenario engine · 10 giờ

- [x] USP-03 · 6h · Viết Zod schema v1 dùng chung cho file và MCP, registry endpoint, kiểm tra giới hạn và thông báo lỗi theo đường dẫn field. Mẫu chuẩn hợp lệ, file có endpoint lạ hoặc 204 kèm body bị từ chối.
- [x] USP-04 · 4h · Viết matcher, bộ đếm theo phiên, cập nhật fixture và reset. Vitest kiểm tra trình tự GET → DELETE 500 → GET → DELETE 204 → GET, hủy request, chạy song song và hết lượt.

Nghiệm thu bằng unit test không cần React. Hai instance cùng chạy không làm thay đổi dữ liệu của nhau.

### PR 03 · Mock trong trình duyệt · 10 giờ

- [x] USP-05 · 6h · Kết nối MSW, chờ worker sẵn sàng, xử lý delay, lỗi, body rỗng và request không khớp. Test server ghi nhận 0 lần chạm API khi bật mock, kể cả khi gửi PUT không đăng ký.
- [x] USP-06 · 4h · Hoàn thành bootstrap, dispose, HMR và phục hồi lỗi worker. Cold start chặn đúng request đầu, worker bị thiếu báo lỗi trước khi mount, tắt từ cấu hình trả lại app bình thường. Chuyển cấu hình build test HTTPS của PoC vào workspace, worker cùng origin, tách khỏi build production.

Nghiệm thu trên Chromium bằng thao tác thật. Dùng bộ đếm server test độc lập để quan sát request thoát ra ngoài. Không dùng page.route để thay thế MSW trong chính bài test của MSW.

### PR 04 · Panel và bản demo đầu tiên · 10 giờ

- [x] USP-07 · 5h · Mount React trong Shadow DOM, nút nổi, badge mock, chọn preset, Chạy lại, thu gọn và nhật ký. Điều khiển bằng bàn phím, đóng trả focus, không đổi CSS hoặc chặn click ngoài panel.
- [x] USP-08 · 5h · Tạo 5 preset gồm bình thường, danh sách rỗng, chậm 3 giây, 403 và 500 rồi 204. Thêm lựa chọn bản UI lỗi và đã sửa chỉ trong demo. Đổi preset khi request đang chờ không làm xuất hiện kết quả cũ.

**Mốc A · 50 giờ.** Demo cho QC với cùng dữ liệu. Hỏi QC có tự chọn được preset và đọc được lần gọi nào lỗi hay không. Nếu chưa, ưu tiên sửa cách chọn và hiển thị trạng thái trước khi mở rộng editor.

### PR 05 · Tạo và chỉnh dữ liệu · 8 giờ

- [x] USP-09 · 4h · Editor cho endpoint đã đăng ký, thứ tự phản hồi, status, delay, body JSON và hành vi hết lượt. Preview lỗi ngay tại field, Apply chỉ chạy khi toàn bộ cấu hình hợp lệ.
- [x] USP-10 · 4h · Generator người dùng với seed, locale, số lượng, tên dài và avatar null theo schema demo. Cố định mốc thời gian khi sinh ngày. Thêm preset thứ sáu cho tên tiếng Nhật dài. Export chứa dữ liệu giả đã tạo và không cần Faker khi import lại.

Nghiệm thu bằng kịch bản 50 user, đúng 10 avatar null và 3 tên dài. Cùng seed và cùng cấu hình cho cùng kết quả trong phiên bản đã khóa.

### PR 06 · Chia sẻ qua Backlog · 10 giờ

- [x] USP-11 · 5h · Dexie cho lưu, đổi tên, nhân bản, xóa và tải lại scenario. Lưu phiên bản schema, xử lý trùng ID và chế độ lưu tạm. Không ghi đè dữ liệu khi import lỗi hoặc hết quota.
- [x] USP-12 · 5h · Export và import JSON, xem trước thay đổi, tạo bản nháp Backlog gồm build, preset, bước thao tác, actual và expected được QC kiểm tra. Hai browser context độc lập chạy cùng file và cùng chuỗi phản hồi. Tắt MCP và thử lại cùng file.

**Mốc B · 68 giờ.** Chạy thử với một QC và một dev. Dev nhận duy nhất file, bản nháp và build phù hợp. Đo thời gian tới lúc thấy bug. Đây là mốc kiểm tra luồng chia sẻ thủ công trước khi mở rộng MCP.

### PR 07a · Đưa MCP vào luồng scenario v1 · 16 giờ

- [ ] MCP-01 · 8h · Tích hợp ba tool PoC với core. Trả alias, schema rút gọn, preset và trạng thái từ tab đã ghép. Không trả URL hay dữ liệu thật. Chỉ bắt đầu khi P01–P05 đạt.
- [ ] MCP-02 · 8h · Hoàn thiện tám tool. Dùng generator local, xác thực v1, xem trước và chờ duyệt. Chỉ báo thành công khi nhận phản hồi của tab. Xuất snapshot gốc trong browser để nhập lại khi tắt AI.

Thử câu “Tạo 50 thành viên, 10 người không có avatar. Xóa ID 42 lần đầu lỗi 500, lần sau thành công.” Kiểm tra fixture có ID 42 trước khi tạo rule. Giữ nguyên bản nháp nếu validation lỗi.

### PR 07b · Bảo vệ phiên và khôi phục kết nối · 12 giờ

- [ ] MCP-03 · 6h · Giới hạn Host, Origin, kích thước lệnh và thời hạn ghép. Kiểm tra phiên, phiên bản bản nháp và quyền tại cả hai đầu. Chặn lệnh phát lại, mã hết hạn, đề xuất đã từ chối và truy cập chéo tab.
- [ ] MCP-04 · 6h · Khi reload, xác nhận lại tab trước khi nhận lệnh. Hủy đề xuất cũ, xử lý timeout và trả trạng thái sau khi đối chiếu với browser. Mất MCP vẫn giữ mock và panel thủ công.

Khởi động hai tab và hai client lần lượt. Khi có tranh chấp, yêu cầu ghép lại rõ ràng. Không tự chuyển sang tab khác hay tự phát lại lệnh ghi.

### PR 07c · Phân phối MCP cho QC và dev · 8 giờ

- [ ] MCP-05 · 4h · Tạo extension .mcpb nội bộ và cấu hình .mcp.json mẫu trỏ cùng bản server. Hướng dẫn xác minh phiên bản, cài, cập nhật và gỡ trên máy sạch. Không lưu key AI hay mã ghép.
- [ ] MCP-06 · 4h · Deploy build test từ cấu hình ở USP-06 lên URL HTTPS. QC cài extension, ghép tab trên HTTPS và duyệt scenario bằng tiếng Việt. Dev kiểm tra cùng tool trên Claude Code. Thử ngắt, gỡ và dùng panel thủ công. Lưu bằng chứng đã lọc.

**Mốc C · 104 giờ.** Cả hai client chạy cùng phiên bản tool. Đo số bước cài đặt của QC và thời gian tới lần đổi mock đầu tiên.

### PR 08 · Cài đặt như một package thật · 8 giờ

- [ ] USP-15 · 4h · CLI init hỗ trợ Vite, có dry run, in hướng dẫn bootstrap, không ghi đè config. Chạy hai lần không nhân đôi. Dùng worker khớp phiên bản MSW và serve qua dev middleware khi chạy local. Với build test HTTPS, chỉ xuất worker khi bật cờ test. Không chép cố định vào public.
- [ ] USP-16 · 4h · Đóng gói bằng pnpm pack, cài tarball vào consumer sạch, kiểm tra exports, types, React peer, worker, cold start và cleanup. Viết riêng hướng dẫn tích hợp cho app pilot đã chọn ở PR 01.

Nghiệm thu bằng cài đặt từ tarball mà không dựa vào alias workspace. Phần đóng gói và app sạch đã làm sớm ngày 28/12/2026, còn hướng dẫn cho app thật. Nếu Next là app pilot, thử client boundary từ PR 01 và ghi rõ route, bundler, giới hạn. Chưa xác nhận Next nếu chỉ test app Vite.

### PR 09 · Kiểm thử hồi quy và production · 8 giờ

- [ ] USP-17 · 4h · Chạy Playwright và kiểm thử giao thức với client giả lập. Tách bằng chứng các lượt thủ công trên Claude và máy QC khỏi CI. Lưu kết quả theo từng ca với dữ liệu giả.
- [ ] USP-18 · 4h · Build và phục vụ app production. Kiểm tra output, source maps nếu có, worker, bridge, kết nối loopback, mã MCP/Node, network và DOM. Đo dung lượng build trước/sau, thời gian khởi động dev và hành vi khi storage lỗi. CI fail nếu artifact Playground lọt vào bản phát hành.

Có gói cài thử kèm bằng chứng về phạm vi đã test. Kiểm tra cả chuyển từ dev sang bản không bật mock trên cùng origin thử nghiệm để tránh ảnh hưởng từ worker cũ.

### PR 10 · Pilot và bàn giao · 8 giờ

- [ ] USP-19 · 4h · QC tạo kịch bản bằng Claude Desktop. Dev mở cùng build, nhập file khi đã ngắt MCP và tái hiện lỗi. Đo thời gian setup, tạo kịch bản so với nhập tay, tái hiện và số lần hỏi lại. Ghi giới hạn.
- [ ] USP-20 · 4h · Sửa vướng mắc nhỏ, viết quickstart cho dev, hướng dẫn QC, troubleshooting và cách gỡ. Tổng kết tiêu chí đạt, chưa đạt, blocker và đề xuất tiếp tục hay thu hẹp. Bàn giao tarball và .mcpb nội bộ, chưa publish npm.

**Mốc D · 128 giờ.** Nếu có lỗi làm request thật thoát ra ngoài hoặc làm thay đổi app khi tắt, dừng mở rộng pilot, ưu tiên sửa và chạy lại ma trận liên quan. Không gộp blocker lớn vào 4 giờ hoàn thiện tài liệu.

## 4. Ma trận kiểm thử tối thiểu

Tổng cộng 25 ca. Chạy [P01–P05 trong PR 00](mcp-poc.md) trước. Sau đó kiểm tra 15 ca lõi và 5 ca MCP bên dưới. Lặp P01–P05 với bộ cài ở PR 07c. T14 kiểm tra theo ba bước: phần schema ở USP-03, phần import ở USP-12, đủ cả ca ở MCP-02. Chỉ đánh dấu đạt sau MCP-02.

| ID | Thao tác | Kết quả quan sát được |
|---|---|---|
| T01 | Khởi động với preset trống và cache sạch | Request đầu tiên trả danh sách rỗng, server test nhận 0 request API |
| T02 | Chọn chậm 3 giây rồi chuyển sang bình thường | Không còn loading sau khi chuyển, dữ liệu cũ không xuất hiện lại |
| T03 | DELETE 403 | UI báo không đủ quyền, GET vẫn có ID 42 |
| T04 | DELETE 500 rồi 204, tải lại danh sách sau mỗi lần | Trước 204 còn 2 người, sau 204 còn 1. Lần xóa thứ ba bị chặn |
| T05 | Chạy lại 5 lần và nhập sang browser context mới | Mỗi lần bắt đầu từ 2 người và phản hồi xóa đầu là 500 |
| T06 | Gửi PUT chưa khai báo và GET sai path trong API scope | Hiện lỗi mock có mã. Server thật không nhận request |
| T07 | Nhập JSON lỗi, quá lớn, ID trùng, HTML trong tên | Báo lỗi phù hợp hoặc hiển thị tên dạng text. Không mất phiên đang dùng |
| T08 | Khóa IndexedDB và thử export | Có thông báo đang dùng RAM và tải được file |
| T09 | Hai tab chạy preset khác nhau, refresh và HMR | Không lẫn lượt, không xuất hiện 2 panel hoặc nhân đôi listener |
| T10 | Tab, Enter và Escape trong panel. Kiểm tra chiều rộng 360 px | Focus đúng, thao tác được, panel không che toàn bộ app khi thu gọn |
| T11 | Worker bị thiếu, app khác đã có worker, hoặc user tắt Playground | Lỗi thiết lập dừng app test có giải thích. Khi tắt, app không phụ thuộc worker |
| T12 | Build production từ consumer cài tarball, mở route thật | Không worker, panel, fixture, bridge, mã MCP hoặc kết nối loopback. Hành vi giống baseline |
| T13 | Hai DELETE đồng thời, hủy một lượt đang delay | Thứ tự cấp lượt ổn định. Lượt hủy không làm thay đổi fixture |
| T14 | Nạp bản nháp MCP hợp lệ rồi thử endpoint lạ, URL tùy ý và thiếu fixture qua MCP và import | Cùng lỗi theo field. Không chạy bản lỗi, không đổi phiên. Có thể import hợp lệ khi tắt MCP |
| T15 | Chạy file trên UI demo trước và sau sửa | Phiên bản lỗi mất dòng ở 500, phiên bản sửa chỉ mất dòng ở 204 |
| M01 | Hỏi schema và sinh 50 user với 10 avatar null, 3 tên dài | Chỉ nhận alias, schema cho phép, ID giả và số liệu đúng. Xuất và nhập lại giữ dữ liệu gốc |
| M02 | Tạo kịch bản 500 rồi 204. Từ chối, sửa và duyệt. Gửi lại lệnh cũ | Trước duyệt không đổi UI. Chỉ áp dụng một lần đúng bản đã duyệt. Log chỉ có metadata mock |
| M03 | Thử mã hết hạn, Origin sai, tab khác, hai client cùng cổng | Chặn kết nối sai, báo cổng bận, không tráo phiên hoặc lộ dữ liệu |
| M04 | Ngắt lúc chờ duyệt, reload rồi ghép lại. Tắt AI, reset và export | Không áp dụng lệnh cũ hoặc gọi API thật. Panel vẫn hoạt động, trạng thái sau ghép khớp browser |
| M05 | Cài .mcpb trên máy QC, thử HTTPS rồi gỡ. Dev thử Claude Code rồi ngắt MCP và import file | Dùng được cùng tool. Gỡ sạch kết nối. JSON v1 tái hiện 500 rồi 204 mà không cần MCP |

### Quy trình test dành cho QC

1. Mở bản test, xác nhận badge mock và ghi build. Ghép tab với Claude Desktop, yêu cầu xóa ID 42 lỗi 500 rồi thành công 204. Xem trước và duyệt. Lặp lại bằng preset thủ công để so sánh.
2. Mở danh sách thành viên. Bấm Xóa ở dòng Lan Hương. Ghi actual và kiểm tra nhật ký trả 500.
3. Bấm Thử lại. Xác nhận 204, refresh dữ liệu trong app và kiểm tra chỉ còn Minh Anh.
4. Export JSON gốc, xem trước bản nháp, bổ sung kết quả mong đợi đã thống nhất. Đính kèm trong Backlog của team.
5. Dev ngắt MCP, mở cùng build với browser profile sạch, import, bấm Apply rồi lặp lại bước 2–3. Sau khi sửa, giữ nguyên file để kiểm tra lại.

### Công cụ và lệnh dự kiến

Các script sẽ được tạo trong quá trình triển khai. Đây chưa phải kết quả kiểm thử.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm test:example
pnpm test:production
```

CI chạy toàn bộ kiểm tra trên Chrome, và chạy E2E trên cả Firefox và WebKit (nhân của Safari). Không dùng duy nhất kết quả unit test làm bằng chứng tích hợp.

## 5. Lịch dự kiến và quyết định sau pilot

| Mốc | PR | Giờ FE dự kiến | Giờ cộng dồn | Kết quả |
|---|---|---|---|---|
| P | 00 | 10 | 10 | Biên bản PoC local và HTTPS, quyết định phạm vi |
| A | 01–04 | 40 | 50 | Demo mock với panel thủ công |
| B | 05–06 | 18 | 68 | QC và dev chia sẻ JSON |
| C | 07a–07c | 36 | 104 | Tám tool, quản lý phiên và extension |
| D | 08–10 | 24 | 128 | Đóng gói, kiểm thử production, pilot và bàn giao |

**Ước tính 118–138 giờ FE** cho hướng đầy đủ. CSV dùng điểm giữa 128 giờ, gồm PoC 8–12 giờ, lõi 40 giờ, chia sẻ 18 giờ, bộ tool 12–18 giờ, quản lý phiên 10–16 giờ, extension 6–10 giờ và 24 giờ đóng gói, kiểm thử, pilot. Tương đương khoảng 4–5 tuần nếu dành 30 giờ tập trung mỗi tuần. Chưa tính dự phòng, thời gian chờ quyền IT, hạ tầng remote hoặc adapter server. Ước tính lại sau PR 00.

Dành riêng một buổi với QC ngay ở PoC, sau đó một buổi với QC và một dev để đo thời gian tạo kịch bản, tái hiện lỗi và số lần phải hỏi lại. So sánh với preset và import thủ công. Dừng mở rộng nếu có request thật, ảnh hưởng production hoặc thao tác nhầm tab.

**Khi thu hẹp về local**, giữ luồng thủ công PR 01–06, kiểm thử production và pilot giới hạn nếu đã có quyết định cho phép. Hoãn PR 07a–07c. Còn khoảng 92 giờ gồm PoC. Đổi phụ thuộc và phạm vi mốc D theo bảng dưới. Không đánh dấu hoàn thành ca HTTPS hay MCP chưa chạy.

| Ticket | Phụ thuộc khi chỉ làm local | Phạm vi |
|---|---|---|
| USP-16 | USP-12, USP-15 | Giữ nguyên, bỏ phần MCP |
| USP-17 | USP-16 | T01–T13, T15 và T14 phần schema, import. Bỏ M01–M05 |
| USP-18 | USP-16 | Giữ nguyên |
| USP-19 | USP-17, USP-18 | QC tạo kịch bản bằng panel trên localhost. Kiểm tra T05, bỏ M05 |
| USP-20 | USP-19 | Chỉ bàn giao tarball, bỏ .mcpb |

Sau pilot, cân nhắc Google Antigravity, Playwright MCP hoặc kho chia sẻ theo nhu cầu đã đo. Nếu cần remote MCP, đánh giá riêng xác thực, phân quyền và cô lập phiên trước khi triển khai.

## 6. Tham chiếu cho các quyết định tích hợp

- Chờ worker trước khi import app theo [hướng dẫn browser của MSW](https://mswjs.io/guides/integrations/browser).
- Tách worker khỏi thư mục public dùng chung vì [Vite sao chép tài nguyên public sang dist](https://vite.dev/guide/assets.html#the-public-directory).
- Xác định vị trí fetch trong [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).
- Tách cơ chế đo request khỏi MSW theo [giới hạn service worker trong Playwright](https://playwright.dev/docs/network#missing-network-events-and-service-workers).
- Khi cần sinh lại dữ liệu, xem [seed và mốc thời gian trong Faker](https://fakerjs.dev/guide/usage.html#reproducible-results).
