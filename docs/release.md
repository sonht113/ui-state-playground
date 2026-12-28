# Đóng gói và phát hành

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

**Chưa phát hành.** Cần đủ các điều kiện sau:

- [ ] Công ty đồng ý công khai package.
- [ ] Đã tạo organization `ui-state-playground` trên npm.
- [ ] Đã chọn giấy phép. Hiện là `UNLICENSED`, nghĩa là người khác tải được nhưng không được cấp quyền sử dụng.
- [ ] `@ui-state-playground/mcp` gộp sẵn code của các thư viện khác, nên phải kèm thông báo giấy phép của chúng.

Sau đó, từ `master` sạch:

```sh
npm login
pnpm build:packages
pnpm --filter @ui-state-playground/core --filter @ui-state-playground/mcp publish
```

Dùng `pnpm publish`, không dùng `npm publish`, vì chỉ pnpm đổi được `catalog:` trong `package.json` thành phiên bản thật. Nhãn `beta` đã đặt sẵn. Mỗi phiên bản chỉ phát hành được một lần, nên lần sau phải tăng `version` ở cả hai package.

Phát hành xong, đổi hai dòng `file:` trong `example/package.json` thành `beta` để thử cài từ npm.
