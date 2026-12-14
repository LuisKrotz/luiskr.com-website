/* tslint:disable */
/* eslint-disable */

/**
 * One glyph's particle system — construct once per icon, `step` per frame.
 */
export class GlyphFx {
  free(): void
  [Symbol.dispose](): void
  /**
   * Live particle count — JS stops the frame loop once this and energy are 0.
   */
  alive(): number
  /**
   * Float count of the output buffer (POOL * STRIDE).
   */
  data_len(): number
  /**
   * Address of the output buffer inside wasm linear memory.
   */
  data_ptr(): number
  /**
   * Current activity energy in [0, 1].
   */
  energy(): number
  /**
   * Creates an idle emitter of `kind` (KIND_STREAK / KIND_SWOOSH) seeded for
   * deterministic jitter.
   */
  constructor(kind: number, seed: number)
  /**
   * Sets the wake target: true eases energy up (emission on), false eases it
   * back to rest while live particles finish their travel.
   */
  set_active(on: boolean): void
  /**
   * Advances the simulation by `dt` seconds and rewrites the output buffer.
   */
  step(dt: number): void
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module

export interface InitOutput {
  readonly memory: WebAssembly.Memory
  readonly __wbg_glyphfx_free: (a: number, b: number) => void
  readonly glyphfx_alive: (a: number) => number
  readonly glyphfx_data_len: (a: number) => number
  readonly glyphfx_data_ptr: (a: number) => number
  readonly glyphfx_energy: (a: number) => number
  readonly glyphfx_new: (a: number, b: number) => number
  readonly glyphfx_set_active: (a: number, b: number) => void
  readonly glyphfx_step: (a: number, b: number) => void
}

export type SyncInitInput = BufferSource | WebAssembly.Module

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init(
  module_or_path?:
    { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>
): Promise<InitOutput>
