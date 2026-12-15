let bench = blank(),
  s = bench,
  ref = null,
  first = '',
  selected = -1,
  removing = false,
  lastWireClick = null,
  tip = '',
  running = null,
  rate = 1
let boardHeight = 450,
  zoom = 0,
  scale = 1,
  past = [],
  future = [],
  category = '',
  draft,
  compareRef,
  customFile
const storageKey = 'kit-v2'
try {
  let old = localStorage.getItem(storageKey) || localStorage.getItem('kit-v1')
  if (old) s = bench = normalise(JSON.parse(old))
} catch {
  tip = 'Could not restore the last circuit.'
}
function show(name, body) {
  $('heading').textContent = name
  $('content').innerHTML = body
  if (!$('modal').open) $('modal').showModal()
  $('modal').scrollTop = 0
}
function closePanel() {
  $('modal').close()
}
function resetSelection() {
  first = tip = ''
  selected = -1
  removing = false
  lastWireClick = null
}
function edit() {
  past.push(copy(bench))
  if (past.length > 80) past.shift()
  future = []
  resetSelection()
  delete bench.memory
}
function restore(from, to) {
  if (!from.length || ref || s !== bench) return
  halt()
  to.push(bench)
  s = bench = from.pop()
  resetSelection()
  draw()
}
function undo() {
  restore(past, future)
}
function redo() {
  restore(future, past)
}
function resize(delta) {
  if (delta === 0) zoom = -1
  if (delta) zoom = Math.min(2.6, Math.max(0.65, scale + delta))
  const fit = Math.min(1.22, ($('view').clientWidth - 2) / width)
  scale = zoom === -1 ? fit : zoom || Math.max(0.74, fit)
  $('board').style.width = width * scale + 'px'
  $('board').style.height = boardHeight * scale + 'px'
}
function draw() {
  rate = s.setup.hz
  const result = simulate(s)
  if (s === bench) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(bench))
    } catch {
      tip = 'Browser storage is unavailable. Save a project file.'
    }
  }
  renderBoard(s, result, ref)
  $('practice').hidden = !!ref
  $('ref').hidden = !ref
  $('projects').hidden = !!ref
  $('verify').textContent = ref ? 'Check my bench' : 'Check wiring'
  $('power').textContent = s.on ? '■  Stop simulation' : '▶  Start simulation'
  $('power').className = s.on ? 'warn' : 'solid'
  $('undo').disabled = !past.length
  $('redo').disabled = !future.length
  $('removeWire').disabled = !s.w.length
  $('removeWire').setAttribute('aria-pressed', String(removing))
  $('removeWire').classList.toggle('warn', removing)
  $('meter').textContent =
    s.c.filter(Boolean).length +
    (s.c.filter(Boolean).length === 1 ? ' IC  ·  ' : ' ICs  ·  ') +
    s.w.length +
    (s.w.length === 1 ? ' wire' : ' wires')
  const focus = s.w[selected]
  $('actions').innerHTML = focus
    ? (ref ? '' : `<label>Wire color <input type="color" id="wireTint" value="${$('leads').children[selected].querySelector('.cable').getAttribute('stroke')}" onchange="applyWireTint(this.value)"></label>`) +
      '<button onclick="cancel()">Done</button>'
    : first || removing
      ? '<button onclick="cancel()">Cancel</button>'
      : result.issues.length
        ? '<button onclick="issues()">Inspect</button>'
        : ''
  $('note').className = !focus && !first && !removing && result.issues.length ? 'error' : ''
  $('note').textContent = focus
    ? focus.map(label).join(' ↔ ') + '   ·   ' + (result.read(focus[0]) ?? 'open')
    : first
      ? label(first) + ' → tap the other pin'
      : result.issues[0] ||
        tip ||
        (ref
          ? 'Reference · hover to trace a wire'
          : s.c.some(Boolean)
            ? 'Tap two pins to connect. Hover to trace. Double-click a wire to remove it.'
            : 'Choose an empty socket to insert an IC.')
  if (removing) $('note').textContent = 'Click a wire to remove it. Press Esc to cancel.'
  $('hint').textContent = ref
    ? 'Reference only · your bench is paused'
    : 'Each socket has its own +5 V and GND terminals.'
}
function issues() {
  show(
    'Wiring issues',
    simulate(s)
      .issues.map((t) => '<p>' + esc(t) + '</p>')
      .join(''),
  )
}
function cancel() {
  resetSelection()
  draw()
}
function traceWire(i) {
  resetSelection()
  selected = i
  draw()
}
function removeWire() {
  if (ref || s !== bench || !s.w.length) return
  if (selected >= 0) return unplug()
  if (removing) return cancel()
  resetSelection()
  removing = true
  draw()
}
function wireClick(event, i) {
  if (ref) return traceWire(i)
  // Selecting a wire or pulsing the clock rebuilds the SVG between clicks.
  // Match the same connection even when the browser resets the click count.
  const prev = lastWireClick
  const repeat = prev && prev.wire === s.w[i] && selected === i &&
    (event.detail === 2 || (event.timeStamp - prev.time < 400 &&
      Math.hypot(event.clientX - prev.x, event.clientY - prev.y) <= 6))
  if (removing || repeat) {
    selected = i
    return unplug()
  }
  traceWire(i)
  lastWireClick = { wire: s.w[i], time: event.timeStamp, x: event.clientX, y: event.clientY }
}
function unplug() {
  if (!ref && s === bench && s.w[selected]) {
    let i = selected
    edit()
    delete s.setup.colors[wireKey(s.w[i])]
    s.w.splice(i, 1)
    tip = 'Wire removed. Use Undo to restore it.'
    draw()
  }
}
function tap(a) {
  if (removing) return
  if (ref) {
    let links = s.w.flatMap((w, i) => (w.includes(a) ? [i] : []))
    if (links.length) traceWire(links[(links.indexOf(selected) + 1) % links.length])
    else {
      resetSelection()
      tip = label(a) + ' · no wire'
      draw()
    }
    return
  }
  const start = first
  resetSelection()
  if (!start) first = a
  else if (start !== a) {
    let i = s.w.findIndex((w) => w.includes(start) && w.includes(a))
    if (i >= 0) selected = i
    else {
      edit()
      s.w.push([start, a])
    }
  }
  draw()
}
function clearWires() {
  if (!ref && s.w.length) {
    edit()
    s.setup.colors = {}
    s.w = []
    draw()
  }
}
function toggle(i) {
  s.bits[i] ^= 1
  draw()
}
function halt() {
  clearInterval(running)
  running = null
}
function power() {
  halt()
  s.on = !s.on
  tip = ''
  draw()
}
function pulse() {
  halt()
  s.on = true
  s.clk = 0
  simulate(s)
  s.clk = 1
  simulate(s)
  s.clk = 0
  draw()
}
function runClock() {
  if (running) halt()
  else {
    s.on = true
    running = setInterval(() => {
      s.clk ^= 1
      draw()
    }, 500 / s.setup.hz)
  }
  draw()
}
function speed() {
  s.setup.hz = [0.5, 1, 2, 4].find(v => v > rate) ?? 0.5
  if (running) {
    halt()
    runClock()
  } else draw()
}
function catalog(i) {
  draft = { slot: i }
  const room = 18 - s.c.filter(Boolean).length
  if (!room) return show('All sockets filled', 'Remove an IC to free a socket.')
  show(
    i == null ? 'Add ICs' : 'Insert into U' + (i + 1),
    '<input id="icQuery" type="search" placeholder="Search 7400, 74LS08, NAND…" oninput="parts()"><div class="row"><label>Quantity　<select id="qty">' +
      range(room)
        .map((j) => '<option>' + (j + 1) + '</option>')
        .join('') +
      '</select></label><small>Extra sockets appear as needed.</small></div><div id="parts"></div>',
  )
  parts()
  $('icQuery').focus()
}
function normal(q) {
  return q
    .toLowerCase()
    .replace(/sn74/g, '74')
    .replace(/74(ls|hc|hct|s)(?=\d)/g, '74')
    .replace(/[^a-z0-9]/g, '')
}
function matches(q, t) {
  return q
    .trim()
    .split(/\s+/)
    .every((k) => normal(t).includes(normal(k)))
}
function parts() {
  let q = $('icQuery').value
  $('parts').innerHTML =
    Object.keys(defs)
      .filter((id) => matches(q, id + ' ' + defs[id].name))
      .map(
        (id) =>
          '<button onclick="place(' + id + ')">' + id + '<small>' + defs[id].name + '</small></button>',
      )
      .join('') || '<p>No matching model.</p>'
}
function place(id) {
  edit()
  let n = +$('qty').value,
    slot = draft.slot,
    last
  for (let j = 0; j < n; j++) {
    let i = j === 0 && slot != null ? slot : s.c.findIndex((c) => !c)
    if (i < 0) {
      i = s.c.length
      s.c.push(null)
    }
    s.c[i] = chip(id)
    last = i
  }
  closePanel()
  draw()
  if (last >= s.setup.columns) $('view').scrollTop = $('view').scrollHeight
}
function removeIC(i) {
  edit()
  s.c[i] = null
  s.w = s.w.filter((w) => !w.some((a) => a.startsWith(i + '.') || a === 'V' + i || a === 'G' + i))
  const keys = new Set(s.w.map(wireKey))
  for (const key of Object.keys(s.setup.colors)) if (!keys.has(key)) delete s.setup.colors[key]
  closePanel()
  draw()
}
function detailsIC(i) {
  let c = s.c[i],
    d = defs[c.id],
    r = simulate(s)
  show(
    'U' + (i + 1) + ' · ' + c.id + ' ' + d.name,
    '<p>' +
      label(powerPin(c, i, 'VCC')) +
      ' → +5 V　 ·　 ' +
      label(powerPin(c, i, 'GND')) +
      ' → GND</p><div id="parts">' +
      d.p
        .map((n, j) => {
          let a = i + '.' + (j + 1)
          return (
            '<button onclick="closePanel();tap(\'' +
            a +
            '\')">' +
            (j + 1) +
            '　' +
            esc(n) +
            '　' +
            (r.read(a) ?? '–') +
            '</button>'
          )
        })
        .join('') +
      '</div>' +
      (ref
        ? ''
        : '<p><button class="warn" onclick="removeIC(' +
          i +
          ')">Remove IC and attached wires</button></p>'),
  )
}
function connections() {
  show(
    'Connections',
    '<p>Choose a pair to trace the connection.</p><div id="choices">' +
      (s.w
        .map(
          ([a, b], i) =>
            '<button onclick="closePanel();traceWire(' +
            i +
            ')">' +
            label(a) +
            ' ↔ ' +
            label(b) +
            '</button>',
        )
        .join('') || 'No wires yet.') +
      '</div>',
  )
}
function guide() {
  show(
    'Using the trainer',
    '<p>Select an empty socket or use Add IC. Pick a quantity before selecting a chip. Each socket has local +5 V and GND jacks connected to the common supply. Wire both to the correct pins. Tap the IC body to see its pinout.</p><p>Tap two terminals to connect them. Hover over a wire to trace it. Click or tap to pin the trace. Other branches on that signal remain visible. Double-click a wire to remove it, or select Remove wire and tap the wire. If a wire is already selected, Remove wire deletes it immediately. Undo restores it. Choose Connections for wires that overlap. Esc cancels selection. A badge counts wires at a pin.</p><p>Use + and − over the switches or LEDs to change their counts. Customize adjusts port counts, labels, sockets, clock, background and wire styles. Click a wire to set its color. Connect your switches and LEDs, then start simulation. Pulse gives one full clock cycle. Click Hz to set the frequency.</p><p>Experiments pauses your clock and opens isolated examples. Check wiring tests a copy. Match the switch and LED assignments in the checker. Saved combinational JSON projects also work as targets.</p><p>Open inputs default to 0. Use proper ties on unused controls. This ideal digital model omits analogue voltage and propagation delay. An overbar indicates active low.</p>',
  )
}
function projects() {
  show(
    'My project',
    '<p>This browser remembers your bench. Save a JSON copy to move it or use it as a comparison target.</p><div class="bar"><button onclick="download()">Save project</button><button onclick="readFile(false)">Open file</button><button class="warn" onclick="clearKit()">Reset kit</button></div>',
  )
}
function clearKit() {
  edit()
  halt()
  s = bench = blank()
  closePanel()
  draw()
}
function download() {
  let a = document.createElement('a'),
    u = URL.createObjectURL(new Blob([JSON.stringify(bench, null, 2)], { type: 'application/json' }))
  a.href = u
  a.download = 'LogicBench.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 2000)
}
function readFile(compare) {
  customFile = compare
  $('file').value = ''
  $('file').click()
}
$('file').onchange = async (e) => {
  try {
    let f = e.target.files[0]
    if (!f) return
    if (f.size > 250000) throw Error()
    const t = normalise(JSON.parse(await f.text()))
    if (!customFile) {
      edit()
      halt()
      s = bench = t
      closePanel()
      draw()
      return
    }
    let used = (k) => range(k === 'I' ? t.bits.length : t.outputs).filter((i) => t.w.some((w) => w.includes(k + i)))
    const a = used('I'),
      b = used('L')
    if (!a.length || !b.length || t.c.some((c) => c && [7474, 7476, 7490, 7495].includes(c.id)))
      throw Error()
    const target = {
      title: 'Saved project',
      custom: true,
      ports: a.map((i) => 'I' + i),
      leds: b.map((i) => 'L' + i),
      s: t,
      im: a,
      om: b,
    }
    if (a.length > 12) {
      // Include both rails, walking ones/zeros, then a reproducible spread of input words.
      let state = 74321
      const patterns = [a.map(() => 0), a.map(() => 1)]
      a.forEach((_, i) => {
        patterns.push(a.map((_, j) => +(i === j)), a.map((_, j) => +(i !== j)))
      })
      while (patterns.length < 2048) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        patterns.push(bits(state, a.length))
      }
      target.steps = patterns.map(x => ({ x, pulse: false }))
      target.sampled = true
    }
    const results = measure(t, target, a, b)
    if (results.some((r) => r.issue || r.y.includes('–'))) throw Error()
    mapping(target)
  } catch {
    show(
      'Cannot use this file',
      '<p>Open a valid Logic Bench JSON project. Comparison needs a working combinational circuit with connected switches and LEDs.</p>',
    )
  }
}
let benchRate = 1,
  benchZoom = 0,
  scrollPos = [0, 0],
  resume = false
