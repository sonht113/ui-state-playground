import { defineConfig } from 'vitepress'

const REPO = 'https://github.com/sonht113/ui-state-playground'
const BASE = '/ui-state-playground/'
const DESCRIPTION =
  'Xem mọi trạng thái của giao diện React bằng dữ liệu giả: rỗng, chậm, lỗi, không có quyền. Đổi bằng một lần bấm, không đụng tới API thật.'

/** Without accents, so an address can be typed and a search works either way. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

const guide = [
  {
    text: 'Bắt đầu',
    items: [
      { text: 'Playground là gì', link: '/guide/gioi-thieu' },
      { text: 'Cài đặt trong 5 phút', link: '/guide/bat-dau' },
      { text: 'Viết kịch bản', link: '/guide/kich-ban' },
    ],
  },
  {
    text: 'Sử dụng',
    items: [
      { text: 'Dùng panel', link: '/guide/panel' },
      { text: 'Nhập file API', link: '/guide/file-api' },
      { text: 'Test theo test case', link: '/guide/test-case' },
      { text: 'Chuyển lỗi cho dev', link: '/guide/chia-se-loi' },
      { text: 'Dùng với Claude', link: '/guide/claude' },
    ],
  },
  {
    text: 'Tra cứu',
    items: [
      { text: 'Cấu hình', link: '/guide/cau-hinh' },
      { text: 'Xử lý sự cố', link: '/guide/xu-ly-su-co' },
      { text: 'Nhật ký thay đổi', link: '/guide/nhat-ky-thay-doi' },
    ],
  },
]

export default defineConfig({
  lang: 'vi',
  title: 'UI State Playground',
  description: DESCRIPTION,
  base: BASE,
  cleanUrls: true,
  srcExclude: ['demo/**', 'public/**'],
  sitemap: { hostname: `https://sonht113.github.io${BASE}` },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${BASE}logo.svg` }],
    ['meta', { name: 'theme-color', content: '#6d28d9' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'UI State Playground' }],
    ['meta', { property: 'og:description', content: DESCRIPTION }],
  ],
  markdown: {
    // Code is dark in both modes, on the background set in style.css.
    theme: { light: 'catppuccin-mocha', dark: 'catppuccin-mocha' },
    anchor: {
      slugify: (text) =>
        plain(text)
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Cài đặt', link: '/guide/bat-dau' },
      { text: 'Hướng dẫn', link: '/guide/panel', activeMatch: '/guide/(?!bat-dau|claude)' },
      { text: 'Claude', link: '/guide/claude' },
      { text: 'Demo', link: '/#demo' },
      { text: 'npm', link: 'https://www.npmjs.com/package/@ui-state-playground/core' },
    ],
    sidebar: { '/guide/': guide },
    socialLinks: [{ icon: 'github', link: REPO }],
    editLink: { pattern: `${REPO}/edit/master/apps/site/:path`, text: 'Sửa trang này trên GitHub' },
    outline: { label: 'Trong trang này', level: [2, 3] },
    docFooter: { prev: 'Trang trước', next: 'Trang sau' },
    darkModeSwitchLabel: 'Giao diện tối',
    lightModeSwitchTitle: 'Chuyển sang giao diện sáng',
    darkModeSwitchTitle: 'Chuyển sang giao diện tối',
    sidebarMenuLabel: 'Mục lục',
    returnToTopLabel: 'Lên đầu trang',
    skipToContentLabel: 'Tới nội dung chính',
    notFound: {
      title: 'Không có trang này',
      quote: 'Địa chỉ có thể đã đổi hoặc gõ nhầm.',
      linkText: 'Về trang chủ',
      linkLabel: 'Về trang chủ',
    },
    search: {
      provider: 'local',
      options: {
        // Sent to the browser as text, so it cannot use `plain` from above.
        miniSearch: {
          options: {
            processTerm: (term) =>
              term
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/đ/gi, 'd')
                .toLowerCase(),
          },
        },
        translations: {
          button: { buttonText: 'Tìm kiếm', buttonAriaLabel: 'Tìm kiếm' },
          modal: {
            displayDetails: 'Hiện chi tiết',
            resetButtonTitle: 'Xóa từ khóa',
            backButtonTitle: 'Đóng',
            noResultsText: 'Không tìm thấy',
            footer: { selectText: 'mở', navigateText: 'di chuyển', closeText: 'đóng' },
          },
        },
      },
    },
  },
})
