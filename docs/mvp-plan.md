# UI State Playground — Kế hoạch MVP

Bản đề xuất ngày 25/12/2026 · 1 frontend developer chính · QC tham gia nghiệm thu · mục tiêu pilot nội bộ.

[Danh sách công việc cho Backlog](./mvp-tasks.csv) · [Kịch bản mẫu](./delete-retry.v1.json)

## 1. Thế nào là thành công?

QC mở màn hình thành viên, chọn “Xóa thất bại lần đầu”, phát hiện một dòng biến mất dù API trả lỗi. QC đính kèm JSON cùng các bước thao tác vào Backlog. Trên trình duyệt sạch, dev nhập file, bấm Xóa rồi Thử lại và nhận đúng 500 rồi 204. Cùng kịch bản chạy được trước và sau khi sửa UI. Không cần chỉnh DB, gọi Claude hoặc khởi động backend riêng để chạy lại.

**Điểm quyết định đầu tiên.** Trong buổi đầu, chọn một màn hình thật và xem request danh sách, xóa, tải lại phát sinh ở đâu. Giả định pilot dùng REST JSON từ trình duyệt, một API origin, không có service worker khác kiểm soát cùng scope. Nếu app chính là Next.js, ưu tiên xác minh luồng client trên Next ngay. Nếu phần cần test chỉ chạy trong Server Component hoặc Server Action, chọn màn hình client khác hoặc ước tính lại adapter server trước khi đầu tư panel. Demo Vite riêng chưa chứng minh app thật được hỗ trợ.

### Tiêu chí nghiệm thu đề xuất

- [ ] Một QC tạo hoặc chỉnh kịch bản, export rồi chuyển cho dev. Dev import trên profile sạch và tái hiện được trong 3 phút kể từ khi nhận file và hướng dẫn. Đo thực tế trong pilot.
- [ ] Trên cùng build, 5 lần khởi động lại kịch bản cho cùng thứ tự status, body và state sau retry. Thời gian mạng có dung sai.
- [ ] Từ lúc bật chế độ mock đến lúc thoát, số request thật tới API trong phạm vi mô phỏng bằng 0, kể cả request đầu tiên và khi handler lỗi.
- [ ] Một ứng dụng sạch cài được tarball, chạy hướng dẫn và mở panel. Kiểm tra riêng app thật của team.
- [ ] Bản production của ứng dụng thử nghiệm không có panel, worker, fixture, mã khởi động hay request của Playground.
- [ ] Một prompt tiếng Việt tạo được JSON hợp lệ qua Claude do người dùng chủ động sử dụng. Nếu Claude không khả dụng, tất cả thao tác tạo thủ công, chạy và chia sẻ vẫn hoạt động.

### Phạm vi

| Có trong MVP | Để sau pilot |
|---|---|
| Một package ESM, React, browser MSW, demo Vite, thử tích hợp một app của team | Hỗ trợ toàn diện Next.js SSR, PWA, Vue, plugin SDK |
| REST GET và DELETE, path có tham số, status, delay, chuỗi phản hồi, dữ liệu mẫu | GraphQL, WebSocket, upload, giả lập mạng cấp hệ điều hành |
| Chọn preset, sửa cấu hình, lưu cục bộ, import/export JSON, ghi chú Backlog | Shared link tùy ý, backend, tài khoản, tự đăng Backlog |
| Prompt mẫu và kiểm tra JSON do Claude tạo, không dùng API key trong app | Claude API trực tiếp, MCP, Orval, tự khám phá mọi endpoint |
| Playwright kiểm thử chính package và ứng dụng mẫu | Ghi và phát lại chuột/phím, tự sinh bài test |

File chỉ tái tạo điều kiện mạng và dữ liệu giả. Cần ghi lại các bước thao tác, phiên bản app và điều kiện ngoài package. Dùng tài khoản test và môi trường cô lập. Không dùng mock quyền để kết luận backend đã kiểm tra quyền đúng.

## 2. Thiết kế tối thiểu

