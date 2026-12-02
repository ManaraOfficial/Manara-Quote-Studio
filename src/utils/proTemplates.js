/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  PROFESSIONAL TEMPLATES
 *  Extra "poster" styles. Each one takes the same render state as
 *  renderPoster() in canvasRenderer.js (see `s.poster`) and adapts to
 *  landscape as well as square / portrait canvases.
 *
 *    split      — solid brand panel + photo side by side (stacked on tall canvases)
 *    editorial  — light paper background, rounded photo, dark serif quote
 *    card       — full-bleed photo with a white quote card
 * ─────────────────────────────────────────────────────────────────────────────
 */
import {
  POSTER_FONTS as F,
  drawBrandGradient,
  drawImageCover,
  drawContain,
  drawOverlay,
  fitSize,
  fontString,
  hexToRgba,
  imgSize,
  roundRect,
  setLetterSpacing,
  withQuoteMarks,
  wrapText,
} from './canvasRenderer'

const BASE_EDGE = 1080
const INK = '#14241A' // dark text on light surfaces
const MUTED = '#5B6B5E' // secondary text on light surfaces

/* ─────────────────────────────── helpers ──────────────────────────────── */

function setup(canvas, s) {
  const { width: w, height: h } = s
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  return { ctx, w, h, unit: Math.min(w, h) / BASE_EDGE }
}

/** Photo (or brand gradient) + overlay, cover-fitted into a (rounded) rect. */
function paintPhoto(ctx, s, x, y, w, h, radius = 0) {
  ctx.save()
  if (radius) roundRect(ctx, x, y, w, h, radius)
  else {
    ctx.beginPath()
    ctx.rect(x, y, w, h)
  }
  ctx.clip()
  ctx.translate(x, y)
  if (s.bgImage) drawImageCover(ctx, s.bgImage, w, h, s.photoPos)
  else drawBrandGradient(ctx, w, h, s.colors)
  drawOverlay(ctx, w, h, s.overlayColor, s.overlayOpacity)
  ctx.restore()
}

/** Blurred photo behind a see-through section (used when section opacity < 1). */
function frostedBackdrop(ctx, s, x, y, w, h, unit) {
  if ((s.sectionOpacity ?? 1) >= 1) return
  const bleed = 48 * unit
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.filter = `blur(${Math.round(22 * unit)}px)`
  paintPhoto(ctx, s, x - bleed, y - bleed, w + bleed * 2, h + bleed * 2)
  ctx.restore()
}

/** Scale an image to fit within maxW × maxH, keeping its aspect ratio. */
function fitBox(img, maxW, maxH) {
  const { w, h } = imgSize(img)
  const k = Math.min(maxW / w, maxH / h)
  return { w: w * k, h: h * k }
}

/** Draw the logo at (x, y) inside a box; `scaleFactor` follows the Size slider. Returns its size. */
function placeLogo(ctx, s, x, y, maxW, maxH) {
  if (!s.logoImage) return { w: 0, h: 0 }
  const k = s.logoScale / 0.3 // 0.3 = default slider value
  const box = fitBox(s.logoImage, maxW * k, maxH * k)
  ctx.save()
  ctx.globalAlpha = s.logoOpacity
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(s.logoImage, x, y, box.w, box.h)
  ctx.restore()
  return box
}

function drawTagline(ctx, s, x, y, maxW, color, unit, align = 'left') {
  const tagline = (s.poster.tagline || '').trim()
  if (!tagline) return 0
  const ts = fitSize(ctx, F.medium, tagline, 24 * unit, maxW, 10 * unit)
  ctx.save()
  ctx.font = fontString(F.medium, ts)
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ctx.fillText(tagline, x, y + ts)
  ctx.restore()
  return ts * 1.4
}

/** Auto-fit the quote + author block into maxW × maxH. */
function fitQuote(ctx, s, maxW, maxH, startSize, unit, { marks = true, authorScale = 0.62 } = {}) {
  const raw = s.quote.trim()
  const text = marks ? withQuoteMarks(raw) : raw
  const name = s.author.trim()
  const note = (s.poster.authorNote || '').trim()
  let size = startSize
  let Q = null
  for (let i = 0; i < 45; i++) {
    ctx.font = fontString(s.font.quote, size)
    const lines = text ? wrapText(ctx, s.font.quote.uppercase ? text.toUpperCase() : text, maxW) : []
    const lineH = size * Math.min(s.font.quote.lineHeight, 1.28)
    const aSize = Math.max(size * authorScale, 15 * unit)
    const authorH = name || note ? (lines.length ? size * 0.6 : 0) + aSize * 1.2 : 0
    const total = lines.length * lineH + authorH
    Q = { lines, lineH, size, aSize, authorH, total, name, note }
    if (total <= maxH || size <= 14 * unit) break
    size *= 0.94
  }
  return Q
}

