// Horizontal tracks are allocated by interval, so non-overlapping wires can
// share a lane. Vertical spines live in the gaps around fixed DIP packages.
const width = 1260,
  ink = '#263d39',
  pine = '#256559',
  grey = '#647670'
const palette = ['#39796a', '#b2753d', '#4b75a3', '#8f648f', '#b15e4c', '#517e8c', '#797843']
const esc = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function route(wires, pins, rows) {
  let tracks = range(rows + 1).map(() => []),
    spines = [0, 0, 0, 0]
  function lane(gap, x, y) {
    const lo = Math.min(x, y) - 6,
      hi = Math.max(x, y) + 6,
      bank = tracks[gap]
    let j = bank.findIndex((stack) => stack.every(([a, b]) => b < lo || a > hi))
    if (j < 0) j = bank.push([]) - 1
    bank[j].push([lo, hi])
    return { gap, j }
  }
  let paths = wires.map(([a, b]) => {
    let A = pins[a],
      B = pins[b]
    if (A.gap === B.gap) return { A, B, one: lane(A.gap, A.x, B.x) }
    let g = range(4).sort((i, j) => cost(i) - cost(j))[0]
    function cost(i) {
      let x = 15 + i * 410
      return Math.abs(x - A.x) + Math.abs(x - B.x) + spines[i] * 36
    }
    let span = g === 0 || g === 3 ? 4 : 5
    let spine =
      g === 0
        ? 6 + (spines[g] % span) * 10
        : g === 3
          ? 1254 - (spines[g] % span) * 10
          : 15 + 410 * g + ((spines[g] % span) - 2) * 10
    spines[g]++
    return { A, B, one: lane(A.gap, A.x, spine), two: lane(B.gap, B.x, spine), spine }
  })
  let level = 148,
    top = [],
    middle = []
  tracks.forEach((stack, i) => {
    let h = Math.max(i === rows ? 66 : 92, 44 + Math.max(0, stack.length - 1) * 12)
    middle[i] = level + h / 2
    level += h
    if (i < rows) {
      top.push(level)
      level += 144
    }
  })
  for (let p of Object.values(pins)) if (p.row !== undefined) p.y = top[p.row] + (p.bottom ? 144 : 0)
  const Y = (t) => middle[t.gap] + (t.j - (tracks[t.gap].length - 1) / 2) * 12
  const d = paths.map(({ A, B, one, two, spine }) => {
    let pts = [
      [A.x, A.y],
      [A.x, Y(one)],
    ]
    if (two) pts.push([spine, Y(one)], [spine, Y(two)])
    pts.push([B.x, Y(two || one)], [B.x, B.y])
    let path = 'M' + pts[0]
    for (let i = 1; i < pts.length - 1; i++) {
      let [x, y] = pts[i]
      let turn = ([u, v]) => [
        x + Math.sign(u - x) * Math.min(Math.abs(u - x) / 2, 7),
        y + Math.sign(v - y) * Math.min(Math.abs(v - y) / 2, 7),
      ]
      path += ' L' + turn(pts[i - 1]) + ' Q' + pts[i] + ' ' + turn(pts[i + 1])
    }
    return path + ' L' + pts.at(-1)
  })
  return { top, d, height: level + 5 }
}
function renderBoard(s, res, ref) {
  let svg = '',
    pinsMap = {},
    rows = Math.ceil(s.c.length / 3)
  function rect(x, y, w, h, c, r = 8, b = 'none', cls = '') {
    svg +=
      '<rect class="' +
      cls +
      '" x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      c +
      '" stroke="' +
      b +
      '"/>'
  }
  function dot(x, y, r, c, b = 'none', sw = 1, cls = '') {
    svg +=
      '<circle class="' +
      cls +
      '" cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      c +
      '" stroke="' +
      b +
      '" stroke-width="' +
      sw +
      '"/>'
  }
  function text(x, y, t, size = 13, c = ink, w = 600, anchor = 'middle') {
    svg +=
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      anchor +
      '" fill="' +
      c +
      '" font-size="' +
      size +
      '" font-weight="' +
      w +
      '">' +
      esc(t) +
      '</text>'
  }
  function open(fn, t = '', cls = '') {
    svg += '<g class="' + cls + '" onclick="' + fn + '"><title>' + esc(t) + '</title>'
  }
  function end() {
    svg += '</g>'
  }
  function key(x, y, w, name, fn, on = false) {
    open(fn, name)
    rect(x, y, w, 33, on ? pine : '#fff', 7, '#c9d4cf', 'insert')
    text(x + w / 2, y + 21, name, 13, on ? 'white' : ink)
    end()
  }
  svg +=
    '<defs><linearGradient id="body" x2="0" y2="1"><stop stop-color="#424c4e"/><stop offset="1" stop-color="#242c30"/></linearGradient><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".9" fill="#d4dcd7"/></pattern></defs>'
  rect(0, 0, width, 5000, 'url(#grid)')
  for (let [x, w, t] of [
    [16, 570, 'INPUT SWITCHES'],
    [598, 394, 'LED OUTPUTS'],
    [1004, 240, 'CLOCK'],
  ]) {
    rect(x, 13, w, 148, '#edf1ec', 12, '#d4ded6')
    text(x + 18, 38, t, 12, grey, 700, 'start')
  }
  s.bits.forEach((v, i) => {
    const x = 48 + i * 46
    open('toggle(' + i + ')', 'Toggle I' + i)
    rect(x - 17, 49, 34, 47, v ? pine : '#c1cdc6', 10)
    rect(x - 13, v ? 53 : 71, 26, 21, 'white', 7)
    text(x, v ? 68 : 86, v, 14)
    end()
    text(x, 113, 'I' + i, 13)
    if (ref?.ports[i]) text(x, 131, ref.ports[i], 11, pine)
    pinsMap['I' + i] = { x, y: 148, gap: 0 }
  })
  range(8).forEach((i) => {
    const u = 627 + i * 48, l = res.read('L' + i)
    dot(u, 73, 20, '#fff', '#c9d2ca')
    dot(u, 73, 15, l === 1 ? '#c37a3e' : '#dce4df', l === 1 ? '#985526' : '#bdccc4')
    text(u, 78, l ?? '–', 15, l === 1 ? 'white' : grey)
    text(u, 113, 'L' + i, 13)
    if (ref?.leds[i]) text(u, 131, ref.leds[i], 11, pine)
    pinsMap['L' + i] = { x: u, y: 148, gap: 0 }
  })
  key(1019, 50, 97, running ? 'Ⅱ Pause' : 'Run', 'runClock()', !!running)
  key(1128, 50, 99, 'Pulse', 'pulse()')
  key(1019, 95, 97, rate + ' Hz', 'speed()')
  text(1177, 117, 'CLK   ' + s.clk)
  pinsMap.K = { x: 1177, y: 148, gap: 0 }
  s.c.forEach((c, i) => {
    if (!c) return
    let row = Math.floor(i / 3),
      center = 220 + (i % 3) * 410,
      m = defs[c.id].p.length / 2
    function jack(a, x, bottom) {
      pinsMap[a] = { x, bottom, row, gap: row + Number(bottom) }
    }
    pins(c, i, (a, n, j) => jack(a, center + ((j <= m ? j - 1 : 2 * m - j) - (m - 1) / 2) * 39, j <= m))
    jack('V' + i, center - 174, false)
    jack('G' + i, center + 174, true)
  })
  let { top, d, height } = route(s.w, pinsMap, rows)
  range(rows * 3).forEach((i) => {
    let c = s.c[i],
      x = 220 + (i % 3) * 410,
      y = top[Math.floor(i / 3)]
    if (!c) {
      if (!ref) open('catalog(' + i + ')', 'Insert IC in U' + (i + 1), 'slot')
      rect(x - 179, y - 6, 358, 156, '#dde5df', 12, '#c5d1c9')
      rect(x - 171, y + 2, 342, 140, '#eef2ee', 9, '#d0dad3')
      for (let j of range(8))
        for (let yy of [y + 19, y + 125]) {
          rect(x - 143 + j * 39, yy - 5, 13, 10, '#acb9af', 3)
          rect(x - 140 + j * 39, yy - 3, 7, 6, '#52645b', 2)
        }
      text(x - 134, y + 77, 'U' + (i + 1), 14, grey)
      if (!ref) {
        rect(x - 70, y + 50, 140, 44, 'white', 9, '#b9cec3', 'insert')
        text(x, y + 77, '＋  Insert IC', 15, pine)
        end()
      } else text(x, y + 77, 'Unused', 14, grey)
      return
    }
    rect(x - 188, y - 10, 376, 164, '#e5ebe6', 13, '#c8d4cd')
    text(x - 173, y + 29, '+5V', 12, '#a24a39')
    text(x + 172, y + 120, 'GND', 11)
    pins(c, i, (a, n, j) => {
      let p = pinsMap[a]
      rect(p.x - 6, p.y - (p.bottom ? 27 : 0), 12, 27, '#99a7a4', 2)
    })
    open('detailsIC(' + i + ')', 'U' + (i + 1) + ' · pinout')
    rect(x - 156, y + 23, 312, 104, '#121c1d', 7)
    rect(x - 156, y + 19, 312, 104, 'url(#body)', 7, '#192526', 'chipbtn')
    dot(x - 155, y + 72, 8, '#1b2424')
    text(x - 122, y + 77, 'U' + (i + 1), 14, '#adcbc1')
    text(x, y + 77, c.id + '   ' + defs[c.id].name, 14, 'white')
    text(x + 133, y + 76, '•••', 12, '#becfc9')
    pins(c, i, (a, n, j) => {
      let p = pinsMap[a]
      text(p.x, y + (p.bottom ? 117 : 34), j, 13, '#fff5d9', 700)
      text(p.x, y + (p.bottom ? 100 : 50), n, 11, n === 'VCC' ? '#f2b698' : '#bfcec9')
    })
    end()
  })
  const degree = {}
  svg += '<g id="leads">'
  const cables = d.map((path, i) => {
    const [a, b] = s.w[i]
    degree[a] = (degree[a] || 0) + 1
    degree[b] = (degree[b] || 0) + 1
    const k = res.root(a)
    const color = res.bad.has(k)
      ? '#bd372f'
      : k === res.root('V')
        ? '#ae5541'
        : k === res.root('G')
          ? '#485763'
          : palette[i % palette.length]
    // Keep a generous invisible target independent of the fine visible stroke.
    svg += `<g class="lead">
      <path d="${path}" stroke="#fcfcfa" stroke-width="4.5" fill="none" pointer-events="none"/>
      <path class="hit" data-index="${i}" d="${path}" stroke="transparent" fill="none" stroke-width="10" onclick="wireClick(event, ${i})"/>
      <path class="cable" pointer-events="none" d="${path}" stroke="${color}" stroke-width="1.5" fill="none"/>
    </g>`
    return { path, color, net: k, ends: [a, b], value: res.read(a) ?? 'open' }
  })
  svg += '</g><g id="traceLayer" pointer-events="none" fill="none"></g>'
  for (let [a, { x, y }] of Object.entries(pinsMap)) {
    let v = res.read(a),
      chosen = first === a
    let title = label(a) + ' · ' + (v ?? 'open') + ' · ' + (degree[a] || 0) + ' wires'
    open("tap('" + a + "')", title, 'jack')
    dot(x, y, 15, 'transparent')
    if (chosen) dot(x, y, 14, '#f4d4a4', '#ac612d', 2)
    dot(x, y, 9.5, '#fffcf5', v === '!' || res.missing.includes(a) ? '#b32f26' : '#93a49c', 2, 'rim')
    dot(x, y, 5.8, v === '!' ? '#b32f26' : v === 1 ? '#c37a3e' : v === 0 || degree[a] ? pine : '#82918c')
    if (degree[a] > 1) {
      dot(x + 10, y - 8, 8, ink)
      text(x + 10, y - 4, degree[a], 10, 'white')
    }
    end()
  }
  $('board').setAttribute('viewBox', '0 0 ' + width + ' ' + height)
  $('board').innerHTML = svg
  boardHeight = height
  resize()
  bindTracing(cables, pinsMap)
}

