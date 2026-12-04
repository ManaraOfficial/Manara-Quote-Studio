/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  MANARA QUOTE STUDIO — Branded Quote & Logo Image Generator
 *  Main UI: state, live high-res canvas preview, controls and export.
 *  All rendering lives in utils/canvasRenderer.js; all branding in
 *  config/brandConfig.js.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Image as ImageIcon,
  ImagePlus,
  Move,
  PanelsTopLeft,
  Plus,
  Quote as QuoteIcon,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import brandConfig, { ASPECT_PRESETS, LOGO_POSITIONS } from './config/brandConfig'
import {
  BADGE_STYLES,
  coverCrop,
  drawCategoryBadge,
  downloadCanvasPNG,
  ensureFontsLoaded,
  hasTransparency,
  loadImage,
  POSTER_FONT_SPECS,
  prepareLogo,
  renderComposition,
  renderPoster,
} from './utils/canvasRenderer'
import { PRO_RENDERERS } from './utils/proTemplates'

const D = brandConfig.defaults
const CUSTOM = '__custom__'
const PHOTO_POS_DEFAULT = { x: 0.5, y: 0.5, zoom: 1 }
const clamp01 = (v) => Math.min(1, Math.max(0, v))
const TEMPLATE_PREVIEW_COUNT = 3 // templates shown before "Show all"
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
const LOGO_COLOR_HEX = Object.fromEntries(brandConfig.logoColors.map((c) => [c.value, c.color]))
const { supporter, organization } = brandConfig

const TABS = [
  { id: 'photo', label: 'Photo', icon: ImageIcon },
  { id: 'quote', label: 'Quote', icon: Type },
  { id: 'logo', label: 'Logo', icon: Sparkles },
  { id: 'extras', label: 'Extras', icon: PanelsTopLeft },
]

const inputClass =
  'w-full rounded-xl bg-zinc-900 px-3.5 py-3 text-base text-zinc-100 ring-1 ring-zinc-800 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-brand-400 sm:text-sm'

/** Thumbnail URL for an <img> or a processed <canvas>. */
const previewOf = (drawable) => (drawable instanceof HTMLCanvasElement ? drawable.toDataURL('image/png') : drawable?.src)

/* ───────────────────────────── Small UI pieces ─────────────────────────── */

function Section({ title, id, activeTab, children }) {
  // On mobile only the active tab is shown; on desktop (lg) every section is.
  return (
    <section className={`${activeTab === id ? 'block' : 'hidden'} lg:block space-y-5 lg:border-b lg:border-zinc-800 lg:pb-7`}>
      <h2 className="hidden lg:block text-xs font-semibold uppercase tracking-widest text-zinc-500">{title}</h2>
      {children}
    </section>
  )
}

function Field({ label, value, children }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-zinc-300">{label}</span>
        {value !== undefined && <span className="tabular-nums text-zinc-500">{value}</span>}
      </div>
      {children}
    </div>
  )
}

