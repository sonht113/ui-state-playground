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

`0.1.0-beta.0` (28/12/2026), `0.1.0-beta.1`, `0.1.0-beta.2`, `0.1.0-beta.3`, `0.1.0-beta.4` và `0.1.0-beta.5` (29/12/2026) đã phát hành bằng tay. Nối npm với GitHub xong thì các lần sau bấm nút trên GitHub.

### Bằng tay, trên máy

- [x] Đồng ý công khai package và tên chủ sở hữu trong `LICENSE`. Đây là dự án cá nhân của `sonht113`.
- [ ] Tài khoản npm có quyền trong organization `ui-state-playground` và đã bật xác thực hai lớp (2FA).
- [x] Giấy phép MIT. Khi build, giấy phép của các thư viện gộp sẵn được ghi vào `dist/THIRD-PARTY-LICENSES.txt`.

Từ `master` mới nhất:

```sh
npm login
pnpm install
pnpm test:example     # tạo và kiểm tra hai file trong dist-packages/
npm publish ./dist-packages/core.tgz --tag beta --access public
npm publish ./dist-packages/mcp.tgz --tag beta --access public
```

Giữ `./` ở đầu, thiếu nó npm hiểu nhầm thành tên repo GitHub. Mỗi lệnh in ra một link để xác nhận 2FA, link chỉ dùng được trong vài phút.

Sau đó cho phép workflow `publish.yml` của repo này gửi bản mới. Chỉ cho gửi lên chờ duyệt, không cho phát hành thẳng:

```sh
npm trust github @ui-state-playground/core --file publish.yml --repo sonht113/ui-state-playground --allow-stage-publish
npm trust github @ui-state-playground/mcp --file publish.yml --repo sonht113/ui-state-playground --allow-stage-publish
```

Không cần lưu mã npm nào trong GitHub. Phải phát hành thành công một lần qua workflow trong 2 ngày, nếu không npm hủy phần nối này và phải chạy lại hai lệnh trên.

### Trên GitHub, sau khi đã nối

1. Tăng `version` ở `packages/playground/package.json` và `packages/playground-mcp/package.json`, ví dụ `0.1.0-beta.6`. Trong [CHANGELOG.md](../CHANGELOG.md), chuyển phần **Chưa phát hành** thành mục của bản mới kèm ngày, rồi merge vào `master`. Mỗi phiên bản chỉ phát hành được một lần. Website tự hiện số mới ngay sau khi merge, nên phát hành luôn để người đọc cài được đúng bản đó.
2. Trên GitHub mở **Actions → Publish → Run workflow**, chọn `master`. Workflow chạy lại toàn bộ kiểm tra rồi gửi đúng hai file đã kiểm tra lên npm.
3. Trên npmjs.com, xem lại hai bản đang chờ rồi duyệt bằng 2FA. Hoặc dùng `npm stage list` và `npm stage approve <stage-id>`. Chưa duyệt thì chưa ai cài được.

### Cho người cài không ghi `@beta`

`--tag beta` không đổi bản mặc định. Khi chưa có bản chính thức, chuyển `latest` theo bản beta mới:

```sh
npm dist-tag add @ui-state-playground/core@0.1.0-beta.6 latest
npm dist-tag add @ui-state-playground/mcp@0.1.0-beta.6 latest
```

npm có thể mất vài phút mới hiện bản mới.

### Gắn tag trên GitHub

Sau khi npm đã có bản mới, gắn tag vào đúng commit đã đóng gói, không phải commit mới nhất nếu `master` đã đi tiếp:

```sh
git tag -a v0.1.0-beta.6 -m v0.1.0-beta.6 <commit>
git push origin v0.1.0-beta.6
```

Các link so sánh trong `CHANGELOG.md` dùng những tag này, nên thêm link của bản mới ở cuối file.

Tài liệu của npm: [trusted publishing](https://docs.npmjs.com/trusted-publishers), [staged publishing](https://docs.npmjs.com/staged-publishing).
