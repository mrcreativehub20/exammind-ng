import type { Config } from '@netlify/functions'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.NETLIFY_AI_GATEWAY_KEY,
  baseURL: `${process.env.NETLIFY_AI_GATEWAY_BASE_URL}/anthropic`,
})

const SUBJECTS: Record<string, string> = {
  english:    'English Language',
  maths:      'Mathematics',
  physics:    'Physics',
  chemistry:  'Chemistry',
  biology:    'Biology',
  economics:  'Economics',
  government: 'Government',
  literature: 'Literature',
  accounting: 'Accounting',
  geography:  'Geography',
}

export default async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  let subject: string, exam: string
  try {
    ;({ subject, exam } = await req.json())
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const subjectLabel = SUBJECTS[subject]
  if (!subjectLabel || !['JAMB', 'WAEC'].includes(exam)) {
    return Response.json({ error: 'Invalid subject or exam' }, { status: 400 })
  }

  const prompt = `You are an expert ${exam} exam tutor for Nigerian students. Generate a single realistic ${exam} past-question-style multiple choice question on ${subjectLabel}.

Return ONLY a JSON object with no markdown, no backticks, no preamble:
{"question":"full question text","options":{"A":"option A","B":"option B","C":"option C","D":"option D"},"answer":"A","explanation":"2-4 sentence explanation of why the answer is correct and why the others are wrong, written for a Nigerian secondary school student."}

Rules: 4 plausible options, answer must be A/B/C/D, no LaTeX, no markdown.`

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = (message.content || []).find((b) => b.type === 'text')?.text ?? ''
  const clean = text.replace(/```json|```/gi, '').trim()

  try {
    const q = JSON.parse(clean)
    return Response.json(q)
  } catch {
    return Response.json({ error: 'AI returned unexpected format. Please try again.' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/generate-question',
  method: 'POST',
}