Dùng một pnpm workspace với **một package có thể đóng gói**. Tên tạm `@team/playground` chỉ dùng trong kế hoạch. Chưa chọn tên npm hoặc phát hành.

```text
apps/demo-react/                    Màn hình thành viên, server đếm request thật
packages/playground/
  src/core/                         Zod schema, matcher, bộ đếm và chuyển trạng thái
  src/browser/                      MSW, lifecycle, phạm vi API
  src/react/                        Panel, Shadow DOM, style, keyboard
  src/fixtures/                     Dữ liệu tổng hợp, generator, preset
  src/storage/                      IndexedDB, import/export và bản nháp
  src/cli/                          init, tài nguyên worker cho dev
  src/index.ts                      API khởi động
scenarios/                          JSON kiểm thử có version
tests/e2e/                          Playwright trên trình duyệt
tests/consumer/                     App sạch cài tarball
```

- TypeScript strict, tsdown, pnpm, Biome, Vitest và Playwright. Khóa phiên bản sau khi thử cài với React và Node của team. React và ReactDOM là peer dependencies của phần giao diện. Không bundle thêm React.
- Core nhận cấu hình và request đã chuẩn hóa, trả quyết định mock hoặc chặn. Không đọc DOM, không dùng singleton. Dùng Zustand vanilla cho trạng thái phiên và panel. Mỗi phiên có bộ đếm độc lập.
- React mount bằng root riêng trong Shadow DOM, inject CSS đã build vào root. Chỉ dùng một số icon Lucide nếu cần. Không kế thừa theme app ngoài các biến có chủ đích.
- Faker chỉ nạp khi tạo dữ liệu. Lưu snapshot dữ liệu giả khi export để tái hiện chính xác. Dexie cho thư viện scenario trên từng trình duyệt. Khi IndexedDB lỗi, cho phép chạy trong RAM và tải file, hiển thị rõ chưa lưu.
- CLI chỉ hỗ trợ init dev assets và ví dụ tích hợp. Dùng README trong repo, hoãn website docs và tự động phát hành. Không thêm server NestJS hoặc PostgreSQL cho pilot.

### Hợp đồng tích hợp dự kiến

App sở hữu danh sách endpoint, đường dẫn, origin và cách refresh. Package sở hữu vòng đời worker, panel và scenario. File người dùng import chỉ được tham chiếu endpoint đã đăng ký. API dưới đây dùng để review thiết kế.

```ts
// Vite demo. Đây là file bootstrap đứng trước cả module gọi API.
if (import.meta.env.DEV && import.meta.env.VITE_PLAYGROUND === '1') {
  const { startPlayground } = await import('@team/playground')
  const { config } = await import('./playground.config')
  const session = await startPlayground(config)
  import.meta.hot?.dispose(() => session.dispose())
}
await import('./mount-app')
```

- `config` khai báo API origin, prefix `/api/`, endpoint `users.list = GET /api/users` và `users.delete = DELETE /api/users/:id`, preset mặc định và hook refresh nếu cần. Serve worker ở root của dev origin. Chỉ bật trên origin dành cho test.
- Khi bật, xác thực cấu hình, nạp scenario, chờ worker sẵn sàng rồi mới import app. Nếu worker thiếu hoặc có xung đột, hiển thị lỗi có hướng dẫn và dừng bootstrap app test. Không tự rơi về API thật. Khi tắt từ cấu hình, app chạy bình thường.
- Khi đổi scenario hoặc chạy lại, hủy tác vụ đang chờ của phiên cũ, đặt lại dữ liệu, bộ đếm và cache của app. Mặc định tải lại trang với ID bản nháp lưu cục bộ, hỗ trợ hook của host thay thế khi đã kiểm thử. Không để response cũ ghi đè response mới.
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