/** Paint a fitted quote block with its top edge at `top`. */
function drawQuote(ctx, s, Q, x, top, maxW, { color, nameColor, noteColor, nameFont = F.bold, shadow = false, unit, align = 'left' }) {
  ctx.save()
  ctx.globalAlpha = s.textOpacity ?? 1
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 10 * unit
    ctx.shadowOffsetY = 2 * unit
  }
  ctx.font = fontString(s.font.quote, Q.size)
  setLetterSpacing(ctx, s.font.quote.uppercase ? Q.size * 0.01 : 0)
  ctx.fillStyle = color
  Q.lines.forEach((line, i) => ctx.fillText(line, x, top + i * Q.lineH + Q.lineH * 0.5 + Q.size * 0.35))
  setLetterSpacing(ctx, 0)

  if (Q.name || Q.note) {
    const y = top + Q.lines.length * Q.lineH + (Q.lines.length ? Q.size * 0.6 : 0) + Q.aSize * 0.95
    const noteText = Q.note ? `${Q.name ? '  |  ' : ''}${Q.note}` : ''
    let a = Q.aSize
    for (let i = 0; i < 30; i++) {
      ctx.font = fontString(nameFont, a)
      const nw = ctx.measureText(Q.name).width
      ctx.font = fontString(F.regular, a)
      if (nw + ctx.measureText(noteText).width <= maxW || a < 11 * unit) break
      a *= 0.95
    }
    ctx.font = fontString(nameFont, a)
    const nw = ctx.measureText(Q.name).width
    ctx.font = fontString(F.regular, a)
    const total = nw + ctx.measureText(noteText).width
    const startX = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x
    ctx.textAlign = 'left'
    ctx.font = fontString(nameFont, a)
    ctx.fillStyle = nameColor
    ctx.fillText(Q.name, startX, y)
    ctx.font = fontString(F.regular, a)
    ctx.fillStyle = noteColor
    ctx.fillText(noteText, startX + nw, y)
  }
  ctx.restore()
}

/**
 * Supporter block: small label, then [logo disk] + name lines + website.
 * Bottom-aligned at `bottom`. Returns its height (paints only when `paint`).
 */
