import React, { useContext } from 'react';
import { ChevronRight, FileText, LogOut, ShieldAlert, UserX } from 'lucide-react';
import { ROUTES } from '@/lib/constants';
import { WorkspaceContext } from '@/modules/workspace/context/workspaceContext';
import { PasswordForm } from '../components/account/PasswordForm';
import { TwoFactor } from '../components/account/TwoFactor';
import { SettingsButton } from '../components/controls';
import { LinkRow, Row, Section, SettingsPage } from '../components/primitives';
import { useSettings } from '../lib/context';

const SecurityPage: React.FC = () => {
  const { shell } = useSettings();
  const workspace = useContext(WorkspaceContext);
  return (
    <SettingsPage title="Segurança">
      <div className="max-w-[560px]">
        <Section title="Mudar palavra-passe">
          <PasswordForm />
        </Section>
        <Section title="Entrada na conta">
          <TwoFactor />
          {shell === 'employee' && workspace && (
            <Row icon={LogOut} title="Sessão neste dispositivo">
              <SettingsButton onClick={workspace.onLogout}>Terminar sessão</SettingsButton>
            </Row>
          )}
        </Section>
        {shell === 'employee' && (
          <Section title="Privacidade">
            <LinkRow
              to={ROUTES.PUBLIC.PRIVACY}
              icon={ShieldAlert}
              title="Política de privacidade"
              trailing={ChevronRight}
            />
            <LinkRow
              to={ROUTES.PUBLIC.TERMS}
              icon={FileText}
              title="Termos e condições"
              trailing={ChevronRight}
            />
            <LinkRow
              to="/eliminar-conta"
              icon={UserX}
              title="Pedir a eliminação da conta"
              trailing={ChevronRight}
            />
          </Section>
        )}
      </div>
    </SettingsPage>
  );
};

export default SecurityPage;
