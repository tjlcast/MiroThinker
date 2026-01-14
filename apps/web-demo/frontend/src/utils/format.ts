import { marked } from 'marked'
import hljs from 'highlight.js'

// Configure marked
marked.setOptions({
    breaks: true,
    gfm: true,
})

// Custom renderer for code blocks
const renderer = new marked.Renderer()

renderer.code = ((code: string, language: string | undefined) => {
    const lang = language && hljs.getLanguage(language) ? language : 'plaintext'
    const highlighted = hljs.highlight(code, { language: lang }).value
    return `<pre class="code-block"><code class="hljs language-${lang}">${highlighted}</code></pre>`
}) as any

renderer.link = ((href: string, title: string | null | undefined, text: string) => {
    const titleAttr = title ? ` title="${title}"` : ''
    return `<a href="${href}"${titleAttr} target="_blank" rel="noopener noreferrer" class="text-primary-600 dark:text-primary-400 hover:underline">${text}</a>`
}) as any

marked.use({ renderer })

export function renderMarkdown(content: string): string {
    if (!content) return ''

    // Process citations [1], [2] etc as superscript
    let processed = content.replace(/\[(\d+)\]/g, '<sup class="ref-badge">$1</sup>')

    // Render markdown
    return marked.parse(processed) as string
}

export function escapeHtml(text: string): string {
    const div = document.createElement('div')
    div.textContent = text
    return div.innerHTML
}

export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export function formatTimestamp(date: Date): string {
    return date.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
    })
}

export function getToolIcon(toolName: string): string {
    const icons: Record<string, string> = {
        'web_search': '🔍',
        'baidu_search': '🔍',
        'google_search': '🔍',
        'execute_python': '🐍',
        'run_python_code': '🐍',
        'generate_code': '💻',
        'review_code': '🔍',
        'deep_think': '🧠',
        'reasoning': '🧠',
        'analyze_image': '👁️',
        'visual_question_answering': '👁️',
        'ocr_document': '📄',
        'parse_document': '📄',
        'get_ref_detail': '📋',
    }
    return icons[toolName] || '🔧'
}

export function getToolDisplayName(toolName: string): string {
    const names: Record<string, string> = {
        'web_search': '网页搜索',
        'baidu_search': '百度搜索',
        'execute_python': '执行代码',
        'run_python_code': '执行代码',
        'generate_code': '生成代码',
        'deep_think': '深度思考',
        'reasoning': '推理',
        'analyze_image': '分析图片',
        'ocr_document': 'OCR 文档',
        'parse_document': '解析文档',
        'get_ref_detail': '获取详情',
    }
    return names[toolName] || toolName
}

export function getSourceIcon(source: string): string {
    const s = source.toLowerCase()
    if (s.includes('政府') || s.includes('gov')) return '🏛️'
    if (s.includes('百科') || s.includes('wiki')) return '📚'
    if (s.includes('新浪') || s.includes('sina')) return '📰'
    if (s.includes('知乎')) return '💡'
    if (s.includes('微信') || s.includes('weixin')) return '💬'
    if (s.includes('github')) return '💻'
    return '🌐'
}
