export const TEAM_COLORS = {
  CSK: '#F59E0B',
  MI: '#3B82F6',
  RCB: '#EF4444',
  KKR: '#A78BFA',
  SRH: '#F97316',
  DC: '#38BDF8',
  PBKS: '#F43F5E',
  RR: '#EC4899',
  GT: '#2DD4BF',
  LSG: '#22D3EE',
  DCH: '#64748B',
  GL: '#FB923C',
  RPS: '#A855F7',
  KTK: '#C084FC',
  PW: '#94A3B8',
}

export const TEAM_NAMES = {
  CSK: 'Chennai Super Kings',
  MI: 'Mumbai Indians',
  RCB: 'Royal Challengers Bengaluru',
  KKR: 'Kolkata Knight Riders',
  SRH: 'Sunrisers Hyderabad',
  DC: 'Delhi Capitals',
  PBKS: 'Punjab Kings',
  RR: 'Rajasthan Royals',
  GT: 'Gujarat Titans',
  LSG: 'Lucknow Super Giants',
  DCH: 'Deccan Chargers',
  GL: 'Gujarat Lions',
  RPS: 'Rising Pune Supergiant',
  KTK: 'Kochi Tuskers Kerala',
  PW: 'Pune Warriors',
}

export function getTeamColor(code) {
  return TEAM_COLORS[code] || '#14F1C6'
}

export function fmtInt(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—'
  return Math.round(val).toLocaleString('en-US')
}

export function fmtDec(val, digits = 2, fallback = 'N/A') {
  if (val === null || val === undefined || Number.isNaN(val)) return fallback
  return Number(val).toFixed(digits)
}

export function fmtOvers(legalBalls) {
  const b = Math.max(0, Math.round(legalBalls || 0))
  return `${Math.floor(b / 6)}.${b % 6}`
}

export function safeDiv(num, den, scale = 1, digits = 2) {
  if (!den || den <= 0) return null
  return Number(((num * scale) / den).toFixed(digits))
}

export function getInitials(name) {
  if (!name) return 'IQ'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function exportToCsv(filename, headers, rows) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
