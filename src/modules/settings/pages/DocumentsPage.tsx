import React from 'react';
import { FileText, Laptop, Receipt, TriangleAlert } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from '@/hooks/use-toast';
import { getDocumentCategoryLabel, getExpiryInfo } from '@/lib/documents';
import { SubmitDocumentDialog } from '@/modules/documents/components/employee/SubmitDocumentDialog';
import { useEmployeeDocuments } from '@/modules/documents/hooks/useEmployeeDocuments';
import { buildRegistration, type RegistrationSlot } from '@/modules/documents/lib/registration';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { EquipmentList } from '../components/documents/EquipmentList';
import { Payslips } from '../components/documents/Payslips';
import { PersonalFiles } from '../components/documents/PersonalFiles';
import { LoadError, SettingsPage, Skeleton } from '../components/primitives';
import { UnderlineTabs } from '../components/UnderlineTabs';
import { useDocumentRequest } from '../hooks/useDocumentRequest';

const TABS = [
  { value: 'pessoais', label: 'Pessoais', icon: FileText },
  { value: 'recibos', label: 'Recibos', icon: Receipt },
  { value: 'equipamentos', label: 'Equipamentos', icon: Laptop },
] as const;

type Tab = (typeof TABS)[number]['value'];

/** Documentos de registo, recibos de vencimento e o que a empresa entregou à pessoa. */
const DocumentsPage: React.FC = () => {
  const { user, isPreview } = useWorkspace();
  const docs = useEmployeeDocuments(isPreview ? null : user.employeeId);
  const [params, setParams] = useSearchParams();
  const request = useDocumentRequest();
  const wanted = params.get('tab');
  const tab: Tab = TABS.find(({ value }) => value === wanted)?.value ?? 'pessoais';
  const expiring = buildRegistration(docs.all)
    .rows.map(row => row.doc)
    .filter(doc => ['expiring', 'expired'].includes(getExpiryInfo(doc.expiry_date).state));

  const submit = (slot: RegistrationSlot) => {
    if (isPreview) toast({ title: 'Pré-visualização', description: 'Enviar usa dados reais.' });
    else request.openFor(slot);
  };

  const isFiles = tab !== 'equipamentos';
  const isLoading = !isPreview && docs.isLoading;
  return (
    <SettingsPage title="Documentos">
      <UnderlineTabs
        label="Documentos"
        tabs={TABS}
        value={tab}
        onChange={next => setParams({ tab: next }, { replace: true })}
      >
        {isFiles && docs.error && <LoadError what="os documentos" onRetry={docs.refetch} />}
        {isFiles && isLoading && <Skeleton />}
        {tab === 'pessoais' && expiring.length > 0 && (
          <p className="mb-3 flex items-start gap-3 text-amber-700 dark:text-amber-300">
            <TriangleAlert
              className="mt-[3px] h-[18px] w-[18px] shrink-0"
              strokeWidth={1.75}
              aria-hidden
            />
            {expiring.map(doc => getDocumentCategoryLabel(doc.category)).join(', ')}:{' '}
            {expiring.length === 1
              ? 'está a expirar ou já expirou. Envie a versão atualizada.'
              : 'estão a expirar ou já expiraram. Envie as versões atualizadas.'}
          </p>
        )}
        {tab === 'pessoais' && !isLoading && !docs.error && (
          <PersonalFiles documents={docs.all} onSubmit={submit} />
        )}
        {tab === 'recibos' && !isLoading && !docs.error && <Payslips payslips={docs.payslips} />}
        {tab === 'equipamentos' && <EquipmentList />}
      </UnderlineTabs>
      {!isPreview && (
        <SubmitDocumentDialog
          open={request.isOpen}
          onOpenChange={request.setIsOpen}
          employeeId={user.employeeId}
          employeeName={user.name}
          presetCategory={request.slot?.categories.length === 1 ? request.slot.categories[0] : null}
          categories={request.slot?.categories ?? null}
          onSubmitted={docs.refetch}
        />
      )}
    </SettingsPage>
  );
};

export default DocumentsPage;
