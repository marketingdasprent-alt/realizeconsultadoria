import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { REGISTRATION_SLOTS, type RegistrationSlot } from '@/modules/documents/lib/registration';

/** Janela de envio de um documento, aberta por um botão ou por ligação (`?enviar=1&tipo=…`). */
export const useDocumentRequest = () => {
  const [params, setParams] = useSearchParams();
  const [isOpen, setIsOpen] = useState(false);
  const [slot, setSlot] = useState<RegistrationSlot | null>(null);

  useEffect(() => {
    if (!params.get('enviar')) return;
    const category = params.get('tipo') ?? '';
    setSlot(REGISTRATION_SLOTS.find(option => option.categories.includes(category)) ?? null);
    setIsOpen(true);
    setParams({}, { replace: true });
  }, [params, setParams]);

  const openFor = (next: RegistrationSlot) => {
    setSlot(next);
    setIsOpen(true);
  };
  return { isOpen, setIsOpen, slot, openFor };
};
