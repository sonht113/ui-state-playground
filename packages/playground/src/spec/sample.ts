import { avatar, type Locale } from '../fixtures/people.ts'
import { singular } from '../pages.ts'

/** The part of JSON Schema that describes data. OpenAPI files hold much more. */
export type Schema = {
  $ref?: string
  type?: string | string[]
  properties?: Record<string, Schema>
  items?: Schema
  allOf?: Schema[]
  oneOf?: Schema[]
  anyOf?: Schema[]
  enum?: unknown[]
  const?: unknown
  example?: unknown
  examples?: unknown
  default?: unknown
  format?: string
  minimum?: number
  maximum?: number
  maxLength?: number
  minItems?: number
  maxItems?: number
}

const PEOPLE: Record<Locale, readonly string[]> = {
  vi: ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Thu Hà', 'Phạm Gia Huy', 'Võ Lan Hương', 'Đỗ Nam'],
  ja: ['佐藤 太郎', '鈴木 花子', '高橋 健', '田中 美咲', '伊藤 翔', '山本 結衣'],
  en: ['Emma Carter', 'Liam Brooks', 'Olivia Reed', 'Noah Hayes', 'Ava Morgan', 'Ethan Price'],
}
const PERSON =
  /^(user|member|admin|staff|customer|employee|person|people|author|owner|contact|manager|me)$/
const DAY = 24 * 3600 * 1000
/** Fixed, so that the same file always gives the same rows. */
const START = Date.UTC(2026, 0, 15, 8, 30)
const FAR = '2099-12-31T00:00:00.000Z'

const base64 = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '')
/** Some apps read the time in it, so it has to look like a real one. */
const TOKEN = `${base64({ alg: 'none', typ: 'JWT' })}.${base64({ sub: '1', exp: Date.parse(FAR) / 1000 })}.mock`

/** The same thing has the same id wherever it is mentioned, for example in `organizationId`. */
export function uuidFor(what: string, index: number) {
  let hash = 0
  for (const letter of words(singular(what))) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0
  const [start, end] = [hash.toString(16), (index + 1).toString(16)]
  return `${start.padStart(8, '0')}-0000-4000-8000-${end.padStart(12, '0')}`
}

const words = (name: string) => name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
/** `targetModels` in words: `Target model`. */
const title = (name: string) => {
  const spaced = singular(name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' '))
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

type About = {
  /** The property. */
  name: string
  /** What the object around it is about, for example `organizations`. */
  owner: string
  index: number
  locale: Locale
}

const isDateName = (name: string) => /(At|Date|_at|_date|Time)$/.test(name)

function dateFor(name: string, index: number) {
  if (/expir|until|valid/i.test(name)) return FAR
  // The newest first, as most lists show them.
  return new Date(START - index * DAY - index * 47 * 60_000).toISOString()
}

/** A value that fits the name of the property. Undefined when the name says nothing. */
function textFor({ name, owner, index, locale }: About): string | undefined {
  const key = words(name)
  const count = String(index + 1)
  if (key === 'id' || key === 'uuid') return uuidFor(owner, index)
  if (/[a-z](Id|ID|_id)$/.test(name)) return uuidFor(name.replace(/_?(id)$/i, ''), index)
  if (key.includes('email'))
    return `${PERSON.test(singular(owner)) ? 'user' : singular(owner).replace(/[^a-z]/g, '')}${count}@test.example`
  if (/token|secret|jwt/.test(key)) return TOKEN
  if (key.includes('password')) return 'mock-password'
  if (/phone|tel$|mobile|fax/.test(key)) return `09000000${count.padStart(2, '0')}`
  if (/avatar|image|photo|logo|thumb|icon|picture/.test(key)) return avatar(index)
  if (/ur[li]$|link|website/.test(key)) return `https://test.example/${singular(owner)}/${count}`
  if (/kana/.test(key)) return 'ヤマダ タロウ'
  const person = PEOPLE[locale][index % PEOPLE[locale].length] ?? ''
  if (/^(full|display|user|staff|customer|member)name$/.test(key) && key !== 'username')
    return person
  if (key === 'username' || key === 'loginid') return `user${count.padStart(2, '0')}`
  if (key === 'firstname') return person.split(' ').at(-1)
  if (key === 'lastname') return person.split(' ')[0]
  if (key === 'name' && PERSON.test(singular(owner))) return person
  if (key === 'name' || key === 'title') return `${title(owner)} ${count}`
  if (key === 'address') return `${count} Test Street`
  if (/version/.test(key)) return `1.${index % 10}.0`
  if (/code|serial|sku|number$|^no$/.test(key)) {
    const letters = singular(owner).replace(/[^a-z]/g, '')
    return `${letters.slice(0, 3).toUpperCase() || 'NO'}-${count.padStart(4, '0')}`
  }
  if (/colou?r/.test(key)) return '#6d28d9'
  if (isDateName(name)) return dateFor(name, index)
  return undefined
}

