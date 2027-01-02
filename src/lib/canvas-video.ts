// ============================================
// Records a canvas animation as a short silent video, in the visitor's browser.
// ============================================

const FRAMES_PER_SECOND = 30
const BITS_PER_SECOND = 6_000_000

/** MP4 first: Instagram and TikTok take it. WebM is what Firefox can make. */
const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.4D0028',
  'video/mp4;codecs=avc1.42E01F',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm',
]

/** The best video type this browser can record, or null when it can't record a canvas */
export function supportedVideoType(): string | null {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null
  return VIDEO_TYPES.find(type => MediaRecorder.isTypeSupported(type)) ?? null
}

/**
 * Plays `drawFrame` on the canvas for `seconds` and returns the recording. Recording runs
 * in real time, and browsers pause drawing in hidden tabs, so leaving the page stops it
 * with an error instead of saving a broken video.
 */
export function recordCanvas(
  canvas: HTMLCanvasElement,
  type: string,
  seconds: number,
  drawFrame: (seconds: number) => void,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const stream = canvas.captureStream(FRAMES_PER_SECOND)
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS_PER_SECOND })
    const chunks: Blob[] = []
    let failure: Error | null = null

    function stop(error: Error | null = null) {
      failure ??= error
      if (recorder.state !== 'inactive') recorder.stop()
    }
    function onHidden() {
      if (document.hidden) stop(new Error('hidden'))
    }

    recorder.ondataavailable = event => {
      if (event.data.size) chunks.push(event.data)
    }
    recorder.onerror = () => stop(new Error('recorder'))
    recorder.onstop = () => {
      document.removeEventListener('visibilitychange', onHidden)
      stream.getTracks().forEach(track => track.stop())
      if (failure) reject(failure)
      else if (!chunks.length) reject(new Error('empty'))
      else resolve(new Blob(chunks, { type: type.split(';')[0] }))
    }
    document.addEventListener('visibilitychange', onHidden)

    drawFrame(0)
    recorder.start()
    const startedAt = performance.now()
    function nextFrame() {
      if (recorder.state === 'inactive') return
      const elapsed = (performance.now() - startedAt) / 1000
      drawFrame(Math.min(elapsed, seconds))
      if (elapsed >= seconds) stop()
      else requestAnimationFrame(nextFrame)
    }
    requestAnimationFrame(nextFrame)
  })
}
