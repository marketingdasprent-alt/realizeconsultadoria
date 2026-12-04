import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail, Package, Wifi } from 'lucide-react';
import { AdminPageTitle } from '@/components/admin/AdminPageHeader';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import { CompanyScopeNotice } from '@/components/admin/CompanyScopeNotice';
import { useActiveCompanies, useCompanyScope } from '../context/CompanyScopeContext';
import { inScope } from '../lib/companyScope';
import { CredentialsTab } from '../components/accesses/CredentialsTab';
import { EmailsTab } from '../components/accesses/EmailsTab';
import { EquipmentArea } from '../components/accesses/EquipmentArea';
import { PaidServicesTab } from '../components/paid-services/PaidServicesTab';

/** Abas da página (?tab=): emails, outras credenciais, material e serviços pagos. */
const PAGE_TABS = [
  { value: 'emails', label: 'Emails', icon: Mail },
  { value: 'acessos', label: 'Acessos', icon: Lock },
  { value: 'equipamentos', label: 'Equipamentos', icon: Package },
  { value: 'servicos', label: 'Serviços pagos', icon: Wifi },
] as const;
type PageTab = (typeof PAGE_TABS)[number]['value'];

/** Acessos: emails (e a ligação ao Webmail), credenciais, equipamentos e serviços pagos. */
const AccessesPage: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { canView, canExecuteTopic, isSuperAdmin, isLoading } = useAdminPermissions();
  // Quem tem o módulo Acessos no perfil (função ou grupo) entra; o super admin entra sempre.
  const allowed = isSuperAdmin || canView('accesses');
  const canManage = canExecuteTopic('accesses', 'manage');
  const [searchParams, setSearchParams] = useSearchParams();
  const [companyFilterRaw, setCompanyFilter] = useState('all');
  const useActive = useActiveCompanies();
  const scope = useCompanyScope();
  const companies = useMemo(
    () => (useActive.data ?? []).filter(company => inScope(scope.ids, company.id)),
    [useActive.data, scope.ids]
  );
  // Uma empresa só no menu manda no filtro das abas; senão vale o filtro da aba, se ainda existir.
  const companyFilter =
    scope.singleCompanyId ??
    (companyFilterRaw !== 'all' && companies.some(c => c.id === companyFilterRaw)
      ? companyFilterRaw
      : 'all');

  useEffect(() => {
    if (!isLoading && !allowed) {
      navigate('/admin');
      toast({
        title: 'Acesso negado',
        description: 'Não tem o módulo Acessos nas suas permissões.',
        variant: 'destructive',
      });
    }
  }, [isLoading, allowed, navigate, toast]);

  const asked = searchParams.get('tab');
  const tab: PageTab = PAGE_TABS.some(t => t.value === asked) ? (asked as PageTab) : 'emails';
  const changeTab = (value: string) =>
    setSearchParams(value === 'emails' ? {} : { tab: value }, { replace: true });

  if (isLoading || !allowed) return null;

  return (
    <div className="space-y-6">
      <AdminPageTitle
        title="Acessos e Equipamentos"
        description="Emails e Webmail, credenciais, equipamentos e serviços pagos"
      />
      <CompanyScopeNotice />
      <Tabs value={tab} onValueChange={changeTab} className="w-full">
        <ScrollArea className="w-full whitespace-nowrap pb-2">
          <TabsList className="inline-flex h-10 w-auto">
            {PAGE_TABS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="flex items-center gap-1.5 px-3 text-xs sm:px-4 sm:text-sm"
              >
                <Icon className="hidden h-4 w-4 sm:inline" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </ScrollArea>

        <TabsContent value="emails" className="mt-6">
          <EmailsTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="acessos" className="mt-6">
          <CredentialsTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="equipamentos" className="mt-6">
          <EquipmentArea
            canManage={canManage}
            companies={companies}
            companyFilter={companyFilter}
            setCompanyFilter={setCompanyFilter}
          />
        </TabsContent>
        <TabsContent value="servicos" className="mt-6">
          <PaidServicesTab canManage={canManage} companies={companies} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AccessesPage;
