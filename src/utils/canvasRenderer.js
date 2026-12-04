/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  CANVAS RENDERER
 *  Pure, framework-free helpers that paint the final image onto an HTML5
 *  <canvas> at full export resolution. No React, no external libraries.
 *
 *  All sizes are computed relative to the canvas "short edge" (min(w, h)),
 *  so a design looks proportionally identical on 1080×1080, 1080×1350 and
 *  1920×1080 outputs.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const BASE_EDGE = 1080 // font sizes in the UI are expressed for a 1080px short edge
const FALLBACK_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'
const FALLBACK_SERIF = 'Georgia, "Times New Roman", serif'

/* ───────────────────────────── Asset helpers ───────────────────────────── */

/** Load any image URL (object URL, data URI, same-origin path) into an <img>. */
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Could not load image: ${String(src).slice(0, 80)}`))
    img.src = src
  })
}

/** True if the image has any (semi-)transparent pixels — sampled on a small copy. */
export function hasTransparency(img) {
  try {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(img, 0, 0, 64, 64)
    const d = x.getImageData(0, 0, 64, 64).data
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true
    return false
  } catch {
    return true // can't inspect (e.g. tainted SVG) → assume it's fine
  }
}

/**
 * Return a drawable logo with an optional white background removed
 * ("colour to alpha" against white, so anti-aliased edges stay smooth) and an
 * optional solid recolour. Returns the original image when nothing changes.
 */
export function prepareLogo(img, { removeWhite = false, tint = null } = {}) {
  if (!removeWhite && !tint) return img
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  const k = Math.min(1, 1600 / Math.max(iw, ih))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(iw * k))
  c.height = Math.max(1, Math.round(ih * k))
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(img, 0, 0, c.width, c.height)
  let data
  try {
    data = x.getImageData(0, 0, c.width, c.height)
  } catch {
    return img
  }
  const p = data.data
  const t = tint ? hexToRgb(tint) : null
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i]
    let g = p[i + 1]
    let b = p[i + 2]
    let a = p[i + 3]
    if (removeWhite) {
      const aw = Math.max(255 - r, 255 - g, 255 - b) / 255
      if (aw < 0.04) {
        p[i + 3] = 0
        continue
      }
      r = 255 - (255 - r) / aw
      g = 255 - (255 - g) / aw
      b = 255 - (255 - b) / aw
      a *= aw
    }
    if (t) [r, g, b] = t
    p[i] = r
    p[i + 1] = g
    p[i + 2] = b
    p[i + 3] = a
  }
  x.putImageData(data, 0, 0)
  return c
}

/** Build a CSS/canvas font shorthand string with sensible fallbacks. */
export function fontString({ family, weight = 400, style = 'normal' }, sizePx) {
  const fallback = /serif|playfair|georgia|times|lora|cormorant|garamond/i.test(family) && !/sans/i.test(family) ? FALLBACK_SERIF : FALLBACK_SANS
  return `${style} ${weight} ${Math.round(sizePx)}px "${family}", ${fallback}`
}

/**
 * Make sure web fonts are actually downloaded before painting — otherwise
 * canvas silently draws with the fallback font. Resolves even on failure.
 */
export async function ensureFontsLoaded(fontSpecs) {
  if (!document.fonts?.load) return
  try {
    await Promise.all(fontSpecs.map((spec) => document.fonts.load(fontString(spec, 48), 'AaQq“”—')))
  } catch {
    /* offline / blocked: fall back to system fonts */
  }
}

/* ─────────────────────────── Background layers ─────────────────────────── */

/**
 * Source crop for drawing an image like CSS `object-fit: cover` into w × h.
 * `pos` = { x, y, zoom }: x / y in 0…1 pick which part of the overflow is
 * shown (0.5 = centred), zoom ≥ 1 enlarges the photo.
 */
export function coverCrop(img, w, h, pos) {
  const iw = img.naturalWidth || img.width
  const ih = img.naturalHeight || img.height
  const zoom = Math.max(1, pos?.zoom ?? 1)
  const scale = Math.max(w / iw, h / ih) * zoom
  const sw = w / scale // source rect size that maps onto the target
  const sh = h / scale
  const fx = Math.min(1, Math.max(0, pos?.x ?? 0.5))
  const fy = Math.min(1, Math.max(0, pos?.y ?? 0.5))
  return { sx: (iw - sw) * fx, sy: (ih - sh) * fy, sw, sh, scale }
}

/** Draw an image cover-fitted to w × h, positioned/zoomed by `pos` (see coverCrop). */
export function drawImageCover(ctx, img, w, h, pos) {
  const { sx, sy, sw, sh } = coverCrop(img, w, h, pos)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
}

/** Default brand background: diagonal gradient plus a soft accent glow. */
export function drawBrandGradient(ctx, w, h, colors) {
  const lin = ctx.createLinearGradient(0, 0, w, h)
  lin.addColorStop(0, colors.primary)
  lin.addColorStop(1, colors.secondary)
  ctx.fillStyle = lin
  ctx.fillRect(0, 0, w, h)

  const r = Math.max(w, h) * 0.75
  const glow = ctx.createRadialGradient(w * 0.85, h * 0.1, 0, w * 0.85, h * 0.1, r)
  glow.addColorStop(0, hexToRgba(colors.accent, 0.35))
  glow.addColorStop(1, hexToRgba(colors.accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
}

/** Flat tinted readability overlay (0 – 0.85 opacity). */
export function drawOverlay(ctx, w, h, color, opacity) {
  if (opacity <= 0) return
  ctx.save()
  ctx.globalAlpha = Math.min(Math.max(opacity, 0), 1)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/* ─────────────────────────────── Text layout ───────────────────────────── */

/**
 * Word-wrap text to `maxWidth`, honouring manual "\n" line breaks.
 * Blank lines are preserved; words wider than the line are broken by character.
 * Uses whatever font is currently set on `ctx`.
 */
export function wrapText(ctx, text, maxWidth) {
  const lines = []
  for (const paragraph of String(text).split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      // Word alone is too long → hard-break it into chunks that fit.
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = ''
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk)
            chunk = ch
          } else chunk += ch
        }
        line = chunk
      } else {
        line = word
      }
    }
    lines.push(line)
  }
  return lines
}

/** Set letter-spacing where supported (Chrome 99+, Safari 17+, Firefox 115+). */
function setLetterSpacing(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`
}

