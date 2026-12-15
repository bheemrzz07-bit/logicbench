// The catalogue constructs ordinary trainer projects using physical pin numbers.
// The exercise formulas are independent oracles for the regression tests.
const experiments = []
const bits = (n, width) => range(width).map((i) => (n >> (width - i - 1)) & 1)
const num = (x) => x.reduce((a, b) => a * 2 + b, 0)
function circuit(group, title, inputs, outputs, description, build, expected, steps) {
  const s = blank(),
    ports = inputs.split(' '),
    leds = outputs.split(' ')
  s.on = true
  s.c = []
  const wire = (a, ...dest) => dest.forEach((b) => s.w.push([a, b]))
  function add(id) {
    const i = s.c.push(chip(id)) - 1
    wire('V' + i, powerPin(s.c[i], i, 'VCC'))
    wire('G' + i, powerPin(s.c[i], i, 'GND'))
    return (p) => i + '.' + p
  }
  const pools = {}
  function gate(id, a, b) {
    const pool = (pools[id] ??= [])
    if (!pool.length) {
      const pin = add(id)
      const layout =
        id === 7404
          ? [
              [1, 2],
              [3, 4],
              [5, 6],
              [9, 8],
              [11, 10],
              [13, 12],
            ]
          : id === 7402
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
      for (let row of layout) pool.push(row.map(pin))
    }
    const row = pool.shift()
    wire(a, row[0])
    if (row.length === 3) wire(b, row[1])
    return row.at(-1)
  }
  const [nand, nor, and, or, xor, inv] = [7400, 7402, 7408, 7432, 7486, 7404].map(
    (id) => (a, b) => gate(id, a, b),
  )
  const result = build(
    { add, wire, nand, nor, and, or, xor, inv, gate },
    ...ports.map((_, i) => 'I' + i),
  )
  result.forEach((a, i) => wire(a, 'L' + i))
  while (s.c.length < 3) s.c.push(null)
  experiments.push({ group, title, ports, leds, description, s, expected, steps })
}
const logic = 'Logic gates',
  arithmetic = 'Arithmetic',
  code = 'Codes & parity',
  routes = 'Data routing',
  compare = 'Comparators',
  memory = 'Flip-flops',
  counting = 'Counters',
  registers = 'Registers'
