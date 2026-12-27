/**
 * Safe Markdown + LaTeX renderer for the academic editor and public portfolio.
 * All raw HTML is escaped first, so user Markdown cannot inject scripts.
 * Supported: headings, paragraphs, bold, italic, inline code, fenced code,
 * lists, blockquotes, tables, links (http/https only), images (http/https only),
 * inline $...$ and block $$...$$ math via KaTeX.
 */
import katex from 'katex';

function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url: string): string | null {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)/.test(trimmed)) return trimmed;
  if (/^#[A-Za-z0-9_-]+$/.test(trimmed)) return trimmed;
  return null;
}

function renderMath(tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' });
  } catch {
    return `<code>${escapeHtml(tex)}</code>`;
  }
}

function inline(text: string): string {
  const codeSpans: string[] = [];
  let out = escapeHtml(text).replace(/`([^`]+)`/g, (_, code: string) => {
    codeSpans.push(`<code>${code}</code>`);
    return `@@CODESPAN${codeSpans.length - 1}@@`;
  });

  // Inline math $...$ (escaped text has no raw HTML).
  out = out.replace(/\$([^$\n]+?)\$/g, (_, tex: string) => renderMath(tex.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), false));

  // Images before links.
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, alt: string, url: string, title: string | undefined) => {
    const href = safeUrl(url.replace(/&amp;/g, '&'));
    if (!href || !/^https?:\/\//i.test(href)) return escapeHtml(alt);
    return `<img src="${href}" alt="${alt}"${title ? ` title="${title}"` : ''} loading="lazy" />`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, label: string, url: string, title: string | undefined) => {
    const href = safeUrl(url.replace(/&amp;/g, '&'));
    if (!href) return label;
    const external = /^https?:\/\//i.test(href);
    return `<a href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}${title ? ` title="${title}"` : ''}>${label}</a>`;
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  out = out.replace(/@@CODESPAN(\d+)@@/g, (_, i: string) => codeSpans[Number(i)]);
  return out;
}

function codeBlock(lang: string, code: string): string {
  const safeLang = /^[a-z0-9+#-]+$/i.test(lang) ? lang : '';
  const label = safeLang ? `<span class="md-code-lang">${escapeHtml(safeLang)}</span>` : '';
  return `<pre class="md-code">${label}<code${safeLang ? ` class="language-${safeLang}"` : ''}>${escapeHtml(code)}</code></pre>`;
}

export function renderMarkdown(source: string): string {
  const text = String(source || '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const html: string[] = [];
  let i = 0;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    html.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fence = /^```\s*([a-zA-Z0-9+#-]*)\s*$/.exec(line);
    if (fence) {
      flushParagraph();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(codeBlock(fence[1], code.join('\n')));
      continue;
    }

    // Display math $$ ... $$ (single-line or multi-line block)
    if (/^\s*\$\$/.test(line)) {
      flushParagraph();
      const rest = line.replace(/^\s*\$\$/, '');
      if (/\$\$\s*$/.test(rest) && rest.replace(/\$\$\s*$/, '').trim()) {
        html.push(`<div class="md-math">${renderMath(rest.replace(/\$\$\s*$/, ''), true)}</div>`);
        i += 1;
        continue;
      }
      const math: string[] = rest.trim() ? [rest] : [];
      i += 1;
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        math.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(`<div class="md-math">${renderMath(math.join('\n'), true)}</div>`);
      continue;
    }

    if (/^\s*$/.test(line)) {
      flushParagraph();
      i += 1;
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      html.push('<hr />');
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushParagraph();
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      html.push(`<blockquote>${renderMarkdown(quote.join('\n'))}</blockquote>`);
      continue;
    }

    // Table: header row + separator row
    if (/\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
      flushParagraph();
      const cells = (row: string) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /\|/.test(lines[i]) && !/^\s*$/.test(lines[i])) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      html.push(
        `<div class="md-table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    const bullet = /^\s*[-*+]\s+(.+)$/.exec(line);
    const ordered = /^\s*(\d+)[.)]\s+(.+)$/.exec(line);
    if (bullet || ordered) {
      flushParagraph();
      const orderedList = Boolean(ordered);
      const items: string[] = [];
      while (i < lines.length) {
        const m = orderedList ? /^\s*(\d+)[.)]\s+(.+)$/.exec(lines[i]) : /^\s*[-*+]\s+(.+)$/.exec(lines[i]);
        if (!m) break;
        items.push(inline(orderedList ? m[2] : m[1]));
        i += 1;
      }
      const tag = orderedList ? 'ol' : 'ul';
      html.push(`<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`);
      continue;
    }

    paragraph.push(line);
    i += 1;
  }
  flushParagraph();
  return html.join('\n');
}
