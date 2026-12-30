<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

type Tone = 'good' | 'plain' | 'slow' | 'bad'
type Screen = 'rows' | 'empty' | 'wait' | 'error' | 'denied'

const SCENARIOS = [
  { id: 'normal', name: 'Bình thường', tag: '3 dòng', tone: 'good', screen: 'rows', status: 200 },
  {
    id: 'empty',
    name: 'Chưa có đơn nào',
    tag: 'rỗng',
    tone: 'plain',
    screen: 'empty',
    status: 200,
  },
  { id: 'slow', name: 'Mạng chậm', tag: 'chờ 3 giây', tone: 'slow', screen: 'wait', status: 0 },
  {
    id: 'retry',
    name: 'Lỗi rồi thử lại được',
    tag: 'lỗi 500 rồi được',
    tone: 'bad',
    screen: 'error',
    status: 500,
  },
  {
    id: 'denied',
    name: 'Không có quyền',
    tag: 'không có quyền',
    tone: 'bad',
    screen: 'denied',
    status: 403,
  },
] as const satisfies {
  id: string
  name: string
  tag: string
  tone: Tone
  screen: Screen
  status: number
}[]
type Scenario = (typeof SCENARIOS)[number]

const ORDERS = [
  { who: 'Nguyễn Minh Anh', what: '#1042 · Bàn phím cơ', sum: '1.890.000 ₫' },
  { who: 'Trần Lan Hương', what: '#1043 · Tai nghe', sum: '750.000 ₫' },
  { who: 'Lê Quốc Bảo', what: '#1044 · Màn hình 27 inch', sum: '5.490.000 ₫' },
]

const emit = defineEmits<{ tone: [Tone] }>()
const current = ref<Scenario>(SCENARIOS[0])
const screen = ref<Screen>('rows')
const status = ref(200)
const turn = ref(1)
const touched = ref(false)
const count = computed(() => ({ rows: '3 đơn', empty: '0 đơn' })[screen.value as string] ?? '')

let timers: ReturnType<typeof setTimeout>[] = []
const stop = () => {
  for (const timer of timers) clearTimeout(timer)
  timers = []
}
const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))

function answer(next: Screen, code: number, tone: Tone) {
  screen.value = next
  status.value = code
  emit('tone', tone)
}
function run(scenario: Scenario) {
  current.value = scenario
  turn.value = 1
  answer(scenario.screen, scenario.status, scenario.tone)
}
function pick(scenario: Scenario) {
  touched.value = true
  stop()
  run(scenario)
  // It really takes as long as its label says.
  if (scenario.id === 'slow') later(3000, () => answer('rows', 200, 'good'))
}
function secondTurn() {
  turn.value = 2
  answer('rows', 200, 'good')
}
function retry() {
  touched.value = true
  stop()
  secondTurn()
}

// Shows once that the list drives the screen, in under five seconds, then waits for the visitor.
onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  later(1400, () => run(SCENARIOS[1]))
  later(2700, () => run(SCENARIOS[3]))
  later(4000, secondTurn)
})
onBeforeUnmount(stop)
</script>

<template>
  <figure class="play">
    <div class="stage" @pointerenter="stop" @focusin="stop">
      <div class="app">
        <div class="address">localhost:5173/don-hang</div>
        <div class="page" :aria-live="touched ? 'polite' : 'off'">
          <p class="title">
            Đơn hàng <span>{{ count }}</span>
          </p>
          <ul v-if="screen === 'rows'" :key="`${current.id}-${turn}`" class="orders">
            <li v-for="{ who, what, sum } in ORDERS" :key="what">
              <div>
                <b>{{ who }}</b>
                <small>{{ what }}</small>
              </div>
              <span class="sum">{{ sum }}</span>
            </li>
          </ul>
          <div v-else-if="screen === 'wait'" class="orders wait" role="img" aria-label="Đang tải">
            <i v-for="n in 3" :key="n"><u /><u /></i>
          </div>
          <div v-else :key="screen" class="blank">
            <template v-if="screen === 'empty'">
              <b>Chưa có đơn hàng nào</b>
              <small>Đơn mới sẽ hiện ở đây.</small>
            </template>
            <template v-else-if="screen === 'error'">
              <b>Không tải được đơn hàng</b>
              <button type="button" @click="retry">Tải lại</button>
            </template>
            <template v-else>
              <b>Bạn không có quyền xem</b>
              <small>Nhờ quản trị viên cấp quyền.</small>
            </template>
          </div>
        </div>
      </div>

      <div class="panel">
        <p class="badge"><i />Dữ liệu giả</p>
        <div class="picks" role="group" aria-label="Kịch bản để thử">
          <button
            v-for="scenario in SCENARIOS"
            :key="scenario.id"
            type="button"
            :aria-pressed="scenario.id === current.id"
            @click="pick(scenario)"
          >
            <i class="radio" />
            <span class="name">{{ scenario.name }}</span>
            <span class="tag" :class="scenario.tone">{{ scenario.tag }}</span>
          </button>
        </div>
        <p class="log">
          <span>Vừa gọi <code>orders.list</code> lượt {{ turn }}</span>
          <span class="tag" :class="status === 0 ? 'slow' : status === 200 ? 'good' : 'bad'">
            {{ status || 'đang chờ' }}
          </span>
        </p>
      </div>
    </div>
    <figcaption>Bấm một kịch bản, app bên cạnh đổi theo. Đây là bản mô phỏng.</figcaption>
  </figure>
