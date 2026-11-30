import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyle } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import FontFamily from '@tiptap/extension-font-family'
import Image from '@tiptap/extension-image'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Highlighter,
  ImagePlus, Italic, List, ListOrdered, Redo2, Save, Strikethrough,
  Table2, Underline as UnderlineIcon, Undo2, ChevronDown, Minus, Plus
} from 'lucide-react'

const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: element => {
          const value = element.getAttribute('width') || element.style.width
          return value ? Number.parseInt(value, 10) || null : null
        },
        renderHTML: attributes => attributes.width ? { width: attributes.width } : {}
      },
      height: {
        default: null,
        parseHTML: element => {
          const value = element.getAttribute('height') || element.style.height
          return value ? Number.parseInt(value, 10) || null : null
        },
        renderHTML: attributes => attributes.height ? { height: attributes.height } : {}
      },
      align: {
        default: 'center',
        parseHTML: element => element.getAttribute('data-align') || 'center',
        renderHTML: attributes => ({ 'data-align': attributes.align || 'center' })
      }
    }
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('span')
      dom.className = 'image-resize-node'
      dom.style.textAlign = node.attrs.align || 'center'
      dom.contentEditable = 'false'
      const img = document.createElement('img')
      img.draggable = false
      img.alt = node.attrs.alt || ''
      img.src = node.attrs.src || ''
      dom.appendChild(img)
      const handle = document.createElement('span')
      handle.className = 'image-resize-handle'
      handle.setAttribute('role', 'button')
      handle.setAttribute('aria-label', '사진 크기 조절')
      handle.title = '드래그하여 사진 크기 조절'
      dom.appendChild(handle)
      const applyNodeSize = currentNode => {
        img.alt = currentNode.attrs.alt || ''
        dom.style.textAlign = currentNode.attrs.align || 'center'
        dom.dataset.align = currentNode.attrs.align || 'center'
        dom.classList.toggle('is-selected', editor.state.selection.node?.type === currentNode.type && editor.state.selection.from === getPos())
        if (img.getAttribute('src') !== (currentNode.attrs.src || '')) img.src = currentNode.attrs.src || ''
        img.style.width = currentNode.attrs.width ? `${currentNode.attrs.width}px` : 'auto'
        img.style.height = currentNode.attrs.height ? `${currentNode.attrs.height}px` : 'auto'
      }
      applyNodeSize(node)
      const onClick = event => {
        if (event.target === handle) return
        const position = typeof getPos === 'function' ? getPos() : null
        if (typeof position === 'number') {
          editor.view.dispatch(editor.state.tr.setNodeSelection(position))
          editor.view.focus()
        }
      }
      dom.addEventListener('click', onClick)
      const onSelectionUpdate = () => {
        const position = typeof getPos === 'function' ? getPos() : null
        dom.classList.toggle('is-selected', typeof position === 'number' && editor.state.selection.node?.type === node.type && editor.state.selection.from === position)
      }
      editor.on('selectionUpdate', onSelectionUpdate)
      let drag = null
      const onPointerDown = event => {
        event.preventDefault()
        event.stopPropagation()
        const rect = img.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        drag = { x: event.clientX, width: rect.width, ratio: rect.height / rect.width }
        handle.setPointerCapture?.(event.pointerId)
        handle.classList.add('is-resizing')
      }
      const onPointerMove = event => {
        if (!drag) return
        const width = Math.max(40, Math.min(1800, drag.width + event.clientX - drag.x))
        img.style.width = `${Math.round(width)}px`
        img.style.height = `${Math.round(width * drag.ratio)}px`
      }
      const onPointerUp = event => {
        if (!drag) return
        const width = Math.max(40, Math.min(1800, Math.round(drag.width + event.clientX - drag.x)))
        const height = Math.max(30, Math.round(width * drag.ratio))
        drag = null
        handle.classList.remove('is-resizing')
        const position = typeof getPos === 'function' ? getPos() : null
        if (typeof position === 'number') {
          editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...node.attrs, width, height }))
        }
      }
      handle.addEventListener('pointerdown', onPointerDown)
      handle.addEventListener('pointermove', onPointerMove)
      handle.addEventListener('pointerup', onPointerUp)
      handle.addEventListener('pointercancel', onPointerUp)
      return {
        dom,
        update(updatedNode) {
          if (updatedNode.type !== node.type) return false
          node = updatedNode
          applyNodeSize(node)
          return true
        },
        stopEvent: event => event.target === handle,
        destroy() {
          handle.removeEventListener('pointerdown', onPointerDown)
          handle.removeEventListener('pointermove', onPointerMove)
          handle.removeEventListener('pointerup', onPointerUp)
          handle.removeEventListener('pointercancel', onPointerUp)
          dom.removeEventListener('click', onClick)
          editor.off('selectionUpdate', onSelectionUpdate)
        }
      }
    }
  }
})

