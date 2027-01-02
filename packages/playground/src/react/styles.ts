// Adopted as a constructed sheet, which works under a strict style-src policy.
export const STYLES = `
* { box-sizing: border-box; }
/* The app may color the backdrop of its dialogs. */
:host::backdrop { display: none !important; }
.launcher, .panel {
  --bg: light-dark(#ffffff, #18161f);
  --soft: light-dark(#f7f6fb, #211e2b);
  --hover: light-dark(#efecf8, #2c2839);
  --line: light-dark(#e5e2ee, #353144);
  --edge: light-dark(#8f89a3, #77708f);
  --text: light-dark(#1d1a29, #f1eff7);
  --muted: light-dark(#5f596f, #aea7c0);
  --accent: light-dark(#6d28d9, #c4b5fd);
  --tint: light-dark(#f3effe, #2b2342);
  --bad: light-dark(#a81c1c, #fca5a5);
  --bad-bg: light-dark(#fdeeee, #43202a);
  --good: light-dark(#14663a, #86e0ae);
  --good-bg: light-dark(#e6f6ec, #173729);
  --slow: light-dark(#864a08, #f8cd80);
  --slow-bg: light-dark(#fdf2dc, #3e2f15);
  font: 14px/1.5 system-ui, sans-serif;
  color: var(--text);
  color-scheme: light dark;
  text-align: left;
}
button, select, input, textarea, a, .log, summary { font: inherit; }
button, select, input, textarea {
  min-height: 34px;
  padding: 5px 12px;
  color: inherit;
  background: var(--bg);
  border: 1px solid var(--edge);
  border-radius: 9px;
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-weight: 500;
  white-space: nowrap;
  border-color: var(--line);
  cursor: pointer;
  transition: background .12s;
}
button:hover:enabled { background: var(--hover); }
button:disabled { opacity: .55; cursor: default; }
button.primary { color: #fff; background: #6d28d9; border-color: #6d28d9; }
button.primary:hover:enabled { background: #5b21b6; }
button.soft { color: var(--accent); background: var(--tint); border-color: transparent; }
button.danger { color: var(--bad); }
button.primary.danger { color: #fff; background: #b91c1c; border-color: #b91c1c; }
button.square { width: 34px; padding: 0; }
button[aria-pressed="true"] { color: var(--accent); background: var(--tint); border-color: var(--accent); }
:focus-visible { outline: 3px solid #a78bfa; outline-offset: 2px; }
.panel:focus, .body:focus { outline: none; }
a { color: var(--accent); }
.icon { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }

.launcher {
  max-width: calc(100vw - 24px);
  min-height: 40px;
  padding: 4px 16px 4px 5px;
  gap: 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  /* Otherwise a finger scrolls the app instead of moving it. */
  touch-action: none;
  box-shadow: 0 1px 2px rgb(20 16 35 / .12), 0 8px 24px rgb(20 16 35 / .2);
}
.launcher span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: #6d28d9;
  border-radius: 999px;
}
.badge::before { content: ""; width: 7px; height: 7px; background: #86efac; border-radius: 50%; }
/* A switch shows its position too, not only a color. */
[role="switch"] .badge::before, .badge[role="switch"]::before {
  width: 26px;
  height: 14px;
  background: radial-gradient(circle at 19px 50%, #4c1d95 4.5px, transparent 5px) #86efac;
  border-radius: 999px;
}
[role="switch"][aria-checked="false"] .badge { color: var(--text); background: var(--hover); }
[role="switch"][aria-checked="false"] .badge::before { background: radial-gradient(circle at 7px 50%, var(--bg) 4.5px, transparent 5px) var(--muted); }

.panel {
  container-type: inline-size;
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(var(--width), calc(100vw - 24px));
  /* The same in every tab, otherwise the tabs move away from the pointer. */
  height: min(var(--height), calc(100vh - 24px));
  overflow: hidden;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 2px 6px rgb(20 16 35 / .1), 0 20px 56px rgb(20 16 35 / .28);
}
/* Shown when the mock could not start, often on a page that is blank otherwise. */
.failure { width: min(340px, calc(100vw - 24px)); height: auto; max-height: calc(100vh - 24px); gap: 10px; padding: 16px; overflow-y: auto; overflow-wrap: break-word; }
.failure h2, .failure p { margin: 0; }
.failure h2 { font-size: 15px; }
.failure button { align-self: flex-start; }
/* Narrow, because the scrollbar is on this edge when the panel is on the left. */
.edge, .corner { position: absolute; z-index: 2; touch-action: none; user-select: none; }
.edge { display: grid; place-items: center; }
.edge::after { content: ""; background: var(--edge); border-radius: 3px; opacity: .45; transition: opacity .12s, background .12s; }
.edge:hover::after, .edge:active::after, .edge:focus-visible::after { background: var(--accent); opacity: 1; }
.edge:focus-visible { outline: none; }
.edge.top { top: 0; left: 18px; right: 18px; height: 9px; cursor: ns-resize; }
.edge.top::after { width: 36px; height: 3px; }
.edge.inner { top: 18px; bottom: 18px; width: 7px; cursor: ew-resize; }
.edge.inner::after { width: 3px; height: 36px; }
.edge.top:focus-visible::after { width: 72px; }
.edge.inner:focus-visible::after { height: 72px; }
.corner { top: 0; width: 18px; height: 18px; }
.right .inner, .right .corner { left: 0; }
.left .inner, .left .corner { right: 0; }
.right .corner { cursor: nwse-resize; }
.left .corner { cursor: nesw-resize; }
/* The panel is as wide as the window here. */
@media (max-width: 400px) { .edge.inner, .corner { display: none; } }
.head { display: flex; align-items: center; gap: 2px; padding: 10px 10px 8px 12px; }
.head .badge { margin-right: auto; }
.head .square { border-color: transparent; background: none; color: var(--muted); }
.head .square:hover { color: var(--text); background: var(--hover); }
.head button.badge { min-height: 0; border: 0; }
.head button.badge:hover { background: #5b21b6; }
.tabs { display: flex; gap: 4px; margin: 0 12px 4px; padding: 3px; background: var(--soft); border-radius: 11px; }
.tabs button { flex: 1 1 auto; min-height: 32px; padding: 3px 6px; color: var(--muted); background: none; border-color: transparent; border-radius: 8px; }
.tabs button[aria-pressed="true"] { color: var(--text); background: var(--bg); border-color: var(--line); }
.count { padding: 0 6px; font-size: 12px; background: var(--hover); border-radius: 999px; }
.dot { flex: none; width: 8px; height: 8px; background: var(--edge); border-radius: 50%; }
.dot.on { background: #22a35a; }
.body { flex: 1; min-height: 0; padding: 0 12px 14px; overflow-y: auto; overflow-wrap: break-word; overscroll-behavior: contain; }
.body section { padding-top: 10px; }
.latest {
  flex: none;
  justify-content: flex-start;
  min-height: 38px;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 400;
  background: var(--soft);
  border: 0;
  border-top: 1px solid var(--line);
  border-radius: 0;
}
.latest:focus-visible { outline-offset: -3px; }
.latest .api { overflow: hidden; text-overflow: ellipsis; }
.latest .tag { margin-left: auto; }

.intro { margin-bottom: 8px; font-size: 13px; }
.starts { margin-bottom: 14px; }
.starts button { flex: 1; }
.list { display: grid; gap: 6px; margin: 0 0 12px; padding: 0; list-style: none; }
.list > li { background: var(--bg); border: 1px solid var(--line); border-radius: 12px; }
.list > li.active { scroll-margin-block: 8px; background: var(--tint); border-color: var(--accent); }
.pick {
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  gap: 10px;
  justify-content: flex-start;
  text-align: left;
  white-space: normal;
  background: none;
  border: 0;
  border-radius: 11px;
}
.active .pick:hover:enabled { background: none; }
.pick .name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.active .name { font-weight: 600; }
.about { display: block; font-size: 13px; font-weight: 400; color: var(--muted); }
.radio { flex: none; width: 16px; height: 16px; border: 1.5px solid var(--edge); border-radius: 50%; }
.active .radio { border: 5px solid var(--accent); }
.tags { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; max-width: 50%; }
.tag { flex: none; padding: 1px 8px; font-size: 12px; font-weight: 500; white-space: nowrap; color: var(--muted); background: var(--hover); border-radius: 999px; }
.tag.good { color: var(--good); background: var(--good-bg); }
.tag.bad { color: var(--bad); background: var(--bad-bg); }
.tag.slow { color: var(--slow); background: var(--slow-bg); }
.page { margin-bottom: 14px; padding-bottom: 2px; border-bottom: 1px solid var(--line); }
.page > h2 { display: flex; align-items: baseline; gap: 8px; white-space: nowrap; }
.page > h2 code { overflow: hidden; text-overflow: ellipsis; font-size: 12px; font-weight: 400; }
.situations .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; margin-bottom: 2px; }
.situations h3 { margin: 0; font-size: 13px; font-weight: 500; }
.situations select { flex: 0 1 auto; min-width: 0; max-width: 55%; min-height: 28px; padding: 2px 6px; font-size: 12px; text-overflow: ellipsis; }
.page .fold { margin-bottom: 10px; }
.hint { font-size: 13px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
/* Starts under the name. */
.active .hint { padding: 0 12px 2px 38px; }
.tools { display: grid; gap: 8px; padding: 0 12px 12px; }
.chips button { min-height: 32px; padding: 3px 11px; font-size: 13px; border-radius: 999px; }
.small { font-size: 12px; }

h2 { margin: 0 0 8px; font-size: 14px; }
.list + h2, h2:not(:first-child) { margin-top: 14px; }
[role="group"] > h2 { margin: 0 0 6px; font-size: 12px; font-weight: 600; color: var(--muted); }
h3 { margin: 16px 0 8px; font-size: 14px; }
details { margin-bottom: 8px; border: 1px solid var(--line); border-radius: 11px; }
details[open] { padding: 0 12px 12px; }
summary { padding: 8px 12px; cursor: pointer; overflow-wrap: anywhere; border-radius: 10px; }
summary:hover { background: var(--soft); }
details[open] > summary { margin: 0 -12px 4px; }
/* Inside another box, so without one of its own. */
.fold, .fold[open] { margin: 6px 0 0; padding: 0; border: 0; }
.fold > summary, .fold[open] > summary { margin: 0 0 4px; padding: 5px 2px; font-size: 13px; color: var(--muted); }
/* On the line of the summary after it. */
.drop { float: right; min-height: 32px; margin: -1px -6px 0 8px; padding: 3px 8px; font-size: 13px; color: var(--muted); background: none; border-color: transparent; }
.drop:hover { color: var(--text); background: var(--hover); }
.drop + .fold > summary + * { clear: right; }
fieldset { min-width: 0; margin: 0 0 10px; padding: 6px 12px 12px; background: var(--soft); border: 1px solid var(--line); border-radius: 11px; }
legend { padding: 1px 8px; font-size: 13px; font-weight: 600; background: var(--bg); border: 1px solid var(--line); border-radius: 999px; }
textarea { font: 13px/1.5 ui-monospace, monospace; resize: vertical; }
textarea.prose { font: inherit; }
textarea.wide { width: 100%; }
input[type="file"] { padding: 6px; }
input[type="checkbox"] { width: 18px; min-height: 18px; margin: 0; accent-color: #6d28d9; }
[role="status"] > .proposal, [role="status"] > .error { margin-bottom: 10px; }
.note > :last-child, .error > :last-child { margin-bottom: 0; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; align-items: start; }
.field { display: flex; flex-direction: column; gap: 3px; min-width: 0; margin-bottom: 10px; }
.field > label { font-size: 13px; color: var(--muted); }
.field > * { min-width: 0; max-width: 100%; }
[aria-invalid="true"] { border: 2px solid var(--bad); }
.field-error { color: var(--bad); font-size: 13px; overflow-wrap: anywhere; }
.body:has(.actions) { scroll-padding-bottom: 104px; padding-bottom: 0; }
.actions { position: sticky; bottom: 0; z-index: 2; margin: 10px -12px 0; padding: 10px 12px; background: var(--bg); border-top: 1px solid var(--line); }
.actions > .muted { flex: 1 1 100px; }
p { margin: 0 0 8px; }
ul { margin: 0 0 8px; padding-left: 18px; }
code { font: 13px ui-monospace, monospace; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.row label { display: contents; }
.row > p { width: 100%; }
.row select, .row input { flex: 1; min-width: 0; }
.chips { margin-bottom: 10px; }
.body .proposal { margin-top: 10px; padding: 12px; background: var(--tint); border: 1px solid var(--accent); border-radius: 12px; }
.note { margin-bottom: 10px; padding: 9px 12px; color: var(--slow); background: var(--slow-bg); border-radius: 10px; }
.error { padding: 9px 12px; color: var(--bad); background: var(--bad-bg); border-radius: 10px; }
.muted { color: var(--muted); }
.blank { padding: 44px 24px; text-align: center; }

.body .log { margin-top: 10px; padding: 0; overflow: auto; border: 1px solid var(--line); border-radius: 11px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 7px 10px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: top; }
tr:last-child td { border-bottom: 0; }
th { position: sticky; top: 0; font-size: 12px; font-weight: 500; color: var(--muted); background: var(--soft); }
.log .tag { white-space: normal; border-radius: 9px; }

.sheet { max-height: 320px; margin-bottom: 8px; overflow: auto; border: 1px solid var(--line); border-radius: 9px; }
.sheet th { z-index: 1; white-space: nowrap; }
.sheet td { padding: 0; vertical-align: middle; border-right: 1px solid var(--line); }
.sheet td:last-child { border-right: 0; }
.sheet input:not([type="checkbox"]) { width: 100%; min-width: 128px; border-color: transparent; border-radius: 0; background: none; }
.sheet input[type="number"] { min-width: 72px; }
.sheet input[type="checkbox"] { display: block; margin: 0 auto; }
.sheet input[aria-invalid="true"] { border-color: var(--bad); }
.sheet :focus-visible { outline-offset: -3px; }
.sheet button { border-color: transparent; background: none; color: var(--muted); }
.sheet .muted { padding: 0 10px; }
.sheet + .row + fieldset { margin-top: 14px; }

.steps { margin: 12px 0 0; padding: 0; list-style: none; counter-reset: step; }
.steps li { position: relative; padding: 0 0 14px 36px; counter-increment: step; }
.steps li::before {
  content: counter(step);
  position: absolute;
  left: 0;
  top: -1px;
  width: 24px;
  height: 24px;
  font-size: 13px;
  font-weight: 600;
  line-height: 24px;
  text-align: center;
  color: var(--accent);
  background: var(--tint);
  border-radius: 50%;
}
.steps p { margin: 2px 0 6px; }
.steps .row { margin-top: 6px; }
.copy { margin-bottom: 8px; color: var(--text); background: var(--soft); border: 1px solid var(--line); border-radius: 10px; }
.copy pre { max-height: 150px; margin: 0; padding: 10px 12px 4px; overflow: auto; font: 12px/1.6 ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
.copy button { min-height: 32px; margin: 0 4px 4px; font-size: 13px; color: var(--accent); background: none; border-color: transparent; }
.paired { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.paired button { margin-left: auto; }
/* Test cases. */
.code { margin-right: 2px; font-size: 13px; font-weight: 600; color: var(--muted); white-space: nowrap; }
.mark { flex: none; display: grid; place-items: center; width: 18px; height: 18px; border: 1.5px solid var(--edge); border-radius: 50%; }
.mark .icon { width: 12px; height: 12px; stroke-width: 2.4; }
.mark.passed { color: var(--good); background: var(--good-bg); border-color: currentColor; }
.mark.failed { color: var(--bad); background: var(--bad-bg); border-color: currentColor; }
.progress { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.progress p { flex: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin: 0; }
.bar { display: flex; width: 100%; height: 5px; margin: 4px 0; overflow: hidden; background: var(--hover); border-radius: 999px; }
.bar span { transition: width .2s; }
.bar .good { background: #22a35a; }
.bar .bad { background: #dc4646; }
.menu { margin: 6px 0; padding: 10px; background: var(--soft); border-radius: 11px; }
.ask { width: 100%; }
.copied:empty { display: none; }
.find { width: 100%; margin: 6px 0 4px; }
.cases > h2 { display: flex; align-items: baseline; gap: 8px; margin-top: 10px; white-space: nowrap; }
.cases > h2 code { overflow: hidden; text-overflow: ellipsis; font-weight: 400; }
.fold > .list { margin: 2px 0 6px; }
.others > h2 { margin-top: 14px; }
.others > .fold > summary { font-size: 14px; color: var(--text); }
.detail { display: grid; gap: 10px; padding: 2px 12px 12px; }
.detail h3 { margin: 0 0 2px; font-size: 12px; font-weight: 600; color: var(--muted); }
.detail p, .detail .fold, .detail .note { margin-bottom: 0; }
.detail .note p:not(:last-child) { margin-bottom: 8px; }
.part p { white-space: pre-line; overflow-wrap: anywhere; }
.place { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 8px 7px 12px; font-size: 13px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; }
.place button { flex: none; }
.answers { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
.answers li { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; }
.changed { display: flex; align-items: center; gap: 6px; }
.link { min-height: 28px; padding: 2px 4px; color: var(--accent); background: none; border: 0; text-decoration: underline; }
.verdict button { flex: 1; min-height: 40px; }
.verdict .passed .icon { color: var(--good); }
.verdict .failed .icon { color: var(--bad); }
.verdict .passed[aria-pressed="true"] { color: var(--good); background: var(--good-bg); border-color: currentColor; }
.verdict .failed[aria-pressed="true"] { color: var(--bad); background: var(--bad-bg); border-color: currentColor; }
.after button { flex: 1; min-width: 0; }
.small-tools button { min-height: 30px; padding: 2px 10px; font-size: 13px; color: var(--muted); background: none; border-color: transparent; }
.small-tools button:hover:enabled { color: var(--text); }
.small-tools { margin: -4px -6px -4px; }
.start { padding-inline: 4px; }
.start > h2 { font-size: 16px; }
.steps li.done::before { content: "✓"; color: var(--good); background: var(--good-bg); }
.steps textarea { margin-top: 2px; }
.found { color: var(--good); }
.steps .short { margin: 8px 0 0; }
.steps .row button { min-width: 0; white-space: normal; }
.whole { white-space: nowrap; }
.steps .short > p:first-child { margin-top: 0; }
.steps .short > :last-child { margin-bottom: 0; }
.counts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
.line { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 6px 12px; }
.line .name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.compact { gap: 0; border: 1px solid var(--line); border-radius: 12px; }
.list.compact > li { border: 0; border-radius: 0; background: none; }
.list.compact > li + li { border-top: 1px solid var(--line); }
.compact .ask { padding: 0 12px 12px; }
.choice { display: flex; gap: 8px; margin-bottom: 8px; }
.choice input { flex: none; margin-top: 2px; }
.note.good { display: flex; align-items: center; gap: 8px; margin-top: 8px; padding: 6px 6px 6px 12px; color: var(--good); background: var(--good-bg); }
.note.good p { flex: 1; margin: 0; }
.note.good button { color: inherit; background: none; border-color: transparent; }
.drop-zone { position: relative; display: flex; align-items: center; gap: 12px; margin-bottom: 10px; padding: 16px; background: var(--soft); border: 1.5px dashed var(--edge); border-radius: 12px; }
.drop-zone:hover { background: var(--tint); border-color: var(--accent); }
.drop-zone:focus-within { outline: 3px solid #a78bfa; outline-offset: 2px; }
.drop-zone .icon { width: 26px; height: 26px; stroke-width: 1.1; color: var(--accent); }
.drop-zone label span { display: block; }
.drop-zone input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.proposal + .row, .proposal + .note, .row + [role="group"] { margin-top: 12px; }
.kinds { font-size: 13px; color: var(--muted); }
.kinds b { font-weight: 600; color: var(--text); }
/* A person can make the panel narrow in a wide window too. */
@container (max-width: 375px) {
  .tabs { gap: 2px; }
  .tabs button { padding: 3px 4px; font-size: 13px; }
  .tabs .count { display: none; }
  .pick:has(.code) { flex-wrap: wrap; row-gap: 4px; }
  .pick:has(.code) .name { flex-basis: calc(100% - 30px); }
  .pick:has(.code) .tags { justify-content: flex-start; max-width: none; padding-left: 28px; }
}
@media (max-width: 400px) { .tools button:not(.square) .icon { display: none; } }
@media (prefers-reduced-motion: reduce) { button { transition: none; } }
`
