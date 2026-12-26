/**
 * What went wrong, in words a shop owner can act on: why it happened and what to do next.
 * Every backend call fails with an AppError (see request.ts), so a page only adds what it was trying to do.
 */
export type ErrorKind = 'offline' | 'unreachable' | 'timeout' | 'server' | 'session' | 'refused'

export class AppError extends Error {
  constructor(public kind: ErrorKind, public why: string, public fix = '', public status?: number) {
    super([why, fix].filter(Boolean).join(' '))
    this.name = 'AppError'
  }
}

export interface Problem {
  title: string
  why: string
  fix?: string
  /** Loads it again. Only for reading: anything that sends or saves is repeated by the person */
  retry?: () => unknown
  /** True when the internet coming back can solve it */
  connection?: boolean
}

/** An error, as shown on the page: what failed, why, and what to do. */
export function problem(error: unknown, title: string, retry?: () => unknown): Problem {
  if (error instanceof AppError) {
    return { title, why: error.why, fix: error.fix, retry, connection: error.kind === 'offline' || error.kind === 'unreachable' || error.kind === 'timeout' }
  }
  const why = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return { title, why: why || 'Something unexpected happened on this page.', fix: why ? undefined : 'Reload the page and try again.', retry }
}

const CHECK_FIRST = 'It may still have gone through, so reload the page and check before you do it again.'

/**
 * The request never got an answer. `repeatable` is false when doing it twice would do harm,
 * such as sending a message or a payment: then we say to check first.
 */
export function noAnswer(cause: unknown, repeatable: boolean): AppError {
  if (cause instanceof AppError) return cause
  const { name, code } = (cause || {}) as { name?: string; code?: string }
  if (name === 'TimeoutError' || name === 'AbortError' || code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    return new AppError('timeout', 'This took too long, so we stopped waiting. Your internet may be slow, or our server is busy.', repeatable ? 'Check your connection, then try again.' : CHECK_FIRST)
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return new AppError('offline', 'You’re not connected to the internet.', 'Check your Wi-Fi or mobile data, then try again.')
  }
  return new AppError('unreachable', 'We couldn’t reach Karoobaat. Your internet may have dropped, or our server is restarting.', repeatable ? 'Check your connection, wait a few seconds and try again.' : CHECK_FIRST)
}

/** The server answered, but not with what was asked for. Its own words are kept wherever they say more than ours could. */
export function badAnswer(status: number, body: any, session = true): AppError {
  const list = Array.isArray(body?.errors) ? body.errors.filter((e: unknown) => typeof e === 'string').join('. ') : ''
  const said: string = list || (typeof body?.message === 'string' ? body.message : '')
  const refused = (why: string, fix?: string) => new AppError('refused', why, fix, status)
  const ended = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`)

  if (status === 401 && session) return new AppError('session', 'You’ve been logged out, because your login ran out.', 'Log in again to go on.', status)
  if (status === 403) {
    if (/own account/.test(said)) return refused('You’re logged in with a different account in this browser.', 'Log out, then log in with the right one.')
    return refused(said ? ended(said) : 'Your account isn’t allowed to do this.', said ? undefined : 'Log in with the account that is, or contact us.')
  }
  if (status === 404 && (!said || /not found$/i.test(said))) {
    return refused(said && said !== 'Not found' ? `${ended(said)} It may have been deleted, perhaps in another tab.` : 'We couldn’t find this. It may have been moved or deleted.', 'Reload the page to see what’s there now.')
  }
  if (status === 413) return refused(said ? ended(said) : 'This file is too large.', 'Choose a smaller one.')
  if (status === 429) return refused(said ? ended(said) : 'That was too many tries in a short time.', said ? undefined : 'Wait a minute, then try again.')
  // The proxy in front of the server answers these without our message, mostly while it restarts
  if (status === 502 || status === 503 || status === 504) {
    return new AppError('server', said ? ended(said) : 'Karoobaat is restarting or very busy.', said ? undefined : 'This rarely takes longer than a minute. Wait a little, then try again.', status)
  }
  if (status >= 500) return new AppError('server', 'Something broke on our side. You didn’t do anything wrong.', 'Try again in a minute. If it keeps happening, contact us from the Help page.', status)
  if (status >= 400 && said) return refused(ended(said))
  return new AppError('server', 'We got an answer we can’t read.', 'Reload the page and try again. If it keeps happening, contact us from the Help page.', status)
}
