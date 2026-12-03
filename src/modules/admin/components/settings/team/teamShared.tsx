import { useState } from 'react';
import { Check, Loader2, Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface AddFormProps {
  placeholder: string;
  label: string;
  isPending: boolean;
  onAdd: (name: string) => Promise<boolean>;
  compact?: boolean;
}

/** Formulário curto "nome + Acrescentar"; limpa o campo só quando corre bem. */
export const AddForm: React.FC<AddFormProps> = ({
  placeholder,
  label,
  isPending,
  onAdd,
  compact = false,
}) => {
  const [name, setName] = useState('');
  return (
    <form
      className="flex gap-2"
      onSubmit={async event => {
        event.preventDefault();
        if (name.trim() && (await onAdd(name))) setName('');
      }}
    >
      <Input
        value={name}
        onChange={event => setName(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={cn(compact && 'h-9 text-[13px]')}
      />
      <button
        type="submit"
        disabled={!name.trim() || isPending}
        aria-label={compact ? label.replace('Nome do', 'Acrescentar') : undefined}
        className={cn(
          'flex shrink-0 items-center gap-1.5 rounded-full bg-rz-primary font-bold text-white disabled:opacity-50',
          compact ? 'h-9 w-9 justify-center' : 'h-10 px-4 text-[13.5px]'
        )}
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        {!compact && 'Acrescentar'}
      </button>
    </form>
  );
};

interface RenameInputProps {
  label: string;
  initial: string;
  isPending: boolean;
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}

/** Mudar o nome em linha: Enter grava, Escape cancela. */
export const RenameInput: React.FC<RenameInputProps> = ({
  label,
  initial,
  isPending,
  onSave,
  onCancel,
}) => {
  const [value, setValue] = useState(initial);
  const save = () => {
    if (value.trim()) void onSave(value);
  };
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <Input
        autoFocus
        aria-label={label}
        value={value}
        onChange={event => setValue(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter') save();
          if (event.key === 'Escape') onCancel();
        }}
        className="h-9"
      />
      <button
        type="button"
        onClick={save}
        disabled={isPending}
        className="rounded-full p-2 text-emerald-600 hover:bg-emerald-50"
        aria-label="Guardar"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-full p-2 text-rz-muted hover:bg-rz-canvas"
        aria-label="Cancelar"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
