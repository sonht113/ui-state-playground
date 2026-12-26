# UI State Playground

Công cụ dự kiến cho phép QC và frontend developer mô phỏng phản hồi API ngay trong ứng dụng React, lưu kịch bản thành JSON và chia sẻ qua Backlog để tái hiện lỗi giao diện.

**Trạng thái** — Dự án đang ở giai đoạn lập kế hoạch MVP. Repo hiện gồm tài liệu và dữ liệu mẫu. Chưa có package để cài đặt.

## Tài liệu

- [Kế hoạch triển khai MVP](docs/mvp-plan.md) gồm phạm vi, kiến trúc, 10 pull request và 15 ca kiểm thử.
- [Kế hoạch HTML tương tác](docs/mvp-plan.html) có bộ lọc và checklist. Tải file HTML về rồi mở bằng trình duyệt để dùng offline. Tiến độ được lưu trên trình duyệt của từng người.
- [Danh sách 20 ticket](docs/mvp-tasks.csv) ghi số giờ ước tính, các công việc phụ thuộc và điều kiện nghiệm thu.
- [Kịch bản xóa thành viên](docs/delete-retry.v1.json) mô tả dữ liệu và thứ tự phản hồi API cho lần thử đầu tiên.

## Kịch bản đầu tiên

1. Mở danh sách có hai thành viên.
2. Xóa thành viên có ID 42. API trả về HTTP 500. Giao diện cần giữ cả hai thành viên và cho phép thử lại.
3. Thử lại. API trả về HTTP 204. Tải lại danh sách và kiểm tra chỉ còn thành viên có ID 7.
4. Chạy lại từ đầu trên trình duyệt khác với cùng file JSON để kiểm tra khả năng tái hiện lỗi.