function enterExamples() {
  if (s === bench) {
    benchRate = rate
    benchZoom = zoom
    resume = !!running
    scrollPos = [$('view').scrollLeft, $('view').scrollTop]
  }
  halt()
  resetSelection()
  s = null
  ref = null
  $('library').className = 'selected'
  $('home').className = ''
  $('projects').hidden = true
}
function library() {
  enterExamples()
  $('workspace').hidden = true
  $('shelf').hidden = false
  cards()
  $('query').focus()
}
function home() {
  if (s === bench) return
  halt()
  resetSelection()
  s = bench
  ref = null
  rate = benchRate
  zoom = benchZoom
  $('workspace').hidden = false
  $('shelf').hidden = true
  $('library').className = ''
  $('home').className = 'selected'
  $('instructions').hidden = true
  $('referenceData').innerHTML = ''
  draw()
  $('view').scrollTo(...scrollPos)
  if (resume) runClock()
}
function chips(r) {
  return [...new Set(r.s.c.filter(Boolean).map((c) => c.id))].join(' · ')
}
const groups = ['', ...new Set(experiments.map((e) => e.group))]
function list(q, group, checkMode) {
  return (
    experiments
      .map((r, i) => {
        if (
          (group && r.group !== group) ||
          !matches(q, r.title + ' ' + r.group + ' ' + chips(r) + ' ' + r.description)
        )
          return ''
        return (
          '<button onclick="' +
          (checkMode ? 'mapping(experiments[' + i + '])' : 'demo(' + i + ')') +
          '"><span>' +
          r.group +
          '</span><strong>' +
          esc(r.title) +
          '</strong><small>IC ' +
          chips(r) +
          '</small></button>'
        )
      })
      .join('') || '<p>No match. Try an IC number or a shorter name.</p>'
  )
}
function cards() {
  $('filters').innerHTML = groups
    .map(
      (v, i) =>
        '<button class="' +
        (v === category ? 'solid' : '') +
        '" onclick="category=groups[' +
        i +
        '];cards()">' +
        (v || 'All ' + experiments.length) +
        '</button>',
    )
    .join('')
  $('cards').innerHTML = list($('query').value, category, false)
}
function demo(i) {
  enterExamples()
  ref = experiments[i]
  s = copy(ref.s)
  rate = 1
  zoom = 0
  if (ref.steps) ref.steps[0].x.forEach((v, j) => (s.bits[j] = v))
  $('shelf').hidden = true
  $('workspace').hidden = false
  $('title').textContent = ref.title
  $('instructions').hidden = false
  $('instructions').textContent = ref.description
  const rows = measure(s, ref)
  $('referenceData').innerHTML =
    '<details><summary>' +
    (ref.steps ? 'Clock and input sequence' : 'Truth table') +
    ' · ' +
    rows.length +
    ' cases</summary>' +
    tableHTML(rows, ref, false) +
    '</details>'
  draw()
  $('view').scrollTo(0, 0)
}
function picker() {
  if (ref) return mapping(ref)
  show(
    'Check my bench',
    '<p>Choose a reference or use your own saved circuit. Testing leaves your connections intact.</p><button onclick="readFile(true)">Compare with JSON file</button><input id="find" placeholder="Search experiments or IC numbers" oninput="choices()"><div id="choices"></div>',
  )
  choices()
  $('find').focus()
}
function choices() {
  $('choices').innerHTML = list($('find').value, '', true)
}
function mapping(r) {
  compareRef = r
  if (r.ports.length > bench.bits.length || r.leds.length > bench.outputs) {
    show('More ports needed', '<p>This check needs ' + r.ports.length + ' inputs and ' + r.leds.length +
      ' LEDs. Choose Customize on My bench to add the missing ports.</p><button onclick="closePanel();home();customize()">Customize bench</button>')
    return
  }
  function select(k, n, i, j) {
    return (
      '<label>' +
      esc(n) +
      ' <select id="' +
      k +
      i +
      '">' +
      range(k === 'I' ? bench.bits.length : bench.outputs)
        .map(
          (v) => '<option value="' + v + '" ' + (v === j ? 'selected' : '') + '>' + k + v + '</option>',
        )
        .join('') +
      '</select></label>'
    )
  }
  show(
    'Check my bench',
    '<h3>' +
      esc(r.title) +
      '</h3><p>Match each signal to your own terminals. ' +
      (r.sampled ? 'This wide project uses 2,048 sample patterns. Passing does not guarantee equivalence.' : r.steps
        ? 'Tests start at zero and follow the reference sequence.'
        : 'Every input combination will be tested.') +
      '</p><strong>Inputs</strong><div class="row">' +
      r.ports.map((p, i) => select('I', p, i, r.im?.at(-1) < bench.bits.length ? r.im[i] : i)).join('') +
      '</div><strong>Outputs</strong><div class="row">' +
      r.leds.map((p, i) => select('L', p, i, r.om?.at(-1) < bench.outputs ? r.om[i] : i)).join('') +
      '</div><p id="feedback"></p><button class="solid" onclick="verifyNow()">Run check</button>',
  )
}
function tableHTML(rows, r, test) {
  const td = (x) => '<td>' + esc(x) + '</td>'
  return (
    '<div class="scroll"><table><tr><th>#</th><th>' +
    r.ports.map(esc).join(' ') +
    '</th>' +
    (r.steps ? '<th>Pulse</th>' : '') +
    '<th>' +
    r.leds.map(esc).join(' ') +
    '</th>' +
    (test ? '<th>Expected</th>' : '') +
    '</tr>' +
    rows
      .map(
        (a, i) =>
          '<tr class="' +
          (a.fail ? 'bad' : '') +
          '">' +
          td(i + 1) +
          td(a.x.join(' ')) +
          (r.steps ? td(a.pulse ? 'Yes' : 'No') : '') +
          td(a.y.join(' ')) +
          (test ? td(a.want.join(' ')) : '') +
          '</tr>',
      )
      .join('') +
    '</table></div>'
  )
}
function verifyNow() {
  const r = compareRef,
    im = r.ports.map((_, i) => +$('I' + i).value),
    om = r.leds.map((_, i) => +$('L' + i).value)
  if (new Set(im).size < im.length || new Set(om).size < om.length) {
    $('feedback').textContent = 'Choose a different terminal for each signal.'
    return
  }
  let { rows, failed, hints } = check(bench, r, im, om),
    bad = rows.find((a) => a.fail)
  const report = failed
    ? (bad.issue ? esc(bad.issue) + '<br>' : '') +
      'First failure at case ' +
      (rows.indexOf(bad) + 1) +
      ' · ' +
      bad.x.map((v, j) => 'I' + im[j] + '=' + v).join(', ') +
      '<br>' +
      bad.wrong
        .map((j) => esc(r.leds[j]) + ' on L' + om[j] + ' expected ' + bad.want[j] + ', got ' + bad.y[j])
        .join('<br>')
    : r.sampled ? 'All 2,048 sampled patterns passed. Other combinations remain untested.' : 'All ' + rows.length + (r.steps ? ' sequence steps' : ' input combinations') + ' passed.'
  const guidance = failed
    ? hints.length
      ? '<p>Check these connections against the reference. Different designs may use other pins.</p>' +
        hints.slice(0, 6).map(esc).join('<br>')
      : '<p>Check the terminal assignments, then trace the failing output back through its gate. The exact fault may have more than one cause.</p>'
    : ''
  show(
    rows.length - failed + ' / ' + rows.length + ' passed',
    '<h3>' +
      esc(r.title) +
      '</h3><div class="result ' +
      (failed ? 'error' : '') +
      '">' +
      report +
      '</div>' +
      guidance +
      tableHTML(rows, r, true) +
      '<div class="bar"><button onclick="mapping(compareRef)">Change mapping</button>' +
      (r.custom
        ? ''
        : '<button onclick="closePanel();demo(experiments.indexOf(compareRef))">View reference</button>') +
      (ref ? '<button onclick="closePanel();home()">My bench</button>' : '') +
      '</div>',
  )
}
onresize = () => {
  if (s) resize()
}
onkeydown = (e) => {
  if (!s || $('modal').open) return
  if (e.key === 'Escape') cancel()
  if (e.key === 'Delete') unplug()
  if (e.ctrlKey && e.key === 'z') undo()
  if (e.ctrlKey && e.key === 'y') redo()
}
$('home').className = 'selected'
draw()