function supporterBlock(ctx, S, x, bottom, maxW, align, col, unit, paint) {
  const labelSize = 16 * unit
  const d = S.logo ? 62 * unit : 0
  const gapX = d ? 14 * unit : 0
  const nameLines = (S.name || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const nameW = Math.max(40 * unit, maxW - d - gapX)
  let nameSize = 21 * unit
  for (const line of nameLines) nameSize = Math.min(nameSize, fitSize(ctx, F.bold, line, 21 * unit, nameW, 10 * unit))
  const web = S.website ? S.website.replace(/^https?:\/\//, '') : ''
  const webSize = web ? fitSize(ctx, F.regular, web, 15 * unit, nameW, 9 * unit) : 0
  const labelLH = S.label ? labelSize * 1.7 : 0
  const textH = nameLines.length * nameSize * 1.15 + (webSize ? webSize * 1.55 : 0)
  const rowH = Math.max(d, textH)
  const total = labelLH + rowH
  if (!paint || total === 0) return total

  ctx.save()
  ctx.textBaseline = 'alphabetic'
  ctx.font = fontString(F.bold, nameSize)
  let textW = Math.max(0, ...nameLines.map((l) => ctx.measureText(l).width))
  if (webSize) {
    ctx.font = fontString(F.regular, webSize)
    textW = Math.max(textW, ctx.measureText(web).width)
  }
  const rowW = d + gapX + textW
  const rowX = align === 'right' ? x + maxW - rowW : align === 'center' ? x + (maxW - rowW) / 2 : x
  let y = bottom - total

  if (S.label) {
    ctx.font = fontString(F.medium, labelSize)
    setLetterSpacing(ctx, labelSize * 0.12)
    ctx.fillStyle = col.label
    ctx.textAlign = align
    ctx.fillText(S.label.toUpperCase(), align === 'right' ? x + maxW : align === 'center' ? x + maxW / 2 : x, y + labelSize)
    setLetterSpacing(ctx, 0)
    y += labelLH
  }
  if (d) {
    const cx = rowX + d / 2
    const cy = y + rowH / 2
    ctx.beginPath()
    ctx.arc(cx, cy, d / 2, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    if (col.ring) {
      ctx.lineWidth = 1.5 * unit
      ctx.strokeStyle = col.ring
      ctx.stroke()
    }
    ctx.imageSmoothingQuality = 'high'
    drawContain(ctx, S.logo, cx, cy, d * 0.94, d * 0.94)
  }
  ctx.textAlign = 'left'
  const tx = rowX + d + gapX
  let ty = y + (rowH - textH) / 2
  ctx.fillStyle = col.name
  ctx.font = fontString(F.bold, nameSize)
  for (const line of nameLines) {
    ctx.fillText(line, tx, ty + nameSize * 0.92)
    ty += nameSize * 1.15
  }
  if (webSize) {
    ctx.font = fontString(F.regular, webSize)
    ctx.fillStyle = col.web
    ctx.fillText(web, tx, ty + webSize * 1.25)
  }
  ctx.restore()
  return total
}

/** Rounded category pill: small label + bold value on one line. Returns { w, h }. */
function categoryPill(ctx, B, x, y, unit, { bg, border, labelColor, valueColor, size = 22, anchor = 'left', paint = true }) {
  const fs = size * unit
  const padX = fs * 0.95
  const h = fs * 2.2
  ctx.save()
  ctx.font = fontString(F.medium, fs * 0.8)
  setLetterSpacing(ctx, fs * 0.08)
  const label = B.label ? B.label.replace(/:\s*$/, '').toUpperCase() : ''
  const lw = label ? ctx.measureText(label).width : 0
  setLetterSpacing(ctx, 0)
  ctx.font = fontString(F.bold, fs)
  const vw = ctx.measureText(B.value).width
  const gap = label && B.value ? fs * 0.6 : 0
  const w = padX * 2 + lw + gap + vw
  const px = anchor === 'right' ? x - w : x
  if (paint) {
    roundRect(ctx, px, y, w, h, h / 2)
    ctx.fillStyle = bg
    ctx.fill()
    if (border) {
      ctx.lineWidth = 2 * unit
      ctx.strokeStyle = border
      ctx.stroke()
    }
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    if (label) {
      ctx.font = fontString(F.medium, fs * 0.8)
      setLetterSpacing(ctx, fs * 0.08)
      ctx.fillStyle = labelColor
      ctx.fillText(label, px + padX, y + h / 2 + fs * 0.03)
      setLetterSpacing(ctx, 0)
    }
    ctx.font = fontString(F.bold, fs)
    ctx.fillStyle = valueColor
    ctx.fillText(B.value, px + padX + lw + gap, y + h / 2 + fs * 0.03)
  }
  ctx.restore()
  return { w, h }
}

function drawFooterText(ctx, text, x, baseline, maxW, color, unit, align = 'left') {
  const fs = fitSize(ctx, F.regular, text, 17 * unit, maxW, 9 * unit)
  ctx.save()
  ctx.font = fontString(F.regular, fs)
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ctx.fillText(text, x, baseline)
  ctx.restore()
  return fs
}

function hline(ctx, x1, x2, y, color, unit) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, 1.5 * unit)
  ctx.beginPath()
  ctx.moveTo(x1, y)
  ctx.lineTo(x2, y)
  ctx.stroke()
  ctx.restore()
}

/* ─────────────────────────────── SPLIT ─────────────────────────────────── */

export function renderSplit(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const P = s.poster
  const T = P.theme
  const B = P.badge
  const landscape = w > h * 1.1
  const seam = 7 * unit

  const panel = landscape ? { x: 0, y: 0, w: Math.round(w * 0.42), h } : { x: 0, y: Math.round(h * 0.5), w, h: h - Math.round(h * 0.5) }
  const photo = landscape ? { x: panel.w, y: 0, w: w - panel.w, h } : { x: 0, y: 0, w, h: panel.y }
  paintPhoto(ctx, s, photo.x, photo.y, photo.w, photo.h)

  // Panel: theme colour (see-through over a blurred photo if opacity < 1) + faint sheen
  frostedBackdrop(ctx, s, panel.x, panel.y, panel.w, panel.h, unit)
  ctx.fillStyle = hexToRgba(T.band, s.sectionOpacity ?? 1)
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h)
  const sheen = ctx.createLinearGradient(panel.x, panel.y, panel.x + panel.w, panel.y + panel.h)
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)')
  sheen.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = sheen
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h)
  ctx.fillStyle = T.accent
  if (landscape) ctx.fillRect(panel.w - seam, 0, seam, h)
  else ctx.fillRect(0, panel.y, w, seam)

  const p = landscape ? panel.w * 0.1 : w * 0.065
  const ix = panel.x + p
  const iw = panel.w - p * 2 - (landscape ? seam : 0)
  let y = panel.y + (landscape ? p : p * 0.75 + seam)

  // Logo: top of the panel (landscape) or over the photo (tall canvases)
  if (landscape) {
    const box = placeLogo(ctx, s, ix, y, iw * 0.78, h * 0.15)
    if (box.h) y += box.h + 12 * unit
    y += drawTagline(ctx, s, ix, y, iw, 'rgba(255,255,255,0.85)', unit)
    y += 40 * unit
  } else if (s.logoImage) {
    const shade = ctx.createLinearGradient(0, 0, 0, photo.h * 0.4)
    shade.addColorStop(0, 'rgba(0,0,0,0.4)')
    shade.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, photo.h * 0.4)
    const lx = w * 0.05
    const box = placeLogo(ctx, s, lx, h * 0.04, w * 0.42, photo.h * 0.24)
    drawTagline(ctx, s, lx, h * 0.04 + box.h + 8 * unit, w * 0.5, '#FFFFFF', unit)
  }

  // Category: stacked in the panel (landscape) or as a pill on the photo edge
  if (B.enabled && (B.label || B.value)) {
    if (landscape) {
      ctx.fillStyle = T.accent
      ctx.fillRect(ix, y, 52 * unit, 5 * unit)
      y += 5 * unit + 20 * unit
      if (B.label) {
        const ls = 17 * unit
        ctx.save()
        ctx.font = fontString(F.medium, ls)
        setLetterSpacing(ctx, ls * 0.14)
        ctx.fillStyle = T.accent
        ctx.textBaseline = 'alphabetic'
        ctx.fillText(B.label.replace(/:\s*$/, '').toUpperCase(), ix, y + ls)
        ctx.restore()
        y += ls * 1.8
      }
      if (B.value) {
        const vs = fitSize(ctx, F.bold, B.value, 36 * unit, iw, 14 * unit)
        ctx.save()
        ctx.font = fontString(F.bold, vs)
        ctx.fillStyle = '#FFFFFF'
        ctx.textBaseline = 'alphabetic'
        ctx.fillText(B.value, ix, y + vs * 0.95)
        ctx.restore()
        y += vs * 1.25
      }
      y += 34 * unit
    } else {
      const size = 22
      const pillH = size * unit * 2.2
      categoryPill(ctx, B, ix, panel.y - pillH / 2 + seam / 2, unit, {
        bg: T.accent,
        labelColor: hexToRgba(T.badgeText, 0.75),
        valueColor: T.badgeText,
        size,
      })
      y += pillH / 2
    }
  }

  // Bottom stack: footer, supporter, rule
  let bottom = panel.y + panel.h - p * (landscape ? 0.75 : 0.55)
  const footerText = (P.footerText || '').trim()
  if (footerText) {
    const fs = drawFooterText(ctx, footerText, ix, bottom, iw, 'rgba(255,255,255,0.6)', unit)
    bottom -= fs + 22 * unit
  }
  if (P.supporter.enabled) {
    const col = { label: T.accent, name: '#FFFFFF', web: 'rgba(255,255,255,0.7)' }
    const sh = supporterBlock(ctx, P.supporter, ix, bottom, iw, 'left', col, unit, true)
    bottom -= sh + 26 * unit
    hline(ctx, ix, ix + iw, bottom, 'rgba(255,255,255,0.22)', unit)
    bottom -= 30 * unit
  }

  // Quote fills the remaining space, vertically centred
  const room = Math.max(bottom - y, 60 * unit)
  const Q = fitQuote(ctx, s, iw, room, s.fontSize * (landscape ? 0.6 : 0.56) * unit, unit)
  drawQuote(ctx, s, Q, ix, y + (room - Q.total) / 2, iw, {
    color: s.textColor,
    nameColor: T.accent,
    noteColor: 'rgba(255,255,255,0.78)',
    unit,
  })
}

