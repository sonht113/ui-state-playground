# Playground là gì

UI State Playground là một thư viện gắn vào app React. Khi bật, nó trả lời các API bằng dữ liệu giả ngay trong trình duyệt, và hiện một panel nhỏ để bạn đổi **kịch bản**.

Một kịch bản mô tả các API trả về gì: dữ liệu nào, mã lỗi nào, chờ bao lâu, lần đầu khác lần sau ra sao. Đổi kịch bản thì app đổi theo ngay, bạn không sửa code và không cần backend.

![Panel mở cạnh app, đang chạy kịch bản Bình thường](/images/panel.png)

## Khi nào nên dùng

- Backend chưa có API nhưng bạn muốn làm xong màn hình.
- Cần xem trạng thái khó gặp: rỗng, chậm, lỗi 500, 403, tên rất dài.
- QC gặp lỗi và muốn dev mở lại đúng tình huống đó.
- Kiểm tra nút **Thử lại** có hoạt động sau một lần lỗi.

## Cách hoạt động

1. Bạn chạy app với `VITE_PLAYGROUND=1`. Bản build thường không có Playground.
2. Trình duyệt cài một service worker, tức một đoạn mã đứng giữa app và mạng. Request dưới đường dẫn bạn khai báo, ví dụ `/api/`, dừng ở đó và không đi tới server.
3. Kịch bản đang chạy quyết định câu trả lời. Request không có trong kịch bản nhận mã 501 để bạn biết là còn thiếu.
4. Khi bạn đổi kịch bản, Playground gọi hàm `refresh` của app để tải lại dữ liệu.

App vẫn gọi `fetch`, axios hay React Query như bình thường.

## Cần có

|             | Phiên bản                                     |
| ----------- | --------------------------------------------- |
| React       | 19 trở lên                                    |
| Vite        | 8 trở lên                                     |
| Trình duyệt | Đã thử trên Chrome và Firefox                 |
| Địa chỉ     | `localhost` hoặc HTTPS, vì service worker cần |

::: warning Bản beta
Bản mới nhất là <Version />. Cách khai báo có thể thay đổi giữa các phiên bản, nên xem [nhật ký thay đổi](https://github.com/sonht113/ui-state-playground/blob/master/CHANGELOG.md) trước khi nâng cấp.
:::
