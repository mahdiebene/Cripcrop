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
  crew,
  effects,
  machines,
  modes,
  parts,
  plants,
  rules,
  treasures,
  trials,
  worlds,
} from './data.ts'
import { costCrew, defaults, Game, rate } from './game.ts'
import { decode, encode, replace } from './save.ts'
import { el, icon, icons, fmt, playDisplay } from './hud.ts'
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
  play: 'Game modes',
  club: 'Garden Club',
  business: 'Crews',
  contracts: 'Field map',
  book: 'Field book',
  stats: 'Statistics',
  awards: 'Awards',
  settings: 'Settings',
  finish: 'Job complete',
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
  const hud = playDisplay(g, ping)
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
  const tiles = (s: string) => '<div class="tiles">' + s + '</div>'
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
        '" step=".01" value="' +
        s[key] +
        '" data-key="' +
        key +
        '">',
    )
  const toggle = (k: string, name: string) =>
    '<button class="setting" data-action="toggle:' +
    k +
    '" aria-pressed="' +
    s[k] +
    '">' +
    name +
    '<span aria-hidden="true">' +
    (s[k] ? 'On' : 'Off') +
    '</span></button>'
  function contents() {
    const r = g.r,
      m = g.m,
      w = p.world
    switch (active) {
      case 'install':
        return installPanel()
      case 'home':
        return (
          '<div class="pause-sheet"><div><div class="resume">' +
          button(icon(icons.play) + 'Resume', 'close', 'go') +
          button(icon(icons.gear) + 'Settings', 'settings') +
          '</div>' +
          button(
            icon(icons.map) +
              '<span>' +
              worlds[g.field.world][0] +
              '<small>' +
              modes[p.mode] +
              (g.relax ? '' : ' · ' + g.objective) +
              '</small></span>›',
            'contracts',
            'location',
          ) +
          tiles(
            button(icon(icons.map) + labels.worlds, 'worlds') +
              button(icon(icons.garage) + labels.garage, 'garage') +
              button(icon(icons.up) + labels.up, 'up'),
          ) +
          (p.mode === 4 ? button('Repair garden', 'restore') : '') +
          '</div><div>' +
          '<div class="grid quick">' +
          button(icon(icons.modes) + labels.play, 'play') +
          button(icon(icons.leaf) + labels.club, 'club') +
          '</div>' +
          phoneTools() +
          '<div class="grid utility">' +
          button('Help', 'guide') +
          button('Recover mower', 'recover') +
          '</div></div></div>'
        )
      case 'play':
        return grid(
          modes
            .map((m, i) => button(m, 'mode:' + i, p.mode === i ? 'active' : ''))
            .join('') + button('Help', 'guide'),
        )
      case 'club':
        return menu('business', 'shop', 'prestige', 'book', 'stats', 'awards')
      case 'guide':
        return (
          row(
            'Steer',
            'Drag anywhere or press WASD or the arrows. Short drags let you mow slowly. The green ring helps you hold a straight line.',
          ) +
          row(
            'Earn',
            'Mow fresh grass to grow the gold ring and boost earnings. Stop to sell the grass in your hopper.',
          ) +
          row(
            'Finish',
            'Tap the meter for a map and goals. Finish at 95% with the job goal, or mow it all for a 50% bonus. Tap Next when ready.',
          ) +
          menu('contracts', 'up')
        )
      case 'contracts': {
        const job = g.career
          ? 'Job ' + (p.jobs + 1) + ' · ' + jobs[g.job]
          : p.mode === 3
            ? trials[p.trial]
            : modes[p.mode]
        const hint = g.failed
          ? p.trial === 0
            ? 'Time ran out'
            : p.trial === 2
              ? 'Distance limit reached'
              : 'Daisies cut'
          : p.mode === 3
            ? rules[p.trial]
            : g.job
              ? [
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
                ][g.job]
              : ''
        return (
          '<div class="field-card"><canvas id="overview" aria-label="Top-down coverage map"></canvas><div>' +
          worlds[g.field.world][0] +
          '<small>' +
          job +
          '</small><p>' +
          Math.floor(g.progress * 100) +
          '% mowed</p>' +
          '<div class="legend">Uncut grass</div></div></div>' +
          (g.relax || g.endless
            ? button('Resume', 'close', 'go')
            : row(
                g.objective,
                r.done
                  ? r.perfect
                    ? 'Bonus paid'
                    : 'Mow 100% for +50%'
                  : hint || 'Fee $' + fmt(g.payout) + ' · Perfect +50%',
                r.done
                  ? win()
                  : button(
                      g.failed ? 'Retry' : 'Mow',
                      g.failed ? 'retry' : 'close',
                      'go',
                    ),
              )) +
          (p.mode === 4 ? button('Repair garden', 'restore', 'go') : '') +
          (g.relax
            ? ''
            : '<div class="tally">' +
              '<span>Hopper<b>' +
              r.bag +
              ' / ' +
              g.capacity +
              '</b></span>' +
              '<span>Streak<b>' +
              r.combo +
              ' · +' +
              Math.min(60, Math.floor(r.combo / 18)) +
              '%</b></span>' +
              '<span>Finds<b>' +
              r.found +
              '</b></span></div>') +
          (g.career ? '' : button('Return to career', 'mode:0')) +
          tiles(
            button('Travel', 'worlds') +
              button('Garage', 'garage') +
              button('Upgrades', 'up'),
          ) +
          '<details><summary>Career route · ' +
          p.jobs +
          ' complete</summary>' +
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
            .join('') +
          '</details>'
        )
      }
      case 'worlds':
        return (
          '<p>Complete career jobs to unlock regions.</p>' +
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
          '<p>' +
          worlds[w][0] +
          ' · ★ Daily trial</p>' +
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
            worlds[g.field.world][0],
            Math.floor(g.progress * 100) + '% mowed · ' + r.found + ' finds',
            r.perfect ? 'Perfect +50%' : 'Paid',
          ) +
          win() +
          (r.perfect ? '' : button('Keep mowing for +50%', 'close')) +
          menu('contracts', p.mode === 4 ? 'restore' : 'up')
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
          toggle('focus', 'Hide meters while mowing') +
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
    overlay.classList.toggle('home', id === 'home')
    overlay.hidden = !id
    el('hud').inert = !!id
    if (!id) {
      redraw()
      hud()
      return
    }
    const y = keep ? main.scrollTop : 0
    header.innerHTML =
      (id === 'home'
        ? ''
        : '<button data-action="home" aria-label="Pause menu">‹</button>') +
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
  main.oninput = (e) => {
    const slider = e.target as HTMLInputElement
    if (slider.type !== 'range') return
    const readout = slider.closest('.row')?.querySelector('small')
    if (readout) readout.textContent = Math.round(+slider.value * 100) + '%'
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
    if (!['equip', 'buy', 'skip'].includes(id)) ping(415)
    // A failed trial is explained on the map. Retry is also one tap from the field.
    if (id === 'contracts' && g.r.done && target.closest('#goal'))
      return open('finish')
    if (labels[id]) return open(id)
    dirty = false
    switch (id) {
      case 'skip':
        p.tutorial = false
        hud()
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
  bindDisplay(display)
  return { hud, toast, open, back, fullscreen, paused: () => !!active }
}
