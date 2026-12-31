/** Kept per tab, so a person who turns it on changes nothing for the others on the same address. */
const ON_KEY = 'playground:on'

export const isOn = (startOff = false) =>
  (sessionStorage.getItem(ON_KEY) ?? (startOff ? '0' : '1')) === '1'

/** Loads the page again, because the app still holds data and requests from before. */
export function turn(on: boolean) {
  sessionStorage.setItem(ON_KEY, on ? '1' : '0')
  location.reload()
}