const STORAGE_KEY = 'hangul-web-editor-document-v1'
const TEMPLATES = {
  default: {
    label: '기본 문서',
    title: '새 문서',
    content: `<h1>새 문서</h1><p>여기에 문서를 작성하세요.</p>`
  },
  resume: {
    label: '이력서',
    title: '이력서',
    content: `<h1 style="text-align:center">이 력 서</h1>
      <table><tbody>
        <tr><th rowspan="3">사 진</th><th>성 명</th><td colspan="2"><p><br></p></td><th>영 문</th><td><p><br></p></td></tr>
        <tr><th>생년월일</th><td colspan="2"><p><br></p></td><th>한 문</th><td><p><br></p></td></tr>
        <tr><th>주소</th><td colspan="4"><p><br></p></td></tr>
        <tr><th>연락처</th><th>휴 대 폰</th><td colspan="4"><p><br></p></td></tr>
        <tr><td colspan="6"><p><br></p></td></tr>
        <tr><th colspan="6">학 력</th></tr>
        <tr><th>학 교 명</th><th colspan="2">비 고</th><th>년</th><th>월</th><th>일</th></tr>
        <tr><td>초등학교</td><td colspan="2">졸업</td><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><td>중학교</td><td colspan="2">졸업</td><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><td>고등학교</td><td colspan="2">졸업</td><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><td>대학교</td><td colspan="2">학년 / 재학·졸업</td><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><td colspan="6"><p><br></p></td></tr>
        <tr><th colspan="6">근무 가능 시간 및 희망 근무 시간</th></tr>
        <tr><th>날 짜</th><td colspan="5"><p><br></p></td></tr>
        <tr><th>요 일</th><td colspan="5"><p><br></p></td></tr>
        <tr><th>시 간</th><td colspan="5"><p><br></p></td></tr>
        <tr><td colspan="6"><p><br></p></td></tr>
        <tr><th colspan="6">지원 동기 &amp; 자기소개</th></tr>
        <tr><td colspan="6"><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><td colspan="6"><p>위의 기재한 사항이 사실임을 확인합니다.</p><p><br></p><p style="text-align:center">20　 년　 월　 일</p><p><br></p><p style="text-align:right">성 명 :　　　　　　　　　(인)</p></td></tr>
      </tbody></table>`
  },
  minutes: {
    label: '회의록',
    title: '회의록',
    content: `<h1 style="text-align:center">회 의 록</h1>
      <p style="text-align:right">부서명:　　　　　　　　　<br>작성자:</p>
      <h2>□ 기본사항</h2>
      <table><tbody>
        <tr><th>회의일자</th><td><p><br></p></td><th>회의장소</th><td><p><br></p></td></tr>
        <tr><th>주관자</th><td><p><br></p></td><th>주관부서</th><td><p><br></p></td></tr>
        <tr><th rowspan="2">참석자</th><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><th>회의명</th><td colspan="3"><p><br></p></td></tr>
      </tbody></table>
      <h2>□ 회의안건</h2>
      <table><tbody>
        <tr><th>안건</th><th>의 결 내 용</th><th>비고</th></tr>
        <tr><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td><td><p><br></p><p><br></p><p><br></p></td></tr>
      </tbody></table>
      <h2>□ 비고</h2>
      <table><tbody><tr><td><p><br></p><p><br></p><p><br></p><p><br></p></td></tr></tbody></table>`
  },
  report: {
    label: '업무 보고서',
    title: '업무보고서',
    content: `<table><tbody>
        <tr><td colspan="2"><h1 style="text-align:center">업무보고서</h1></td><th>담 당</th><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
        <tr><td colspan="2"><p><br></p></td><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td><td><p><br></p></td></tr>
      </tbody></table>
      <table><tbody>
        <tr><th>보고일자</th><td colspan="2">20　 년　 월　 일</td><th>부 서</th><td colspan="2"><p><br></p></td></tr>
        <tr><th>직 급</th><td colspan="2"><p><br></p></td><th>보고자</th><td colspan="2">　　　　　　　　　(인)</td></tr>
        <tr><th colspan="3">보고안건</th><th colspan="3">진행기간</th></tr>
        <tr><td colspan="3"><p><br></p></td><td colspan="3">20　 년　 월　 일　~　20　 년　 월　 일</td></tr>
        <tr><th colspan="6">보고목적</th></tr>
        <tr><td colspan="6"><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><th colspan="6">진행상황</th></tr>
        <tr><td colspan="6"><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><th colspan="6">업무결과</th></tr>
        <tr><td colspan="6"><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p><p><br></p></td></tr>
        <tr><th colspan="6">첨부자료</th></tr>
        <tr><td colspan="6"><p><br></p><p><br></p><p><br></p></td></tr>
      </tbody></table>`
  }
}
const initialContent = `<h1>새 문서</h1><p>여기에 문서를 작성하세요.</p><p>상단 도구 모음에서 글자 서식, 문단 정렬, 표와 그림을 편집할 수 있습니다.</p>`

const PT_OPTIONS = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28]

function pxToPt(pxValue) {
  const num = parseFloat(pxValue)
  if (!Number.isFinite(num) || num <= 0) return '12'
  const pt = Math.round(((num * 72) / 96) * 10) / 10
  return String(pt)
}

function ptToPx(ptValue) {
  const pt = parseFloat(ptValue)
  if (!Number.isFinite(pt) || pt <= 0) return null
  const clamped = Math.min(200, Math.max(4, pt))
  return `${Math.round(((clamped * 96) / 72) * 100) / 100}px`
}

