export function log(event: string, details: Record<string, string | number> = {}, level = 'info') {
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event, ...details }))
}
