// crypto.randomUUID fehlt ohne HTTPS (z. B. beim Test über eine LAN-IP), getRandomValues nicht.
export function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
