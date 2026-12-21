import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { SystemDeleteButton } from './SystemDeleteButton';
import type { SupportSystem } from '@/modules/support/services/supportSystemsService';

interface SystemRowProps {
  system: SupportSystem;
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: -1 | 1) => void;
  onRename: (name: string) => Promise<boolean>;
  onToggle: () => void;
  onRemove: () => Promise<boolean>;
}

/** Um sistema: mudar o nome, a ordem, ativar/desativar e apagar (com confirmação). */
export const SystemRow: React.FC<SystemRowProps> = ({
  system,
  isFirst,
  isLast,
  onMove,
  onRename,
  onToggle,
  onRemove,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(system.name);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim() || name.trim() === system.name) return setEditing(false);
    setBusy(true);
    if (await onRename(name)) setEditing(false);
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    await onRemove();
    setBusy(false);
  };

  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <div className="flex flex-col">
        <Button
          variant="ghost"
          size="icon"
          className="h-5 w-6"
          disabled={isFirst}
          onClick={() => onMove(-1)}
          aria-label={`Subir ${system.name}`}
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-5 w-6"
          disabled={isLast}
          onClick={() => onMove(1)}
          aria-label={`Descer ${system.name}`}
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </Button>
      </div>
      {editing ? (
        <Input
          value={name}
          onChange={event => setName(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') void save();
            if (event.key === 'Escape') setEditing(false);
          }}
          maxLength={80}
          className="h-8 flex-1"
          aria-label="Nome do sistema"
          autoFocus
        />
      ) : (
        <span className={system.is_active ? 'flex-1 font-medium' : 'flex-1 text-muted-foreground'}>
          {system.name}
          {!system.is_active && <span className="ml-2 text-xs">(desativado)</span>}
        </span>
      )}
      <Switch
        checked={system.is_active}
        onCheckedChange={onToggle}
        aria-label={`Ativo: ${system.name}`}
      />
      {editing ? (
        <>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void save()}
            disabled={busy}
            aria-label="Guardar"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4 text-green-600" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setName(system.name);
              setEditing(false);
            }}
            aria-label="Cancelar"
          >
            <X className="h-4 w-4" />
          </Button>
        </>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setName(system.name);
            setEditing(true);
          }}
          aria-label={`Mudar o nome de ${system.name}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      <SystemDeleteButton name={system.name} disabled={busy} onConfirm={() => void remove()} />
    </li>
  );
};
