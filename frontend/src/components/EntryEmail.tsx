import type { CSSProperties, Ref } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { JournalEntry } from '@/lib/api';
import type { Section } from '@/lib/journal';
import { formatDatedDay } from '@/lib/time';

const INK = '#2c4f8f';
const TEXT = '#1a2333';
const LINE = '#d9e0ea';
const SERIF = "Charter, 'Iowan Old Style', Cambria, Georgia, serif";
const SANS = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const STYLES = {
  sheet: { width: '100%', maxWidth: 640, borderCollapse: 'separate', borderSpacing: 0, border: `1px solid ${LINE}`, borderRadius: 14, overflow: 'hidden', backgroundColor: '#ffffff', textAlign: 'left' },
  title: { padding: '26px 32px 28px', backgroundColor: INK },
  project: { margin: 0, fontFamily: SANS, fontSize: 14, lineHeight: '20px', color: '#dbe4f2' },
  date: { margin: '18px 0 0', fontFamily: SERIF, fontSize: 28, lineHeight: '34px', fontWeight: 600, color: '#ffffff' },
  quote: { padding: '18px 32px', backgroundColor: '#eef3fa', fontFamily: SERIF, fontSize: 17, lineHeight: '25px', fontStyle: 'italic', color: INK },
  section: { padding: '24px 32px 22px', borderTop: `1px solid ${LINE}`, fontFamily: SERIF, fontSize: 16, lineHeight: '26px', color: TEXT },
  heading: { margin: '0 0 8px', fontFamily: SERIF, fontSize: 18, lineHeight: '24px', fontWeight: 600, color: INK },
  smallHeading: { margin: '16px 0 6px', fontFamily: SERIF, fontSize: 16, lineHeight: '24px', fontWeight: 600, color: TEXT },
  paragraph: { margin: '0 0 10px' },
  list: { margin: '0 0 10px', padding: '0 0 0 22px' },
  item: { margin: '0 0 8px' },
  link: { color: INK, textDecoration: 'underline' },
  code: { fontFamily: 'Menlo, Consolas, monospace', fontSize: 14 },
  block: { margin: '0 0 10px', padding: 12, backgroundColor: '#eef3fa', whiteSpace: 'pre-wrap' },
  aside: { margin: '0 0 10px', padding: '0 0 0 14px', borderLeft: `3px solid ${LINE}`, color: '#556275' },
  table: { width: '100%', margin: '0 0 10px', borderCollapse: 'collapse' },
  cell: { padding: '6px 12px 6px 0', borderBottom: `1px solid ${LINE}`, textAlign: 'left', verticalAlign: 'top' },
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

type Props = { projectName: string; entry: JournalEntry; sections: Section[]; ref: Ref<HTMLTableElement> };

/**
 * A day as a designed email, to be copied out of the page as HTML. Mail apps drop stylesheets and lay out little besides
 * tables, so every element carries its own style, and the colours are the light theme's in both themes.
 */
export function EntryEmail({ projectName, entry, sections, ref }: Props) {
  return (
    <table ref={ref} role="presentation" style={STYLES.sheet}>
      <tbody>
        <tr>
          <td style={STYLES.title}>
            <p style={STYLES.project}><strong style={{ fontWeight: 600, color: '#ffffff' }}>{projectName}</strong> | Daily status</p>
            <p style={STYLES.date}>{formatDatedDay(entry.date)}</p>
          </td>
        </tr>
        {entry.quote && <tr><td style={STYLES.quote}>“{entry.quote}”</td></tr>}
        {sections.map(({ heading, body }, i) => (
          <tr key={i}>
            <td style={STYLES.section}>
              {heading && <h2 style={STYLES.heading}>{heading}</h2>}
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{body}</ReactMarkdown>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