/**
 * Lay out the quote block (decoration + quote + author) and shrink the font
 * until it fits inside the available box. Returns measurements only —
 * painting happens in drawQuoteBlock().
 */
function layoutQuote(ctx, opts, box, unit) {
  const { quote, author, font, fontSize, decoration, quoteMarkFont } = opts
  const text = font.quote.uppercase ? quote.toUpperCase() : quote
  let size = fontSize * unit
  const minSize = 18 * unit

  for (let i = 0; i < 40; i++) {
    ctx.font = fontString(font.quote, size)
    setLetterSpacing(ctx, font.quote.uppercase ? size * 0.01 : 0)
    const lines = text.trim() ? wrapText(ctx, text, box.width) : []
    const lineHeight = size * font.quote.lineHeight
    const quoteH = lines.length * lineHeight

    const authorSize = Math.max(size * 0.4, 22 * unit)
    const authorGap = author.trim() ? size * 0.75 : 0
    const authorH = author.trim() ? authorSize * 1.2 : 0

    // Decoration sizing
    let decoH = 0
    let decoGap = 0
    let markSize = 0
    let markAscent = 0
    if (decoration === 'icon') {
      markSize = Math.max(size * 2.2, 90 * unit)
      ctx.font = fontString(quoteMarkFont, markSize)
      const m = ctx.measureText('“')
      markAscent = m.actualBoundingBoxAscent || markSize * 0.7
      decoH = markAscent + (m.actualBoundingBoxDescent || 0)
      if (decoH <= 0) decoH = markSize * 0.45
      decoGap = size * 0.35
    } else if (decoration === 'bar') {
      decoH = Math.max(8 * unit, size * 0.09)
      decoGap = size * 0.7
    }

    const total = decoH + decoGap + quoteH + authorGap + authorH
    if (total <= box.height || size <= minSize) {
      return { text, lines, size, lineHeight, authorSize, authorGap, authorH, decoH, decoGap, markSize, markAscent, total }
    }
    size *= 0.94 // auto-shrink to fit
  }
  return null
}

/** Paint the quote block centred vertically in `box`. */
export function drawQuoteBlock(ctx, opts, box, unit) {
  const L = layoutQuote(ctx, opts, box, unit)
  if (!L) return
  const { align, textColor, accentColor, textShadow, font, author, decoration, quoteMarkFont } = opts

  const anchorX = align === 'left' ? box.x : align === 'right' ? box.x + box.width : box.x + box.width / 2
  let y = box.y + (box.height - L.total) / 2
  const textAlpha = opts.textOpacity ?? 1

  ctx.save()
  ctx.globalAlpha = textAlpha
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'

  if (textShadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 18 * unit
    ctx.shadowOffsetY = 3 * unit
  }

  // 1) Decoration — accent bar or oversized opening quote mark
  if (decoration === 'bar') {
    const barW = Math.max(70 * unit, L.size * 1.3)
    const barX = align === 'left' ? anchorX : align === 'right' ? anchorX - barW : anchorX - barW / 2
    ctx.fillStyle = accentColor
    roundRect(ctx, barX, y, barW, L.decoH, L.decoH / 2)
    ctx.fill()
  } else if (decoration === 'icon') {
    ctx.font = fontString(quoteMarkFont, L.markSize)
    setLetterSpacing(ctx, 0)
    ctx.fillStyle = accentColor
    ctx.fillText('“', anchorX, y + L.markAscent)
  }
  y += L.decoH + L.decoGap

  // 2) Quote lines (baseline sits ~80% down each line box)
  ctx.font = fontString(font.quote, L.size)
  setLetterSpacing(ctx, font.quote.uppercase ? L.size * 0.01 : 0)
  ctx.fillStyle = textColor
  L.lines.forEach((line, i) => {
    const baseline = y + i * L.lineHeight + L.lineHeight * 0.5 + L.size * 0.35
    ctx.fillText(line, anchorX, baseline)
  })
  y += L.lines.length * L.lineHeight

  // 3) Author / attribution — smaller, spaced, slightly softened
  if (author.trim()) {
    y += L.authorGap
    ctx.font = fontString(font.author, L.authorSize)
    setLetterSpacing(ctx, L.authorSize * 0.04)
    ctx.globalAlpha = 0.88 * textAlpha
    ctx.fillStyle = textColor
    // Author can also wrap if very long
    const authorLines = wrapText(ctx, author.trim(), box.width)
    authorLines.forEach((line, i) => {
      ctx.fillText(line, anchorX, y + L.authorSize * 0.95 + i * L.authorSize * 1.25)
    })
  }
  ctx.restore()
  setLetterSpacing(ctx, 0)
}

/* ────────────────────────────────── Logo ───────────────────────────────── */

/**
 * Compute the logo rectangle for a given position. Width is a fraction of the
 * canvas short edge; height follows the logo's natural aspect ratio, capped so
 * very tall logos never dominate the frame.
 */
export function getLogoRect(img, w, h, { position, scale }, pad, frame = { top: 0, bottom: h, padTop: pad, padBottom: pad }) {
  const edge = Math.min(w, h)
  const iw = img.naturalWidth || img.width || 1
  const ih = img.naturalHeight || img.height || 1
  let lw = edge * scale
  let lh = lw * (ih / iw)
  const maxH = edge * 0.22
  if (lh > maxH) {
    lh = maxH
    lw = lh * (iw / ih)
  }
  const x = position.endsWith('left') ? pad : position.endsWith('right') ? w - pad - lw : (w - lw) / 2
  const y = position.startsWith('top') ? frame.top + frame.padTop : frame.bottom - frame.padBottom - lh
  return { x, y, width: lw, height: lh }
}

