import {
  android,
  full,
  lockedFull,
  bindDisplay,
  toggleFullscreen,
  fullscreenLabel,
  installPanel,
  install,
} from './phone.ts'
import { overview } from './overview.ts'
import {
  tasks,
  counts,
  first,
  route,
  base,
  crew,
  effects,
  machines,
  modes,
  parts,
  plants,
  rules,
  seasons,
  treasures,
  trials,
  weather,
  worlds,
} from './data.ts'
import { costCrew, defaults, Game, rate } from './game.ts'
import { decode, encode, replace } from './save.ts'
export const el = (id: string) => document.getElementById(id)!
const icon = (path: string) =>
  '<svg viewBox="0 0 24 24"><path d="' + path + '"/></svg>'
const icons = {
  expand: 'M3 9V4h6M15 4h6v5M3 15v5h6M15 20h6v-5',
  shrink: 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6',
  phone:
    'M7 3h10q2 0 2 2v14q0 2-2 2H7q-2 0-2-2V5q0-2 2-2M12 6v8m-3-3 3 3 3-3M11 18h2',
  play: 'M6 4v16l13-8z',
  gear: 'M4 6h4m4 0h8M4 18h8m4 0h4M8 3v6m8 6v6M4 12h12m4 0h0M16 9v6',
  pause: 'M8 5v14M16 5v14',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  garage: 'M2 21V9l10-7 10 7v12H2M6 21V10h12v11M6 14h12M6 18h12',
  up: 'M4 18l8-7 8 7M4 11l8-7 8 7',
  x: 'M6 6l12 12M18 6L6 18',
}
const fmt = (n: number) =>
  n >= 1e12
    ? n.toExponential(2)
    : n >= 10000
      ? Intl.NumberFormat('en', {
          notation: 'compact',
          maximumFractionDigits: 1,
        }).format(n)
      : Math.floor(n).toLocaleString('en')
const coin = (n: number) => '<i class="coin">$</i>' + fmt(n)
const button = (text: string, id: string, css = '', disabled = false) =>
  '<button class="' +
  css +
  '" data-action="' +
  id +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  text +
  '</button>'
const row = (a: string, b: string, c = '') =>
  '<div class="row"><span>' +
  a +
  '<small>' +
  b +
  '</small></span>' +
  c +
  '</div>'
const labels = {
  home: 'Cripcrop',
  install: 'Get the game',
  worlds: 'Travel',
  garage: 'Garage',
  up: 'Upgrades',
  shop: 'Workshop',
  business: 'Garden Club',
  contracts: 'Contracts',
  book: 'Field book',
  stats: 'Statistics',
  awards: 'Achievements',
  settings: 'Settings',
  finish: 'Lawn complete',
  challenges: 'Challenges',
  prestige: 'Expansion',
  reset: 'Reset save?',
  replay: 'New layout?',
  restore: 'Garden design',
  guide: 'How to play',
  relax: 'Relaxation',
}
const grid = (s: string) => '<div class="grid">' + s + '</div>'
const menu = (...ids: string[]) =>
  grid(ids.map((i) => button(labels[i], i)).join(''))