for (const [id, name, fn] of [
  [7400, 'NAND', (a, b) => 1 - (a & b)],
  [7402, 'NOR', (a, b) => 1 - (a | b)],
  [7408, 'AND', (a, b) => a & b],
  [7432, 'OR', (a, b) => a | b],
  [7486, 'XOR', (a, b) => a ^ b],
]) {
  circuit(
    logic,
    name + ' gate',
    'A B',
    'Y',
    'Verify the four input combinations on a single gate.',
    ({ gate }, a, b) => [gate(id, a, b)],
    (a, b) => [fn(a, b)],
  )
}
circuit(
  logic,
  'NOT gate',
  'A',
  'Y',
  'The output inverts the input.',
  ({ inv }, a) => [inv(a)],
  (a) => [1 - a],
)
circuit(
  logic,
  'XNOR gate',
  'A B',
  'Y',
  'The output goes high when both bits match.',
  ({ xor, inv }, a, b) => [inv(xor(a, b))],
  (a, b) => [+(a === b)],
)
for (let type of ['nand', 'nor']) {
  const isN = type === 'nand'
  for (let name of ['NOT', 'AND', 'OR', 'XOR', 'XNOR']) {
    circuit(
      logic,
      name + ' using ' + type.toUpperCase(),
      name === 'NOT' ? 'A' : 'A B',
      'Y',
      'Build ' + name + ' entirely from universal ' + type.toUpperCase() + ' gates.',
      (tools, a, b) => {
        let g = tools[type],
          neg = (x) => g(x, x)
        if (name === 'NOT') return [neg(a)]
        if (name === 'AND' || name === 'OR')
          return [(name === 'AND') === isN ? neg(g(a, b)) : g(neg(a), neg(b))]
        let n = g(a, b),
          v = g(g(a, n), g(b, n))
        return [(name === 'XOR') === isN ? v : neg(v)]
      },
      (a, b) => [{ NOT: 1 - a, AND: a & b, OR: a | b, XOR: a ^ b, XNOR: 1 - (a ^ b) }[name]],
    )
  }
}
for (let full of [false, true]) {
  const type = full ? 'Full' : 'Half'
  for (let universal of [true, false]) {
    circuit(
      arithmetic,
      type + ' adder · ' + (universal ? 'NAND' : 'basic gates'),
      full ? 'A B Cin' : 'A B',
      'Sum Carry',
      universal
        ? 'Follow the first NAND output in each XOR block to see how carry is formed.'
        : 'Sum is odd parity. Carry is high for totals of two or more.',
      (board, a, b, c) => {
        const { nand, xor, and, or } = board
        if (!universal) {
          let p = xor(a, b)
          return full ? [xor(p, c), or(and(a, b), and(p, c))] : [p, and(a, b)]
        }
        // Match the 7400 lab layout (gates 1, 2, 4, 3).
        function block(x, y) {
          const p = board.add(7400),
            w = board.wire
          w(x, p(1), p(4))
          w(y, p(2), p(12))
          w(p(3), p(5), p(13))
          w(p(6), p(10))
          w(p(11), p(9))
          return [p(8), p(3)]
        }

        const [p, u] = block(a, b),
          [q, v] = full ? block(p, c) : [p, u]
        return [q, nand(v, u)]
      },
      (a, b, c = 0) => [(a + b + c) % 2, +(a + b + c > 1)],
    )
  }
  circuit(
    arithmetic,
    type + ' subtractor',
    full ? 'A B Bin' : 'A B',
    'Diff Borrow',
    'Subtract B and any incoming borrow from A.',
    ({ xor, inv, and, or }, a, b, c) => {
      let p = xor(a, b),
        u = and(inv(a), b)
      return full ? [xor(p, c), or(u, and(inv(p), c))] : [p, u]
    },
    (a, b, c = 0) => [(a - b - c) & 1, +(a - b - c < 0)],
  )
}
for (let sub of [false, true]) {
  circuit(
    arithmetic,
    sub ? '4-bit subtractor · 7483' : '4-bit parallel adder · 7483',
    'A3 A2 A1 A0 B3 B2 B1 B0',
    sub ? 'D3 D2 D1 D0 NoBorrow' : 'S3 S2 S1 S0 Carry',
    sub
      ? 'Invert B and tie carry-in high for two’s complement subtraction.'
      : 'Carry-in is grounded. L4 shows the extra carry bit.',
    ({ add, wire, inv }, ...x) => {
      let p = add(7483)
      ;[1, 3, 8, 10, 16, 4, 7, 11].forEach((n, i) => wire(i >= 4 && sub ? inv(x[i]) : x[i], p(n)))
      wire(sub ? 'V0' : 'G0', p(13))
      return [15, 2, 6, 9, 14].map(p)
    },
    (...x) => {
      let a = num(x.slice(0, 4)),
        b = num(x.slice(4)),
        v = sub ? a + 16 - b : a + b
      return [...bits(v, 4), v >> 4]
    },
  )
}
for (let n of [1, 2, 3, 4]) {
  const names = ['A', 'B'].flatMap((p) => range(n).map((i) => p + (n - 1 - i))).join(' ')
  circuit(
    compare,
    n + '-bit magnitude comparator',
    names,
    'A>B A=B A<B',
    'Compare unsigned A and B. Unused high-order bits are grounded. The equality cascade input starts high.',
    ({ add, wire }, ...x) => {
      let p = add(7485)
      wire('V0', p(3))
      wire('G0', p(2), p(4))
      for (let i = 0; i < 4; i++) {
        wire(i < n ? x[n - 1 - i] : 'G0', p([10, 12, 13, 15][i]))
        wire(i < n ? x[2 * n - 1 - i] : 'G0', p([9, 11, 14, 1][i]))
      }
      return [5, 6, 7].map(p)
    },
    (...x) => {
      let a = num(x.slice(0, n)),
        b = num(x.slice(n))
      return [+(a > b), +(a == b), +(a < b)]
    },
  )
}
circuit(
  compare,
  '1-bit comparator · gates',
  'A B',
  'A>B A=B A<B',
  'Use XOR and an inverter for equality.',
  ({ inv, xor, and }, a, b) => [and(a, inv(b)), inv(xor(a, b)), and(inv(a), b)],
  (a, b) => [+(a > b), +(a === b), +(a < b)],
)
for (let n of [3, 4])
  for (let gray of [true, false]) {
    let bus = (p) =>
      range(n)
        .map((i) => p + (n - i - 1))
        .join(' ')
    circuit(
      code,
      n + '-bit ' + (gray ? 'Gray to binary' : 'Binary to Gray'),
      bus(gray ? 'G' : 'B'),
      bus(gray ? 'B' : 'G'),
      'Pass the most significant bit through directly. XOR ' +
        (gray ? 'each next bit with the previous decoded bit.' : 'each adjacent pair of input bits.'),
      ({ xor }, ...x) => {
        let y = [x[0]]
        for (let i = 1; i < n; i++) y.push(xor(x[i], gray ? y[i - 1] : x[i - 1]))
        return y
      },
      (...x) => {
        let k = num(x)
        return bits(gray ? k ^ (k >> 1) ^ (k >> 2) ^ (k >> 3) : k ^ (k >> 1), n)
      },
    )
  }
