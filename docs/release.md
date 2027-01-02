# Đóng gói và phát hành

Hai package được phát hành: `@ui-state-playground/core` (cài vào app) và `@ui-state-playground/mcp` (chạy với Claude). `@ui-state-playground/contracts` chỉ dùng trong repo, đã gộp sẵn vào hai package kia.

## Website

Mã nguồn ở `apps/site`. `pnpm site` mở bản sửa tới đâu thấy tới đó, `pnpm test:site` kiểm tra bản đã build. Merge vào `master` thì workflow **Pages** tự đưa lên https://sonht113.github.io/ui-state-playground/. Lần đầu phải bật **Settings → Pages → Source: GitHub Actions**.

Website mô tả code trên `master`, nên phát hành package lên npm cùng đợt.

## Thử bản đóng gói, không phát hành gì

```sh
pnpm install
pnpm example        # đóng gói, cài vào example/ rồi mở http://localhost:5175
```

`example/` là một project riêng, mặc định cài bản beta trên npm. Lệnh trên thay bằng file vừa đóng gói trong `dist-packages/`, không sửa `example/package.json`. Sửa code package xong thì chạy lại. Muốn quay về bản trên npm: xóa `example/node_modules` rồi chạy `npm install` trong `example/`.

Muốn ghép với Claude, đổi khai báo MCP server sang `example/node_modules/@ui-state-playground/mcp/dist/cli.js` và đặt `PLAYGROUND_ORIGINS` thành `http://localhost:5175`. Xem [cách khai báo](running.md#khai-báo-server).

`pnpm test:example` cài vào một thư mục ngoài repo rồi kiểm tra tự động. `pnpm test:example:oldest` làm như vậy với React và Vite cũ nhất mà package cho phép. CI chạy cả hai.

## Phát hành beta lên npm

Từ `0.1.0-beta.6` (30/12/2026), hai package phát hành qua workflow **Publish** trên GitHub. Các bản trước đó phát hành bằng tay.

### 1. Tăng phiên bản

- Đổi `version` ở `packages/playground/package.json` và `packages/playground-mcp/package.json`, ví dụ `0.1.0-beta.6`. Mỗi phiên bản chỉ phát hành được một lần.
- Trong [CHANGELOG.md](../CHANGELOG.md), đổi tên mục **Chưa phát hành** thành số của bản mới kèm ngày, không để lại mục trống. Lần sửa sau thì thêm lại mục đó. Thêm link so sánh của bản mới ở cuối file.
- Merge vào `master` rồi phát hành luôn. Website hiện số mới ngay sau khi merge, lúc npm chưa có bản đó.

### 2. Chạy workflow

Đợi CI trên `master` xong, rồi mở [Publish](https://github.com/sonht113/ui-state-playground/actions/workflows/publish.yml) → **Run workflow**, chọn `master`. Workflow chạy lại toàn bộ kiểm tra rồi gửi đúng hai file đã kiểm tra lên npm.

- Đừng merge vào `master` khi workflow đang kiểm tra. CI của lần merge đó hủy lượt kiểm tra này.
- Có job lỗi do mạng hoặc quá giờ thì bấm **Re-run failed jobs**, không cần chạy lại từ đầu.

### 3. Duyệt

Chưa duyệt thì chưa ai cài được. Cần đăng nhập npm bằng tài khoản có quyền trong organization `ui-state-playground` và đã bật xác thực hai lớp (2FA).

```sh
npm stage list                  # hai bản đang chờ, đợi tới khi status là staged
npm stage download <stage-id>   # tải về nếu muốn xem bên trong
npm stage approve <stage-id>    # làm cho từng bản
```

`shasum` trong danh sách phải trùng với `shasum` của file trong mục **Artifacts → packages** của lượt chạy trên GitHub. Lệnh duyệt in ra một link để xác nhận 2FA, link chỉ dùng được trong vài phút. Cũng duyệt được trên npmjs.com.

### 4. Chuyển `latest`

Workflow chỉ gắn tag `beta`. Khi chưa có bản chính thức, chuyển `latest` theo bản beta mới để người cài không ghi `@beta` cũng nhận được:

```sh
npm dist-tag add @ui-state-playground/core@0.1.0-beta.6 latest
npm dist-tag add @ui-state-playground/mcp@0.1.0-beta.6 latest
```

npm có thể mất vài phút mới hiện bản mới.

### 5. Gắn tag trên GitHub

Gắn vào đúng commit mà workflow đã chạy, không phải commit mới nhất nếu `master` đã đi tiếp. Các link so sánh trong `CHANGELOG.md` dùng những tag này.

```sh
git tag -a v0.1.0-beta.6 -m v0.1.0-beta.6 <commit>
git push origin v0.1.0-beta.6
```

## Khi workflow không dùng được

Phát hành từ máy, trên `master` mới nhất:

```sh
npm login
pnpm install
pnpm test:example     # tạo và kiểm tra hai file trong dist-packages/
npm publish ./dist-packages/core.tgz --tag beta --access public
npm publish ./dist-packages/mcp.tgz --tag beta --access public
```

Giữ `./` ở đầu, thiếu nó npm hiểu nhầm thành tên repo GitHub. Mỗi lệnh in ra một link để xác nhận 2FA. Sau đó làm tiếp từ bước 4.

## Nối npm với GitHub

Đã nối trước khi phát hành `0.1.0-beta.6`, không cần làm lại. Repo không lưu mã npm nào. npm chỉ tin file `publish.yml` của repo này, và chỉ cho gửi lên chờ duyệt, không cho phát hành thẳng. Ai có quyền ghi vào repo đều gửi lên được, nên xem kỹ trước khi duyệt.

Đổi tên repo hoặc file workflow, hoặc thêm package mới, thì chạy lại cho từng package:

```sh
npm trust github @ui-state-playground/core --file publish.yml --repo sonht113/ui-state-playground --allow-stage-publish
npm trust github @ui-state-playground/mcp --file publish.yml --repo sonht113/ui-state-playground --allow-stage-publish
```

Package phải có sẵn trên npm thì mới nối được. Nối xong phải phát hành thành công một lần qua workflow trong 2 ngày, nếu không npm hủy phần nối.

Tài liệu của npm: [trusted publishing](https://docs.npmjs.com/trusted-publishers), [staged publishing](https://docs.npmjs.com/staged-publishing).

## Giấy phép

MIT, đứng tên `sonht113`. Đây là dự án cá nhân, chủ dự án đã đồng ý công khai. Khi build, giấy phép của các thư viện gộp sẵn được ghi vào `dist/THIRD-PARTY-LICENSES.txt`.
