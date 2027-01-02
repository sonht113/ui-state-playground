import { expect, test } from 'vitest'
import { pageIn, parseCases } from './parse.ts'

const read = (text: string) => {
  const { cases, notes } = parseCases(text)
  expect(notes).toEqual([])
  return cases
}

const ANSWER = `Đây là kết quả:

\`\`\`md
## TC-001: Danh sách rỗng
Trang: /users
Điều kiện: Hệ thống chưa có người dùng nào
Bước:
1. Mở màn hình Người dùng
2. Nhìn bảng: phải trống
Mong đợi:
- Hiện "Chưa có người dùng"
API:
- GET /users: rỗng

## TC-002: Tên quá dài
Trang: /users/:id
Bước:
1. Mở chi tiết
Mong đợi: Tên được cắt bằng dấu ba chấm
API:
- GET /users/:id: thành công
  \`\`\`json
  {
    "name": "Nguyễn Văn: A"
  }
  \`\`\`
- POST /users: lỗi 422 {"message": "Trùng"}

## TC-003: Nhận email xác nhận
Trang: /register
Điều kiện: Không có
Bước:
1. Đăng ký
Mong đợi: Có email
API thật: cần gửi email thật
\`\`\`

Bạn dán lại vào panel nhé.`

test('reads what an AI answers', () => {
  const [empty, long, real, ...more] = read(ANSWER)
  expect(more).toEqual([])
  expect(empty).toEqual({
    key: 'tc-001',
    code: 'TC-001',
    title: 'Danh sách rỗng',
    page: '/users',
    screen: '',
    before: 'Hệ thống chưa có người dùng nào',
    steps: '1. Mở màn hình Người dùng\n2. Nhìn bảng: phải trống',
    expected: '- Hiện "Chưa có người dùng"',
    apis: [{ call: 'GET /users', text: 'rỗng' }],
  })
  expect(long).toMatchObject({
    page: '/users/:id',
    apis: [
      { call: 'GET /users/:id', text: 'thành công', data: { name: 'Nguyễn Văn: A' } },
      { call: 'POST /users', text: 'lỗi 422', data: { message: 'Trùng' } },
    ],
  })
  expect(real).toMatchObject({ page: '/register', before: '', real: 'cần gửi email thật' })
  expect(real).not.toHaveProperty('apis')
})

test('reads cells copied from a spreadsheet, with merged rows', () => {
  const sheet = [
    'STT\tMã TC\tMàn hình\tTên test case\tCác bước\tKết quả mong đợi\tKết quả thực tế',
    '1\tTC-01\t/orders\tSửa đơn\t"1. Mở đơn\n2. Bấm ""Sửa"""\tHiện form\tOK',
    '\t\t\t\t3. Lưu\tHiện thông báo\t',
    '2\tTC-02\tĐơn hàng\tXóa đơn\t1. Bấm xóa\tMất khỏi bảng\t',
  ].join('\n')
  expect(read(sheet)).toEqual([
    {
      key: 'tc-01',
      code: 'TC-01',
      title: 'Sửa đơn',
      page: '/orders',
      screen: '',
      before: '',
      steps: '1. Mở đơn\n2. Bấm "Sửa"\n3. Lưu',
      expected: 'Hiện form\nHiện thông báo',
    },
    expect.objectContaining({ key: 'tc-02', page: '', screen: 'Đơn hàng' }),
  ])
})

test.each([
  [
    'Markdown table',
    '| ID | Title | Steps | Expected result |\n|---|---|---|---|\n| A-1 | Empty list | Open it<br>Look | Nothing |',
  ],
  ['CSV', 'ID,Title,Steps,Expected result\nA-1,Empty list,"Open it\nLook",Nothing'],
  ['Japanese names', '番号\tテスト項目\t手順\t期待結果\nA-1\tEmpty list\t"Open it\nLook"\tNothing'],
  ['headings', '# Users\n## A-1 Empty list\n### Steps\nOpen it\nLook\n### Expected\nNothing'],
  ['text without marks', 'A-1: Empty list\nSteps:\nOpen it\nLook\nExpected: Nothing'],
])('reads a %s', (_, text) => {
  expect(read(text)).toEqual([
    expect.objectContaining({
      code: 'A-1',
      title: 'Empty list',
      steps: 'Open it\nLook',
      expected: 'Nothing',
    }),
  ])
})

test('says what is wrong with the text', () => {
  expect(parseCases('')).toEqual({ cases: [], notes: [] })
  expect(parseCases('Chào bạn').notes).toEqual([expect.stringContaining('Không thấy test case')])
  expect(parseCases('TC-01\tA\tB').notes).toEqual([expect.stringContaining('tiêu đề cột')])
  const twice = parseCases('## TC-1: A\nBước: x\n## TC-1: B\nBước: y')
  expect(twice.cases.map(({ key }) => key)).toEqual(['tc-1', 'tc-1-2'])
  expect(twice.notes).toEqual([expect.stringContaining('TC-1')])
})

test.each([
  ['Trang /users/12/edit nhé', '/users/:id/edit'],
  ['https://dev.example.com/users/{userId}?tab=1', '/users/:id'],
  ['Màn hình người dùng', ''],
  ['/', '/'],
])('finds the address in “%s”', (text, page) => expect(pageIn(text)).toBe(page))

test('reads an answer that came in parts, with or without their fences', () => {
  const part = (code: string) => `## ${code}: Tên\nBước:\n1. Mở\nAPI:\n- GET /users: rỗng\n`
  const fenced = (text: string) =>
    `Đây là phần này:\n\n\`\`\`\`md\n${text}\`\`\`\`\n\nCòn nữa nhé!\n`
  const codes = (text: string) => {
    const { cases, notes } = parseCases(text)
    expect(notes).toEqual([])
    expect(cases.every(({ apis }) => apis?.length === 1)).toBe(true)
    return cases.map(({ code }) => code)
  }
  const all = ['TC-1', 'TC-2', 'TC-3']
  expect(codes(fenced(part('TC-1')) + fenced(part('TC-2') + part('TC-3')))).toEqual(all)
  // Copied with the button of the chat, and then by hand.
  expect(codes(part('TC-1') + fenced(part('TC-2') + part('TC-3')))).toEqual(all)
  // The first one stopped in the middle, so it has no end.
  const stopped = `\`\`\`\`md\n${part('TC-1')}\n## TC-2: Tên\nBước:\n1. M`
  expect(codes(`${stopped}\n\n${fenced(part('TC-2') + part('TC-3'))}`)).toEqual(all)
  // The same part twice.
  expect(codes(part('TC-1') + part('TC-2') + part('TC-3') + part('TC-2'))).toEqual([
    'TC-1',
    'TC-3',
    'TC-2',
  ])
})

test('an API may be limited to what is behind the ?', () => {
  const [test] = read(
    `## TC-1: Trang 2
Bước:
1. Mở
API:
- GET /users?page=2: lỗi 500
- GET /users?q=*: chậm 3 giây
- GET /users?q=lan hương&page={page} → rỗng`,
  )
  expect(test?.apis).toEqual([
    { call: 'GET /users?page=2', text: 'lỗi 500' },
    { call: 'GET /users?q=*', text: 'chậm 3 giây' },
    { call: 'GET /users?q=lan hương&page={page}', text: 'rỗng' },
  ])
})