function Slider({ value, min, max, step = 1, onChange, label }) {
  return (
    <input
      type="range"
      aria-label={label}
      className="w-full"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      <span>
        <span className="block font-medium text-zinc-300">{label}</span>
        {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0" />
    </label>
  )
}

/** Segmented button group. `options`: [{ value, label?, icon? }] */
function Segmented({ options, value, onChange, cols, label }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-xl bg-zinc-900 p-1 ring-1 ring-zinc-800"
      style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const active = o.value === value
        const Icon = o.icon
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title ?? o.label}
            onClick={() => onChange(o.value)}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition ${
              active ? 'bg-zinc-100 text-zinc-900 shadow' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            {o.swatch && <span className="size-3 rounded-full ring-1 ring-zinc-500" style={{ background: o.swatch }} />}
            {Icon && <Icon size={16} />}
            {o.label && (
              <span className="truncate" style={o.fontStyle}>
                {o.label}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Row of colour swatches plus a native colour picker. */
function SwatchRow({ colors, value, onChange, label }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={label}>
      {colors.map((c) => {
        const color = typeof c === 'string' ? c : c.color
        const name = typeof c === 'string' ? c : c.name
        const active = color.toLowerCase() === value.toLowerCase()
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={active}
            title={name}
            onClick={() => onChange(color)}
            className={`size-9 rounded-full ring-offset-2 ring-offset-zinc-950 transition ${
              active ? 'ring-2 ring-zinc-100' : 'ring-1 ring-zinc-700 hover:ring-zinc-400'
            }`}
            style={{ background: color }}
          />
        )
      })}
      <label className="relative size-9 cursor-pointer overflow-hidden rounded-full ring-1 ring-zinc-700 hover:ring-zinc-400" title="Custom colour">
        <span
          className="absolute inset-0"
          style={{ background: 'conic-gradient(#f43f5e, #f59e0b, #84cc16, #06b6d4, #8b5cf6, #f43f5e)' }}
        />
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label={`${label} custom colour`}
        />
      </label>
    </div>
  )
}

/** Logo colour picker that shows the actual logo in each colour. */
function LogoColorPicker({ images, value, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Logo colour">
      {brandConfig.logoColors.map((c) => {
        const active = c.value === value
        return (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(c.value)}
            className={`overflow-hidden rounded-xl text-xs font-medium transition ${
              active ? 'ring-2 ring-brand-400' : 'ring-1 ring-zinc-700 hover:ring-zinc-500'
            }`}
          >
            <span className={`flex h-16 items-center justify-center p-2 ${c.value === 'white' ? 'bg-zinc-700' : 'bg-zinc-100'}`}>
              {images?.[c.value] && <img src={images[c.value].src} alt="" className="max-h-full max-w-full object-contain" />}
            </span>
            <span className={`block py-1.5 ${active ? 'bg-brand-400 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}>{c.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Mix two hex colours: t = 0 → a, t = 1 → b. */
function mixHex(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
}

/** Labelled colour picker with the hex value shown. */
function ColorInput({ label, value, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-zinc-900 p-2 ring-1 ring-zinc-800 hover:ring-zinc-600">
      <span className="relative size-8 shrink-0 overflow-hidden rounded-lg ring-1 ring-zinc-600" style={{ background: value }}>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} colour`}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </span>
      <span className="min-w-0 text-xs">
        <span className="block font-medium text-zinc-300">{label}</span>
        <span className="block uppercase tabular-nums text-zinc-500">{value}</span>
      </span>
    </label>
  )
}

/** Tiny schematic preview of each template. */
/** Small live previews of each category-badge design. */
function BadgeStylePicker({ value, onChange, poster }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-zinc-300">Badge design</p>
      <div className="grid grid-cols-2 gap-2">
        {BADGE_STYLES.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`overflow-hidden rounded-lg text-left ring-1 transition ${
              value === o.value ? 'ring-2 ring-brand-400' : 'ring-zinc-700 hover:ring-zinc-500'
            }`}
          >
            {o.value === 'auto' ? (
              <div className="flex h-[54px] items-center justify-center bg-zinc-800 text-xs text-zinc-400">Matches template</div>
            ) : (
              <BadgePreview style={o.value} poster={poster} />
            )}
            <span className="block bg-zinc-900 px-2 py-1 text-xs text-zinc-300">{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function BadgePreview({ style, poster }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, c.width, c.height)
    const g = ctx.createLinearGradient(0, 0, c.width, c.height)
    g.addColorStop(0, '#5b6b5e')
    g.addColorStop(1, '#2a3330')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, c.width, c.height)
    drawCategoryBadge(ctx, { ...poster, badge: { ...poster.badge, enabled: true } }, style, c.width, 12, 0.42)
  }, [style, poster])
  return <canvas ref={ref} width={360} height={108} className="block h-[54px] w-full" aria-hidden="true" />
}

function TemplateThumb({ id }) {
  const photo = 'linear-gradient(135deg, #6b8f71 0%, #a4b99a 45%, #5c7a63 100%)'
  if (id === 'centered') {
    return (
      <span className="relative block h-14" style={{ background: 'linear-gradient(135deg, #16301A, #376C38)' }}>
        <span className="absolute left-1/2 top-1.5 h-1.5 w-5 -translate-x-1/2 rounded-sm bg-white/90" />
        <span className="absolute left-1/2 top-5 h-1 w-10 -translate-x-1/2 rounded-sm bg-white/80" />
        <span className="absolute left-1/2 top-7 h-1 w-8 -translate-x-1/2 rounded-sm bg-white/80" />
        <span className="absolute inset-x-0 bottom-0 h-3 bg-white/85" />
      </span>
    )
  }
  if (id === 'framed') {
    return (
      <span className="relative block h-14" style={{ background: photo }}>
        <span className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0B2540] to-transparent" />
        <span className="absolute inset-1 border border-white/80" />
        <span className="absolute left-1 top-1 size-2 border-l-2 border-t-2 border-amber-400" />
        <span className="absolute bottom-1 right-1 size-2 border-b-2 border-r-2 border-amber-400" />
        <span className="absolute left-1/2 top-2 h-1.5 w-5 -translate-x-1/2 rounded-sm bg-white" />
        <span className="absolute bottom-4 left-1/2 h-1 w-12 -translate-x-1/2 rounded-sm bg-white/90" />
        <span className="absolute bottom-2.5 left-1/2 h-0.5 w-6 -translate-x-1/2 bg-amber-400" />
      </span>
    )
  }
  if (id === 'diagonal') {
    return (
      <span className="relative block h-14 overflow-hidden" style={{ background: photo }}>
        <span className="absolute inset-0 bg-amber-400" style={{ clipPath: 'polygon(0 0, 60% 0, 48% 100%, 0 100%)' }} />
        <span className="absolute inset-0 bg-[#0B2540]" style={{ clipPath: 'polygon(0 0, 56% 0, 44% 100%, 0 100%)' }} />
        <span className="absolute left-1.5 top-1.5 h-1.5 w-5 rounded-sm bg-white" />
        <span className="absolute left-1.5 top-6 h-1 w-8 rounded-sm bg-white/85" />
        <span className="absolute left-1.5 top-8 h-1 w-6 rounded-sm bg-white/85" />
        <span className="absolute bottom-1.5 left-1.5 h-0.5 w-4 bg-amber-400" />
      </span>
    )
  }
  if (id === 'circle') {
    return (
      <span className="relative block h-14 bg-[#0B2540]">
        <span className="absolute left-1.5 top-1.5 h-1.5 w-5 rounded-sm bg-white" />
        <span className="absolute left-1.5 top-6 h-1 w-8 rounded-sm bg-white/85" />
        <span className="absolute left-1.5 top-8 h-0.5 w-4 bg-amber-400" />
        <span className="absolute right-2 top-1/2 size-10 -translate-y-1/2 rounded-full ring-2 ring-amber-400 ring-offset-1 ring-offset-[#0B2540]" style={{ background: photo }} />
      </span>
    )
  }
  if (id === 'minimal') {
    return (
      <span className="relative flex h-14 flex-col items-center justify-center gap-1 border-t-2 border-amber-400 bg-[#0B2540]">
        <span className="font-serif text-lg leading-none text-amber-400">“</span>
        <span className="h-1 w-14 rounded-sm bg-white/85" />
        <span className="h-1 w-10 rounded-sm bg-white/85" />
        <span className="h-0.5 w-5 bg-amber-400" />
      </span>
    )
  }
  if (id === 'split') {
    return (
      <span className="relative flex h-14">
        <span className="relative w-[42%] bg-[#0B2540]">
          <span className="absolute left-1.5 top-1.5 h-1.5 w-5 rounded-sm bg-white" />
          <span className="absolute left-1.5 top-5 h-0.5 w-3 bg-amber-400" />
          <span className="absolute left-1.5 top-7 h-1 w-8 rounded-sm bg-white/85" />
          <span className="absolute left-1.5 top-9 h-1 w-6 rounded-sm bg-white/85" />
          <span className="absolute bottom-1.5 left-1.5 h-0.5 w-5 bg-amber-400" />
          <span className="absolute inset-y-0 right-0 w-0.5 bg-amber-400" />
        </span>
        <span className="flex-1" style={{ background: photo }} />
      </span>
    )
  }
  if (id === 'editorial') {
    return (
      <span className="relative flex h-14 gap-1 bg-[#F6F4EE] p-1">
        <span className="relative flex-1">
          <span className="absolute left-0.5 top-0.5 h-1.5 w-5 rounded-sm bg-[#376C38]" />
          <span className="absolute left-0.5 top-5 h-1 w-9 rounded-sm bg-[#14241A]/80" />
          <span className="absolute left-0.5 top-7 h-1 w-7 rounded-sm bg-[#14241A]/80" />
          <span className="absolute bottom-0.5 left-0.5 h-0.5 w-4 bg-[#376C38]" />
        </span>
        <span className="relative w-[52%] rounded" style={{ background: photo }}>
          <span className="absolute bottom-1 left-1 h-1.5 w-6 rounded-full bg-[#376C38]" />
        </span>
      </span>
    )
  }
  if (id === 'card') {
    return (
      <span className="relative block h-14" style={{ background: photo }}>
        <span className="absolute left-1.5 top-1.5 h-1.5 w-5 rounded-sm bg-white" />
        <span className="absolute right-1.5 top-1.5 h-2 w-7 rounded-full border border-amber-300 bg-[#0B2540]/70" />
        <span className="absolute bottom-2 left-1.5 h-6 w-16 overflow-hidden rounded bg-white shadow">
          <span className="absolute inset-y-0 left-0 w-0.5 bg-[#376C38]" />
          <span className="absolute left-2 top-1.5 h-1 w-10 rounded-sm bg-[#14241A]/70" />
          <span className="absolute left-2 top-3.5 h-0.5 w-5 bg-[#376C38]" />
        </span>
      </span>
    )
  }
  const glass = id === 'poster-glass'
  return (
    <span className="relative block h-14" style={{ background: photo }}>
      {glass ? (
        <span className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-black/40 to-transparent" />
      ) : (
        <span className="absolute -left-3 -top-3 size-10 rounded-full bg-white/80 blur-[3px]" />
      )}
      <span className={`absolute left-1.5 top-1.5 h-2 w-5 rounded-sm ${glass ? 'bg-white' : 'bg-[#376C38]'}`} />
      {glass ? (
        <span className="absolute right-0 top-1.5 h-3.5 w-9 rounded-l-md border border-amber-300/90 bg-[#1D7F8C]/70" />
      ) : (
        <span className="absolute right-0 top-1.5 flex h-3.5 w-10 flex-col overflow-hidden">
          <span className="h-1/2 bg-amber-400" />
          <span className="h-1/2 bg-[#1D7F8C]" />
          <span className="absolute -left-0.5 top-[-2px] size-4 rounded-full border border-amber-400 bg-white" />
        </span>
      )}
      <span className={`absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t ${glass ? 'from-[#0B2540]/85' : 'from-[#0B2540]'} to-transparent`} />
      <span className="absolute bottom-3 left-1.5 h-1 w-12 rounded-sm bg-white/90" />
      <span className={`absolute bottom-1.5 left-1.5 h-0.5 w-7 rounded-sm ${glass ? 'bg-white/70' : 'bg-amber-400'}`} />
      {glass && <span className="absolute inset-x-1.5 bottom-1 h-px bg-white/40" />}
    </span>
  )
}

/* ──────────────────────────────── App ──────────────────────────────────── */

let nextPartnerId = 1

export default function App() {
  const canvasRef = useRef(null)
  const bgInputRef = useRef(null)
  const logoInputRef = useRef(null)
  const partnerInputRef = useRef(null)

  // ── Canvas / photo
  const [templateId, setTemplateId] = useState(D.template)
  const [showAllTemplates, setShowAllTemplates] = useState(false)
  const [layout, setLayout] = useState(D.layout)
  const [posterStyle, setPosterStyle] = useState(D.posterStyle)
  const [aspect, setAspect] = useState(D.aspect)
  const [bg, setBg] = useState(null) // { img, url, name }
  const [photoPos, setPhotoPos] = useState(PHOTO_POS_DEFAULT) // { x, y, zoom } — where the photo sits
  const [panning, setPanning] = useState(false)
  const panRef = useRef(null) // last pointer position while dragging the photo
  const [overlayOpacity, setOverlayOpacity] = useState(D.overlayOpacity)
  const [overlayColor, setOverlayColor] = useState(D.overlayColor)
  const [dragging, setDragging] = useState(false)

  // ── Quote
  const [quote, setQuote] = useState(D.quote)
  const [author, setAuthor] = useState(D.author)
  const [fontKey, setFontKey] = useState(D.font)
  const [fontSize, setFontSize] = useState(D.fontSize)
  const [align, setAlign] = useState(D.align)
  const [textColor, setTextColor] = useState(D.textColor)
  const [decoration, setDecoration] = useState(D.decoration)
  const [textShadow, setTextShadow] = useState(D.textShadow)
  const [showQuote, setShowQuote] = useState(true)

  // ── Logo
  const [manaraImgs, setManaraImgs] = useState(null) // { full: { green, white, black }, icon: {...} }
  const [logoSource, setLogoSource] = useState(D.logoSource)
  const [logoVariant, setLogoVariant] = useState(D.logoVariant)
  const [logoColor, setLogoColor] = useState(D.logoColor)
  const [customLogo, setCustomLogo] = useState(null) // { img, url, name }
  const [customRemoveWhite, setCustomRemoveWhite] = useState(false)
  const [customTint, setCustomTint] = useState('original')
  const [showLogo, setShowLogo] = useState(true)
  const [logoPosition, setLogoPosition] = useState(D.logoPosition)
  const [logoScale, setLogoScale] = useState(D.logoScale)
  const [logoOpacity, setLogoOpacity] = useState(D.logoOpacity)

  // ── Extras (header / footer bands)
  const [headerOn, setHeaderOn] = useState(D.headerOn)
  const [headline, setHeadline] = useState(D.headline)
  const [subheadline, setSubheadline] = useState(D.subheadline)
  const [footerOn, setFooterOn] = useState(D.footerOn)
  const [credit, setCredit] = useState(D.credit)
  const [bandStyleKey, setBandStyleKey] = useState(D.bandStyle)
  const [footerManaraLogo, setFooterManaraLogo] = useState(D.footerManaraLogo)
  const [partners, setPartners] = useState([]) // [{ id, name, img, url?, enabled, removeWhite, builtin }]

  // ── Poster layout
  const [posterThemeKey, setPosterThemeKey] = useState(D.posterTheme)
  const [customBand, setCustomBand] = useState('#0B2540') // "Custom" theme colours
  const [customAccent, setCustomAccent] = useState('#F4B740')
  const [textOpacity, setTextOpacity] = useState(1) // quote + author
  const [sectionOpacity, setSectionOpacity] = useState(1) // panels / bands / cards
  const [authorNote, setAuthorNote] = useState(D.authorNote)
  const [tagline, setTagline] = useState(D.tagline)
  const [topFade, setTopFade] = useState(D.topFade)
  const [badgeOn, setBadgeOn] = useState(D.badgeOn)
  const [badgeStyle, setBadgeStyle] = useState('auto') // 'auto' = the template's own badge
  const [badgeLabel, setBadgeLabel] = useState(D.badgeLabel)
  const [badgeValue, setBadgeValue] = useState(D.badgeValue)
  const [customCategory, setCustomCategory] = useState(false) // "Other…" chosen in the dropdown
  const [badgeIcon, setBadgeIcon] = useState(null) // { img, url, name } — defaults to the Manara symbol
  const [supporterOn, setSupporterOn] = useState(D.supporterOn)
  const [supportLabel, setSupportLabel] = useState(D.supportLabel)
  const [supportWebsite, setSupportWebsite] = useState(D.supportWebsite)
  const [supportName, setSupportName] = useState(D.supportName)
  const [footerText, setFooterText] = useState(D.footerText)
  const badgeInputRef = useRef(null)
  const isPoster = layout === 'poster'

  // ── UI
  const [activeTab, setActiveTab] = useState('photo')
  const [fontsReady, setFontsReady] = useState(0) // bump to re-render once fonts arrive
  const [error, setError] = useState('')

  const preset = ASPECT_PRESETS[aspect]
  const font = brandConfig.fonts[fontKey]
  const bandStyle = brandConfig.bandStyles[bandStyleKey]

  /* Load the standard Manara logos + supporter logo once on startup. */
  useEffect(() => {
    const entries = Object.entries(brandConfig.logos).flatMap(([variant, colors]) =>
      Object.entries(colors).map(([color, src]) => loadImage(src).then((img) => [variant, color, img])),
    )
    Promise.all(entries)
      .then((list) => {
        const map = {}
        for (const [variant, color, img] of list) (map[variant] ??= {})[color] = img
        setManaraImgs(map)
      })
      .catch(() => setError('Manara logo files in /public/brand could not be loaded.'))

    loadImage(supporter.logo)
      .then((img) =>
        setPartners((p) =>
          p.some((x) => x.builtin)
            ? p
            : [{ id: 'supporter', name: supporter.name, img, enabled: true, removeWhite: false, builtin: true }, ...p],
        ),
      )
      .catch(() => {})
  }, [])

  /* Wait for web fonts so canvas text uses them (re-render when ready). */
  useEffect(() => {
    let alive = true
    const B = brandConfig.bandFonts
    ensureFontsLoaded([font.quote, font.author, brandConfig.quoteMarkFont, B.title, B.subtitle, B.credit, ...POSTER_FONT_SPECS]).then(
      () => alive && setFontsReady((n) => n + 1),
    )
    return () => {
      alive = false
    }
  }, [font])

  /* Processed logos (white removal / recolour) — recomputed only when inputs change. */
  const customDrawable = useMemo(
    () =>
      customLogo
        ? prepareLogo(customLogo.img, {
            removeWhite: customRemoveWhite,
            tint: customTint === 'original' ? null : LOGO_COLOR_HEX[customTint],
          })
        : null,
    [customLogo, customRemoveWhite, customTint],
  )
  const customPreview = useMemo(() => previewOf(customDrawable), [customDrawable])

  const partnerDrawables = useMemo(
    () =>
      partners.map((p) => {
        const drawable = prepareLogo(p.img, { removeWhite: p.removeWhite })
        return { ...p, drawable, preview: previewOf(drawable) }
      }),
    [partners],
  )

  const manaraLogo = manaraImgs?.[logoVariant]?.[logoColor] ?? null
  const usingCustom = logoSource === 'custom' && customDrawable
  const activeLogo = usingCustom ? customDrawable : manaraLogo

  const footerLogos = useMemo(() => {
    const list = []
    if (footerManaraLogo && manaraImgs?.full?.[bandStyle.logo]) list.push(manaraImgs.full[bandStyle.logo])
    for (const p of partnerDrawables) if (p.enabled) list.push(p.drawable)
    return list
  }, [footerManaraLogo, manaraImgs, bandStyle, partnerDrawables])

  /* Poster extras: badge icon (uploaded or Manara symbol) and supporter logo. */
  const badgeIconDrawable = useMemo(
    () => (badgeIcon ? prepareLogo(badgeIcon.img, { removeWhite: badgeIcon.removeWhite }) : (manaraImgs?.icon?.[(badgeStyle === 'auto' ? posterStyle === 'glass' : badgeStyle === 'glass') ? 'white' : 'green'] ?? null)),
    [badgeIcon, manaraImgs, posterStyle, badgeStyle],
  )
  const badgeIconPreview = useMemo(() => previewOf(badgeIconDrawable), [badgeIconDrawable])
  const supporterLogo = partnerDrawables.find((p) => p.builtin && p.enabled)?.drawable ?? null

  /* Category-specific colours (e.g. pink for PROJECT 28). */
  const categoryTheme = useMemo(() => brandConfig.categories.find((c) => c.value === badgeValue)?.theme ?? null, [badgeValue])
  const accentColor = categoryTheme?.accent ?? brandConfig.colors.accent

  /* Poster colours: preset (or custom) → category colours; a custom theme always wins. */
  const posterTheme = useMemo(() => {
    if (posterThemeKey === 'custom') {
      return {
        label: 'Custom',
        band: customBand,
        accent: customAccent,
        badgeBottom: mixHex(customAccent, customBand, 0.45),
        badgeText: customBand,
        badgeValue: mixHex(customAccent, '#FFFFFF', 0.8),
        ink: mixHex(customAccent, '#000000', 0.25),
      }
    }
    return { ...brandConfig.posterThemes[posterThemeKey], ...categoryTheme }
  }, [posterThemeKey, customBand, customAccent, categoryTheme])

  const poster = useMemo(
    () => ({
      style: posterStyle,
      theme: posterTheme,
      sectionOpacity,
      authorNote: showQuote ? authorNote : '',
      tagline,
      topFade,
      footerText,
      badge: { enabled: badgeOn, label: badgeLabel.trim(), value: badgeValue.trim(), icon: badgeIconDrawable },
      supporter: { enabled: supporterOn, label: supportLabel.trim(), website: supportWebsite.trim(), name: supportName, logo: supporterLogo },
    }),
    [posterTheme, sectionOpacity, posterStyle, showQuote, authorNote, tagline, topFade, footerText, badgeOn, badgeLabel, badgeValue, badgeIconDrawable, supporterOn, supportLabel, supportWebsite, supportName, supporterLogo],
  )

  /* Render the canvas whenever anything changes (coalesced to one frame). */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const render = isPoster ? (PRO_RENDERERS[posterStyle] ?? renderPoster) : renderComposition
    const customBadge = isPoster && badgeStyle !== 'auto' && poster.badge.enabled
    const id = requestAnimationFrame(() => {
      render(canvas, {
        poster: customBadge ? { ...poster, badge: { ...poster.badge, enabled: false } } : poster,
        photoPos,
        width: preset.width,
        height: preset.height,
        bgImage: bg?.img ?? null,
        colors: brandConfig.colors,
        overlayColor,
        overlayOpacity,
        logoImage: showLogo ? activeLogo : null,
        logoPosition,
        logoScale,
        logoOpacity,
        quote: showQuote ? quote : '',
        author: showQuote ? author : '',
        font,
        quoteMarkFont: brandConfig.quoteMarkFont,
        fontSize,
        align,
        textColor,
        accentColor: posterThemeKey === 'custom' ? customAccent : accentColor,
        textOpacity,
        sectionOpacity,
        decoration: showQuote ? decoration : 'none',
        textShadow,
        bandStyle,
        bandFonts: brandConfig.bandFonts,
        header: { enabled: headerOn, headline, subheadline },
        footer: { enabled: footerOn, credit, logos: footerLogos },
      })
      if (customBadge) {
        const m = Math.min(preset.width, preset.height)
        drawCategoryBadge(canvas.getContext('2d'), poster, badgeStyle, preset.width, m * 0.045, m / 1080)
      }
    })
    return () => cancelAnimationFrame(id)
  }, [badgeStyle, photoPos, isPoster, posterStyle, poster, accentColor, posterThemeKey, customAccent, textOpacity, sectionOpacity, preset, bg, overlayColor, overlayOpacity, showLogo, activeLogo, logoPosition, logoScale, logoOpacity, showQuote, quote, author, font, fontSize, align, textColor, decoration, textShadow, bandStyle, headerOn, headline, subheadline, footerOn, credit, footerLogos, fontsReady])

  /* Revoke object URLs when replaced/unmounted to free memory on mobile. */
  useEffect(() => () => bg?.url && URL.revokeObjectURL(bg.url), [bg])
  useEffect(() => () => customLogo?.url && URL.revokeObjectURL(customLogo.url), [customLogo])
  useEffect(() => () => badgeIcon?.url && URL.revokeObjectURL(badgeIcon.url), [badgeIcon])

  /* Category dropdown — preset categories plus free text. */
  const categorySelectValue = !customCategory && brandConfig.categories.some((c) => c.value === badgeValue) ? badgeValue : CUSTOM
  const chooseCategory = (value) => {
    if (value === CUSTOM) {
      setCustomCategory(true)
      return
    }
    const prev = brandConfig.categories.find((c) => c.value === badgeValue)
    const next = brandConfig.categories.find((c) => c.value === value)
    setCustomCategory(false)
    setBadgeValue(value)
    // Follow the category in texts the user hasn't customised.
    if (next && (!prev ? authorNote === '' : authorNote === prev.authorNote)) setAuthorNote(next.authorNote)
    if (next && (!prev ? footerText === '' : footerText === prev.footer)) setFooterText(next.footer)
  }

  /* Template picker: first few only, unless expanded. The selected one always stays visible. */
  const visibleTemplates = useMemo(() => {
    const all = brandConfig.templates
    if (showAllTemplates) return all
    const first = all.slice(0, TEMPLATE_PREVIEW_COUNT)
    if (first.some((t) => t.id === templateId)) return first
    const selected = all.find((t) => t.id === templateId)
    return selected ? [...first.slice(0, -1), selected] : first
  }, [showAllTemplates, templateId])

  /** Apply a prebuilt template: layout + look settings. Texts and photo are kept. */
  const applyTemplate = (id) => {
    const t = brandConfig.templates.find((x) => x.id === id)
    if (!t) return
    const setters = {
      layout: setLayout,
      posterStyle: setPosterStyle,
      logoColor: setLogoColor,
      topFade: setTopFade,
      posterTheme: setPosterThemeKey,
      font: setFontKey,
      overlayOpacity: setOverlayOpacity,
      align: setAlign,
      aspect: setAspect,
      textColor: setTextColor,
    }
    for (const [k, v] of Object.entries(t.settings)) setters[k]?.(v)
    setTemplateId(id)
    if (t.settings.layout === 'poster' && aspect === 'portrait' && !t.settings.aspect) setAspect('classic')
  }

  /** Read a user file into { img, url, name }. */
  const readImageFile = useCallback(async (file) => {
    if (!file) return null
    if (!ACCEPTED.includes(file.type)) {
      setError('Please choose a PNG, JPG, WEBP or SVG image.')
      return null
    }
    const url = URL.createObjectURL(file)
    try {
      const img = await loadImage(url)
      setError('')
      return { img, url, name: file.name }
    } catch {
      URL.revokeObjectURL(url)
      setError('That image could not be read.')
      return null
    }
  }, [])

  const handleBgFile = async (file) => {
    const result = await readImageFile(file)
    if (result) {
      setBg(result)
      setPhotoPos(PHOTO_POS_DEFAULT)
    }
  }

  const handleLogoFile = async (file) => {
    const result = await readImageFile(file)
    if (!result) return
    setCustomLogo(result)
    // A logo without transparency almost always has a white box behind it → remove it by default.
    setCustomRemoveWhite(!hasTransparency(result.img))
    setCustomTint('original')
    setLogoSource('custom')
    setShowLogo(true)
  }

  const handlePartnerFile = async (file) => {
    const result = await readImageFile(file)
    if (partnerInputRef.current) partnerInputRef.current.value = ''
    if (!result) return
    setPartners((p) => [
      ...p,
      { id: nextPartnerId++, name: result.name, img: result.img, url: result.url, enabled: true, removeWhite: !hasTransparency(result.img) },
    ])
    setFooterOn(true)
  }

  const handleBadgeIconFile = async (file) => {
    const result = await readImageFile(file)
    if (badgeInputRef.current) badgeInputRef.current.value = ''
    if (result) setBadgeIcon({ ...result, removeWhite: !hasTransparency(result.img) })
  }

  const updatePartner = (id, patch) => setPartners((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const removePartner = (id) =>
    setPartners((p) => {
      const target = p.find((x) => x.id === id)
      if (target?.url) URL.revokeObjectURL(target.url)
      return p.filter((x) => x.id !== id)
    })

  /* ── Move / zoom the photo: drag on the preview, arrow keys, or sliders ── */
  const zoomPhoto = (delta) => setPhotoPos((p) => ({ ...p, zoom: Math.min(3, Math.max(1, +(p.zoom + delta).toFixed(2))) }))
  const nudgePhoto = (dx, dy) => setPhotoPos((p) => ({ ...p, x: clamp01(p.x + dx), y: clamp01(p.y + dy) }))
  const endPan = () => {
    panRef.current = null
    setPanning(false)
  }

  const photoPointer = {
    onPointerDown: (e) => {
      if (!bg || e.button > 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      panRef.current = { x: e.clientX, y: e.clientY }
      setPanning(true)
    },
    onPointerMove: (e) => {
      const last = panRef.current
      const canvas = canvasRef.current
      if (!last || !canvas || !bg) return
      const rect = canvas.getBoundingClientRect()
      const k = canvas.width / rect.width // screen px → canvas px
      const dx = (e.clientX - last.x) * k
      const dy = (e.clientY - last.y) * k
      panRef.current = { x: e.clientX, y: e.clientY }
      setPhotoPos((p) => {
        // Follow the pointer: canvas px → share of the hidden overflow
        const { sw, sh, scale } = coverCrop(bg.img, canvas.width, canvas.height, p)
        const ox = (bg.img.naturalWidth || bg.img.width) - sw
        const oy = (bg.img.naturalHeight || bg.img.height) - sh
        return {
          ...p,
          x: ox > 0.5 ? clamp01(p.x - dx / scale / ox) : p.x,
          y: oy > 0.5 ? clamp01(p.y - dy / scale / oy) : p.y,
        }
      })
    },
    onPointerUp: endPan,
    onPointerCancel: endPan,
    onKeyDown: (e) => {
      if (!bg) return
      const step = e.shiftKey ? 0.1 : 0.02
      const keys = {
        ArrowLeft: () => nudgePhoto(step, 0),
        ArrowRight: () => nudgePhoto(-step, 0),
        ArrowUp: () => nudgePhoto(0, step),
        ArrowDown: () => nudgePhoto(0, -step),
        '+': () => zoomPhoto(0.1),
        '=': () => zoomPhoto(0.1),
        '-': () => zoomPhoto(-0.1),
        0: () => setPhotoPos(PHOTO_POS_DEFAULT),
      }
      const fn = keys[e.key]
      if (fn) {
        e.preventDefault()
        fn()
      }
    },
  }

  /* Drag & drop (works on the dropzone and on the preview itself). */
  const dropHandlers = {
    onDragOver: (e) => {
      e.preventDefault()
      setDragging(true)
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false)
    },
    onDrop: (e) => {
      e.preventDefault()
      setDragging(false)
      handleBgFile(e.dataTransfer.files?.[0])
    },
  }

  const handleDownload = () => {
    if (canvasRef.current) downloadCanvasPNG(canvasRef.current, 'manara-quote')
  }

  const handleReset = () => {
    setTemplateId(D.template)
    setLayout(D.layout)
    setPosterStyle(D.posterStyle)
    setPosterThemeKey(D.posterTheme)
    setTextOpacity(1)
    setSectionOpacity(1)
    setAuthorNote(D.authorNote)
    setTagline(D.tagline)
    setTopFade(D.topFade)
    setBadgeOn(D.badgeOn)
    setBadgeStyle('auto')
    setBadgeLabel(D.badgeLabel)
    setBadgeValue(D.badgeValue)
    setCustomCategory(false)
    setBadgeIcon(null)
    setSupporterOn(D.supporterOn)
    setSupportLabel(D.supportLabel)
    setSupportWebsite(D.supportWebsite)
    setSupportName(D.supportName)
    setFooterText(D.footerText)
    setAspect(D.aspect)
    setBg(null)
    setPhotoPos(PHOTO_POS_DEFAULT)
    setOverlayOpacity(D.overlayOpacity)
    setOverlayColor(D.overlayColor)
    setQuote(D.quote)
    setAuthor(D.author)
    setFontKey(D.font)
    setFontSize(D.fontSize)
    setAlign(D.align)
    setTextColor(D.textColor)
    setDecoration(D.decoration)
    setTextShadow(D.textShadow)
    setShowQuote(true)
    setLogoSource(D.logoSource)
    setLogoVariant(D.logoVariant)
    setLogoColor(D.logoColor)
    setCustomLogo(null)
    setCustomRemoveWhite(false)
    setCustomTint('original')
    setShowLogo(true)
    setLogoPosition(D.logoPosition)
    setLogoScale(D.logoScale)
    setLogoOpacity(D.logoOpacity)
    setHeaderOn(D.headerOn)
    setHeadline(D.headline)
    setSubheadline(D.subheadline)
    setFooterOn(D.footerOn)
    setCredit(D.credit)
    setBandStyleKey(D.bandStyle)
    setFooterManaraLogo(D.footerManaraLogo)
    setPartners((p) => {
      p.forEach((x) => x.url && URL.revokeObjectURL(x.url))
      return p.filter((x) => x.builtin).map((x) => ({ ...x, enabled: true }))
    })
    setError('')
    if (bgInputRef.current) bgInputRef.current.value = ''
    if (logoInputRef.current) logoInputRef.current.value = ''
  }

  return (
    <div
      className="min-h-dvh bg-zinc-950 text-zinc-100 lg:grid lg:h-dvh lg:grid-cols-[400px_1fr] lg:overflow-hidden"
      style={{ '--brand-accent': '#86C06F' }}
    >
      {/* ─────────────── Preview (top on mobile, right column on desktop) ─────────────── */}
      <main className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur lg:static lg:order-2 lg:flex lg:h-dvh lg:flex-col lg:border-0 lg:bg-zinc-900/40">
        <div
          {...dropHandlers}
          className="relative flex h-[42dvh] items-center justify-center p-3 lg:h-auto lg:min-h-0 lg:flex-1 lg:p-10"
        >
          <canvas
            ref={canvasRef}
            width={preset.width}
            height={preset.height}
            {...(bg ? photoPointer : {})}
            tabIndex={bg ? 0 : undefined}
            aria-label={
              bg
                ? 'Live preview. Drag to move the photo; arrow keys move it (Shift for bigger steps), + and − zoom, 0 resets.'
                : 'Live preview of the quote image'
            }
            title={bg ? 'Drag to move the photo' : undefined}
            style={bg ? { touchAction: 'none', cursor: panning ? 'grabbing' : 'grab' } : undefined}
            className="checker h-auto max-h-full w-auto max-w-full select-none rounded-lg shadow-2xl shadow-black/60 ring-1 ring-white/10"
          />
          {bg && !panning && (
            <span className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-full bg-zinc-950/75 px-3 py-1 text-xs text-zinc-300 ring-1 ring-white/10 sm:flex lg:bottom-12">
              <Move size={13} /> Drag the photo to reposition
            </span>
          )}
          {dragging && (
            <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-2xl border-2 border-dashed border-brand-400 bg-zinc-950/70 text-sm font-medium lg:inset-10">
              Drop to set background
            </div>
          )}
        </div>

        {/* Action bar */}
        <div className="flex items-center gap-2 px-3 pb-3 lg:justify-center lg:px-10 lg:pb-8">
          <span className="hidden text-xs tabular-nums text-zinc-500 sm:inline lg:mr-auto">
            {preset.width} × {preset.height}px
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium text-zinc-300 ring-1 ring-zinc-700 transition hover:bg-zinc-800"
          >
            <RotateCcw size={16} /> Reset
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-400 px-5 text-sm font-semibold text-zinc-950 shadow-lg shadow-brand-500/20 transition hover:bg-brand-300 active:scale-[0.98] lg:flex-none"
          >
            <Download size={18} /> Download PNG
          </button>
        </div>

        {/* Mobile tabs */}
        <nav className="grid grid-cols-4 border-t border-zinc-800 lg:hidden" role="tablist">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`flex min-h-12 items-center justify-center gap-1.5 text-sm font-medium transition ${
                activeTab === id ? 'border-b-2 border-brand-400 text-zinc-100' : 'border-b-2 border-transparent text-zinc-500'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
      </main>

      {/* ─────────────── Controls (below on mobile, left column on desktop) ─────────────── */}
      <aside className="lg:order-1 lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-zinc-800">
        <header className="flex items-center gap-3 px-4 pt-4 lg:px-6 lg:pt-6">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 p-1.5">
            {manaraImgs?.icon?.white && <img src={manaraImgs.icon.white.src} alt="" className="max-h-full max-w-full" />}
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-semibold">{brandConfig.brandName}</h1>
            <p className="text-xs text-zinc-400">
              For the {organization.name} · supported by{' '}
              <a
                href={supporter.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-brand-300 underline-offset-2 hover:underline"
              >
                {supporter.name}
                <ExternalLink size={11} />
              </a>
            </p>
          </div>
        </header>

        {error && (
          <p role="alert" className="mx-4 mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/30 lg:mx-6">
            {error}
          </p>
        )}

        <div className="space-y-7 px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-6 lg:py-6">
          {/* ═════════════ PHOTO ═════════════ */}
          <Section title="Photo & Canvas" id="photo" activeTab={activeTab}>
            <Field label="Template">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Template">
                {visibleTemplates.map((t) => {
                  const active = t.id === templateId
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      title={t.hint}
                      onClick={() => applyTemplate(t.id)}
                      className={`overflow-hidden rounded-xl text-left text-xs transition ${
                        active ? 'ring-2 ring-brand-400' : 'ring-1 ring-zinc-700 hover:ring-zinc-500'
                      }`}
                    >
                      <TemplateThumb id={t.id} />
                      <span className={`block px-2 py-1.5 font-medium ${active ? 'bg-brand-400 text-zinc-950' : 'bg-zinc-900 text-zinc-300'}`}>
                        {t.label}
                      </span>
                    </button>
                  )
                })}
              </div>
              {brandConfig.templates.length > TEMPLATE_PREVIEW_COUNT && (
                <button
                  type="button"
                  aria-expanded={showAllTemplates}
                  onClick={() => setShowAllTemplates((v) => !v)}
                  className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-zinc-300 ring-1 ring-zinc-700 transition hover:bg-zinc-800"
                >
                  {showAllTemplates ? (
                    <>
                      <ChevronUp size={16} /> Show fewer
                    </>
                  ) : (
                    <>
                      <ChevronDown size={16} /> Show all {brandConfig.templates.length} templates
                    </>
                  )}
                </button>
              )}
            </Field>

            <Field label="Canvas size">
              <Segmented
                label="Canvas size"
                value={aspect}
                onChange={setAspect}
                cols={2}
                options={Object.entries(ASPECT_PRESETS).map(([value, p]) => ({
                  value,
                  label: `${p.label} ${p.ratio}`,
                  title: `${p.width}×${p.height}`,
                }))}
              />
            </Field>

            <Field label="Background photo">
              <div
                {...dropHandlers}
                role="button"
                tabIndex={0}
                onClick={() => bgInputRef.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && bgInputRef.current?.click()}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed p-4 transition ${
                  dragging ? 'border-brand-400 bg-brand-400/5' : 'border-zinc-700 hover:border-zinc-500'
                }`}
              >
                {bg ? (
                  <img src={bg.url} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400">
                    <ImagePlus size={20} />
                  </div>
                )}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium text-zinc-200">{bg ? bg.name : 'Upload or drop a photo'}</p>
                  <p className="text-xs text-zinc-500">{bg ? 'Tap to replace' : 'PNG, JPG or WEBP · Manara green by default'}</p>
                </div>
                {bg && (
                  <button
                    type="button"
                    title="Remove photo"
                    aria-label="Remove photo"
                    onClick={(e) => {
                      e.stopPropagation()
                      setBg(null)
                      if (bgInputRef.current) bgInputRef.current.value = ''
                    }}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <input
                ref={bgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleBgFile(e.target.files?.[0])}
              />
            </Field>

            {bg && (
              <div className="space-y-4 rounded-xl bg-zinc-900/60 p-3 ring-1 ring-zinc-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-zinc-300">Photo position</p>
                    <p className="text-xs text-zinc-500">Drag the photo in the preview, or use these</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoPos(PHOTO_POS_DEFAULT)}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 ring-1 ring-zinc-700 hover:bg-zinc-800"
                  >
                    <RotateCcw size={13} /> Centre
                  </button>
                </div>
                <Field label="Zoom" value={`${Math.round(photoPos.zoom * 100)}%`}>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Zoom out"
                      onClick={() => zoomPhoto(-0.1)}
                      className="rounded-lg p-1.5 text-zinc-400 ring-1 ring-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <ZoomOut size={15} />
                    </button>
                    <Slider label="Photo zoom" value={photoPos.zoom} min={1} max={3} step={0.01} onChange={(v) => setPhotoPos((p) => ({ ...p, zoom: v }))} />
                    <button
                      type="button"
                      aria-label="Zoom in"
                      onClick={() => zoomPhoto(0.1)}
                      className="rounded-lg p-1.5 text-zinc-400 ring-1 ring-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <ZoomIn size={15} />
                    </button>
                  </div>
                </Field>
                <Field label="Left ↔ Right" value={`${Math.round(photoPos.x * 100)}%`}>
                  <Slider label="Photo horizontal position" value={photoPos.x} min={0} max={1} step={0.01} onChange={(v) => setPhotoPos((p) => ({ ...p, x: v }))} />
                </Field>
                <Field label="Top ↕ Bottom" value={`${Math.round(photoPos.y * 100)}%`}>
                  <Slider label="Photo vertical position" value={photoPos.y} min={0} max={1} step={0.01} onChange={(v) => setPhotoPos((p) => ({ ...p, y: v }))} />
                </Field>
                <p className="text-xs leading-relaxed text-zinc-500">
                  The photo can only move in a direction where it is bigger than its frame. Zoom in to get more room.
                </p>
              </div>
            )}

            <Field label="Overlay darkness" value={`${Math.round(overlayOpacity * 100)}%`}>
              <Slider label="Overlay darkness" value={overlayOpacity} min={0} max={0.85} step={0.01} onChange={setOverlayOpacity} />
            </Field>

            <Field label="Overlay tint">
              <SwatchRow label="Overlay tint" colors={brandConfig.overlayTints} value={overlayColor} onChange={setOverlayColor} />
            </Field>
          </Section>

          {/* ═════════════ QUOTE ═════════════ */}
          <Section title="Quote & Typography" id="quote" activeTab={activeTab}>
            <Toggle
              label="Show quote"
              hint={showQuote ? 'Quote and author appear on the image' : 'Hidden — image shows photo, logo and extras only'}
              checked={showQuote}
              onChange={setShowQuote}
            />

            <Field label="Quote">
              <textarea
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                rows={4}
                placeholder="Type your quote… (press Enter for a manual line break)"
                className={`${inputClass} resize-y`}
              />
            </Field>

            <Field label="Author / attribution">
              <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="— Name, Title" className={inputClass} />
            </Field>

            {isPoster && (
              <Field label="Text after the author">
                <input
                  type="text"
                  value={authorNote}
                  onChange={(e) => setAuthorNote(e.target.value)}
                  placeholder="e.g. Curious Minds Learning Initiative"
                  className={inputClass}
                />
              </Field>
            )}

            <Field label="Font style">
              <Segmented
                label="Font style"
                value={fontKey}
                onChange={setFontKey}
                cols={3}
                options={Object.entries(brandConfig.fonts).map(([value, f]) => ({
                  value,
                  label: f.label,
                  fontStyle: { fontFamily: `"${f.quote.family}"`, fontWeight: f.quote.weight, fontStyle: f.quote.style },
                }))}
              />
            </Field>

            <Field label="Font size" value={`${fontSize}px`}>
              <Slider label="Font size" value={fontSize} min={28} max={150} onChange={setFontSize} />
            </Field>

            <div className={`${isPoster ? 'hidden' : 'grid'} grid-cols-2 gap-4`}>
              <Field label="Alignment">
                <Segmented
                  label="Text alignment"
                  value={align}
                  onChange={setAlign}
                  options={[
                    { value: 'left', icon: AlignLeft, title: 'Left' },
                    { value: 'center', icon: AlignCenter, title: 'Center' },
                    { value: 'right', icon: AlignRight, title: 'Right' },
                  ]}
                />
              </Field>
              <Field label="Accent">
                <Segmented
                  label="Decoration"
                  value={decoration}
                  onChange={setDecoration}
                  options={[
                    { value: 'none', label: 'None' },
                    { value: 'bar', label: 'Bar' },
                    { value: 'icon', icon: QuoteIcon, title: 'Quote mark' },
                  ]}
                />
              </Field>
            </div>

            <Field label="Text colour">
              <SwatchRow label="Text colour" colors={brandConfig.textColors} value={textColor} onChange={setTextColor} />
            </Field>

            <Field label="Text opacity" value={`${Math.round(textOpacity * 100)}%`}>
              <Slider label="Text opacity" value={textOpacity} min={0.2} max={1} step={0.01} onChange={setTextOpacity} />
            </Field>

            <Toggle label="Soft text shadow" checked={textShadow} onChange={setTextShadow} />
          </Section>

          {/* ═════════════ LOGO ═════════════ */}
          <Section title="Logo" id="logo" activeTab={activeTab}>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <Segmented
                  label="Logo source"
                  value={logoSource}
                  onChange={(v) => (v === 'custom' && !customLogo ? logoInputRef.current?.click() : setLogoSource(v))}
                  options={[
                    { value: 'manara', label: 'Manara logo' },
                    { value: 'custom', label: customLogo ? 'Uploaded logo' : 'Upload logo…', icon: customLogo ? null : Upload },
                  ]}
                />
              </div>
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs text-zinc-400">
                Show
                <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} className="size-5" />
              </label>
            </div>

            {logoSource === 'manara' || !customLogo ? (
              <>
                <Field label="Version">
                  <Segmented
                    label="Logo version"
                    value={logoVariant}
                    onChange={setLogoVariant}
                    options={[
                      { value: 'full', label: 'Full logo' },
                      { value: 'icon', label: 'Symbol only' },
                    ]}
                  />
                </Field>
                <Field label="Colour">
                  <LogoColorPicker images={manaraImgs?.[logoVariant]} value={logoColor} onChange={setLogoColor} />
                </Field>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 rounded-xl bg-zinc-900 p-3 ring-1 ring-zinc-800">
                  <div className="checker flex h-12 w-20 shrink-0 items-center justify-center rounded-lg p-1.5">
                    {customPreview && <img src={customPreview} alt="Uploaded logo" className="max-h-full max-w-full object-contain" />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-medium text-zinc-200">{customLogo.name}</p>
                    <p className="text-xs text-zinc-500">Uploaded for this image only</p>
                  </div>
                  <button
                    type="button"
                    title="Replace logo"
                    aria-label="Replace logo"
                    onClick={() => logoInputRef.current?.click()}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <Upload size={16} />
                  </button>
                  <button
                    type="button"
                    title="Remove uploaded logo"
                    aria-label="Remove uploaded logo"
                    onClick={() => {
                      setCustomLogo(null)
                      setLogoSource('manara')
                      if (logoInputRef.current) logoInputRef.current.value = ''
                    }}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <Toggle
                  label="Make background transparent"
                  hint="Removes a white background from JPGs / non-transparent PNGs"
                  checked={customRemoveWhite}
                  onChange={setCustomRemoveWhite}
                />
                <Field label="Colour">
                  <Segmented
                    label="Uploaded logo colour"
                    value={customTint}
                    onChange={setCustomTint}
                    options={[
                      { value: 'original', label: 'Original' },
                      ...brandConfig.logoColors.map((c) => ({ value: c.value, label: c.label, swatch: c.color })),
                    ]}
                  />
                </Field>
              </>
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => handleLogoFile(e.target.files?.[0])}
            />

            {isPoster ? (
              <Field label="Tagline under logo (optional)">
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Education & Development"
                  className={inputClass}
                />
              </Field>
            ) : (
              <Field label="Position">
                <Segmented label="Logo position" value={logoPosition} onChange={setLogoPosition} cols={3} options={LOGO_POSITIONS} />
              </Field>
            )}

            <Field label="Size" value={`${Math.round(logoScale * 100)}%`}>
              <Slider label="Logo size" value={logoScale} min={0.08} max={0.6} step={0.01} onChange={setLogoScale} />
            </Field>

            <Field label="Opacity" value={`${Math.round(logoOpacity * 100)}%`}>
              <Slider label="Logo opacity" value={logoOpacity} min={0.1} max={1} step={0.01} onChange={setLogoOpacity} />
            </Field>
          </Section>

          {/* ═════════════ EXTRAS ═════════════ */}
          <Section title="Add to image" id="extras" activeTab={activeTab}>
            {isPoster ? (
              <>
                <Field label="Colour theme">
                  <Segmented
                    label="Poster colour theme"
                    value={posterThemeKey}
                    onChange={(key) => {
                      // Start the custom colours from whatever is showing now
                      if (key === 'custom' && posterThemeKey !== 'custom') {
                        setCustomBand(posterTheme.band)
                        setCustomAccent(posterTheme.accent)
                      }
                      setPosterThemeKey(key)
                    }}
                    cols={2}
                    options={[
                      ...Object.entries(brandConfig.posterThemes).map(([value, t]) => ({ value, label: t.label, swatch: t.band })),
                      { value: 'custom', label: 'Custom', swatch: 'conic-gradient(#f43f5e, #f59e0b, #84cc16, #06b6d4, #8b5cf6, #f43f5e)' },
                    ]}
                  />
                </Field>

                {posterThemeKey === 'custom' && (
                  <div className="grid grid-cols-2 gap-3">
                    <ColorInput label="Background" value={customBand} onChange={setCustomBand} />
                    <ColorInput label="Accent" value={customAccent} onChange={setCustomAccent} />
                  </div>
                )}

                <Field label="Section opacity" value={`${Math.round(sectionOpacity * 100)}%`}>
                  <Slider label="Section opacity" value={sectionOpacity} min={0} max={1} step={0.01} onChange={setSectionOpacity} />
                </Field>

                <Toggle label="Fade behind logo" hint="Keeps the logo readable on busy photos" checked={topFade} onChange={setTopFade} />

                <div className="space-y-3 rounded-xl bg-zinc-900/60 p-3 ring-1 ring-zinc-800">
                  <Toggle label="Category badge (top right)" checked={badgeOn} onChange={setBadgeOn} />
                  {badgeOn && (
                    <>
                      <BadgeStylePicker value={badgeStyle} onChange={setBadgeStyle} poster={poster} />
                      <input type="text" value={badgeLabel} onChange={(e) => setBadgeLabel(e.target.value)} placeholder="PROJECT CATEGORY:" className={inputClass} />
                      <select
                        aria-label="Project category"
                        value={categorySelectValue}
                        onChange={(e) => chooseCategory(e.target.value)}
                        className={`${inputClass} cursor-pointer`}
                      >
                        {brandConfig.categories.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.value}
                          </option>
                        ))}
                        <option value={CUSTOM}>Other (type your own)…</option>
                      </select>
                      {categorySelectValue === CUSTOM && (
                        <input
                          type="text"
                          autoFocus
                          value={badgeValue}
                          onChange={(e) => setBadgeValue(e.target.value)}
                          placeholder="Type a category, e.g. GIRLS IN SCIENCE"
                          className={inputClass}
                        />
                      )}
                      <div className="flex items-center gap-3">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white p-2 ring-2 ring-amber-400">
                          {badgeIconPreview && <img src={badgeIconPreview} alt="" className="max-h-full max-w-full object-contain" />}
                        </div>
                        <div className="min-w-0 flex-1 text-xs text-zinc-400">
                          <p className="truncate font-medium text-zinc-200">{badgeIcon ? badgeIcon.name : 'Manara symbol'}</p>
                          {badgeIcon && (
                            <label className="mt-0.5 flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={badgeIcon.removeWhite}
                                onChange={(e) => setBadgeIcon((b) => ({ ...b, removeWhite: e.target.checked }))}
                                className="size-3.5"
                              />
                              Transparent background
                            </label>
                          )}
                        </div>
                        <button
                          type="button"
                          title="Upload badge icon"
                          aria-label="Upload badge icon"
                          onClick={() => badgeInputRef.current?.click()}
                          className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                        >
                          <Upload size={16} />
                        </button>
                        {badgeIcon && (
                          <button
                            type="button"
                            title="Use Manara symbol"
                            aria-label="Use Manara symbol"
                            onClick={() => setBadgeIcon(null)}
                            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          >
                            <RotateCcw size={16} />
                          </button>
                        )}
                        <input
                          ref={badgeInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="hidden"
                          onChange={(e) => handleBadgeIconFile(e.target.files?.[0])}
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-3 rounded-xl bg-zinc-900/60 p-3 ring-1 ring-zinc-800">
                  <Toggle label="Supported by (bottom right)" hint={`${supporter.name} logo and details`} checked={supporterOn} onChange={setSupporterOn} />
                  {supporterOn && (
                    <>
                      <input type="text" value={supportLabel} onChange={(e) => setSupportLabel(e.target.value)} placeholder="SUPPORTED BY" className={inputClass} />
                      <input type="text" value={supportWebsite} onChange={(e) => setSupportWebsite(e.target.value)} placeholder="website.org" className={inputClass} />
                      <textarea
                        value={supportName}
                        onChange={(e) => setSupportName(e.target.value)}
                        rows={2}
                        placeholder="Name next to the logo (Enter = new line)"
                        className={`${inputClass} resize-y`}
                      />
                    </>
                  )}
                </div>

                <Field label="Footer line">
                  <input
                    type="text"
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="Manara Foundation • Program • Place"
                    className={inputClass}
                  />
                </Field>
              </>
            ) : (
            <>
            <Field label="Band style">
              <Segmented
                label="Band style"
                value={bandStyleKey}
                onChange={setBandStyleKey}
                options={Object.entries(brandConfig.bandStyles).map(([value, s]) => ({ value, label: s.label }))}
              />
            </Field>

            <Field label="Band opacity" value={`${Math.round(sectionOpacity * 100)}%`}>
              <Slider label="Band opacity" value={sectionOpacity} min={0} max={1} step={0.01} onChange={setSectionOpacity} />
            </Field>

            <div className="space-y-3 rounded-xl bg-zinc-900/60 p-3 ring-1 ring-zinc-800">
              <Toggle label="Headline band (top)" hint="Title and subtitle across the top" checked={headerOn} onChange={setHeaderOn} />
              {headerOn && (
                <>
                  <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline" className={inputClass} />
                  <input
                    type="text"
                    value={subheadline}
                    onChange={(e) => setSubheadline(e.target.value)}
                    placeholder="Subtitle (optional)"
                    className={inputClass}
                  />
                </>
              )}
            </div>

            <div className="space-y-3 rounded-xl bg-zinc-900/60 p-3 ring-1 ring-zinc-800">
              <Toggle label="Supporter band (bottom)" hint="Credit line and partner logos" checked={footerOn} onChange={setFooterOn} />
              {footerOn && (
                <>
                  <textarea
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    rows={2}
                    placeholder="Credit line (optional), e.g. Supported by …"
                    className={`${inputClass} resize-y`}
                  />

                  <Toggle label="Manara logo in band" checked={footerManaraLogo} onChange={setFooterManaraLogo} />

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-zinc-300">Partner logos</p>
                    {partnerDrawables.map((p) => (
                      <div key={p.id} className="flex items-center gap-3 rounded-lg bg-zinc-900 p-2 ring-1 ring-zinc-800">
                        <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md bg-zinc-100 p-1">
                          <img src={p.preview} alt="" className="max-h-full max-w-full object-contain" />
                        </div>
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="truncate font-medium text-zinc-200">{p.name}</p>
                          {!p.builtin && (
                            <label className="mt-0.5 flex cursor-pointer items-center gap-1.5 text-zinc-500">
                              <input
                                type="checkbox"
                                checked={p.removeWhite}
                                onChange={(e) => updatePartner(p.id, { removeWhite: e.target.checked })}
                                className="size-3.5"
                              />
                              Transparent background
                            </label>
                          )}
                        </div>
                        <input
                          type="checkbox"
                          title="Show in image"
                          aria-label={`Show ${p.name}`}
                          checked={p.enabled}
                          onChange={(e) => updatePartner(p.id, { enabled: e.target.checked })}
                          className="size-5"
                        />
                        {!p.builtin && (
                          <button
                            type="button"
                            title="Remove"
                            aria-label={`Remove ${p.name}`}
                            onClick={() => removePartner(p.id)}
                            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => partnerInputRef.current?.click()}
                      className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-zinc-300 border border-dashed border-zinc-700 transition hover:bg-zinc-800"
                    >
                      <Plus size={16} /> Add partner logo
                    </button>
                    <input
                      ref={partnerInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => handlePartnerFile(e.target.files?.[0])}
                    />
                  </div>
                </>
              )}
            </div>
            </>
            )}
          </Section>

          <p className="text-xs leading-relaxed text-zinc-600">
            Everything runs locally in your browser — images never leave your device. A {organization.name} tool, supported by{' '}
            <a href={supporter.url} target="_blank" rel="noopener noreferrer" className="text-zinc-400 hover:underline">
              {supporter.name}
            </a>
            .
          </p>
        </div>
      </aside>
    </div>
  )
}
