/** Something to say after the page was loaded again. */
const KEY = 'playground:notice'

export const leaveNotice = (text: string) => sessionStorage.setItem(KEY, text)

/** Said once. */
export function takeNotice(): string | null {
  const text = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  return text
}