/* ────────────────────────────── EDITORIAL ──────────────────────────────── */

export function renderEditorial(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const P = s.poster
  const B = P.badge
  const brand = P.theme.ink ?? s.colors.brand // category colour on light surfaces
  const landscape = w > h * 1.1
  const m = Math.min(w, h) * 0.045

  frostedBackdrop(ctx, s, 0, 0, w, h, unit)
  ctx.fillStyle = hexToRgba('#F6F4EE', s.sectionOpacity ?? 1)
  ctx.fillRect(0, 0, w, h)

  const photo = landscape ? { x: w * 0.47, y: m, w: w * 0.53 - m, h: h - m * 2 } : { x: m, y: m, w: w - m * 2, h: h * 0.52 }
  paintPhoto(ctx, s, photo.x, photo.y, photo.w, photo.h, 22 * unit)

  if (B.enabled && B.value) {
    const pillH = 22 * unit * 2.2
    categoryPill(ctx, B, photo.x + 24 * unit, photo.y + photo.h - pillH - 24 * unit, unit, {
      bg: brand,
      labelColor: 'rgba(255,255,255,0.75)',
      valueColor: '#FFFFFF',
    })
  }

  const x0 = landscape ? m * 1.7 : m * 1.5
  const cw = landscape ? photo.x - m * 1.4 - x0 : w - x0 * 2
  const supCol = { label: MUTED, name: INK, web: MUTED, ring: '#DDD8CB' }
  const footerText = (P.footerText || '').trim()
  let bottom = h - m * 1.2
  let y

  if (landscape) {
    y = m * 1.7
    const box = placeLogo(ctx, s, x0, y, cw * 0.62, h * 0.15)
    if (box.h) y += box.h + 10 * unit
    y += drawTagline(ctx, s, x0, y, cw, brand, unit)
    y += 36 * unit
    if (footerText) {
      const fs = drawFooterText(ctx, footerText, x0, bottom, cw, MUTED, unit)
      bottom -= fs + 20 * unit
    }
    if (P.supporter.enabled) {
      const sh = supporterBlock(ctx, P.supporter, x0, bottom, cw, 'left', supCol, unit, true)
      bottom -= sh + 24 * unit
    }
    hline(ctx, x0, x0 + cw, bottom, '#DDD8CB', unit)
    bottom -= 30 * unit
  } else {
    // Tall canvases: logo left + supporter right on one row at the bottom
    y = photo.y + photo.h + m * 0.9
    if (footerText) {
      const fs = drawFooterText(ctx, footerText, x0, bottom, cw, MUTED, unit)
      bottom -= fs + 18 * unit
    }
    const supW = cw * 0.46
    let rowH = 0
    if (P.supporter.enabled) rowH = supporterBlock(ctx, P.supporter, x0 + cw - supW, bottom, supW, 'right', supCol, unit, true)
    if (s.logoImage) {
      const k = s.logoScale / 0.3
      const lb = fitBox(s.logoImage, cw * 0.4 * k, Math.max(rowH, 90 * unit) * k)
      placeLogo(ctx, s, x0, bottom - lb.h, cw * 0.4, Math.max(rowH, 90 * unit))
      rowH = Math.max(rowH, lb.h)
    }
    bottom -= rowH + 22 * unit
    hline(ctx, x0, x0 + cw, bottom, '#DDD8CB', unit)
    bottom -= 26 * unit
  }

  const room = Math.max(bottom - y, 60 * unit)
  const Q = fitQuote(ctx, s, cw, room, s.fontSize * 0.62 * unit, unit)
  drawQuote(ctx, s, Q, x0, y + (room - Q.total) / 2, cw, { color: INK, nameColor: brand, noteColor: MUTED, unit })
}

