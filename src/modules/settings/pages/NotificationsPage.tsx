import React from 'react';
import { Smartphone } from 'lucide-react';
import type { PushState } from '@/modules/workspace/services/pushService';
import { SettingsSwitch } from '../components/controls';
import { Row, SettingsPage } from '../components/primitives';
import { useDevicePush } from '../hooks/useDevicePush';

const HINTS: Record<PushState, string> = {
  on: 'Recebe as mensagens e os emails novos, os avisos de ponto e os lembretes, mesmo com a app fechada. As conversas silenciadas não avisam.',
  off: 'Receba as mensagens, os emails novos e os avisos de ponto mesmo com a app fechada.',
  denied:
    'As notificações estão bloqueadas neste browser. Clique no cadeado à esquerda do endereço, escolha Notificações, depois Permitir, e recarregue a página. No Chrome com sincronização ligada, o bloqueio passa para os outros aparelhos: veja também em Definições do Chrome, Privacidade e segurança, Definições de sites, Notificações (lista "Não autorizados").',
  'ios-install':
    'No iPhone, primeiro instale a app: no Safari, toque em Partilhar e em "Adicionar ao ecrã principal", abra-a a partir daí e volte aqui.',
  unsupported: 'Este browser não suporta notificações. Use o Chrome, o Edge ou a app instalada.',
};

const NotificationsPage: React.FC = () => {
  const { state, busy, toggle } = useDevicePush();
  return (
    <SettingsPage title="Notificações">
      <Row
        icon={Smartphone}
        className="items-start [&>svg]:mt-[3px]"
        title="Receber neste dispositivo"
        detail={<span className="block max-w-[64ch]">{state ? HINTS[state] : 'A verificar…'}</span>}
      >
        {(state === 'on' || state === 'off') && (
          <SettingsSwitch
            label="Receber notificações neste dispositivo"
            checked={state === 'on'}
            disabled={busy}
            onCheckedChange={() => void toggle()}
          />
        )}
      </Row>
    </SettingsPage>
  );
};

export default NotificationsPage;
