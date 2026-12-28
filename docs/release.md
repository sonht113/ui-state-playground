# Đóng gói và phát hành

## Website

Mã nguồn ở `apps/site`. `pnpm site` mở bản sửa tới đâu thấy tới đó, `pnpm test:site` kiểm tra bản đã build. Merge vào `master` thì workflow **Pages** tự đưa lên https://sonht113.github.io/ui-state-playground/. Lần đầu phải bật **Settings → Pages → Source: GitHub Actions**.

Website mô tả code trên `master`, nên phát hành package lên npm cùng đợt.

Hai package được phát hành: `@ui-state-playground/core` (cài vào app) và `@ui-state-playground/mcp` (chạy với Claude). `@ui-state-playground/contracts` chỉ dùng trong repo, đã gộp sẵn vào hai package kia.

## Thử bản đóng gói, không phát hành gì

```sh
pnpm install
pnpm example        # đóng gói, cài vào example/ rồi mở http://localhost:5175
```

`example/` là một project riêng, cài từ file trong `dist-packages/` giống như người dùng cài từ npm. Sửa code package xong thì chạy lại lệnh trên.

Muốn ghép với Claude, đổi khai báo MCP server sang `example/node_modules/@ui-state-playground/mcp/dist/cli.js` và đặt `PLAYGROUND_ORIGINS` thành `http://localhost:5175`. Xem [cách khai báo](running.md#khai-báo-server).

`pnpm test:example` cài vào một thư mục ngoài repo rồi kiểm tra tự động. CI chạy lệnh này.

## Phát hành beta lên npm

`0.1.0-beta.0` đã phát hành bằng tay ngày 28/12/2026, vì npm chỉ cho nối GitHub với package đã có. Nối xong thì các lần sau bấm nút trên GitHub.

### Lần đầu, trên máy

- [ ] Công ty đồng ý công khai package và tên chủ sở hữu trong `LICENSE`.
- [ ] Tài khoản npm có quyền trong organization `ui-state-playground` và đã bật xác thực hai lớp (2FA).
- [x] Giấy phép MIT. Khi build, giấy phép của các thư viện gộp sẵn được ghi vào `dist/THIRD-PARTY-LICENSES.txt`.

Từ `master` mới nhất:

```sh
npm login
pnpm install
pnpm test:example     # tạo và kiểm tra hai file trong dist-packages/
npm publish dist-packages/core.tgz --tag beta --access public
npm publish dist-packages/mcp.tgz --tag beta --access public
```

Sau đó cho phép workflow `publish.yml` của repo này gửi bản mới. Chỉ cho gửi lên chờ duyệt, không cho phát hành thẳng:

```sh
npm trust github @ui-state-playground/core --file publish.yml --repo sonht113/ui-state-playground --allow-stage-publish
npm trust github @ui-state-playground/mcp --file publish.yml --repo sonht113/ui-state-playground --allow-stage-publish
```

Không cần lưu mã npm nào trong GitHub. Phải phát hành thành công một lần qua workflow trong 2 ngày, nếu không npm hủy phần nối này và phải chạy lại hai lệnh trên.

Xong thì đổi hai dòng `file:` trong `example/package.json` thành `beta` để thử cài từ npm.

### Từ lần sau, trên GitHub

1. Tăng `version` ở `packages/playground/package.json` và `packages/playground-mcp/package.json`, ví dụ `0.1.0-beta.1`, rồi merge vào `master`. Mỗi phiên bản chỉ phát hành được một lần.
2. Trên GitHub mở **Actions → Publish → Run workflow**, chọn `master`. Workflow chạy lại toàn bộ kiểm tra rồi gửi đúng hai file đã kiểm tra lên npm.
3. Trên npmjs.com, xem lại hai bản đang chờ rồi duyệt bằng 2FA. Hoặc dùng `npm stage list` và `npm stage approve <stage-id>`. Chưa duyệt thì chưa ai cài được.

Tài liệu của npm: [trusted publishing](https://docs.npmjs.com/trusted-publishers), [staged publishing](https://docs.npmjs.com/staged-publishing).
