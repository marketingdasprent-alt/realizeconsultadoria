import React from 'react';
import { FileText } from 'lucide-react';
import { getDocumentCategoryLabel, type EmployeeDocument } from '@/lib/documents';
import { ExpiryBadge } from '@/modules/documents/components/DocumentBadges';
import { useDocumentDownload } from '@/modules/documents/hooks/useDocumentDownload';
import {
  buildRegistration,
  slotStates,
  type RegistrationSlot,
  type SlotState,
} from '@/modules/documents/lib/registration';
import { SettingsButton } from '../controls';
import { Row, Section } from '../primitives';
import { FileButton } from './FileButton';

const slotDetail = ({ slot, current, pending }: SlotState): string => {
  if (pending.length > 0)
    return current ? 'Substituição a aguardar aprovação' : 'Enviado, a aguardar aprovação';
  if (!current) return slot.required ? slot.hint : `${slot.hint} (opcional)`;
  const number = current.document_number ? `, nº ${current.document_number}` : '';
  return `${getDocumentCategoryLabel(current.category)}${number}, ${current.file_name}`;
};

interface PersonalFilesProps {
  documents: EmployeeDocument[];
  /** Enviar ou substituir o documento de um lugar (o envio só aceita os tipos desse lugar). */
  onSubmit: (slot: RegistrationSlot) => void;
}

/**
 * Documentos de registo, uma linha cada. O que se envia fica à espera de aprovação dos RH; o
 * atual continua válido até lá.
 */
export const PersonalFiles: React.FC<PersonalFilesProps> = ({ documents, onSubmit }) => {
  const { openingId, open } = useDocumentDownload();
  const { others } = buildRegistration(documents);

  return (
    <>
      <div>
        {slotStates(documents).map(state => {
          const { slot, current, pending } = state;
          return (
            <Row
              key={slot.key}
              icon={FileText}
              title={slot.label}
              detail={slotDetail(state)}
              className="max-sm:flex-wrap"
            >
              <div className="flex items-center gap-2 max-sm:w-full max-sm:pl-[30px]">
                {current && <ExpiryBadge expiryDate={current.expiry_date} />}
                {current && (
                  <SettingsButton
                    tone="quiet"
                    isPending={openingId === current.id}
                    onClick={() => void open(current)}
                    aria-label={`Abrir ${slot.label}`}
                  >
                    Abrir
                  </SettingsButton>
                )}
                {pending.length === 0 && (
                  <SettingsButton
                    tone={!current && slot.required ? 'primary' : 'line'}
                    onClick={() => onSubmit(slot)}
                    aria-label={`${current ? 'Substituir' : 'Enviar'} ${slot.label}`}
                  >
                    {current ? 'Substituir' : 'Enviar'}
                  </SettingsButton>
                )}
              </div>
            </Row>
          );
        })}
      </div>
      {others.length > 0 && (
        <Section title="Comunicados e outros ficheiros da empresa">
          {others.map(file => (
            <FileButton
              key={file.id}
              icon={FileText}
              title={getDocumentCategoryLabel(file.category)}
              detail={file.file_name}
              isOpening={openingId === file.id}
              onOpen={() => void open(file)}
            />
          ))}
        </Section>
      )}
    </>
  );
};
