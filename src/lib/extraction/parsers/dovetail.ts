interface DovetailHighlight {
  content?: string
  text?: string
  tags?: string[]
}

interface DovetailNote {
  title?: string
  content?: string
  highlights?: DovetailHighlight[]
}

interface DovetailExport {
  notes?: DovetailNote[]
  highlights?: DovetailHighlight[]
  [key: string]: unknown
}

export function parseDovetail(json: DovetailExport): string {
  const lines: string[] = []

  // Handle notes with highlights
  if (json.notes && Array.isArray(json.notes)) {
    for (const note of json.notes) {
      if (note.title) lines.push(`## ${note.title}`)
      if (note.content) lines.push(note.content)
      if (note.highlights) {
        for (const h of note.highlights) {
          const text = h.content || h.text || ''
          const tags = h.tags ? ` [${h.tags.join(', ')}]` : ''
          if (text) lines.push(`Highlight: "${text}"${tags}`)
        }
      }
      lines.push('')
    }
  }

  // Handle flat highlights array
  if (json.highlights && Array.isArray(json.highlights)) {
    for (const h of json.highlights) {
      const text = h.content || h.text || ''
      const tags = h.tags ? ` [${h.tags.join(', ')}]` : ''
      if (text) lines.push(`"${text}"${tags}`)
    }
  }

  return lines.join('\n')
}