circuit(
  code,
  'Parity generator · 4-bit',
  'A B C D',
  'Even Odd',
  'Each parity bit makes the total number of ones even or odd.',
  ({ xor, inv }, ...x) => {
    let y = x.reduce(xor)
    return [y, inv(y)]
  },
  (...x) => {
    let v = x.reduce((a, b) => a + b) % 2
    return [v, 1 - v]
  },
)
circuit(
  code,
  'Even parity checker',
  'A B C P',
  'Error',
  'A high output flags an odd total number of ones.',
  ({ xor }, ...x) => [x.reduce(xor)],
  (...x) => [x.reduce((a, b) => a + b) % 2],
)
circuit(
  code,
  'BCD to excess-3',
  'B3 B2 B1 B0',
  'X3 X2 X1 X0',
  'For decimal digits 0–9 add 0011. Higher inputs show the raw low four bits.',
  ({ add, wire }, ...x) => {
    let p = add(7483)
    ;[1, 3, 8, 10].forEach((v, i) => wire(x[i], p(v)))
    wire('G0', p(13), p(16), p(4))
    wire('V0', p(7), p(11))
    return [15, 2, 6, 9].map(p)
  },
  (...x) => bits(num(x) + 3, 4),
)
circuit(
  routes,
  '2-to-1 multiplexer',
  'D0 D1 S',
  'Y',
  'S selects D0 or D1.',
  ({ and, inv, or }, a, b, s) => [or(and(a, inv(s)), and(b, s))],
  (a, b, s) => [s ? b : a],
)
circuit(
  routes,
  '4-to-1 multiplexer',
  'D0 D1 D2 D3 S1 S0',
  'Y',
  'Use the low four channels of the 74151.',
  ({ add, wire }, ...x) => {
    let p = add(74151)
    ;[4, 3, 2, 1, 10, 11].forEach((n, i) => wire(x[i], p(n)))
    wire('G0', ...[7, 9, 12, 13, 14, 15].map(p))
    return [p(5)]
  },
  (...x) => [x[2 * x[4] + x[5]]],
)
for (const enable of [false, true]) {
  circuit(
    routes,
    '8-to-1 multiplexer · 74151' + (enable ? ' with enable' : ''),
    'D0 D1 D2 D3 D4 D5 D6 D7 A B C' + (enable ? ' EN̅' : ''),
    'Y Y̅',
    '8:1 MUX · I0–I7 supply D0–D7. I8, I9 and I10 select the channel (A, B, C). A is the least significant bit. ' +
      (enable ? 'Set I11 low to enable pin 7. High forces Y low.' : 'Pin 7 is grounded. Try I8 and I10 high, I9 low, then toggle I5.'),
    ({ add, wire }, ...x) => {
      const p = add(74151)
      ;[4, 3, 2, 1, 15, 14, 13, 12, 11, 10, 9].forEach((n, i) => wire(x[i], p(n)))
      wire(enable ? x[11] : 'G0', p(7))
      return [p(5), p(6)]
    },
    (...x) => {
      const selected = num([x[10], x[9], x[8]])
      const y = x[11] ? 0 : x[selected]
      return [y, 1 - y]
    },
  )
}
circuit(
  routes,
  'Odd parity using an 8-to-1 multiplexer · 74151',
  'S2 S1 S0',
  'Y Y̅',
  'Data channels 1, 2, 4 and 7 are high. The selector implements odd parity.',
  ({ add, wire }, ...x) => {
    let p = add(74151)
    ;[9, 10, 11].forEach((n, i) => wire(x[i], p(n)))
    wire('G0', ...[7, 4, 1, 14, 13].map(p))
    wire('V0', ...[3, 2, 15, 12].map(p))
    return [p(5), p(6)]
  },
  (a, b, c) => [a ^ b ^ c, 1 - (a ^ b ^ c)],
)
circuit(
  routes,
  '1-to-2 demultiplexer',
  'D S',
  'Y0 Y1',
  'Route D to one of two outputs.',
  ({ and, inv }, d, s) => [and(d, inv(s)), and(d, s)],
  (d, s) => [s ? 0 : d, s ? d : 0],
)
for (let n of [2, 3])
  for (let demux of [false, true]) {
    let k = 2 ** n
    circuit(
      routes,
      demux ? '1-to-' + k + ' demultiplexer' : n + '-to-' + k + ' decoder',
      (demux ? 'D ' : '') + (n === 2 ? 'S1 S0' : 'S2 S1 S0'),
      range(k)
        .map((i) => 'Y' + i)
        .join(' '),
      '74138 outputs are active low. The selected channel goes low when enabled.',
      ({ add, wire }, ...x) => {
        let p = add(74138)
        wire(demux ? x.shift() : 'V0', p(6))
        wire('G0', p(4), p(5))
        if (n == 2) wire('G0', p(3))
        x.reverse().forEach((a, j) => wire(a, p(j + 1)))
        return [15, 14, 13, 12, 11, 10, 9, 7].slice(0, k).map(p)
      },
      (...x) => {
        let en = demux ? x.shift() : 1
        return range(k).map((i) => +(!en || i !== num(x)))
      },
    )
  }