</template>

<style scoped>
.play {
  min-width: 0;
  margin: 0;
}
.stage {
  position: relative;
  padding-bottom: 34px;
}
.app {
  height: 400px;
  overflow: hidden;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 18px;
  box-shadow:
    0 0 0 7px rgb(109 40 217 / 0.05),
    0 30px 70px -24px rgb(33 20 75 / 0.32);
}
.address {
  padding: 12px 20px;
  font: 12px / 1.5 var(--vp-font-family-mono);
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-alt);
  border-bottom: 1px solid var(--vp-c-divider);
}
.page {
  width: calc(100% - 292px);
  padding: 22px 20px;
}
.title {
  margin: 0 0 14px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.title span,
small {
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--vp-c-text-2);
}
.orders {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.orders li,
.orders > i {
  display: flex;
  min-height: 78px;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.4;
  border: 1px solid var(--vp-c-divider);
  border-radius: 11px;
  animation: rise 0.35s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
}
.orders li:nth-child(2) {
  animation-delay: 0.05s;
}
.orders li:nth-child(3) {
  animation-delay: 0.1s;
}
.orders b,
.orders small {
  display: block;
}
b {
  font-weight: 600;
}
.sum {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.wait > i {
  gap: 12px;
  animation: none;
}
.wait u {
  width: 78%;
  height: 9px;
  background: var(--vp-c-divider);
  border-radius: 5px;
  animation: pulse 0.9s ease-in-out infinite alternate;
}
.wait u + u {
  width: 46%;
}
.blank {
  display: grid;
  min-height: 250px;
  align-content: center;
  justify-items: center;
  gap: 8px;
  padding: 0 12px;
  font-size: 15px;
  line-height: 1.45;
  text-align: center;
  border: 1px dashed var(--vp-c-divider);
  border-radius: 11px;
  animation: rise 0.35s cubic-bezier(0.2, 0.8, 0.3, 1);
}
.blank button {
  padding: 6px 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--edge);
  border-radius: 9px;
}
.blank button:hover {
  border-color: var(--vp-c-brand-1);
}

/* The panel as it looks in dark mode, so it stands apart from the app. */
.panel {
  --text: #f1eff7;
  --quiet: #aea7c0;
  --line: #353144;
  position: absolute;
  right: -14px;
  bottom: 0;
  width: 304px;
  overflow: hidden;
  color: var(--text);
  background: #18161f;
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: 0 26px 60px -14px rgb(20 10 50 / 0.55);
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 14px 14px 12px;
  padding: 4px 12px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: #6d28d9;
  border-radius: 999px;
}
.badge i {
  width: 7px;
  height: 7px;
  background: #86efac;
  border-radius: 50%;
}
.picks {
  display: grid;
  gap: 6px;
  padding: 0 12px 14px;
}
.picks button {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 9px;
  padding: 6px 10px;
  font-size: 13px;
  line-height: 1.35;
  text-align: left;
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 11px;
  transition:
    background-color 0.2s,
    border-color 0.2s;
}
.picks button:hover {
  background: #2c2839;
}
.picks button[aria-pressed='true'] {
  background: #2b2342;
  border-color: #c4b5fd;
}
.name {
  flex: 1;
}
[aria-pressed='true'] .name {
  font-weight: 600;
}
.radio {
  flex: none;
  width: 14px;
  height: 14px;
  border: 1.5px solid #77708f;
  border-radius: 50%;
}
[aria-pressed='true'] .radio {
  border: 4.5px solid #c4b5fd;
}
.tag {
  flex: none;
  padding: 1px 8px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.55;
  white-space: nowrap;
  color: #cfc8e0;
  background: #2c2839;
  border-radius: 999px;
}
.tag.good {
  color: #86e0ae;
  background: #173729;
}
.tag.slow {
  color: #f8cd80;
  background: #3e2f15;
}
.tag.bad {
  color: #fca5a5;
  background: #43202a;
}
.log {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: 10px 14px;
  font-size: 12px;
  color: var(--quiet);
  background: #211e2b;
  border-top: 1px solid var(--line);
}
.log code {
  color: var(--text);
}
figcaption {
  margin-top: 16px;
  font-size: 14px;
  color: var(--vp-c-text-2);
}
button:focus-visible {
  outline: 3px solid #a78bfa;
  outline-offset: 2px;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@keyframes pulse {
  to {
    opacity: 0.4;
  }
}
@media (max-width: 640px) {
  .stage {
    padding: 0;
  }
  .app {
    height: auto;
  }
  .page {
    width: auto;
    min-height: 372px;
    padding: 18px 16px 56px;
  }
  .orders li {
    min-height: 66px;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  .panel {
    position: relative;
    right: auto;
    width: auto;
    margin: -36px 12px 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .orders li,
  .blank,
  .wait u {
    animation: none;
  }
}
</style>
