import React from 'react';
import { ExternalLink, Loader2, type LucideIcon } from 'lucide-react';
import { Row } from '../primitives';

interface FileButtonProps {
  icon: LucideIcon;
  title: string;
  detail?: string;
  isOpening: boolean;
  onOpen: () => void;
}

/** Linha que abre um ficheiro. */
export const FileButton: React.FC<FileButtonProps> = ({
  icon,
  title,
  detail,
  isOpening,
  onOpen,
}) => (
  <button
    type="button"
    onClick={onOpen}
    disabled={isOpening}
    className="block w-full border-b border-rz-line text-left last:border-b-0 hover:bg-rz-ink/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rz-primary"
  >
    <Row icon={icon} title={title} detail={detail}>
      {isOpening ? (
        <Loader2 className="mr-1 h-4 w-4 animate-spin text-rz-muted" aria-label="A abrir" />
      ) : (
        <ExternalLink className="mr-1 h-4 w-4 text-rz-muted" strokeWidth={1.75} aria-hidden />
      )}
    </Row>
  </button>
);
