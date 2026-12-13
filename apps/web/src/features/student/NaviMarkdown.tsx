import { ArrowUpRight, BarChart3, Check, Copy } from 'lucide-react';
import { Fragment, type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';

interface ChartBarItem {
  label: string;
  value: number;
  note?: string;
  tone?: 'brand' | 'success' | 'info' | 'warning';
}

interface ChartMetricItem {
  label: string;
  value: string;
  note?: string;
  tone?: 'brand' | 'success' | 'info' | 'warning';
}

interface ChartActionItem {
  label: string;
  route: string;
}

interface ParsedChartSpec {
  type: 'bar' | 'metrics' | 'actions';
  title?: string;
  unit?: string;
  max?: number;
  reference?: { label: string; value: number };
  items: unknown[];
}

function normalizeTone(raw: unknown): 'brand' | 'success' | 'info' | 'warning' {
  if (raw === 'success' || raw === 'info' || raw === 'warning' || raw === 'brand') return raw;
  return 'brand';
}

function formatChartNumber(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString('ru-RU');
  return value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

function parseChartSpec(rawJson: string): ParsedChartSpec | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    const type = obj.type;
    if (type !== 'bar' && type !== 'metrics' && type !== 'actions') return null;

    let items: unknown[] | null =
      Array.isArray(obj.items) && obj.items.length > 0 ? obj.items : null;
    let title = typeof obj.title === 'string' ? obj.title.trim() : undefined;

    // Also gracefully support Chart.js-style { type: "bar", data: { labels, datasets } }
    if (!items && type === 'bar' && obj.data && typeof obj.data === 'object') {
      const dataObj = obj.data as Record<string, unknown>;
      const labels = Array.isArray(dataObj.labels) ? dataObj.labels : [];
      const datasets = Array.isArray(dataObj.datasets) ? dataObj.datasets : [];
      const firstDs =
        datasets[0] && typeof datasets[0] === 'object'
          ? (datasets[0] as Record<string, unknown>)
          : null;
      const values = firstDs && Array.isArray(firstDs.data) ? firstDs.data : [];
      if (labels.length > 0 && values.length > 0) {
        if (!title && typeof firstDs?.label === 'string' && firstDs.label.trim()) {
          title = firstDs.label.trim();
        }
        items = labels.map((lbl, idx) => ({
          label: String(lbl),
          value: Number(values[idx]),
          tone: idx === 0 ? 'success' : 'brand',
        }));
      }
    }

    if (!items || items.length === 0) return null;

    let reference: { label: string; value: number } | undefined;
    if (obj.reference && typeof obj.reference === 'object' && !Array.isArray(obj.reference)) {
      const refObj = obj.reference as Record<string, unknown>;
      const refVal = Number(refObj.value);
      if (Number.isFinite(refVal)) {
        reference = {
          label:
            typeof refObj.label === 'string' && refObj.label.trim()
              ? refObj.label.trim()
              : 'Ориентир',
          value: refVal,
        };
      }
    }

    return {
      type,
      title,
      unit: typeof obj.unit === 'string' ? obj.unit.trim() : undefined,
      max:
        typeof obj.max === 'number' && Number.isFinite(obj.max) && obj.max > 0
          ? obj.max
          : undefined,
      reference,
      items,
    };
  } catch {
    return null;
  }
}