circuit(
  routes,
  '4-to-2 binary encoder',
  'D0 D1 D2 D3',
  'B1 B0',
  'Assert one input at a time. Multiple asserted lines combine through OR gates.',
  ({ or }, a, b, c, d) => [or(c, d), or(b, d)],
  (a, b, c, d) => [c | d, b | d],
)
circuit(
  logic,
  'Majority voter',
  'A B C',
  'Y',
  'At least two high inputs make the output high.',
  ({ and, or }, a, b, c) => [or(or(and(a, b), and(b, c)), and(a, c))],
  (a, b, c) => [+(a + b + c >= 2)],
)

const sequence = (rows) =>
  rows.map(([x, y, pulse = true]) => ({ x: [...x].map(Number), y: [...y].map(Number), pulse }))
circuit(
  memory,
  'SR latch · NAND',
  'S̅ R̅',
  'Q Q̅',
  'Use 01 to set, 10 to reset and 11 to hold. Avoid 00. This latch needs no clock.',
  ({ add, wire }, a, b) => {
    let p = add(7400)
    wire(a, p(1))
    wire(b, p(4))
    wire(p(3), p(5))
    wire(p(6), p(2))
    return [p(3), p(6)]
  },
  null,
  sequence([
    ['01', '10', false],
    ['11', '10', false],
    ['10', '01', false],
    ['11', '01', false],
  ]),
)
circuit(
  memory,
  'D flip-flop',
  'D',
  'Q Q̅',
  'Q samples D at the rising edge of CLK.',
  ({ add, wire }, d) => {
    let p = add(7474)
    wire('V0', p(1), p(4), p(10), p(13))
    wire('G0', p(11), p(12))
    wire('K', p(3))
    wire(d, p(2))
    return [p(5), p(6)]
  },
  null,
  sequence([
    ['0', '01'],
    ['1', '10'],
    ['1', '10'],
    ['0', '01'],
  ]),
)
for (let t of [false, true]) {
  circuit(
    memory,
    t ? 'T flip-flop using JK' : 'JK flip-flop',
    t ? 'T' : 'J K',
    'Q Q̅',
    'The 7476 changes at the falling clock edge. High J and K toggle Q.',
    ({ add, wire }, a, b) => {
      let p = add(7476)
      wire('V0', p(2), p(3), p(7), p(8))
      wire('G0', p(6), p(9), p(12))
      wire('K', p(1))
      wire(a, p(4))
      wire(t ? a : b, p(16))
      return [p(15), p(14)]
    },
    null,
    sequence(
      t
        ? [
            ['0', '01'],
            ['1', '10'],
            ['0', '10'],
            ['1', '01'],
          ]
        : [
            ['01', '01'],
            ['10', '10'],
            ['00', '10'],
            ['11', '01'],
            ['11', '10'],
            ['01', '01'],
          ],
    ),
  )
}
for (const ring of [true, false]) {
  circuit(
    counting,
    ring ? '4-bit ring counter' : '4-bit Johnson counter',
    'Init̅',
    'Q0 Q1 Q2 Q3',
    'Set I0 low to initialise, then high to run. Pulse the clock for ' +
      (ring ? 'four' : 'eight') +
      ' states.',
    ({ add, wire }, init) => {
      let a = add(7474),
        b = add(7474)
      wire('K', a(3), a(11), b(3), b(11))
      wire(init, ring ? a(4) : a(1), a(13), b(1), b(13))
      wire('V0', ring ? a(1) : a(4), a(10))
      wire('V1', b(4), b(10))
      wire(a(5), a(12))
      wire(a(9), b(2))
      wire(b(5), b(12))
      wire(b(ring ? 9 : 8), a(2))
      return [a(5), a(9), b(5), b(9)]
    },
    null,
    sequence([
      ['0', ring ? '1000' : '0000', false],
      ...range(8).map((i) => [
        '1',
        (ring
          ? ['0100', '0010', '0001', '1000']
          : ['1000', '1100', '1110', '1111', '0111', '0011', '0001', '0000'])[i % (ring ? 4 : 8)],
      ]),
    ]),
  )
}
for (let mod of [2, 10]) {
  circuit(
    counting,
    mod == 2 ? 'Divide-by-2 counter' : 'MOD-10 decade counter',
    'Reset',
    mod == 2 ? 'Q' : 'Q3 Q2 Q1 Q0',
    'Raise Reset, then lower it. Each falling clock edge advances the count.',
    ({ add, wire }, reset) => {
      let p = add(7490)
      wire('K', p(14))
      wire(reset, p(2), p(3))
      wire('G0', p(6), p(7))
      wire(mod == 2 ? 'G0' : p(12), p(1))
      return (mod == 2 ? [12] : [11, 8, 9, 12]).map(p)
    },
    null,
    [
      { x: [1], pulse: false, y: bits(0, mod == 2 ? 1 : 4) },
      ...range(12).map((i) => ({ x: [0], pulse: true, y: bits((i + 1) % mod, mod == 2 ? 1 : 4) })),
    ],
  )
}
for (let name of ['SISO', 'SIPO', 'PISO', 'PIPO']) {
  let serial = name[0] == 'S',
    one = name[2] == 'S'
  circuit(
    registers,
    name + ' · 4-bit shift register',
    serial ? 'Data' : one ? 'A B C D Load' : 'A B C D',
    one ? 'QD' : 'QA QB QC QD',
    serial
      ? 'Set Data before each pulse. Bits move from QA toward QD.'
      : one
        ? 'Pulse with Load high, then pulse with Load low to shift out through QD.'
        : 'Set A through D and pulse to load all four outputs together.',
    ({ add, wire }, ...x) => {
      let p = add(7495)
      wire('K', p(8), p(9))
      wire(serial ? 'G0' : one ? x[4] : 'V0', p(6))
      wire(serial ? x[0] : 'G0', p(1))
      for (let j = 0; j < 4; j++) wire(serial ? 'G0' : x[j], p(2 + j))
      return (one ? [10] : [13, 12, 11, 10]).map(p)
    },
    null,
    sequence(
      serial
        ? ['1000', '0100', '1010', '1101', '0110', '0011', '0001', '0000'].map((y) => [
            y[0],
            one ? y[3] : y,
          ])
        : one
          ? [
              ['10111', '1'],
              ['10110', '1'],
              ['10110', '0'],
              ['10110', '1'],
              ['10110', '0'],
            ]
          : [
              ['1010', '1010'],
              ['0011', '0011'],
              ['1111', '1111'],
              ['0000', '0000'],
            ],
    ),
  )
}

