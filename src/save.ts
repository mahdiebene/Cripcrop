import { defaults, Game, newRun, type State } from './game.ts'
const key = 'cripcrop:v1'
const digest = (data: string) => {
  let h = 17
  for (let i = 0; i < data.length; i++)
    h = (Math.imul(h, 31) + data.charCodeAt(i)) | 0
  return h
}
export function encode(p: State) {
  let data = JSON.stringify(p)
  return JSON.stringify({ data, check: digest(data) })
}
export function decode(str: string): State {
  const { check, data } = JSON.parse(str)
  if (check !== digest(data)) throw Error('Damaged file')
  let p = JSON.parse(data),
    d = defaults()
  if (!p || typeof p !== 'object') throw Error('Invalid save')
  for (const name of ['settings', 'slots', 'records', 'levels']) {
    if (!p[name] || typeof p[name] !== 'object' || Array.isArray(p[name]))
      throw Error('Invalid section')
  }
  for (const k of [
    'machine',
    'mode',
    'world',
    'trial',
    'jobs',
    'rank',
    'stars',
    'paint',
    'complete',
  ])
    if (!Number.isSafeInteger(p[k])) throw Error('Invalid index')
  if (!Number.isInteger(p.settings.quality)) throw Error('Invalid quality')
  for (const n of Object.values(p.levels))
    if (!Number.isInteger(n) || Number(n) < 0 || Number(n) > 9)
      throw Error('Invalid upgrade')
  for (const n of Object.values(p.records))
    if (!Number.isFinite(n)) throw Error('Invalid record')

  function valid(o, ref) {
    for (let k in ref)
      if (
        typeof ref[k] === 'number'
          ? !(Number.isFinite(o[k]) && o[k] >= 0 && o[k] <= 1e100)
          : typeof o[k] !== typeof ref[k]
      )
        throw Error('Invalid save')
  }
  // Older v1 saves predate these optional controls.
  p.settings.assist ??= d.settings.assist
  p.settings.focus ??= d.settings.focus
  valid(p, d)
  valid(p.settings, d.settings)
  if (
    p.version !== 1 ||
    p.world > 14 ||
    p.trial > 7 ||
    p.mode > 4 ||
    p.machine > 11 ||
    p.jobs > 1e6 ||
    p.settings.sensitivity < 0.5 ||
    p.settings.sensitivity > 2 ||
    p.settings.density < 0.5 ||
    p.settings.density > 1 ||
    p.settings.quality > 4 ||
    p.settings.zoom < 0.5 ||
    p.settings.zoom > 2
  )
    throw Error('Unsupported save')
  for (let k of ['xp', 'staff', 'items', 'talents', 'owned', 'decor'])
    if (
      !Array.isArray(p[k]) ||
      p[k].length < d[k].length ||
      p[k].some((n) => !Number.isFinite(n) || n < 0)
    )
      throw Error('Bad inventory')
  for (let r of Object.values<any>(p.slots)) {
    if (!r || !r.maps || typeof r.maps !== 'object')
      throw Error('Invalid field')
    for (let [k, v] of Object.entries(newRun(0)))
      if (
        typeof r[k] !== typeof v ||
        (typeof v === 'number' && !Number.isFinite(r[k]))
      )
        throw Error('Invalid run')
    if (
      !Number.isSafeInteger(r.cx) ||
      !Number.isSafeInteger(r.cz) ||
      Math.abs(r.cx) > 1e6 ||
      Math.abs(r.cz) > 1e6 ||
      Math.abs(r.x - r.cx * 32) > 100 ||
      Math.abs(r.z - r.cz * 32) > 100
    )
      throw Error('Bad position')
  }
  new Game(p)
  return p
}
export function load() {
  for (const suffix of ['', '.bak'])
    try {
      const raw = localStorage.getItem(key + suffix)
      if (raw) return decode(raw)
    } catch {}
  return defaults()
}
export function persist(g: Game) {
  g.sync()
  g.p.stamp = Date.now()
  try {
    const data = encode(g.p),
      old = localStorage.getItem(key)
    if (old)
      try {
        let o = JSON.parse(old)
        if (o.check === digest(o.data)) localStorage.setItem(key + '.bak', old)
      } catch {}
    localStorage.setItem(key, data)
    return true
  } catch {
    try {
      localStorage.removeItem(key + '.bak')
      localStorage.setItem(key, encode(g.p))
      return true
    } catch {
      return false
    }
  }
}
export function replace(p: State) {
  localStorage.setItem(key, encode(p))
  localStorage.removeItem(key + '.bak')
  location.reload()
}
