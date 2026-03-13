// @ts-nocheck
'use client'

import { useState, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import type { FindingWithSimilarity, ChatMessage } from '@/types'

const FINDING_TYPE_COLORS: Record<string, string> = {
  pain_point: 'bg-red-100 text-red-700',
  need: 'bg-purple-100 text-purple-700',
  behaviour: 'bg-blue-100 text-blue-700',
  attitude: 'bg-yellow-100 text-yellow-700',
  opportunity: 'bg-green-100 text-green-700',
  risk: 'bg-orange-100 text-orange-700',
  delight: 'bg-pink-100 text-pink-700',
}

function CitationCard({ citation }: { citation: FindingWithSimilarity }) {
  const similarity = Math.round((citation.similarity ?? 0) * 100)
  return (
    <div className="border border-gray-200 rounded-lg p-3 text-xs space-y-1.5 bg-gray-50">
      <div className="flex items-center justify-between gap-2">
        <Badge
          variant="secondary"
          className={`text-[10px] ${FINDING_TYPE_COLORS[citation.finding_type] ?? ''}`}
        >
          {citation.finding_type.replace('_', ' ')}
        </Badge>
        <span className="text-gray-400">{similarity}% match</span>
      </div>
      <p className="text-gray-700">{citation.summary}</p>
      {citation.verbatim_quote && (
        <blockquote className="border-l-2 border-gray-300 pl-2 text-gray-500 italic">
          &ldquo;{citation.verbatim_quote}&rdquo;
        </blockquote>
      )}
      <div className="flex flex-wrap gap-1">
        {citation.segments?.map((seg) => (
          <Badge key={seg.id} variant="secondary" className="text-[10px]">
            {seg.name}
          </Badge>
        ))}
        {citation.sectors?.map((sec) => (
          <Badge key={sec.id} variant="secondary" className="text-[10px] bg-blue-50 text-blue-600">
            {sec.name}
          </Badge>
        ))}
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[80%] space-y-3 ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
            isUser
              ? 'bg-indigo-600 text-white rounded-tr-sm'
              : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm shadow-sm'
          }`}
        >
          {message.content || (
            <span className="flex items-center gap-1 text-gray-400">
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </span>
          )}
        </div>

        {message.citations && message.citations.length > 0 && (
          <div className="w-full space-y-2">
            <p className="text-xs text-gray-400 font-medium">
              {message.citations.length} finding{message.citations.length !== 1 ? 's' : ''} referenced
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {message.citations.map((c) => (
                <CitationCard key={c.id} citation={c} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function parseCitations(text: string): { content: string; citations: FindingWithSimilarity[] } {
  const marker = '---CITATIONS---'
  const idx = text.indexOf(marker)
  if (idx === -1) return { content: text, citations: [] }

  const content = text.slice(0, idx).trim()
  const citationsJson = text.slice(idx + marker.length).trim()

  try {
    const citations = JSON.parse(citationsJson)
    return { content, citations: Array.isArray(citations) ? citations : [] }
  } catch {
    return { content, citations: [] }
  }
}

export default function AskPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage() {
    const question = input.trim()
    if (!question || isStreaming) return

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: question,
      timestamp: new Date(),
    }

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMsg, assistantMsg])
    setInput('')
    setIsStreaming(true)

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })

      if (!res.ok) throw new Error('Request failed')
      if (!res.body) throw new Error('No response body')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id ? { ...m, content: accumulated } : m
          )
        )
      }

      const { content, citations } = parseCitations(accumulated)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsg.id ? { ...m, content, citations } : m
        )
      )
    } catch {
      toast.error('Failed to get a response. Please try again.')
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsg.id))
    } finally {
      setIsStreaming(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl mx-auto">
      {/* Header */}
      <div className="p-6 pb-3 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ask Research</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Ask questions about your research findings
          </p>
        </div>
        {messages.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMessages([])}
            className="text-xs"
          >
            Clear chat
          </Button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="text-5xl mb-4">🧠</div>
            <p className="text-gray-500 font-medium">Ask anything about your research</p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg">
              {[
                'What are the main pain points for power users?',
                'What opportunities exist in the checkout flow?',
                'How do enterprise customers feel about onboarding?',
                'What risks should we prioritise this quarter?',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  className="text-xs text-left p-3 rounded-lg border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50 text-gray-600 transition-colors"
                  onClick={() => {
                    setInput(suggestion)
                    textareaRef.current?.focus()
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-100 bg-white">
        <div className="flex gap-3 items-end max-w-4xl mx-auto">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question... (Enter to send, Shift+Enter for new line)"
            className="flex-1 resize-none min-h-[52px] max-h-32"
            rows={1}
            disabled={isStreaming}
          />
          <Button
            onClick={sendMessage}
            disabled={!input.trim() || isStreaming}
            className="bg-indigo-600 hover:bg-indigo-700 text-white h-[52px] px-5"
          >
            {isStreaming ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              'Send'
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
