/**
 * Text on brand-colored buttons must be readable for any brand kit color.
 *
 * Run from frontend/:  node --test tests/*.test.mjs
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { load } from './load-tsx.mjs'

const { onBrandTextColor } = load('@/components/brand/brand-workspace')
const { StepColors } = load('@/components/kit/steps/step-colors')

/** WCAG 2.x AA for normal-size text. Button labels are 12-13px. */
const AA = 4.5
const WHITE = '#FFFFFF'
const INK = '#0B1220'

const LIGHT_COLORS = {
  white: '#FFFFFF',
  'pale yellow': '#FEF08A',
  yellow: '#FACC15',
  'light pink': '#F9A8D4',
  'sky blue': '#38BDF8',
  'light green': '#4ADE80',
  'light gray': '#A3A3A3',
  orange: '#F97316',
}

const DARK_COLORS = {
  black: '#000000',
  navy: '#0F172A',
  petrol: '#1E6E82',
  blue: '#2563EB',
  purple: '#7C3AED',
  red: '#DC2626',
}

// Computed here rather than imported, so the app's own math is not its own judge.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

function assertReadable(background, text) {
  const ratio = contrast(background, text)
  assert.ok(ratio >= AA, `${text} on ${background} is ${ratio.toFixed(2)}:1, needs ${AA}:1`)
}

function renderColorsStep(colors) {
  return renderToStaticMarkup(
    createElement(StepColors, { answers: { colors }, onChange() {}, brandName: 'Test' }),
  )
}

/** Colors and classes of the "Generate" button in the step's live preview. */
function previewButton(primary) {
  const preview = renderColorsStep([primary]).match(
    /style="--brand:(#\w{6});--on-brand:(#\w{6})">(?:(?!<button).)*<button class="([^"]*)"[^>]*>(?:(?!<\/button>).)*Generate<\/button>/s,
  )
  assert.ok(preview, 'live preview "Generate" button not found')
  return { background: preview[1], text: preview[2], classes: preview[3].split(/\s+/) }
}

describe('contrast helper', () => {
  it('matches known WCAG ratios', () => {
    assert.equal(contrast('#000000', '#FFFFFF').toFixed(2), '21.00')
    assert.equal(contrast('#767676', '#FFFFFF').toFixed(2), '4.54')
  })
})

describe('brand kit colors step: preview button', () => {
  it('takes its fill and label color from the brand', () => {
    const { background, classes } = previewButton('#FACC15')
    assert.equal(background, '#FACC15')
    assert.ok(classes.includes('bg-brand'))
    assert.ok(classes.includes('text-brand-foreground'))
  })

  for (const [name, hex] of Object.entries(LIGHT_COLORS)) {
    it(`has a readable, non-white label on ${name} (${hex})`, () => {
      const { background, text } = previewButton(hex)
      assert.notEqual(text.toUpperCase(), WHITE, `white label on light ${hex}`)
      assertReadable(background, text)
    })
  }

  for (const [name, hex] of Object.entries(DARK_COLORS)) {
    it(`has a readable label on ${name} (${hex})`, () => {
      const { background, text } = previewButton(hex)
      assertReadable(background, text)
    })
  }
})

describe('brand kit colors step: curated swatches', () => {
  const swatches = [...renderColorsStep([]).matchAll(/title="(#\w{6})"/g)].map((match) => match[1])

  it('offers swatches', () => assert.ok(swatches.length > 0))

  for (const hex of swatches) {
    it(`gives a readable label on ${hex}`, () => assertReadable(hex, onBrandTextColor(hex)))
  }
})

describe('onBrandTextColor', () => {
  it('is never less readable than white or ink, across the color space', () => {
    const steps = [0, 51, 102, 153, 204, 255].map((v) => v.toString(16).padStart(2, '0'))
    const failures = []
    for (const r of steps) {
      for (const g of steps) {
        for (const b of steps) {
          const hex = `#${r}${g}${b}`.toUpperCase()
          const chosen = contrast(hex, onBrandTextColor(hex))
          const best = Math.max(contrast(hex, WHITE), contrast(hex, INK))
          if (chosen < best - 1e-9) failures.push(`${hex} ${chosen.toFixed(2)} < ${best.toFixed(2)}`)
        }
      }
    }
    assert.equal(
      failures.length,
      0,
      `${failures.length} of 216 colors get the worse label color, e.g. ${failures.slice(0, 5).join('; ')}`,
    )
  })
})
