// Keep installation optional. Opening the HTML directly still runs the simulator.
;(() => {
  const button = document.getElementById('installApp')
  const appMode = window.matchMedia('(display-mode: standalone)')
  let promptEvent = null
  let installed = false

  function updateButton() {
    button.hidden = installed || appMode.matches || navigator.standalone === true
      || location.protocol === 'file:'
  }
  updateButton()
  appMode.addEventListener?.('change', updateButton)

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    promptEvent = event
    updateButton()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    promptEvent = null
    updateButton()
  })

  function instructions() {
    const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    let steps
    if (appleMobile) {
      steps = 'Open this page in Safari. Tap Share → Add to Home Screen. Enable Open as Web App if shown, then tap Add.'
    } else if (/Android/.test(navigator.userAgent)) {
      steps = 'Open this page in Chrome. Tap the ⋮ menu → Add to Home screen → Install.'
    } else if (/Mac/.test(navigator.platform) && !/Chrome/.test(navigator.userAgent)) {
      steps = 'In Safari, choose File → Add to Dock. Confirm the name and click Add.'
    } else {
      steps = 'Open this page in Chrome or Edge and select the install icon in the address bar. In Chrome you can also use ⋮ → Cast, save, and share → Install page as app.'
    }
    show('Install Logic Bench', '<p>' + steps + '</p>' +
      '<p>If you already installed Logic Bench, launch it from your apps. On Windows, right-click its running icon and select <b>Pin to taskbar</b> for one-click access.</p>')
  }
  button.addEventListener('click', async () => {
    if (!promptEvent) return instructions()
    const pending = promptEvent
    promptEvent = null
    try {
      await pending.prompt()
      const choice = await pending.userChoice
      if (choice.outcome === 'accepted') {
        installed = true
        updateButton()
      }
    } catch {
      instructions()
    }
  })

  if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .catch((err) => console.warn('Offline setup unavailable', err))
  }
})()
