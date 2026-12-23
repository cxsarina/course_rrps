const BASE = () => process.env.INVENTORY_URL || 'http://localhost:5002'
const KEY = () => process.env.INTERNAL_KEY || ''

export class InventoryError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function call(method: string, path: string, body?: unknown) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 5000) // таймаут виклику
  try {
    const r = await fetch(`${BASE()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-internal-key': KEY() },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    })
    if (!r.ok) throw new InventoryError(r.status, `Inventory ${r.status}`)
    return await r.json()
  } catch (e) {
    if (e instanceof InventoryError) throw e
    throw new InventoryError(503, 'Inventory недоступний')
  } finally {
    clearTimeout(timer)
  }
}

export const reserveStock = (reservationId: string, items: { filamentId: string; grams: number }[]) =>
  call('POST', '/internal/reservations', { reservationId, items })

export const releaseReservation = (reservationId: string) =>
  call('DELETE', `/internal/reservations/${encodeURIComponent(reservationId)}`)

// Той самий підпис, що й у старого сервісу, тому викликів у order.controller.ts міняти не треба
export const restoreFilamentStock = async (filamentId: string, weightG: number) => {
  if (!filamentId || !weightG) return
  await call('POST', '/internal/restore', { items: [{ filamentId, grams: weightG }] })
}
