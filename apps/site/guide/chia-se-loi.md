# Chuyển lỗi cho dev

QC gửi một file, dev mở lại đúng tình huống đó trên máy mình. Không cần tài khoản và không cần cùng server.

## QC gửi lỗi

1. Chạy kịch bản và làm cho lỗi xảy ra.
2. Bấm **Chia sẻ** trong kịch bản đang chạy, rồi **Tải file**.
3. Điền **Các bước**, **Kết quả thực tế** và **Kết quả mong đợi**. Panel đã điền sẵn bản build, màn hình và nhật ký gọi API. Kịch bản có ghi **Làm gì để thấy** thì các bước cũng có sẵn, bạn sửa lại cho đúng với những gì mình đã làm.
4. Bấm **Sao chép nội dung**, dán vào ticket và đính kèm file.

File chỉ chứa dữ liệu giả ban đầu và thứ tự phản hồi. Không có nhật ký, không có thông tin đăng nhập.

## Dev mở lại lỗi

1. Mở đúng bản build và màn hình ghi trong ticket.
2. Mở panel, bấm **Nhập file** và chọn file nhận được.
3. Xem file sẽ thay đổi gì, rồi bấm **Lưu và chạy**.
4. Làm theo các bước. Bấm **Chạy lại** để thử lại từ đầu.
5. Sửa code xong thì chạy lại đúng file đó để chắc là đã hết lỗi.

File sai thì panel chỉ ra chỗ sai và không đổi gì. Nếu bạn đã có kịch bản cùng mã nhưng khác nội dung, bạn chọn lưu riêng hoặc thay.

::: tip Tên bản build
Đặt [`build`](./cau-hinh#build) trong config, ví dụ mã commit, để ticket luôn ghi đúng phiên bản.
:::
