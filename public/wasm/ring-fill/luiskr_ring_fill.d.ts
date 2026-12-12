/* tslint:disable */
/* eslint-disable */

/**
 * Public wasm surface — one ring-fill canvas per results list.
 */
export class RingFill {
  free(): void
  [Symbol.dispose](): void
  /**
   * `frame` — advance the clock, repack, draw all tiles.
   *
   * @param delta_seconds Frame delta in seconds.
   * @returns false once the surface is stale/lost.
   */
  frame(delta_seconds: number): boolean
  /**
   * `init` — device + pipeline + the initial bind group.
   *
   * @param canvas The overlay canvas (positioned over the list).
   * @param device The shared GPUDevice (one per page, from the JS bridge).
   * @returns Ok on a live surface, Err(JsValue) on failure.
   */
  init(canvas: HTMLCanvasElement, device: GPUDevice): void
  /**
   * `RingFill::new` — un-initialized widget; `init` must follow.
   */
  constructor()
  /**
   * `resize` — device px — the `resolution_dev` uniform.
   *
   * @param width @param height Backing size in device pixels.
   */
  resize(width: number, height: number): void
  /**
   * `set_colors` — push the live theme colors (computed style read
   * once per theme flip — the shader never sees CSS vars).
   *
   * @param track_red @param track_green @param track_blue
   *   @param track_alpha Track ring rgba 0-1.
   * @param fill_red @param fill_green @param fill_blue
   *   @param fill_alpha Progress arc rgba 0-1.
   * @param head_red @param head_green @param head_blue
   *   @param head_alpha Arc-tip dot rgba 0-1.
   * @param hairline_half Hairline half-width in device px.
   */
  set_colors(
    track_red: number,
    track_green: number,
    track_blue: number,
    track_alpha: number,
    fill_red: number,
    fill_green: number,
    fill_blue: number,
    fill_alpha: number,
    head_red: number,
    head_green: number,
    head_blue: number,
    head_alpha: number,
    hairline_half: number
  ): void
  /**
   * `set_size` — CSS px (contract parity; unused — device px only).
   *
   * @param _width @param _height CSS size — unused.
   */
  set_size(_width: number, _height: number): void
  /**
   * `set_tiles` — upload the per-button sheet (8 f32s per tile — see
   * module doc). Recreates the storage buffer on growth, rebinds.
   *
   * @param values The flat f32 sheet (len = tiles·8).
   * @returns The tile count adopted (0 on malformed input).
   */
  set_tiles(values: Float32Array): number
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module

export interface InitOutput {
  readonly memory: WebAssembly.Memory
  readonly __wbg_ringfill_free: (a: number, b: number) => void
  readonly ringfill_frame: (a: number, b: number) => number
  readonly ringfill_init: (a: number, b: number, c: number, d: number) => void
  readonly ringfill_new: () => number
  readonly ringfill_resize: (a: number, b: number, c: number) => void
  readonly ringfill_set_colors: (
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
    g: number,
    h: number,
    i: number,
    j: number,
    k: number,
    l: number,
    m: number,
    n: number
  ) => void
  readonly ringfill_set_size: (a: number, b: number, c: number) => void
  readonly ringfill_set_tiles: (a: number, b: number, c: number) => number
  readonly __wbindgen_export: (a: number, b: number) => number
  readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number
  readonly __wbindgen_export3: (a: number) => void
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number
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