function NaviChartWidget({ rawJson }: { rawJson: string }) {
  const spec = parseChartSpec(rawJson);
  if (!spec) {
    return <CodeBlock language="json" code={rawJson} />;
  }

  if (spec.type === 'bar') {
    const items: ChartBarItem[] = spec.items
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        label: typeof item.label === 'string' ? item.label.trim() : '',
        value: Number(item.value),
        note: typeof item.note === 'string' ? item.note.trim() : undefined,
        tone: normalizeTone(item.tone),
      }))
      .filter((item) => item.label.length > 0 && Number.isFinite(item.value) && item.value >= 0);

    if (items.length === 0) return null;

    const maxItem = Math.max(...items.map((item) => item.value), spec.reference?.value ?? 0, 1);
    const scaleMax = spec.max && spec.max >= maxItem ? spec.max : maxItem * 1.08;
    const refPercent =
      spec.reference && scaleMax > 0
        ? Math.min(100, Math.max(0, (spec.reference.value / scaleMax) * 100))
        : null;

    return (
      <figure className="navi-chart" data-testid="navi-chart-bar">
        <figcaption className="navi-chart__head">
          <span className="navi-chart__title">
            <BarChart3 size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>{spec.title ?? 'Сравнение показателей'}</span>
          </span>
          {spec.reference && (
            <span className="navi-chart__ref-pill">
              {spec.reference.label}:{' '}
              <strong>
                {formatChartNumber(spec.reference.value)}
                {spec.unit ? ` ${spec.unit}` : ''}
              </strong>
            </span>
          )}
        </figcaption>

        <div className="navi-chart__bars">
          {items.map((item, idx) => {
            const pct = Math.min(100, Math.max(2, (item.value / scaleMax) * 100));
            return (
              <div key={`${item.label}-${idx}`} className="navi-chart__row">
                <div className="navi-chart__row-meta">
                  <span className="navi-chart__row-label">{item.label}</span>
                  <span className="navi-chart__row-value">
                    {formatChartNumber(item.value)}
                    {spec.unit ? ` ${spec.unit}` : ''}
                    {item.note ? <small> · {item.note}</small> : null}
                  </span>
                </div>
                <div className="navi-chart__track">
                  <div
                    className="navi-chart__fill"
                    data-tone={item.tone}
                    style={{ width: `${pct}%` }}
                  />
                  {refPercent !== null && (
                    <span
                      className="navi-chart__ref-line"
                      style={{ left: `${refPercent}%` }}
                      title={`${spec.reference?.label}: ${formatChartNumber(spec.reference?.value ?? 0)}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </figure>
    );
  }

  if (spec.type === 'metrics') {
    const items: ChartMetricItem[] = spec.items
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        label: typeof item.label === 'string' ? item.label.trim() : '',
        value:
          typeof item.value === 'number'
            ? formatChartNumber(item.value)
            : typeof item.value === 'string'
              ? item.value.trim()
              : '',
        note: typeof item.note === 'string' ? item.note.trim() : undefined,
        tone: normalizeTone(item.tone),
      }))
      .filter((item) => item.label.length > 0 && item.value.length > 0);

    if (items.length === 0) return null;

    return (
      <div className="navi-metrics" data-testid="navi-chart-metrics">
        {spec.title && <div className="navi-metrics__title">{spec.title}</div>}
        <div className="navi-metrics__grid">
          {items.map((item, idx) => (
            <div key={`${item.label}-${idx}`} className="navi-metrics__tile" data-tone={item.tone}>
              <span className="navi-metrics__label">{item.label}</span>
              <strong className="navi-metrics__value">{item.value}</strong>
              {item.note && <span className="navi-metrics__note">{item.note}</span>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const actions: ChartActionItem[] = spec.items
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      label: typeof item.label === 'string' ? item.label.trim() : '',
      route: typeof item.route === 'string' ? item.route.trim() : '',
    }))
    .filter((item) => item.label.length > 0 && isSafeHref(item.route) === 'internal');

  if (actions.length === 0) return null;

  return (
    <div className="navi-inline-actions" data-testid="navi-chart-actions">
      {actions.map((action, idx) => (
        <Link key={`${action.route}-${idx}`} to={action.route} className="navi-inline-action-btn">
          <span>{action.label}</span>
          <ArrowUpRight size={15} strokeWidth={1.85} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="navi-md-codeblock">
      <div className="navi-md-codeblock__head">
        <span>{language || 'код'}</span>
        <button
          type="button"
          className="navi-md-codeblock__copy"
          onClick={() => void handleCopy()}
          aria-label="Скопировать код"
        >
          {copied ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.75} />}
          <span>{copied ? 'Скопировано' : 'Копировать'}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function isSafeHref(href: string): 'internal' | 'external' | null {
  const trimmed = href.trim();
  if (trimmed.startsWith('/student/') || trimmed === '/student') return 'internal';
  if (/^https?:\/\//i.test(trimmed)) return 'external';
  return null;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`\n]+`|\*\*[^*\n]+?\*\*|~~[^~\n]+?~~|\*[^*\n]+?\*|\[([^\]\n]+)\]\(([^)\s]+)\))/g;
  let lastIndex = 0;
  let matchIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${matchIndex}`;
    matchIndex += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="navi-md-inline-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), `${key}-b`)}</strong>);
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(<del key={key}>{renderInline(token.slice(2, -2), `${key}-d`)}</del>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), `${key}-i`)}</em>);
    } else if (token.startsWith('[') && match[2] && match[3]) {
      const label = match[2];
      const href = match[3];
      const kind = isSafeHref(href);
      if (kind === 'internal') {
        nodes.push(
          <Link key={key} to={href} className="navi-md-link">
            {label}
          </Link>,
        );
      } else if (kind === 'external') {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="navi-md-link"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(label);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    match = pattern.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:]*-{3,}[\s:]*(\|[\s:]*-{3,}[\s:]*)+\|?$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index] ?? '';
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^```/.test(trimmed)) return true;
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  if (/^(\*\*\*|---|___)\s*$/.test(trimmed)) return true;
  if (/^>\s?/.test(trimmed)) return true;
  if (/^[-*•]\s+/.test(trimmed)) return true;
  if (/^\d+[.)]\s+/.test(trimmed)) return true;
  if (
    trimmed.includes('|') &&
    index + 1 < lines.length &&
    isTableSeparator(lines[index + 1] ?? '')
  ) {
    return true;
  }
  return false;
}

export function NaviMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^```([a-zA-Z0-9_+-]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const language = fenceMatch[1] ?? '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test((lines[i] ?? '').trim())) {
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      if (i < lines.length) i += 1;
      const body = codeLines.join('\n');
      if (language.toLowerCase() === 'chart') {
        blocks.push(<NaviChartWidget key={`chart-${i}`} rawJson={body} />);
      } else {
        blocks.push(<CodeBlock key={`code-${i}`} language={language} code={body} />);
      }
      continue;
    }

    // Horizontal rule
    if (/^(\*\*\*|---|___)\s*$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="navi-md-hr" />);
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch && headingMatch[1] && headingMatch[2]) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      if (level <= 2) {
        blocks.push(
          <h3 key={`h-${i}`} className="navi-md-h3">
            {renderInline(headingText, `h-${i}`)}
          </h3>,
        );
      } else {
        blocks.push(
          <h4 key={`h-${i}`} className="navi-md-h4">
            {renderInline(headingText, `h-${i}`)}
          </h4>,
        );
      }
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? '')) {
      const headers = splitTableRow(rawLine);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length) {
        const rowLine = (lines[i] ?? '').trim();
        if (!rowLine || !rowLine.includes('|')) break;
        bodyRows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push(
        <div key={`table-${i}`} className="navi-md-table-wrap">
          <table className="navi-md-table">
            <thead>
              <tr>
                {headers.map((cell, cellIndex) => (
                  <th key={`th-${cellIndex}`}>{renderInline(cell, `th-${i}-${cellIndex}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rowIndex) => (
                <tr key={`tr-${rowIndex}`}>
                  {headers.map((_, cellIndex) => (
                    <td key={`td-${rowIndex}-${cellIndex}`}>
                      {renderInline(row[cellIndex] ?? '', `td-${i}-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test((lines[i] ?? '').trim())) {
        quoteLines.push((lines[i] ?? '').trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote key={`quote-${i}`} className="navi-md-quote">
          {quoteLines.map((qLine, qIdx) => (
            <p key={`qp-${qIdx}`}>{renderInline(qLine, `q-${i}-${qIdx}`)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test((lines[i] ?? '').trim())) {
        items.push((lines[i] ?? '').trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="navi-md-list">
          {items.map((item, idx) => (
            <li key={`uli-${idx}`}>{renderInline(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test((lines[i] ?? '').trim())) {
        items.push((lines[i] ?? '').trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="navi-md-list navi-md-list--ordered">
          {items.map((item, idx) => (
            <li key={`oli-${idx}`}>{renderInline(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Regular paragraph (merges consecutive plain lines until blank or next block)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length && !isBlockStart(lines, i)) {
      paraLines.push((lines[i] ?? '').trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="navi-md-p">
        {paraLines.map((pLine, pIdx) => (
          <Fragment key={`pl-${pIdx}`}>
            {pIdx > 0 && <br />}
            {renderInline(pLine, `p-${i}-${pIdx}`)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return <div className="navi-markdown">{blocks}</div>;
}
