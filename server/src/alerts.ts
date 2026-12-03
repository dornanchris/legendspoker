/**
 * Things an admin must look at. Each alert is one document whose id says
 * what it is about (`milestone-10m:<uid>`), so raising it twice changes
 * nothing: "email once per qualifying milestone" (the analytics spec).
 *
 * Email goes out through the "Trigger Email from Firestore" extension: an
 * alert that should be mailed writes a `mail` document, which the extension
 * sends over SMTP once the owner installs it. Until then the documents
 * wait, and every alert is on the admin page regardless.
 */
import type { Firestore } from 'firebase-admin/firestore'

export const ALERTS = 'alerts'
export const MAIL = 'mail'

export type AlertKind = 'fortune-complete' | 'milestone-10m' | 'hours-100' | 'suspicious-transfer' | 'ledger-mismatch' | 'server-failure'

/** How each is delivered (the analytics spec's table of admin alerts). */
export const DELIVERY: Record<AlertKind, 'urgent' | 'email' | 'review' | 'dashboard'> = {
  'ledger-mismatch': 'urgent',
  'server-failure': 'urgent',
  'fortune-complete': 'email',
  'milestone-10m': 'email',
  'suspicious-transfer': 'review',
  'hours-100': 'dashboard',
}

export type AlertDoc = {
  id: string
  kind: AlertKind
  at: number
  account?: string
  summary: string
  data?: Record<string, unknown>
  status: 'open' | 'reviewed'
}

/** Raise an alert once; false when it was already raised. */
export async function raise(db: Firestore, a: Omit<AlertDoc, 'status'>): Promise<boolean> {
  try {
    await db.collection(ALERTS).doc(a.id).create({ ...a, status: 'open' })
    return true
  } catch (e: any) {
    if (e?.code === 6 || /already exists/i.test(String(e?.message))) return false
    throw e
  }
}

/** The email for an alert, or null when it is not mailed. */
export function mailFor(a: AlertDoc, to: string): { to: string; message: { subject: string; text: string } } | null {
  const how = DELIVERY[a.kind]
  if (!to || (how !== 'urgent' && how !== 'email')) return null
  const subject = `${how === 'urgent' ? '[URGENT] ' : ''}Legends Poker: ${a.summary}`
  const text = [
    a.summary,
    a.account ? `Account: ${a.account}` : '',
    a.data ? JSON.stringify(a.data, null, 2) : '',
    '',
    how === 'email' ? 'Review the account on the admin page before contacting anyone.' : 'Look at it on the admin page now.',
  ].filter((x) => x !== '').join('\n')
  return { to, message: { subject, text } }
}
