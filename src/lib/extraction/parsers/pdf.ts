export async function parsePdf(buffer: Buffer): Promise<string> {
  // Lazy import to avoid Next.js bundling issues with pdf-parse
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfParseModule = await import('pdf-parse') as any
  const pdfParse = pdfParseModule.default || pdfParseModule
  const data = await pdfParse(buffer)
  return data.text || ''
}
