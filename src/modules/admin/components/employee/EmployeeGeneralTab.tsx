import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Briefcase,
  FileText,
  HardHat,
  KeyRound,
  Laptop,
  Loader2,
  UserRound,
  Wallet,
} from 'lucide-react';
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form';
import { safeZodResolver } from '@/lib/safeZodResolver';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { createEmployeeSchema, updateEmployeeSchema, WEEKDAY_HOURS_SEPARATOR } from '@/lib/schemas';
import { formatIban } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { employeeService } from '@/modules/admin/services/employeeService';
import { equipmentService } from '@/modules/admin/services/equipmentService';
import { DOCUMENT_CATEGORIES } from '@/lib/documents';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { AdminUploadDocumentDialog } from '@/modules/documents/components/admin/AdminUploadDocumentDialog';
import { useDocumentDownload } from '@/modules/documents/hooks/useDocumentDownload';
import { useEmployeeDocuments } from '@/modules/documents/hooks/useEmployeeDocuments';
import { slotStates, type RegistrationSlot } from '../../lib/registrationSlots';
import {
  buildEmployeeDetails,
  buildPrimaveraDetails,
  PRIMAVERA_FIELDS,
} from '../../lib/employeeDetails';
import { useEmployeePrimavera } from '../../hooks/useEmployeePrimavera';
import {
  isPrimaveraCodeConflict,
  primaveraService,
  PRIMAVERA_CODE_TAKEN_MESSAGE,
} from '../../services/primaveraService';
import { useMoveAccess } from '../../hooks/useCompanyMembership';
import { MoveEmployeesDialog } from '../employees/MoveEmployeesDialog';
import { InlineDocumentSlot } from './files/InlineDocumentSlot';
import { FormSection } from './FormSection';
import { EmployeeAccessFields } from './sections/EmployeeAccessFields';
import { EmployeeEquipmentSection } from './sections/EmployeeEquipmentSection';
import { EmployeeFinancialSection } from './sections/EmployeeFinancialSection';
import { EmployeePersonalFields } from './sections/EmployeePersonalFields';
import { EmployeePrimaveraSection } from './sections/EmployeePrimaveraSection';
import { EmployeeSafetySection } from './sections/EmployeeSafetySection';
import { EmployeeWorkFields } from './sections/EmployeeWorkFields';
import { PrimaveraImportStatus } from './PrimaveraImportStatus';
import { EmployeeAdmissionFields, useEmployeeAdmission } from './EmployeeAdmissionFields';
import { useSalaryBlocked } from '../../hooks/useSalaryBlocked';

export interface EmployeeRecord {
  id: string;
  user_id: string | null;
  /** Conta de administrador da mesma pessoa (login à parte). */
  admin_user_id?: string | null;
  name: string;
  email: string;
  phone: string | null;
  position: string | null;
  department: string | null;
  company_id: string;
  is_active: boolean;
  nationality: string | null;
  document_number: string | null;
  iban: string | null;
  cartao_da: string | null;
  cartao_refeicao: string | null;
  safety_checkup_date: string | null;
  safety_checkup_renewal_months: number | null;
  birth_date: string | null;
  hire_date: string | null;
  notes: string | null;
  /** Responsável direto (outro colaborador da mesma empresa). */
  manager_id?: string | null;
  nif?: string | null;
  niss?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  /** Entidade patronal no PRIMAVERA (primavera_companies.code); não é a Empresa. */
  primavera_company?: string | null;
  primavera_code?: string | null;
  contract_daily_hours?: number | null;
  /** Horas do contrato de segunda a domingo (part-time com dias diferentes); null = iguais. */
  contract_weekday_hours?: number[] | null;
  companies?: { name: string };
}

/** Limite do responsável direto quando quem edita só gere a sua equipa. */
export interface ManagerScope {
  /** Quem pode ser escolhido (a própria pessoa e a sua equipa). */
  allowedIds: ReadonlySet<string>;
  /** Fichas de quem está a editar: o colaborador novo fica na sua equipa. */
  ownEmployeeIds: readonly string[];
}

