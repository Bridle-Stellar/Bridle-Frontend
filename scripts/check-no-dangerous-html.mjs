import { readdir, readFile } from 'node:fs/promises'

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = await Promise.all(entries.map(async (entry) => {
    const path = `${directory}/${entry.name}`
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : []
  }))
  return files.flat()
}

const forbidden = /dangerouslySetInnerHTML/
const violations = []
for (const file of await sourceFiles('src')) {
  const text = await readFile(file, 'utf8')
  if (forbidden.test(text)) violations.push(file)
}

if (violations.length > 0) {
  console.error(`Forbidden dangerouslySetInnerHTML usage found in:\n${violations.join('\n')}`)
  process.exit(1)
}