/* ──────────────────────────────── CARD ─────────────────────────────────── */

export function renderCard(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const P = s.poster
  const T = P.theme
  const B = P.badge
  const brand = P.theme.ink ?? s.colors.brand // category colour on light surfaces
  const landscape = w > h * 1.1
  const pad = Math.min(w, h) * 0.05

  paintPhoto(ctx, s, 0, 0, w, h)

  // Soft shades for legibility: top band and a bottom band in the theme colour
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.3)
  top.addColorStop(0, 'rgba(0,0,0,0.42)')
  top.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, w, h * 0.3)
  const bandTop = h * (landscape ? 0.55 : 0.5)
  const bottomShade = ctx.createLinearGradient(0, bandTop, 0, h)
  bottomShade.addColorStop(0, hexToRgba(T.band, 0))
  bottomShade.addColorStop(0.55, hexToRgba(T.band, 0.7 * (s.sectionOpacity ?? 1)))
  bottomShade.addColorStop(1, hexToRgba(T.band, 0.92 * (s.sectionOpacity ?? 1)))
  ctx.fillStyle = bottomShade
  ctx.fillRect(0, bandTop, w, h - bandTop)

  // Logo + tagline (top-left)
  if (s.logoImage) {
    const box = placeLogo(ctx, s, pad, pad, w * 0.3, h * 0.16)
    drawTagline(ctx, s, pad, pad + box.h + 8 * unit, w * 0.4, '#FFFFFF', unit)
  }

  // Category pill (top-right)
  if (B.enabled && B.value) {
    categoryPill(ctx, B, w - pad, pad, unit, {
      bg: hexToRgba(T.band, 0.72),
      border: hexToRgba(T.accent, 0.9),
      labelColor: T.accent,
      valueColor: '#FFFFFF',
      anchor: 'right',
    })
  }

  // Footer text along the bottom
  const footerText = (P.footerText || '').trim()
  let bottom = h - pad * 0.8
  if (footerText) {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 8 * unit
    const fs = drawFooterText(ctx, footerText, pad, bottom, w * 0.6, 'rgba(255,255,255,0.9)', unit)
    ctx.restore()
    bottom -= fs + 22 * unit
  }

  // Supporter: right column (landscape) or above the card (tall canvases)
  const supW = landscape ? w * 0.25 : w * 0.55
  const supCol = { label: T.accent, name: '#FFFFFF', web: 'rgba(255,255,255,0.8)' }
  let cardBottom = bottom
  if (P.supporter.enabled) {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 10 * unit
    const sh = supporterBlock(ctx, P.supporter, w - pad - supW, bottom, supW, 'right', supCol, unit, true)
    ctx.restore()
    if (!landscape) cardBottom = bottom - sh - 28 * unit
  }

  // White quote card with an accent bar and a large quote mark
  const cardW = landscape ? Math.min(w * 0.6, w - pad * 3 - supW) : w - pad * 2
  const cp = 40 * unit
  const bar = 8 * unit
  const innerW = cardW - cp * 2 - bar
  const markSize = 96 * unit
  const markH = s.quote.trim() ? markSize * 0.42 : 0
  const maxCardH = h * (landscape ? 0.5 : 0.42)
  const Q = fitQuote(ctx, s, innerW, maxCardH - cp * 2 - markH, s.fontSize * 0.56 * unit, unit, { marks: false })
  if (!Q.total) return
  const cardH = cp * 2 + markH + Q.total
  const cx = pad
  const cy = cardBottom - cardH

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 30 * unit
  ctx.shadowOffsetY = 8 * unit
  roundRect(ctx, cx, cy, cardW, cardH, 18 * unit)
  ctx.fillStyle = hexToRgba('#FFFFFF', 0.96 * (s.sectionOpacity ?? 1))
  ctx.fill()
  ctx.restore()
  ctx.save()
  roundRect(ctx, cx, cy, cardW, cardH, 18 * unit)
  ctx.clip()
  ctx.fillStyle = brand
  ctx.fillRect(cx, cy, bar, cardH)
  ctx.restore()

  const tx = cx + bar + cp
  if (markH) {
    ctx.save()
    ctx.font = fontString(s.quoteMarkFont, markSize)
    ctx.fillStyle = T.accent
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('“', tx - 4 * unit, cy + cp + markSize * 0.62)
    ctx.restore()
  }
  drawQuote(ctx, s, Q, tx, cy + cp + markH, innerW, { color: INK, nameColor: brand, noteColor: MUTED, unit })
}