1. Registry của app ánh xạ endpoint sang method, origin và path. So khớp path theo segment, params so sánh chuỗi chính xác. Trong pilot bỏ qua query cho list. Không cho hai rule trùng hoặc chồng lấn. Từ chối endpoint lạ, origin tùy ý, code, regex do người dùng nhập và field ngoài schema.
2. Mỗi rule có con trỏ riêng cho một phiên. Cấp số lượt ngay khi request khớp, trước khi chờ delay. Request bị hủy vẫn tiêu thụ lượt nhưng không áp dụng thay đổi dữ liệu. Request tới endpoint khác không làm nhảy lượt. Báo rõ khi thư viện host tự retry.
3. Khi bắt đầu phiên, tạo bản sao fixture. GET trả snapshot hiện tại. Chỉ sau DELETE 204 hoàn tất mới xóa ID khỏi bản sao. Response 204 có body rỗng. GET tiếp theo trả danh sách mới. Export lấy bản gốc, không lấy danh sách đã xóa hoặc vị trí bộ đếm.
4. Hết lượt thì lặp phản hồi cuối nếu chọn repeatLast hoặc trả lỗi mock có mã rõ nếu chọn block. Chặn mọi request không khớp trong phạm vi API đã cấu hình, kể cả khi cấu hình sai. Asset và HMR ngoài phạm vi vẫn hoạt động. Không coi MSW là lớp cách ly mạng cho toàn máy.
5. Giới hạn đề xuất cho pilot là 1 MiB mỗi file, 50 rule, 10 phản hồi mỗi rule, 1.000 bản ghi mỗi fixture và delay 0–10.000 ms. Validate cả lúc tạo, import và load từ storage. Từ chối version lạ, body trên 204, fixture không tồn tại, remove sai ID hoặc sai endpoint. File lỗi không làm mất phiên đang chạy.
6. Chỉ lưu dữ liệu giả, không ghi request thật, header, token, cookie hoặc giá trị form. Log trong panel chỉ gồm alias endpoint, số lượt, mã phản hồi và thời gian. Chỉ render nội dung import dưới dạng text. Bản xuất được xem trước và do người dùng chủ động chia sẻ.

## 3. Lộ trình 10 PR

Đơn vị là giờ làm việc tập trung của một FE, bao gồm code, test và tự review. Mỗi dòng công việc có thể chuyển thành một issue. Mã phụ thuộc nằm trong file CSV. Tất cả PR thay đổi code chạy lint, typecheck, unit test và build. Từ PR 03 thêm E2E liên quan.

### PR 01 · Xác minh app và dựng bộ khung · 10 giờ

- [ ] USP-01 · 4h · Khảo sát một màn hình thật với QC. Xác định luồng fetch, cache, retry, worker, API origin và môi trường QC truy cập được. Ghi lại endpoint thật đã ẩn thông tin nhạy cảm, kịch bản cần test và quyết định tiếp tục hoặc đổi màn hình.
- [ ] USP-02 · 6h · Tạo workspace, package ESM, demo React + Vite và CI cơ bản. Dựng danh sách 2 user, thao tác xóa và server test đếm request. Build sạch tạo được JS và declarations, demo có thể chạy khi không có Playground.

Nghiệm thu bằng một lần khởi động sạch và một request tới server giả. Chọn một môi trường pilot sớm, vì QC có thể không chạy được localhost. Nếu cần URL dùng chung, chỉ dùng bản test cô lập có HTTPS và cấu hình riêng, kiểm tra tách biệt với production trước khi triển khai.

### PR 02 · Scenario engine · 10 giờ

- [ ] USP-03 · 6h · Viết Zod schema v1, registry endpoint, kiểm tra giới hạn và thông báo lỗi theo đường dẫn field. Mẫu chuẩn hợp lệ, file có endpoint lạ hoặc 204 kèm body bị từ chối.
- [ ] USP-04 · 4h · Viết matcher, bộ đếm theo phiên, cập nhật fixture và reset. Vitest kiểm tra trình tự GET → DELETE 500 → GET → DELETE 204 → GET, hủy request, chạy song song và hết lượt.

Nghiệm thu bằng unit test không cần React. Hai instance cùng chạy không làm thay đổi dữ liệu của nhau.