/* ──────────────────────────── Header / footer bands ────────────────────── */

const imgSize = (img) => ({ w: img.naturalWidth || img.width || 1, h: img.naturalHeight || img.height || 1 })

/**
 * Top band with a headline + optional sub-headline.
 * Returns the band height; paints only when `paint` is true.
 */
function headerBand(ctx, s, w, unit, pad, paint) {
  const { headline = '', subheadline = '' } = s.header
  const st = s.bandStyle
  const F = s.bandFonts
  const maxW = w - pad * 2
  const titleSize = 64 * unit
  const subSize = 34 * unit
  const padV = pad * 0.5

  ctx.save()
  ctx.font = fontString(F.title, titleSize)
  const titleLines = headline.trim() ? wrapText(ctx, headline.trim(), maxW) : []
  ctx.font = fontString(F.subtitle, subSize)
  const subLines = subheadline.trim() ? wrapText(ctx, subheadline.trim(), maxW) : []
  ctx.restore()
  if (!titleLines.length && !subLines.length) return 0

  const titleLH = titleSize * 1.18
  const subLH = subSize * 1.35
  const gap = titleLines.length && subLines.length ? subSize * 0.35 : 0
  const height = padV * 2 + titleLines.length * titleLH + gap + subLines.length * subLH
  if (!paint) return height

  ctx.save()
  if (st.bg) {
    ctx.fillStyle = st.bg
    ctx.globalAlpha = s.sectionOpacity ?? 1
    ctx.fillRect(0, 0, w, height)
    ctx.globalAlpha = 1
  }
  if (st.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 14 * unit
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let y = padV
  ctx.font = fontString(F.title, titleSize)
  ctx.fillStyle = st.title
  for (const line of titleLines) {
    ctx.fillText(line, w / 2, y + titleLH / 2)
    y += titleLH
  }
  y += gap
  ctx.font = fontString(F.subtitle, subSize)
  ctx.fillStyle = st.text
  for (const line of subLines) {
    ctx.fillText(line, w / 2, y + subLH / 2)
    y += subLH
  }
  ctx.restore()
  return height
}

/**
 * Bottom band with a credit line and a centred row of partner logos.
 * Returns the band height; paints only when `paint` is true.
 */
function footerBand(ctx, s, w, h, unit, pad, paint) {
  const { credit = '', logos = [] } = s.footer
  const st = s.bandStyle
  const edge = Math.min(w, h)
  const maxW = w - pad * 2
  const creditSize = 24 * unit
  const padV = pad * 0.4

  ctx.save()
  ctx.font = fontString(s.bandFonts.credit, creditSize)
  const creditLines = credit.trim() ? wrapText(ctx, credit.trim(), maxW) : []
  ctx.restore()
  if (!creditLines.length && !logos.length) return 0

  const creditLH = creditSize * 1.35
  const logoH = logos.length ? edge * 0.13 : 0
  const gap = creditLines.length && logos.length ? creditSize * 0.6 : 0
  const height = padV * 2 + creditLines.length * creditLH + gap + logoH
  if (!paint) return height

  const top = h - height
  ctx.save()
  if (st.bg) {
    ctx.fillStyle = st.bg
    ctx.globalAlpha = s.sectionOpacity ?? 1
    ctx.fillRect(0, top, w, height)
    ctx.globalAlpha = 1
  }
  if (st.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 12 * unit
  }
  let y = top + padV
  ctx.font = fontString(s.bandFonts.credit, creditSize)
  setLetterSpacing(ctx, creditSize * 0.02)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = st.text
  for (const line of creditLines) {
    ctx.fillText(line, w / 2, y + creditLH / 2)
    y += creditLH
  }
  setLetterSpacing(ctx, 0)
  y += gap

  if (logos.length) {
    // Each logo gets the same height; shrink the row if it would overflow.
    const spacing = logoH * 0.45
    let widths = logos.map((img) => {
      const { w: iw, h: ih } = imgSize(img)
      return logoH * (iw / ih)
    })
    let total = widths.reduce((a, b) => a + b, 0) + spacing * (logos.length - 1)
    let k = 1
    if (total > maxW) {
      k = maxW / total
      widths = widths.map((v) => v * k)
      total = maxW
    }
    const rowH = logoH * k
    let x = (w - total) / 2
    const rowY = y + (logoH - rowH) / 2
    ctx.shadowColor = 'transparent'
    ctx.imageSmoothingQuality = 'high'
    logos.forEach((img, i) => {
      ctx.drawImage(img, x, rowY, widths[i], rowH)
      x += widths[i] + spacing * k
    })
  }
  ctx.restore()
  return height
}

export function drawLogo(ctx, img, rect, opacity) {
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height)
  ctx.restore()
}

/* ─────────────────────────────── Main render ───────────────────────────── */

/**
 * Render the complete composition.
 *
 * @param {HTMLCanvasElement} canvas  Will be resized to width × height.
 * @param {object} s  Render state:
 *   width, height, bgImage, colors, overlayColor, overlayOpacity,
 *   logoImage, logoPosition, logoScale, logoOpacity,
 *   quote, author, font, quoteMarkFont, fontSize, align, textColor,
 *   accentColor, decoration, textShadow
 */
