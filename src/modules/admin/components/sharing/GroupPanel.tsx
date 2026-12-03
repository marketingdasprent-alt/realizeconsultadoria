import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useGroup } from '../../hooks/useSharing';
import { useSharingAction } from '../../hooks/useSharingAction';
import { GROUP_DEFAULTS_NOTE, groupDefaultsText } from '../../lib/sharing';
import { sharingService } from '../../services/sharingService';
import { QueryState } from './QueryState';
import { ReauthDialog } from './ReauthDialog';

/**
 * Os grupos de empresas ligadas (uma empresa pode estar em vários, docs/empresa-em-varios-grupos.md).
 * Sair tira a empresa de todos os grupos e retira as partilhas com as outras empresas.
 */
export const GroupPanel: React.FC<{ company: string }> = ({ company }) => {
  const query = useGroup(company);
  const action = useSharingAction();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const members = query.data ?? [];
  // Uma linha por empresa e por grupo: junta-se por grupo, pela ordem em que vêm.
  const groups = [...new Set(members.map(m => m.group_id))].map(id =>
    members.filter(m => m.group_id === id)
  );
  const many = groups.length > 1;

  const leave = async () => {
    setConfirmLeave(false);
    await action.run(
      () => sharingService.leaveGroup(company),
      many ? 'A sua empresa saiu dos grupos' : 'A sua empresa saiu do grupo'
    );
  };

  return (
    <div className="space-y-4">
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={members.length === 0}
        emptyTitle="A sua empresa não está em nenhum grupo"
        emptyHint="O grupo nasce quando um pedido de ligação entre duas empresas é aprovado."
        onRetry={() => query.refetch()}
      >
        {groups.map((group, index) => (
          <section key={group[0].group_id} className="space-y-2">
            {many && <h4 className="text-sm font-semibold">Grupo {index + 1}</h4>}
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {`${many ? 'Este grupo' : 'O seu grupo'} mostra por defeito: ${groupDefaultsText(group[0]?.default_capabilities)}`}
              </p>
              <p className="text-xs text-muted-foreground">{GROUP_DEFAULTS_NOTE}</p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {group.map(member => (
                <li
                  key={`${member.group_id}-${member.company_id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{member.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Desde {new Date(member.joined_at).toLocaleDateString('pt-PT')}
                    </p>
                  </div>
                  {member.is_me && <Badge>A sua empresa</Badge>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Button variant="outline" onClick={() => setConfirmLeave(true)} disabled={action.pending}>
          {action.pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {many ? 'Sair de todos os grupos' : 'Sair do grupo'}
        </Button>
      </QueryState>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {many ? 'Sair de todos os grupos?' : 'Sair do grupo?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {many
                ? `A sua empresa sai dos ${groups.length} grupos de uma vez, e as partilhas com as outras empresas são retiradas, nos dois sentidos.`
                : 'Todas as partilhas entre a sua empresa e as outras do grupo são retiradas, nos dois sentidos.'}{' '}
              Para voltar, é preciso um pedido novo, aprovado pela outra empresa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{many ? 'Ficar nos grupos' : 'Ficar no grupo'}</AlertDialogCancel>
            <AlertDialogAction onClick={leave}>
              {many ? 'Sair de todos os grupos' : 'Sair do grupo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ReauthDialog open={action.reauthOpen} onDone={action.finishReauth} />
    </div>
  );
};
