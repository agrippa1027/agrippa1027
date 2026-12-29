// Edit the image descriptions in README.md, then run node assets/render.mjs.
// Uses HarfBuzz (hb-view) and Maple Mono NF from ~/Library/Fonts or MAPLE_FONT_DIR.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const fonts = process.env.MAPLE_FONT_DIR || join(homedir(), 'Library', 'Fonts')
const markdown = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const labels = new Map(
  [...markdown.matchAll(/!\[([^\]]+)\]\(assets\/([\w-]+)\.svg\)/g)]
    .map(([, text, name]) => [name, text.trim()])
)

// Outline only the letters we use so viewers don't need to install the font.
function outline(text, weight) {
  if (!text) return []
  const font = join(fonts, `MapleMono-NF-${weight}.ttf`)
  const svg = execFileSync('hb-view', [
    font, '--text=' + text, '--font-size=1000', '--margin=0', '--output-format=svg',
  ], { encoding: 'utf8' })
  const paths = new Map()
  for (const [, id, d] of svg.matchAll(/<g id="([^"]+)">\s*<path d="([^"]+)"/g)) {
    paths.set(id, d.trim().replace(/-?[\d.]+/g, n => Math.round(+n))
      .replace(/\s*([A-Z])\s*/g, '$1').replaceAll(' -', '-'))
  }
  const letters = [...svg.matchAll(/<use xlink:href="#([^"]+)"/g)].map(([, id]) => paths.get(id))
  if (letters.length !== text.length) throw Error(`Expected monospaced text in “${text}”`)
  return letters
}

function render(name, { prefixWords = 0, marker = false, nav = false, gap = 0, height = 25 } = {}) {
  const label = labels.get(name)
  if (!label) throw Error(`Missing image description for ${name}.svg`)
  const end = label.replace(/[.!?]$/, '').length
  // The marker covers the employer. Project links skip their introductory words.
  const plain = marker ? label.slice(0, label.lastIndexOf(' ') + 1)
    : label.slice(0, end).match(/\S+\s*/g).slice(0, prefixWords).join('')
  const accent = label.slice(plain.length, end)
  const text = marker ? plain + accent.toUpperCase() + label.slice(end) : label
  const letters = outline(text, 'Medium')
  letters.splice(plain.length, accent.length, ...outline(text.slice(plain.length, end), 'SemiBold'))
  const defs = new Map()
  const uses = []
  letters.forEach((path, i) => {
    if (text[i] === ' ') return
    if (!path) throw Error(`Missing glyph in “${text}”`)
    const active = i >= plain.length && i < end
    const id = 'g' + text.codePointAt(i) + (active ? 'b' : '')
    defs.set(id, `    <path id="${id}" d="${path}"/>`)
    const x = 600 * i + (marker && i >= end ? 300 : 0)
    uses.push(`    <use href="#${id}" x="${x}"${active ? ' class="link"' : ''}/>`)
  })

  // Maple Mono has a 600-unit advance at 1000 units per em.
  const step = 8.55
  const width = Math.ceil(step * text.length + gap)
  const start = +(step * plain.length).toFixed(2)
  const length = step * accent.length
  const linkLight = nav ? '#36334e' : '#286983'
  const linkDark = nav ? '#dadada' : '#87afaf'
  let paint = ''
  if (marker) {
    paint = `<path fill="#e37d78" transform="translate(${start-4} 1) scale(${((length+8)/100).toFixed(4)} .195)" d="M0 6 17 4 26 6 63 0 100 3 99 35 100 96 73 94 37 100 1 96 2 48Z"/>`
  } else if (accent) {
    paint = `<path class="brush" transform="translate(${start} 21) scale(${(length/100).toFixed(4)} .033)" d="M0 30 21 25 26 5 58 22 75 12 100 35 97 87 64 74 22 100 0 94Z"/>`
  }

  const title = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${title}</title>
  <style>
    svg { fill: #514e68 }
    .link { fill: ${marker ? '#1c1c1c' : linkLight} }
    .brush { fill: #b4637a }
    @media (prefers-color-scheme: dark) {
      svg { fill: #bcbcbc }
      .link { fill: ${marker ? '#1c1c1c' : linkDark} }
      .brush { fill: #d7af87 }
    }
  </style>
  <defs>
${[...defs.values()].join('\n')}
  </defs>
  ${paint}
  <g transform="translate(0 15) scale(.01425)">
${uses.join('\n')}
  </g>
</svg>\n`
  writeFileSync(new URL(name + '.svg', import.meta.url), svg.replace('  \n', '\n'))
}

render('telecom', { prefixWords: Infinity, gap: 8.55, height: 21 })
render('circles', { marker: true, gap: 5, height: 21 })
render('daily-log', { prefixWords: 3, gap: 5 })
render('fuzzy-tab-search', { prefixWords: 1 })
render('email', { nav: true, gap: 17, height: 27 })
render('linkedin', { nav: true, gap: 17, height: 27 })
render('cv', { nav: true, gap: 3, height: 27 })