/* ───────────────────── shared column layout (new templates) ────────────── */

/**
 * Lay out a column inside `box` ({ x, w, top, bottom }):
 *   logo (+tagline) → stacked category → … quote … → rule → supporter → footer
 * Options: align ('left' | 'center'), light (dark text for light surfaces),
 * logo / category (false to skip), mark (big quote glyph), quoteAnchor
 * ('middle' | 'bottom'), quoteScale, maxLogoH, shadow, unit.
 */
function stackColumn(ctx, s, box, o) {
  const { unit } = o
  const P = s.poster
  const T = P.theme
  const B = P.badge
  const center = o.align === 'center'
  const align = center ? 'center' : 'left'
  const ax = center ? box.x + box.w / 2 : box.x
  const ink = T.ink ?? s.colors.brand
  const col = o.light
    ? { text: INK, name: ink, note: MUTED, footer: MUTED, rule: '#DDD8CB', catLabel: ink, catValue: INK, tagline: ink, sup: { label: MUTED, name: INK, web: MUTED, ring: '#DDD8CB' } }
    : {
        text: s.textColor,
        name: T.accent,
        note: 'rgba(255,255,255,0.8)',
        footer: 'rgba(255,255,255,0.65)',
        rule: 'rgba(255,255,255,0.25)',
        catLabel: T.accent,
        catValue: '#FFFFFF',
        tagline: 'rgba(255,255,255,0.88)',
        sup: { label: T.accent, name: '#FFFFFF', web: 'rgba(255,255,255,0.72)' },
      }
  const withShadow = (fn) => {
    ctx.save()
    if (o.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = 10 * unit
    }
    fn()
    ctx.restore()
  }

  let y = box.top
  if (o.logo !== false && s.logoImage) {
    const maxH = o.maxLogoH ?? box.w * 0.25
    const k = s.logoScale / 0.3
    const lb = fitBox(s.logoImage, box.w * 0.7 * k, maxH * k)
    placeLogo(ctx, s, center ? ax - lb.w / 2 : box.x, y, box.w * 0.7, maxH)
    y += lb.h + 10 * unit
    withShadow(() => (y += drawTagline(ctx, s, ax, y, box.w, col.tagline, unit, align)))
    y += 30 * unit
  }

  if (o.category !== false && B.enabled && (B.label || B.value)) {
    ctx.fillStyle = T.accent
    ctx.fillRect(center ? ax - 26 * unit : box.x, y, 52 * unit, 5 * unit)
    y += 25 * unit
    ctx.save()
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    if (o.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = 10 * unit
    }
    if (B.label) {
      const ls = 16 * unit
      ctx.font = fontString(F.medium, ls)
      setLetterSpacing(ctx, ls * 0.14)
      ctx.fillStyle = col.catLabel
      ctx.fillText(B.label.replace(/:\s*$/, '').toUpperCase(), ax, y + ls)
      setLetterSpacing(ctx, 0)
      y += ls * 1.8
    }
    if (B.value) {
      const vs = fitSize(ctx, F.bold, B.value, 32 * unit, box.w, 14 * unit)
      ctx.font = fontString(F.bold, vs)
      ctx.fillStyle = col.catValue
      ctx.fillText(B.value, ax, y + vs * 0.95)
      y += vs * 1.25
    }
    ctx.restore()
    y += 30 * unit
  }

  // Bottom stack
  let bottom = box.bottom
  const footerText = (P.footerText || '').trim()
  if (footerText) {
    let fs = 0
    withShadow(() => (fs = drawFooterText(ctx, footerText, ax, bottom, box.w, col.footer, unit, align)))
    bottom -= fs + 20 * unit
  }
  if (P.supporter.enabled) {
    let sh = 0
    withShadow(() => (sh = supporterBlock(ctx, P.supporter, box.x, bottom, box.w, align, col.sup, unit, true)))
    bottom -= sh + 24 * unit
    const rw = center ? Math.min(box.w, 220 * unit) : box.w
    hline(ctx, ax - (center ? rw / 2 : 0), ax + (center ? rw / 2 : rw), bottom, col.rule, unit)
    bottom -= 28 * unit
  }

  // Quote
  const markSize = o.mark ? 120 * unit : 0
  const room = Math.max(bottom - y, 60 * unit)
  const Q = fitQuote(ctx, s, box.w, room - markSize * 0.45, s.fontSize * (o.quoteScale ?? 0.6) * unit, unit, { marks: !o.mark })
  if (!Q.total) return
  const markH = o.mark ? markSize * 0.45 : 0
  const blockH = markH + Q.total
  let qy = o.quoteAnchor === 'bottom' ? bottom - blockH : y + (room - blockH) / 2
  if (o.mark) {
    ctx.save()
    ctx.globalAlpha = s.textOpacity ?? 1
    ctx.font = fontString(s.quoteMarkFont, markSize)
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = T.accent
    ctx.fillText('“', ax, qy + markSize * 0.66)
    ctx.restore()
    qy += markH
  }
  drawQuote(ctx, s, Q, ax, qy, box.w, { color: col.text, nameColor: col.name, noteColor: col.note, unit, align, shadow: o.shadow })
}

