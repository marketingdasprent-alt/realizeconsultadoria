import React, { useState } from 'react';
import { X } from 'lucide-react';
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
import { Button } from '@/components/ui/button';

interface FichaLinksProps {
  departmentName: string;
  links: string[];
  /** Todos os departamentos que existem nas fichas. */
  fichaDepartments: string[];
  isError: boolean;
  isBusy: boolean;
  /** Quantas pessoas deixam de responder se este departamento for desligado. */
  countLeaving: (department: string) => number;
  /** A lista pode não ter toda a gente (só as empresas de quem a vê). */
  isPartial: boolean;
  onLink: (department: string) => void;
  onUnlink: (department: string) => void;
}

/** Opção avançada: quem tiver certo departamento na ficha entra sem ser adicionado à mão. */
export const FichaLinks: React.FC<FichaLinksProps> = ({
  departmentName,
  links,
  fichaDepartments,
  isError,
  isBusy,
  countLeaving,
  isPartial,
  onLink,
  onUnlink,
}) => {
  const [picked, setPicked] = useState('');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  // Fica guardado ao fechar, para o texto não mudar durante a animação.
  const [toUnlink, setToUnlink] = useState('');
  const [leaving, setLeaving] = useState(0);
  const linkable = fichaDepartments.filter(name => !links.includes(name));

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
        Entrada automática pela ficha: {links.length === 0 ? 'desligada' : links.join(', ')}
      </summary>
      <div className="space-y-2 pt-2">
        <p className="text-muted-foreground">
          Quem tiver o departamento escolhido na ficha de colaborador entra aqui sem ser adicionado
          à mão, e sai se mudar de departamento.
        </p>
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Departamentos da ficha ligados">
            {links.map(department => (
              <li
                key={department}
                className="flex items-center gap-1 rounded-md border bg-muted/40 py-1 pl-3 pr-1"
              >
                <span className="font-medium">{department}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label={`Desligar ${department}`}
                  disabled={isBusy}
                  onClick={() => {
                    setToUnlink(department);
                    setLeaving(countLeaving(department));
                    setIsConfirmOpen(true);
                  }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {isError && (
          <p role="alert" className="text-destructive">
            Não foi possível carregar os departamentos das fichas.
          </p>
        )}
        {linkable.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={picked}
              onChange={event => setPicked(event.target.value)}
              aria-label={`Ligar departamento da ficha a ${departmentName}`}
              className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Escolher departamento da ficha</option>
              {linkable.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              disabled={!linkable.includes(picked) || isBusy}
              onClick={() => {
                onLink(picked);
                setPicked('');
              }}
            >
              Ligar
            </Button>
          </div>
        )}
      </div>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Desligar «{toUnlink}» de {departmentName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {leaving === 1 ? '1 pessoa da lista deixa' : `${leaving} pessoas da lista deixam`} de
              responder a estes tickets
              {isPartial && ', e talvez outras de empresas que não administra'}. Quem foi adicionado
              à mão continua. Depois pode adicionar à mão quem quiser manter.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => onUnlink(toUnlink)}>Desligar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </details>
  );
};
