const $ = (x) => document.getElementById(x),
  range = (n) => Array.from({ length: n }, (_, i) => i),
  defs = {}
function def(id, name, pins, fn) {
  defs[id] = { name, p: pins.split(' '), fn }
}
const quad = '1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC'
for (let [id, n, f] of [
  [7400, 'NAND', (a, b) => 1 - (a & b)],
  [7408, 'AND', (a, b) => a & b],
  [7432, 'OR', (a, b) => a | b],
  [7486, 'XOR', (a, b) => a ^ b],
  [7402, 'NOR', (a, b) => 1 - (a | b)],
]) {
  let nor = id == 7402
  def(id, 'Quad ' + n, nor ? '1Y 1A 1B 2Y 2A 2B GND 3A 3B 3Y 4A 4B 4Y VCC' : quad, (r, o) =>
    (nor
      ? [
          [2, 3, 1],
          [5, 6, 4],
          [8, 9, 10],
          [11, 12, 13],
        ]
      : [
          [1, 2, 3],
          [4, 5, 6],
          [9, 10, 8],
          [12, 13, 11],
        ]
    ).forEach(([a, b, y]) => o(y, f(r(a), r(b)))),
  )
}
def(7404, 'Hex inverter', 'A Y A Y A Y GND Y A Y A Y A VCC', (r, o) =>
  [1, 3, 5, 9, 11, 13].forEach((a) => o(a < 7 ? a + 1 : a - 1, 1 - r(a))),
)
def(7474, 'Dual D flip-flop', 'CLR̅ D CLK PRE̅ Q Q̅ GND Q̅ Q PRE̅ CLK D CLR̅ VCC', ff)
def(7476, 'Dual JK flip-flop', 'CLK PRE̅ CLR̅ J VCC CLK PRE̅ CLR̅ J Q̅ Q K GND Q̅ Q K', ff)
function ff(r, o, c, step) {
  let jk = c.id == 7476
  ;(jk
    ? [
        [3, 4, 1, 2, 15, 14, 16],
        [8, 9, 6, 7, 11, 10, 12],
      ]
    : [
        [1, 2, 3, 4, 5, 6],
        [13, 12, 11, 10, 9, 8],
      ]
  ).forEach(([cl, d, k, pr, q, b, t], i) => {
    let v = c.q[i],
      clk = r(k)
    if (!r(cl) || !r(pr)) v = 1 - r(pr)
    else if (step && c.last[i] == +jk && clk != +jk) v = jk ? (v ? 1 - r(t) : r(d)) : r(d)
    if (step) {
      c.q[i] = v
      c.last[i] = clk
    }
    o(q, v)
    o(b, !r(cl) && !r(pr) ? 1 : 1 - v)
  })
}
def(7483, '4-bit adder', 'A4 S3 A3 B3 VCC S2 B2 A2 S1 A1 B1 GND Cin Cout S4 B4', (r, o) => {
  let n = r(13)
  ;[10, 8, 3, 1].forEach((a, i) => (n += (r(a) + r([11, 7, 4, 16][i])) << i))
  ;[9, 6, 2, 15, 14].forEach((a, i) => o(a, (n >> i) & 1))
})
def(7485, '4-bit comparator', 'B3 <in =in >in >out =out <out GND B0 A0 B1 A1 A2 B2 A3 VCC', (r, o) => {
  let n = [10, 12, 13, 15].reduce((v, a, i) => v + ((r(a) - r([9, 11, 14, 1][i])) << i), 0)
  o(5, n ? +(n > 0) : +(!r(3) && !r(2)))
  o(6, n ? 0 : r(3))
  o(7, n ? +(n < 0) : +(!r(3) && !r(4)))
})
def(74151, '8-to-1 multiplexer', 'D3 D2 D1 D0 Y W EN̅ GND C B A D7 D6 D5 D4 VCC', (r, o) => {
  let v = r(7) ? 0 : r([4, 3, 2, 1, 15, 14, 13, 12][r(11) + 2 * r(10) + 4 * r(9)])
  o(5, v)
  o(6, 1 - v)
})
def(74138, '3-to-8 decoder', 'A B C E̅ E̅ E Y7 GND Y6 Y5 Y4 Y3 Y2 Y1 Y0 VCC', (r, o) =>
  [15, 14, 13, 12, 11, 10, 9, 7].forEach((a, i) =>
    o(a, +(!!(r(4) || r(5) || !r(6)) || i != r(1) + 2 * r(2) + 4 * r(3))),
  ),
)
def(7490, 'Decade counter', 'CLKB R0 R0 NC VCC R9 R9 QC QB GND QD QA NC CLKA', (r, o, c, step) => {
  let [a, b] = c.q
  if (r(6) && r(7)) {
    a = 1
    b = 4
  } else if (r(2) && r(3)) a = b = 0
  else if (step) {
    if (c.last[0] && !r(14)) a ^= 1
    if (c.last[1] && !r(1)) b = (b + 1) % 5
  }
  if (step) {
    c.q = [a, b]
    c.last = [r(14), r(1)]
  }
  o(12, a)
  ;[9, 8, 11].forEach((p, i) => o(p, (b >> i) & 1))
})
def(7495, '4-bit shift register', 'DS A B C D MODE GND CLK2 CLK1 QD QC QB QA VCC', (r, o, c, step) => {
  let v = c.q[0],
    m = r(6)
  if (step) {
    if (c.last[m] && !r(9 - m)) v = m ? r(2) + 2 * r(3) + 4 * r(4) + 8 * r(5) : (v * 2 + r(1)) & 15
    c.last = [r(9), r(8)]
    c.q[0] = v
  }
  range(4).forEach((i) => o(13 - i, (v >> i) & 1))
})
function chip(id) {
  return { id: +id, q: [0, 0], last: [0, 0] }
}
function pins(c, i, f) {
  defs[c.id].p.forEach((n, j) => f(i + '.' + (j + 1), n, j + 1))
}

