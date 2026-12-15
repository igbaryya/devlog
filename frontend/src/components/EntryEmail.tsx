import { Fragment, type CSSProperties, type Ref } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Section } from '@/lib/journal';

const SERIF = "Charter, 'Iowan Old Style', Cambria, Georgia, serif";
const LINE = '1px solid #c6d0de';

const STYLES = {
  message: { fontFamily: SERIF, fontSize: 16, lineHeight: '26px' },
  quote: { margin: '0 0 24px', fontSize: 17, fontStyle: 'italic' },
  heading: { margin: '28px 0 8px', fontSize: 19, lineHeight: '26px', fontWeight: 600 },
  smallHeading: { margin: '16px 0 6px', fontSize: 16, lineHeight: '24px', fontWeight: 600 },
  paragraph: { margin: '0 0 10px' },
  list: { margin: '0 0 10px', padding: '0 0 0 22px' },
  item: { margin: '0 0 8px' },
  link: { textDecoration: 'underline' },
  code: { fontFamily: 'Menlo, Consolas, monospace', fontSize: 14 },
  block: { margin: '0 0 10px', whiteSpace: 'pre-wrap' },
  aside: { margin: '0 0 10px', padding: '0 0 0 14px', borderLeft: LINE },
  table: { margin: '0 0 10px', borderCollapse: 'collapse' },
  cell: { padding: '6px 24px 6px 0', borderBottom: LINE, textAlign: 'left', verticalAlign: 'top' },
} satisfies Record<string, CSSProperties>;

const COMPONENTS: Components = {
  p: ({ children }) => <p style={STYLES.paragraph}>{children}</p>,
  ul: ({ children }) => <ul style={{ ...STYLES.list, listStyleType: 'disc' }}>{children}</ul>,
  ol: ({ children, start }) => <ol start={start} style={{ ...STYLES.list, listStyleType: 'decimal' }}>{children}</ol>,
  li: ({ children }) => <li style={STYLES.item}>{children}</li>,
  h1: ({ children }) => <h3 style={STYLES.smallHeading}>{children}</h3>,
  h3: ({ children }) => <h3 style={STYLES.smallHeading}>{children}</h3>,
  h4: ({ children }) => <h4 style={STYLES.smallHeading}>{children}</h4>,
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" style={STYLES.link}>{children}</a>,
  strong: ({ children }) => <strong style={{ fontWeight: 600 }}>{children}</strong>,
  code: ({ children }) => <code style={STYLES.code}>{children}</code>,
  pre: ({ children }) => <pre style={STYLES.block}>{children}</pre>,
  blockquote: ({ children }) => <blockquote style={STYLES.aside}>{children}</blockquote>,
  table: ({ children }) => <table style={STYLES.table}>{children}</table>,
  th: ({ children }) => <th style={{ ...STYLES.cell, fontWeight: 600 }}>{children}</th>,
  td: ({ children }) => <td style={STYLES.cell}>{children}</td>,
};

type Props = { quote: string | null; sections: Section[]; ref: Ref<HTMLDivElement> };

/**
 * A day as an email, to be copied out of the page as HTML: the journal's type and nothing around it, since the subject says
 * which day it is. Mail apps drop stylesheets, so every element carries its own style. The colours are left to the mail app,
 * which may be dark.
 */
export function EntryEmail({ quote, sections, ref }: Props) {
  return (
    <div ref={ref} style={STYLES.message}>
      {quote && <p style={STYLES.quote}>“{quote}”</p>}
      {sections.map(({ heading, body }, i) => (
        <Fragment key={i}>
          {heading && <h2 style={i === 0 ? { ...STYLES.heading, marginTop: 0 } : STYLES.heading}>{heading}</h2>}
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{body}</ReactMarkdown>
        </Fragment>
      ))}
    </div>
  );
}
