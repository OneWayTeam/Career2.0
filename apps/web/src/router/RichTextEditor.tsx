import {
  Bold,
  Code2,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  RemoveFormatting,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button, Input } from '@/ui';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdown(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer">$1</a>',
  );
  return html;
}

function markdownToHtml(markdown: string): string {
  const source = markdown.replace(/\r\n/g, '\n').trim();
  if (!source) return '';

  const lines = source.split('\n');
  const out: string[] = [];
  let codeLines: string[] | null = null;
  let ulItems: string[] = [];
  let olItems: string[] = [];

  const flushLists = () => {
    if (ulItems.length) {
      out.push(`<ul>${ulItems.map((item) => `<li>${item}</li>`).join('')}</ul>`);
      ulItems = [];
    }
    if (olItems.length) {
      out.push(`<ol>${olItems.map((item) => `<li>${item}</li>`).join('')}</ol>`);
      olItems = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      flushLists();
      if (codeLines) {
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        codeLines = null;
      } else {
        codeLines = [];
      }
      continue;
    }
    if (codeLines) {
      codeLines.push(line);
      continue;
    }
    if (!trimmed) {
      flushLists();
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      if (olItems.length) flushLists();
      ulItems.push(renderInlineMarkdown(trimmed.replace(/^[-*]\s+/, '')));
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      if (ulItems.length) flushLists();
      olItems.push(renderInlineMarkdown(trimmed.replace(/^\d+\.\s+/, '')));
      continue;
    }
    flushLists();
    if (trimmed.startsWith('### ')) {
      out.push(`<h3>${renderInlineMarkdown(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      out.push(`<h2>${renderInlineMarkdown(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      out.push(`<h2>${renderInlineMarkdown(trimmed.slice(2))}</h2>`);
    } else if (trimmed.startsWith('>')) {
      out.push(`<blockquote>${renderInlineMarkdown(trimmed.replace(/^>\s?/, ''))}</blockquote>`);
    } else {
      out.push(`<p>${renderInlineMarkdown(trimmed)}</p>`);
    }
  }

  if (codeLines) {
    out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  flushLists();
  return out.join('');
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '\n';
  const inner = Array.from(el.childNodes).map(serializeInline).join('');
  if (!inner.trim() && tag !== 'code') return inner;
  if (tag === 'strong' || tag === 'b') return `**${inner.trim()}**`;
  if (tag === 'em' || tag === 'i') return `*${inner.trim()}*`;
  if (tag === 'code') return `\`${el.textContent ?? ''}\``;
  if (tag === 'a') {
    const href = el.getAttribute('href')?.trim();
    return href && /^https?:\/\//i.test(href) ? `[${inner.trim() || href}](${href})` : inner;
  }
  return inner;
}

function htmlToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];

  function walkBlock(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/\u00a0/g, ' ').trim();
      if (text) blocks.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'h1' || tag === 'h2') {
      const text = Array.from(el.childNodes).map(serializeInline).join('').trim();
      if (text) blocks.push(`## ${text}`);
      return;
    }
    if (tag === 'h3' || tag === 'h4') {
      const text = Array.from(el.childNodes).map(serializeInline).join('').trim();
      if (text) blocks.push(`### ${text}`);
      return;
    }
    if (tag === 'blockquote') {
      const text = Array.from(el.childNodes).map(serializeInline).join('').trim();
      if (text) {
        blocks.push(
          text
            .split('\n')
            .map((line) => `> ${line.trim()}`)
            .join('\n'),
        );
      }
      return;
    }
    if (tag === 'pre') {
      const code = (el.textContent ?? '').replace(/\n+$/, '');
      if (code.trim()) blocks.push(`\`\`\`\n${code}\n\`\`\``);
      return;
    }
    if (tag === 'ul') {
      const items = Array.from(el.children)
        .filter((child) => child.tagName.toLowerCase() === 'li')
        .map((li) => `- ${Array.from(li.childNodes).map(serializeInline).join('').trim()}`)
        .filter((line) => line.length > 2);
      if (items.length) blocks.push(items.join('\n'));
      return;
    }
    if (tag === 'ol') {
      const items = Array.from(el.children)
        .filter((child) => child.tagName.toLowerCase() === 'li')
        .map(
          (li, idx) =>
            `${idx + 1}. ${Array.from(li.childNodes).map(serializeInline).join('').trim()}`,
        )
        .filter((line) => line.replace(/^\d+\.\s*/, '').length > 0);
      if (items.length) blocks.push(items.join('\n'));
      return;
    }
    if (tag === 'p' || tag === 'div') {
      const hasBlockChild = Array.from(el.children).some((child) =>
        ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'blockquote', 'pre'].includes(
          child.tagName.toLowerCase(),
        ),
      );
      if (hasBlockChild) {
        for (const child of Array.from(el.childNodes)) walkBlock(child);
        return;
      }
      const text = Array.from(el.childNodes).map(serializeInline).join('').trim();
      if (text) blocks.push(text);
      return;
    }
    const fallback = serializeInline(el).trim();
    if (fallback) blocks.push(fallback);
  }

  for (const child of Array.from(root.childNodes)) {
    walkBlock(child);
  }

  return blocks.join('\n\n').trim();
}

