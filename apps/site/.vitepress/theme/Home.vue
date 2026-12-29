<script setup lang="ts">
import { withBase } from 'vitepress'
import { onMounted, ref } from 'vue'

const INSTALL = 'npm install -D @ui-state-playground/core@beta'
const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(INSTALL)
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

const roles = [
  {
    who: 'Dev',
    what: 'Làm xong cả màn hình trước khi backend có API. Mở lại đúng lỗi QC gặp bằng một file.',
  },
  {
    who: 'QC',
    what: 'Tự tạo lỗi 500, mạng chậm, danh sách rỗng mà không phải nhờ ai sửa server.',
  },
  {
    who: 'Designer, PM',
    what: 'Xem thử các trạng thái ít gặp trên app thật, không phải trên hình vẽ.',
  },
]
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
    title: 'Mỗi tab một kịch bản',
    text: 'Đổi ở tab này không ảnh hưởng tab kia. Tải lại trang vẫn giữ kịch bản đang chạy.',
  },
  {
    title: 'Lỗi rồi thử lại được',
    text: 'Mỗi API trả lời theo lượt: lần đầu 500, lần sau 200. Xóa xong thì dòng đó mất thật trong dữ liệu giả.',
  },
]
</script>

<template>
  <div class="home">
    <section class="hero">
      <h1>Thấy mọi trạng thái của giao&nbsp;diện, chỉ bằng một lần bấm</h1>
      <p class="lead">
        Danh sách rỗng, mạng chậm, lỗi 500, không có quyền. UI State Playground gắn một panel nhỏ
        vào app React của bạn để đổi dữ liệu giả ngay trong trình duyệt.
      </p>
      <div class="actions">
        <a class="button main" :href="withBase('/guide/bat-dau')">Cài đặt trong 5 phút</a>
        <a class="button" href="#demo">Thử ngay bên dưới</a>
      </div>
      <div class="install">
        <code>{{ INSTALL }}</code>
        <button type="button" @click="copy">{{ copied ? 'Đã sao chép' : 'Sao chép' }}</button>
      </div>

      <div class="states" role="img" aria-label="Một màn hình ở năm trạng thái: có dữ liệu, rỗng, đang tải, lỗi 500 và không có quyền 403">
        <div class="state">
          <div class="screen">
            <i class="line" /><i class="line short" /><i class="line" /><i class="line short" />
          </div>
          <span class="tag good">3 dòng</span>
        </div>
        <div class="state">
          <div class="screen center"><span>Chưa có đơn nào</span></div>
          <span class="tag">rỗng</span>
        </div>
        <div class="state">
          <div class="screen wait">
            <i class="line" /><i class="line short" /><i class="line" /><i class="line short" />
          </div>
          <span class="tag slow">chờ 3 giây</span>
        </div>
        <div class="state">
          <div class="screen center"><span>Không tải được</span><em>Tải lại</em></div>
          <span class="tag bad">500</span>
        </div>
        <div class="state">
          <div class="screen center"><span>Bạn không có quyền xem</span></div>
          <span class="tag bad">403</span>
        </div>
      </div>
    </section>

    <section id="demo" class="demo">
      <h2>Thử ngay, không cần cài gì</h2>
      <p class="lead">Đây là app thật có gắn Playground, chạy trong trình duyệt của bạn.</p>
      <ol class="tries">
        <li>Bấm <b>Chưa có đơn nào</b> để xem danh sách rỗng.</li>
        <li>Bấm <b>Hủy đơn lỗi một lần rồi được</b>, rồi hủy một đơn hai lần.</li>
        <li>Bấm <b>Tạo kịch bản</b>, rồi <b>Lỗi server 500</b> để có kịch bản mới.</li>
      </ol>
      <div ref="frame" class="window">
        <div class="bar">
          <i /><i /><i />
          <span>app-cua-ban.test/don-hang</span>
          <a :href="demo" target="_blank" rel="noreferrer">Mở tab riêng</a>
        </div>
        <iframe v-if="near" :src="demo" title="Demo UI State Playground" allow="clipboard-write" />
        <div v-else class="placeholder" />
      </div>
    </section>

    <section>
      <h2>Mỗi người bớt một lần phải chờ nhau</h2>
      <dl class="roles">
        <div v-for="{ who, what } in roles" :key="who">
          <dt>{{ who }}</dt>
          <dd>{{ what }}</dd>
        </div>
      </dl>
    </section>

    <section class="split">
      <div>
        <h2>Gắn vào app mà không sửa code gọi API</h2>
        <p>
          App vẫn gọi <code>fetch</code> như bình thường. Bạn khai báo API nào được giả lập và mỗi
          kịch bản trả về gì. Còn lại panel lo.
        </p>
        <a class="more" :href="withBase('/guide/kich-ban')">Cách viết kịch bản</a>
      </div>
      <pre class="code"><code><b>scenarios</b>: [{
  <b>id</b>: 'retry',
  <b>name</b>: 'Lỗi một lần rồi được',
  <b>fixtures</b>: { orders: [{ id: 1042, total: 1890000 }] },
  <b>rules</b>: [{
    <b>endpoint</b>: 'orders.list',
    <b>responses</b>: [
      { status: <u>500</u> },
      { status: <s>200</s>, fixture: 'orders' },
    ],
    <b>afterLast</b>: 'repeatLast',
  }],
}]</code></pre>
    </section>

    <section class="split flip">
      <div class="chat" aria-label="Ví dụ nhờ Claude đổi dữ liệu">
        <p class="you">Cho tôi xem màn hình đơn hàng khi chưa có đơn nào.</p>
        <p class="claude">
          Tôi đã đề xuất kịch bản <b>Chưa có đơn nào</b>. Bạn bấm Xác nhận trong tab để áp dụng nhé.
        </p>
        <div class="approve">
          <span>Claude đề xuất <b>Chưa có đơn nào</b></span>
          <em>Xác nhận</em><em class="plain">Từ chối</em>
        </div>
      </div>
      <div>
        <h2>Nhờ Claude bằng tiếng Việt, bạn vẫn là người quyết định</h2>
        <p>
          Nối một tab với Claude qua MCP server chạy trên máy bạn. Claude chỉ đề xuất, tab chỉ đổi
          khi bạn bấm xác nhận. Không dùng Claude thì mọi thứ khác vẫn chạy đủ.
        </p>
        <a class="more" :href="withBase('/guide/claude')">Cách nối với Claude</a>
      </div>
    </section>

    <section>
      <h2>Những điều bạn có thể yên tâm</h2>
      <div class="promises">
        <div v-for="{ title, text } in promises" :key="title">
          <h3>{{ title }}</h3>
          <p>{{ text }}</p>
        </div>
      </div>
    </section>

    <section class="last">
      <h2>Màn hình của bạn trông thế nào khi API lỗi?</h2>
      <a class="button main" :href="withBase('/guide/bat-dau')">Cài đặt và xem thử</a>
      <p>Mã nguồn mở, giấy phép MIT. Bản beta, cần React 19 và Vite 8 trở lên.</p>
    </section>
  </div>
