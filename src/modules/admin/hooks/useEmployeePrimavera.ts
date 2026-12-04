import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { usePrimaveraCompanies } from './usePrimaveraCompanies';

interface CompanyWithPrimavera {
  id: string;
  primavera_company?: string | null;
}

interface UseEmployeePrimaveraArgs {
  isEditMode: boolean;
  companyId: string | undefined;
  companies: CompanyWithPrimavera[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: Pick<UseFormReturn<any>, 'setValue' | 'getFieldState'>;
}

/**
 * Lista das entidades patronais e, ao criar, a entidade por omissão da empresa escolhida
 * (`companies.primavera_company`). Se o admin já escolheu outra, não se mexe.
 */
export const useEmployeePrimavera = ({
  isEditMode,
  companyId,
  companies,
  form,
}: UseEmployeePrimaveraArgs) => {
  const { companies: primaveraCompanies } = usePrimaveraCompanies();
  const defaultEntity = companies.find(company => company.id === companyId)?.primavera_company;
  const { setValue, getFieldState } = form;

  useEffect(() => {
    if (isEditMode || !companyId) return;
    if (getFieldState('primavera_company').isDirty) return;
    setValue('primavera_company', defaultEntity ?? '', { shouldDirty: false });
  }, [isEditMode, companyId, defaultEntity, setValue, getFieldState]);

  return { primaveraCompanies };
};
