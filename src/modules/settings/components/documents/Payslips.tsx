import React, { useMemo } from 'react';
import { Receipt } from 'lucide-react';
import { formatPeriodMonth, type EmployeeDocument } from '@/lib/documents';
import { useDocumentDownload } from '@/modules/documents/hooks/useDocumentDownload';
import { Empty, Section } from '../primitives';
import { FileButton } from './FileButton';

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Recibos de vencimento agrupados por ano, do mais recente para o mais antigo. */
export const Payslips: React.FC<{ payslips: EmployeeDocument[] }> = ({ payslips }) => {
  const { openingId, open } = useDocumentDownload();
  const years = useMemo(() => {
    const byYear = new Map<string, EmployeeDocument[]>();
    payslips.forEach(payslip => {
      const year = (payslip.period_month ?? payslip.created_at).slice(0, 4);
      byYear.set(year, [...(byYear.get(year) ?? []), payslip]);
    });
    return [...byYear].sort(([a], [b]) => b.localeCompare(a));
  }, [payslips]);

  if (years.length === 0) return <Empty>Ainda não há recibos de vencimento disponíveis.</Empty>;
  return (
    <>
      {years.map(([year, files]) => (
        <Section key={year} title={year}>
          {files.map(file => (
            <FileButton
              key={file.id}
              icon={Receipt}
              title={capitalize(formatPeriodMonth(file.period_month))}
              isOpening={openingId === file.id}
              onOpen={() => void open(file)}
            />
          ))}
        </Section>
      ))}
      <p className="mt-6 text-[13px] leading-5 text-rz-muted">
        Os recursos humanos põem aqui os recibos depois de processarem os salários.
      </p>
    </>
  );
};
