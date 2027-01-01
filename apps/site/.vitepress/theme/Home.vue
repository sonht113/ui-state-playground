<script setup lang="ts">
import { withBase } from 'vitepress'
import { onMounted, ref } from 'vue'
import HeroDemo from './HeroDemo.vue'

const REPO = 'https://github.com/sonht113/ui-state-playground'

const tone = ref('good')

const MANAGERS = { npm: 'npm install', pnpm: 'pnpm add', yarn: 'yarn add' }
const manager = ref<keyof typeof MANAGERS>('npm')
const copied = ref(false)
async function copy() {
  try {
    const command = `${MANAGERS[manager.value]} -D @ui-state-playground/core@beta`
    await navigator.clipboard.writeText(command)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    // The command stays selectable by hand.
  }
}

// The frame starts a service worker, so it loads only when it comes near the window.
const frame = ref<HTMLElement>()
const near = ref(false)
onMounted(() => {
  const watcher = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      near.value = true
      watcher.disconnect()
    },
    { rootMargin: '400px' },
  )
  if (frame.value) watcher.observe(frame.value)
})
const demo = withBase('/demo/index.html')
/** The page that the demo shows. It tells when that changes. */
const address = ref('/')

const promises = [
  {
    title: 'API thật không bị gọi',
    text: 'Request dưới đường dẫn bạn khai báo được trả lời ngay trong trình duyệt. Thứ không có trong kịch bản thì bị chặn và báo 501.',
  },
  {
    title: 'Không lọt vào bản phát hành',
    text: 'Playground chỉ có mặt khi bạn build với VITE_PLAYGROUND=1. Bản thường không chứa dòng nào của nó.',
  },
  {
    title: 'Không sửa code gọi API',
    text: 'App vẫn dùng fetch, axios hay React Query như cũ.',
  },
  {
    title: 'Mỗi tab một kịch bản',
    text: 'Đổi ở tab này không ảnh hưởng tab kia. Tải lại trang vẫn giữ kịch bản đang chạy.',
  },
]
</script>

