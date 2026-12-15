import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const STYLES = {
  /** The journal: a page to read. */
  page: 'font-serif text-[1.0625rem] leading-[1.75] prose-headings:font-semibold prose-headings:tracking-tight prose-h2:mt-10 prose-h2:mb-3 prose-h2:text-xl prose-h2:first:mt-0 prose-p:my-4 prose-li:my-1.5',
  /** The journal, printed. */
  paper: 'font-serif text-[10.5pt] leading-[1.55] prose-p:my-[0.22cm] prose-ul:my-[0.22cm] prose-li:my-[0.12cm] prose-li:first:mt-0',
  /** Lines from the journal, quoted on another page. */
  quote: 'font-serif text-[0.9375rem] leading-relaxed prose-p:my-2',
  /** Task descriptions, next to the rest of the interface. */
  compact: 'prose-sm text-sm leading-relaxed',
};

/** Markdown with GitHub extensions; links open in a new tab, and raw HTML in it is not rendered. */
export function Markdown({ children, variant = 'compact' }: { children: string; variant?: keyof typeof STYLES }) {
  return (
    <div className={`prose max-w-none prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-border [&>:first-child]:mt-0 [&>:last-child]:mb-0 ${STYLES[variant]}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a> }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
