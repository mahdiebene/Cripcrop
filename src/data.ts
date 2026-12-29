export const plants = [
  'Lawn',
  'Timothy',
  'Wild rye',
  'Burdock',
  'Goldleaf',
  'Daisies',
  'Rushes',
  'Straw',
  'Briar',
  'Bamboo',
  'Star fern',
  'Quartz',
]
export const resistance = [1, 1.25, 1.5, 2, 1, 1, 1.35, 0.9, 4, 5, 3, 7]
export const value = [1, 1.4, 1.6, 2.2, 14, 3, 1.8, 1.2, 4, 5, 7, 10]
export const colors = [
  0x83cc38, 0xafdc40, 0x47b848, 0x22824c, 0xffbf12, 0x71ba48, 0x26ac84,
  0xe5af4c, 0x843c76, 0xa3cf52, 0x68ffd9, 0xca98ff,
]
// location, ground, canopy, border, patch types, landmark layout
export const worlds: [string, number, number, number, number[], string][] = [
  ['Clover Cottage', 0x62ae45, 0x64b843, 0xffbd78, [0, 1, 5], 'yard'],
  ['Bramble House', 0x43885a, 0x339362, 0x966245, [2, 1, 3, 5], 'orchard'],
  ['Willow Commons', 0x69b953, 0x9ece44, 0xf4f0cd, [1, 2, 5, 3], 'circle'],
  ['Kingfisher Bend', 0x449f76, 0x278e67, 0xcca77b, [6, 6, 3, 1], 'river'],
  ['Haystack Hill', 0xc59a48, 0xffb245, 0xc15039, [7, 7, 2, 3], 'barn'],
  ['Poppy Hollow', 0x78b352, 0xff9491, 0xf9dbb2, [5, 5, 5, 2], 'heart'],
  ['Koi Courtyard', 0x568f51, 0xffb8ce, 0xd24532, [9, 6, 5, 3], 'gate'],
  ['Mango Cay', 0xe9ca7e, 0x36ad69, 0xa06941, [6, 9, 2, 5], 'isle'],
  ['Copperwood', 0xb17844, 0xf16f31, 0x5b3742, [7, 8, 3, 2], 'grove'],
  ['Snowcap Hamlet', 0xcce4eb, 0x44847a, 0x90504b, [3, 8, 7, 6], 'snow'],
  ['Lost Aqueduct', 0x89a15e, 0x417b4e, 0xad9f71, [9, 8, 3, 4], 'ruins'],
  ['Moonveil Woods', 0x326069, 0x8851d1, 0x7dc0c2, [10, 8, 6, 9], 'fairy'],
  ['Helix Gardens', 0x497d86, 0x3bddd3, 0xe8f8ff, [10, 9, 3, 11], 'lab'],
  ['Prism Basin', 0x786caa, 0xbb83fc, 0x96eeff, [11, 11, 10, 8], 'shards'],
  [
    'Evergreen Frontier',
    0x538747,
    0x92ce53,
    0xd0a26e,
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    'wild',
  ],
]
export const modes = ['Career', 'Endless', 'Relax', 'Challenge', 'Restore']
export const trials = [
  'Speed run',
  'Straight lines',
  'Fuel saver',
  'Treasure trail',
  'Save the daisies',
  'Push only',
  'Hot streak',
  'Hedge maze',
]
export const rules = [
  '95% in 150 s',
  'Make 5 straight 6 m passes',
  '85% within 420 m',
  'Find 4 caches',
  'Cut 75% without daisies',
  '95% with the reel',
  'Reach 220 in one run',
  'Clear 95% between hedges',
]
export const treasures = [
  'Lucky penny',
  'Buried chest',
  'Copper spade',
  'Sun seeds',
  'Spark plug',
  'Porcelain duck',
  'Sun idol',
  'Blue orchid',
  'Turbo cell',
]
export const weather = [
  'Sunshine',
  'Cloud',
  'Drizzle',
  'Breeze',
  'Mist',
  'Golden hour',
]
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
// title, width, speed, strength, price, paint, advantage
export const machines: [
  string,
  number,
  number,
  number,
  number,
  number,
  string,
][] = [
  ['Sunday Reel', 1.18, 2.35, 1, 0, 0xf14624, 'Double straight-pass tips'],
  ['Volt Mini', 1.42, 2.8, 1.35, 760, 0x1bcead, 'Silent drive · longer combos'],
  ['Ember GT', 1.6, 3.35, 1.7, 2300, 0xff7627, 'Sprints on straw'],
  ['Badger HD', 1.83, 3.1, 2.6, 5600, 0xd2db30, 'Weeds never slow you'],
  ['Twinfin', 2.12, 3.5, 3, 19000, 0x389bee, 'Double flower sales'],
  ['Orchard Rider', 2.32, 4, 3.4, 53000, 0xfac328, 'Extra-large hopper'],
  ['Pivot Z', 2.55, 4.45, 4, 140000, 0xdb4168, 'Instant pivot steering'],
  ['Atlas Compact', 2.88, 4.2, 5, 350000, 0x22ab61, 'Wetland traction'],
  ['Forge XL', 3.15, 4.65, 6, 980000, 0xe85a20, 'Bamboo pays double'],
  ['Widewing', 3.68, 4.8, 6.5, 2800000, 0xfec13b, 'Extra side reach'],
  ['Orbit AI', 3.98, 5.35, 7, 6500000, 0xe9fbff, 'Scout drone included'],
  [
    'Nova Flux',
    4.55,
    6.2,
    9,
    14000000,
    0x8955e3,
    'Energy pulses · all terrain',
  ],
]
export const parts = [
  'Deck width',
  'Blade RPM',
  'Strength',
  'Drive speed',
  'Steering',
  'Acceleration',
  'Hopper',
  'Pickup radius',
  'Efficiency',
  'Unloader',
  'Grass price',
  'Job bonus',
  'Luck',
  'Tips',
  'Crew speed',
  'Offline rate',
  'Dealer discount',
  'Magnet',
  'Turbo',
  'Side blades',
  'Twin deck',
  'Auto sale',
  'Cache scanner',
  'Extension',
  'Drone',
  'Vacuum',
]
export const effects = [
  '8% wider',
  '8% less drag',
  '+1 power',
  '7% faster',
  '15% tighter',
  '18% quicker',
  '+250 bundles',
  '+0.18 m cache reach',
  '8% less load',
  '20% less unload drag',
  '10% sales',
  '12% payout',
  '15% more drops',
  '6% cash',
  '20% production',
  '20% base idle income',
  '5% cheaper',
  '+1 m attraction',
  'Boost every 500 streak',
  '+0.4 m width',
  'Twice the torque',
  'No unload slowdown',
  'Highlight treasure',
  '+0.65 m width',
  'Cuts beside you',
  '+25% yield',
]
export const base = [
  65, 60, 120, 90, 55, 55, 95, 75, 80, 100, 180, 250, 430, 500, 1200, 1500, 800,
  900, 1700, 3000, 4500, 2300, 1300, 12000, 19000, 8500,
]
export const crew = [
  'Pip · cottage lawns',
  'June · park routes',
  'Sol · farm estates',
  'Auto fleet · night shift',
]
export function rng(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const clamp = (x: number, l: number, h: number) =>
  Math.max(l, Math.min(h, x))
// The first neighbourhood is deliberately short. Later clients request mixed work.
export const tasks = [
  'Full cut',
  'Buried keepsakes',
  'Striped finish',
  'Continuous cut',
  'Gold rush',
  'Wild harvest',
  'Cross stripes',
  'Early bird',
  'Monsoon rush',
  'Seed library',
  'Long ribbons',
  'Estate showcase',
]
export const counts = [4, 4, 6, 6, 8, 8, 10, 10, 12, 12, 12, 12, 12, 12, 12]
export const first = (w: number) =>
  counts.slice(0, w).reduce((a, b) => a + b, 0)
export const route = first(worlds.length)
export function region(job: number) {
  return counts.reduce((n, _, w) => (job >= first(w) ? w : n), 0)
}
