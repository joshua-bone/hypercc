import { createGrid45World } from '../domain/world'
import type { MazeWorld } from '../domain/model'

export type GenerationOptions = Parameters<typeof createGrid45World>[0]
export type GenerationRequest = { id: number; options: GenerationOptions }
export type GenerationReply = { id: number; world?: MazeWorld; error?: string }

export function generate({ id, options }: GenerationRequest): GenerationReply {
  try {
    return { id, world: createGrid45World(options) }
  } catch (error) {
    return { id, error: String(error) }
  }
}