function legacyMargins(value) {
  const n = Number.parseFloat(value) || 20
  return { top: n, right: n, bottom: n, left: n }
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function ToolButton({ title, active, onClick, children, disabled = false }) {
  return <button type="button" className={`tool-btn ${active ? 'active' : ''}`} title={title} aria-label={title} onClick={onClick} disabled={disabled}>{children}</button>
}

export default function App() {
  const saved = useMemo(loadSaved, [])
  const [docTitle, setDocTitle] = useState(saved?.title || '새 문서')
  const docTitleRef = useRef(saved?.title || '새 문서')
  const jsonInput = useRef(null)
  const menuBarRef = useRef(null)
  const saveMenuRef = useRef(null)
  const [openMenu, setOpenMenu] = useState(null)
  const [selectedTemplate, setSelectedTemplate] = useState(saved?.selectedTemplate || 'default')
  const [saveState, setSaveState] = useState(saved ? '저장된 문서 복원됨' : '새 문서')
  const [fontSize, setFontSize] = useState('16px')
  const [fontSizeInput, setFontSizeInput] = useState(() => pxToPt('16px'))
  const [fontFamily, setFontFamily] = useState('Noto Serif KR')
  const [pageMargins, setPageMargins] = useState(() => saved?.pageMargins || legacyMargins(saved?.pageMargin || '20mm'))
  const [lineSpacing, setLineSpacing] = useState(() => Number(saved?.lineSpacing) || 180)
  const [lineSpacingInput, setLineSpacingInput] = useState(() => String(Number(saved?.lineSpacing) || 180))
  const [paragraphSpacing, setParagraphSpacing] = useState(() => Number(saved?.paragraphSpacing) || 10)
  const [zoom, setZoom] = useState(100)
  const [pageCount, setPageCount] = useState(1)
  const [exporting, setExporting] = useState(false)
  const [tableSizeOpen, setTableSizeOpen] = useState(false)
  const [tableRows, setTableRows] = useState('4')
  const [tableCols, setTableCols] = useState('4')
  const [tableHeader, setTableHeader] = useState(true)
  const fileInput = useRef(null)
  const saveTimer = useRef(null)

  useEffect(() => {
    setFontSizeInput(pxToPt(fontSize))
  }, [fontSize])

  useEffect(() => {
    setLineSpacingInput(String(lineSpacing))
  }, [lineSpacing])

  useEffect(() => {
    if (!openMenu) return
    const handleOutside = (e) => {
      if (!menuBarRef.current?.contains(e.target) && !saveMenuRef.current?.contains(e.target)) {
        setOpenMenu(null)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [openMenu])

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      FontFamily,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      ResizableImage.configure({ inline: false, allowBase64: true }),
      Table.configure({ resizable: true }),
      TableRow, TableHeader, TableCell
    ],
    content: saved?.content || initialContent,
    editorProps: {
      attributes: {
        class: 'document-editor',
        spellcheck: 'false',
        'aria-label': '문서 편집 영역'
      }
    },
    onSelectionUpdate: ({ editor }) => {
      const attrs = editor.getAttributes('textStyle')
      setFontFamily(attrs.fontFamily || 'Noto Serif KR')
      setFontSize(attrs.fontSize || '16px')
    },
    onUpdate: ({ editor }) => {
      setSaveState('변경 사항 저장 중…')
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            title: docTitleRef.current,
            content: editor.getJSON(),
            updatedAt: new Date().toISOString()
          }))
          setSaveState('모든 변경 사항 저장됨')
        } catch {
          setSaveState('저장 공간 부족 — 파일로 백업해 주세요')
        }
      }, 500)
    }
  })

  useEffect(() => { docTitleRef.current = docTitle }, [docTitle])

  useEffect(() => {
    if (!editor) return
    let frame = 0
    const measurePages = () => {
      if (selectedTemplate !== 'default') {
        setPageCount(1)
        return
      }
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const live = document.querySelector('.document-editor')
        if (!live) return
        const clone = live.cloneNode(true)
        clone.classList.add('pagination-measure')
        const mmToPx = value => Number(value) * 96 / 25.4
        clone.style.width = `${794 - mmToPx(pageMargins.left) - mmToPx(pageMargins.right)}px`
        clone.style.height = 'auto'
        clone.style.minHeight = '0'
        clone.style.maxHeight = 'none'
        clone.style.columnCount = '1'
        clone.style.columnWidth = 'auto'
        clone.style.columnGap = '0'
        clone.style.padding = '0'
        clone.style.position = 'absolute'
        clone.style.visibility = 'hidden'
        clone.style.left = '-100000px'
        clone.style.top = '0'
        clone.style.overflow = 'visible'
        document.body.appendChild(clone)
        const naturalHeight = clone.getBoundingClientRect().height
        clone.remove()
        const usableHeight = 1123 - mmToPx(pageMargins.top) - mmToPx(pageMargins.bottom) - 83
        const nextCount = Math.max(1, Math.ceil((naturalHeight - 1) / usableHeight))
        setPageCount(current => current === nextCount ? current : nextCount)
      })
    }
    measurePages()
    editor.on('update', measurePages)
    editor.on('transaction', measurePages)
    window.addEventListener('resize', measurePages)
    return () => {
      cancelAnimationFrame(frame)
      editor.off('update', measurePages)
      editor.off('transaction', measurePages)
      window.removeEventListener('resize', measurePages)
    }
  }, [editor, pageMargins, selectedTemplate])

  useEffect(() => {
    if (!editor) return
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          title: docTitleRef.current, selectedTemplate, pageMargins, lineSpacing, paragraphSpacing, content: editor.getJSON(), updatedAt: new Date().toISOString()
        }))
        setSaveState('모든 변경 사항 저장됨')
      } catch { setSaveState('저장 실패') }
    }, 400)
    return () => clearTimeout(timer)
  }, [docTitle, editor, selectedTemplate, pageMargins, lineSpacing, paragraphSpacing])

  const handleTitleChange = (event) => {
    const next = event.target.value
    docTitleRef.current = next
    setDocTitle(next)
  }

  const applyTemplate = (key) => {
    const template = TEMPLATES[key]
    if (!editor || !template) return
    if (!window.confirm(`현재 내용을 '${template.label}' 양식으로 교체할까요?`)) return
    setSelectedTemplate(key)
    docTitleRef.current = template.title
    setDocTitle(template.title)
    editor.commands.setContent(template.content)
    setPageCount(1)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ title: template.title, selectedTemplate: key, pageMargins, lineSpacing, paragraphSpacing, content: editor.getJSON(), updatedAt: new Date().toISOString() })) } catch {}
    setSaveState('양식 적용 및 저장 완료')
  }

  const createBlankDocument = () => {
    if (!editor) return
    if (!window.confirm('새 빈 문서를 만들까요? 현재 내용은 자동 저장 덮어쓰기 전에 JSON 백업으로 남겨두는 것이 좋습니다.')) return
    setSelectedTemplate('default')
    setPageCount(1)
    docTitleRef.current = '새 문서'
    setDocTitle('새 문서')
    editor.commands.setContent('<p></p>')
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ title: '새 문서', content: editor.getJSON(), updatedAt: new Date().toISOString() })) } catch {}
    setSaveState('새 문서 생성됨')
  }

  const importJson = (event) => {
    const file = event.target.files?.[0]
    if (!file || !editor) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'))
        if (!parsed.content) throw new Error('invalid backup')
        const restoredTitle = parsed.title || '복원된 문서'
        docTitleRef.current = restoredTitle
        setDocTitle(restoredTitle)
        if (parsed.selectedTemplate && TEMPLATES[parsed.selectedTemplate]) setSelectedTemplate(parsed.selectedTemplate)
        else setSelectedTemplate('default')
        if (parsed.pageMargins) setPageMargins(parsed.pageMargins)
        else if (parsed.pageMargin) setPageMargins(legacyMargins(parsed.pageMargin))
        if (parsed.lineSpacing) setLineSpacing(Number(parsed.lineSpacing))
        if (parsed.paragraphSpacing !== undefined) setParagraphSpacing(Number(parsed.paragraphSpacing))
        editor.commands.setContent(parsed.content)
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ title: restoredTitle, selectedTemplate: parsed.selectedTemplate || 'default', pageMargins: parsed.pageMargins || legacyMargins(parsed.pageMargin || '20mm'), lineSpacing: parsed.lineSpacing || 180, paragraphSpacing: parsed.paragraphSpacing ?? 10, content: parsed.content, updatedAt: new Date().toISOString() }))
        setSaveState('JSON 백업 복원 완료')
      } catch { alert('올바른 편집기 JSON 백업 파일이 아닙니다.') }
    }
    reader.readAsText(file, 'utf-8')
    event.target.value = ''
  }

  const saveNow = useCallback(() => {
    if (!editor) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        title: docTitleRef.current, pageMargins, lineSpacing, paragraphSpacing, content: editor.getJSON(), updatedAt: new Date().toISOString()
      }))
      setSaveState('모든 변경 사항 저장됨')
    } catch { setSaveState('저장 실패') }
  }, [editor, docTitle, pageMargins, lineSpacing, paragraphSpacing])

  const addImage = async (event) => {
    const files = Array.from(event.target.files || []).filter(file => file.type.startsWith('image/'))
    if (!files.length || !editor) return
    const readAsDataUrl = file => new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve({ type: 'image', attrs: { src: reader.result, alt: file.name } })
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    try {
      const imageNodes = await Promise.all(files.map(readAsDataUrl))
      editor.chain().focus().insertContent(imageNodes).run()
    } catch {
      alert('이미지를 불러오지 못했습니다. 파일 형식을 확인해 주세요.')
    } finally {
      event.target.value = ''
    }
  }

  const exportJson = () => {
    if (!editor) return
    const blob = new Blob([JSON.stringify({ version: '3.6.0', title: docTitleRef.current, selectedTemplate, pageMargins, lineSpacing, paragraphSpacing, content: editor.getJSON(), exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' })
    downloadBlob(blob, `${safeName(docTitle)}.json`)
  }

  const exportHtml = () => {
    if (!editor) return
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${escapeHtml(docTitle)}</title><style>body{font-family:Arial,'Malgun Gothic',sans-serif;line-height:${lineSpacing / 100};margin:${pageMargins.top}mm ${pageMargins.right}mm ${pageMargins.bottom}mm ${pageMargins.left}mm}table{border-collapse:collapse;width:100%}td,th{border:1px solid #555;padding:6px}img{max-width:100%}</style></head><body>${editor.getHTML()}</body></html>`
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${safeName(docTitle)}.html`)
  }

  const exportDocx = async () => {
    if (!editor || exporting) return
    setExporting(true)
    try {
      const { default: HTMLtoDOCX } = await import('html-to-docx')
      const marginTwips = value => Math.round(Number(value) * 56.6929)
      const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>body{font-family:'Malgun Gothic',Arial,sans-serif;font-size:11pt;line-height:${lineSpacing / 100};p{margin-bottom:${paragraphSpacing}pt}}table{border-collapse:collapse;width:100%}td,th{border:1px solid #777;padding:5pt}img{max-width:100%}h1{font-size:22pt}h2{font-size:17pt}</style></head><body>${editor.getHTML()}</body></html>`
      const result = await HTMLtoDOCX(html, null, {
        table: { row: { cantSplit: true } },
        pageNumber: true,
        font: 'Malgun Gothic',
        margins: { top: marginTwips(pageMargins.top), right: marginTwips(pageMargins.right), bottom: marginTwips(pageMargins.bottom), left: marginTwips(pageMargins.left) }
      })
      const blob = result instanceof Blob ? result : new Blob([result], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
      downloadBlob(blob, `${safeName(docTitle)}.docx`)
      setSaveState('DOCX 파일 생성 완료')
    } catch (error) {
      console.error(error)
      alert('DOCX 파일 생성에 실패했습니다. 패키지 설치 상태를 확인해 주세요.')
    } finally {
      setExporting(false)
    }
  }

  const exportHwpx = async () => {
    if (!editor || exporting) return
    const confirmed = window.confirm('HWPX 내보내기는 현재 실험적 초기 구현입니다. 텍스트와 기본 문단 중심으로 변환되며, 글자 서식·표·그림의 완전한 호환은 보장되지 않습니다. 계속할까요?')
    if (!confirmed) return
    setExporting(true)
    try {
      const JSZip = (await import('jszip')).default
      const zip = new JSZip()
      const xmlEscape = (value) => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
      const paragraphs = editor.getText().split('\n').map((line, index) => `<hp:p id="${index + 1}" paraPrIDRef="0" styleIDRef="0"><hp:run charPrIDRef="0"><hp:t>${xmlEscape(line || ' ')}</hp:t></hp:run></hp:p>`).join('')
      const section = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph" xmlns:hc="http://www.hancom.co.kr/hwpml/2011/core">${paragraphs}</hs:sec>`
      const header = `<?xml version="1.0" encoding="UTF-8"?><hh:head xmlns:hh="http://www.hancom.co.kr/hwpml/2011/head"><hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/><hh:refList><hh:fontfaces><hh:fontface lang="HANGUL"><hh:font name="맑은 고딕" type="TTF"/></hh:fontface></hh:fontfaces><hh:borderFills><hh:borderFill id="0"/></hh:borderFills><hh:charProperties><hh:charPr id="0" height="1100" textColor="#000000"/></hh:charProperties><hh:paraProperties><hh:paraPr id="0" align="LEFT"/></hh:paraProperties><hh:styles><hh:style id="0" type="PARA" name="바탕글" paraPrIDRef="0" charPrIDRef="0"/></hh:styles><hh:bullets/><hh:numberings/></hh:refList></hh:head>`
      const contentHpf = `<?xml version="1.0" encoding="UTF-8"?><opf:package xmlns:opf="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/" version="1.0"><opf:metadata><dc:title>${xmlEscape(docTitle)}</dc:title><dc:language>ko-KR</dc:language></opf:metadata><opf:manifest><opf:item id="header" href="header.xml" media-type="application/xml"/><opf:item id="section0" href="section0.xml" media-type="application/xml"/><opf:item id="settings" href="settings.xml" media-type="application/xml"/></opf:manifest><opf:spine><opf:itemref idref="section0"/></opf:spine></opf:package>`
      const container = `<?xml version="1.0" encoding="UTF-8"?><ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/></ocf:rootfiles></ocf:container>`
      const version = `<?xml version="1.0" encoding="UTF-8"?><ha:HCFVersion xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app" targetApplication="WORDPROC" major="5" minor="1" micro="0" buildNumber="0" os="Web"/>`
      const settings = `<?xml version="1.0" encoding="UTF-8"?><ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app"/>`
      zip.file('mimetype', 'application/hwp+zip', { compression: 'STORE' })
      zip.file('version.xml', version)
      zip.file('META-INF/container.xml', container)
      zip.file('Contents/content.hpf', contentHpf)
      zip.file('Contents/header.xml', header)
      zip.file('Contents/section0.xml', section)
      zip.file('Contents/settings.xml', settings)
      zip.file('Preview/PrvText.txt', `${docTitle}\n\n${editor.getText()}`)
      const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/hwp+zip' })
      downloadBlob(blob, `${safeName(docTitle)}.hwpx`)
      setSaveState('HWPX 초안 파일 생성 완료')
    } catch (error) {
      console.error(error)
      alert('HWPX 파일 생성에 실패했습니다. 패키지 설치 상태를 확인해 주세요.')
    } finally {
      setExporting(false)
    }
  }

  const printPdf = () => {
    saveNow()
    window.print()
  }

  const insertTable = () => {
    const rows = Math.min(30, Math.max(1, Number.parseInt(tableRows, 10) || 1))
    const cols = Math.min(15, Math.max(1, Number.parseInt(tableCols, 10) || 1))
    editor?.chain().focus().insertTable({ rows, cols, withHeaderRow: tableHeader }).run()
    setTableRows(String(rows))
    setTableCols(String(cols))
    setTableSizeOpen(false)
  }

  const tableAction = (command) => editor?.chain().focus()[command]().run()

  const commitFontSize = (rawPt) => {
    const nextPx = ptToPx(rawPt)
    if (!nextPx) {
      setFontSizeInput(pxToPt(fontSize))
      return
    }
    const clampedPt = Math.min(200, Math.max(4, parseFloat(rawPt)))
    setFontSize(nextPx)
    setFontSizeInput(String(clampedPt))
    editor?.chain().focus().setMark('textStyle', { fontSize: nextPx }).run()
  }

  const handleFontSizeChange = (value) => {
    setFontSizeInput(value)
    const trimmed = value.trim()
    if (!trimmed) return
    const num = Number(trimmed)
    if (PT_OPTIONS.includes(num)) {
      const nextPx = ptToPx(num)
      if (nextPx) {
        setFontSize(nextPx)
        editor?.chain().focus().setMark('textStyle', { fontSize: nextPx }).run()
      }
    }
  }

  const runMenuAction = (fn) => {
    setOpenMenu(null)
    fn()
  }

  const MENU_ITEMS = {
    file: [
      { label: '새 빈 문서', action: createBlankDocument },
      { label: 'JSON 백업 불러오기', action: () => jsonInput.current?.click() },
      { label: 'PDF로 저장', action: printPdf }
    ],
    insert: [
      { label: '표 삽입 및 크기 지정', action: () => setTableSizeOpen(true) },
      { label: '그림 삽입', action: () => fileInput.current?.click() }
    ],
    format: [
      { label: '굵게', action: () => editor?.chain().focus().toggleBold().run() },
      { label: '기울임', action: () => editor?.chain().focus().toggleItalic().run() },
      { label: '밑줄', action: () => editor?.chain().focus().toggleUnderline().run() }
    ],
    page: [
    ],
    templates: [
      { label: '기본 문서', action: () => applyTemplate('default') },
      { label: '이력서', action: () => applyTemplate('resume') },
      { label: '회의록', action: () => applyTemplate('minutes') },
      { label: '업무 보고서', action: () => applyTemplate('report') }
    ],
    docInfo: [
      {
        label: `문서 정보 보기 (${pageCount}쪽 · ${editor ? editor.getText().length : 0}자)`,
        action: () =>
          alert(
            `용지: A4 · 세로\n페이지 수: ${pageCount}쪽\n글자 수: ${editor ? editor.getText().length : 0}자\n여백: 위 ${pageMargins.top} / 아래 ${pageMargins.bottom} / 왼쪽 ${pageMargins.left} / 오른쪽 ${pageMargins.right}mm\n줄 간격: ${lineSpacing}%\n저장 방식: 브라우저 자동 저장`
          )
      }
    ],
    exportMenu: [
      { label: '지금 저장', action: saveNow },
      { label: 'PDF로 저장', action: printPdf },
      { label: 'Word 문서로 저장 (.docx)', action: exportDocx },
      { label: '한글 문서로 저장 (.hwpx)', action: exportHwpx },
      { label: 'HTML로 내보내기', action: exportHtml },
      { label: '편집 원본 백업 (JSON)', action: exportJson },
      { label: 'JSON 백업 불러오기', action: () => jsonInput.current?.click() }
    ],
    tableMenu: [
      { label: '행 추가', action: () => editor?.chain().focus().addRowAfter().run() },
      { label: '열 추가', action: () => editor?.chain().focus().addColumnAfter().run() },
      { label: '행 삭제', action: () => editor?.chain().focus().deleteRow().run() },
      { label: '열 삭제', action: () => editor?.chain().focus().deleteColumn().run() },
      { label: '셀 병합', action: () => editor?.chain().focus().mergeCells().run() },
      { label: '셀 분할', action: () => editor?.chain().focus().splitCell().run() }
    ],
    help: [
      {
        label: '저장 및 백업 안내',
        action: () =>
          alert(
            '로그인 없이 브라우저(localStorage)에 자동 저장됩니다. 다른 기기로 옮기거나 안전하게 보관하려면 JSON 백업을 함께 저장해 두세요.'
          )
      }
    ]
  }

  if (!editor) return null

  return (
    <div className="app-shell">
      <header className="titlebar">
        <div className="brand"><div className="brand-mark">한</div><div><strong>한글 웹 문서 편집기</strong><small>간편한 온라인 문서 작성</small></div></div>
        <div className="title-input-wrap"><input aria-label="문서 제목" value={docTitle} onChange={handleTitleChange} /></div>
        <div className="title-actions">
          <span className="save-status"><span className="save-dot" />{saveState}</span>
          <div className="save-menu-wrap" ref={saveMenuRef}>
            <button type="button" className="save-icon-btn" aria-label="저장 및 내보내기" title="저장 및 내보내기" aria-expanded={openMenu === 'save'} onClick={() => setOpenMenu(prev => prev === 'save' ? null : 'save')}><Save size={18}/></button>
            {openMenu === 'save' && (
              <div className="menu-dropdown save-menu-dropdown" role="menu">
                <div className="save-menu-heading">저장 및 내보내기</div>
                {MENU_ITEMS.exportMenu.map(item => (
                  <button key={item.label} type="button" role="menuitem" className="menu-dropdown-item" onClick={() => runMenuAction(item.action)}>{item.label}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <nav className="menubar" ref={menuBarRef} aria-label="상단 메뉴">
        {[
          ['file', '파일'],
          ['insert', '입력'],
          ['page', '쪽'],
          ['templates', '서식 양식'],
          ['docInfo', '문서 정보'],
          ['tableMenu', '표 편집'],
          ['help', '도움말']
        ].map(([key, label]) => (
          <div key={key} className="menu-item-wrap">
            <button
              type="button"
              className={`menu-trigger ${openMenu === key ? 'is-open' : ''}`}
              aria-expanded={openMenu === key}
              onClick={() => setOpenMenu(prev => (prev === key ? null : key))}
            >
              <span>{label}</span>
              {key !== 'help' && <ChevronDown size={12} />}
            </button>
            {openMenu === key && (key === 'page' ? (
              <div className="menu-dropdown page-menu-dropdown" role="group" aria-label="쪽 여백 설정">
                <div className="page-menu-title">쪽 여백</div>
                <div className="page-menu-fields">
                  {['top', 'bottom', 'left', 'right'].map(side => (
                    <label className="page-menu-field" key={side}>
                      <span>{{ top: '위쪽', bottom: '아래쪽', left: '왼쪽', right: '오른쪽' }[side]}</span>
                      <span className="page-menu-input-wrap">
                        <input type="number" min="0" max="60" step="1" value={pageMargins[side]} aria-label={`${side} 쪽 여백 (mm)`} onChange={e => setPageMargins(prev => ({ ...prev, [side]: e.target.value === '' ? '' : Math.min(60, Math.max(0, Number(e.target.value))) }))} onBlur={() => setPageMargins(prev => ({ ...prev, [side]: prev[side] === '' ? 20 : prev[side] }))}/>
                        <i>mm</i>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="page-menu-presets">
                  <button type="button" onClick={() => setPageMargins({ top: 15, right: 15, bottom: 15, left: 15 })}>좁게</button>
                  <button type="button" onClick={() => setPageMargins({ top: 20, right: 20, bottom: 20, left: 20 })}>보통</button>
                  <button type="button" onClick={() => setPageMargins({ top: 25, right: 25, bottom: 25, left: 25 })}>넓게</button>
                </div>
              </div>
            ) : (
              <div className="menu-dropdown" role="menu">
                {MENU_ITEMS[key].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    className="menu-dropdown-item"
                    onClick={() => runMenuAction(item.action)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ))}
        <input ref={jsonInput} type="file" accept=".json,application/json" hidden onChange={importJson} />
      </nav>

      <section className="ribbon">
        <div className="ribbon-group font-group">
          <div className="font-row">
            <select aria-label="글꼴" value={fontFamily} onChange={e => { setFontFamily(e.target.value); editor.chain().focus().setFontFamily(e.target.value).run() }}>
              <option value="Noto Serif KR">Noto Serif KR (명조)</option><option value="Noto Sans KR">Noto Sans KR (고딕)</option><option value="Malgun Gothic">맑은 고딕</option>
              <option value="Batang">바탕</option><option value="Gulim">굴림</option><option value="Arial">Arial</option>
            </select>
            <div className="font-size-box">
              <input
                type="text"
                inputMode="decimal"
                list="pt-size-options"
                aria-label="글자 크기 (pt)"
                value={fontSizeInput}
                onChange={e => handleFontSizeChange(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commitFontSize(fontSizeInput)
                  }
                }}
                onBlur={() => commitFontSize(fontSizeInput)}
              />
              <span className="unit-label">pt</span>
              <datalist id="pt-size-options">
                {PT_OPTIONS.map(pt => <option key={pt} value={pt} label={`${pt}pt`} />)}
              </datalist>
            </div>
          </div>
          <div className="tool-row">
            <ToolButton title="굵게" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={17}/></ToolButton>
            <ToolButton title="기울임" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={17}/></ToolButton>
            <ToolButton title="밑줄" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon size={17}/></ToolButton>
            <ToolButton title="취소선" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={17}/></ToolButton>
            <label className="color-tool" title="글자색">A<input type="color" defaultValue="#222222" onChange={e => editor.chain().focus().setColor(e.target.value).run()}/></label>
            <label className="color-tool marker-tool" title="형광펜"><Highlighter size={16}/><input type="color" defaultValue="#fff19a" onChange={e => editor.chain().focus().toggleHighlight({ color: e.target.value }).run()}/></label>
          </div>
        </div>
        <div className="ribbon-group">
          <div className="tool-row">
            <ToolButton title="왼쪽 정렬" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}><AlignLeft size={17}/></ToolButton>
            <ToolButton title="가운데 정렬" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}><AlignCenter size={17}/></ToolButton>
            <ToolButton title="오른쪽 정렬" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}><AlignRight size={17}/></ToolButton>
            <ToolButton title="글머리 기호" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={17}/></ToolButton>
            <ToolButton title="번호 매기기" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={17}/></ToolButton>
          </div>
        </div>
        <div className="ribbon-group">
          <div className="tool-row">
            <div className="table-insert-wrap">
              <ToolButton title="표 삽입 — 행과 열 지정" active={tableSizeOpen} onClick={() => setTableSizeOpen(v => !v)}><Table2 size={18}/></ToolButton>
              {tableSizeOpen && <div className="table-size-popover" role="group" aria-label="표 크기 설정">
                <strong>표 크기 지정</strong>
                <label>행 <input type="number" min="1" max="30" value={tableRows} onChange={e => setTableRows(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') insertTable() }}/></label>
                <label>열 <input type="number" min="1" max="15" value={tableCols} onChange={e => setTableCols(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') insertTable() }}/></label>
                <label className="table-header-option"><input type="checkbox" checked={tableHeader} onChange={e => setTableHeader(e.target.checked)}/> 첫 행을 제목 행으로</label>
                <button type="button" className="table-insert-confirm" onClick={insertTable}>표 삽입</button>
              </div>}
            </div>
            {editor.isActive('table') && <div className="table-context-tools" aria-label="표 편집 도구">
              <ToolButton title="아래에 행 추가" onClick={() => tableAction('addRowAfter')}><Plus size={15}/>행</ToolButton>
              <ToolButton title="오른쪽에 열 추가" onClick={() => tableAction('addColumnAfter')}><Plus size={15}/>열</ToolButton>
              <ToolButton title="행 삭제" onClick={() => tableAction('deleteRow')}><Minus size={15}/>행</ToolButton>
              <ToolButton title="열 삭제" onClick={() => tableAction('deleteColumn')}><Minus size={15}/>열</ToolButton>
              <ToolButton title="셀 병합" disabled={!editor.can().mergeCells()} onClick={() => tableAction('mergeCells')}>병합</ToolButton>
              <ToolButton title="셀 분할" disabled={!editor.can().splitCell()} onClick={() => tableAction('splitCell')}>분할</ToolButton>
            </div>}
            <ToolButton title="그림 삽입 (여러 장 선택 가능)" onClick={() => fileInput.current?.click()}><ImagePlus size={18}/></ToolButton>
            {editor.isActive('image') && <>
              <ToolButton title="사진 왼쪽 배치" active={editor.getAttributes('image').align === 'left'} onClick={() => editor.chain().focus().updateAttributes('image', { align: 'left' }).run()}><AlignLeft size={16}/></ToolButton>
              <ToolButton title="사진 가운데 배치" active={!editor.getAttributes('image').align || editor.getAttributes('image').align === 'center'} onClick={() => editor.chain().focus().updateAttributes('image', { align: 'center' }).run()}><AlignCenter size={16}/></ToolButton>
              <ToolButton title="사진 오른쪽 배치" active={editor.getAttributes('image').align === 'right'} onClick={() => editor.chain().focus().updateAttributes('image', { align: 'right' }).run()}><AlignRight size={16}/></ToolButton>
            </>}
            <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={addImage}/>
          </div>
        </div>
        <div className="ribbon-group">
          <div className="tool-row">
            <ToolButton title="실행 취소" onClick={() => editor.chain().focus().undo().run()}><Undo2 size={17}/></ToolButton>
            <ToolButton title="다시 실행" onClick={() => editor.chain().focus().redo().run()}><Redo2 size={17}/></ToolButton>
          </div>
        </div>
        <div className="ribbon-group page-group">
          <div className="page-settings-grid">
            <label className="page-number-setting">줄 간격
              <span><input type="text" inputMode="numeric" value={lineSpacingInput} aria-label="줄 간격 (%)" onChange={e => setLineSpacingInput(e.target.value)} onBlur={() => { const parsed = Number(lineSpacingInput); setLineSpacing(Number.isFinite(parsed) && lineSpacingInput.trim() !== '' ? Math.min(300, Math.max(50, parsed)) : lineSpacing) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}/><i>%</i></span>
            </label>
            <label className="page-number-setting">문단 뒤
              <span><input type="number" min="0" max="100" step="1" value={paragraphSpacing} aria-label="문단 뒤 간격 (pt)" onChange={e => setParagraphSpacing(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}/><i>pt</i></span>
            </label>
          </div>
          <div className="zoom-controls">
            <button type="button" className="tool-btn" title="축소" onClick={() => setZoom(v => Math.max(60, v-10))}><Minus size={15}/></button>
            <span className="zoom-value">{zoom}%</span>
            <button type="button" className="tool-btn" title="확대" onClick={() => setZoom(v => Math.min(130, v+10))}><Plus size={15}/></button>
          </div>
        </div>
      </section>

      <main className="workspace">
        <section className="page-stage">
          <div className="stage-topline"><span>문서 편집 영역 · {pageCount}페이지</span><span>A4 · 210 × 297 mm</span></div>
          <div className="page-zoom" style={{ transform: `scale(${zoom/100})` }}>
            <article className={`paper ${selectedTemplate !== "default" ? `template-page template-${selectedTemplate}` : ""}`} style={{ '--page-margin-top': `${pageMargins.top}mm`, '--page-margin-right': `${pageMargins.right}mm`, '--page-margin-bottom': `${pageMargins.bottom}mm`, '--page-margin-left': `${pageMargins.left}mm`, '--page-count': pageCount, '--line-spacing': lineSpacing / 100, '--paragraph-spacing': `${paragraphSpacing}pt`, '--paper-width': `${pageCount * 794 + (pageCount - 1) * 40}px`, '--column-gap': `calc(40px + ${pageMargins.left}mm + ${pageMargins.right}mm)` }}>
              <div className="paper-headers">{Array.from({ length: pageCount }, (_, i) => <span key={i}>{i === 0 ? (docTitle || '제목 없음') : (docTitle || '제목 없음')}</span>)}</div>
              <EditorContent editor={editor}/>
              <div className="paper-footers">{Array.from({ length: pageCount }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
            </article>
          </div>
          <div className="stage-help">문서 내용은 이 브라우저에 자동 저장됩니다. 페이지는 입력 내용에 따라 자동으로 나뉩니다. 중요한 문서는 JSON 백업도 함께 보관하세요.</div>
        </section>
      </main>
      <footer className="statusbar">
        <span>한글 웹 문서 편집기 v3.4</span>
        <span>{editor.storage.characterCount?.characters?.() ?? editor.getText().length}자 · A4 · 한국어</span>
      </footer>
    </div>
  )
}

function safeName(value) {
  return (value || '문서').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60)
}
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}