<template>
  <div class="home">
    <section class="hero" :data-tone="tone">
      <div class="frame hero-grid">
        <div>
          <h1>Thấy <em>màn hình lỗi</em> <br />trước người dùng</h1>
          <p class="lead">
            Lỗi 500, mạng chậm, danh sách rỗng, không có quyền. Gắn một panel nhỏ vào app React để
            đổi dữ liệu giả ngay trong trình duyệt, không đụng tới API thật.
          </p>
          <div class="actions">
            <a class="button main" :href="withBase('/guide/bat-dau')">Cài đặt trong 5 phút</a>
            <a class="button" href="#demo">Thử trên app thật</a>
          </div>
          <p class="note">Cần React 18 và Vite 7 trở lên. Mã nguồn mở, giấy phép MIT.</p>
        </div>
        <HeroDemo @tone="tone = $event" />
      </div>
    </section>

    <section id="demo" class="band">
      <div class="frame">
        <h2>Thử trên app thật, không cần cài gì</h2>
        <p class="about">
          Góc Máy là app quản lý một tiệm bán đồ bàn làm việc, có 6 màn hình và 13 API, viết bằng
          React Router và TanStack Query. App này không có backend, mọi API đều do Playground trả
          lời.
        </p>
        <dl class="tries">
          <div>
            <dt>Xem tiệm khi chưa có gì</dt>
            <dd>Bấm <b>Tiệm mới mở, chưa có gì</b>, rồi mở từng màn hình.</dd>
          </div>
          <div>
            <dt>Một phần hỏng, phần khác vẫn chạy</dt>
            <dd>Ở Tổng quan, bấm <b>Chỉ phần doanh thu bị lỗi</b>.</dd>
          </div>
          <div>
            <dt>Đổi vai trò người dùng</dt>
            <dd>Bấm <b>Nhân viên chỉ được xem</b>, các nút thêm, sửa, xóa biến mất.</dd>
          </div>
          <div>
            <dt>Lưu hỏng thì số có quay về không</dt>
            <dd>Mở Sản phẩm, bấm <b>Sửa tồn kho bị lỗi</b>, rồi bấm dấu cộng ở một dòng.</dd>
          </div>
          <div>
            <dt>Hết hàng đúng lúc gửi đơn</dt>
            <dd>Mở Đơn hàng, bấm Tạo đơn, rồi làm theo <b>Hết hàng đúng lúc gửi đơn</b>.</dd>
          </div>
          <div>
            <dt>Tự tạo một tình huống</dt>
            <dd>Bấm <b>Lỗi 500</b> ở API bất kỳ trong nhóm <b>Cho màn hình này</b>.</dd>
          </div>
        </dl>
        <div ref="frame" class="window">
          <div class="bar">
            <span>goc-may.test{{ address }}</span>
            <a :href="`${REPO}/tree/master/apps/site/demo`" target="_blank" rel="noreferrer"
              >Mã nguồn</a
            >
            <a :href="`${demo}#${address}`" target="_blank" rel="noreferrer">Mở tab riêng</a>
          </div>
          <iframe
            v-if="near"
            :src="demo"
            title="Demo UI State Playground"
            allow="clipboard-write"
            @page="address = $event.detail"
          />
          <div v-else class="placeholder" />
        </div>
      </div>
    </section>

    <section class="frame setup">
      <div>
        <h2>Gắn vào app qua ba file</h2>
        <p>
          Cài package, khai báo API nào được giả lập, rồi khởi động trước khi hiện app. Chỉ cần viết
          kịch bản bình thường, các trạng thái còn lại tạo được ngay trong panel.
        </p>
        <div class="install">
          <div class="managers" role="group" aria-label="Trình quản lý package">
            <button
              v-for="(_, name) in MANAGERS"
              :key="name"
              type="button"
              :aria-pressed="manager === name"
              @click="manager = name"
            >
              {{ name }}
            </button>
            <button type="button" class="copy" @click="copy">
              {{ copied ? 'Đã sao chép' : 'Sao chép' }}
            </button>
          </div>
          <code>{{ MANAGERS[manager] }} -D @ui-state-playground/core@beta</code>
        </div>
        <a class="more" :href="withBase('/guide/bat-dau')">Hướng dẫn từng bước</a>
      </div>
      <!-- The files come from index.md, so they are highlighted like the rest of the guide. -->
      <div class="vp-doc files"><slot /></div>
    </section>

    <section class="frame">
      <h2>Từ lúc gặp lỗi tới lúc sửa xong</h2>
      <div class="cards">
        <a class="card wide" :href="withBase('/guide/panel#tao-kich-ban')">
          <h3>Tạo đúng tình huống bạn cần</h3>
          <p>Chọn một mẫu và chạy ngay, hoặc tự soạn từng API trả về gì.</p>
          <div class="art chips" aria-hidden="true">
            <span class="tag">Danh sách rỗng</span>
            <span class="tag slow">Tải chậm 3 giây</span>
            <span class="tag bad">Mất mạng</span>
            <span class="tag bad">Lỗi server 500</span>
            <span class="tag bad">Lỗi 500, thử lại thì được</span>
            <span class="tag bad">Không có quyền 403</span>
            <span class="tag own">Tự soạn</span>
          </div>
        </a>
        <a class="card" :href="withBase('/guide/panel#xem-app-da-goi-gi')">
          <h3>Biết app đã gọi gì</h3>
          <p>Từng lượt gọi và mã trả về, kể cả khi app tự gọi lại.</p>
          <div class="art log" aria-hidden="true">
            <span><code>orders.cancel</code> lượt 2 <i class="tag good">204</i></span>
            <span><code>orders.cancel</code> lượt 1 <i class="tag bad">500</i></span>
            <span><code>orders.list</code> lượt 1 <i class="tag good">200</i></span>
          </div>
        </a>
        <a class="card" :href="withBase('/guide/chia-se-loi')">
          <h3>Gửi lỗi cho dev bằng một file</h3>
          <p>Dev nhập file là mở lại đúng tình huống QC gặp.</p>
          <div class="art ticket" aria-hidden="true">
            <code>huy-don-loi-500.json</code>
            <span><b>Các bước</b> Hủy đơn #1042</span>
            <span><b>Thực tế</b> Màn hình trắng</span>
            <span><b>Mong đợi</b> Báo lỗi, cho thử lại</span>
          </div>
        </a>
        <a class="card wide" :href="withBase('/guide/claude')">
          <h3>Nhờ Claude, bạn vẫn là người quyết định</h3>
          <p>Tab chỉ đổi khi bạn bấm xác nhận. Không có Claude vẫn dùng đủ mọi thứ.</p>
          <div class="art chat" aria-hidden="true">
            <span class="you">Cho tôi xem màn hình khi chưa có đơn nào.</span>
            <span class="ask">
              <span>Claude đề xuất <b>Chưa có đơn nào</b></span>
              <i>Xác nhận</i><i class="plain">Từ chối</i>
            </span>
          </div>
        </a>
      </div>
    </section>

    <section class="frame">
      <h2>App thật của bạn vẫn nguyên vẹn</h2>
      <dl class="rows">
        <div v-for="{ title, text } in promises" :key="title">
          <dt>{{ title }}</dt>
          <dd>{{ text }}</dd>
        </div>
      </dl>
    </section>

    <footer>
      <div class="frame foot">
        <div>
          <p class="brand">
            <img :src="withBase('/logo.svg')" alt="" width="28" height="28" />UI State Playground
          </p>
          <p>Xem mọi trạng thái của giao diện React bằng dữ liệu giả.</p>
        </div>
        <nav aria-label="Liên kết cuối trang">
          <a :href="withBase('/guide/bat-dau')">Cài đặt</a>
          <a :href="withBase('/guide/cau-hinh')">Cấu hình</a>
          <a :href="withBase('/guide/xu-ly-su-co')">Xử lý sự cố</a>
          <a href="https://www.npmjs.com/package/@ui-state-playground/core">npm</a>
          <a :href="REPO">GitHub</a>
          <a :href="`${REPO}/blob/master/LICENSE`">Giấy phép MIT</a>
        </nav>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.frame {
  width: min(100% - 64px, 1216px);
  margin-inline: auto;
}
section {
  padding-block: clamp(56px, 7.5vw, 104px);
}
/* Two plain sections need no more space than one has around it. */
section.frame + section.frame {
  padding-top: 0;
}
h1 {
  margin: 0;
  font-size: clamp(42px, 4.6vw, 60px);
  font-weight: 800;
  line-height: 1.14;
  letter-spacing: -0.05em;
}
h1 em {
  font-style: normal;
  color: var(--vp-c-brand-1);
  transition: color 0.4s;
}
h2 {
  max-width: 18em;
  margin: 0;
  font-size: clamp(28px, 3.2vw, 42px);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.04em;
  text-wrap: balance;
}
h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.02em;
}
p,
dd {
  margin: 0;
  line-height: 1.65;
  text-wrap: pretty;
  color: var(--vp-c-text-2);
}
dt {
  font-weight: 600;
}
a:focus-visible,
button:focus-visible {
  outline: 3px solid #a78bfa;
  outline-offset: 3px;
}