### PR 03 · Mock trong trình duyệt · 10 giờ

- [ ] USP-05 · 6h · Kết nối MSW, chờ worker sẵn sàng, xử lý delay, lỗi, body rỗng và request không khớp. Test server ghi nhận 0 lần chạm API khi bật mock, kể cả khi gửi PUT không đăng ký.
- [ ] USP-06 · 4h · Hoàn thành bootstrap, dispose, HMR và phục hồi lỗi worker. Cold start chặn đúng request đầu, worker bị thiếu báo lỗi trước khi mount, tắt từ cấu hình trả lại app bình thường.

Nghiệm thu trên Chromium bằng thao tác thật. Dùng bộ đếm server test độc lập để quan sát request thoát ra ngoài. Không dùng page.route để thay thế MSW trong chính bài test của MSW.

### PR 04 · Panel và bản demo đầu tiên · 10 giờ

- [ ] USP-07 · 5h · Mount React trong Shadow DOM, nút nổi, badge mock, chọn preset, Chạy lại, thu gọn và nhật ký. Điều khiển bằng bàn phím, đóng trả focus, không đổi CSS hoặc chặn click ngoài panel.
- [ ] USP-08 · 5h · Tạo 5 preset gồm bình thường, danh sách rỗng, chậm 3 giây, 403 và 500 rồi 204. Thêm lựa chọn bản UI lỗi và đã sửa chỉ trong demo. Đổi preset khi request đang chờ không làm xuất hiện kết quả cũ.

**Mốc A · 40 giờ.** Demo cho QC với cùng dữ liệu. Hỏi QC có tự chọn được preset và đọc được lần gọi nào lỗi hay không. Nếu chưa, ưu tiên sửa cách chọn và hiển thị trạng thái trước khi mở rộng editor.

### PR 05 · Tạo và chỉnh dữ liệu · 8 giờ

- [ ] USP-09 · 4h · Editor cho endpoint đã đăng ký, thứ tự phản hồi, status, delay, body JSON và hành vi hết lượt. Preview lỗi ngay tại field, Apply chỉ chạy khi toàn bộ cấu hình hợp lệ.
- [ ] USP-10 · 4h · Generator người dùng với seed, locale, số lượng, tên dài và avatar null theo schema demo. Cố định mốc thời gian khi sinh ngày. Thêm preset thứ sáu cho tên tiếng Nhật dài. Export chứa dữ liệu giả đã tạo và không cần Faker khi import lại.

Nghiệm thu bằng kịch bản 50 user, đúng 10 avatar null và 3 tên dài. Cùng seed và cùng cấu hình cho cùng kết quả trong phiên bản đã khóa.

### PR 06 · Chia sẻ qua Backlog · 10 giờ

- [ ] USP-11 · 5h · Dexie cho lưu, đổi tên, nhân bản, xóa và tải lại scenario. Lưu phiên bản schema, xử lý trùng ID và chế độ lưu tạm. Không ghi đè dữ liệu khi import lỗi hoặc hết quota.
- [ ] USP-12 · 5h · Export và import JSON, xem trước thay đổi, tạo bản nháp Backlog gồm build, preset, bước thao tác, actual và expected được QC kiểm tra. Hai browser context độc lập chạy cùng file và cùng chuỗi phản hồi.

**Mốc B · 58 giờ.** Chạy thử với một QC và một dev. Dev nhận duy nhất file, bản nháp và build phù hợp. Đo thời gian tới lúc thấy bug. Nếu dừng ở đây, team đã có bản pilot chia sẻ được.

### PR 07 · Claude hỗ trợ tạo scenario · 8 giờ

- [ ] USP-13 · 4h · Tạo nút sao chép prompt gồm yêu cầu người dùng, danh sách alias được phép, schema rút gọn và một mẫu tổng hợp. Xem trước nội dung, không dùng request thật, không tự gửi tới nhà cung cấp.
- [ ] USP-14 · 4h · Dán JSON Claude trả về vào cùng luồng import, xem trước, báo lỗi và cho sửa rồi mới Apply. Test một mẫu hợp lệ, mẫu sai fixture và mẫu có URL lạ. Ghi riêng kết quả thử trên Claude thực tế nếu có quyền dùng.

