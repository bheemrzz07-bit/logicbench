// Keep sizes, labels and appearance with the circuit, including undo and JSON saves.
function stepPorts(kind, delta) {
  if (ref || s !== bench) return
  const inputs = s.bits.length + (kind === 'I' ? delta : 0)
  const outputs = s.outputs + (kind === 'L' ? delta : 0)
  const problem = resizeProblem(s, inputs, outputs, s.c.length)
  if (problem) return show('Keep existing connections', '<p>' + esc(problem) + '</p>')
  edit()
  changeSize(s, inputs, outputs, s.c.length)
  draw()
}
function applyWireTint(color) {
  if (ref || !hexColor(color) || !s.w[selected]) return
  const i = selected
  edit()
  selected = i
  s.setup.colors[wireKey(s.w[i])] = color
  draw()
}
function customize() {
  if (ref || s !== bench) return
  const cfg = s.setup
  const field = (label, id, value, min, max, step = 1) =>
    `<label>${label}<input required type="number" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
  const option = (label, id, choices) =>
    `<label>${label}<select id="${id}">${choices.map(([v, text]) =>
      `<option value="${v}" ${cfg[id] === v ? 'selected' : ''}>${text}</option>`).join('')}</select></label>`
  show('Customize bench', `<form id="benchForm">
    <div class="setup-fields">
      ${field('Inputs', 'inputCount', s.bits.length, 1, MAX_PORTS)}
      ${field('LED outputs', 'ledCount', s.outputs, 1, MAX_PORTS)}
      ${field('IC sockets', 'socketCount', s.c.length, 1, 18)}
      ${option('ICs per row', 'columns', [[1,1],[2,2],[3,3]])}
    </div>
    <small>1–32 inputs and LEDs · 1–18 sockets. Connected ports and occupied sockets are protected.</small>
    <div class="setup-fields">
      ${field('Clock (Hz)', 'hz', cfg.hz, 0.1, 10, 0.1)}
      ${option('Background', 'grid', [[true,'Dots'],[false,'Plain']])}
      ${option('Wire width', 'thickness', [[1,'Fine'],[1.5,'Thin'],[2,'Medium'],[2.5,'Bold']])}
      ${option('Wire spacing', 'spacing', [[10,'Compact'],[12,'Normal'],[16,'Wide'],[20,'Extra wide']])}
    </div>
    <div class="setup-fields">
      ${option('Hover trace', 'trace', [['flow','Moving glow'],['steady','Steady glow'],['off','Click only']])}
      ${option('Trace speed', 'traceSpeed', [[0.5,'Slow'],[1,'Normal'],[2,'Fast']])}
      <label>Glow color<input type="color" id="tint" value="${cfg.tint}"></label>
    </div>
    <details><summary>Input and LED labels</summary>
      <small>Up to 6 characters. Port numbers stay visible.</small>
      <h3>Inputs</h3><div class="port-labels" id="inputNames"></div>
      <h3>LEDs</h3><div class="port-labels" id="ledNames"></div>
    </details>
    <p class="error" id="setupError" role="alert"></p>
    <div class="bar"><button type="button" onclick="closePanel()">Cancel</button><span class="space"></span>
    <button type="submit" class="solid">Apply changes</button></div>
  </form>`)
  for (const [prefix, id, target] of [['I','inputCount','inputNames'],['L','ledCount','ledNames']]) {
    const list = $(target)
    list.innerHTML = range(MAX_PORTS).map(i =>
      `<label>${prefix + i}<input id="name${prefix + i}" maxlength="6" autocomplete="off"></label>`).join('')
    for (let i = 0; i < MAX_PORTS; i++) $('name' + prefix + i).value = cfg.names[prefix + i] || ''
    const refresh = () => Array.from(list.children).forEach((item, i) => item.hidden = i >= +$(id).value)
    $(id).oninput = refresh
    refresh()
  }
  $('benchForm').onsubmit = event => {
    event.preventDefault()
    const inputs = +$('inputCount').value, outputs = +$('ledCount').value, slots = +$('socketCount').value
    const problem = resizeProblem(s, inputs, outputs, slots)
    if (problem) {
      $('setupError').textContent = problem
      return
    }
    edit()
    changeSize(s, inputs, outputs, slots)
    for (const k of ['columns', 'thickness', 'spacing', 'traceSpeed', 'hz']) cfg[k] = +$(k).value
    cfg.trace = $('trace').value
    cfg.tint = $('tint').value
    cfg.grid = $('grid').value === 'true'
    cfg.names = {}
    for (const [prefix, count] of [['I', inputs], ['L', outputs]]) {
      for (let i = 0; i < count; i++) {
        const text = $('name' + prefix + i).value.trim()
        if (text) cfg.names[prefix + i] = text
      }
    }
    closePanel()
    if (running && rate !== cfg.hz) {
      halt()
      runClock()
    } else draw()
  }
}
