const FORM = /multipart\/form-data|x-www-form-urlencoded/

/** What the app sent, as JSON or as a form. Undefined when it is something else. */
export async function readBody(request: Request, withFiles = false): Promise<unknown> {
  try {
    if (!FORM.test(request.headers.get('content-type') ?? '')) return await request.json()
    const fields = [...(await request.formData())]
    // Files have no place in a row.
    return Object.fromEntries(fields.filter(([, value]) => withFiles || typeof value === 'string'))
  } catch {
    return undefined
  }
}
