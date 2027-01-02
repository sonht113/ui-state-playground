# Test theo test case

Đưa test case của bạn vào panel, bấm từng cái, app hiện đúng tình huống của test case đó: danh sách rỗng, lỗi 500, tên rất dài… Test xong thì ghi **Đạt** hoặc **Không đạt** ngay tại chỗ.

![Mục Test case trong panel, một test case đang mở với các bước, kết quả mong đợi và nút Đạt, Không đạt](/images/test-case.png)

## Đưa test case vào

Mở mục **Test case**, bấm **Thêm test case**.

1. **Dán test case từ sheet.** Copy các dòng trong Google Sheets hoặc Excel, kể cả dòng tên cột. Không cần sửa lại cột.
2. **Nhờ AI chuyển giúp.** Bấm **Sao chép câu lệnh**, dán vào ChatGPT, Claude, Gemini hoặc AI mà công ty cho dùng. AI ghi thêm mỗi test case cần API nào trả về gì.
3. **Dán câu trả lời của AI**, xem trước rồi bấm **Lưu**.

Panel không tự gửi gì cho AI. Câu lệnh có test case bạn dán, tên API và tên trường, không có dữ liệu của app.

Không muốn dùng AI thì bấm **Bỏ qua AI**. Panel tự đoán tình huống từ tên test case, bạn chỉnh lại sau. Có file `.md` sẵn thì đưa vào bằng **Nhập file**.

### Thêm nhiều test case một lần

Chọn bao nhiêu dòng trong sheet cũng được. Nhưng AI hay dừng giữa chừng khi câu trả lời quá dài. Panel so câu trả lời với sheet, thiếu cái nào thì báo ngay:

1. Bấm **Sao chép cho … cái còn lại**, dán vào AI.
2. Dán câu trả lời mới vào cuối ô, không cần xóa phần đang có.
3. Lặp lại tới khi hết cảnh báo, rồi bấm **Lưu**.

Lưu trước phần đang có cũng được. Lần sau bấm **Thêm**, panel nhớ còn thiếu những cái nào. Panel chỉ nhớ tới khi bạn tải lại trang.

### Xem trước

Mỗi test case có một nhãn:

| Nhãn                              | Ý nghĩa                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `rỗng`, `lỗi 500`, `chậm 3 giây`… | Sẵn sàng. Nhãn là thứ API sẽ trả về                                                               |
| `chưa rõ API`                     | Test case không nói API trả về gì. Vẫn chạy được với dữ liệu bình thường, bạn chọn tình huống sau |
| `thiếu API`                       | Cần API mà panel chưa biết. [Nhập file API](./file-api) mới của dev là chạy được                  |
| `cần API thật`                    | Dữ liệu giả không thay được, ví dụ gửi email hay thanh toán                                       |

## Chạy

Test case của màn hình đang mở nằm trên cùng, màn hình khác nằm bên dưới. Bấm một test case thì app đổi theo ngay và phần chi tiết mở ra.

- Test case của màn hình khác có nút **Mở màn hình**.
- Bấm **Đạt** hoặc **Không đạt** để ghi kết quả, rồi bấm **Tiếp** để sang test case sau.
- Không đạt thì bấm **Báo lỗi**. Các bước và kết quả mong đợi được điền sẵn vào [nội dung báo lỗi](./chia-se-loi).
- App hiện chưa đúng tình huống thì mở **Đổi tình huống** và bấm cái bạn cần. Cần đổi từng dòng dữ liệu thì bấm **Sửa**. **Về bản gốc** đưa mọi thứ về như trong test case.
- Test case `cần API thật` có nút **Dùng API thật**. Test xong bật lại dữ liệu giả thì panel vẫn ở đúng test case đó để bạn ghi kết quả.

Nút **⋯** có **Sao chép kết quả** để dán về sheet, **Test lại từ đầu** để xóa kết quả và giữ test case, và **Xóa tất cả**.

Test case và kết quả nằm trong trình duyệt của bạn, tải lại trang vẫn còn.

## Khi test case thay đổi

Thêm lại như lần đầu. Test case trùng mã, ví dụ `TC-012`, sẽ được ghi đè. Cái nào đổi nội dung thì kết quả cũ bị xóa để bạn test lại, cái nào không đổi thì giữ kết quả. Test case bạn đã chỉnh trong panel thì có ô để chọn giữ phần chỉnh hay không.

## Định dạng

Bạn không cần tự viết, AI viết theo câu lệnh. Khi cần sửa tay thì mỗi test case trông như sau:

```md
## TC-002: Lưu bị lỗi, bấm lại thì được

Trang: /users/new
Điều kiện: Đã đăng nhập
Bước:

1. Điền form, bấm Lưu
2. Bấm Lưu lần nữa

Mong đợi:

- Lần đầu hiện lỗi, form giữ nguyên nội dung
- Lần sau hiện "Đã lưu"

API:

- POST /users: lỗi 500 rồi thành công
```

Phần `API` chỉ ghi API trả về khác bình thường. Các cách ghi dùng được:

| Cách ghi                         | API trả về                           |
| -------------------------------- | ------------------------------------ |
| `rỗng`                           | Danh sách không có dòng nào          |
| `50 dòng`                        | Danh sách có đúng 50 dòng            |
| `chậm 3 giây`                    | Trả lời sau 3 giây, tối đa 10 giây   |
| `mất mạng`                       | Request hỏng                         |
| `lỗi 500`, `lỗi 403`, `lỗi 422`… | Mã lỗi đó                            |
| `lỗi 500 rồi thành công`         | Lỗi tới khi bấm thử lại, sau đó được |
| `50 dòng, chậm 2 giây`           | Ghép nhiều ý bằng dấu phẩy           |

Chỉ một trang, một bộ lọc hoặc lúc tìm kiếm khác bình thường thì ghi thêm phần sau dấu `?`. Dấu `*` là giá trị nào cũng được:

```md
API:

- GET /users?page=2: lỗi 500 rồi thành công
- GET /users?q=*: chậm 3 giây
```

Các lần gọi khác vẫn bình thường. Cách này dùng được với rỗng, chậm, mất mạng và lỗi. Muốn đổi số dòng hay nội dung từng dòng thì ghi cho cả API.

Cần nội dung cụ thể thì viết JSON ở dòng dưới, chỉ ghi trường cần đổi:

```md
API:

- GET /users: 2 dòng
  [{ "name": "Một cái tên rất dài" }, { "status": "locked" }]
```

Test case cần hệ thống thật thì ghi `API thật: lý do` thay cho phần `API`.

## Cho cả team dùng luôn

Dev đưa file test case vào source thì ai mở app cũng thấy:

```ts
import testCases from './test-cases.md?raw'

export const config: PlaygroundConfig = {
  // …
  testCases,
}
```

Kết quả Đạt, Không đạt vẫn là của riêng mỗi người, nằm trong trình duyệt của họ.
