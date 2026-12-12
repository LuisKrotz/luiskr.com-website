/* @ts-self-types="./luiskr_ring_fill.d.ts" */
export class RingFill {
  __destroy_into_raw() {
    const n = this.__wbg_ptr
    return ((this.__wbg_ptr = 0), s.unregister(this), n)
  }
  free() {
    const n = this.__destroy_into_raw()
    F.__wbg_ringfill_free(n, 0)
  }
  frame(n) {
    return 0 !== F.ringfill_frame(this.__wbg_ptr, n)
  }
  init(n, t) {
    try {
      const r = F.__wbindgen_add_to_stack_pointer(-16)
      F.ringfill_init(r, this.__wbg_ptr, a(n), a(t))
      var e = g().getInt32(r + 0, !0)
      if (g().getInt32(r + 4, !0)) throw O(e)
    } finally {
      F.__wbindgen_add_to_stack_pointer(16)
    }
  }
  constructor() {
    const n = F.ringfill_new()
    return ((this.__wbg_ptr = n), s.register(this, this.__wbg_ptr, this), this)
  }
  resize(n, t) {
    F.ringfill_resize(this.__wbg_ptr, n, t)
  }
  set_colors(n, t, e, r, _, o, i, c, s, a, u, f, b) {
    F.ringfill_set_colors(this.__wbg_ptr, n, t, e, r, _, o, i, c, s, a, u, f, b)
  }
  set_size(n, t) {
    F.ringfill_set_size(this.__wbg_ptr, n, t)
  }
  set_tiles(n) {
    const t = (function (n) {
        const t = (0, F.__wbindgen_export)(4 * n.length, 4) >>> 0
        return (
          ((null !== l && 0 !== l.byteLength) || (l = new Float32Array(F.memory.buffer)), l).set(
            n,
            t / 4
          ),
          (P = n.length),
          t
        )
      })(n),
      e = P
    return F.ringfill_set_tiles(this.__wbg_ptr, t, e) >>> 0
  }
}
function n() {
  const n = {
    __proto__: null,
    __wbg___wbindgen_debug_string_4687d8d8c2017d52: function (n, t) {
      const e = (function (n, t, e) {
          if (void 0 === e) {
            const e = B.encode(n),
              r = t(e.length, 1) >>> 0
            return (
              m()
                .subarray(r, r + e.length)
                .set(e),
              (P = e.length),
              r
            )
          }
          let r = n.length,
            _ = t(r, 1) >>> 0
          const o = m()
          let i = 0
          for (; i < r; i++) {
            const t = n.charCodeAt(i)
            if (t > 127) break
            o[_ + i] = t
          }
          if (i !== r) {
            ;(0 !== i && (n = n.slice(i)), (_ = e(_, r, (r = i + 3 * n.length), 1) >>> 0))
            const t = m().subarray(_ + i, _ + r)
            ;((i += B.encodeInto(n, t).written), (_ = e(_, r, i, 1) >>> 0))
          }
          return ((P = i), _)
        })(u(p(t)), F.__wbindgen_export, F.__wbindgen_export2),
        r = P
      ;(g().setInt32(n + 4, r, !0), g().setInt32(n + 0, e, !0))
    },
    __wbg___wbindgen_is_null_e343b7d08827ba72: function (n) {
      return null === p(n)
    },
    __wbg___wbindgen_is_undefined_8865fb403f8fe9d8: function (n) {
      return void 0 === p(n)
    },
    __wbg___wbindgen_throw_41e9ee4f547fc59a: function (n, t) {
      throw new Error(d(n, t))
    },
    __wbg_beginRenderPass_46bc75d13eaf7381: function () {
      return y(function (n, t) {
        return a(p(n).beginRenderPass(p(t)))
      }, arguments)
    },
    __wbg_configure_a4e26031ba2da6a2: function () {
      return y(function (n, t) {
        p(n).configure(p(t))
      }, arguments)
    },
    __wbg_createBindGroupLayout_dd6a685e68699be9: function () {
      return y(function (n, t) {
        return a(p(n).createBindGroupLayout(p(t)))
      }, arguments)
    },
    __wbg_createBindGroup_297f726263493b7a: function (n, t) {
      return a(p(n).createBindGroup(p(t)))
    },
    __wbg_createBuffer_7d58b37b7042f31f: function () {
      return y(function (n, t) {
        return a(p(n).createBuffer(p(t)))
      }, arguments)
    },
    __wbg_createCommandEncoder_d26cb1fdb68219f7: function (n, t) {
      return a(p(n).createCommandEncoder(p(t)))
    },
    __wbg_createPipelineLayout_39a9a7f694e28389: function (n, t) {
      return a(p(n).createPipelineLayout(p(t)))
    },
    __wbg_createRenderPipeline_e7c57f75917917e4: function () {
      return y(function (n, t) {
        return a(p(n).createRenderPipeline(p(t)))
      }, arguments)
    },
    __wbg_createShaderModule_274373c4cacce3a0: function (n, t) {
      return a(p(n).createShaderModule(p(t)))
    },
    __wbg_createView_7520397d720e9d7d: function () {
      return y(function (n) {
        return a(p(n).createView())
      }, arguments)
    },
    __wbg_draw_889697bdf4cad1b7: function (n, t, e) {
      p(n).draw(t >>> 0, e >>> 0)
    },
    __wbg_end_a97f51ac1f092bfe: function (n) {
      p(n).end()
    },
    __wbg_finish_489db1750712613c: function (n) {
      return a(p(n).finish())
    },
    __wbg_getContext_635e36719cad2623: function () {
      return y(function (n, t, e) {
        const r = p(n).getContext(d(t, e))
        return v(r) ? 0 : a(r)
      }, arguments)
    },
    __wbg_getCurrentTexture_f9b3ddbfb8575837: function () {
      return y(function (n) {
        return a(p(n).getCurrentTexture())
      }, arguments)
    },
    __wbg_getPreferredCanvasFormat_4d28b652aa67cc74: function (n) {
      const t = p(n).getPreferredCanvasFormat()
      return (c.indexOf(t) + 1 || 102) - 1
    },
    __wbg_get_31af05bd4842a84f: function () {
      return y(function (n, t) {
        return a(Reflect.get(p(n), p(t)))
      }, arguments)
    },
    __wbg_new_617a8cdb8bb1130e: function () {
      return a(new Object())
    },
    __wbg_queue_17ba8833afbd540b: function (n) {
      return a(p(n).queue)
    },
    __wbg_setBindGroup_4af09961dd6fd6d4: function (n, t, e) {
      p(n).setBindGroup(t >>> 0, p(e))
    },
    __wbg_setPipeline_9870f87d9e0a49ab: function (n, t) {
      p(n).setPipeline(p(t))
    },
    __wbg_setScissorRect_78603d18fd6477a3: function (n, t, e, r, _) {
      p(n).setScissorRect(t >>> 0, e >>> 0, r >>> 0, _ >>> 0)
    },
    __wbg_set_a_d2dae9a62946ba86: function (n, t) {
      p(n).a = t
    },
    __wbg_set_alpha_b14827cf8b4ac26a: function (n, t) {
      p(n).alpha = p(t)
    },
    __wbg_set_alpha_mode_16c3966c224ad4a9: function (n, t) {
      p(n).alphaMode = _[t]
    },
    __wbg_set_b_670dfc0631dcb9c1: function (n, t) {
      p(n).b = t
    },
    __wbg_set_bind_group_layouts_60a4869809302d79: function (n, t, e) {
      p(n).bindGroupLayouts = f(t, e)
    },
    __wbg_set_binding_1d51e1a2d1c0cdaf: function (n, t) {
      p(n).binding = t >>> 0
    },
    __wbg_set_binding_348f002e688081ac: function (n, t) {
      p(n).binding = t >>> 0
    },
    __wbg_set_blend_3f83603fc878c51d: function (n, t) {
      p(n).blend = p(t)
    },
    __wbg_set_buffer_22331adbf81699d2: function (n, t) {
      p(n).buffer = p(t)
    },
    __wbg_set_buffer_b8d40a54af365605: function (n, t) {
      p(n).buffer = p(t)
    },
    __wbg_set_clear_value_gpu_color_dict_c17321221601e286: function (n, t) {
      p(n).clearValue = p(t)
    },
    __wbg_set_code_4510e93549b3066e: function (n, t, e) {
      p(n).code = d(t, e)
    },
    __wbg_set_color_14d2fdcfc7117305: function (n, t) {
      p(n).color = p(t)
    },
    __wbg_set_color_attachments_367a5baf85bca057: function (n, t, e) {
      p(n).colorAttachments = f(t, e)
    },
    __wbg_set_device_53f6c9076263d322: function (n, t) {
      p(n).device = p(t)
    },
    __wbg_set_dst_factor_cfb1cd4ae3e673d9: function (n, e) {
      p(n).dstFactor = t[e]
    },
    __wbg_set_entries_7c51a3643c761ecf: function (n, t, e) {
      p(n).entries = f(t, e)
    },
    __wbg_set_entries_cc80db0de96ea4ff: function (n, t, e) {
      p(n).entries = f(t, e)
    },
    __wbg_set_entry_point_a7593f073d0352f7: function (n, t, e) {
      p(n).entryPoint = d(t, e)
    },
    __wbg_set_entry_point_edfb9dd004493bc8: function (n, t, e) {
      p(n).entryPoint = d(t, e)
    },
    __wbg_set_format_036434fd3db220e7: function (n, t) {
      p(n).format = c[t]
    },
    __wbg_set_format_d4c8ef73b087dab0: function (n, t) {
      p(n).format = c[t]
    },
    __wbg_set_fragment_9bc5cc98c7c59fef: function (n, t) {
      p(n).fragment = p(t)
    },
    __wbg_set_g_ac69babc4a0b2338: function (n, t) {
      p(n).g = t
    },
    __wbg_set_has_dynamic_offset_e2a0bd85eaf36f34: function (n, t) {
      p(n).hasDynamicOffset = 0 !== t
    },
    __wbg_set_layout_4e86f7c1671a06d0: function (n, t) {
      p(n).layout = p(t)
    },
    __wbg_set_layout_f2b50454b73e9111: function (n, t) {
      p(n).layout = p(t)
    },
    __wbg_set_load_op_18ff54287ff40151: function (n, t) {
      p(n).loadOp = o[t]
    },
    __wbg_set_module_168054323d22d57d: function (n, t) {
      p(n).module = p(t)
    },
    __wbg_set_module_1ad4e7343951303d: function (n, t) {
      p(n).module = p(t)
    },
    __wbg_set_operation_d8894b0f9aa3db27: function (n, t) {
      p(n).operation = e[t]
    },
    __wbg_set_r_ccf9fe3e4d993555: function (n, t) {
      p(n).r = t
    },
    __wbg_set_resource_gpu_buffer_binding_c689b0dc9379a99b: function (n, t) {
      p(n).resource = p(t)
    },
    __wbg_set_size_4716cf40ee7a64be: function (n, t) {
      p(n).size = t >>> 0
    },
    __wbg_set_src_factor_b29ea819b1b5d6f6: function (n, e) {
      p(n).srcFactor = t[e]
    },
    __wbg_set_store_op_6d2fb6cc3e66341e: function (n, t) {
      p(n).storeOp = i[t]
    },
    __wbg_set_targets_0328c60fcfc0f564: function (n, t, e) {
      p(n).targets = f(t, e)
    },
    __wbg_set_type_ff9e8f3110ad0cbf: function (n, t) {
      p(n).type = r[t]
    },
    __wbg_set_usage_7177d2b5a0cb7ed1: function (n, t) {
      p(n).usage = t >>> 0
    },
    __wbg_set_usage_e842e619c53799e7: function (n, t) {
      p(n).usage = t >>> 0
    },
    __wbg_set_vertex_5b13839ffaff5f37: function (n, t) {
      p(n).vertex = p(t)
    },
    __wbg_set_view_gpu_texture_view_9f7613e516713508: function (n, t) {
      p(n).view = p(t)
    },
    __wbg_set_visibility_78cfb96740c9deb5: function (n, t) {
      p(n).visibility = t >>> 0
    },
    __wbg_static_accessor_GLOBAL_266715b9d96ba635: function () {
      const n = 'undefined' == typeof global ? null : global
      return v(n) ? 0 : a(n)
    },
    __wbg_static_accessor_GLOBAL_THIS_10fb7dc1ae063179: function () {
      const n = 'undefined' == typeof globalThis ? null : globalThis
      return v(n) ? 0 : a(n)
    },
    __wbg_static_accessor_SELF_0b583911f537483a: function () {
      const n = 'undefined' == typeof self ? null : self
      return v(n) ? 0 : a(n)
    },
    __wbg_static_accessor_WINDOW_d7f903d1508cbdc4: function () {
      const n = 'undefined' == typeof window ? null : window
      return v(n) ? 0 : a(n)
    },
    __wbg_submit_46ecaa46ea244579: function (n, t, e) {
      p(n).submit(f(t, e))
    },
    __wbg_writeBuffer_2c02702ce0fa25c3: function () {
      return y(function (n, t, e, r, _) {
        var o, i
        p(n).writeBuffer(
          p(t),
          e >>> 0,
          ((o = r), (i = _), (o >>>= 0), m().subarray(o / 1, o / 1 + i))
        )
      }, arguments)
    },
    __wbindgen_generic_0000000000000001: function (n, t) {
      return a(d(n, t))
    },
    __wbindgen_object_clone_ref: function (n) {
      return a(p(n))
    },
    __wbindgen_object_drop_ref: function (n) {
      O(n)
    },
  }
  return { __proto__: null, './luiskr_ring_fill_bg.js': n }
}
Symbol.dispose && (RingFill.prototype[Symbol.dispose] = RingFill.prototype.free)
const t = [
    'zero',
    'one',
    'src',
    'one-minus-src',
    'src-alpha',
    'one-minus-src-alpha',
    'dst',
    'one-minus-dst',
    'dst-alpha',
    'one-minus-dst-alpha',
    'src-alpha-saturated',
    'constant',
    'one-minus-constant',
    'src1',
    'one-minus-src1',
    'src1-alpha',
    'one-minus-src1-alpha',
  ],
  e = ['add', 'subtract', 'reverse-subtract', 'min', 'max'],
  r = ['uniform', 'storage', 'read-only-storage'],
  _ = ['opaque', 'premultiplied'],
  o = ['load', 'clear'],
  i = ['store', 'discard'],
  c = [
    'r8unorm',
    'r8snorm',
    'r8uint',
    'r8sint',
    'r16unorm',
    'r16snorm',
    'r16uint',
    'r16sint',
    'r16float',
    'rg8unorm',
    'rg8snorm',
    'rg8uint',
    'rg8sint',
    'r32uint',
    'r32sint',
    'r32float',
    'rg16unorm',
    'rg16snorm',
    'rg16uint',
    'rg16sint',
    'rg16float',
    'rgba8unorm',
    'rgba8unorm-srgb',
    'rgba8snorm',
    'rgba8uint',
    'rgba8sint',
    'bgra8unorm',
    'bgra8unorm-srgb',
    'rgb9e5ufloat',
    'rgb10a2uint',
    'rgb10a2unorm',
    'rg11b10ufloat',
    'rg32uint',
    'rg32sint',
    'rg32float',
    'rgba16unorm',
    'rgba16snorm',
    'rgba16uint',
    'rgba16sint',
    'rgba16float',
    'rgba32uint',
    'rgba32sint',
    'rgba32float',
    'stencil8',
    'depth16unorm',
    'depth24plus',
    'depth24plus-stencil8',
    'depth32float',
    'depth32float-stencil8',
    'bc1-rgba-unorm',
    'bc1-rgba-unorm-srgb',
    'bc2-rgba-unorm',
    'bc2-rgba-unorm-srgb',
    'bc3-rgba-unorm',
    'bc3-rgba-unorm-srgb',
    'bc4-r-unorm',
    'bc4-r-snorm',
    'bc5-rg-unorm',
    'bc5-rg-snorm',
    'bc6h-rgb-ufloat',
    'bc6h-rgb-float',
    'bc7-rgba-unorm',
    'bc7-rgba-unorm-srgb',
    'etc2-rgb8unorm',
    'etc2-rgb8unorm-srgb',
    'etc2-rgb8a1unorm',
    'etc2-rgb8a1unorm-srgb',
    'etc2-rgba8unorm',
    'etc2-rgba8unorm-srgb',
    'eac-r11unorm',
    'eac-r11snorm',
    'eac-rg11unorm',
    'eac-rg11snorm',
    'astc-4x4-unorm',
    'astc-4x4-unorm-srgb',
    'astc-5x4-unorm',
    'astc-5x4-unorm-srgb',
    'astc-5x5-unorm',
    'astc-5x5-unorm-srgb',
    'astc-6x5-unorm',
    'astc-6x5-unorm-srgb',
    'astc-6x6-unorm',
    'astc-6x6-unorm-srgb',
    'astc-8x5-unorm',
    'astc-8x5-unorm-srgb',
    'astc-8x6-unorm',
    'astc-8x6-unorm-srgb',
    'astc-8x8-unorm',
    'astc-8x8-unorm-srgb',
    'astc-10x5-unorm',
    'astc-10x5-unorm-srgb',
    'astc-10x6-unorm',
    'astc-10x6-unorm-srgb',
    'astc-10x8-unorm',
    'astc-10x8-unorm-srgb',
    'astc-10x10-unorm',
    'astc-10x10-unorm-srgb',
    'astc-12x10-unorm',
    'astc-12x10-unorm-srgb',
    'astc-12x12-unorm',
    'astc-12x12-unorm-srgb',
  ],
  s =
    'undefined' == typeof FinalizationRegistry
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry((n) => F.__wbg_ringfill_free(n, 1))
function a(n) {
  x === h.length && h.push(h.length + 1)
  const t = x
  return ((x = h[t]), (h[t] = n), t)
}
function u(n) {
  const t = typeof n
  if ('number' == t || 'boolean' == t || null == n) return `${n}`
  if ('string' == t) return `"${n}"`
  if ('symbol' == t) {
    const t = n.description
    return null == t ? 'Symbol' : `Symbol(${t})`
  }
  if ('function' == t) {
    const t = n.name
    return 'string' == typeof t && t.length > 0 ? `Function(${t})` : 'Function'
  }
  if (Array.isArray(n)) {
    const t = n.length
    let e = '['
    t > 0 && (e += u(n[0]))
    for (let r = 1; r < t; r++) e += ', ' + u(n[r])
    return ((e += ']'), e)
  }
  const e = /\[object ([^\]]+)\]/.exec(toString.call(n))
  let r
  if (!(e && e.length > 1)) return toString.call(n)
  if (((r = e[1]), 'Object' == r))
    try {
      return 'Object(' + JSON.stringify(n) + ')'
    } catch (n) {
      return 'Object'
    }
  return n instanceof Error ? `${n.name}: ${n.message}\n${n.stack}` : r
}
function f(n, t) {
  n >>>= 0
  const e = g(),
    r = []
  for (let _ = n; _ < n + 4 * t; _ += 4) r.push(p(e.getUint32(_, !0)))
  return r
}
let b = null
function g() {
  return (
    (null === b ||
      !0 === b.buffer.detached ||
      (void 0 === b.buffer.detached && b.buffer !== F.memory.buffer)) &&
      (b = new DataView(F.memory.buffer)),
    b
  )
}
let l = null
function d(n, t) {
  return (function (n, t) {
    return (
      (S += t),
      S >= R && ((A = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), A.decode(), (S = t)),
      A.decode(m().subarray(n, n + t))
    )
  })(n >>> 0, t)
}
let w = null
function m() {
  return ((null !== w && 0 !== w.byteLength) || (w = new Uint8Array(F.memory.buffer)), w)
}
function p(n) {
  return h[n]
}
function y(n, t) {
  try {
    return n.apply(this, t)
  } catch (n) {
    F.__wbindgen_export3(a(n))
  }
}
let h = new Array(1024).fill(void 0)
h.push(void 0, null, !0, !1)
let x = h.length
function v(n) {
  return null == n
}
function O(n) {
  const t = p(n)
  return (
    (function (n) {
      n < 1028 || ((h[n] = x), (x = n))
    })(n),
    t
  )
}
let A = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })
A.decode()
const R = 2146435072
let S = 0
const B = new TextEncoder()
'encodeInto' in B ||
  (B.encodeInto = function (n, t) {
    const e = B.encode(n)
    return (t.set(e), { read: n.length, written: e.length })
  })
