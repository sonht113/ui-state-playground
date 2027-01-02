import type { Session } from '../session.ts'
import { createSchemas, schemaOf } from '../spec/sample.ts'
import type { Named } from './missing.ts'

/** Shown to people as well. */
export const EXAMPLE = `## TC-001: Danh sách chưa có người dùng nào
Trang: /users
Điều kiện: Đã đăng nhập, hệ thống chưa có người dùng
Bước:
1. Mở màn hình Người dùng
Mong đợi:
- Hiện "Chưa có người dùng"
API:
- GET /users: rỗng`

const MORE = `## TC-002: Lưu bị lỗi, bấm lại thì được
Trang: /users/new
Điều kiện: Đã đăng nhập
Bước:
1. Điền form, bấm Lưu
2. Bấm Lưu lần nữa
Mong đợi:
- Lần đầu hiện thông báo lỗi, form giữ nguyên nội dung
- Lần sau hiện "Đã lưu"
API:
- POST /users: lỗi 500 rồi thành công

## TC-003: Tên rất dài và người dùng bị khóa
Trang: /users
Bước:
1. Mở màn hình Người dùng
Mong đợi:
- Tên dài được cắt bằng dấu ba chấm
- Người thứ hai có nhãn "Đã khóa"
API:
- GET /users: 2 dòng
  [{ "name": "Nguyễn Hoàng Thị Minh Phương Thảo Nguyên" }, { "status": "locked" }]

## TC-004: Nhận email xác nhận
Trang: /register
Bước:
1. Đăng ký bằng email mới
Mong đợi:
- Có email xác nhận trong hộp thư
API thật: phải gửi email thật`

type About = Pick<Session, 'api' | 'presets' | 'describe'>

/** What an API answers with, from a scenario of the app when no file says so. No values. */
function describeAnswer(alias: string, { presets, describe }: About): string {
  const known = describe(alias)
  if (known) return known
  const [{ fixtures, rules }] = presets
  const answers = rules.filter(({ endpoint }) => endpoint === alias)
  const [answer] = answers.flatMap(({ responses }) => responses)
  if (!answer) return ''
  const say = (value: unknown) => createSchemas({}, 'vi').describe(schemaOf(value))
  const { fixture, body } = answer
  const [row] = fixture === undefined ? [] : (fixtures[fixture] ?? [])
  if (row) return `danh sách, mỗi dòng: ${say(row)}`
  return body === undefined ? '' : say(body)
}

/**
 * Asks an AI to write test cases the way the panel reads them. Holds names of APIs and their fields,
 * and never the values. With `only` it asks for those test cases of the sheet.
 */
export function promptFor(
  sheet: string,
  session: About,
  visited: Readonly<Record<string, readonly string[]>>,
  only: readonly Named[] = [],
): string {
  const { endpoints, prefix } = session.api
  const short = (path: string) => `/${path.slice(prefix.length)}`
  const callOf = (alias: string) => {
    const api = endpoints[alias]
    return api ? `${api.method} ${short(api.path)}` : undefined
  }
  const apis = Object.entries(endpoints).map(([alias, { label }]) => {
    const answer = describeAnswer(alias, session)
    const name = label && label !== callOf(alias) ? ` (${label})` : ''
    return `- ${callOf(alias)}${name}${answer && `: ${answer}`}`
  })
  const pages = Object.entries(visited).map(([page, calls]) => {
    const known = calls.flatMap((call) => callOf(call) ?? [])
    return `- ${page}${known.length ? `: gọi ${known.join(', ')}` : ''}`
  })
  const amount = only.length
    ? `- Chỉ chuyển ${only.length} test case sau, đúng mã và thứ tự. Các test case khác đã có rồi, bỏ qua.
${only.map(({ code, title }) => `  - ${code}: ${title}`).join('\n')}`
    : '- Giữ đủ test case, đúng mã và thứ tự. Test case chưa có mã thì đặt TC-001, TC-002…'
  const fence = '````'
  return `Chuyển các test case ở cuối sang định dạng bên dưới. Tôi sẽ dán kết quả vào một công cụ giả lập API. Công cụ đọc phần "API" để cho màn hình đúng tình huống của test case.

# Cách trả lời
- Trả lời bằng đúng một khối code Markdown (mở và đóng bằng ${fence}), không viết gì ngoài khối đó.
${amount}
- Giữ nguyên ý của Bước và Mong đợi, không tự thêm yêu cầu.

# Định dạng
${fence}md
${EXAMPLE}

${MORE}
${fence}

# Phần "Trang"
Ghi địa chỉ trong app, thay id bằng :id, ví dụ /users/:id. Không đoán được địa chỉ thì ghi tên màn hình.${
    pages.length ? `\nCác trang đã biết:\n${pages.join('\n')}` : ''
  }

# Phần "API"
- Mỗi dòng: METHOD đường dẫn: API trả về gì. Chỉ ghi API phải trả về khác bình thường. Không có API nào như vậy thì ghi "API:" và để trống bên dưới.
- Trả về gì, chỉ dùng các cách ghi này:
  - rỗng
  - 3 dòng (danh sách có đúng 3 dòng)
  - chậm 3 giây (tối đa 10 giây)
  - mất mạng
  - lỗi 500, lỗi 403, lỗi 404, lỗi 422… (mã nào cũng được)
  - thành công
  - Ghép được, ví dụ: 50 dòng, chậm 2 giây
  - Đổi theo lần gọi, ví dụ: lỗi 500 rồi thành công
- Chỉ một trang, một bộ lọc hoặc lúc tìm kiếm bị khác, còn lần gọi khác vẫn bình thường, thì ghi thêm query. Ví dụ GET /users?page=2: lỗi 500, hoặc GET /users?q=*: chậm 3 giây (từ khóa nào cũng vậy). Có query thì chỉ dùng rỗng, chậm, mất mạng hoặc lỗi. Các trường hợp khác không ghi query.
- Cần nội dung cụ thể thì viết JSON ở dòng ngay dưới, chỉ ghi các trường cần đổi, tên trường đúng như danh sách API. Với lỗi thì JSON là nội dung lỗi.
- Không đưa tên, email, số điện thoại của người thật vào JSON.
- Server từ chối thì ghi mã lỗi mà server sẽ trả về, không cần hệ thống thật. Ví dụ trùng email: lỗi 409. Dữ liệu sai: lỗi 422. Sai mật khẩu: lỗi 401.
- Chỉ dùng API trong danh sách bên dưới. Test case cần API không có trong danh sách, hoặc kết quả nằm ngoài màn hình (email gửi đi, tiền bị trừ, dữ liệu trong database), thì thay phần "API:" bằng một dòng "API thật: lý do".

# Danh sách API
${apis.join('\n') || '(chưa có)'}

# Test case cần chuyển
${sheet.trim()}
`
}
