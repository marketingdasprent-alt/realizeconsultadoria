import React, { useState } from 'react';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { Building2, Globe, Plus } from 'lucide-react';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { cn } from '@/lib/utils';
import { SettingsButton, SettingsSwitch } from '../components/controls';
import { ConfirmDialog } from '../components/dialogs';
import { ItemMenu } from '../components/ItemMenu';
import { NoticeDialog } from '../components/notices/NoticeDialog';
import { Empty, LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { useNotices } from '../hooks/useNotices';
import type { Notice } from '../services/noticeService';

interface NoticeRowProps {
  notice: Notice;
  company: string | null;
  canManage: boolean;
  isSaving: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}

const NoticeRow: React.FC<NoticeRowProps> = ({
  notice,
  company,
  canManage,
  isSaving,
  onEdit,
  onToggle,
  onDelete,
}) => {
  const date = notice.created_at ? new Date(notice.created_at) : null;
  const Where = notice.company_id ? Building2 : Globe;
  return (
    <li className="grid grid-cols-[48px_minmax(0,1fr)_auto] gap-x-4 border-b border-rz-line py-5 md:grid-cols-[56px_minmax(0,1fr)_auto] md:gap-x-5">
      {date ? (
        <time dateTime={notice.created_at ?? undefined} className="leading-5 text-rz-muted">
          <span className="block text-2xl font-semibold leading-8 tabular-nums text-rz-ink">
            {format(date, 'd')}
          </span>
          <span className="text-[13px]">{format(date, 'MMM yyyy', { locale: pt })}</span>
        </time>
      ) : (
        <span />
      )}
      <div className={cn('min-w-0', !notice.is_active && 'text-rz-muted')}>
        <h2 className="break-words font-semibold">{notice.title}</h2>
        <p className="max-w-[65ch] whitespace-pre-line break-words">{notice.message}</p>
        <p className="mt-2 flex items-center gap-2 text-[13px] leading-5 text-rz-muted">
          <Where className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          {notice.company_id ? (company ?? 'Empresa') : 'Todas as empresas'}
        </p>
      </div>
      {canManage && (
        <div className="flex items-center gap-2 self-start">
          <ItemMenu name={notice.title} onEdit={onEdit} onDelete={onDelete} />
          <SettingsSwitch
            checked={!!notice.is_active}
            disabled={isSaving}
            onCheckedChange={onToggle}
            label={`Mostrar o aviso ${notice.title}`}
          />
        </div>
      )}
    </li>
  );
};

/** Definições → Avisos: o que aparece no Início de cada pessoa. */
const NoticesPage: React.FC = () => {
  const { isSuperAdmin } = useAdminPermissions();
  const data = useNotices();
  const [editing, setEditing] = useState<{ notice: Notice | null } | null>(null);
  const [deleting, setDeleting] = useState<Notice | null>(null);
  const canChoose = isSuperAdmin
    ? data.companies
    : data.companies.filter(company => data.mine.includes(company.id));
  const canManage = (notice: Notice) =>
    isSuperAdmin || (!!notice.company_id && data.mine.includes(notice.company_id));

  return (
    <SettingsPage
      title="Avisos"
      action={
        (isSuperAdmin || canChoose.length > 0) && (
          <SettingsButton tone="primary" icon={Plus} onClick={() => setEditing({ notice: null })}>
            Novo aviso
          </SettingsButton>
        )
      }
    >
      {data.isError ? (
        <LoadError what="os avisos" onRetry={data.refetch} />
      ) : data.isLoading ? (
        <Skeleton rows={5} />
      ) : data.notices.length === 0 ? (
        <Empty>Ainda não há avisos.</Empty>
      ) : (
        <ul>
          {data.notices.map(notice => (
            <NoticeRow
              key={notice.id}
              notice={notice}
              company={data.companies.find(c => c.id === notice.company_id)?.name ?? null}
              canManage={canManage(notice)}
              isSaving={data.isSaving}
              onEdit={() => setEditing({ notice })}
              onToggle={() => void data.toggle(notice)}
              onDelete={() => setDeleting(notice)}
            />
          ))}
        </ul>
      )}
      {editing && (
        <NoticeDialog
          notice={editing.notice}
          companies={canChoose}
          canReachEveryone={isSuperAdmin}
          isPending={data.isSaving}
          onClose={() => setEditing(null)}
          onSubmit={async input => {
            if (await data.save(editing.notice?.id ?? null, input)) setEditing(null);
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Apagar ${deleting.title}?`}
          description="Deixa de aparecer a toda a gente. Não se pode desfazer. Para só o esconder, desligue-o."
          confirmLabel="Apagar"
          isPending={data.isSaving}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            if (await data.remove(deleting.id)) setDeleting(null);
          }}
        />
      )}
    </SettingsPage>
  );
};

export default NoticesPage;
