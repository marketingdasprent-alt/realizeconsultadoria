import { useEffect } from 'react';
import { useMailUnreadTotal } from '@/modules/webmail/hooks/useMailUnreadTotal';
import { isReaderWindow } from '@/modules/webmail/lib/readerWindow';

const TITLE = 'Realize Mail';

/**
 * Título da página com os emails por ler ("(3) Realize Mail"), como no Gmail: vê-se no separador
 * do browser, e a app de Windows lê-o para pôr o número no ícone da barra de tarefas e avisar
 * quando sobe. Só as caixas com avisos ligados contam (o mesmo total do menu).
 */
export const UnreadTitle = () => {
  const total = useMailUnreadTotal();
  useEffect(() => {
    if (isReaderWindow()) return;
    document.title = total > 0 ? `(${total > 999 ? '999+' : total}) ${TITLE}` : TITLE;
  }, [total]);
  useEffect(
    () => () => {
      if (!isReaderWindow()) document.title = TITLE;
    },
    []
  );
  return null;
};