// Only update the overlay on hover. Replacing the interactive paths would
// reset pointer targeting, especially at crossings and during clock pulses.
let pointer = null
function bindTracing(cables, pinsMap) {
  const board = $('board'),
    overlay = $('traceLayer'),
    leads = $('leads')
  let previous = null
  function preview(i) {
    if (previous === i) return
    previous = i
    const active = cables[i]
    leads.classList.toggle('tracing', !!active)
    $('hoverInfo').hidden = !active || i === selected
    $('note').hidden = !$('hoverInfo').hidden
    $('actions').hidden = !$('hoverInfo').hidden
    if (!active) {
      overlay.innerHTML = ''
      return
    }
    if (i !== selected)
      $('hoverInfo').textContent =
        active.ends.map(label).join(' ↔ ') + '  ·  ' + active.value + '  ·  ' +
        (removing ? 'Click to remove' : ref ? 'Click to pin' : 'Click to pin · Double-click to remove')
    Array.from(leads.children).forEach((node, j) =>
      node.classList.toggle('branch', cables[j].net === active.net),
    )
    const phase = -(performance.now() % 1000)
    const rings = active.ends
      .map((a) => {
        const { x, y } = pinsMap[a]
        return `<circle cx="${x}" cy="${y}" r="13" stroke="#bb712d" stroke-width="3"/>`
      })
      .join('')
    overlay.innerHTML = `<path d="${active.path}" stroke="#fffdf7" stroke-width="6"/>
      <path d="${active.path}" stroke="${active.color}" stroke-width="3.6"/>
      <path class="flow" d="${active.path}" stroke="#fff" stroke-width="1.65" style="animation-delay:${phase}ms"/>${rings}`
  }
  const update = (target) => preview(target?.matches?.('.hit') ? Number(target.dataset.index) : selected)
  board.onpointermove = (e) => {
    if (e.pointerType === 'touch') return
    pointer = [e.clientX, e.clientY]
    update(e.target)
  }
  board.onpointerleave = () => {
    pointer = null
    preview(selected)
  }
  board.onpointercancel = board.onpointerleave
  board.onpointerover = board.onpointermove
  update(pointer ? document.elementFromPoint(...pointer) : null)
}
