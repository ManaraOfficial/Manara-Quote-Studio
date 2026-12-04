/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  BRAND CONFIGURATION — Manara Foundation
 *  Edit this file to change branding. Nothing else needs to change.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const MANARA_GREEN = '#376C38'

const brandConfig = {
  /** Shown in the app header. */
  brandName: 'Manara Quote Studio',

  organization: {
    name: 'Manara Foundation',
  },

  /** Supporting organisation — shown in the app and (optionally) in the image footer. */
  supporter: {
    name: 'Menschen im Dialog e.V.',
    url: 'https://www.menschen-im-dialog.de/',
    logo: '/brand/menschen-im-dialog.png', // transparent PNG
  },

  /**
   * Standard Manara logos — transparent PNGs in /public/brand.
   * `full` = figures + "Manara FOUNDATION" wordmark, `icon` = figures only.
   */
  logos: {
    full: {
      green: '/brand/manara-logo-green.png',
      white: '/brand/manara-logo-white.png',
      black: '/brand/manara-logo-black.png',
    },
    icon: {
      green: '/brand/manara-icon-green.png',
      white: '/brand/manara-icon-white.png',
      black: '/brand/manara-icon-black.png',
    },
  },

  /** Logo colour choices (used for the standard logo and to recolour uploads). */
  logoColors: [
    { value: 'green', label: 'Green', color: MANARA_GREEN },
    { value: 'white', label: 'White', color: '#FFFFFF' },
    { value: 'black', label: 'Black', color: '#111111' },
  ],

  /** Core palette. Used for the default gradient, accents and UI highlights. */
  colors: {
    primary: '#16301A', // deep forest
    secondary: MANARA_GREEN, // Manara green
    accent: '#A8D5A2', // soft leaf green (quote mark / bar)
    brand: MANARA_GREEN,
    light: '#FFFFFF',
    dark: '#0A0A0A',
  },

  /** Quick-select text colours (Quote tab). */
  textColors: ['#FFFFFF', '#F3F7EF', '#A8D5A2', MANARA_GREEN, '#111111'],

  /** Quick-select overlay tints (Photo tab). */
  overlayTints: [
    { name: 'Black', color: '#000000' },
    { name: 'Forest', color: '#16301A' },
    { name: 'Manara green', color: MANARA_GREEN },
    { name: 'White', color: '#FFFFFF' },
  ],

  /**
   * Font pairings. `quote` styles the main text, `author` the attribution.
   * Families must be loaded in index.html (Google Fonts link) or be system fonts.
   */
  fonts: {
    sans: {
      label: 'Modern Sans',
      quote: { family: 'Inter', weight: 600, style: 'normal', uppercase: false, lineHeight: 1.25 },
      author: { family: 'Inter', weight: 500, style: 'normal' },
    },
    serif: {
      label: 'Classic Serif',
      quote: { family: 'Playfair Display', weight: 500, style: 'italic', uppercase: false, lineHeight: 1.3 },
      author: { family: 'Inter', weight: 500, style: 'normal' },
    },
    display: {
      label: 'Bold Display',
      quote: { family: 'Montserrat', weight: 800, style: 'normal', uppercase: true, lineHeight: 1.12 },
      author: { family: 'Inter', weight: 600, style: 'normal' },
    },
    friendly: {
      label: 'Friendly',
      quote: { family: 'Poppins', weight: 600, style: 'normal', uppercase: false, lineHeight: 1.25 },
      author: { family: 'Inter', weight: 500, style: 'normal' },
    },
    book: {
      label: 'Book Serif',
      quote: { family: 'Lora', weight: 600, style: 'normal', uppercase: false, lineHeight: 1.3 },
      author: { family: 'Inter', weight: 500, style: 'normal' },
    },
    elegant: {
      label: 'Elegant',
      quote: { family: 'Cormorant Garamond', weight: 600, style: 'italic', uppercase: false, lineHeight: 1.15 },
      author: { family: 'Inter', weight: 500, style: 'normal' },
    },
    condensed: {
      label: 'Condensed',
      quote: { family: 'Oswald', weight: 600, style: 'normal', uppercase: true, lineHeight: 1.15 },
      author: { family: 'Inter', weight: 600, style: 'normal' },
    },
    handwritten: {
      label: 'Handwritten',
      quote: { family: 'Caveat', weight: 700, style: 'normal', uppercase: false, lineHeight: 1.1 },
      author: { family: 'Inter', weight: 500, style: 'normal' },
    },
    nepali: {
      label: 'नेपाली (Nepali)',
      quote: { family: 'Mukta', weight: 600, style: 'normal', uppercase: false, lineHeight: 1.4 },
      author: { family: 'Mukta', weight: 500, style: 'normal' },
    },
  },

  /** Font used for the decorative quote-mark glyph. */
  quoteMarkFont: { family: 'Playfair Display', weight: 600, style: 'normal' },

  /** Fonts for the header / footer bands. */
  bandFonts: {
    title: { family: 'Montserrat', weight: 700, style: 'normal' },
    subtitle: { family: 'Inter', weight: 400, style: 'italic' },
    credit: { family: 'Inter', weight: 500, style: 'normal' },
  },

  /** Header/footer band looks. `logo` = which Manara colour suits the band. */
  bandStyles: {
    light: { label: 'Light', bg: 'rgba(255,255,255,0.88)', title: MANARA_GREEN, text: '#16301A', logo: 'green', shadow: false },
    brand: { label: 'Green', bg: 'rgba(55,108,56,0.94)', title: '#FFFFFF', text: '#F3F7EF', logo: 'white', shadow: false },
    dark: { label: 'Dark', bg: 'rgba(0,0,0,0.55)', title: '#FFFFFF', text: '#F3F7EF', logo: 'white', shadow: false },
    clear: { label: 'Clear', bg: null, title: '#FFFFFF', text: '#FFFFFF', logo: 'white', shadow: true },
  },

  /** Colour themes for the "Poster" layout (bottom band, accent, badge). */
  posterThemes: {
    navy: { label: 'Navy', band: '#0B2540', accent: '#F4B740', badgeBottom: '#1D7F8C', badgeText: '#0B2540' },
    green: { label: 'Green', band: '#12301A', accent: '#F4B740', badgeBottom: MANARA_GREEN, badgeText: '#12301A' },
    charcoal: { label: 'Charcoal', band: '#141414', accent: '#F4B740', badgeBottom: MANARA_GREEN, badgeText: '#141414' },
  },

  /**
   * Prebuilt templates (Photo tab → Template). Picking one switches the layout
   * and applies `settings` (any keys of `defaults` below). Your texts and
   * photo are kept. Add your own by copying an entry.
   */
  templates: [
    {
      id: 'poster-bold',
      label: 'Bold poster',
      hint: 'White glow, round badge, gold author',
      settings: { layout: 'poster', posterStyle: 'bold', logoColor: 'green', topFade: true, posterTheme: 'navy', font: 'sans', overlayOpacity: 0 },
    },
    {
      id: 'poster-glass',
      label: 'Glass poster',
      hint: 'White logo, glass badge, minimal footer',
      settings: { layout: 'poster', posterStyle: 'glass', logoColor: 'white', topFade: true, posterTheme: 'navy', font: 'sans', overlayOpacity: 0 },
    },
    {
      id: 'split',
      label: 'Split panel',
      hint: 'Solid brand panel beside the photo',
      settings: { layout: 'poster', posterStyle: 'split', logoColor: 'white', posterTheme: 'navy', font: 'sans', overlayOpacity: 0, textColor: '#FFFFFF' },
    },
    {
      id: 'editorial',
      label: 'Editorial',
      hint: 'Light paper look, rounded photo, serif quote',
      settings: { layout: 'poster', posterStyle: 'editorial', logoColor: 'green', posterTheme: 'green', font: 'serif', overlayOpacity: 0 },
    },
    {
      id: 'card',
      label: 'Quote card',
      hint: 'Full photo with a white quote card',
      settings: { layout: 'poster', posterStyle: 'card', logoColor: 'white', posterTheme: 'navy', font: 'serif', overlayOpacity: 0 },
    },
    {
      id: 'framed',
      label: 'Framed',
      hint: 'Full photo, thin frame with accent corners, centred text',
      settings: { layout: 'poster', posterStyle: 'framed', logoColor: 'white', posterTheme: 'navy', font: 'serif', overlayOpacity: 0, textColor: '#FFFFFF' },
    },
    {
      id: 'diagonal',
      label: 'Diagonal',
      hint: 'Slanted colour panel with an accent stripe',
      settings: { layout: 'poster', posterStyle: 'diagonal', logoColor: 'white', posterTheme: 'navy', font: 'sans', overlayOpacity: 0, textColor: '#FFFFFF' },
    },
    {
      id: 'circle',
      label: 'Circle photo',
      hint: 'Photo in a circle with an accent ring',
      settings: { layout: 'poster', posterStyle: 'circle', logoColor: 'white', posterTheme: 'navy', font: 'sans', overlayOpacity: 0, textColor: '#FFFFFF' },
    },
    {
      id: 'minimal',
      label: 'Minimal',
      hint: 'Typographic — no photo needed',
      settings: { layout: 'poster', posterStyle: 'minimal', logoColor: 'white', posterTheme: 'navy', font: 'serif', overlayOpacity: 0, textColor: '#FFFFFF' },
    },
    {
      id: 'centered',
      label: 'Centered quote',
      hint: 'Big centred quote with bands',
      settings: { layout: 'centered', logoColor: 'white', font: 'serif', overlayOpacity: 0.3, align: 'center' },
    },
  ],

  /**
   * Project categories for the badge dropdown. Picking one also updates the
   * "text after the author" and the footer line — unless you've edited them.
   * Add or rename categories here.
   *
   * Optional `theme` overrides the poster colours while that category is
   * selected: accent (highlights, author name, badge, bars), badgeBottom,
   * badgeValue (glass badge text) and ink (accent on light surfaces).
   */
  categories: [
    {
      value: 'CURIOUS MINDS',
      authorNote: 'Curious Minds Learning Initiative',
      footer: 'Manara Foundation • Curious Minds Educational Program • Nepal',
    },
    {
      value: 'PROJECT 28',
      theme: { accent: '#F472B6', badgeBottom: '#BE185D', badgeValue: '#FCE7F3', ink: '#BE185D' }, // pink
      authorNote: 'Project 28',
      footer: 'Manara Foundation • Project 28 • Nepal',
    },
    {
      value: 'CECS',
      authorNote: 'CECS',
      footer: 'Manara Foundation • CECS • Nepal',
    },
  ],

  /** Starting values for every control (also what "Reset" restores). */
  defaults: {
    template: 'poster-bold', // id from `templates`
    layout: 'poster', // 'poster' | 'centered'
    posterStyle: 'bold', // 'bold' | 'glass'
    aspect: 'classic', // key of ASPECT_PRESETS
    overlayOpacity: 0, // 0 – 0.85
    overlayColor: '#000000',
    quote: 'The important thing is not to stop questioning. Curiosity has its own reason for existing.',
    author: '— Manara Foundation',
    font: 'sans', // key of `fonts`
    fontSize: 72, // px at a 1080px short edge (scales with canvas)
    align: 'center', // 'left' | 'center' | 'right'
    textColor: '#FFFFFF',
    decoration: 'icon', // 'none' | 'bar' | 'icon'
    textShadow: true,

    logoSource: 'manara', // 'manara' | 'custom'
    logoVariant: 'full', // 'full' | 'icon'
    logoColor: 'green', // 'green' | 'white' | 'black'
    logoPosition: 'top-center', // centered layout only (poster = top-left)
    logoScale: 0.3, // fraction of the canvas short edge
    logoOpacity: 1,

    headerOn: false,
    headline: 'Gemeinsam für Nepal',
    subheadline: 'A message from the Manara Foundation',
    footerOn: true,
    credit: 'A Manara Foundation initiative · Supported by Menschen im Dialog e.V.',
    bandStyle: 'light', // key of `bandStyles`
    footerManaraLogo: false, // also put the Manara logo in the footer band

    // Poster layout
    posterTheme: 'navy', // key of `posterThemes`
    authorNote: 'Curious Minds Learning Initiative',
    tagline: '',
    topFade: true,
    badgeOn: true,
    badgeLabel: 'PROJECT CATEGORY:',
    badgeValue: 'CURIOUS MINDS',
    supporterOn: true,
    supportLabel: 'SUPPORTED BY',
    supportWebsite: 'menschen-im-dialog.de',
    supportName: 'MENSCHEN\nIM DIALOG e.V.',
    footerText: 'Manara Foundation • Curious Minds Educational Program • Nepal',
  },
}

/** Export presets — true pixel resolutions. */
export const ASPECT_PRESETS = {
  square: { label: 'Square', ratio: '1:1', width: 1080, height: 1080 },
  portrait: { label: 'Portrait', ratio: '4:5', width: 1080, height: 1350 },
  classic: { label: 'Landscape', ratio: '4:3', width: 1440, height: 1080 },
  landscape: { label: 'Wide', ratio: '16:9', width: 1920, height: 1080 },
}

export const LOGO_POSITIONS = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-center', label: 'Top Center' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-center', label: 'Bottom Center' },
  { value: 'bottom-right', label: 'Bottom Right' },
]

export default brandConfig
