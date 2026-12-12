/**
 * Noto Sans Devanagari advances (weight|size|text → px) for the chart packer's unit tests under the Devanagari label
 * script (chartScene.test.ts): the bundled faces in src/renderer/src/assets/fonts, declared as base.css declares them
 * (Inter, then Noto Sans Devanagari for U+0900–097F), measured in Electron's Chromium with an SVG <text> in the UI
 * family, tabular figures and getComputedTextLength(), as measure.ts measures for ChartView (DESIGN §4.3). Each graha's
 * abbreviation (display §2.1, `बृ` the alternative Jupiter) at 10 … 14 px in its chart weight (600, a transit token's
 * `t` prefix at 500) and the marker runs व, अ, वअ. Measured 2026-12-09 (U2 Wave 2A close); the same probe gave the
 * Latin table's `600|10|Ju` 11.922 and `400|10|12` 12.969 exactly. A Devanagari lookup that is not in the table throws,
 * so no width is guessed; a Latin run is Inter's (`interAny`).
 */
import type { TextWidth } from '../../../src/renderer/src/model/layout'
import { interAny } from './interAdvances'

/** Noto Sans Devanagari advances (weight|size|text → px), measured from src/renderer/src/assets/fonts (see header). */
export const NOTO_DEVA: Readonly<Record<string, number>> = {
  "500|10|tके": 11.266, "500|10|tगु": 9.203, "500|10|tचं": 9.922, "500|10|tबु": 9.266, "500|10|tबृ": 9.266,
  "500|10|tमं": 9.547, "500|10|tरा": 10.297, "500|10|tल": 10.375, "500|10|tश": 10.438, "500|10|tशु": 10.438,
  "500|10|tसू": 10.344, "500|11|tके": 12.391, "500|11|tगु": 10.125, "500|11|tचं": 10.922, "500|11|tबु": 10.188,
  "500|11|tबृ": 10.188, "500|11|tमं": 10.5, "500|11|tरा": 11.313, "500|11|tल": 11.406, "500|11|tश": 11.484,
  "500|11|tशु": 11.484, "500|11|tसू": 11.391, "500|12|tके": 13.516, "500|12|tगु": 11.031, "500|12|tचं": 11.906,
  "500|12|tबु": 11.109, "500|12|tबृ": 11.109, "500|12|tमं": 11.453, "500|12|tरा": 12.344, "500|12|tल": 12.438,
  "500|12|tश": 12.531, "500|12|tशु": 12.531, "500|12|tसू": 12.422, "500|13|tके": 14.641, "500|13|tगु": 11.953,
  "500|13|tचं": 12.906, "500|13|tबु": 12.031, "500|13|tबृ": 12.031, "500|13|tमं": 12.406, "500|13|tरा": 13.375,
  "500|13|tल": 13.484, "500|13|tश": 13.563, "500|13|tशु": 13.563, "500|13|tसू": 13.453, "500|14|tके": 15.781,
  "500|14|tगु": 12.875, "500|14|tचं": 13.891, "500|14|tबु": 12.953, "500|14|tबृ": 12.953, "500|14|tमं": 13.359,
  "500|14|tरा": 14.406, "500|14|tल": 14.516, "500|14|tश": 14.609, "500|14|tशु": 14.609, "500|14|tसू": 14.484,
  "600|10|अ": 8.203, "600|10|के": 8.063, "600|10|गु": 5.984, "600|10|चं": 6.719, "600|10|बु": 6.016,
  "600|10|बृ": 6.016, "600|10|मं": 6.313, "600|10|रा": 7.109, "600|10|ल": 7.156, "600|10|व": 5.875,
  "600|10|वअ": 14.063, "600|10|श": 7.297, "600|10|शु": 7.297, "600|10|सू": 7.156, "600|11|अ": 9.016,
  "600|11|के": 8.875, "600|11|गु": 6.578, "600|11|चं": 7.391, "600|11|बु": 6.625, "600|11|बृ": 6.625,
  "600|11|मं": 6.953, "600|11|रा": 7.813, "600|11|ल": 7.875, "600|11|व": 6.453, "600|11|वअ": 15.469,
  "600|11|श": 8.031, "600|11|शु": 8.031, "600|11|सू": 7.875, "600|12|अ": 9.828, "600|12|के": 9.688,
  "600|12|गु": 7.172, "600|12|चं": 8.063, "600|12|बु": 7.219, "600|12|बृ": 7.219, "600|12|मं": 7.578,
  "600|12|रा": 8.531, "600|12|ल": 8.594, "600|12|व": 7.047, "600|12|वअ": 16.875, "600|12|श": 8.75, "600|12|शु": 8.75,
  "600|12|सू": 8.594, "600|13|अ": 10.656, "600|13|के": 10.484, "600|13|गु": 7.766, "600|13|चं": 8.734,
  "600|13|बु": 7.828, "600|13|बृ": 7.828, "600|13|मं": 8.203, "600|13|रा": 9.234, "600|13|ल": 9.297,
  "600|13|व": 7.625, "600|13|वअ": 18.266, "600|13|श": 9.484, "600|13|शु": 9.484, "600|13|सू": 9.297,
  "600|14|अ": 11.469, "600|14|के": 11.297, "600|14|गु": 8.359, "600|14|चं": 9.406, "600|14|बु": 8.422,
  "600|14|बृ": 8.422, "600|14|मं": 8.844, "600|14|रा": 9.953, "600|14|ल": 10.016, "600|14|व": 8.219,
  "600|14|वअ": 19.672, "600|14|श": 10.219, "600|14|शु": 10.219, "600|14|सू": 10.016,
}

/**
 * The advance of a chart run as ChartView measures it: a run holding a Devanagari letter from the table (letter-spacing
 * added after every glyph, as Chromium draws it), else Inter's (`interAny`). Throws where a Devanagari run is absent.
 */
export const devaTW: TextWidth = (text, size, weight, ls = 0) => {
  if (!/[\u0900-\u097f]/.test(text)) return interAny(text, size, weight, ls)
  const v = NOTO_DEVA[`${weight}|${size}|${text}`]
  if (v === undefined) throw new Error(`no Noto Sans Devanagari advance for ${weight} ${size}px "${text}"`)
  return v + ls * [...text].length
}
