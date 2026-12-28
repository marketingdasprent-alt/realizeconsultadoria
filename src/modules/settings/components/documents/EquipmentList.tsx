import React from 'react';
import { KeyRound, Laptop, Smartphone } from 'lucide-react';
import { useMyEquipment } from '../../hooks/useMyEquipment';
import { Empty, LoadError, Row, Skeleton } from '../primitives';

const joined = (parts: (string | null | undefined | false | '')[]): string =>
  parts.filter(Boolean).join(', ');

/** Equipamentos, telemóveis e chaves atribuídos (só leitura). */
export const EquipmentList: React.FC = () => {
  const { data, isError, refetch } = useMyEquipment();
  if (isError) return <LoadError what="os equipamentos" onRetry={() => void refetch()} />;
  if (!data) return <Skeleton rows={3} />;
  if (!data.equipments.length && !data.phones.length && !data.keys)
    return <Empty>Não tem equipamentos atribuídos.</Empty>;

  return (
    <div>
      {data.equipments.map(item => (
        <Row
          key={item.id}
          icon={Laptop}
          title={
            [item.brand, item.model].filter(Boolean).join(' ') || item.category || 'Equipamento'
          }
          detail={joined([
            item.category,
            item.number && `nº ${item.number}`,
            item.serial && `S/N ${item.serial}`,
          ])}
        />
      ))}
      {data.phones.map(phone => (
        <Row
          key={phone.id}
          icon={Smartphone}
          title={phone.number}
          detail={joined([phone.label, phone.operator]) || 'Telemóvel'}
        />
      ))}
      {Boolean(data.keys) && (
        <Row icon={KeyRound} title={`${data.keys} ${data.keys === 1 ? 'chave' : 'chaves'}`} />
      )}
    </div>
  );
};