function textOf(schema: Schema, about: About): string {
  const { format, example, maxLength } = schema
  const { name, index, owner } = about
  switch (format) {
    case 'date-time':
      return dateFor(name, index)
    case 'date':
      return dateFor(name, index).slice(0, 10)
    case 'time':
      return '08:30:00'
    case 'email':
      return `user${index + 1}@test.example`
    case 'uuid':
      return textFor(about)?.match(/^[0-9a-f]{8}-/)
        ? textFor(about)!
        : uuidFor(name || owner, index)
  }
  const text =
    textFor(about) ??
    // Its author knows what it has to look like.
    (typeof example === 'string' ? example : name ? `${title(name)} ${index + 1}` : 'Mẫu')
  return maxLength && text.length > maxLength ? text.slice(0, maxLength) : text
}

function numberOf({ minimum, maximum, type }: Schema, { name, index }: About): number {
  const key = words(name)
  let value = (index * 7 + 3) % 100
  if (key === 'id' || key.endsWith('id')) value = index + 1
  else if (/price|amount|cost|salary|fee|revenue/.test(key)) value = (index + 1) * 10_000
  else if (/^lat/.test(key)) value = 10.77 + index / 100
  else if (/^(lng|lon)/.test(key)) value = 106.69 + index / 100
  else if (/^age$/.test(key)) value = 20 + (index % 40)
  else if (/year/.test(key)) value = 2025
  else if (/count|quantity|qty/.test(key)) value = (index * 3 + 2) % 20
  const [low, high] = [minimum ?? -Infinity, maximum ?? Infinity]
  if (value < low || value > high) {
    const span = Math.min(high - low, 100)
    value = Number.isFinite(span)
      ? low + (span * ((index % 9) + 1)) / 10
      : Math.max(low, Math.min(high, value))
  }
  return type === 'integer' ? Math.round(value) : Math.round(value * 1000) / 1000
}

const MAX_DEPTH = 6

