// Preserve the live bench. Simulate a clean copy, including the clock history.
function vectors(ref) {
  return (
    ref.steps ||
    range(2 ** ref.ports.length).map((i) => ({ x: bits(i, ref.ports.length), pulse: false }))
  )
}
function measure(project, ref, inputMap, outputMap) {
  let t = copy(project)
  t.on = true
  t.clk = 0
  t.bits.fill(0)
  delete t.memory
  t.c = t.c.map((c) => (c ? chip(c.id) : null))
  return vectors(ref).map(({ x, pulse }) => {
    x.forEach((v, i) => (t.bits[inputMap?.[i] ?? i] = v))
    let result = simulate(t),
      issue = result.issues[0]
    if (pulse) {
      t.clk = 1
      issue ??= simulate(t).issues[0]
      t.clk = 0
      result = simulate(t)
    }
    let y = ref.leds.map((_, i) => result.read('L' + (outputMap?.[i] ?? i)) ?? '–')
    return { x, y, pulse, issue: issue || result.issues[0] }
  })
}
function check(project, ref, im, om) {
  const rows = measure(project, ref, im, om)
  const target = ref.custom
    ? measure(ref.s, ref, ref.im, ref.om)
    : vectors(ref).map(({ x, y }) => ({ y: y || ref.expected(...x) }))
  let failed = 0
  rows.forEach((row, i) => {
    row.want = target[i].y
    row.wrong = row.y.flatMap((v, j) => (v !== row.want[j] ? [j] : []))
    row.fail = !!(row.issue || row.wrong.length)
    if (row.fail) failed++
  })
  let hints = []
  if (failed) {
    const actual = network(project),
      ideal = network(ref.s)
    const map = (p) =>
      p[0] === 'I'
        ? 'I' + (im?.[ref.im ? ref.im.indexOf(+p.slice(1)) : +p.slice(1)] ?? p.slice(1))
        : p[0] === 'L'
          ? 'L' + (om?.[ref.om ? ref.om.indexOf(+p.slice(1)) : +p.slice(1)] ?? p.slice(1))
          : p
    const same = ref.s.c.every((c, i) => !c || c.id === project.c[i]?.id)
    if (same) {
      for (let [a, b] of ref.s.w)
        if (actual(map(a)) !== actual(map(b))) hints.push(label(map(a)) + ' ↔ ' + label(map(b)))
    }
    // Flag wires that join two distinct nets in the chosen reference.
    if (same) {
      const used = new Map()
      ref.s.w.flat().forEach((pin) => used.set(map(pin), ideal(pin)))
      for (const [a, b] of project.w) {
        if (used.has(a) && used.has(b) && used.get(a) !== used.get(b))
          hints.push('Different reference signals joined at ' + label(a) + ' and ' + label(b))
      }
    }
    for (let i of rows.find((r) => r.fail).wrong) {
      const y = 'L' + (om?.[i] ?? i)
      if (!project.w.some((w) => w.includes(y))) hints.unshift(label(y) + ' is disconnected')
    }
  }
  return { rows, failed, hints }
}
