import { NextRequest, NextResponse } from 'next/server'
import { searchFindings } from '@/lib/search/semantic'
import { streamQAResponse } from '@/lib/claude/qa'

export async function POST(request: NextRequest) {
  const { question } = await request.json()

  if (!question || question.trim().length < 5) {
    return NextResponse.json({ error: 'Question too short' }, { status: 400 })
  }

  try {
    // Find relevant findings
    const findings = await searchFindings(question, {
      threshold: 0.6,
      limit: 15,
    })

    if (findings.length === 0) {
      return NextResponse.json({
        answer: "I couldn't find any relevant research findings for that question. Try uploading more research artifacts or rephrasing your question.",
        citations: [],
      })
    }

    // Stream the response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of streamQAResponse(question, findings)) {
            controller.enqueue(encoder.encode(chunk))
          }
          // Send citations as a JSON trailer
          const citationsJson = `\n\n---CITATIONS---\n${JSON.stringify(findings.map((f) => ({
            id: f.id,
            summary: f.summary,
            verbatim_quote: f.verbatim_quote,
            finding_type: f.finding_type,
            segments: f.segments,
            sectors: f.sectors,
            similarity: f.similarity,
            status: f.status,
          })))}`
          controller.enqueue(encoder.encode(citationsJson))
          controller.close()
        } catch (err) {
          controller.error(err)
        }
      },
    })

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'X-Finding-Count': String(findings.length),
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Q&A failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