/** Reads schemas of one file, following its references. */
export function createSchemas(file: object, locale: Locale) {
  /** How many there are of a thing, so that whatever mentions one can be found in its own list. */
  const sizes = new Map<string, number>()
  const keyOf = (what: string) => words(singular(what))
  function setSize(what: string, size: number) {
    const key = keyOf(what)
    sizes.set(key, Math.min(size, sizes.get(key) ?? size))
  }

  function lookUp(ref: string): Schema {
    let found: unknown = file
    for (const part of ref.replace(/^#\/?/, '').split('/')) {
      const key = decodeURIComponent(part).replaceAll('~1', '/').replaceAll('~0', '~')
      found = (found as Record<string, unknown> | undefined)?.[key]
    }
    return found ?? {}
  }

  /** The schema itself, with its references and `allOf` worked out. Not what is inside it. */
  function resolve(schema: Schema | undefined, depth = 0): Schema {
    if (!schema || depth > 20) return {}
    if (schema.$ref) return resolve(lookUp(schema.$ref), depth + 1)
    if (!schema.allOf) return schema
    const { allOf, ...own } = schema
    const parts = [...allOf.map((part) => resolve(part, depth + 1)), own]
    return Object.assign({}, ...parts, {
      properties: Object.assign({}, ...parts.map(({ properties }) => properties)),
    })
  }

  /** Everything it may be. An answer can have more than one shape. */
  function options(schema: Schema | undefined): Schema[] {
    const own = resolve(schema)
    const choices = own.oneOf ?? own.anyOf
    return choices ? choices.flatMap(options).filter(({ type }) => type !== 'null') : [own]
  }

  const typeOf = ({ type, properties, items }: Schema) =>
    (Array.isArray(type) ? type.find((name) => name !== 'null') : type) ??
    (properties ? 'object' : items ? 'array' : undefined)

  function sample(
    given: Schema | undefined,
    { index: at, ...rest }: About,
    parents: readonly Schema[] = [],
  ): unknown {
    const [schema = {}] = options(given)
    const { name, owner } = rest
    const mentioned = /[a-z](Id|ID|_id)$/.test(name) ? name.replace(/_?id$/i, '') : name
    const index = at % (sizes.get(keyOf(mentioned)) ?? Infinity)
    const about = { ...rest, index }
    if (schema.const !== undefined) return schema.const
    const values = schema.enum?.filter((value) => value !== null)
    // In turn, so that a list shows every state.
    if (values?.length) return values[index % values.length]
    switch (typeOf(schema)) {
      case 'object': {
        // A type that contains itself, such as a comment with replies.
        if (parents.includes(schema) || parents.length > MAX_DEPTH) return {}
        const around = name || owner
        return Object.fromEntries(
          Object.entries(schema.properties ?? {}).map(([key, child]) => [
            key,
            sample(child, { ...about, name: key, owner: around }, [...parents, schema]),
          ]),
        )
      }
      case 'array': {
        const [item] = options(schema.items)
        if (!item || parents.includes(item) || parents.length > MAX_DEPTH) return []
        return [0, 1].map((at) =>
          sample(item, { ...about, index: index + at }, [...parents, schema]),
        )
      }
      case 'boolean':
        return index % 4 !== 3
      case 'integer':
      case 'number':
        return numberOf({ ...schema, type: typeOf(schema) }, about)
      case 'string':
        return textOf(schema, about)
      default:
        return schema.example ?? schema.default ?? null
    }
  }

  /** The names of its fields with what they may hold, for a person or an AI to read. */
  function describe(given: Schema | undefined, parents: readonly Schema[] = []): string {
    const [schema = {}] = options(given)
    const values = schema.enum?.filter((value) => value !== null)
    if (values?.length) return values.map(String).join(' | ')
    const type = typeOf(schema)
    if (type === 'array') {
      const inside = describe(schema.items, parents)
      return inside ? `[${inside}]` : 'array'
    }
    if (type !== 'object') return ''
    if (parents.includes(schema) || parents.length > 2) return 'object'
    const fields = Object.entries(schema.properties ?? {}).map(([key, child]) => {
      const inside = describe(child, [...parents, schema])
      if (!inside) return key
      return inside.startsWith('{') || inside.startsWith('[')
        ? `${key} ${inside}`
        : `${key} (${inside})`
    })
    return fields.length ? `{ ${fields.join(', ')} }` : 'object'
  }

  return {
    resolve,
    options,
    typeOf,
    describe,
    setSize,
    sample: (schema: Schema | undefined, owner: string, index = 0) =>
      sample(schema, { name: '', owner, index, locale }),
  }
}

export type Schemas = ReturnType<typeof createSchemas>

/** What a schema for this value would be, for files that only hold an example. */
export function schemaOf(value: unknown): Schema {
  if (Array.isArray(value)) return { type: 'array', items: schemaOf(value[0]) }
  if (typeof value === 'object' && value !== null) {
    const properties = Object.entries(value).map(([key, child]) => [key, schemaOf(child)])
    return { type: 'object', properties: Object.fromEntries(properties) }
  }
  return { type: value === null ? undefined : typeof value, example: value }
}