/** Fill a polygon with the theme colour (honours section opacity). */
function fillPoly(ctx, pts, color) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

/** Solid theme background; below 100% section opacity a blurred photo shows through. */
function themeBackground(ctx, s, w, h, unit) {
  const k = s.sectionOpacity ?? 1
  if (k < 1) frostedBackdrop(ctx, s, 0, 0, w, h, unit)
  ctx.fillStyle = hexToRgba(s.poster.theme.band, k)
  ctx.fillRect(0, 0, w, h)
}

/* ─────────────────────────────── FRAMED ────────────────────────────────── */

export function renderFramed(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const T = s.poster.theme
  const k = s.sectionOpacity ?? 1
  const edge = Math.min(w, h)
  paintPhoto(ctx, s, 0, 0, w, h)

  const top = ctx.createLinearGradient(0, 0, 0, h * 0.32)
  top.addColorStop(0, 'rgba(0,0,0,0.45)')
  top.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, w, h * 0.32)
  const shade = ctx.createLinearGradient(0, h * 0.35, 0, h)
  shade.addColorStop(0, hexToRgba(T.band, 0))
  shade.addColorStop(0.5, hexToRgba(T.band, 0.72 * k))
  shade.addColorStop(1, hexToRgba(T.band, 0.94 * k))
  ctx.fillStyle = shade
  ctx.fillRect(0, h * 0.35, w, h * 0.65)

  // Thin inset frame with accent corners
  const m = edge * 0.035
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 2.5 * unit
  ctx.strokeRect(m, m, w - m * 2, h - m * 2)
  ctx.strokeStyle = T.accent
  ctx.lineWidth = 6 * unit
  const c = 46 * unit
  for (const [x, y, dx, dy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    ctx.beginPath()
    ctx.moveTo(x, y + c * dy)
    ctx.lineTo(x, y)
    ctx.lineTo(x + c * dx, y)
    ctx.stroke()
  }
  ctx.restore()

  const inner = edge * 0.07
  const bx = m + inner
  stackColumn(ctx, s, { x: bx, w: w - bx * 2, top: m + inner * 0.8, bottom: h - m - inner * 0.55 }, {
    align: 'center',
    quoteAnchor: 'bottom',
    maxLogoH: h * 0.13,
    quoteScale: 0.58,
    shadow: true,
    unit,
  })
}

/* ────────────────────────────── DIAGONAL ───────────────────────────────── */