interface EmployeeGeneralTabProps {
  employee: EmployeeRecord | null;
  /** Colaborador novo: a empresa que já vem escolhida (a do filtro da lista). */
  defaultCompanyId?: string;
  /** Empresas (com a entidade patronal PRIMAVERA por omissão, para pré-preencher ao criar). */
  companies: { id: string; name: string; primavera_company?: string | null }[];
  isEditMode: boolean;
  onSaved: () => void;
  /** Depois de mover o colaborador de empresa (para voltar a ler a ficha). */
  onMoved?: () => void;
  onCreated: (employeeId: string) => void;
  /** Voltar (Cancelar, Voltar ou criar sem ficha para abrir): decidido por quem usa o separador. */
  onBack: () => void;
  /** Só com alcance de equipa (criar ou editar limitado a "Só a minha equipa"). */
  managerScope?: ManagerScope | null;
}

const toFormValues = (
  employee: EmployeeRecord | null,
  defaultCompanyId = '',
  defaultManagerId = ''
) => ({
  name: employee?.name || '',
  email: employee?.email || '',
  phone: employee?.phone || '',
  position: employee?.position || '',
  department: employee?.department || '',
  company_id: employee?.company_id || defaultCompanyId,
  nationality: employee?.nationality || '',
  document_number: employee?.document_number || '',
  hire_date: employee?.hire_date || '',
  notes: employee?.notes || '',
  manager_id: employee ? employee.manager_id || '' : defaultManagerId,
  password: '',
  confirmPassword: '',
  vacation_days: '22',
  self_schedulable_days: '',
  iban: formatIban(employee?.iban || ''),
  cartao_da: employee?.cartao_da || '',
  cartao_refeicao: employee?.cartao_refeicao || '',
  safety_checkup_date: employee?.safety_checkup_date
    ? new Date(employee.safety_checkup_date)
    : undefined,
  safety_checkup_renewal_months: employee?.safety_checkup_renewal_months?.toString() || '12',
  birth_date: employee?.birth_date ? new Date(employee.birth_date) : undefined,
  nif: employee?.nif || '',
  niss: employee?.niss || '',
  address: employee?.address || '',
  postal_code: employee?.postal_code || '',
  city: employee?.city || '',
  primavera_company: employee?.primavera_company || '',
  primavera_code: employee?.primavera_code || '',
  contract_daily_hours: String(employee?.contract_daily_hours ?? 8),
  contract_weekday_hours:
    employee?.contract_weekday_hours?.map(String).join(WEEKDAY_HOURS_SEPARATOR) ?? '',
});

type FormValues = ReturnType<typeof toFormValues>;

/** Mensagem de um erro (também os da BD, que não são Error; ex.: ciclo na chefia). */
const errorMessage = (error: unknown, fallback: string) =>
  isPrimaveraCodeConflict(error)
    ? PRIMAVERA_CODE_TAKEN_MESSAGE
    : error &&
        typeof error === 'object' &&
        typeof (error as { message?: unknown }).message === 'string'
      ? (error as { message: string }).message
      : fallback;

const isoDate = (date: Date | undefined) => (date ? format(date, 'yyyy-MM-dd') : null);

/** Grupo dentro de uma secção (PRIMAVERA, Identificação, Documentos…). */
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="space-y-4">
    <h4 className="text-[12px] font-bold uppercase tracking-wide text-rz-muted">{title}</h4>
    {children}
  </div>
);

/**
 * Perfil do colaborador: à esquerda Dados pessoais (PRIMAVERA, identificação, documentos, morada,
 * IRS), Trabalho e Financeiro; à direita Higiene e segurança e Equipamentos. A barra de guardar
 * acompanha o fim do ecrã, com «Importar para o PRIMAVERA» ao lado de «Guardar».
 */
