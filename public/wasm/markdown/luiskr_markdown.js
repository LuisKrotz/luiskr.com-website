/* @ts-self-types="./luiskr_markdown.d.ts" */
export function markdown_to_html(e) {
  let n, c
  try {
    const p = u.__wbindgen_add_to_stack_pointer(-16),
      w = (function (e, t, n) {
        if (void 0 === n) {
          const n = s.encode(e),
            r = t(n.length, 1) >>> 0
          return (
            o()
              .subarray(r, r + n.length)
              .set(n),
            (f = n.length),
            r
          )
        }
        let r = e.length,
          a = t(r, 1) >>> 0
        const i = o()
        let c = 0
        for (; c < r; c++) {
          const t = e.charCodeAt(c)
          if (t > 127) break
          i[a + c] = t
        }
        if (c !== r) {
          ;(0 !== c && (e = e.slice(c)), (a = n(a, r, (r = c + 3 * e.length), 1) >>> 0))
          const t = o().subarray(a + c, a + r)
          ;((c += s.encodeInto(e, t).written), (a = n(a, r, c, 1) >>> 0))
        }
        return ((f = c), a)
      })(e, u.__wbindgen_export, u.__wbindgen_export2),
      m = f
    u.markdown_to_html(p, w, m)
    var l = t().getInt32(p + 0, !0),
      d = t().getInt32(p + 4, !0)
    return (
      (n = l),
      (c = d),
      (_ = l >>> 0),
      (i += b = d),
      i >= a && ((r = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), r.decode(), (i = b)),
      r.decode(o().subarray(_, _ + b))
    )
  } finally {
    ;(u.__wbindgen_add_to_stack_pointer(16), u.__wbindgen_export3(n, c, 1))
  }
  var _, b
}
let e = null
function t() {
  return (
    (null === e ||
      !0 === e.buffer.detached ||
      (void 0 === e.buffer.detached && e.buffer !== u.memory.buffer)) &&
      (e = new DataView(u.memory.buffer)),
    e
  )
}
let n = null
function o() {
  return ((null !== n && 0 !== n.byteLength) || (n = new Uint8Array(u.memory.buffer)), n)
}
let r = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })
r.decode()
const a = 2146435072
let i = 0
const s = new TextEncoder()
'encodeInto' in s ||
  (s.encodeInto = function (e, t) {
    const n = s.encode(e)
    return (t.set(n), { read: e.length, written: n.length })
  })
let c,
  l,
  u,
  f = 0
function d(t, o) {
  return ((l = t), (u = t.exports), (c = o), (e = null), (n = null), u)
}
function _(e) {
  if (void 0 !== u) return u
  void 0 !== e &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module: e } = e)
      : console.warn('using deprecated parameters for `initSync()`; pass a single object instead'))
  return (
    e instanceof WebAssembly.Module || (e = new WebAssembly.Module(e)),
    d(
      new WebAssembly.Instance(e, {
        __proto__: null,
        './luiskr_markdown_bg.js': { __proto__: null },
      }),
      e
    )
  )
}
async function b(e) {
  if (void 0 !== u) return u
  ;(void 0 !== e &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module_or_path: e } = e)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    void 0 === e && (e = new URL('luiskr_markdown_bg.wasm', import.meta.url)))
  ;('string' == typeof e ||
    ('function' == typeof Request && e instanceof Request) ||
    ('function' == typeof URL && e instanceof URL)) &&
    (e = fetch(e))
  const { instance: t, module: n } = await (async function (e, t) {
    if ('function' == typeof Response && e instanceof Response) {
      if (!e.ok)
        throw new Error(`failed to fetch Wasm: ${e.status} ${e.statusText} fetching '${e.url}'`)
      if ('function' == typeof WebAssembly.instantiateStreaming)
        try {
          return await WebAssembly.instantiateStreaming(e, t)
        } catch (t) {
          if (
            !(function (e) {
              switch (e) {
                case 'basic':
                case 'cors':
                case 'default':
                  return !0
              }
              return !1
            })(e.type) ||
            'application/wasm' === e.headers.get('Content-Type')
          )
            throw t
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            t
          )
        }
      const n = await e.arrayBuffer()
      return await WebAssembly.instantiate(n, t)
    }
    {
      const n = await WebAssembly.instantiate(e, t)
      return n instanceof WebAssembly.Instance ? { instance: n, module: e } : n
    }
  })(await e, { __proto__: null, './luiskr_markdown_bg.js': { __proto__: null } })
  return d(t, n)
}
export { _ as initSync, b as default }