.hero {
  --glow: #7c3aed;
  position: relative;
  isolation: isolate;
  overflow: clip;
  padding-block: clamp(40px, 5.5vw, 80px) clamp(56px, 6vw, 88px);
  border-bottom: 1px solid var(--vp-c-divider);
}
.hero::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  background: radial-gradient(var(--dots) 1px, transparent 1px) 0 0 / 18px 18px;
  mask-image: linear-gradient(90deg, transparent 30%, #000 85%);
}
/* The light behind the app takes the colour of the state it is in. */
.hero::after {
  content: '';
  position: absolute;
  z-index: -2;
  top: 8%;
  right: -4%;
  width: 58%;
  height: 84%;
  background: var(--glow);
  border-radius: 50%;
  opacity: 0.16;
  filter: blur(90px);
  transition: background-color 0.6s;
}
.hero[data-tone='slow'] {
  --glow: #f59e0b;
}
.hero[data-tone='slow'] em {
  color: var(--slow);
}
.hero[data-tone='bad'] {
  --glow: #ef4444;
}
.hero[data-tone='bad'] em {
  color: var(--bad);
}
.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  align-items: center;
  gap: clamp(32px, 4.5vw, 68px);
}
.lead {
  max-width: 27em;
  margin: 24px 0 30px;
  font-size: 18px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.button {
  display: inline-flex;
  min-height: 50px;
  align-items: center;
  padding: 0 22px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.button:hover {
  border-color: var(--vp-c-brand-1);
}
.button.main {
  color: #fff;
  background: #6d28d9;
  border-color: #6d28d9;
  box-shadow: 0 8px 20px -6px rgb(109 40 217 / 0.5);
}
.button.main:hover {
  background: #5b21b6;
}
.note {
  margin-top: 20px;
  font-size: 14px;
}

.band {
  background: var(--vp-c-bg-alt);
  border-bottom: 1px solid var(--vp-c-divider);
  scroll-margin-top: var(--vp-nav-height);
}
.about {
  max-width: 54em;
  margin-top: 16px;
  font-size: 17px;
}
.tries {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 22px 36px;
  margin: 30px 0 36px;
}
.tries b {
  font-weight: 600;
  color: var(--vp-c-text-1);
}
.tries dd {
  margin-top: 4px;
  font-size: 15px;
}
.window {
  overflow: hidden;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 18px;
  box-shadow: 0 30px 80px -30px rgb(33 20 75 / 0.35);
}
.bar {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 20px;
  font-size: 14px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.bar span {
  flex: 1;
  overflow: hidden;
  font: 13px / 1.5 var(--vp-font-family-mono);
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--vp-c-text-2);
}
.bar a,
.more {
  flex: none;
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
.bar a:hover,
.more:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
iframe,
.placeholder {
  display: block;
  width: 100%;
  height: 690px;
  border: 0;
  color-scheme: light;
}
.dark iframe {
  color-scheme: dark;
}

.setup {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  align-items: start;
  gap: clamp(32px, 5vw, 76px);
}
.setup > :first-child {
  position: sticky;
  top: calc(var(--vp-nav-height) + 40px);
}
.setup p {
  margin: 18px 0 26px;
  font-size: 17px;
}
.install {
  overflow: hidden;
  margin-bottom: 22px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
}
.managers {
  display: flex;
  gap: 4px;
  padding: 6px;
  background: var(--vp-c-bg-alt);
  border-bottom: 1px solid var(--vp-c-divider);
}
.managers button {
  padding: 5px 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  border: 1px solid transparent;
  border-radius: 9px;
}
.managers button:hover {
  color: var(--vp-c-text-1);
}
.managers button[aria-pressed='true'] {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border-color: var(--vp-c-divider);
}
.managers .copy {
  margin-left: auto;
  color: var(--vp-c-brand-1);
}
.install code {
  display: block;
  overflow-x: auto;
  padding: 16px 18px;
  font-size: 14px;
  white-space: nowrap;
}
.files {
  min-width: 0;
}
.files :deep(.vp-code-group) {
  margin: 0;
}
/* Files differ in length, and changing between them should not move the page. */
.files :deep(div[class*='language-']) {
  min-height: 574px;
}

.cards {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 18px;
  margin-top: 40px;
}
.card {
  display: flex;
  grid-column: span 5;
  flex-direction: column;
  padding: 28px;
  background: var(--vp-c-bg-alt);
  border: 1px solid var(--vp-c-divider);
  border-radius: 18px;
  transition: border-color 0.15s;
}
.card.wide {
  grid-column: span 7;
}
.card:hover {
  border-color: var(--vp-c-brand-1);
}
.card:hover h3 {
  color: var(--vp-c-brand-1);
}
.card p {
  margin: 6px 0 28px;
}
.art {
  margin-top: auto;
  font-size: 14px;
}
.tag {
  padding: 2px 11px;
  font-size: 13px;
  font-style: normal;
  font-weight: 600;
  color: var(--vp-c-text-2);
  background: var(--plain-bg);
  border-radius: 999px;
}
.tag.good {
  color: var(--good);
  background: var(--good-bg);
}
.tag.slow {
  color: var(--slow);
  background: var(--slow-bg);
}
.tag.bad {
  color: var(--bad);
  background: var(--bad-bg);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.chips .tag {
  padding: 8px 16px;
  font-size: 15px;
}
.chips .own {
  color: #fff;
  background: #6d28d9;
}
.log,
.ticket {
  display: grid;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
}
.log span {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  color: var(--vp-c-text-2);
}
.log span + span {
  border-top: 1px solid var(--vp-c-divider);
}
.log code {
  color: var(--vp-c-text-1);
}
.log .tag {
  margin-left: auto;
}
.ticket {
  gap: 6px;
  padding: 16px;
}
.ticket code {
  justify-self: start;
  margin-bottom: 6px;
  padding: 4px 10px;
  font-size: 13px;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  border-radius: 7px;
}
.ticket span {
  display: grid;
  grid-template-columns: 5.6em 1fr;
  color: var(--vp-c-text-2);
}
.ticket b {
  font-weight: 600;
  color: var(--vp-c-text-1);
}
.chat {
  display: grid;
  gap: 12px;
}
.you {
  justify-self: end;
  padding: 10px 16px;
  background: var(--vp-c-brand-soft);
  border-radius: 14px 14px 4px 14px;
}
.ask {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 12px 18px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 14px;
}
.ask span {
  flex: 1 1 190px;
}
.ask i {
  padding: 6px 14px;
  font-style: normal;
  font-weight: 600;
  color: #fff;
  background: #6d28d9;
  border: 1px solid #6d28d9;
  border-radius: 9px;
}
.ask .plain {
  color: inherit;
  background: none;
  border-color: var(--vp-c-divider);
}

.rows {
  margin: 36px 0 0;
}
.rows div {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: 6px clamp(32px, 5vw, 76px);
  padding: 22px 0;
  border-top: 1px solid var(--vp-c-divider);
}
.rows dt {
  font-size: 18px;
}

footer {
  padding: 36px 0;
  background: var(--vp-c-bg-alt);
  border-top: 1px solid var(--vp-c-divider);
}
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 24px 48px;
  font-size: 14px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--vp-c-text-1);
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
}
nav a {
  padding-block: 4px;
  color: var(--vp-c-text-2);
}
nav a:hover {
  color: var(--vp-c-brand-1);
}

/* Below this width the orders no longer fit beside the panel. */
@media (max-width: 1099px) {
  .hero-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .play {
    max-width: 720px;
  }
  h1 {
    font-size: clamp(30px, 10vw, 60px);
  }
  .hero::after {
    top: 45%;
    right: 10%;
    width: 80%;
    height: 50%;
  }
  .hero::before {
    mask-image: linear-gradient(transparent 30%, #000 80%);
  }
}
@media (max-width: 940px) {
  .setup {
    grid-template-columns: minmax(0, 1fr);
  }
  .setup > :first-child {
    position: static;
  }
  .card,
  .card.wide {
    grid-column: span 12;
  }
}
@media (max-width: 720px) {
  .frame {
    width: calc(100% - 40px);
  }
  .tries,
  .rows div {
    grid-template-columns: minmax(0, 1fr);
  }
  .card {
    padding: 22px;
  }
  .files :deep(div[class*='language-']) {
    min-height: 0;
  }
}
/* Below this width VitePress runs code to the edges, which are closer here. */
@media (max-width: 639px) {
  .files :deep(.tabs),
  .files :deep(div[class*='language-']) {
    margin-inline: -20px;
  }
}
@media (prefers-reduced-motion: reduce) {
  h1 em,
  .hero::after {
    transition: none;
  }
}
</style>