const EmployeeGeneralTab = ({
  employee,
  defaultCompanyId,
  companies,
  isEditMode,
  onSaved,
  onMoved,
  onCreated,
  onBack,
  managerScope,
}: EmployeeGeneralTabProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attachFor, setAttachFor] = useState<RegistrationSlot | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const { canExecuteTopic } = useAdminPermissions();
  const moveAccess = useMoveAccess();
  // Em edição a empresa não se escolhe aqui: muda-se com "Mover para empresa…".
  const canMove =
    isEditMode &&
    !!employee &&
    employee.is_active &&
    canExecuteTopic('employees', 'edit') &&
    moveAccess.canOfferMove(employee);

  // Documentos de registo ao lado dos campos (identificação, IBAN): ver, anexar, substituir.
  const documents = useEmployeeDocuments(isEditMode ? (employee?.id ?? null) : null);
  const download = useDocumentDownload();
  const slots = useMemo(() => slotStates(documents.all), [documents.all]);
  const docSlot = (key: string) =>
    isEditMode ? (
      <InlineDocumentSlot
        state={slots.find(state => state.slot.key === key)}
        onAttach={() => setAttachFor(slots.find(state => state.slot.key === key)?.slot ?? null)}
        onOpen={download.open}
        openingId={download.openingId}
      />
    ) : null;

  // Sem acesso a salários: a secção de dados financeiros não aparece. Os valores ficam no
  // formulário e o Guardar grava-os como estavam.
  const { blocked: salaryBlocked } = useSalaryBlocked();
  const methods = useForm<FormValues>({
    resolver: safeZodResolver<FormValues>(isEditMode ? updateEmployeeSchema : createEmployeeSchema),
    defaultValues: toFormValues(employee, defaultCompanyId),
  });
  const { register, handleSubmit, formState, reset, control, watch, setValue, getValues } = methods;
  const companyId = watch('company_id');
  const { primaveraCompanies } = useEmployeePrimavera({
    isEditMode,
    companyId,
    companies,
    form: methods,
  });

  // Criar com alcance de equipa: o colaborador novo fica abaixo de quem o cria (a ficha dessa
  // pessoa na empresa escolhida). Muda com a empresa, porque a chefia é dentro da mesma empresa.
  const ownIdsKey = managerScope?.ownEmployeeIds.join(',') ?? '';
  useEffect(() => {
    if (isEditMode || !managerScope || !companyId) return;
    let cancelled = false;
    const own = managerScope.ownEmployeeIds;
    (async () => {
      const { data } = own.length
        ? await supabase
            .from('employees')
            .select('id')
            .in('id', [...own])
            .eq('company_id', companyId)
        : { data: [] as { id: string }[] };
      if (cancelled) return;
      const current = getValues('manager_id');
      if (!current || !managerScope.allowedIds.has(current))
        setValue('manager_id', data?.[0]?.id ?? '', { shouldDirty: false });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ownIdsKey representa managerScope
  }, [isEditMode, companyId, ownIdsKey]);
  const errors = formState.errors as FieldErrors;
  // Dados de admissão (PRIMAVERA): só com ficha; gravam com o «Guardar alterações».
  const admission = useEmployeeAdmission(isEditMode ? (employee?.id ?? null) : null);
  const dirty = formState.isDirty || admission.dirty;
  // Lido durante o render para o react-hook-form seguir os campos mudados (só esses se gravam).
  const { dirtyFields } = formState;

  useEffect(() => {
    if (employee) reset(toFormValues(employee));
  }, [employee, reset]);

  const { data: equipments = [] } = useQuery({
    queryKey: ['employee-equipments', employee?.id],
    queryFn: async () => (await equipmentService.getByEmployeeId(employee!.id)).data || [],
    enabled: !!employee?.id,
  });

  const companyName =
    companies.find(company => company.id === companyId)?.name ?? employee?.companies?.name;

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const details = buildEmployeeDetails(
        {
          ...data,
          // O formulário tem Date; buildEmployeeDetails só lê as versões *_iso (texto).
          safety_checkup_date: isoDate(data.safety_checkup_date),
          birth_date: isoDate(data.birth_date),
          safety_checkup_date_iso: isoDate(data.safety_checkup_date),
          birth_date_iso: isoDate(data.birth_date),
        },
        isEditMode ? 'edit' : 'create'
      );
      const managerId = data.manager_id || null;
      // Ao criar, quem só gere a equipa deixa a pessoa na equipa dele (o responsável vem preenchido).
      // Em edição já não se exige: o campo saiu da ficha e a equipa conta o departamento.
      if (!isEditMode && managerScope && !managerId) {
        toast({
          title: 'Falta o responsável direto',
          description: 'Escolha alguém da sua equipa, ou a si, como responsável direto.',
          variant: 'destructive',
        });
        return;
      }
      // Só se grava quando muda: a ficha continua a gravar mesmo antes de a coluna existir.
      const managerChanged = managerId !== (employee?.manager_id ?? null);

      if (isEditMode && employee) {
        if (Object.keys(admission.errors).length) {
          toast({
            title: 'Não foi possível guardar',
            description: 'Reveja os campos assinalados a vermelho em Dados pessoais.',
            variant: 'destructive',
          });
          return;
        }
        const email = data.email.toLowerCase().trim();
        if (email !== employee.email.toLowerCase().trim()) {
          const { error } = await employeeService.updateEmail(employee.id, email);
          if (error) throw error;
        }
        const { error } = await employeeService.update(employee.id, {
          ...details,
          ...buildPrimaveraDetails(data, 'edit', dirtyFields),
          ...(managerChanged ? { manager_id: managerId } : {}),
        });
        if (error) throw error;
        if (!(await admission.save())) return;
        onSaved();
        return;
      }

      const primavera = buildPrimaveraDetails(data, 'create');
      if (primavera.primavera_company && primavera.primavera_code) {
        const { data: taken } = await primaveraService.isCodeTaken(
          primavera.primavera_company,
          primavera.primavera_code
        );
        if (taken) throw new Error(PRIMAVERA_CODE_TAKEN_MESSAGE);
      }

      // O responsável e os dados PRIMAVERA gravam-se depois de criar (a função não os conhece).
      const createData: Partial<FormValues> = { ...data };
      for (const key of ['manager_id', ...PRIMAVERA_FIELDS] as const) delete createData[key];
      const { data: created, error } = await employeeService.createWithPassword({
        ...createData,
        vacation_days: parseFloat(data.vacation_days) || 22,
        self_schedulable_days: data.self_schedulable_days
          ? parseFloat(data.self_schedulable_days)
          : null,
        safety_checkup_date: details.safety_checkup_date,
        birth_date: details.birth_date,
      });
      if (error) throw error;
      if (created?.error) throw new Error(created.error);
      // A criação (função do servidor) não guarda a admissão, as notas nem os dados fiscais e
      // PRIMAVERA: completam-se já.
      if (created?.employeeId) {
        const { error: detailsError } = await employeeService.update(created.employeeId, {
          hire_date: details.hire_date,
          notes: details.notes,
          ...primavera,
          ...(managerId ? { manager_id: managerId } : {}),
        });
        if (detailsError) {
          toast({
            title: 'Colaborador criado, mas falta completar a ficha',
            description: isPrimaveraCodeConflict(detailsError)
              ? PRIMAVERA_CODE_TAKEN_MESSAGE
              : 'Abra a ficha e preencha a admissão, o responsável e os dados PRIMAVERA.',
            variant: 'destructive',
          });
        }
      }
      toast({
        title: 'Colaborador criado',
        description: created?.emailSent
          ? `Email com as credenciais enviado para ${data.email}.`
          : 'Criado, mas o email de boas-vindas não foi enviado.',
        variant: created?.emailSent ? 'default' : 'destructive',
      });
      if (created?.employeeId) onCreated(created.employeeId);
      else onBack();
    } catch (error: unknown) {
      toast({
        title: 'Erro',
        description: errorMessage(error, 'Ocorreu um erro inesperado.'),
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Sem isto, uma validação falhada só marcava o campo e não se percebia porque não guardava.
  const onInvalid = (formErrors: FieldErrors) => {
    const first = Object.values(formErrors).find(error => typeof error?.message === 'string');
    toast({
      title: 'Não foi possível guardar',
      description: (first?.message as string) || 'Verifique os campos assinalados a vermelho.',
      variant: 'destructive',
    });
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <FormSection title="Dados pessoais" icon={UserRound}>
              <div className="space-y-6">
                <Group title="PRIMAVERA">
                  <EmployeePrimaveraSection
                    part="employer"
                    register={register}
                    control={control}
                    errors={errors}
                    primaveraCompanies={primaveraCompanies}
                    companyName={companyName}
                  />
                </Group>
                <Group title="Identificação">
                  <EmployeePersonalFields
                    part="identity"
                    register={register}
                    control={control}
                    errors={errors}
                  />
                  {employee && isEditMode && (
                    <EmployeeAdmissionFields
                      admission={admission}
                      part="identity"
                      employeeId={employee.id}
                    />
                  )}
                </Group>
                <Group title="Documentos">
                  <EmployeePersonalFields
                    part="document"
                    register={register}
                    control={control}
                    errors={errors}
                    idDocument={docSlot('id')}
                  />
                  <EmployeePrimaveraSection
                    part="fiscal"
                    register={register}
                    control={control}
                    errors={errors}
                    primaveraCompanies={primaveraCompanies}
                  />
                  {employee && isEditMode && (
                    <EmployeeAdmissionFields
                      admission={admission}
                      part="documents"
                      employeeId={employee.id}
                    />
                  )}
                </Group>
                <Group title="Morada">
                  <EmployeePrimaveraSection
                    part="address"
                    register={register}
                    control={control}
                    errors={errors}
                    primaveraCompanies={primaveraCompanies}
                  />
                </Group>
                {employee && isEditMode ? (
                  <Group title="IRS">
                    <EmployeeAdmissionFields
                      admission={admission}
                      part="irs"
                      employeeId={employee.id}
                    />
                  </Group>
                ) : (
                  <p className="text-xs text-rz-muted">
                    Sexo, estado civil, passaporte, carta de condução e IRS preenchem-se depois de
                    criar o colaborador.
                  </p>
                )}
              </div>
            </FormSection>
            <FormSection title="Trabalho" icon={Briefcase}>
              <EmployeeWorkFields
                register={register}
                setValue={setValue}
                errors={errors}
                companyId={companyId}
                companies={companies}
                currentCompany={
                  isEditMode
                    ? {
                        name:
                          employee?.companies?.name ??
                          companies.find(company => company.id === employee?.company_id)?.name ??
                          '',
                        onMove: canMove ? () => setMoveOpen(true) : undefined,
                      }
                    : undefined
                }
                position={watch('position') ?? ''}
                department={watch('department') ?? ''}
                employeeId={employee?.id ?? null}
                managerId={watch('manager_id') ?? ''}
                managerAllowedIds={managerScope?.allowedIds ?? null}
                afterHireDate={
                  <EmployeePrimaveraSection
                    part="contract"
                    register={register}
                    control={control}
                    errors={errors}
                    primaveraCompanies={primaveraCompanies}
                  />
                }
              />
            </FormSection>
            {!isEditMode && (
              <FormSection
                title="Acesso à app e férias"
                icon={KeyRound}
                description="O colaborador recebe as credenciais por email."
              >
                <EmployeeAccessFields
                  register={register}
                  errors={errors}
                  password={watch('password') ?? ''}
                />
              </FormSection>
            )}
            {!salaryBlocked && (
              <FormSection title="Dados financeiros" icon={Wallet}>
                <EmployeeFinancialSection
                  register={register}
                  errors={errors}
                  ibanDocument={docSlot('iban')}
                />
              </FormSection>
            )}
          </div>

          <div className="space-y-4">
            <FormSection title="Higiene e segurança" icon={HardHat}>
              <EmployeeSafetySection control={control} />
            </FormSection>
            {isEditMode && (
              <FormSection
                title="Equipamentos"
                icon={Laptop}
                description="Atribuídos em Acessos → Atribuições"
              >
                <EmployeeEquipmentSection equipments={equipments} />
              </FormSection>
            )}
          </div>
        </div>

        <div className="sticky bottom-3 z-10 mt-4 flex flex-wrap items-center justify-end gap-2 rounded-[22px] bg-white/95 p-2.5 shadow-rz-pop ring-1 ring-rz-line backdrop-blur sm:pl-4">
          <p className="hidden min-w-0 flex-1 truncate text-[13px] text-rz-muted sm:block">
            {dirty ? 'Tem alterações por guardar.' : 'Sem alterações.'}
          </p>
          <Button type="button" variant="outline" className="rounded-full" onClick={onBack}>
            {isEditMode ? 'Voltar' : 'Cancelar'}
          </Button>
          {employee && isEditMode && (
            <PrimaveraImportStatus
              compact
              dirty={dirty}
              employee={employee}
              entityName={
                primaveraCompanies.find(c => c.code === employee.primavera_company)?.name ??
                employee.primavera_company
              }
              onImported={onMoved ?? onSaved}
            />
          )}
          <Button type="submit" className="rounded-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditMode ? 'Guardar alterações' : 'Criar colaborador'}
          </Button>
        </div>
      </form>

      {employee && (
        <AdminUploadDocumentDialog
          open={!!attachFor}
          onOpenChange={value => !value && setAttachFor(null)}
          employeeId={employee.id}
          onUploaded={documents.refetch}
          categories={DOCUMENT_CATEGORIES.filter(c => attachFor?.categories.includes(c.value))}
          initialCategory={attachFor?.categories.length === 1 ? attachFor.categories[0] : undefined}
        />
      )}

      {employee && isEditMode && (
        <MoveEmployeesDialog
          employees={
            moveOpen
              ? [
                  {
                    id: employee.id,
                    name: employee.name,
                    company_id: employee.company_id,
                    user_id: employee.user_id,
                    is_active: employee.is_active,
                    companyName: employee.companies?.name,
                  },
                ]
              : null
          }
          onClose={() => setMoveOpen(false)}
          onMoved={() => onMoved?.()}
        />
      )}
    </FormProvider>
  );
};

export default EmployeeGeneralTab;
