import type { GenerationOptions, GenerationReply } from '../application/generate'
import type { MazeWorld } from '../domain/model'

function makeWorker() {
  return new Worker(new URL('./world.worker.ts', import.meta.url), { type: 'module' })
}

export function createWorldGenerator(factory = makeWorker) {
  let nextId = 0
  let worker: Worker | undefined

  function cancel() {
    worker?.terminate()
    worker = undefined
  }

  function start(options: GenerationOptions, load: (world: MazeWorld) => void, fail: () => void) {
    cancel()
    const id = ++nextId
    const finish = (world?: MazeWorld) => {
      if (!worker || id !== nextId) return
      cancel()
      if (world) load(world)
      else fail()
    }
    try {
      worker = factory()
      worker.onmessage = ({ data }: MessageEvent<GenerationReply>) => {
        if (id === data.id) finish(data.world)
      }
      worker.onerror = worker.onmessageerror = () => finish()
      worker.postMessage({ id, options })
    } catch {
      cancel()
      fail()
    }
  }

  return { start, cancel }
}
