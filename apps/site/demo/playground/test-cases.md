## TC-01: Doanh thu lỗi, các phần khác vẫn dùng được

Trang: /
Bước:

1. Mở Tổng quan
2. Bấm Tải lại trong ô doanh thu

Mong đợi:

- Ô doanh thu báo lỗi, đơn chờ xác nhận và hàng sắp hết vẫn hiện
- Tải lại thì biểu đồ hiện ra

API:

- GET /overview/sales: lỗi 500 rồi thành công

## TC-02: Chưa có đơn hàng nào

Trang: /orders
Bước:

1. Mở Đơn hàng

Mong đợi:

- Hiện "Chưa có đơn hàng nào" và nút Tạo đơn

API:

- GET /orders: rỗng

## TC-03: Mất mạng khi tải đơn hàng

Trang: /orders
Bước:

1. Mở Đơn hàng

Mong đợi:

- Nhắc kiểm tra kết nối mạng, có nút Tải lại

API:

- GET /orders: mất mạng

## TC-04: Tên khách hàng rất dài

Trang: /orders
Bước:

1. Mở Đơn hàng
2. Nhìn đơn đầu tiên

Mong đợi:

- Tên không đè lên trạng thái và số tiền

API:

- GET /orders: 3 dòng
  [{ "customer": "Công ty Trách nhiệm hữu hạn Thương mại Dịch vụ Xuất nhập khẩu Minh Anh" }]

## TC-05: Trang 2 bị lỗi, trang 1 vẫn xem được

Trang: /orders
Bước:

1. Mở Đơn hàng
2. Bấm Trang sau
3. Bấm Tải lại

Mong đợi:

- Trang 1 có dữ liệu, sang trang 2 thì báo lỗi
- Tải lại thì trang 2 hiện ra

API:

- GET /orders?page=2: lỗi 500 rồi thành công

## TC-06: Xác nhận đơn khi không có quyền

Trang: /orders/:id
Bước:

1. Mở một đơn đang chờ xác nhận
2. Bấm Xác nhận đơn

Mong đợi:

- Báo không có quyền, đơn vẫn ở trạng thái Chờ xác nhận

API:

- PATCH /orders/:id: lỗi 403

## TC-07: Không tải được khách hàng lúc tạo đơn

Trang: /orders/new
Bước:

1. Mở Tạo đơn
2. Chọn sản phẩm
3. Bấm Tải lại ở ô khách hàng

Mong đợi:

- Ô khách hàng báo lỗi, phần sản phẩm vẫn chọn được
- Tải lại xong, sản phẩm đã chọn vẫn còn

API:

- GET /customers: lỗi 500 rồi thành công

## TC-08: Sản phẩm còn 1 cái

Trang: /products
Bước:

1. Mở Sản phẩm
2. Bấm dấu trừ ở dòng đầu hai lần

Mong đợi:

- Tồn kho dừng ở 0, dòng đó ghi "Hết hàng"

API:

- GET /products: 1 dòng
  [{ "stock": 1 }]

## TC-09: Khách nhận email khi đơn được xác nhận

Trang: /orders/:id
Bước:

1. Xác nhận một đơn

Mong đợi:

- Khách nhận được email

API thật: phải gửi email thật
