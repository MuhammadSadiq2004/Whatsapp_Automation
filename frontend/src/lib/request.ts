/**
 * Every call to the backend. Adds the login token, stops waiting after a while,
 * and turns each failure into an AppError that says why it happened and what to do.
 */
import { getToken, redirectToLogin } from './auth'
import { badAnswer, noAnswer } from './errors'

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

const READ_MS = 25_000
const WRITE_MS = 60_000
const FILE_MS = 180_000 // slow phone uploads

interface Options {
  method?: string
  /** An object is sent as JSON, a FormData as it is */
  body?: unknown
  /** Milliseconds to wait, for work that takes longer than usual */
  timeout?: number
  /** Doing it twice does no harm. Without this, a POST that gets no answer says to check first */
  repeatable?: boolean
  /** False on the pages where people log in: a 401 there is a wrong password, not an ended session */
  session?: boolean
}

/** Resolves to the whole answer, { success, data, … }. */
export async function request<T = any>(path: string, { method = 'GET', body, timeout, repeatable = method !== 'POST', session = true }: Options = {}): Promise<T> {
  const isFile = body instanceof FormData
  const headers: Record<string, string> = {}
  if (body !== undefined && !isFile) headers['Content-Type'] = 'application/json'
  const token = session && getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let status: number
  let ok: boolean
  let text: string
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: isFile ? body : body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout ?? (isFile ? FILE_MS : method === 'GET' ? READ_MS : WRITE_MS)),
    })
    ;({ status, ok } = response)
    text = await response.text() // the connection can also drop halfway through
  } catch (cause) {
    throw noAnswer(cause, repeatable)
  }

  let answer: any = null
  try {
    answer = JSON.parse(text)
  } catch {
    // Not from our server
  }
  if (ok && answer?.success) return answer as T
  if (status === 401 && session) redirectToLogin(true)
  throw badAnswer(status, answer, session)
}

/** The same, for the many calls where only `data` matters. */
export const requestData = async <T>(path: string, options?: Options): Promise<T> => (await request(path, options)).data