export function renderComposition(canvas, s) {
  const { width: w, height: h } = s
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const ctx = canvas.getContext('2d')
  const unit = Math.min(w, h) / BASE_EDGE
  const pad = Math.min(w, h) * 0.075 // safe padding from every edge

  ctx.clearRect(0, 0, w, h)

  // Background → overlay
  if (s.bgImage) drawImageCover(ctx, s.bgImage, w, h, s.photoPos)
  else drawBrandGradient(ctx, w, h, s.colors)
  drawOverlay(ctx, w, h, s.overlayColor, s.overlayOpacity)

  // Header / footer bands (painted now, measured to shrink the content frame)
  const headerH = s.header?.enabled ? headerBand(ctx, s, w, unit, pad, true) : 0
  const footerH = s.footer?.enabled ? footerBand(ctx, s, w, h, unit, pad, true) : 0
  const frame = {
    top: headerH,
    bottom: h - footerH,
    padTop: headerH ? pad * 0.55 : pad,
    padBottom: footerH ? pad * 0.55 : pad,
  }

  // Logo (measured first so the text can avoid it)
  let logoRect = null
  if (s.logoImage) {
    logoRect = getLogoRect(s.logoImage, w, h, { position: s.logoPosition, scale: s.logoScale }, pad, frame)
  }

  // Text safe area: shrink vertically away from the bands and the logo's edge
  const gap = 36 * unit
  let top = frame.top + frame.padTop
  let bottom = frame.bottom - frame.padBottom
  if (logoRect) {
    if (s.logoPosition.startsWith('top')) top = logoRect.y + logoRect.height + gap
    else bottom = logoRect.y - gap
  }
  // Landscape gets extra side margins so line lengths stay readable
  const sidePad = w > h ? Math.max(pad, w * 0.12) : pad * 1.15
  const box = { x: sidePad, y: top, width: w - sidePad * 2, height: Math.max(bottom - top, 50 * unit) }

  drawQuoteBlock(ctx, s, box, unit)

  if (logoRect) drawLogo(ctx, s.logoImage, logoRect, s.logoOpacity)
}

/* ──────────────────────────── Poster layout ────────────────────────────── */

const POSTER_FONTS = {
  bold: { family: 'Inter', weight: 700, style: 'normal' },
  medium: { family: 'Inter', weight: 500, style: 'normal' },
  regular: { family: 'Inter', weight: 400, style: 'normal' },
}
export const POSTER_FONT_SPECS = Object.values(POSTER_FONTS)

