/**
 * Where the game is running, as the server is told it: only to decide
 * whether a Steam figure is worn (catalog.ts). Cosmetic; nothing about chips
 * or cards depends on it.
 */
import type { Platform } from '../../server/src/catalog'

export function platform(): Platform {
  if (/\bElectron\//.test(navigator.userAgent)) return 'steam' // desktop/: the Steam build
  const p = (window as any).Capacitor?.getPlatform?.()
  return p === 'ios' || p === 'android' ? p : 'web'
}
