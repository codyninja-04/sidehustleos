import { renderMarkdown } from '@/lib/markdown';

/**
 * Renders proposal markdown. The renderer escapes everything before applying
 * any formatting, so this is safe to inject even though the source text came
 * back from a model and may have been edited by hand afterwards.
 */
export function ProposalPreview({ markdown }: { markdown: string }) {
  return (
    <div
      className="proposal-body"
      dangerouslySetInnerHTML={{ __html: renderMarkdown(markdown) }}
    />
  );
}
