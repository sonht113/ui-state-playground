import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme-without-fonts'
import { h } from 'vue'
import { version } from '../../../../packages/playground/package.json'
import Home from './Home.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'nav-bar-title-after': () => h('span', { class: 'version' }, `v${version}`),
    }),
  enhanceApp: ({ app }) => {
    app.component('Home', Home)
    // For the guides, so no page has a version written by hand.
    app.component('Version', () => version)
  },
} satisfies Theme
