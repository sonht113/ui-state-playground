# Nhập file API

Dev gửi QC một file mô tả API của app. QC nhập file đó vào panel là app có dữ liệu mẫu cho mọi màn hình, không phải chờ dev khai báo từng API.

## Lấy file ở đâu

File là tài liệu **OpenAPI 3 dạng `.json`**, thứ mà Swagger đang hiển thị. Phần lớn backend đã có sẵn:

| Backend     | Địa chỉ thường gặp                              |
| ----------- | ----------------------------------------------- |
| NestJS      | Địa chỉ Swagger thêm `-json`, ví dụ `/api-json` |
| Spring Boot | `/v3/api-docs`                                  |
| FastAPI     | `/openapi.json`                                 |
| .NET        | `/swagger/v1/swagger.json`                      |

Mở địa chỉ đó rồi lưu lại thành file. Một file dùng cho cả app, không cần tách theo màn hình.

## Nhập vào panel

1. Mở panel, bấm **Nhập file**.
2. Kéo file vào khung hoặc bấm để chọn.
3. Xem file có bao nhiêu API, rồi bấm **Lưu và tải lại trang**.

Từ đó app nhận dữ liệu mẫu theo đúng kiểu mà file mô tả: danh sách phân trang hoặc cuộn tới đâu tải tới đó, tìm và lọc được. Mở chi tiết ra đúng dòng đó. Thêm, sửa, xóa thì danh sách đổi theo. Cùng một file luôn cho cùng dữ liệu.

Số dòng tùy danh sách:

| Danh sách                                       | Số dòng                  |
| ----------------------------------------------- | ------------------------ |
| Có phân trang hoặc có tổng số                   | 25, đủ để sang trang sau |
| Trả hết một lần, ví dụ các lựa chọn của ô chọn  | 5                        |
| Thống kê theo loại, ví dụ số người theo vai trò | Mỗi loại một dòng        |
| File ghi `minItems`, `maxItems`                 | Theo file                |

Cần nhiều hơn thì ghi `50 dòng` trong [test case](./test-case#dinh-dang), hoặc bấm **Sửa**.

Các tình huống **Rỗng**, **Lỗi 500**, **Mất mạng**… ở nhóm **Cho màn hình này** dùng được ngay cho các API đó.

File nằm trong trình duyệt của bạn, dùng cho mọi tab của cùng địa chỉ, không gửi đi đâu.

## Khi dev có bản mới

Nhập file mới như lần đầu. File có cùng tên API (`info.title` bên trong file) thì **thay bản cũ**. Tên file trên máy đặt thế nào cũng được.

Trước khi thay, panel cho biết:

- API nào mới, đổi nội dung trả về, hoặc bị bỏ.
- Kịch bản và test case nào sẽ không chạy được vì dùng API bị bỏ.

Muốn thôi dùng thì bấm **Nhập file**, tìm **File API đang dùng**, bấm **Gỡ**.

## Cho cả team dùng luôn

Dev đưa file vào source thì ai mở app cũng có sẵn, QC không phải nhập:

```ts
import openapi from './openapi.json'

export const config: PlaygroundConfig = {
  api: { prefix: '/api/', openapi },
  refresh: () => queryClient.resetQueries(),
}
```

Chỉ cần vậy là đủ để bắt đầu, chưa cần khai báo `endpoints` hay `scenarios`. Xem [Cấu hình](./cau-hinh#file-api).

QC vẫn nhập được bản mới hơn trong panel. API nào dev khai báo trong `endpoints` thì phần khai báo đó được ưu tiên.

## Giới hạn

- Chỉ nhận OpenAPI 3 dạng JSON. File YAML hoặc Swagger 2 thì nhờ dev xuất lại.
- API không ghi kiểu trả về thì panel cố đoán, không đoán được thì trả về rỗng. Panel liệt kê các API này lúc xem trước.
- Lọc chỉ hiểu dạng `?ten_truong=gia_tri` và ô tìm kiếm thông thường. Sắp xếp chưa được giả lập.
- Dữ liệu mẫu đúng kiểu nhưng không hiểu nghiệp vụ, ví dụ ngày kết thúc có thể đứng trước ngày bắt đầu. Cần đúng hơn thì **Sửa** trong panel, hoặc dev viết [kịch bản](./kich-ban).
