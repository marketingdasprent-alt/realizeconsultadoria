import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAccessOptions, useFunctionAccess } from '../../hooks/useFunctionAccess';
import { useSettings } from '../../lib/context';
import { readClipboard, writeClipboard, type FunctionAccess } from '../../lib/functionAccess';
import { DepartmentIcon, LoadError, Skeleton } from '../primitives';
import { AccessEditor } from './AccessEditor';
import { FunctionMenu } from './FunctionMenu';

interface FunctionDetailProps {
  position: { id: string; name: string };
  departmentName: string | null;
  /** null enquanto a contagem não chegou. */
  peopleCount: number | null;
  /** Só o Super Admin vê e muda permissões (é também a regra da base de dados). */
  canManage: boolean;
  onDirty: (isDirty: boolean) => void;
  onRename: () => void;
  onMove: () => void;
  onDelete: () => void;
}

export const FunctionDetail: React.FC<FunctionDetailProps> = ({
  position,
  departmentName,
  peopleCount,
  canManage,
  onDirty,
  onRename,
  onMove,
  onDelete,
}) => {
  const { toast } = useToast();
  const { base } = useSettings();
  const loaded = useFunctionAccess(canManage ? position.id : null);
  const options = useAccessOptions(canManage);
  const [draft, setDraft] = useState<FunctionAccess | null>(null);
  const [pasted, setPasted] = useState<{ access: FunctionAccess | null; count: number } | null>(
    null
  );
  const [clipboard, setClipboard] = useState(readClipboard);

  const handleDraft = useCallback(
    (next: FunctionAccess, isDirty: boolean) => {
      setDraft(next);
      onDirty(isDirty);
    },
    [onDirty]
  );

  const copy = () => {
    if (!draft) return;
    const data = { ...draft, sourceId: position.id, sourceName: position.name };
    writeClipboard(data);
    setClipboard(data);
    toast({
      title: `Permissões de ${position.name} copiadas`,
      description: 'Abra outra função e escolha Colar no menu dela.',
    });
  };

  const paste = () => {
    if (!clipboard) return;
    const { sourceName, adminEnabled, mode, permissions } = clipboard;
    const { companyIds, companyGroupIds, supportDepartmentIds } = clipboard;
    const access = {
      adminEnabled,
      mode,
      permissions,
      companyIds,
      companyGroupIds,
      supportDepartmentIds,
    };
    setPasted(previous => ({ access, count: (previous?.count ?? 0) + 1 }));
    toast({
      title: `Permissões de ${sourceName} coladas`,
      description: 'Reveja e carregue em Guardar para as gravar nesta função.',
    });
  };

  // Sem ligação o pedido fica em espera: diz-se, em vez de deixar tudo parado sem explicação.
  const isOffline = loaded.fetchStatus === 'paused' && !loaded.isFresh;
  const isError =
    isOffline || (loaded.isError && !loaded.isFresh) || (options.isError && !options.data);
  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-semibold leading-6">{position.name}</h2>
          <p className="mt-1 flex items-center gap-2 text-[13px] leading-5 text-rz-muted">
            {departmentName && <DepartmentIcon name={departmentName} className="h-4 w-4" />}
            {departmentName ?? 'Sem departamento'}
          </p>
        </div>
        <Link
          to={`${base}/pessoas?funcao=${encodeURIComponent(position.name)}`}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-rz-line px-4 hover:bg-rz-ink/5"
        >
          <Users className="h-4 w-4 text-rz-muted" strokeWidth={1.75} aria-hidden />
          {peopleCount === null
            ? 'Pessoas'
            : peopleCount === 1
              ? '1 pessoa'
              : `${peopleCount} pessoas`}
        </Link>
        {canManage && (
          <FunctionMenu
            canCopy={!!draft}
            pasteFrom={
              clipboard && clipboard.sourceId !== position.id ? clipboard.sourceName : null
            }
            onRename={onRename}
            onMove={onMove}
            onCopy={copy}
            onPaste={paste}
            onDelete={onDelete}
          />
        )}
      </div>
      {!canManage ? (
        <p className="border-t border-rz-line py-4 text-rz-muted">
          Só um Super Admin pode ver e mudar as permissões das funções.
        </p>
      ) : isError ? (
        <LoadError
          what="as permissões desta função"
          onRetry={() => {
            if (loaded.isError || isOffline) void loaded.refetch();
            if (options.isError) void options.refetch();
          }}
        />
      ) : !loaded.data || !options.data ? (
        <Skeleton rows={8} />
      ) : (
        <div {...(loaded.isFresh ? {} : { inert: '' })}>
          <AccessEditor
            key={pasted?.count ?? 0}
            position={position}
            loaded={loaded.data}
            options={options.data}
            pasted={pasted?.access ?? null}
            onDraft={handleDraft}
            onSaved={() => setPasted(previous => previous && { ...previous, access: null })}
          />
        </div>
      )}
    </div>
  );
};
