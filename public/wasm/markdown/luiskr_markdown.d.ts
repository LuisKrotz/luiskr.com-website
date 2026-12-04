/* tslint:disable */
/* eslint-disable */

/**
 * `markdown_to_html` — parse a Markdown source string and return the
 * HTML, GFM-flavored (tables, strikethrough, tasklists, bare-URL
 * autolinks — the `marked.use({ gfm: true })` bundle).
 *
 * # Extensions
 *
 * - `ENABLE_TABLES` — pipe tables, the `| a | b |` + `|---|---|`
 *   delimiter form marked renders into `<table><thead><tbody>`.
 * - `ENABLE_STRIKETHROUGH` — `~~gone~~` → `<del>`.
 * - `ENABLE_TASKLISTS` — `- [ ] item` → `<li><input disabled
 *   type="checkbox">`.
 *
 * Plus the event-stream bare-URL autolinker above — marked's gfm
 * autolink parity that pulldown's `ENABLE_GFM` flag doesn't cover
 * (it gates `[!NOTE]` blockquote alerts instead, which marked never
 * produced, so that flag stays OFF for parity).
 *
 * Footnotes, smart punctuation, math, superscript/subscript,
 * wikilinks, and heading attributes stay OFF — marked never enabled
 * them, so enabling them here would silently change output for
 * syntax that previously rendered as literal text.
 *
 * @param source The Markdown source text.
 * @returns The rendered HTML string.
 */
export function markdown_to_html(source: string): string

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module

export interface InitOutput {
  readonly memory: WebAssembly.Memory
  readonly markdown_to_html: (a: number, b: number, c: number) => void
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number
  readonly __wbindgen_export: (a: number, b: number) => number
  readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number
  readonly __wbindgen_export3: (a: number, b: number, c: number) => void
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
