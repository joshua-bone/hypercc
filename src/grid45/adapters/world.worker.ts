import { generate, type GenerationRequest } from '../application/generate'

self.onmessage = (event: MessageEvent<GenerationRequest>) => {
  self.postMessage(generate(event.data))
}
