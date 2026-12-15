import { useRef, useState } from 'react';
import { Check, Mail } from 'lucide-react';
import { Button } from 'glisse';
import { EntryEmail } from '@/components/EntryEmail';
import { Modal } from '@/components/Modal';
import { shortcutLabel } from '@/hooks/useShortcut';
import type { JournalEntry } from '@/lib/api';
import { emailDraftUrl, statusSections, statusTitle, toEmailText } from '@/lib/journal';

type Props = { projectName: string; entry: JournalEntry; open: boolean; onClose: () => void };

/** The email as it will look. A mail link can't carry formatting, so the message goes through the clipboard and is pasted into the draft. */
export function EmailDialog({ projectName, entry, open, onClose }: Props) {
  const message = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  const sections = statusSections(entry, true);
  const subject = `${projectName} | ${statusTitle(entry.date)}`;

  const close = () => {
    setResult(null);
    onClose();
  };
  const openDraft = async () => {
    try {
      await copyMessage(message.current!.outerHTML, toEmailText(sections));
      setResult('copied');
      window.location.href = emailDraftUrl(subject);
    } catch {
      setResult('failed');
    }
  };

  return (
    <Modal
      open={open}
      title="Email this entry"
      className="[--lg-modal-width:42.5rem]"
      onClose={close}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3 pt-4">
          <Hint result={result} />
          <Button size="md" variant="filled" icon={<Mail />} onClick={openDraft}>Copy and open a draft</Button>
        </div>
      }
    >
      <p className="mb-5 border-b border-border pb-4 text-sm"><span className="text-muted-foreground">Subject:</span> {subject}</p>
      <EntryEmail ref={message} quote={entry.quote} sections={sections} />
    </Modal>
  );
}

/** Formatted for mail apps that show it, and as plain text for the others. */
const copyMessage = (html: string, text: string) =>
  navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);

function Hint({ result }: { result: 'copied' | 'failed' | null }) {
  const paste = shortcutLabel('V');
  if (result === 'failed') return <p role="status" className="text-sm text-destructive">The browser didn’t allow copying. Try again.</p>;
  if (result === 'copied') {
    return <p role="status" className="flex items-center gap-1.5 text-sm"><Check size={14} className="text-success" /> Copied. Paste it in the draft with {paste}.</p>;
  }
  return <p className="text-sm text-muted-foreground">Copies the message. Paste it in the draft with {paste}.</p>;
}
