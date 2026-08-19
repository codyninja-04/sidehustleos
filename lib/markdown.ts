/**
 * A deliberately small Markdown renderer for the proposal body.
 *
 * Claude only ever produces headings, paragraphs, lists, emphasis, links,
 * rules and tables here, so a full parser would be a dependency we never use
 * the rest of. Everything is escaped before any formatting is applied, which
 * keeps the public proposal page safe to render with dangerouslySetInnerHTML.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code class="rounded bg-gray-100 px-1 py-0.5 text-[0.9em]">$1</code>')
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-brand underline">$1</a>'
    );
}

export function renderMarkdown(markdown: string): string {
  const lines = (markdown || '').replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  const openList = (type: 'ul' | 'ol') => {
    if (listType === type) return;
    closeList();
    listType = type;
    html.push(
      type === 'ul'
        ? '<ul class="my-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-gray-700">'
        : '<ol class="my-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-gray-700">'
    );
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (!line.trim()) {
      closeList();
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      closeList();
      html.push('<hr class="my-6 border-hairline" />');
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      const classes: Record<number, string> = {
        1: 'mt-8 mb-3 text-2xl font-bold tracking-tight text-ink',
        2: 'mt-7 mb-2.5 text-lg font-semibold tracking-tight text-ink',
        3: 'mt-5 mb-2 text-[15px] font-semibold text-ink',
        4: 'mt-4 mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted',
      };
      html.push(`<h${level} class="${classes[level]}">${inline(heading[2])}</h${level}>`);
      continue;
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bullet) {
      openList('ul');
      html.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }

    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (numbered) {
      openList('ol');
      html.push(`<li>${inline(numbered[1])}</li>`);
      continue;
    }

    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      closeList();
      html.push(
        `<blockquote class="my-4 border-l-2 border-brand pl-4 text-[15px] italic text-gray-600">${inline(
          quote[1]
        )}</blockquote>`
      );
      continue;
    }

    // Markdown tables render as plain rows. Dropping the pipes reads better
    // than showing them raw, and proposals rarely lean on tables.
    if (/^\|.*\|$/.test(line.trim())) {
      if (/^\|[\s:|-]+\|$/.test(line.trim())) continue;
      closeList();
      const cells = line
        .trim()
        .slice(1, -1)
        .split('|')
        .map((c) => inline(c.trim()));
      html.push(
        `<div class="flex flex-wrap gap-x-6 gap-y-1 border-b border-hairline py-2 text-[15px] text-gray-700">${cells
          .map((c) => `<span>${c}</span>`)
          .join('')}</div>`
      );
      continue;
    }

    closeList();
    html.push(
      `<p class="my-3 text-[15px] leading-relaxed text-gray-700">${inline(line.trim())}</p>`
    );
  }

  closeList();
  return html.join('\n');
}

/** First meaningful paragraph, used for list previews and email intros. */
export function markdownExcerpt(markdown: string, maxLength = 160): string {
  const firstParagraph = (markdown || '')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#') && !l.startsWith('-') && !l.startsWith('|'));

  const text = (firstParagraph ?? '').replace(/[*_`#>]/g, '').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}...` : text;
}
