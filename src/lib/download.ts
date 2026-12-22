/** Saves text as a file through the browser's normal download flow. Nothing leaves the browser. */
export function downloadTextFile(
  filename: string,
  text: string,
  mimeType = 'text/csv;charset=utf-8',
  { byteOrderMark = true }: { byteOrderMark?: boolean } = {},
): void {
  // The byte-order mark makes Excel read the file as UTF-8. Strict JSON parsers reject it.
  const blob = new Blob(byteOrderMark ? ['\uFEFF', text] : [text], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}
