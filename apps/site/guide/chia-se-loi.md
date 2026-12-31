# Chuyển lỗi cho dev

QC gửi một file, dev mở lại đúng tình huống đó trên máy mình, kể cả khi hai người dùng server khác nhau.

## QC gửi lỗi

1. Chạy kịch bản và làm cho lỗi xảy ra.
2. Bấm **Chia sẻ** trong kịch bản đang chạy.
3. Điền **Các bước**, **Kết quả thực tế** và **Kết quả mong đợi**. Panel đã điền sẵn bản build, màn hình và nhật ký gọi API. Kịch bản có ghi **Làm gì để thấy** thì các bước cũng có sẵn, bạn sửa lại cho đúng với những gì mình đã làm.
4. Nếu app đã [kết nối Backlog](./cau-hinh#backlog), kiểm tra tiêu đề, chọn project và xem lại nội dung. Bấm **Tạo ticket Backlog** để gửi nội dung và file JSON. Panel hiện mã và link ticket khi tạo xong.

Bạn cũng có thể bấm **Tải file** và **Sao chép nội dung** để tạo ticket thủ công.

File chỉ chứa dữ liệu giả ban đầu và thứ tự phản hồi. Không có nhật ký, không có thông tin đăng nhập.

## Dev mở lại lỗi

1. Mở đúng bản build và màn hình ghi trong ticket.
2. Mở panel, bấm **Nhập file** và chọn file nhận được.
3. Xem file sẽ thay đổi gì, rồi bấm **Lưu và chạy**.
4. Làm theo các bước. Bấm **Chạy lại** để thử lại từ đầu.
5. Sửa code xong thì chạy lại đúng file đó để chắc là đã hết lỗi.

File sai thì panel chỉ ra chỗ sai và không đổi gì. Panel báo **App chưa đăng ký endpoint** thì người gửi đang dùng [file API](./file-api) mà bạn chưa có: xin file đó, nhập trước, rồi nhập lại kịch bản. Nếu bạn đã có kịch bản cùng mã nhưng khác nội dung, bạn chọn lưu riêng hoặc thay.

::: tip Tên bản build
Đặt [`build`](./cau-hinh#build) trong config, ví dụ mã commit, để ticket luôn ghi đúng phiên bản.
:::
