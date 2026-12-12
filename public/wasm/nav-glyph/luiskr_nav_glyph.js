/* @ts-self-types="./luiskr_nav_glyph.d.ts" */
export class GlyphFx {
  __destroy_into_raw() {
    const t = this.__wbg_ptr
    return ((this.__wbg_ptr = 0), e.unregister(this), t)
  }
  free() {
    const t = this.__destroy_into_raw()
    a.__wbg_glyphfx_free(t, 0)
  }
  alive() {
    return a.glyphfx_alive(this.__wbg_ptr) >>> 0
  }
  data_len() {
    return a.glyphfx_data_len(this.__wbg_ptr) >>> 0
  }
  data_ptr() {
    return a.glyphfx_data_ptr(this.__wbg_ptr) >>> 0
  }
  energy() {
    return a.glyphfx_energy(this.__wbg_ptr)
  }
  constructor(t, n) {
    const r = a.glyphfx_new(t, n)
    return ((this.__wbg_ptr = r), e.register(this, this.__wbg_ptr, this), this)
  }
  set_active(t) {
    a.glyphfx_set_active(this.__wbg_ptr, t)
  }
  step(t) {
    a.glyphfx_step(this.__wbg_ptr, t)
  }
}
function t() {
  return {
    __proto__: null,
    './luiskr_nav_glyph_bg.js': {
      __proto__: null,
      __wbg___wbindgen_throw_41e9ee4f547fc59a: function (t, e) {
        throw new Error(
          ((i = t >>> 0),
          (_ += o = e),
          _ >= s &&
            ((r = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), r.decode(), (_ = o)),
          r.decode(
            ((null !== n && 0 !== n.byteLength) || (n = new Uint8Array(a.memory.buffer)),
            n).subarray(i, i + o)
          ))
        )
        var i, o
      },
    },
  }
}
Symbol.dispose && (GlyphFx.prototype[Symbol.dispose] = GlyphFx.prototype.free)
const e =
  'undefined' == typeof FinalizationRegistry
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry((t) => a.__wbg_glyphfx_free(t, 1))
let n = null,
  r = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })
r.decode()
const s = 2146435072
let i,
  o,
  a,
  _ = 0
function l(t, e) {
  return ((o = t), (a = t.exports), (i = e), (n = null), a)
}
function c(e) {
  if (void 0 !== a) return a
  void 0 !== e &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module: e } = e)
      : console.warn('using deprecated parameters for `initSync()`; pass a single object instead'))
  const n = t()
  return (
    e instanceof WebAssembly.Module || (e = new WebAssembly.Module(e)),
    l(new WebAssembly.Instance(e, n), e)
  )
}
async function p(e) {
  if (void 0 !== a) return a
  ;(void 0 !== e &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module_or_path: e } = e)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    void 0 === e && (e = new URL('luiskr_nav_glyph_bg.wasm', import.meta.url)))
  const n = t()
  ;('string' == typeof e ||
    ('function' == typeof Request && e instanceof Request) ||
    ('function' == typeof URL && e instanceof URL)) &&
    (e = fetch(e))
  const { instance: r, module: s } = await (async function (t, e) {
    if ('function' == typeof Response && t instanceof Response) {
      if (!t.ok)
        throw new Error(`failed to fetch Wasm: ${t.status} ${t.statusText} fetching '${t.url}'`)
      if ('function' == typeof WebAssembly.instantiateStreaming)
        try {
          return await WebAssembly.instantiateStreaming(t, e)
        } catch (e) {
          if (
            !(function (t) {
              switch (t) {
                case 'basic':
                case 'cors':
                case 'default':
                  return !0
              }
              return !1
            })(t.type) ||
            'application/wasm' === t.headers.get('Content-Type')
          )
            throw e
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            e
          )
        }
      const n = await t.arrayBuffer()
      return await WebAssembly.instantiate(n, e)
    }
    {
      const n = await WebAssembly.instantiate(t, e)
      return n instanceof WebAssembly.Instance ? { instance: n, module: t } : n
    }
  })(await e, n)
  return l(r, s)
}
export { c as initSync, p as default }
