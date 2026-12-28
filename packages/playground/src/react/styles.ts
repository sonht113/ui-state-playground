// Adopted as a constructed sheet, which works under a strict style-src policy.
export const STYLES = `
* { box-sizing: border-box; }
.launcher, .panel {
  font: 14px/1.5 system-ui, sans-serif;
  color: #1e1b2e;
  color-scheme: light;
  text-align: left;
}
button, select, input, a, .log, summary { font: inherit; }
button, select, input {
  min-height: 32px;
  padding: 4px 10px;
  color: inherit;
  background: #fff;
  border: 1px solid #8b84a3;
  border-radius: 6px;
}
button { cursor: pointer; }
button:hover:enabled { background: #f3f0ff; }
button:disabled { opacity: .6; cursor: default; }
button.primary { color: #fff; background: #6d28d9; border-color: #6d28d9; }
button.primary:hover:enabled { background: #5b21b6; }
:focus-visible { outline: 3px solid #a78bfa; outline-offset: 2px; }
.launcher {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 24px);
  background: #fff;
  border: 2px solid #6d28d9;
  border-radius: 999px;
  box-shadow: 0 4px 16px rgb(30 27 46 / .25);
}
.launcher span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.badge {
  flex: none;
  padding: 1px 8px;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: #6d28d9;
  border-radius: 999px;
}
.panel {
  display: flex;
  flex-direction: column;
  width: min(400px, calc(100vw - 24px));
  max-height: min(640px, calc(100vh - 24px));
  background: #fff;
  border: 2px solid #6d28d9;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgb(30 27 46 / .3);
}
.head { display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-bottom: 1px solid #ddd6fe; }
.head .badge { margin-right: auto; }
button { white-space: nowrap; }
.body { padding: 0 14px 14px; overflow-y: auto; overscroll-behavior: contain; }
.body section { padding-top: 12px; }
h2 { margin: 0 0 6px; font-size: 14px; }
p { margin: 0 0 8px; }
ul { margin: 0 0 8px; padding-left: 18px; }
code { font: 13px ui-monospace, monospace; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.row label { display: contents; }
.row select, .row input { flex: 1; min-width: 0; }
.proposal { margin-top: 12px; padding: 12px; background: #f5f3ff; border-radius: 8px; }
.note { padding: 8px 10px; background: #fef9c3; border-radius: 6px; }
.error { padding: 8px 10px; color: #991b1b; background: #fef2f2; border-radius: 6px; }
.muted { color: #5b5570; }
.body .log { padding: 0; max-height: 200px; overflow: auto; border: 1px solid #ddd6fe; border-radius: 6px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 4px 8px; text-align: left; border-bottom: 1px solid #ede9fe; vertical-align: top; }
th { position: sticky; top: 0; background: #f5f3ff; }
td.bad { color: #991b1b; font-weight: 600; }
td.good { color: #166534; }
`
