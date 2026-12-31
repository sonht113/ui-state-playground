# Xử lý sự cố

## Không thấy nút Dữ liệu giả

- App phải được chạy với `VITE_PLAYGROUND=1`. Đổi biến này thì phải khởi động lại Vite.
- `playground()` phải có trong `plugins` của `vite.config.ts`.
- Mở app bằng `localhost` hoặc HTTPS. Địa chỉ như `http://192.168.1.5:5173` không dùng được service worker.

## Panel báo app đã gọi API thật trước khi Playground bật

`main.tsx` đang import app hoặc router ở đầu file, và phần đó gọi API ngay lúc được import. Import app sau khi `startPlayground` chạy xong, như ở [bước 4](./bat-dau#4-khoi-dong-truoc-khi-hien-app).

App vẫn hiện dữ liệu giả bình thường, nên chỉ thông báo này cho biết. Panel chỉ báo request gửi trước khi gọi `startPlayground`.

## Đổi kịch bản nhưng màn hình không đổi

Hàm `refresh` chưa tải lại dữ liệu của màn hình đó. Với React Query, dùng `resetQueries` thay cho `invalidateQueries`, vì `invalidateQueries` có thể vẫn hiện dữ liệu cũ trong lúc tải.

Cũng có thể màn hình đang mở không gọi API nào của kịch bản. Xem mục **Nhật ký**: không có dòng nào nghĩa là app chưa gọi.

## Bấm Lưu thành công nhưng danh sách không đổi

- Kịch bản chưa ghi `add` hoặc `update` cho API đó. Bấm **Sửa**, mở API, rồi bấm **Thành công**.
- Dòng mới nằm ở cuối danh sách, có thể ở trang sau. Muốn nó lên đầu thì sắp xếp trong `respond`, như server thật.
- App nhận 400 `MOCK_UNREADABLE`: app không gửi JSON hoặc form. Dùng [`toRow`](./kich-ban#form-gui-len-khac-cau-truc-du-lieu) để tạo dòng từ thứ khác.

## Build báo Top-level await is not available

App đặt `build.target` cho trình duyệt cũ, nên không viết `await` ngoài hàm được. Đưa phần khởi động vào một hàm:

```tsx [src/main.tsx]
async function start() {
  if (import.meta.env.VITE_PLAYGROUND === '1') {
    const { startPlayground } = await import('@ui-state-playground/core')
    const { config } = await import('./playground.config')
    await startPlayground(config)
  }
  const { App } = await import('./App')
  root.render(<App />)
}

void start()
```

## API trả về 501

Request nằm dưới `prefix` nhưng kịch bản không có câu trả lời. Mục **Nhật ký** nói rõ lý do, xem [bảng kết quả](./panel#xem-app-da-goi-gi).

## Chọn lỗi 500 mà app không hiện lỗi

App tự gọi lại và lượt sau đã thành công. Xem **Nhật ký** để thấy lượt 500. Muốn giữ lỗi trên màn hình, dùng **Tạo kịch bản → Lỗi server 500**, kịch bản này lỗi mọi lần. Chọn API ở ô **Áp dụng mẫu cho** nếu chỉ cần một API lỗi.

## Không chạy được mockServiceWorker.js

- App nằm dưới đường dẫn con: đặt [`workerUrl`](./cau-hinh#workerurl).
- Bản đặt lên server phải build với `VITE_PLAYGROUND=1`. File `mockServiceWorker.js` phải mở được bằng trình duyệt.

## App đã có service worker khác

Playground dừng lại và nêu tên worker đó, vì hai worker không dùng chung một trang được. Tắt worker của app trong bản test rồi tải lại trang.

## Service worker chưa sẵn sàng

Đóng các tab khác của app rồi tải lại trang. Nếu vẫn bị, đóng hẳn trình duyệt và mở lại.

## Không ghép được với Claude

| Panel báo                              | Cần làm gì                                                                                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mã sai, đã dùng hoặc hết hạn           | Mở lại trang mã ghép, lấy mã mới. Mã dùng một lần, trong 2 phút                                                                                                                             |
| Claude chưa nhận địa chỉ của trang này | Địa chỉ app chưa có trong `PLAYGROUND_ORIGINS`. Panel có sẵn lệnh để khai báo lại                                                                                                           |
| Không kết nối được MCP server          | Mở trang mã ghép. Không mở được thì Claude chưa chạy hoặc chưa khai báo. Mở được thì cho phép trình duyệt truy cập ứng dụng trên máy. Safari chặn hẳn trang HTTPS, dùng Chrome hoặc Firefox |
| Claude đang ghép với một tab khác      | Bấm **Ngắt kết nối** ở tab kia trước                                                                                                                                                        |
| Mất kết nối vì Claude đã đóng          | Mở lại Claude rồi ghép bằng mã mới                                                                                                                                                          |

`PLAYGROUND_ORIGINS` phải đúng từng chữ: `http://localhost:5173` và `http://127.0.0.1:5173` là hai địa chỉ khác nhau. Trang mã ghép liệt kê những địa chỉ đang được nhận.

Đổi khai báo xong thì mở lại Claude, vì MCP server chỉ đọc nó lúc khởi động.

Trang web có CSP, tức quy định trang được nối tới đâu, thì `connect-src` của bản test cần thêm `ws://127.0.0.1:4319`.

## Vẫn chưa được

[Mở một issue trên GitHub](https://github.com/sonht113/ui-state-playground/issues) kèm thông báo lỗi, trình duyệt và phiên bản Vite. Đừng dán dữ liệu thật của công ty vào đó.
