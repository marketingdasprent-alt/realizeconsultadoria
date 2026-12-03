import { useState, type ReactNode } from 'react';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { CatalogPeoplePopover } from '../CatalogPeoplePopover';
import { AddForm, RenameInput } from './teamShared';
import { functionsLabel } from './teamText';
import { POSITION_GRID } from './PositionRow';
import type { CatalogItem } from '../../../services/catalogService';

interface DepartmentDetailProps {
  /** null = «Sem departamento». */
  department: CatalogItem | null;
  positionCount: number;
  peopleCount: number;
  renamePending: boolean;
  onRename: (name: string) => Promise<boolean>;
  onDelete: () => void;
  addPending: boolean;
  onAddPosition: (name: string) => Promise<boolean>;
  onBack: () => void;
  /** As linhas das funções (PositionRow). */
  children: ReactNode;
  emptyText: string;
}

const ICON = 'rounded-full p-2 text-rz-muted hover:bg-rz-canvas hover:text-rz-ink';

/** Coluna da direita: o departamento escolhido e a tabela das suas funções. */
export const DepartmentDetail: React.FC<DepartmentDetailProps> = ({
  department,
  positionCount,
  peopleCount,
  renamePending,
  onRename,
  onDelete,
  addPending,
  onAddPosition,
  onBack,
  children,
  emptyText,
}) => {
  const [renaming, setRenaming] = useState(false);
  const name = department?.name ?? 'Sem departamento';

  return (
    <section aria-label={name} className="min-w-0">
      <button
        type="button"
        onClick={onBack}
        className="mb-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-rz-primary md:hidden"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Departamentos
      </button>
      <header className="flex flex-wrap items-center gap-2 border-b border-rz-line pb-3">
        {renaming && department ? (
          <RenameInput
            label={`Novo nome para o departamento ${department.name}`}
            initial={department.name}
            isPending={renamePending}
            onSave={async value => {
              if (await onRename(value)) setRenaming(false);
            }}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <>
            <h4 className="min-w-0 truncate text-[17px] font-extrabold">{name}</h4>
            <span className="text-[12.5px] font-medium text-rz-muted">
              {functionsLabel(positionCount)}
            </span>
            {department && peopleCount > 0 && (
              <CatalogPeoplePopover kind="departments" name={department.name} count={peopleCount} />
            )}
            <span className="flex-1" />
            {department && (
              <>
                <button
                  type="button"
                  onClick={() => setRenaming(true)}
                  className={ICON}
                  aria-label={`Mudar o nome de ${department.name}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onDelete}
                  className={`${ICON} hover:bg-red-50 hover:text-red-600`}
                  aria-label={`Apagar ${department.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </>
        )}
      </header>
      {!department && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
          Funções antigas ainda por arrumar. Em «⋯», escolha o departamento de cada uma.
        </p>
      )}

      {positionCount === 0 ? (
        <p className="py-6 text-center text-[13px] text-rz-muted">{emptyText}</p>
      ) : (
        <>
          <div
            className={`${POSITION_GRID} hidden pt-3 text-[11.5px] font-semibold uppercase tracking-wide text-rz-muted md:grid`}
            aria-hidden
          >
            <span>Função</span>
            <span>Pessoas</span>
            <span>Admin</span>
            <span />
          </div>
          <ul className="divide-y divide-rz-line">{children}</ul>
        </>
      )}

      {department && (
        <div className="mt-3">
          <AddForm
            placeholder={`Nova função em ${department.name}`}
            label={`Nome da nova função em ${department.name}`}
            isPending={addPending}
            onAdd={onAddPosition}
          />
        </div>
      )}
    </section>
  );
};
