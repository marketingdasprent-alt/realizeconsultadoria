import { useState } from 'react';
import { Building2, Layers, Search } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fold } from '@/lib/text';
import { cn } from '@/lib/utils';

export interface CompanyOption {
  id: string;
  name: string;
}

/** Alcance da permissão de admin (docs/funcao-empresas-e-equipa.md, secção 3). */
export type AdminScope = 'team' | 'company' | 'group' | 'custom' | 'all';

const ADMIN_SCOPES: { value: AdminScope; label: string; hint: string }[] = [
  {
    value: 'team',
    label: 'A minha equipa',
    hint: 'Só os colaboradores abaixo da pessoa (responsável direto), na empresa da ficha.',
  },
  { value: 'company', label: 'A empresa toda', hint: 'A empresa da ficha de cada pessoa.' },
  {
    value: 'group',
    label: 'O grupo todo',
    hint: 'Todas as empresas do grupo de empresas a que pertence a empresa da ficha.',
  },
  {
    value: 'custom',
    label: 'Empresas escolhidas',
    hint: 'Só as empresas e os grupos de empresas que escolher abaixo.',
  },
  {
    value: 'all',
    label: 'Tudo',
    hint: 'Todas as empresas e todos os módulos. Não torna a pessoa Super Admin (isso é em Acessos).',
  },
];

export interface FunctionCompaniesValue {
  mode: AdminScope;
  companyIds: ReadonlySet<string>;
  companyGroupIds: ReadonlySet<string>;
}

interface FunctionCompaniesSectionProps {
  companies: CompanyOption[];
  companyGroups: CompanyOption[];
  value: FunctionCompaniesValue;
  onChange: (value: FunctionCompaniesValue) => void;
}

const toggle = (set: ReadonlySet<string>, id: string, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

/** Lista com caixas de seleção (grupos de empresas ou empresas). */
const OptionList = ({
  title,
  icon,
  items,
  selected,
  onToggle,
  idPrefix,
}: {
  title: string;
  icon: React.ReactNode;
  items: CompanyOption[];
  selected: ReadonlySet<string>;
  onToggle: (id: string, on: boolean) => void;
  idPrefix: string;
}) =>
  items.length === 0 ? null : (
    <div>
      <p className="mb-1.5 flex items-center gap-2 text-[12.5px] font-semibold text-muted-foreground">
        {icon}
        {title}
      </p>
      <div className="space-y-2">
        {items.map(item => (
          <div key={item.id} className="flex items-center gap-3">
            <Checkbox
              id={`${idPrefix}-${item.id}`}
              checked={selected.has(item.id)}
              onCheckedChange={checked => onToggle(item.id, checked === true)}
            />
            <Label htmlFor={`${idPrefix}-${item.id}`} className="cursor-pointer font-normal">
              {item.name}
            </Label>
          </div>
        ))}
      </div>
    </div>
  );

/**
 * Permissão de admin → alcance (docs/funcao-empresas-e-equipa.md, secção 3): equipa, empresa da
 * ficha, grupo da empresa, empresas escolhidas ou tudo (como Super Admin).
 */
export const FunctionCompaniesSection = ({
  companies,
  companyGroups,
  value,
  onChange,
}: FunctionCompaniesSectionProps) => {
  const [query, setQuery] = useState('');
  const match = (item: CompanyOption) => !query.trim() || fold(item.name).includes(fold(query));
  const chosen = value.companyIds.size + value.companyGroupIds.size;

  return (
    <div>
      <Label className="flex items-center gap-2 text-base font-medium">
        <Building2 className="h-4 w-4" />
        Alcance do admin
      </Label>
      <p className="mb-3 text-sm text-muted-foreground">
        Que dados vê quem tem esta função no admin.
      </p>
      <div className="space-y-2" role="radiogroup" aria-label="Alcance do admin">
        {ADMIN_SCOPES.map(option => (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg border p-3',
              value.mode === option.value && 'border-rz-primary bg-rz-primary-soft/40'
            )}
          >
            <input
              type="radio"
              name="function-admin-scope"
              className="mt-1 accent-[hsl(var(--primary))]"
              checked={value.mode === option.value}
              onChange={() => onChange({ ...value, mode: option.value })}
            />
            <span>
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="block text-xs text-muted-foreground">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>

      {value.mode === 'custom' && (
        <div className="mt-3 space-y-4 rounded-lg border p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Procurar empresa ou grupo…"
              aria-label="Procurar empresa ou grupo"
              className="pl-9"
            />
          </div>
          <OptionList
            title="Grupos de empresas"
            icon={<Layers className="h-3.5 w-3.5" aria-hidden />}
            items={companyGroups.filter(match)}
            selected={value.companyGroupIds}
            onToggle={(id, on) =>
              onChange({ ...value, companyGroupIds: toggle(value.companyGroupIds, id, on) })
            }
            idPrefix="fn-cgroup"
          />
          <OptionList
            title="Empresas"
            icon={<Building2 className="h-3.5 w-3.5" aria-hidden />}
            items={companies.filter(match)}
            selected={value.companyIds}
            onToggle={(id, on) =>
              onChange({ ...value, companyIds: toggle(value.companyIds, id, on) })
            }
            idPrefix="fn-company"
          />
          {companies.filter(match).length + companyGroups.filter(match).length === 0 && (
            <p className="text-sm text-muted-foreground">Nada encontrado.</p>
          )}
          {chosen === 0 && (
            <p className="text-sm font-medium text-rose-600" role="alert">
              Escolha pelo menos uma empresa ou grupo.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