export function ui(
  g: Game,
  redraw: () => void,
  stop: () => void,
  ping: (n: number) => void,
  music: import('./music.ts').Music,
) {
  const overlay = el('overlay'),
    header = overlay.querySelector('header')!,
    main = overlay.querySelector('main')!,
    p = g.p,
    s = p.settings
  let active = '',
    tab = 0,
    timer = 0,
    dirty = false
  for (let i of ['pause', 'map', 'garage', 'up'])
    el(i).innerHTML = icon(icons[i]) + (i === 'up' ? 'Upgrade' : '')
  function display() {
    const control = el('expand')
    control.hidden = !!lockedFull()
    control.innerHTML = icon(full() ? icons.shrink : icons.expand)
    control.setAttribute('aria-label', fullscreenLabel())
    control.title = fullscreenLabel() + ' (F)'
    if (['home', 'settings', 'install'].includes(active)) open(active, true)
  }
  function fullscreen() {
    void toggleFullscreen(() => {
      if (android) return toast('Fullscreen unavailable')
      open('install')
      main.insertAdjacentHTML(
        'afterbegin',
        '<p>For fullscreen on this browser, launch the game from your home screen.</p>',
      )
    })
  }
  function phoneTools() {
    return (
      '<div class="grid quick">' +
      (lockedFull()
        ? ''
        : button(
            icon(full() ? icons.shrink : icons.expand) + fullscreenLabel(),
            'fullscreen',
          )) +
      (android
        ? ''
        : button(
            icon(icons.phone) + 'Install game',
            'install',
            'install-btn',
          )) +
      '</div>'
    )
  }
  function back() {
    if (active === 'home' && android) return false
    open(active === 'home' ? '' : 'home')
    return true
  }
  function toast(str: string) {
    const node = el('toast')
    node.textContent = str
    if (s.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      node.animate(
        [
          { opacity: 0, translate: '0 6px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 160 },
      )
    clearTimeout(timer)
    timer = window.setTimeout(() => (el('toast').textContent = ''), 1900)
  }
  g.message = (str) => {
    toast(str)
    ping(720)
  }
  let lastCoin = -Infinity
  g.paid = () => {
    if (
      !s.particles ||
      !s.motion ||
      g.relax ||
      p.time - lastCoin < 1.6 ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    lastCoin = p.time
    const money = el('money')
    const end = money.getBoundingClientRect()
    const coin = document.createElement('i')
    coin.className = 'coin reward'
    coin.textContent = '$'
    el('hud').append(coin)
    const dx = end.left + 22 - innerWidth / 2,
      dy = end.top + 22 - innerHeight / 2
    const flight = coin.animate(
      [
        { transform: 'translate(0,-25px) scale(.3)', opacity: 0 },
        {
          transform: 'translate(' + dx * 0.46 + 'px,-92px) scale(.84)',
          opacity: 1,
          offset: 0.31,
        },
        {
          transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.6)',
          opacity: 0.74,
        },
      ],
      { duration: 530, easing: 'ease-in' },
    )
    flight.onfinish = () => {
      coin.remove()
      money.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], {
        duration: 210,
      })
    }
  }
  g.finish = () => {
    ping(1050)
    open('finish')
  }
  const price = (n: number, id: string) =>
    button('$' + fmt(n), id, p.cash >= n ? 'go' : '', p.cash < n)
  function purchase(n: number, fn: () => void) {
    if (p.cash >= n) {
      p.cash -= n
      fn()
      dirty = true
      ping(890)
    }
  }
  const win = () =>
    button(g.career ? 'Next contract' : 'Another round', 'next', 'go')
  const jobs = tasks
  const modesRow = () =>
    grid(
      modes
        .map((m, i) => button(m, 'mode:' + i, p.mode === i ? 'active' : ''))
        .join('') + button('How to play', 'guide'),
    )
  const range = (key: string, a: number, b: number) =>
    row(
      key === 'zoom' ? 'Zoom' : key === 'density' ? 'Density' : 'Sensitivity',
      Math.round(s[key] * 100) + '%',
      '<input aria-label="' +
        key +
        '" type="range" min="' +
        a +
        '" max="' +
        b +
        '" step=".05" value="' +
        s[key] +
        '" data-key="' +
        key +
        '">',
    )
  const toggle = (k: string, name: string) =>
    row(
      name,
      '',
      button(s[k] ? 'On' : 'Off', 'toggle:' + k, s[k] ? 'active' : ''),
    )
  function contents() {
    const r = g.r,
      m = g.m,
      w = p.world
    switch (active) {
      case 'install':
        return installPanel()
      case 'home':
        return (
          '<div class="app-card"><img src="./192.png" alt=""><div>' +
          worlds[g.field.world][0] +
          '<small>' +
          modes[p.mode] +
          ' · ' +
          weather[g.sky] +
          ' · ' +
          seasons[g.season] +
          '</small></div></div>' +
          '<div class="resume">' +
          button(icon(icons.play) + 'Resume', 'close', 'go') +
          button(icon(icons.gear) + 'Settings', 'settings') +
          '</div>' +
          phoneTools() +
          '<h3>Play modes</h3>' +
          modesRow() +
          '<h3>Garden Club</h3>' +
          menu(
            'worlds',
            'contracts',
            'garage',
            'up',
            'shop',
            'business',
            'awards',
            'book',
            'stats',
            'prestige',
          ) +
          button('Return to spawn', 'recover')
        )
      case 'guide':
        return (
          '<p>Drag anywhere or hold WASD or the arrows. Use short drags for precision. The joystick follows long swipes. A green ring helps you line up straight passes. Turn this off in Settings. Tap the progress bar to see the field. Release to empty your hopper. You earn 80% immediately and the rest on unloading.</p><p>Follow fresh grass to build a combo. Keep heading straight for 6 m for a tip. Slow down in daisies, sprint on straw and upgrade strength to push through brambles. Look for glowing gold.</p><p>Finish at 95% or earn half the fee again for a perfect cut. The route starts with four jobs. Later regions add specialty contracts. A perfect cut also satisfies any career objective. Changing modes keeps your lawn.</p>' +
          menu('contracts', 'up')
        )
      case 'contracts':
        return (
          '<div class="field-card"><canvas id="overview" aria-label="Top-down coverage map"></canvas><div>' +
          worlds[g.field.world][0] +
          '<small>' +
          Math.floor(g.progress * 100) +
          '% mowed</small><p>Dark green shows uncut grass. The red arrow marks your mower.</p></div></div>' +
          row(
            worlds[w][0],
            modes[p.mode] +
              ' · ' +
              (g.career
                ? 'Job ' + (p.jobs + 1) + ' · ' + jobs[g.job]
                : p.mode === 3
                  ? rules[p.trial]
                  : 'Free route'),
          ) +
          (g.career && g.job
            ? '<p>' +
              [
                '',
                'Find caches in tall grass.',
                'Mow 6 m without turning.',
                'Keep mowing fresh grass.',
                'Look for yellow blades.',
                'Cut any non-lawn plants.',
                'Pair horizontal and vertical 6 m passes.',
                'Cut above 74% of top speed.',
                'Follow the blue-green reeds.',
                'Find five different keepsakes.',
                'Chain fresh cuts.',
                'Make straight passes and find caches.',
              ][g.job] +
              ' A 99.9% cut also qualifies.</p>'
            : '') +
          (g.relax || g.endless
            ? '<p>Explore at your own pace.</p>'
            : row(
                g.objective,
                'Fee $' + fmt(g.payout) + ' · Perfect +50%',
                r.done
                  ? win()
                  : button(
                      g.failed ? 'Retry' : 'Mow',
                      g.failed ? 'retry' : 'close',
                      'go',
                    ),
              )) +
          (p.mode === 4 ? button('Repair garden', 'restore', 'go') : '') +
          button('Return to career', 'mode:0') +
          '<h3>Career route · ' +
          p.jobs +
          ' signed off</h3>' +
          worlds
            .map((a, i) =>
              row(
                a[0],
                jobs
                  .slice(0, counts[i])
                  .map(
                    (j, k) =>
                      (first(i) + k < p.jobs ? '✓ ' : '') +
                      (first(i) + k + 1) +
                      ' ' +
                      j,
                  )
                  .join(' · '),
              ),
            )
            .join('')
        )
      case 'worlds':
        return (
          '<p>Take on the next career contract to unlock more regions. Revisit a region to take on extra lawns.</p>' +
          worlds
            .map(([name, , , , ts], i) =>
              row(
                i + 1 + '. ' + name,
                [...new Set(ts)].map((t) => plants[t]).join(' · '),
                i <= g.unlocked
                  ? button(
                      i === w ? 'Here' : 'Visit',
                      'visit:' + i,
                      i === w ? 'active' : '',
                    )
                  : button('Job ' + first(i), '', '', true),
              ),
            )
            .join('') +
          button('Reroll this field', 'replay')
        )
      case 'challenges':
        return (
          '<p>Choose a trial in ' +
          worlds[w][0] +
          '. The featured trial changes daily.</p>' +
          trials
            .map((name, i) =>
              row(
                (Math.floor(Date.now() / 86400000) % 8 === i ? '★ ' : '') +
                  name,
                rules[i],
                button('Start', 'trial:' + i),
              ),
            )
            .join('')
        )
      case 'relax':
        return (
          '<p>Unhurried mowing with no earnings or objectives. Changing density starts a fresh garden.</p>' +
          range('density', 0.5, 1) +
          toggle('regrow', 'Grass grows back') +
          button('Start relaxing', 'playRelax', 'go') +
          menu('garage', 'worlds')
        )
      case 'finish':
        return (
          row(
            'Payment received',
            '$' +
              fmt(g.payout) +
              ' · ' +
              Math.floor(r.sec) +
              ' seconds · ' +
              r.found +
              ' finds',
          ) +
          win() +
          button('Keep mowing · perfect cut +50%', 'close') +
          menu('garage', p.mode === 4 ? 'restore' : 'up')
        )
      case 'garage':
        return (
          '<p>Width · speed · power. Earn mastery by cutting grass with each machine.</p>' +
          machines
            .map(([name, a, b, c, , paint, perk], i) =>
              row(
                '<b style="color:#' +
                  paint.toString(16).padStart(6, '0') +
                  '">●</b> ' +
                  name,
                a +
                  ' m · ' +
                  b +
                  ' m/s · ' +
                  c +
                  ' hp<br>' +
                  perk +
                  ' · Lv ' +
                  Math.min(10, Math.floor(Math.sqrt(p.xp[i] / 12000))),
                p.owned.includes(i)
                  ? button(
                      p.machine === i ? 'Equipped' : 'Use',
                      'equip:' + i,
                      p.machine === i ? 'active' : '',
                    )
                  : price(g.dealer(i), 'equip:' + i),
              ),
            )
            .join('') +
          '<h3>Paint shop</h3>' +
          ['Factory', 'Honey · 5 jobs', 'Ice · 9 finds']
            .map((name, i) =>
              button(
                name,
                'paint:' + i,
                p.paint === i ? 'active' : '',
                i === 1 ? p.complete < 5 : i === 2 && !p.items.every(Boolean),
              ),
            )
            .join('')
        )
      case 'shop':
      case 'up':
        return (
          row(
            machines[m][0],
            g.width.toFixed(2) +
              ' m · ' +
              g.power.toFixed(1) +
              ' power · ' +
              g.capacity +
              ' capacity',
            button(
              active === 'shop' ? 'Tuning' : 'Workshop',
              active === 'shop' ? 'up' : 'shop',
            ),
          ) +
          (active === 'up'
            ? grid(
                ['Machine', 'Company']
                  .map((a, i) =>
                    button(a, 'tab:' + i, tab === i ? 'active' : ''),
                  )
                  .join(''),
              )
            : '<p>Permanent attachments for the entire fleet</p>') +
          parts
            .map((name, i) => {
              if (
                active === 'shop'
                  ? i < 17
                  : tab === 0
                    ? i >= 10
                    : i < 10 || i >= 17
              )
                return ''
              let l = g.lv(i),
                max = l >= g.cap(i)
              const value = (n: number) =>
                [
                  (g.width + (n - l) * machines[m][1] * 0.08).toFixed(2) + ' m',
                  100 + 8 * n + '%',
                  String(g.power + (n - l) * (1 + g.lv(20))),
                  (machines[m][2] * (1 + 0.07 * n + 0.015 * g.mastery)).toFixed(
                    2,
                  ) + ' m/s',
                  100 + 15 * n + '%',
                  100 + 18 * n + '%',
                  String(g.capacity + (n - l) * 250),
                  (n * 0.18).toFixed(2) + ' m',
                  100 + 8 * n + '%',
                  20 * n + '%',
                  100 + 10 * n + '%',
                  100 + 12 * n + '%',
                  100 + 15 * n + '%',
                  100 + 6 * n + '%',
                  100 + 20 * n + '%',
                  40 + 8 * n + '%',
                  5 * n + '%',
                ][i]
              const comparison =
                i >= 17
                  ? effects[i]
                  : max
                    ? 'Max · ' + value(l)
                    : value(l) + ' → ' + value(l + 1) + ' · Lv ' + l
              return row(
                name,
                comparison,
                max ? '✓' : price(g.price(i), 'buy:' + i),
              )
            })
            .join('')
        )
      case 'business':
        return (
          row(
            'Club reputation ' + p.complete,
            '$' + rate(p).toFixed(2) + '/s · Up to 8 hours away',
          ) +
          row(
            'Headquarters ' + p.hq,
            '+25% team income per level',
            p.complete < 8
              ? '8 jobs'
              : p.hq >= 5
                ? '✓'
                : price(15000 * 3 ** p.hq, 'hq'),
          ) +
          crew
            .map((a, i) =>
              row(
                a,
                p.staff[i]
                  ? 'Level ' + p.staff[i] + ' · Active contract'
                  : 'Hire to automate',
                p.staff[i] >= 8
                  ? '✓'
                  : price(costCrew(i, p.staff[i]), 'crew:' + i),
              ),
            )
            .join('') +
          menu('shop', 'prestige')
        )
      case 'prestige':
        return (
          '<p>Branch ' +
          (p.rank + 1) +
          ' · ' +
          p.stars +
          ' mastery points</p><p>After ' +
          route +
          ' jobs, open a branch for 3 points and +25% contract fees. This resets all active fields, jobs and map access. You keep cash, equipment, upgrades, employees, records, cosmetics and finds.</p>' +
          button('Open branch', 'branch', 'go', p.jobs < route) +
          ['+10% sales', '+1 s combo grace', 'Free helper drone']
            .map((a, i) =>
              row(
                a,
                'Lv ' + p.talents[i],
                button(
                  '1 point',
                  'talent:' + i,
                  '',
                  !p.stars || (i === 2 && p.talents[i] > 0),
                ),
              ),
            )
            .join('')
        )
      case 'restore':
        return (
          '<p>Uncover garden features as you cut. Pay to keep each repair in future restorations.</p>' +
          ['Stone walk', 'Benches', 'Rose border', 'Lights']
            .map((a, i) =>
              row(
                a,
                (i + 1) * 18 + '% cleared',
                p.decor[w] > i
                  ? '✓'
                  : p.decor[w] === i && g.progress >= (i + 1) * 0.18
                    ? price(100 * (i + 1) * (w + 1), 'repair')
                    : 'Locked',
              ),
            )
            .join('')
        )
      case 'book':
        return (
          '<p>Find all nine keepsakes for +25% sales and Ice paint.</p>' +
          treasures
            .map((a, i) =>
              row(
                p.items[i] ? a : 'Undiscovered',
                'Slot ' + (i + 1),
                '×' + p.items[i],
              ),
            )
            .join('')
        )
      case 'awards':
        return [
          ['First pass', p.cut, 100],
          ['Clean sweep', p.complete, 1],
          ['Collector', p.items.filter(Boolean).length, 9],
          ['Crew chief', p.staff.filter(Boolean).length, 4],
          ['Fleet owner', p.owned.length, 12],
          ['Unbroken', p.high, 1000],
          ['Explorer', p.trail, 1000],
          ['Trailblazer', p.trail, 10000],
          ['Green thumb', p.cut, 1e6],
          ['Empire', p.jobs + route * p.rank, route],
          ['Tycoon', p.earned, 1e7],
        ]
          .map(([a, n, t]) =>
            row(String(a), fmt(+n) + ' / ' + fmt(+t), n >= t ? '★' : '☆'),
          )
          .join('')
      case 'stats':
        return (
          row('Mowing time', Math.floor(p.time / 60) + ' min') +
          row('Lifetime earnings', '$' + fmt(p.earned)) +
          row('Grass cut', fmt(p.cut)) +
          row('Best combo', fmt(p.high)) +
          row('Endless distance', fmt(p.trail) + ' m') +
          '<h3>Best times</h3>' +
          Object.entries(p.records)
            .map(([k, v]) =>
              row(
                k.startsWith('Job')
                  ? 'Job ' + Number(k.slice(4))
                  : 'Region ' +
                      (+k.split('-')[1] + 1) +
                      ' · ' +
                      (trials[+k.split('-')[2]] || 'Side job'),
                v.toFixed(1) + ' s',
              ),
            )
            .join('')
        )
      case 'settings':
        return (
          phoneTools() +
          '<h3>Controls</h3>' +
          toggle('assist', 'Straight-line assist') +
          range('zoom', 0.75, 1.55) +
          range('sensitivity', 0.55, 1.8) +
          row(
            'Graphics',
            'Tap to cycle',
            button(
              ['Auto', 'Low', 'Medium', 'High', 'Ultra'][s.quality],
              'quality',
            ),
          ) +
          Object.entries({
            sound: 'Sound effects',
            ambient: 'Nature sounds',
            haptic: 'Vibration',
            left: 'Left-handed',
            motion: 'Animations',
            contrast: 'High contrast',
            hint: 'Remaining grass arrow',
            low: 'Battery saver',
            shadow: 'Shadows',
            wind: 'Wind',
            particles: 'Particles',
            fps: 'FPS counter',
          })
            .map(([k, v]) => toggle(k, v))
            .join('') +
          button(
            music.player.src ? 'Change music file' : 'Choose local music',
            'song',
          ) +
          toggle('music', 'Background music') +
          '<h3>Game data</h3>' +
          grid(
            button('Export save', 'export') + button('Import save', 'import'),
          ) +
          button('Reset progress', 'reset')
        )
      case 'reset':
        return (
          '<p>Erase your local career, collection and backup permanently?</p>' +
          button('Erase everything', 'erase') +
          button('Cancel', 'settings', 'go')
        )
      case 'replay':
        return (
          '<p>Discard this lawn and its progress? Earnings stay with you.</p>' +
          button('New layout', 'retry') +
          button('Keep lawn', 'close')
        )
      default:
        return ''
    }
  }
  function open(id: string, keep = false) {
    if (!active || !id) stop()
    if (!active && id) g.save()
    active = id
    overlay.hidden = !id
    el('hud').inert = !!id
    if (!id) {
      redraw()
      hud()
      return
    }
    const y = keep ? main.scrollTop : 0
    header.innerHTML =
      (id === 'home' ? '' : button('‹', 'home')) +
      labels[id] +
      '<small>$' +
      fmt(p.cash) +
      '</small>' +
      button(icon(icons.x), 'close').replace(
        '<button',
        '<button aria-label="Resume"',
      )
    main.innerHTML = contents()
    if (active === 'contracts') overview(el('overview') as HTMLCanvasElement, g)
    main.scrollTop = y
  }
  main.onchange = (e) => {
    const t = e.target as HTMLInputElement,
      k = t.dataset.key
    if (k) {
      s[k] = +t.value
      g.save()
      open(active, true)
    }
  }
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement
    if (target === overlay) return open('')
    let action = target.closest('button')?.dataset.action
    if (!action) return
    const [id, a] = action.split(':'),
      i = Number(a)
    ping(415)
    if (id === 'contracts' && g.r.done && target.closest('#goal'))
      return open('finish')
    if (labels[id]) return open(id)
    dirty = false
    switch (id) {
      case 'skip':
        p.tutorial = false
        g.save()
        return
      case 'close':
        return open('')
      case 'mode':
        if (i === 3) return open('challenges')
        if (i === 2) return open('relax')
        g.leave(i, i === 0 ? g.unlocked : p.world)
        return open('')
      case 'playRelax':
        g.leave(2, p.world, 0, true)
        return open('')
      case 'visit':
        if (i !== p.world) g.leave(p.mode, i, p.trial)
        return open('')
      case 'trial':
        g.leave(3, p.world, i, true)
        return open('')
      case 'next':
        if (g.r.done) g.next()
        return open('')
      case 'recover':
        g.recover()
        return open('')
      case 'retry':
        g.enter(true)
        g.save()
        return open('')
      case 'buy':
        if (g.buy(i)) {
          dirty = true
          ping(820)
        }
        break
      case 'equip':
        if (g.equip(i)) {
          dirty = true
          ping(960)
        }
        break
      case 'paint':
        p.paint = i
        dirty = true
        break
      case 'crew':
        purchase(costCrew(i, p.staff[i]), () => p.staff[i]++)
        break
      case 'hq':
        purchase(15000 * 3 ** p.hq, () => p.hq++)
        break
      case 'repair':
        purchase(
          100 * (p.decor[p.world] + 1) * (1 + p.world),
          () => p.decor[p.world]++,
        )
        break
      case 'branch':
        if (
          p.jobs >= route &&
          confirm('Open a branch and reset the route and all active fields?')
        ) {
          p.rank++
          p.stars += 3
          p.jobs = 0
          p.slots = {}
          p.mode = p.world = 0
          g.enter(true)
          dirty = true
        }
        break
      case 'talent':
        if (p.stars) {
          p.talents[i]++
          p.stars--
          dirty = true
        }
        break
      case 'toggle':
        s[a] = !s[a]
        if (a === 'music') {
          music.enabled = s.music
          if (s.music && !music.player.src) music.pick()
          else if (s.music) music.resume()
          else music.player.pause()
        }
        dirty = true
        break
      case 'song':
        music.pick()
        s.music = true
        dirty = true
        break
      case 'quality':
        s.quality = (s.quality + 1) % 5
        dirty = true
        break
      case 'tab':
        tab = i
        break
      case 'fullscreen':
        return fullscreen()
      case 'prompt':
        void install()
        return
      case 'export': {
        g.save()
        if (android) {
          android.exportSave(encode(p))
          return
        }
        let a = document.createElement('a')
        a.download = 'Cripcrop.json'
        a.href = URL.createObjectURL(
          new Blob([encode(p)], { type: 'application/json' }),
        )
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
        break
      }
      case 'import': {
        let a = document.createElement('input')
        a.type = 'file'
        a.accept = 'application/json,.json'
        a.onchange = async () => {
          try {
            let state = decode(await a.files![0].text())
            if (confirm('Replace this save?')) replace(state)
          } catch {
            alert('Cannot read this save. Progress unchanged.')
          }
        }
        a.click()
        break
      }
      case 'erase':
        indexedDB.deleteDatabase('cripcrop-audio')
        return replace(defaults())
    }
    if (dirty) g.save()
    open(active, true)
  })
  function hud() {
    document.body.classList.toggle('left', s.left)
    document.body.classList.toggle('relax', g.relax)
    let r = g.r
    if (el('money').dataset.n !== fmt(p.cash)) {
      el('money').innerHTML = coin(p.cash)
      el('money').dataset.n = fmt(p.cash)
    }
    document.body.classList.toggle('still', !s.motion)
    el('region').textContent = worlds[g.field.world][0]
    el('label').textContent = g.objective
    el('goal').classList.toggle('paid', g.r.done)
    el('goal').classList.toggle('failed', g.failed)
    el('goal').classList.toggle('endless', g.endless)
    el('percent').textContent = g.endless
      ? ''
      : Math.floor(g.progress * 100) + '%'
    el('goal').querySelector('i')!.style.width = g.progress * 100 + '%'
    el('tutorial').hidden = !p.tutorial || g.relax
    el('bonus').textContent = [
      r.combo >= 50
        ? r.combo + ' streak · +' + Math.min(60, Math.floor(r.combo / 18)) + '%'
        : '',
      g.turbo > 0 ? 'Turbo' : '',
      r.bag > g.capacity * 0.6
        ? 'Bag ' + Math.floor((100 * r.bag) / g.capacity) + '%'
        : '',
    ]
      .filter(Boolean)
      .join(' · ')
    el('up').classList.toggle(
      'ready',
      base.some((_, i) => i < 10 && g.lv(i) < g.cap(i) && g.price(i) <= p.cash),
    )
    el('guide').hidden = true
    if (s.hint && g.progress > 0.78 && g.field.left && !g.endless && !g.relax) {
      let nearest = Infinity,
        theta = 0
      for (const c of g.field.cells)
        if (c && !g.field.cut[c.i]) {
          let d = (c.x - r.x) ** 2 + (c.z - r.z) ** 2
          if (d < nearest) {
            nearest = d
            theta = Math.atan2(c.z - r.z, c.x - r.x)
          }
        }
      let e = el('guide')
      e.hidden = false
      e.style.transform =
        'translate(-50%,-50%) rotate(' + theta + 'rad) translateX(76px)'
    }
  }
  bindDisplay(display)
  return { hud, toast, open, back, fullscreen, paused: () => !!active }
}
