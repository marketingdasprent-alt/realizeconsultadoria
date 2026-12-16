import React from 'react';
import { MessageSquare } from 'lucide-react';

interface SupportListMessageProps {
  text: string;
  onRetry?: () => void;
}

/** Lista de tickets vazia ou que não carregou. */
export const SupportListMessage: React.FC<SupportListMessageProps> = ({ text, onRetry }) => (
  <div role="status" className="flex flex-col items-center px-6 py-16 text-center text-rz-muted">
    <MessageSquare className="h-10 w-10 opacity-50" aria-hidden="true" />
    <p className="mt-3 text-[14px]">{text}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 h-9 rounded-full px-4 text-[13px] font-bold text-rz-primary ring-1 ring-rz-primary/30 hover:bg-rz-primary-soft"
      >
        Tentar de novo
      </button>
    )}
  </div>
);
