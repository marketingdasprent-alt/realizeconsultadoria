import React, { useState } from 'react';
import { ArrowRight, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAccountLabels, useLabelEditor } from '../hooks/useMailLabels';
import { labelStyle } from '../lib/labelColors';
import type { MailLabel } from '../types';
import { LabelForm } from './LabelForm';

const automationText = (label: MailLabel, byId: Map<string, MailLabel>) =>
  [
    label.onApply.folderName && `move para ${label.onApply.folderName}`,
    label.onApply.markRead && 'marca como lido',
    label.onApply.removeLabelIds.length > 0 &&
      `tira ${label.onApply.removeLabelIds
        .map(id => byId.get(id)?.name)
        .filter(Boolean)
        .join(', ')}`,
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * Marcadores coloridos de uma caixa (separador "Marcadores" das definições dela): criar, mudar a
 * cor, definir a automação e apagar. Cada alteração grava logo.
 */
export const LabelsManager: React.FC<{ accountId: string }> = ({ accountId }) => {
  const [editing, setEditing] = useState<MailLabel | 'new' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const labels = useAccountLabels(accountId);
  const editor = useLabelEditor(accountId);

  const list = labels.data ?? [];
  const byId = new Map(list.map(label => [label.id, label]));

  const save = async (value: Pick<MailLabel, 'name' | 'color' | 'onApply'>) => {
    setIsSaving(true);
    setError(null);
    const result = await editor.save({
      id: editing && editing !== 'new' ? editing.id : undefined,
      ...value,
    });
    setIsSaving(false);
    if (result.error) setError(result.error);
    else setEditing(null);
  };

  // Atalho: "Por tratar" e "Tratado" (que tira o "Por tratar" e marca como lido) e "Urgente"
  const addSuggestions = async () => {
    setIsSaving(true);
    const pending = await editor.save({
      name: 'Por tratar',
      color: 'red',
      onApply: { folderId: null, folderName: null, markRead: false, removeLabelIds: [] },
    });
    await editor.save({
      name: 'Tratado',
      color: 'green',
      onApply: {
        folderId: null,
        folderName: null,
        markRead: true,
        removeLabelIds: pending.id ? [pending.id] : [],
      },
    });
    await editor.save({
      name: 'Urgente',
      color: 'orange',
      onApply: { folderId: null, folderName: null, markRead: false, removeLabelIds: [] },
    });
    setIsSaving(false);
  };

  return (
    <div className="max-w-xl space-y-4">
      <p className="text-[13px] text-rz-muted">
        Cores para organizar os emails desta caixa. Quem usa a caixa vê os mesmos marcadores, e um
        email pode ter vários. Para ver só os emails de um marcador, use o botão «Marcador» por cima
        da lista. As alterações aqui gravam logo.
      </p>

      {labels.isError && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900 ring-1 ring-amber-200">
          Não foi possível carregar os marcadores. Feche e volte a abrir as definições.
        </p>
      )}

      {!labels.isLoading && !labels.isError && list.length === 0 && editing === null && (
        <div className="rounded-2xl bg-rz-canvas px-4 py-5 text-center">
          <p className="text-[13.5px] text-rz-muted">Ainda não há marcadores nesta caixa.</p>
          <button
            type="button"
            onClick={() => void addSuggestions()}
            disabled={isSaving}
            className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-bold text-rz-primary ring-1 ring-rz-line hover:bg-rz-primary-soft disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" /> Criar “Por tratar”, “Tratado” e “Urgente”
          </button>
        </div>
      )}

      <ul className="space-y-1.5">
        {list.map(label => (
          <li key={label.id} className="rounded-2xl bg-white p-2.5 ring-1 ring-rz-line">
            <div className="flex items-center gap-2.5">
              <span
                className={cn('h-3.5 w-3.5 shrink-0 rounded-full', labelStyle(label.color).dot)}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">{label.name}</p>
                {automationText(label, byId) && (
                  <p className="flex items-center gap-1 truncate text-[12px] text-rz-muted">
                    <ArrowRight className="h-3 w-3 shrink-0" /> {automationText(label, byId)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditing(label)}
                aria-label={`Editar ${label.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-full text-rz-muted hover:bg-rz-canvas hover:text-rz-ink"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void editor.remove(label.id)}
                aria-label={`Apagar ${label.name}`}
                title="Apagar (sai de todos os emails)"
                className="flex h-8 w-8 items-center justify-center rounded-full text-rz-muted hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      {editing ? (
        <LabelForm
          key={editing === 'new' ? 'new' : editing.id}
          accountId={accountId}
          label={editing === 'new' ? undefined : editing}
          others={list.filter(item => editing === 'new' || item.id !== editing.id)}
          isSaving={isSaving}
          error={error}
          onCancel={() => {
            setEditing(null);
            setError(null);
          }}
          onSave={value => void save(value)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-rz-primary px-5 text-sm font-bold text-white"
        >
          <Plus className="h-4 w-4" /> Novo marcador
        </button>
      )}
    </div>
  );
};
