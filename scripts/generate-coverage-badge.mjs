// Generates coverage badges (shields.io endpoint JSON + standalone SVG) and a
// GitHub Actions step summary table from Vitest's coverage/coverage-summary.json.
//
// Usage:
//   node scripts/generate-coverage-badge.mjs [path/to/coverage-summary.json]
//
// Writes coverage-badge.json and coverage-badge.svg next to the summary file
// (coverage/ by default). Colors are informational only and never fail CI.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const DEFAULT_SUMMARY_PATH = 'coverage/coverage-summary.json'
const LABEL = 'coverage'
const METRICS = [
  ['lines', 'Lines'],
  ['statements', 'Statements'],
  ['branches', 'Branches'],
  ['functions', 'Functions'],
]

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatPct(pct) {
  return `${pct.toFixed(2)}%`
}

function pickBadgeColor(pct) {
  if (pct >= 90) return { name: 'brightgreen', hex: '#4c1' }
  if (pct >= 80) return { name: 'green', hex: '#97ca00' }
  if (pct >= 70) return { name: 'yellowgreen', hex: '#a4a61d' }
  if (pct >= 60) return { name: 'yellow', hex: '#dfb317' }
  if (pct >= 50) return { name: 'orange', hex: '#fe7d37' }
  return { name: 'red', hex: '#e05d44' }
}

function renderSvgBadge(label, message, colorHex) {
  const labelWidth = Math.ceil(label.length * 6.8 + 14)
  const valueWidth = Math.ceil(message.length * 6.8 + 14)
  const totalWidth = labelWidth + valueWidth
  const labelX = (labelWidth / 2).toFixed(1)
  const valueX = (labelWidth + valueWidth / 2).toFixed(1)

  const safeLabel = escapeXml(label)
  const safeMessage = escapeXml(message)
  const safeAria = escapeXml(`${label}: ${message}`)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${safeAria}">`,
    `  <title>${safeAria}</title>`,
    '  <linearGradient id="s" x2="0" y2="100%">',
    '    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>',
    '    <stop offset="1" stop-opacity=".1"/>',
    '  </linearGradient>',
    '  <clipPath id="r">',
    `    <rect width="${totalWidth}" height="20" rx="3" fill="#fff"/>`,
    '  </clipPath>',
    '  <g clip-path="url(#r)">',
    `    <rect width="${labelWidth}" height="20" fill="#555"/>`,
    `    <rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${colorHex}"/>`,
    `    <rect width="${totalWidth}" height="20" fill="url(#s)"/>`,
    '  </g>',
    '  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">',
    `    <text x="${labelX}" y="15" fill="#010101" fill-opacity=".3">${safeLabel}</text>`,
    `    <text x="${labelX}" y="14">${safeLabel}</text>`,
    `    <text x="${valueX}" y="15" fill="#010101" fill-opacity=".3">${safeMessage}</text>`,
    `    <text x="${valueX}" y="14">${safeMessage}</text>`,
    '  </g>',
    '</svg>',
    '',
  ].join('\n')
}

function readMetric(total, key, summaryPath) {
  const entry = total?.[key]
  if (
    !entry ||
    typeof entry.pct !== 'number' ||
    !Number.isFinite(entry.pct) ||
    typeof entry.covered !== 'number' ||
    typeof entry.total !== 'number'
  ) {
    throw new Error(
      `Invalid or missing total.${key} metric in ${summaryPath}. Ensure Vitest ran with the json-summary reporter.`,
    )
  }
  return entry
}

function renderStepSummary(rows, linesMessage) {
  const tableRows = rows.map(
    ({ title, covered, total, pct }) =>
      `| ${title} | ${covered} | ${total} | ${formatPct(pct)} |`,
  )
  return [
    '## Coverage Summary',
    '',
    '| Metric | Covered | Total | Coverage |',
    '| --- | ---: | ---: | ---: |',
    ...tableRows,
    '',
    `Badge (\`lines\`): **${linesMessage}** (\`coverage/coverage-badge.json\`, \`coverage/coverage-badge.svg\` in the \`coverage\` artifact)`,
    '',
  ].join('\n')
}

async function main() {
  const summaryPath = process.argv[2] ?? DEFAULT_SUMMARY_PATH

  let raw
  try {
    raw = await readFile(summaryPath, 'utf8')
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
      throw new Error(
        `Coverage summary not found at "${summaryPath}". Run "npm run test:coverage" before generating badges.`,
        { cause: err },
      )
    }
    throw new Error(
      `Failed to read coverage summary at "${summaryPath}": ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    )
  }

  let summary
  try {
    summary = JSON.parse(raw)
  } catch (err) {
    throw new Error(
      `Invalid JSON in "${summaryPath}": ${err instanceof Error ? err.message : String(err)}`,
      { cause: err },
    )
  }

  const rows = METRICS.map(([key, title]) => {
    const metric = readMetric(summary?.total, key, summaryPath)
    return { title, covered: metric.covered, total: metric.total, pct: metric.pct }
  })

  const linesMetric = rows[0]
  const message = formatPct(linesMetric.pct)
  const color = pickBadgeColor(linesMetric.pct)

  const outDir = dirname(summaryPath)
  await mkdir(outDir, { recursive: true })

  const endpointPayload = {
    schemaVersion: 1,
    label: LABEL,
    message,
    color: color.name,
  }

  const jsonPath = join(outDir, 'coverage-badge.json')
  const svgPath = join(outDir, 'coverage-badge.svg')

  await writeFile(jsonPath, `${JSON.stringify(endpointPayload, null, 2)}\n`, 'utf8')
  await writeFile(svgPath, renderSvgBadge(LABEL, message, color.hex), 'utf8')

  const stepSummaryPath = process.env.GITHUB_STEP_SUMMARY
  if (stepSummaryPath) {
    await appendFile(stepSummaryPath, renderStepSummary(rows, message), 'utf8')
  }

  console.log(`Generated coverage badges (${message} lines, ${color.name}) at ${jsonPath} and ${svgPath}`)
}

main().catch((err) => {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`)
  process.exitCode = 1
})
