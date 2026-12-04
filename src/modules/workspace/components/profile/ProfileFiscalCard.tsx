import React from 'react';
import { Lock } from 'lucide-react';
import { useOwnFiscalData } from '../../hooks/useOwnFiscalData';

interface ProfileFiscalCardProps {
  employeeId: string | null | undefined;
}

/** NIF, NISS e morada do próprio colaborador: só leitura (pedir à empresa para corrigir). */
export const ProfileFiscalCard: React.FC<ProfileFiscalCardProps> = ({ employeeId }) => {
  const { data, isLoading, error } = useOwnFiscalData(employeeId);
  const place = [data?.postal_code, data?.city].filter(Boolean).join(' ');
  const address = [data?.address, place].filter(Boolean).join(', ');
  if (!employeeId) return null;
  const rows = [
    { label: 'NIF', value: data?.nif },
    { label: 'Nº Segurança Social', value: data?.niss },
    { label: 'Morada', value: address },
  ];

  return (
    <section className="rounded-[28px] bg-white p-5 shadow-rz-soft ring-1 ring-rz-line md:p-6">
      <h2 className="flex items-center gap-2 text-[17px] font-bold">
        Dados fiscais
        <Lock className="h-3.5 w-3.5 text-rz-muted" aria-label="Só visível para si" />
      </h2>
      <p className="mt-1 text-[12.5px] text-rz-muted">
        Só os vê você. Para corrigir algum dado, fale com a sua empresa.
      </p>
      {error ? (
        <p className="mt-4 text-[13.5px] text-rz-muted">{error}</p>
      ) : (
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          {rows.map(row => (
            <div
              key={row.label}
              className={`rounded-2xl bg-rz-canvas p-3 ${row.label === 'Morada' ? 'sm:col-span-2' : ''}`}
            >
              <dt className="text-xs font-semibold text-rz-muted">{row.label}</dt>
              <dd className="text-[14px] font-semibold">
                {isLoading ? (
                  <span className="font-normal text-rz-muted">A carregar…</span>
                ) : row.value ? (
                  row.value
                ) : (
                  <span className="font-normal text-rz-muted">Por preencher</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};