Prompt mẫu để QC thử sau khi sao chép hợp đồng v1 từ panel:

> Tạo một scenario JSON v1 cho màn hình users. Có 2 người, ID 7 và 42. Khi xóa ID 42, lần đầu chờ 300 ms rồi trả 500, lần sau trả 204 và xóa khỏi fixture. Chỉ dùng alias và thuộc tính trong mẫu. Chỉ trả về JSON.

Giá trị cần đo là QC có tạo được một biến thể mới nhanh hơn thao tác thủ công hay không. Chỉ cân nhắc API trực tiếp sau khi đã đo.

### PR 08 · Cài đặt như một package thật · 8 giờ

- [ ] USP-15 · 4h · CLI init hỗ trợ Vite, có dry run, in hướng dẫn bootstrap, không ghi đè config. Chạy hai lần không nhân đôi. Dùng worker khớp phiên bản MSW và chỉ serve qua dev middleware, không chép cố định vào public.
- [ ] USP-16 · 4h · Đóng gói bằng pnpm pack, cài tarball vào consumer sạch, kiểm tra exports, types, React peer, worker, cold start và cleanup. Viết riêng hướng dẫn tích hợp cho app pilot đã chọn ở PR 01.

Nghiệm thu bằng cài đặt từ tarball mà không dựa vào alias workspace. Nếu Next là app pilot, thử client boundary từ PR 01 và ghi rõ route, bundler, giới hạn. Chưa xác nhận Next nếu chỉ test app Vite.

### PR 09 · Kiểm thử hồi quy và production · 8 giờ

- [ ] USP-17 · 4h · Chạy ma trận Playwright bên dưới, thêm kiểm tra đổi scenario liên tục, hai tab, dữ liệu hỏng và reset. CI lưu kết quả pass/fail, chỉ dùng tài khoản và dữ liệu giả.
- [ ] USP-18 · 4h · Build và phục vụ app production. Kiểm tra output, source maps nếu có, worker, network và DOM. Đo dung lượng build trước/sau, thời gian khởi động dev và hành vi khi storage lỗi. CI fail nếu artifact Playground lọt vào bản phát hành.

Mốc C · 82 giờ. Có gói cài thử kèm bằng chứng về phạm vi đã test. Kiểm tra cả chuyển từ dev sang bản không bật mock trên cùng origin thử nghiệm để tránh ảnh hưởng từ worker cũ.

### PR 10 · Pilot và bàn giao · 8 giờ

- [ ] USP-19 · 4h · Cùng một QC và một dev chạy kịch bản Backlog trên app thật trong môi trường test. Đo thời gian setup, tái hiện, số lần hỏi lại, lỗi vướng và khác biệt so với cách làm hiện tại. Ghi số liệu thực và giới hạn.
- [ ] USP-20 · 4h · Sửa vướng mắc nhỏ, viết quickstart cho dev, hướng dẫn QC, troubleshooting và cách gỡ. Tổng kết tiêu chí đạt, chưa đạt, blocker và đề xuất tiếp tục hay thu hẹp. Tạo tarball nội bộ, chưa publish npm.

Mốc D · 90 giờ. Nếu có lỗi làm request thật thoát ra ngoài hoặc làm thay đổi app khi tắt, dừng mở rộng pilot, ưu tiên sửa và chạy lại ma trận liên quan. Không gộp blocker lớn vào 4 giờ hoàn thiện tài liệu.

## 4. Ma trận kiểm thử tối thiểu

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
| T12 | Build production từ consumer cài tarball, mở route thật | Không worker, panel, fixture hay mã runtime của package. Hành vi giống baseline |
| T13 | Hai DELETE đồng thời, hủy một lượt đang delay | Thứ tự cấp lượt ổn định. Lượt hủy không làm thay đổi fixture |
| T14 | Import biến thể Claude tạo và một biến thể sai schema | Preview trước Apply, lỗi chỉ đúng field, không tự gọi dịch vụ ngoài |
| T15 | Chạy file trên UI demo trước và sau sửa | Phiên bản lỗi mất dòng ở 500, phiên bản sửa chỉ mất dòng ở 204 |

