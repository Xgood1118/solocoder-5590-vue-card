import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  breaks: true,
})

export function renderMarkdown(text: string): string {
  if (!text) return ''
  return md.render(text)
}

export function applyTemplate(template: string, data: Record<string, string>): string {
  let result = template
  for (const [key, value] of Object.entries(data)) {
    const placeholder = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g')
    result = result.replace(placeholder, value || '')
  }
  return result
}

export function renderCardSide(
  template: string,
  front: string,
  back: string,
  cloze?: string
): string {
  const renderedFront = renderMarkdown(front)
  const renderedBack = renderMarkdown(back)
  const renderedCloze = cloze ? renderMarkdown(cloze) : ''

  return applyTemplate(template, {
    front: renderedFront,
    back: renderedBack,
    cloze: renderedCloze,
  })
}
