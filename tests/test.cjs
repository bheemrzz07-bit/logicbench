const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict')
const files = ['engine', 'examples', 'verify']
vm.runInNewContext(
  files.map((f) => fs.readFileSync(__dirname + '/../docs/' + f + '.js', 'utf8')).join('\n') +
    '\n(' +
    run.toString() +
    ')()',
  { console, assert },
)
function run() {
  let total = 0
  for (let ref of experiments) {
    let result = check(normalise(ref.s), ref)
    total += result.rows.length
    if (result.failed)
      console.log(
        ref.title,
        result.rows.find((x) => x.fail),
      )
    assert.equal(result.failed, 0, ref.title)
  }
  console.log(experiments.length, 'experiments verified across', total, 'cases')
  const ex = (title) => experiments.find((e) => e.title === title)
  const old = copy(ex('NAND gate').s)
  old.bits = [1, 1, 0, 0, 0, 0, 0, 1]
  const expanded = normalise(old)
  assert.equal(expanded.bits.length, 12)
  assert.deepEqual(expanded.bits, [...old.bits, 0, 0, 0, 0])
  assert.deepEqual(expanded.w, old.w)
  assert.throws(() => normalise({ ...expanded, w: [['I12', 'L0']] }))
  assert.throws(() => normalise({ ...expanded, w: [['I10', 'L8']] }))
  const mux = ex('8-to-1 multiplexer · 74151 with enable')
  const savedMux = normalise(JSON.parse(JSON.stringify(mux.s)))
  assert.equal(savedMux.bits.length, 12)
  assert.ok(savedMux.w.some(([a,b]) => a === 'I11' && b === '0.7'))
  assert.equal(vectors(mux).length, 4096)
  const full = ex('Full adder · NAND'),
    half = ex('Half adder · NAND')
  const t = normalise(full.s),
    input = JSON.stringify(t)
  assert.equal(check(t, ex('Full adder · basic gates')).failed, 0)
  assert.equal(JSON.stringify(t), input)
  t.w = t.w.filter((pair) => !pair.includes('L1'))
  assert.ok(check(t, full).hints.includes('L1 is disconnected'))
  assert.equal(check(t, full).failed, 8)
  const swapped = normalise(half.s)
  swapped.w = swapped.w.map((pair) => pair.map((p) => (p === 'L0' ? 'L1' : p === 'L1' ? 'L0' : p)))
  assert.equal(check(swapped, half, [0, 1], [1, 0]).failed, 0)
  const previous = copy(half.s)
  previous.w = previous.w.map((pair) => pair.map((p) => (/^[VG]/.test(p) ? p[0] : p)))
  const migrated = normalise(previous)
  assert.equal(check(migrated, half).failed, 0)
  migrated.on = true
  migrated.w.push(['V0', 'G1'])
  assert.ok(simulate(migrated).issues[0].includes('Short'))
  const other = normalise(ex('NAND gate').s)
  other.w = other.w.map((w) => w.map((a) => ({ I0: 'I4', I1: 'I2', L0: 'L7' })[a] || a))
  assert.equal(
    check(
      ex('NAND gate').s,
      { s: other, custom: true, ports: ['I4', 'I2'], leds: ['L7'], im: [4, 2], om: [7] },
      [0, 1],
      [0],
    ).failed,
    0,
  )
  assert.throws(() => normalise({ c: [], w: [['I0', '0.3']], bits: [0, 0, 0, 0, 0, 0, 0, 0], clk: 0 }))
  console.log(
    'Equivalent circuits, fault detection, migration, remapping, saved projects and validation passed',
  )
}