### Quy trình test dành cho QC

1. Mở bản test, xác nhận badge mock, ghi lại build và chọn preset xóa lỗi rồi thành công.
2. Mở danh sách thành viên. Bấm Xóa ở dòng Lan Hương. Ghi actual và kiểm tra nhật ký trả 500.
3. Bấm Thử lại. Xác nhận 204, refresh dữ liệu trong app và kiểm tra chỉ còn Minh Anh.
4. Export JSON gốc, xem trước bản nháp, bổ sung kết quả mong đợi đã thống nhất. Đính kèm trong Backlog của team.
5. Dev mở cùng build với browser profile sạch, import, bấm Apply rồi lặp lại bước 2–3. Sau khi sửa, giữ nguyên file để kiểm tra lại.

### Công cụ và lệnh dự kiến

Các script sẽ được tạo trong quá trình triển khai. Đây chưa phải kết quả kiểm thử.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm test:consumer
pnpm test:production
```

CI chạy Chromium làm chuẩn cho pilot. Nếu team dùng trình duyệt khác, thêm smoke test trên trình duyệt đó trước khi tuyên bố hỗ trợ. Không dùng duy nhất kết quả unit test làm bằng chứng tích hợp.

## 5. Lịch dự kiến và quyết định sau pilot

| Mốc | PR | Giờ tăng thêm | Giờ cộng dồn | Kết quả |
|---|---|---:|---:|---|
| A | 01–04 | 40 | 40 | Demo mock hoạt động |
| B | 05–06 | 18 | 58 | QC và dev trao đổi file |
| C | 07–09 | 24 | 82 | Luồng Claude tùy chọn và tarball đã test |
| D | 10 | 8 | 90 | Thử với team, quyết định bước tiếp |

Kế hoạch cơ sở là 90 giờ FE. Dự phòng 20% tương đương 18 giờ cho rủi ro tích hợp, tổng 108 giờ. Khoảng 3–4 tuần nếu dành 30 giờ tập trung mỗi tuần hoặc 9–11 tuần với 10 giờ mỗi tuần. Dự trù riêng hai buổi 30 phút với QC, một buổi 30 phút với dev khác. Chưa tính thời gian chờ quyền truy cập môi trường hoặc phát triển adapter server.

**Nếu cần cắt phạm vi**, giữ PR 01–06, kiểm tra production và một lần pilot thủ công trước khi cho team dùng. Hoãn CLI, tích hợp Claude trong panel và tính năng generator nâng cao. Vẫn có thể dùng prompt bên ngoài và import JSON.

**Sau pilot**, xếp ưu tiên theo vấn đề đo được. Nếu nhập tay nhiều endpoint tốn thời gian, thử Orval. Nếu QC thường xuyên đính kèm file nhầm phiên bản, cân nhắc kho chia sẻ. Nếu phần lớn lỗi xảy ra trên server, đánh giá adapter Next riêng. Nếu prompt mẫu ít được dùng, hoãn tích hợp API trả phí.

## 6. Tham chiếu cho các quyết định tích hợp

- Chờ worker trước khi import app theo [hướng dẫn browser của MSW](https://mswjs.io/guides/integrations/browser).
- Tách worker khỏi thư mục public dùng chung vì [Vite sao chép tài nguyên public sang dist](https://vite.dev/guide/assets.html#the-public-directory).
- Xác định vị trí fetch trong [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components).
- Tách cơ chế đo request khỏi MSW theo [giới hạn service worker trong Playwright](https://playwright.dev/docs/network#missing-network-events-and-service-workers).
- Khi cần sinh lại dữ liệu, xem [seed và mốc thời gian trong Faker](https://fakerjs.dev/guide/usage.html#reproducible-results).