</template>

<style scoped>
.home {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
section {
  padding: 56px 0;
}
h1 {
  max-width: 17em;
  margin: 0;
  font-size: clamp(34px, 5.4vw, 60px);
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -0.035em;
  text-wrap: balance;
}
h2 {
  max-width: 22em;
  margin: 0 0 14px;
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
p,
dd,
li {
  margin: 0;
  line-height: 1.65;
  color: var(--vp-c-text-2);
}
.lead {
  max-width: 40em;
  font-size: 18px;
}
.hero {
  padding-top: 72px;
}
.hero .lead {
  margin: 22px 0 28px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.button {
  display: inline-block;
  padding: 11px 22px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  transition: border-color 0.15s;
}
.button:hover {
  border-color: var(--vp-c-brand-1);
}
.button.main {
  color: #fff;
  background: #6d28d9;
  border-color: #6d28d9;
}
.button.main:hover {
  background: #5b21b6;
}
.install {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  gap: 8px;
  margin-top: 18px;
  padding: 4px 4px 4px 16px;
  background: var(--vp-c-bg-alt);
  border-radius: 12px;
}
.install code {
  overflow-x: auto;
  font-size: 14px;
  white-space: nowrap;
}
.install button {
  flex: none;
  padding: 7px 14px;
  font-size: 14px;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  border-radius: 9px;
}
.install button:hover {
  background: var(--vp-c-brand-soft);
}
a:focus-visible,
button:focus-visible {
  outline: 3px solid #a78bfa;
  outline-offset: 2px;
}

.states {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
  margin-top: 64px;
}
.state {
  display: grid;
  gap: 12px;
  justify-items: start;
}
.screen {
  display: flex;
  width: 100%;
  height: 138px;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 18px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgb(20 16 35 / 0.05), 0 10px 28px rgb(20 16 35 / 0.06);
}
.center {
  align-items: center;
  text-align: center;
}
.screen em {
  padding: 3px 12px;
  font-size: 12px;
  font-style: normal;
  border: 1px solid var(--vp-c-divider);
  border-radius: 7px;
}
.line {
  width: 88%;
  height: 9px;
  background: var(--vp-c-text-2);
  border-radius: 5px;
}
.line.short {
  width: 52%;
  margin-bottom: 6px;
  opacity: 0.4;
}
.wait .line {
  background: var(--vp-c-divider);
  opacity: 1;
  animation: pulse 1.3s ease-in-out infinite alternate;
}
@keyframes pulse {
  to {
    opacity: 0.35;
  }
}
.tag {
  padding: 2px 11px;
  font-size: 13px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-alt);
  border-radius: 999px;
}
.good {
  color: var(--good);
  background: var(--good-bg);
}
.bad {
  color: var(--bad);
  background: var(--bad-bg);
}
.slow {
  color: var(--slow);
  background: var(--slow-bg);
}

.demo {
  scroll-margin-top: 64px;
}
.tries {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px 28px;
  margin: 26px 0 22px;
  padding: 0;
  list-style: none;
  counter-reset: try;
}
.tries li {
  padding-left: 38px;
  position: relative;
  font-size: 15px;
  counter-increment: try;
}
.tries li::before {
  content: counter(try);
  position: absolute;
  left: 0;
  top: 0;
  width: 26px;
  height: 26px;
  font-size: 13px;
  font-weight: 700;
  line-height: 26px;
  text-align: center;
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  border-radius: 50%;
}
.tries b {
  color: var(--vp-c-text-1);
}
.window {
  overflow: hidden;
  background: var(--vp-c-bg-alt);
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  box-shadow: 0 2px 6px rgb(20 16 35 / 0.06), 0 28px 70px rgb(20 16 35 / 0.14);
}
.bar {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 16px;
  font-size: 13px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.bar i {
  width: 11px;
  height: 11px;
  background: var(--vp-c-divider);
  border-radius: 50%;
}
.bar span {
  flex: 1;
  overflow: hidden;
  margin-left: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--vp-c-text-2);
}
.bar a,
.more {
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
.bar a:hover,
.more:hover {
  text-decoration: underline;
}
iframe,
.placeholder {
  display: block;
  width: 100%;
  height: 690px;
  border: 0;
  /* The page inside follows the system, not the switch of this site. */
  color-scheme: light dark;
}

.roles {
  display: grid;
  margin: 28px 0 0;
}
.roles div {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 8px 32px;
  padding: 20px 0;
  border-top: 1px solid var(--vp-c-divider);
}
dt {
  font-size: 18px;
  font-weight: 600;
}
dd {
  max-width: 42em;
  font-size: 17px;
}

.split {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  align-items: center;
  gap: 56px;
}
.flip {
  grid-template-columns: 1.15fr 1fr;
}
.split p {
  font-size: 17px;
}
.split p code {
  padding: 2px 6px;
  font-size: 0.88em;
  background: var(--vp-c-bg-alt);
  border-radius: 6px;
}
.more {
  display: inline-block;
  margin-top: 16px;
}
.code {
  margin: 0;
  padding: 26px;
  overflow-x: auto;
  font-size: 14px;
  line-height: 1.75;
  color: #d9d4ea;
  background: #1d1a29;
  border-radius: 16px;
}
.code b {
  font-weight: 400;
  color: #c4b5fd;
}
.code u {
  text-decoration: none;
  color: #fca5a5;
}
.code s {
  text-decoration: none;
  color: #86efac;
}
.chat {
  display: grid;
  gap: 12px;
  padding: 26px;
  background: var(--vp-c-bg-alt);
  border-radius: 16px;
}
.chat p {
  max-width: 88%;
  padding: 11px 16px;
  font-size: 15px;
  color: var(--vp-c-text-1);
  border-radius: 14px;
}
.you {
  justify-self: end;
  background: var(--vp-c-brand-soft);
}
.claude {
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
}
.approve {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 13px 16px;
  font-size: 14px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 14px;
}
.approve span {
  flex: 1 1 180px;
}
.approve em {
  padding: 5px 13px;
  font-style: normal;
  font-weight: 600;
  color: #fff;
  background: #6d28d9;
  border: 1px solid #6d28d9;
  border-radius: 9px;
}
.approve .plain {
  color: inherit;
  background: none;
  border-color: var(--vp-c-divider);
}

.promises {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px 56px;
  margin-top: 28px;
}
h3 {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
}
.last {
  padding: 72px 0 96px;
  text-align: center;
}
.last h2 {
  margin: 0 auto 24px;
}
.last p {
  margin-top: 20px;
  font-size: 14px;
}

@media (max-width: 860px) {
  section {
    padding: 40px 0;
  }
  .hero {
    padding-top: 40px;
  }
  .states {
    grid-template-columns: repeat(5, 172px);
    margin-inline: -24px;
    padding: 0 24px 28px;
    overflow-x: auto;
    margin-top: 40px;
  }
  .tries,
  .split,
  .promises,
  .roles div {
    grid-template-columns: minmax(0, 1fr);
  }
  .split {
    gap: 28px;
  }
  .flip > :first-child {
    order: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .wait .line {
    animation: none;
  }
}
</style>