export function renderDiagonal(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const T = s.poster.theme
  const k = s.sectionOpacity ?? 1
  const landscape = w > h * 1.1
  const pad = Math.min(w, h) * 0.06
  paintPhoto(ctx, s, 0, 0, w, h)
  const band = hexToRgba(T.band, k)

  if (landscape) {
    const a = w * 0.56
    const b = w * 0.44
    const st = 16 * unit
    fillPoly(ctx, [[0, 0], [a, 0], [b, h], [0, h]], band)
    fillPoly(ctx, [[a, 0], [a + st, 0], [b + st, h], [b, h]], T.accent)
    stackColumn(ctx, s, { x: pad, w: b - pad * 1.6, top: pad, bottom: h - pad * 0.7 }, { maxLogoH: h * 0.14, unit })
  } else {
    const yl = h * 0.46
    const yr = h * 0.56
    const st = 14 * unit
    fillPoly(ctx, [[0, yl], [w, yr], [w, h], [0, h]], band)
    fillPoly(ctx, [[0, yl - st], [w, yr - st], [w, yr], [0, yl]], T.accent)
    // Logo sits on the photo, with a soft shade
    if (s.logoImage) {
      const sh = ctx.createLinearGradient(0, 0, 0, h * 0.25)
      sh.addColorStop(0, 'rgba(0,0,0,0.42)')
      sh.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = sh
      ctx.fillRect(0, 0, w, h * 0.25)
      const lb = placeLogo(ctx, s, pad, pad * 0.8, w * 0.42, h * 0.11)
      drawTagline(ctx, s, pad, pad * 0.8 + lb.h + 8 * unit, w * 0.5, '#FFFFFF', unit)
    }
    stackColumn(ctx, s, { x: pad, w: w - pad * 2, top: yr + pad * 0.3, bottom: h - pad * 0.6 }, { logo: false, quoteScale: 0.56, unit })
  }
}

/* ─────────────────────────────── CIRCLE ────────────────────────────────── */

export function renderCircle(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const P = s.poster
  const T = P.theme
  const B = P.badge
  const landscape = w > h * 1.1
  const pad = Math.min(w, h) * 0.06
  themeBackground(ctx, s, w, h, unit)

  // Soft accent glow for depth
  const glow = ctx.createRadialGradient(w, 0, 0, w, 0, Math.max(w, h) * 0.7)
  glow.addColorStop(0, hexToRgba(T.accent, 0.14))
  glow.addColorStop(1, hexToRgba(T.accent, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  const cx = landscape ? w * 0.72 : w / 2
  const cy = landscape ? h / 2 : h * 0.33
  const r = landscape ? Math.min(h * 0.38, w * 0.24) : Math.min(w * 0.3, h * 0.22)

  // Photo inside the circle, with an accent ring and a dot
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  paintPhoto(ctx, s, cx - r, cy - r, r * 2, r * 2)
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = T.accent
  ctx.lineWidth = 6 * unit
  ctx.beginPath()
  ctx.arc(cx, cy, r + 16 * unit, -Math.PI * 0.15, Math.PI * 1.35)
  ctx.stroke()
  const ang = -Math.PI * 0.15
  ctx.fillStyle = T.accent
  ctx.beginPath()
  ctx.arc(cx + Math.cos(ang) * (r + 16 * unit), cy + Math.sin(ang) * (r + 16 * unit), 13 * unit, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  if (landscape) {
    stackColumn(ctx, s, { x: pad, w: cx - r - 60 * unit - pad, top: pad, bottom: h - pad * 0.7 }, { maxLogoH: h * 0.14, unit })
  } else {
    if (s.logoImage) placeLogo(ctx, s, pad, pad * 0.8, w * 0.3, h * 0.08)
    if (B.enabled && B.value) {
      categoryPill(ctx, B, w - pad, pad * 0.8, unit, {
        bg: hexToRgba(T.accent, 0.16),
        border: T.accent,
        labelColor: T.accent,
        valueColor: '#FFFFFF',
        anchor: 'right',
        size: 18,
      })
    }
    stackColumn(ctx, s, { x: pad, w: w - pad * 2, top: cy + r + 46 * unit, bottom: h - pad * 0.6 }, {
      align: 'center',
      logo: false,
      category: false,
      quoteScale: 0.56,
      unit,
    })
  }
}

/* ─────────────────────────────── MINIMAL ───────────────────────────────── */

export function renderMinimal(canvas, s) {
  const { ctx, w, h, unit } = setup(canvas, s)
  const T = s.poster.theme
  const landscape = w > h * 1.1
  const pad = Math.min(w, h) * 0.07
  themeBackground(ctx, s, w, h, unit)

  // Subtle texture: two soft accent glows + thin accent rules top and bottom
  for (const [gx, gy] of [[0, h], [w, 0]]) {
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(w, h) * 0.6)
    g.addColorStop(0, hexToRgba(T.accent, 0.1))
    g.addColorStop(1, hexToRgba(T.accent, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  ctx.fillStyle = T.accent
  ctx.fillRect(0, 0, w, 8 * unit)

  const bw = landscape ? w * 0.7 : w - pad * 2
  stackColumn(ctx, s, { x: (w - bw) / 2, w: bw, top: pad, bottom: h - pad * 0.6 }, {
    align: 'center',
    mark: true,
    maxLogoH: h * 0.12,
    quoteScale: 0.66,
    unit,
  })
}

export const PRO_RENDERERS = {
  split: renderSplit,
  editorial: renderEditorial,
  card: renderCard,
  framed: renderFramed,
  diagonal: renderDiagonal,
  circle: renderCircle,
  minimal: renderMinimal,
}
