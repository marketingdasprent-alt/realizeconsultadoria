import React from 'react';
import { Info } from 'lucide-react';

const HELP: { title: string; text: string }[] = [
  {
    title: 'Mês já processado',
    text: 'o Realize mudou depois de o RH processar o mês. O serviço não mexe; o RH acerta à mão se for preciso.',
  },
  {
    title: 'lançado à mão',
    text: 'no PRIMAVERA há outra coisa lançada pelo RH. Corrigir no Realize ou no PRIMAVERA.',
  },
  {
    title: 'Sem entidade patronal ou código PRIMAVERA',
    text: 'falta preencher a ficha do colaborador.',
  },
  {
    title: 'não existe no PRIMAVERA',
    text: 'o código da ficha não existe nessa empresa do PRIMAVERA.',
  },
];

/** O que quer dizer cada mensagem do serviço de integração (topo do ecrã). */
export const PrimaveraPendingHelp: React.FC = () => (
  <section
    aria-label="Ajuda"
    className="rounded-[22px] bg-sky-50 px-5 py-4 text-[13.5px] text-rz-ink ring-1 ring-sky-100"
  >
    <p className="mb-2 flex items-center gap-2 font-semibold">
      <Info className="h-4 w-4 text-sky-600" aria-hidden />O que quer dizer cada mensagem
    </p>
    <ul className="space-y-1.5">
      {HELP.map(item => (
        <li key={item.title}>
          <strong className="font-semibold">«{item.title}»</strong>: {item.text}
        </li>
      ))}
    </ul>
  </section>
);
