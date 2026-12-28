import React, { useState } from 'react';
import { Building2, Layers, type LucideIcon } from 'lucide-react';
import { matchesText } from '@/lib/text';
import type { AccessOptions, NamedOption } from '../../services/functionAccessService';
import type { FunctionAccess } from '../../lib/functionAccess';
import { SearchField, SettingsSwitch } from '../controls';
import { Empty, Row } from '../primitives';

const toggled = (ids: string[], id: string, on: boolean) =>
  on ? [...ids, id] : ids.filter(other => other !== id);

interface ChosenCompaniesProps {
  options: AccessOptions;
  access: FunctionAccess;
  onChange: (access: FunctionAccess) => void;
}

/** Empresas e grupos que a função vê, com «Empresas escolhidas». */
export const ChosenCompanies: React.FC<ChosenCompaniesProps> = ({ options, access, onChange }) => {
  const [query, setQuery] = useState('');
  const match = (item: NamedOption) => matchesText(query, item.name);
  const groups = options.companyGroups.filter(match);
  // Uma empresa inativa só aparece se já estiver escolhida (para se poder tirar).
  const companies = options.companies
    .filter(c => c.isActive || access.companyIds.includes(c.id))
    .filter(match);

  const line = (
    item: NamedOption,
    icon: LucideIcon,
    key: 'companyIds' | 'companyGroupIds',
    detail?: string
  ) => (
    <Row key={item.id} icon={icon} title={item.name} detail={detail}>
      <SettingsSwitch
        label={item.name}
        checked={access[key].includes(item.id)}
        onCheckedChange={on => onChange({ ...access, [key]: toggled(access[key], item.id, on) })}
      />
    </Row>
  );

  return (
    <div className="mt-4">
      <SearchField
        value={query}
        onChange={setQuery}
        label="Procurar empresa ou grupo"
        placeholder="Empresa ou grupo"
        className="mb-2 md:max-w-72"
      />
      {groups.map(group => line(group, Layers, 'companyGroupIds', 'Grupo de empresas'))}
      {companies.map(company => line(company, Building2, 'companyIds'))}
      {groups.length + companies.length === 0 && <Empty>Nada encontrado.</Empty>}
    </div>
  );
};