interface RichTextEditorProps {
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (markdown: string) => void;
}

export function RichTextEditor({
  label,
  value,
  placeholder = 'Начните писать текст урока — выделяйте фрагменты и используйте панель форматирования сверху.',
  disabled = false,
  onChange,
}: RichTextEditorProps) {
  const id = useId();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);
  const savedRangeRef = useRef<Range | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  // Initialize and sync external value updates (e.g. lesson switch or reset)
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || el.innerHTML === '') {
      el.innerHTML = markdownToHtml(value);
      lastEmittedRef.current = value;
    }
  }, [value]);

  function emitChange() {
    const el = surfaceRef.current;
    if (!el) return;
    const md = htmlToMarkdown(el);
    lastEmittedRef.current = md;
    onChange(md);
  }

  function exec(command: string, commandValue?: string) {
    if (disabled) return;
    const el = surfaceRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, commandValue);
    emitChange();
  }

  function insertCodeBlock() {
    if (disabled) return;
    const el = surfaceRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim() || 'пример кода';
    document.execCommand(
      'insertHTML',
      false,
      `<pre><code>${escapeHtml(selectedText)}</code></pre><p><br></p>`,
    );
    emitChange();
  }

  function insertCallout() {
    if (disabled) return;
    const el = surfaceRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim() || 'Важное замечание или совет для школьника';
    document.execCommand(
      'insertHTML',
      false,
      `<blockquote>${escapeHtml(selectedText)}</blockquote><p><br></p>`,
    );
    emitChange();
  }

  function openLinkBar() {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
      setLinkText(selection.toString());
    } else {
      savedRangeRef.current = null;
      setLinkText('');
    }
    setLinkUrl('');
    setLinkError('');
    setLinkOpen((prev) => !prev);
  }

  function applyLink() {
    const trimmedUrl = linkUrl.trim();
    try {
      const parsed = new URL(trimmedUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('bad');
    } catch {
      setLinkError('Укажите ссылку, начинающуюся с http:// или https://');
      return;
    }
    const el = surfaceRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection();
    if (savedRangeRef.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
    }
    const labelText = linkText.trim() || trimmedUrl;
    document.execCommand(
      'insertHTML',
      false,
      `<a href="${escapeHtml(trimmedUrl)}" target="_blank" rel="noreferrer">${escapeHtml(labelText)}</a>`,
    );
    setLinkOpen(false);
    setLinkUrl('');
    setLinkText('');
    setLinkError('');
    emitChange();
  }

  const plainWords = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className="wysiwyg-editor" data-disabled={disabled ? 'true' : undefined}>
      <div className="wysiwyg-header">
        <label htmlFor={id} className="wysiwyg-label">
          {label}
        </label>
        <span className="org-md-stats">
          {plainWords} слов · ~{Math.max(1, Math.ceil(plainWords / 160))} мин чтения
        </span>
      </div>

      <div className="wysiwyg-toolbar" role="toolbar" aria-label="Форматирование текста">
        <div className="wysiwyg-toolbar-group">
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Заголовок раздела"
            aria-label="Заголовок раздела"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('formatBlock', 'H2')}
          >
            <Heading2 size={15} aria-hidden="true" />
            <span>Заголовок</span>
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Подзаголовок"
            aria-label="Подзаголовок"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('formatBlock', 'H3')}
          >
            <Heading3 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Обычный абзац"
            aria-label="Обычный абзац"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('formatBlock', 'P')}
          >
            <Pilcrow size={15} aria-hidden="true" />
          </button>
        </div>

        <span className="wysiwyg-toolbar-sep" aria-hidden="true" />

        <div className="wysiwyg-toolbar-group">
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Жирный (Ctrl+B)"
            aria-label="Жирный"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('bold')}
          >
            <Bold size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Курсив (Ctrl+I)"
            aria-label="Курсив"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('italic')}
          >
            <Italic size={15} aria-hidden="true" />
          </button>
        </div>

        <span className="wysiwyg-toolbar-sep" aria-hidden="true" />

        <div className="wysiwyg-toolbar-group">
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Маркированный список"
            aria-label="Маркированный список"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('insertUnorderedList')}
          >
            <List size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Нумерованный список"
            aria-label="Нумерованный список"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('insertOrderedList')}
          >
            <ListOrdered size={15} aria-hidden="true" />
          </button>
        </div>

        <span className="wysiwyg-toolbar-sep" aria-hidden="true" />

        <div className="wysiwyg-toolbar-group">
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Важный совет / цитата"
            aria-label="Важный совет"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={insertCallout}
          >
            <Quote size={15} aria-hidden="true" />
            <span>Совет</span>
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Блок кода"
            aria-label="Блок кода"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={insertCodeBlock}
          >
            <Code2 size={15} aria-hidden="true" />
            <span>Код</span>
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Вставить ссылку"
            aria-label="Вставить ссылку"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={openLinkBar}
          >
            <Link2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="wysiwyg-tool-btn"
            title="Очистить форматирование"
            aria-label="Очистить форматирование"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('removeFormat')}
          >
            <RemoveFormatting size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {linkOpen && (
        <div className="wysiwyg-link-bar">
          <Input
            label="Текст ссылки"
            placeholder="Например: Документация ГУАП"
            value={linkText}
            onChange={(e) => setLinkText(e.currentTarget.value)}
          />
          <Input
            label="Адрес (URL)"
            type="url"
            placeholder="https://..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.currentTarget.value)}
          />
          <div className="wysiwyg-link-actions">
            <Button type="button" variant="primary" onClick={applyLink}>
              Вставить
            </Button>
            <Button type="button" variant="quiet" onClick={() => setLinkOpen(false)}>
              Отмена
            </Button>
          </div>
          {linkError && (
            <p role="alert" className="wysiwyg-link-error">
              {linkError}
            </p>
          )}
        </div>
      )}

      <textarea
        id={id}
        aria-label={label}
        className="ui-visually-hidden"
        tabIndex={-1}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          const next = e.currentTarget.value;
          lastEmittedRef.current = next;
          if (surfaceRef.current) {
            surfaceRef.current.innerHTML = markdownToHtml(next);
          }
          onChange(next);
        }}
      />

      <div
        ref={surfaceRef}
        role="textbox"
        aria-multiline="true"
        aria-label={`${label} (редактор)`}
        contentEditable={!disabled}
        suppressContentEditableWarning
        data-placeholder={placeholder}
        className="wysiwyg-surface"
        onInput={emitChange}
        onBlur={emitChange}
      />
    </div>
  );
}