/** Wrap in curly quotes unless the text already starts with a quote mark. */
function withQuoteMarks(text) {
  const t = text.trim()
  if (!t || /^["“„'‘«]/.test(t)) return t
  return `“${t}”`
}

/** Shrink `size` until `text` fits `maxW` in the given font. */
function fitSize(ctx, spec, text, size, maxW, min) {
  let s = size
  ctx.font = fontString(spec, s)
  while (s > min && ctx.measureText(text).width > maxW) {
    s *= 0.94
    ctx.font = fontString(spec, s)
  }
  return s
}

/** Draw an image "contain"-fitted and centred inside a box. */
function drawContain(ctx, img, cx, cy, maxW, maxH) {
  const { w: iw, h: ih } = imgSize(img)
  const k = Math.min(maxW / iw, maxH / ih)
  ctx.drawImage(img, cx - (iw * k) / 2, cy - (ih * k) / 2, iw * k, ih * k)
}

/** Measure (and optionally paint) the supporter column. Returns its height. */
function posterSupporter(ctx, P, x0, colW, bottom, unit, paint) {
  const S = P.supporter
  const F = POSTER_FONTS
  const glass = P.style === 'glass'
  const webFont = glass ? F.regular : F.bold
  const labelSize = fitSize(ctx, glass ? F.regular : F.medium, S.label || ' ', 20 * unit, colW, 10 * unit)
  const webSize = fitSize(ctx, webFont, S.website || ' ', (glass ? 23 : 28) * unit, colW, 12 * unit)
  const d = S.logo ? (glass ? 72 : 92) * unit : 0
  const nameW = colW - (d ? d + 16 * unit : 0)
  const nameLines = (S.name || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const maxName = (glass ? 23 : 26) * unit
  let nameSize = maxName
  for (const line of nameLines) nameSize = Math.min(nameSize, fitSize(ctx, F.bold, line, maxName, nameW, 11 * unit))
  // The glass style shows the website once (above), so skip the small repeat under the name.
  const smallSize = S.website && !glass ? fitSize(ctx, F.regular, `www.${S.website.replace(/^www\./, '')}`, 16 * unit, nameW, 9 * unit) : 0

  if (glass) {
    // Right-aligned variant
    const labelLH = S.label ? labelSize * 1.5 : 0
    const webLH = S.website ? webSize * 1.35 : 0
    const gap = (labelLH || webLH) && (d || nameLines.length) ? 16 * unit : 0
    const textH = nameLines.length * nameSize * 1.15
    const rowH = Math.max(d, textH)
    const total = labelLH + webLH + gap + rowH
    if (!paint) return total

    const right = x0 + colW
    let y = bottom - total
    ctx.save()
    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#FFFFFF'
    if (S.label) {
      ctx.globalAlpha = 0.85
      ctx.font = fontString(F.regular, labelSize)
      setLetterSpacing(ctx, labelSize * 0.04)
      ctx.fillText(S.label, right, y + labelSize)
      setLetterSpacing(ctx, 0)
      ctx.globalAlpha = 1
      y += labelLH
    }
    if (S.website) {
      ctx.font = fontString(webFont, webSize)
      ctx.fillText(S.website, right, y + webSize)
      y += webLH
    }
    y += gap
    ctx.font = fontString(F.bold, nameSize)
    const nameMaxW = Math.max(0, ...nameLines.map((l) => ctx.measureText(l).width))
    let ty = y + (rowH - textH) / 2
    for (const line of nameLines) {
      ctx.fillText(line, right, ty + nameSize * 0.92)
      ty += nameSize * 1.15
    }
    if (d) {
      const cx = right - nameMaxW - (nameMaxW ? 16 * unit : 0) - d / 2
      const cy = y + rowH / 2
      ctx.beginPath()
      ctx.arc(cx, cy, d / 2, 0, Math.PI * 2)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.imageSmoothingQuality = 'high'
      drawContain(ctx, S.logo, cx, cy, d * 0.94, d * 0.94)
    }
    ctx.restore()
    return total
  }

  const labelLH = S.label ? labelSize * 1.5 : 0
  const webLH = S.website ? webSize * 1.3 : 0
  const gap = (labelLH || webLH) && (d || nameLines.length) ? 22 * unit : 0
  const textH = nameLines.length * nameSize * 1.15 + (smallSize ? smallSize * 1.6 : 0)
  const rowH = Math.max(d, textH)
  const total = labelLH + webLH + gap + rowH
  if (!paint) return total

  let y = bottom - total
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#FFFFFF'
  if (S.label) {
    ctx.font = fontString(F.medium, labelSize)
    setLetterSpacing(ctx, labelSize * 0.04)
    ctx.fillText(S.label, x0, y + labelSize)
    setLetterSpacing(ctx, 0)
    y += labelLH
  }
  if (S.website) {
    ctx.font = fontString(F.bold, webSize)
    ctx.fillText(S.website, x0, y + webSize)
    y += webLH
  }
  y += gap
  let tx = x0
  if (d) {
    const cx = x0 + d / 2
    const cy = y + rowH / 2
    ctx.beginPath()
    ctx.arc(cx, cy, d / 2, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.imageSmoothingQuality = 'high'
    drawContain(ctx, S.logo, cx, cy, d * 0.94, d * 0.94)
    tx = x0 + d + 16 * unit
  }
  let ty = y + (rowH - textH) / 2
  ctx.fillStyle = '#FFFFFF'
  ctx.font = fontString(F.bold, nameSize)
  for (const line of nameLines) {
    ctx.fillText(line, tx, ty + nameSize * 0.92)
    ty += nameSize * 1.15
  }
  if (smallSize) {
    ctx.font = fontString(F.regular, smallSize)
    ctx.globalAlpha = 0.85
    ctx.fillText(`www.${S.website.replace(/^www\./, '')}`, tx, ty + smallSize * 1.3)
  }
  ctx.restore()
  return total
}

/** Glass badge: translucent rounded panel with a thin accent border, icon + two text rows. */
function posterBadgeGlass(ctx, P, w, top, unit) {
  const B = P.badge
  const T = P.theme
  const F = POSTER_FONTS
  const labelSize = 25 * unit
  const valueSize = 36 * unit
  const padIn = 22 * unit
  const textH = (B.label ? labelSize * 1.35 : 0) + (B.value ? valueSize * 1.2 : 0)
  const boxH = textH + padIn * 2
  const iconS = B.icon ? boxH * 0.62 : 0
  ctx.save()
  ctx.font = fontString(F.regular, labelSize)
  const lw = ctx.measureText(B.label).width
  ctx.font = fontString(F.bold, valueSize)
  const vw = ctx.measureText(B.value).width
  const textX = padIn + (iconS ? iconS + 20 * unit : 0)
  const boxW = textX + Math.max(lw, vw) + padIn * 1.8
  const x = w - boxW
  const r = 16 * unit

  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 18 * unit
  roundRect(ctx, x, top, boxW + r * 2, boxH, r) // right corners run off-canvas
  const g = ctx.createLinearGradient(x, top, x, top + boxH)
  const k = P.sectionOpacity ?? 1
  g.addColorStop(0, hexToRgba(T.badgeBottom, 0.62 * k))
  g.addColorStop(1, hexToRgba(T.band, 0.72 * k))
  ctx.fillStyle = g
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 2.5 * unit
  ctx.strokeStyle = hexToRgba(T.accent, 0.9)
  ctx.stroke()

  if (B.icon) {
    ctx.imageSmoothingQuality = 'high'
    drawContain(ctx, B.icon, x + padIn + iconS / 2, top + boxH / 2, iconS, iconS)
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  let y = top + padIn
  if (B.label) {
    ctx.font = fontString(F.regular, labelSize)
    ctx.fillStyle = T.accent
    ctx.fillText(B.label, x + textX, y + labelSize)
    y += labelSize * 1.35
  }
  if (B.value) {
    ctx.font = fontString(F.bold, valueSize)
    ctx.fillStyle = T.badgeValue ?? '#D6EFEA'
    ctx.fillText(B.value, x + textX, y + valueSize * 0.98)
  }
  ctx.restore()
}

/** Category badge: white circle with an icon + two-row pill flush to the right edge. */
function posterBadge(ctx, P, w, top, unit) {
  const B = P.badge
  const T = P.theme
  const F = POSTER_FONTS
  const labelSize = 26 * unit
  const valueSize = 36 * unit
  const row1 = labelSize * 1.75
  const row2 = valueSize * 1.55
  const pillH = row1 + row2
  const r = (pillH * 1.25) / 2
  ctx.save()
  ctx.font = fontString(F.bold, labelSize)
  const lw = ctx.measureText(B.label).width
  ctx.font = fontString(F.bold, valueSize)
  const vw = ctx.measureText(B.value).width
  const textX = r + 16 * unit
  const pillW = textX + Math.max(lw, vw) + 44 * unit
  const cx = w - pillW
  const cy = top + r
  const pillY = cy - pillH / 2

  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 16 * unit
  ctx.fillStyle = T.accent
  ctx.fillRect(cx, pillY, pillW, row1)
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = T.badgeBottom
  ctx.fillRect(cx, pillY + row1, pillW, row2)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = fontString(F.bold, labelSize)
  ctx.fillStyle = T.badgeText
  ctx.fillText(B.label, cx + textX, pillY + row1 / 2 + labelSize * 0.04)
  ctx.font = fontString(F.bold, valueSize)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(B.value, cx + textX, pillY + row1 + row2 / 2 + valueSize * 0.04)

  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 14 * unit
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 6 * unit
  ctx.strokeStyle = T.accent
  ctx.stroke()
  if (B.icon) {
    ctx.imageSmoothingQuality = 'high'
    drawContain(ctx, B.icon, cx, cy, r * 1.25, r * 1.25)
  }
  ctx.restore()
}

/**
 * "Poster" layout: full-bleed photo, logo top-left on a soft light fade,
 * category badge top-right, and a dark gradient band at the bottom holding a
 * left-aligned quote, a supporter column and a small footer line.
 *
 * Uses the same state as renderComposition plus `s.poster`:
 *   { style ('bold' | 'glass'), theme, authorNote, tagline, topFade, footerText,
 *     badge: { enabled, label, value, icon },
 *     supporter: { enabled, label, website, name, logo } }
 */
export function renderPoster(canvas, s) {
  const { width: w, height: h } = s
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const ctx = canvas.getContext('2d')
  const unit = Math.min(w, h) / BASE_EDGE
  const padX = w * 0.035
  const padY = Math.min(w, h) * 0.045
  const P = s.poster
  const T = P.theme
  const F = POSTER_FONTS
  const glass = P.style === 'glass'

  ctx.clearRect(0, 0, w, h)
  if (s.bgImage) drawImageCover(ctx, s.bgImage, w, h, s.photoPos)
  else drawBrandGradient(ctx, w, h, s.colors)
  drawOverlay(ctx, w, h, s.overlayColor, s.overlayOpacity)

  // Fade behind the logo: soft dark shade (glass) or soft light glow (bold)
  if (P.topFade && glass) {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.35)
    g.addColorStop(0, 'rgba(0,0,0,0.45)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h * 0.35)
  } else if (P.topFade && s.logoImage) {
    const r = Math.max(w, h) * 0.45
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, 'rgba(255,255,255,0.92)')
    g.addColorStop(0.55, 'rgba(255,255,255,0.6)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }

  // ── Bottom layout (measure first)
  const footerSize = 21 * unit
  const footerText = (P.footerText || '').trim()
  const footerBaseline = h - padY * 0.85
  const footerRuleY = footerBaseline - footerSize - 16 * unit
  const contentBottom = footerText ? footerBaseline - footerSize - (glass ? 44 : 34) * unit : h - padY

  const supOn = P.supporter.enabled
  const colW = supOn ? Math.max(w * 0.22, 230 * unit) : 0
  const divGap = 44 * unit
  const supX = w - padX - colW
  const quoteRight = supOn ? supX - divGap : w - padX
  const quoteW = quoteRight - padX
  const supH = supOn ? posterSupporter(ctx, P, supX, colW, contentBottom, unit, false) : 0

  const text = withQuoteMarks(s.quote)
  const name = s.author.trim()
  const note = (P.authorNote || '').trim()
  let size = s.fontSize * (glass ? 0.52 : 0.56) * unit
  let L
  for (let i = 0; i < 40; i++) {
    ctx.font = fontString(s.font.quote, size)
    const lines = text ? wrapText(ctx, s.font.quote.uppercase ? text.toUpperCase() : text, quoteW) : []
    const lineH = size * Math.min(s.font.quote.lineHeight, 1.22)
    const authorSize = Math.max(size * (glass ? 0.74 : 0.68), 18 * unit)
    const authorH = name || note ? size * 0.5 + authorSize * 1.25 : 0
    const total = lines.length * lineH + authorH
    L = { lines, lineH, authorSize, authorH, total, size }
    if (total <= h * 0.36 || size <= 16 * unit) break
    size *= 0.94
  }
  const quoteTop = contentBottom - L.total
  const blockTop = Math.min(quoteTop, contentBottom - supH)

  // ── Dark gradient band
  const gradTop = Math.max(0, blockTop - h * 0.16)
  const band = ctx.createLinearGradient(0, gradTop, 0, h)
  const stops = glass
    ? [[0, 0], [0.35, 0.5], [0.65, 0.72], [1, 0.85]]
    : [[0, 0], [0.3, 0.72], [0.55, 0.9], [1, 0.97]]
  const sectionK = s.sectionOpacity ?? 1
  for (const [at, a] of stops) band.addColorStop(at, hexToRgba(T.band, a * sectionK))
  ctx.fillStyle = band
  ctx.fillRect(0, gradTop, w, h - gradTop)

  // ── Quote
  ctx.save()
  ctx.globalAlpha = s.textOpacity ?? 1
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  if (s.textShadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 10 * unit
    ctx.shadowOffsetY = 2 * unit
  }
  ctx.font = fontString(s.font.quote, L.size)
  ctx.fillStyle = s.textColor
  L.lines.forEach((line, i) => ctx.fillText(line, padX, quoteTop + i * L.lineH + L.lineH * 0.5 + L.size * 0.35))

  // Author line: "— Name" (accent+bold, or plain in glass) then " | note"
  if (name || note) {
    const nameFont = glass ? F.regular : F.bold
    const y = contentBottom - L.authorSize * 0.3
    const nameText = name
    const noteText = note ? `${name ? ' | ' : ''}${note}` : ''
    let aSize = L.authorSize
    for (let i = 0; i < 30; i++) {
      ctx.font = fontString(nameFont, aSize)
      const nw = ctx.measureText(nameText).width
      ctx.font = fontString(F.regular, aSize)
      if (nw + ctx.measureText(noteText).width <= quoteW || aSize < 12 * unit) break
      aSize *= 0.95
    }
    ctx.font = fontString(nameFont, aSize)
    ctx.fillStyle = glass ? s.textColor : T.accent
    ctx.fillText(nameText, padX, y)
    const nw = ctx.measureText(nameText).width
    ctx.font = fontString(F.regular, aSize)
    ctx.fillStyle = s.textColor
    ctx.fillText(noteText, padX + nw, y)
  }
  ctx.restore()

  // ── Supporter column + divider
  if (supOn && !glass) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = Math.max(1, 2 * unit)
    ctx.beginPath()
    const dx = supX - divGap / 2
    ctx.moveTo(dx, contentBottom - supH)
    ctx.lineTo(dx, contentBottom)
    ctx.stroke()
    ctx.restore()
  }
  if (supOn) posterSupporter(ctx, P, supX, colW, contentBottom, unit, true)

  // ── Footer line
  if (footerText) {
    ctx.save()
    ctx.textAlign = 'left'
    if (glass) {
      // thin rule above the footer line
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'
      ctx.lineWidth = Math.max(1, 1.5 * unit)
      ctx.beginPath()
      ctx.moveTo(padX, footerRuleY)
      ctx.lineTo(w - padX, footerRuleY)
      ctx.stroke()
    }
    ctx.fillStyle = glass ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.88)'
    const fs = fitSize(ctx, F.regular, footerText, glass ? footerSize * 0.92 : footerSize, w - padX * 2, 10 * unit)
    ctx.font = fontString(F.regular, fs)
    ctx.fillText(footerText, padX, footerBaseline)
    ctx.restore()
  }

  // ── Logo top-left (+ optional tagline)
  if (s.logoImage) {
    const rect = getLogoRect(s.logoImage, w, h, { position: 'top-left', scale: s.logoScale }, padX, {
      top: 0,
      bottom: h,
      padTop: padY,
      padBottom: padY,
    })
    drawLogo(ctx, s.logoImage, rect, s.logoOpacity)
    const tagline = (P.tagline || '').trim()
    if (tagline) {
      ctx.save()
      const ts = fitSize(ctx, F.medium, tagline, 26 * unit, w * 0.45, 10 * unit)
      ctx.font = fontString(F.medium, ts)
      ctx.textAlign = 'left'
      ctx.fillStyle = P.topFade && !glass ? s.colors.brand : '#FFFFFF'
      ctx.globalAlpha = s.logoOpacity
      ctx.fillText(tagline, rect.x, rect.y + rect.height + ts * 1.25)
      ctx.restore()
    }
  }

  // ── Category badge top-right
  if (P.badge.enabled && (P.badge.label || P.badge.value)) (glass ? posterBadgeGlass : posterBadge)(ctx, P, w, padY, unit)
}

/* ─────────────────────────────── Export ────────────────────────────────── */

/** Download the canvas as a PNG with a timestamped filename. */
export function downloadCanvasPNG(canvas, prefix = 'quote') {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  const link = document.createElement('a')
  link.download = `${prefix}-${canvas.width}x${canvas.height}-${stamp}.png`
  link.href = canvas.toDataURL('image/png')
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/* ─────────────────────────────── Utilities ─────────────────────────────── */

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r)
    return
  }
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function hexToRgb(hex) {
  let h = hex.replace('#', '')
  if (h.length === 3) h = [...h].map((c) => c + c).join('')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function hexToRgba(hex, alpha = 1) {
  let h = hex.replace('#', '')
  if (h.length === 3) h = [...h].map((c) => c + c).join('')
  const n = parseInt(h, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/* Shared helpers used by utils/proTemplates.js */
export { setLetterSpacing, fitSize, drawContain, withQuoteMarks, imgSize, roundRect, POSTER_FONTS }

/* ───────────────────────── Category badge designs ──────────────────────── */

export const BADGE_STYLES = [
  { value: 'auto', label: 'Template default' },
  { value: 'ribbon', label: 'Circle ribbon' },
  { value: 'glass', label: 'Glass panel' },
  { value: 'pill', label: 'Pill' },
  { value: 'tag', label: 'Tag' },
  { value: 'outline', label: 'Outline' },
  { value: 'block', label: 'Icon block' },
  { value: 'stacked', label: 'Text only' },
]

const badgeLabel = (B) => (B.label ? B.label.replace(/:\s*$/, '').toUpperCase() : '')

/** Two text rows (small label + bold value): measure, and paint at (x, y) when `paint`. */
function badgeRows(ctx, B, x, y, { labelSize, valueSize, labelColor, valueColor, align = 'left', paint = true }) {
  const label = badgeLabel(B)
  ctx.save()
  ctx.font = fontString(POSTER_FONTS.medium, labelSize)
  setLetterSpacing(ctx, labelSize * 0.1)
  const lw = label ? ctx.measureText(label).width : 0
  setLetterSpacing(ctx, 0)
  ctx.font = fontString(POSTER_FONTS.bold, valueSize)
  const vw = B.value ? ctx.measureText(B.value).width : 0
  const h = (label ? labelSize * 1.45 : 0) + (B.value ? valueSize * 1.15 : 0)
  if (paint) {
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    let ty = y
    if (label) {
      ctx.font = fontString(POSTER_FONTS.medium, labelSize)
      setLetterSpacing(ctx, labelSize * 0.1)
      ctx.fillStyle = labelColor
      ctx.fillText(label, x, ty + labelSize)
      setLetterSpacing(ctx, 0)
      ty += labelSize * 1.45
    }
    if (B.value) {
      ctx.font = fontString(POSTER_FONTS.bold, valueSize)
      ctx.fillStyle = valueColor
      ctx.fillText(B.value, x, ty + valueSize * 0.95)
    }
  }
  ctx.restore()
  return { w: Math.max(lw, vw), h }
}

/** White circle with the badge icon centred inside. */
function iconDisk(ctx, img, cx, cy, d, fill = 0.7) {
  ctx.beginPath()
  ctx.arc(cx, cy, d / 2, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.imageSmoothingQuality = 'high'
  drawContain(ctx, img, cx, cy, d * fill, d * fill)
}

/**
 * Draw the category badge in one of BADGE_STYLES at the top-right of a canvas
 * `w` wide, starting at `top`. Uses P.theme colours, P.badge texts/icon and
 * P.sectionOpacity for see-through backgrounds.
 */
export function drawCategoryBadge(ctx, P, style, w, top, unit) {
  const B = P.badge
  if (!B || !(B.label || B.value)) return
  const T = P.theme
  const k = P.sectionOpacity ?? 1
  const pad = w * 0.035

  if (style === 'ribbon') return posterBadge(ctx, P, w, top, unit)
  if (style === 'glass') return posterBadgeGlass(ctx, P, w, top, unit)

  ctx.save()
  if (style === 'pill') {
    const fs = 24 * unit
    const h = fs * 2.4
    const d = B.icon ? h * 0.76 : 0
    const padX = fs * 0.9
    const label = badgeLabel(B)
    ctx.font = fontString(POSTER_FONTS.medium, fs * 0.72)
    setLetterSpacing(ctx, fs * 0.07)
    const lw = label ? ctx.measureText(label).width : 0
    setLetterSpacing(ctx, 0)
    ctx.font = fontString(POSTER_FONTS.bold, fs)
    const vw = ctx.measureText(B.value || '').width
    const gap = label && B.value ? fs * 0.55 : 0
    const lead = d ? (h - d) / 2 + d + fs * 0.5 : padX
    const bw = lead + lw + gap + vw + padX
    const x = w - pad - bw
    ctx.shadowColor = 'rgba(0,0,0,0.25)'
    ctx.shadowBlur = 14 * unit
    roundRect(ctx, x, top, bw, h, h / 2)
    ctx.fillStyle = T.accent
    ctx.fill()
    ctx.shadowColor = 'transparent'
    if (d) iconDisk(ctx, B.icon, x + h / 2, top + h / 2, d)
    const tx = x + lead
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    if (label) {
      ctx.font = fontString(POSTER_FONTS.medium, fs * 0.72)
      setLetterSpacing(ctx, fs * 0.07)
      ctx.fillStyle = hexToRgba(T.badgeText, 0.75)
      ctx.fillText(label, tx, top + h / 2 + fs * 0.03)
      setLetterSpacing(ctx, 0)
    }
    ctx.font = fontString(POSTER_FONTS.bold, fs)
    ctx.fillStyle = T.badgeText
    ctx.fillText(B.value || '', tx + lw + gap, top + h / 2 + fs * 0.03)
  } else if (style === 'tag') {
    const rows = { labelSize: 19 * unit, valueSize: 32 * unit }
    const m = badgeRows(ctx, B, 0, 0, { ...rows, paint: false })
    const py = 18 * unit
    const h = m.h + py * 2
    const point = h * 0.38
    const tx = point + 24 * unit
    const bw = tx + m.w + 36 * unit
    const x = w - bw
    ctx.shadowColor = 'rgba(0,0,0,0.3)'
    ctx.shadowBlur = 16 * unit
    ctx.beginPath()
    ctx.moveTo(x, top + h / 2)
    ctx.lineTo(x + point, top)
    ctx.lineTo(w, top)
    ctx.lineTo(w, top + h)
    ctx.lineTo(x + point, top + h)
    ctx.closePath()
    ctx.fillStyle = hexToRgba(T.badgeBottom, Math.max(k, 0.35))
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = T.accent
    ctx.fillRect(x + point, top, bw - point, 5 * unit)
    ctx.beginPath()
    ctx.arc(x + point * 0.72, top + h / 2, 7 * unit, 0, Math.PI * 2)
    ctx.fill()
    badgeRows(ctx, B, x + tx, top + py, { ...rows, labelColor: T.accent, valueColor: '#FFFFFF' })
  } else if (style === 'outline') {
    const rows = { labelSize: 18 * unit, valueSize: 32 * unit }
    const m = badgeRows(ctx, B, 0, 0, { ...rows, paint: false })
    const p = 20 * unit
    const h = m.h + p * 2
    const icon = B.icon ? h - p * 1.4 : 0
    const tx = p + (icon ? icon + 18 * unit : 0)
    const bw = tx + m.w + p * 1.3
    const x = w - pad - bw
    roundRect(ctx, x, top, bw, h, 14 * unit)
    ctx.fillStyle = hexToRgba(T.band, 0.45 * k)
    ctx.fill()
    ctx.lineWidth = 2.5 * unit
    ctx.strokeStyle = T.accent
    ctx.stroke()
    if (icon) iconDisk(ctx, B.icon, x + p + icon / 2, top + h / 2, icon, 0.68)
    badgeRows(ctx, B, x + tx, top + p, { ...rows, labelColor: T.accent, valueColor: '#FFFFFF' })
  } else if (style === 'block') {
    const rows = { labelSize: 18 * unit, valueSize: 32 * unit }
    const m = badgeRows(ctx, B, 0, 0, { ...rows, paint: false })
    const p = 20 * unit
    const h = m.h + p * 2
    const sq = h
    const bw = sq + 24 * unit + m.w + 40 * unit
    const x = w - bw
    ctx.shadowColor = 'rgba(0,0,0,0.3)'
    ctx.shadowBlur = 16 * unit
    ctx.fillStyle = hexToRgba(T.band, Math.max(k, 0.35))
    ctx.fillRect(x + sq, top, bw - sq, h)
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = T.accent
    ctx.fillRect(x, top, sq, h)
    if (B.icon) iconDisk(ctx, B.icon, x + sq / 2, top + h / 2, sq * 0.68, 0.68)
    badgeRows(ctx, B, x + sq + 24 * unit, top + p, { ...rows, labelColor: T.accent, valueColor: '#FFFFFF' })
  } else if (style === 'stacked') {
    const rows = { labelSize: 18 * unit, valueSize: 40 * unit }
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 12 * unit
    const m = badgeRows(ctx, B, w - pad, top, { ...rows, labelColor: T.accent, valueColor: '#FFFFFF', align: 'right' })
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = T.accent
    ctx.fillRect(w - pad - 64 * unit, top + m.h + 12 * unit, 64 * unit, 5 * unit)
  }
  ctx.restore()
}
