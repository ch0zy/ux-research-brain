import Papa from 'papaparse'

export function parseCsv(text: string): string {
  const result = Papa.parse<string[]>(text, { header: false, skipEmptyLines: true })
  const rows = result.data as string[][]
  if (rows.length === 0) return ''

  const headers = rows[0]
  return rows
    .slice(1)
    .map((row, i) => {
      const fields = headers.map((h, j) => `${h}: ${row[j] || ''}`)
      return `[Row ${i + 1}] ${fields.join(' | ')}`
    })
    .join('\n')
}
