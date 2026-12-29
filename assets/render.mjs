// Edit the image descriptions in README.md, then run node assets/render.mjs.
// Requires HarfBuzz (hb-view) and the homepage font, or set DIGITAL_DELIVERY_FONT.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const font = process.env.DIGITAL_DELIVERY_FONT ||
  fileURLToPath(new URL('../../page/src/app/_fonts/DigitalDelivery.ttf', import.meta.url))
const markdown = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const labels = new Map(
  [...markdown.matchAll(/!\[([^\]]+)\]\(assets\/lettering\/([\w-]+)\.svg\)/g)]
    .map(([, text, name]) => [name, text.trim()])
)
const round = n => Math.round(n * 100) / 100
const bodySize = 17

// Keep Digital Delivery's natural spacing and store each outline once per image.
function lettering() {
  const paths = new Map()
  const lines = []
  function add(text, x, y, size, color, tracking = 0) {
    if (!text) return x
    const svg = execFileSync('hb-view', [
      font, '--text=' + text, '--font-size=1000', '--margin=0', '--output-format=svg',
    ], { encoding: 'utf8' })
    const glyphs = new Map()
    for (const [, id, d] of svg.matchAll(/<g id="([^"]+)">\s*<path d="([^"]+)"/g)) {
      glyphs.set(id, d.trim().replace(/-?[\d.]+/g, n => Math.round(+n))
        .replace(/\s*([A-Z])\s*/g, '$1').replaceAll(' -', '-'))
    }
    const uses = []
    const scale = size / 1000
    const positions = [...svg.matchAll(/<use xlink:href="#([^"]+)" x="([^"]+)"/g)]
    for (const [i, [, id, offset]] of positions.entries()) {
      const path = glyphs.get(id)
      if (!path) continue // spaces
      if (!paths.has(path)) paths.set(path, 'g' + paths.size)
      const left = round(+offset + i * tracking / scale)
      uses.push(`    <use href="#${paths.get(path)}" x="${left}"/>`)
    }
    lines.push(`  <g class="${color}" transform="translate(${x} ${y}) scale(${scale})">
${uses.join('\n')}
  </g>`)
    const advance = Number(svg.match(/viewBox="0 0 ([\d.]+)/)[1])
    return round(x + advance * scale + tracking * (positions.length - 1))
  }

  function save(name, width, height, paint) {
    const title = labels.get(name).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    width = Math.ceil(width)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${title}</title>
  <style>
    .body { fill: #514e68 }
    .ink, .name { fill: #36334e }
    .muted { fill: #706a83 }
    .link { fill: #286983 }
    .brush { fill: #b4637a }
    .dot { fill: #907aa9 }
    .marker { fill: #1c1c1c }
    .arrow { stroke: #36334e; fill: none }
    @media (prefers-color-scheme: dark) {
      .body { fill: #bcbcbc }
      .ink { fill: #dadada }
      .arrow { stroke: #dadada }
      .muted { fill: #8a9e9e }
      .link { fill: #87afaf }
      .brush, .name { fill: #d7af87 }
      .dot { fill: #af87af }
    }
  </style>
  <defs>
${[...paths].map(([path, id]) => `    <path id="${id}" d="${path}"/>`).join('\n')}
  </defs>
${paint ? '  ' + paint + '\n' : ''}${lines.join('\n')}
</svg>\n`
    writeFileSync(new URL('lettering/' + name + '.svg', import.meta.url), svg)
  }
  return { add, save }
}

function marker(x, y, width, height) {
  return `<path fill="#e37d78" transform="translate(${x} ${y}) scale(${width/100} ${height/100})" d="M0 6 17 4 26 6 63 0 100 3 99 35 100 96 73 94 37 100 1 96 2 48Z"/>`
}

function brush(x, y, width, height = 3.3) {
  return `<path class="brush" transform="translate(${x} ${y}) scale(${width/100} ${height/100})" d="M0 30 21 25 26 5 58 22 75 12 100 35 97 87 64 74 22 100 0 94Z"/>`
}

function header() {
  const { add, save } = lettering()
  const [first, last] = labels.get('name').toUpperCase().split(' ')
  const firstEnd = add(first, 10, 53, 48, 'marker', -1.5)
  const lastEnd = add(last, firstEnd + 24, 53, 48, 'name', -1.5)
  const right = add('.', lastEnd - 1, 53, 48, 'dot')
  save('name', right + 4, 67, marker(0, 6, firstEnd + 10, 58))
}

// Keep the site and location at the same size, independent of the name on mobile.
function subheading() {
  const { add, save } = lettering()
  const [site, location] = labels.get('subheading').split(' · ')
  const size = 20
  const siteEnd = add(site, 1, size, size, 'ink')
  const right = add('· ' + location, siteEnd + 28, size, size, 'muted')
  save('subheading', right + 1, size + 10, [
    brush(1, size + 5, siteEnd - 1),
    `<path d="M${siteEnd + 7} ${size - 1}l9-9m-8.5 0h8.5v8.5" stroke-width="1.5" class="arrow"/>`,
  ].join('\n  '))
}

function render(name, { prefixWords = 0, employer = false, nav = false, gap = 0 } = {}) {
  const { add, save } = lettering()
  const label = labels.get(name)
  const text = label.replace(/[.!?]$/, '')
  const plain = employer ? text.slice(0, text.lastIndexOf(' ') + 1)
    : text.match(/\S+\s*/g).slice(0, prefixWords).join('')
  const accent = text.slice(plain.length)
  const start = add(plain, 1, 17, bodySize, 'body')
  const end = employer ? add(accent.toUpperCase(), start + 2, 17, 16, 'marker')
    : add(accent, start, 17, bodySize, nav ? 'ink' : 'link')
  const right = add(label.slice(text.length), end + (employer ? 5 : 0), 17, bodySize, 'body')
  const paint = employer ? marker(start - 2, 1, round(end - start + 6), 21)
    : accent ? brush(start, 22, round(end - start)) : ''
  save(name, right + gap + 1, employer || !accent ? 22 : 27, paint)
}

header()
subheading()
render('telecom', { prefixWords: Infinity, gap: 4.5 })
render('circles', { employer: true })
render('daily-log', { prefixWords: 3, gap: 1 })
render('fuzzy-tab-search', { prefixWords: 1 })
render('email', { nav: true, gap: 16 })
render('linkedin', { nav: true, gap: 16 })
render('cv', { nav: true })