// Every local supply terminal is a tap on one of two common rails.
const copy = (x) => JSON.parse(JSON.stringify(x))
const MAX_PORTS = 32
const defaults = () => ({
  columns: 3, spacing: 12, thickness: 1.5, trace: 'flow', traceSpeed: 1,
  tint: '#b96720', grid: true, hz: 1, names: {}, colors: {},
})
const blank = () => ({
  c: [null, null, null], w: [], bits: Array(12).fill(0), outputs: 8,
  setup: defaults(), clk: 0, on: false,
})
const within = (n, max) => Number.isInteger(n) && n > 0 && n <= max
const hexColor = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const wireKey = (wire) => wire.join('/')
function resizeProblem(t, inputs, outputs, slots) {
  if (!within(inputs, MAX_PORTS) || !within(outputs, MAX_PORTS) || !within(slots, 18))
    return 'Choose 1–32 inputs and LEDs, and 1–18 sockets.'
  const used = t.w.flat().filter((a) =>
    (a[0] === 'I' && +a.slice(1) >= inputs) || (a[0] === 'L' && +a.slice(1) >= outputs))
  if (used.length) return 'Disconnect ' + [...new Set(used)].join(', ') + ' before removing these ports.'
  const occupied = t.c.findIndex((c, i) => i >= slots && c)
  return occupied < 0 ? '' : 'Remove the IC in U' + (occupied + 1) + ' before reducing sockets.'
}
function changeSize(t, inputs, outputs, slots) {
  const problem = resizeProblem(t, inputs, outputs, slots)
  if (problem) throw Error(problem)
  t.bits = range(inputs).map((i) => t.bits[i] ?? 0)
  t.outputs = outputs
  t.c = range(slots).map((i) => t.c[i] ?? null)
  for (const key of Object.keys(t.setup.names))
    if (+key.slice(1) >= (key[0] === 'I' ? inputs : outputs)) delete t.setup.names[key]
}
function powerPin(c, i, name) {
  return i + '.' + (defs[c.id].p.indexOf(name) + 1)
}
function network(s) {
  let parent = new Map()
  function root(a) {
    let node = a
    while (parent.has(node)) node = parent.get(node)
    if (node !== a) parent.set(a, node)
    return node
  }
  function join(a, b) {
    a = root(a)
    b = root(b)
    if (a !== b) parent.set(a, b)
  }
  s.c.forEach((_, i) => {
    join('V' + i, 'V')
    join('G' + i, 'G')
  })
  s.w.forEach(([a, b]) => join(a, b))
  return root
}
function label(a) {
  if (a.includes('.')) {
    const [i, p] = a.split('.')
    return 'U' + (+i + 1) + ' pin ' + p
  }
  if (a == 'K') return 'CLK'
  if (/^[VG]/.test(a))
    return (a.length > 1 ? 'U' + (+a.slice(1) + 1) + ' ' : '') + (a[0] == 'V' ? '+5 V' : 'GND')
  return a
}
function simulate(s) {
  const root = network(s),
    issues = [],
    bad = new Set(),
    missing = [],
    driven = {}
  const val = (a) => values[root(a)],
    active = []
  let values = {},
    stable = false,
    conflicts = []
  if (root('V') == root('G')) {
    issues.push('Short between +5 V and GND')
    bad.add(root('V'))
  }
  const result = () => ({ root, issues, bad, missing, read: (a) => (bad.has(root(a)) ? '!' : val(a)) })
  if (!s.on || bad.size) return result()
  // Start feedback networks from the last settled output levels.
  for (let [a, v] of Object.entries(s.memory || {})) values[root(a)] = v
  values[root('V')] = 1
  values[root('G')] = 0
  values[root('K')] = s.clk
  s.bits.forEach((v, i) => (values[root('I' + i)] = v))
  function settle() {
    for (let pass = 0; pass < 96; pass++) {
      let next = {},
        src = {}
      conflicts = []
      bad.clear()
      function drive(a, v) {
        let k = root(a)
        if (k in next) {
          bad.add(k)
          conflicts.push(
            (next[k] === v ? 'Multiple drivers' : 'Short') + ' · ' + label(src[k]) + ' and ' + label(a),
          )
        }
        next[k] = v
        src[k] = a
      }
      drive('V', 1)
      drive('G', 0)
      drive('K', s.clk)
      s.bits.forEach((v, i) => drive('I' + i, v))
      s.c.forEach((c, i) => {
        if (!c) return
        let key = (p) => i + '.' + p
        active[i] =
          root(powerPin(c, i, 'VCC')) === root('V') && root(powerPin(c, i, 'GND')) === root('G')
        if (active[i])
          defs[c.id].fn(
            (p) => val(key(p)) ?? 0,
            (p, v) => {
              drive(key(p), v)
              driven[key(p)] = v
            },
            c,
            false,
          )
      })
      const same = JSON.stringify(values) === JSON.stringify(next)
      values = next
      if (same) return true
    }
    return false
  }
  // Sample all edge-sensitive parts from the same settled snapshot.
  for (let step = 0; step < 40; step++) {
    stable = settle()
    if (!stable || bad.size) break
    let before = JSON.stringify(s.c)
    s.c.forEach((c, i) => {
      if (active[i])
        defs[c.id].fn(
          (p) => val(i + '.' + p) ?? 0,
          () => {},
          c,
          true,
        )
    })
    if (before === JSON.stringify(s.c)) break
    stable = false
  }
  issues.push(...conflicts)
  if (!stable) {
    issues.push('Unstable feedback · check the loop or initialise it')
    values = {}
  }
  if (!bad.size && stable) s.memory = driven
  s.c.forEach((c, i) => {
    if (!c || active[i]) return
    for (let [n, r] of [
      ['VCC', 'V'],
      ['GND', 'G'],
    ]) {
      let a = powerPin(c, i, n)
      if (root(a) !== root(r)) {
        missing.push(a)
        issues.push(label(a) + ' needs ' + label(r))
      }
    }
  })
  for (let [a, b] of s.w)
    if (stable && val(a) == null && !missing.length)
      issues.push('No source · ' + label(a) + ' ↔ ' + label(b))
  return result()
}
function normalise(t) {
  if (!Array.isArray(t.c) || t.c.length > 18 || !Array.isArray(t.w) || t.w.length > 750) throw Error()
  const bit = (x) => x === 1 || x === 0
  if (!Array.isArray(t.bits) || !within(t.bits.length, MAX_PORTS) || !t.bits.every(bit) || !bit(t.clk)) throw Error()
  const s = blank()
  const legacy = t.outputs === undefined && t.bits.length === 8
  s.c = Array(t.c.length || 3).fill(null)
  s.bits = legacy ? [...t.bits, 0, 0, 0, 0] : [...t.bits]
  s.outputs = t.outputs ?? 8
  if (!within(s.outputs, MAX_PORTS)) throw Error()
  const cfg = t.setup || {}
  for (const [key, allowed] of Object.entries({
    columns: [1, 2, 3], spacing: [10, 12, 16, 20], thickness: [1, 1.5, 2, 2.5],
    trace: ['flow', 'steady', 'off'], traceSpeed: [0.5, 1, 2], grid: [true, false],
  })) if (allowed.includes(cfg[key])) s.setup[key] = cfg[key]
  if (hexColor(cfg.tint)) s.setup.tint = cfg.tint
  if (Number.isFinite(cfg.hz) && cfg.hz >= 0.1 && cfg.hz <= 10) s.setup.hz = cfg.hz
  s.clk = t.clk
  t.c.forEach((c, i) => {
    if (c === null) {
      s.c[i] = null
      return
    }
    if (!Number.isInteger(c.id) || !defs[c.id]) throw Error()
    s.c[i] = chip(c.id)
    for (let k of ['q', 'last'])
      if (
        Array.isArray(c[k]) &&
        c[k].length === 2 &&
        c[k].every((n) => Number.isInteger(n) && n >= 0 && n < 16)
      )
        s.c[i][k] = c[k].slice()
  })
  const valid = new Set(['K', ...range(t.bits.length).map((i) => 'I' + i), ...range(s.outputs).map((i) => 'L' + i)])
  for (const pin of valid) {
    const name = cfg.names?.[pin]
    if (pin !== 'K' && typeof name === 'string') s.setup.names[pin] = name.trim().slice(0, 6)
  }
  s.c.forEach((c, i) => {
    if (c) {
      valid.add('V' + i)
      valid.add('G' + i)
      pins(c, i, (a) => valid.add(a))
    }
  })
  for (let pair of t.w) {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error()
    let w = pair.map((a, j) => {
      if (a === 'V' || a === 'G') {
        const i = parseInt(pair[1 - j])
        return a + (s.c[i] ? i : s.c.findIndex(Boolean))
      }
      return a
    })
    if (!w.every((a) => valid.has(a))) throw Error()
    s.w.push(w)
    const key = wireKey(w)
    if (hexColor(cfg.colors?.[key])) s.setup.colors[key] = cfg.colors[key]
  }
  return s
}
