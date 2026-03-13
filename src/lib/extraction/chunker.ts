const CHUNK_SIZE = 10000 // ~2800 tokens at ~3.5 chars/token
const OVERLAP_SIZE = 200
const MAX_CHUNKS = 30

export function chunkText(text: string): string[] {
  if (!text || text.length === 0) return []

  // Clean text
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()

  if (cleaned.length <= CHUNK_SIZE) return [cleaned]

  const chunks: string[] = []
  let start = 0

  while (start < cleaned.length && chunks.length < MAX_CHUNKS) {
    const end = Math.min(start + CHUNK_SIZE, cleaned.length)
    let chunkEnd = end

    // Try to break on a paragraph boundary
    if (end < cleaned.length) {
      const lastParagraph = cleaned.lastIndexOf('\n\n', end)
      if (lastParagraph > start + CHUNK_SIZE * 0.5) {
        chunkEnd = lastParagraph
      } else {
        // Fall back to sentence boundary
        const lastSentence = cleaned.lastIndexOf('. ', end)
        if (lastSentence > start + CHUNK_SIZE * 0.5) {
          chunkEnd = lastSentence + 1
        }
      }
    }

    const chunk = cleaned.slice(start, chunkEnd).trim()
    if (chunk.length > 0) chunks.push(chunk)

    // Move forward with overlap
    start = chunkEnd - OVERLAP_SIZE
    if (start <= 0) start = chunkEnd
  }

  if (cleaned.length > MAX_CHUNKS * CHUNK_SIZE) {
    console.warn(`Document truncated: exceeded ${MAX_CHUNKS} chunks limit`)
  }

  return chunks
}