// Additional counter families use the two independent JK sections in each 7476.
for (const modulus of [4, 6, 8, 10, 12, 16]) {
  const size = Math.ceil(Math.log2(modulus))
  const qNames = range(size)
    .map((i) => 'Q' + (size - i - 1))
    .join(' ')
  circuit(
    counting,
    'MOD-' + modulus + ' synchronous counter',
    'Clear̅',
    qNames,
    'Set Clear low and then high. All JK sections share CLK. State ' +
      (modulus - 1) +
      ' returns to 0 on the next falling edge.',
    ({ add, wire, and, or, inv }, clear) => {
      const packages = range(Math.ceil(size / 2)).map(() => add(7476))
      let outputs = []
      for (let i = 0; i < packages.length * 2; i++) {
        const p = packages[i >> 1]
        const [clk, pre, clr, j, k, q] = (i % 2 ? [6, 7, 8, 9, 12, 11] : [1, 2, 3, 4, 16, 15]).map(p)
        wire('V' + (i >> 1), pre)
        wire(clear, clr)
        if (i < size) {
          wire('K', clk)
          outputs.push(q)
        } else wire('G' + (i >> 1), clk, j, k)
      }
      // On the terminal count, toggle only the high bits to return to zero.
      let upper = outputs.filter((_, i) => ((modulus - 1) >> i) & 1)
      let end = modulus === 2 ** size ? null : upper.reduce(and)
      let below = 'V0',
        notEnd = end && inv(end)
      for (let i = 0; i < size; i++) {
        let enable = below
        if (end && i > 0) enable = ((modulus - 1) >> i) & 1 ? or(below, end) : and(below, notEnd)
        const p = packages[i >> 1]
        wire(enable, p(i % 2 ? 9 : 4), p(i % 2 ? 12 : 16))
        if (i < size - 1) below = i === 0 ? outputs[i] : and(below, outputs[i])
      }
      return outputs.reverse()
    },
    null,
    [
      { x: [0], pulse: false, y: bits(0, size) },
      ...range(modulus + 2).map((i) => ({ x: [1], pulse: true, y: bits((i + 1) % modulus, size) })),
    ],
  )
}
for (let down of [false, true]) {
  circuit(
    counting,
    '4-bit ripple ' + (down ? 'down' : 'up') + ' counter',
    'Clear̅',
    'Q3 Q2 Q1 Q0',
    'Raise Clear after initialisation. Each JK section toggles on the preceding falling edge.',
    ({ add, wire }, clr) => {
      let src = 'K',
        out = []
      for (let j = 0; j < 2; j++) {
        let p = add(7476)
        wire('V' + j, ...[2, 4, 16, 7, 9, 12].map(p))
        wire(clr, p(3), p(8))
        wire(src, p(1))
        wire(p(down ? 14 : 15), p(6))
        src = p(down ? 10 : 11)
        out.push(p(15), p(11))
      }
      return out.reverse()
    },
    null,
    [
      { x: [0], pulse: false, y: [0, 0, 0, 0] },
      ...range(16).map((i) => ({ x: [1], pulse: true, y: bits((down ? -1 : 1) * (i + 1), 4) })),
    ],
  )
}
for (let full of [false, true]) {
  circuit(
    arithmetic,
    (full ? 'Full' : 'Half') + ' subtractor · NAND',
    full ? 'A B Bin' : 'A B',
    'Diff Borrow',
    'Use the complemented borrow term inside each four-gate XOR block.',
    ({ nand }, a, b, c) => {
      function half(x, y) {
        let t = nand(x, y),
          u = nand(x, t),
          v = nand(y, t)
        return [nand(u, v), v]
      }
      let [p, q] = half(a, b),
        [d, r] = full ? half(p, c) : [p, q]
      return [d, nand(q, r)]
    },
    (a, b, c = 0) => [(a - b - c) & 1, +(a - b - c < 0)],
  )
}
circuit(
  arithmetic,
  'Full adder using multiplexers',
  'A B Cin',
  'Sum Carry',
  'Use A, B and Cin as selectors. Tie each data channel to the appropriate truth table bit.',
  ({ add, wire }, a, b, c) => {
    return [
      [1, 2, 4, 7],
      [3, 5, 6, 7],
    ].map((ones, j) => {
      const p = add(74151)
      wire(a, p(9))
      wire(b, p(10))
      wire(c, p(11))
      wire('G' + j, p(7))
      ;[4, 3, 2, 1, 15, 14, 13, 12].forEach((n, i) => wire((ones.includes(i) ? 'V' : 'G') + j, p(n)))
      return p(5)
    })
  },
  (a, b, c) => [a ^ b ^ c, +(a + b + c > 1)],
)
circuit(
  compare,
  '2-bit comparator · gates',
  'A1 A0 B1 B0',
  'A>B A=B A<B',
  'The most significant unequal pair decides the result.',
  ({ and, or, inv, xor }, a, b, c, d) => {
    let e = inv(xor(a, c)),
      f = inv(xor(b, d))
    return [
      or(and(a, inv(c)), and(e, and(b, inv(d)))),
      and(e, f),
      or(and(c, inv(a)), and(e, and(d, inv(b)))),
    ]
  },
  (a, b, c, d) => {
    let v = 2 * a + b - 2 * c - d
    return [+(v > 0), +(v === 0), +(v < 0)]
  },
)
circuit(
  logic,
  'De Morgan’s laws',
  'A B',
  'NAND OR̅in NOR AND̅in',
  'Compare L0 with L1 and L2 with L3. Each pair should agree.',
  ({ nand, nor, inv, and, or }, a, b) => {
    let x = inv(a),
      y = inv(b)
    return [nand(a, b), or(x, y), nor(a, b), and(x, y)]
  },
  (a, b) => [1 - (a & b), 1 - (a & b), 1 - (a | b), 1 - (a | b)],
)
