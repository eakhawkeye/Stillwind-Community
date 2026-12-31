// Optional controller for a reviewed, offline multi-video scene.
// Supply distinct, already bound video elements. Only the selected one plays.
function createAnchorPlayer(entries) {
  'use strict'
  function interval(n) {
    if (!Number.isSafeInteger(n) || n < 0) throw RangeError('Expected whole idle cycles')
    return n
  }
  if (!Array.isArray(entries) || entries[0]?.id !== 'idle') throw TypeError('Put idle first')
  const by_id = new Map(), videos = new Set()
  for (const {id, video, every} of entries) {
    if (typeof id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(id) || by_id.has(id))
      throw TypeError('Expected unique clip IDs')
    if (!video || videos.has(video) || typeof video.play !== 'function' || typeof video.pause !== 'function' ||
        typeof video.addEventListener !== 'function' || typeof video.removeEventListener !== 'function')
      throw TypeError('Expected distinct video elements')
    const period = id === 'idle' ? 0 : interval(every)
    by_id.set(id, {id, video, every: period, due: period})
    videos.add(video)
  }
  const idle = by_id.get('idle')
  let active = idle, completed = 0, queued = null, paused = false, started = false
  let opening = null, cancel_load = null, failure = null, revision = 0, task = Promise.resolve()

  function fail(error) {
    failure = error
    paused = true
    active.video.pause()
  }

  function breaker(id) {
    const clip = by_id.get(id)
    if (!clip || clip === idle) throw RangeError('Unknown idle breaker')
    return clip
  }

  // Predict the next boundary without consuming it. Registry order breaks ties.
  function nextClip() {
    if (queued) return queued
    if (active !== idle) return idle
    let oldest = null
    for (const clip of by_id.values()) {
      if (clip.every && clip.due <= completed + 1 && (!oldest || clip.due < oldest.due))
        oldest = clip
    }
    return oldest || idle
  }

  function prepare() {
    if (!started || opening || failure) return
    const video = nextClip().video
    if (video === active.video) return
    video.preload = 'auto'
    if (video.readyState && !video.seeking && video.currentTime !== 0) video.currentTime = 0
  }

  function firstFrame(video) {
    return new Promise((resolve, reject) => {
      const events = ['loadedmetadata', 'loadeddata', 'seeked', 'canplay', 'error']
      const timer = setTimeout(() => finish(Error('Clip load timed out')), 15000)
      let positioned = false
      function finish(error) {
        clearTimeout(timer)
        for (const event of events) video.removeEventListener(event, check)
        cancel_load = null
        if (error) reject(error)
        else resolve()
      }
      function check() {
        if (video.error) return finish(video.error)
        if (!video.readyState || video.seeking) return
        if (!positioned && video.currentTime !== 0) {
          positioned = true
          video.currentTime = 0
        }
        if (!video.seeking && video.readyState >= 2) finish()
      }
      cancel_load = finish
      for (const event of events) video.addEventListener(event, check)
      video.preload = 'auto'
      check()
    })
  }

  async function play() {
    const token = revision
    if (!started || paused || opening || !active.video.paused) return
    try { await active.video.play() }
    catch (error) {
      if (token !== revision || paused) return
      fail(error)
      throw error
    }
  }

  async function select(next, manual = false) {
    const token = ++revision
    cancel_load?.()
    opening = next
    active.video.pause()
    // Commit the deadline before loading. H edits during a wait take precedence.
    if (next !== idle)
      next.due = manual ? completed + next.every : Math.max(completed + 1, next.due + next.every)
    try { await firstFrame(next.video) }
    catch (error) {
      if (token !== revision) return
      opening = null
      fail(error)
      throw error
    }
    if (token !== revision) return
    active = next
    opening = null
    prepare()
    await play()
  }

  function ended(video) {
    if (!started || paused || opening || active.video !== video || !video.ended) return
    const next = nextClip(), manual = queued !== null
    if (active === idle) ++completed
    queued = null
    task = select(next, manual)
    task.catch(error => console.error('Anchor transition failed', error))
  }

  for (const video of videos) {
    video.pause()
    video.muted = video.defaultMuted = video.playsInline = true
    video.loop = video.autoplay = false
    video.preload = video === idle.video ? 'auto' : 'none'
    video.addEventListener('ended', () => ended(video))
    video.addEventListener('error', () => {
      if (started && !opening && active.video === video) fail(video.error || Error('Clip failed'))
    })
  }
  return {
    get id() { return active.id },
    get video() { return active.video },
    get completed() { return completed },
    get paused() { return paused },
    get error() { return failure },
    start() {
      if (!started) {
        started = true
        task = select(idle)
      }
      return task
    },
    setEvery(id, n) {
      const clip = breaker(id)
      if (clip.every === interval(n)) return
      clip.every = n
      clip.due = completed + n
      prepare()
    },
    request(id) {
      queued = breaker(id)
      prepare()
    },
    setPaused(value) {
      if (failure) return Promise.reject(failure)
      paused = Boolean(value)
      if (paused) active.video.pause()
      else if (started && !opening) {
        if (active.video.ended) ended(active.video)
        else task = play()
      }
      return task
    },
    reset() {
      started = true
      failure = null
      queued = null
      completed = 0
      for (const clip of by_id.values()) clip.due = clip.every
      return task = select(idle)
    }
  }
}

if (typeof module !== 'undefined') module.exports = createAnchorPlayer
