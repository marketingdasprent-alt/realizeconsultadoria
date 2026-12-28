import React from 'react';
import { format } from 'date-fns';
import {
  Briefcase,
  Building2,
  CalendarDays,
  FileText,
  Globe,
  HeartPulse,
  Landmark,
  Mail,
  Network,
  Phone,
} from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { safetyCheckupView } from '@/lib/employee-home';
import type { EmployeeOutletContext } from '@/modules/employee/hooks/useEmployeeOutlet';
import { maskTail } from '@/modules/employee/lib/home-summaries';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useAvatarUrl } from '@/modules/workspace/hooks/useAvatarUrl';
import { checkupWhen } from '../../lib/checkup';
import { PersonAvatar, Section } from '../primitives';
import { ChangePhoto } from './ChangePhoto';
import { Fact } from './Fact';

const day = (value: string | Date): string => format(new Date(value), 'dd/MM/yyyy');

/** Os dados do colaborador (só leitura: quem corrige são os RH) e a fotografia, que é dele. */
export const EmployeeData: React.FC = () => {
  const { user, basePath, isPreview } = useWorkspace();
  const employee = useOutletContext<EmployeeOutletContext | undefined>()?.employee ?? null;
  const photo = useAvatarUrl(user.userId);
  const checkup = employee
    ? safetyCheckupView(employee.safety_checkup_date, employee.safety_checkup_renewal_months)
    : null;
  const when = checkup && checkupWhen(checkup);

  return (
    <>
      <div className="flex flex-wrap items-center gap-4 pb-2">
        <PersonAvatar name={user.name} department={user.department} photo={photo} size="lg" />
        <div className="min-w-0 flex-1 basis-48">
          <p className="break-words text-xl font-semibold leading-7">{user.name}</p>
          <p className="text-rz-muted">{user.position ?? 'Sem função atribuída'}</p>
        </div>
        <ChangePhoto />
      </div>
      <div className="mt-6 grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <div>
          <Section title="Contacto">
            <Fact icon={Mail} label="Email" value={user.email} />
            <Fact icon={Phone} label="Telefone" value={user.phone} />
          </Section>
          <Section title="Pessoal" className="first:mt-8">
            <Fact icon={Globe} label="Nacionalidade" value={employee?.nationality} />
            <Fact
              icon={FileText}
              label="Documento"
              value={employee?.document_number && maskTail(employee.document_number)}
            />
            <Fact icon={Landmark} label="IBAN" value={employee?.iban && maskTail(employee.iban)} />
          </Section>
        </div>
        <Section title="Trabalho" className="mt-0">
          <Fact icon={Building2} label="Empresa" value={user.companyName} />
          <Fact icon={Network} label="Departamento" value={user.department} />
          <Fact icon={Briefcase} label="Cargo" value={user.position} />
          <Fact
            icon={CalendarDays}
            label="Data de entrada"
            value={user.hireDate && day(user.hireDate)}
          />
          <Fact
            icon={HeartPulse}
            label={
              checkup?.kind === 'scheduled'
                ? 'Consulta de medicina no trabalho marcada'
                : 'Próxima consulta de medicina no trabalho'
            }
            value={
              checkup ? [day(checkup.date), when].filter(Boolean).join(', ') : 'Ainda sem data'
            }
          />
        </Section>
      </div>
      <p className="mt-6 text-[13px] leading-5 text-rz-muted">
        {isPreview ? (
          'Pré-visualização: sem dados pessoais.'
        ) : (
          <>
            Só você vê estes dados. Para corrigir algum,{' '}
            <Link
              to={`${basePath}/tickets?novo=1`}
              className="text-rz-primary underline underline-offset-2"
            >
              abra um pedido aos RH
            </Link>
            .
          </>
        )}
      </p>
    </>
  );
};