let L,
  j,
  F,
  P = 0
function W(n, t) {
  return ((j = n), (F = n.exports), (L = t), (b = null), (l = null), (w = null), F)
}
function I(t) {
  if (void 0 !== F) return F
  void 0 !== t &&
    (Object.getPrototypeOf(t) === Object.prototype
      ? ({ module: t } = t)
      : console.warn('using deprecated parameters for `initSync()`; pass a single object instead'))
  const e = n()
  return (
    t instanceof WebAssembly.Module || (t = new WebAssembly.Module(t)),
    W(new WebAssembly.Instance(t, e), t)
  )
}
async function z(t) {
  if (void 0 !== F) return F
  ;(void 0 !== t &&
    (Object.getPrototypeOf(t) === Object.prototype
      ? ({ module_or_path: t } = t)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    void 0 === t && (t = new URL('luiskr_ring_fill_bg.wasm', import.meta.url)))
  const e = n()
  ;('string' == typeof t ||
    ('function' == typeof Request && t instanceof Request) ||
    ('function' == typeof URL && t instanceof URL)) &&
    (t = fetch(t))
  const { instance: r, module: _ } = await (async function (n, t) {
    if ('function' == typeof Response && n instanceof Response) {
      if (!n.ok)
        throw new Error(`failed to fetch Wasm: ${n.status} ${n.statusText} fetching '${n.url}'`)
      if ('function' == typeof WebAssembly.instantiateStreaming)
        try {
          return await WebAssembly.instantiateStreaming(n, t)
        } catch (t) {
          if (
            !(function (n) {
              switch (n) {
                case 'basic':
                case 'cors':
                case 'default':
                  return !0
              }
              return !1
            })(n.type) ||
            'application/wasm' === n.headers.get('Content-Type')
          )
            throw t
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            t
          )
        }
      const e = await n.arrayBuffer()
      return await WebAssembly.instantiate(e, t)
    }
    {
      const e = await WebAssembly.instantiate(n, t)
      return e instanceof WebAssembly.Instance ? { instance: e, module: n } : e
    }
  })(await t, e)
  return W(r, _)
}
export { I as initSync, z as default }
