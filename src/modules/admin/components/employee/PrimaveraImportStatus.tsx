import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Upload } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

// As tabelas primavera_* são escritas pelo serviço de integração no servidor do PRIMAVERA; aqui só
// se lê, e em primavera_importacoes só se insere o pedido. Ambiente sempre 'producao' (as linhas
// 'teste' são da empresa de teste).
const untyped = supabase as unknown as SupabaseClient;
const AMBIENTE = 'producao';

interface PrimaveraEmployee {
  id: string;
  company_id: string;
  primavera_company?: string | null;
  nif?: string | null;
  hire_date?: string | null;
}

interface Colaborador {
  existe: boolean;
  primavera_code: string | null;
  primavera_nome: string | null;
  primavera_company: string | null;
}

interface Importacao {
  id: number;
  estado: 'pendente' | 'a_processar' | 'concluido' | 'erro';
  mensagem: string | null;
  pedido_em: string;
}

const isActive = (estado?: Importacao['estado']) =>
  estado === 'pendente' || estado === 'a_processar';

const PILL = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold';

/**
 * Ficha → «PRIMAVERA ✓» quando o colaborador já existe no PRIMAVERA, «A importar…» enquanto o
 * pedido está a ser tratado (cerca de 1 minuto), ou o botão «Importar para o PRIMAVERA».
 * Com `compact` (barra de guardar da ficha) os avisos vão para a dica, o toast e a confirmação.
 */
export const PrimaveraImportStatus = ({
  employee,
  entityName,
  onImported,
  compact,
  dirty,
}: {
  employee: PrimaveraEmployee;
  /** Nome da entidade patronal da ficha (primavera_companies), para a confirmação. */
  entityName?: string | null;
  /** Voltar a ler a ficha (o serviço grava lá o código PRIMAVERA). */
  onImported?: () => void;
  /** Na barra de guardar: só o botão ou a etiqueta, sem textos por baixo. */
  compact?: boolean;
  /** A ficha tem alterações por guardar: importar enviaria os dados antigos. */
  dirty?: boolean;
}) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const key = ['admin', 'primavera-import', employee.id];

  const status = useQuery({
    queryKey: key,
    queryFn: async () => {
      const [colab, last] = await Promise.all([
        untyped
          .from('primavera_colaboradores')
          .select('existe, primavera_code, primavera_nome, primavera_company')
          .eq('employee_id', employee.id)
          .eq('ambiente', AMBIENTE)
          .maybeSingle(),
        untyped
          .from('primavera_importacoes')
          .select('id, estado, mensagem, pedido_em')
          .eq('employee_id', employee.id)
          .eq('ambiente', AMBIENTE)
          .order('pedido_em', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (colab.error) throw colab.error;
      if (last.error) throw last.error;
      return {
        colaborador: colab.data as Colaborador | null,
        ultimo: last.data as Importacao | null,
      };
    },
    // Enquanto o pedido está a ser tratado, volta a ler de 10 em 10 segundos.
    refetchInterval: query => (isActive(query.state.data?.ultimo?.estado) ? 10_000 : false),
  });

  // Quando um pedido acompanhado aqui acaba, mostra a mensagem do serviço uma vez.
  const watched = useRef<number | null>(null);
  const ultimo = status.data?.ultimo;
  useEffect(() => {
    if (!ultimo) return;
    if (isActive(ultimo.estado)) {
      watched.current = ultimo.id;
      return;
    }
    if (watched.current !== ultimo.id) return;
    watched.current = null;
    if (ultimo.estado === 'concluido') {
      toast({
        title: 'Colaborador criado no PRIMAVERA',
        description: ultimo.mensagem ?? undefined,
      });
      onImported?.();
    } else if (ultimo.estado === 'erro') {
      toast({
        title: 'Não foi possível importar para o PRIMAVERA',
        description: ultimo.mensagem ?? undefined,
        variant: 'destructive',
      });
    }
  }, [ultimo, toast, onImported]);

  const request = async () => {
    setConfirming(false);
    setSending(true);
    const { error } = await untyped
      .from('primavera_importacoes')
      .insert({ employee_id: employee.id, company_id: employee.company_id });
    setSending(false);
    if (error) {
      toast({
        title: 'Não foi possível pedir a importação',
        description:
          error.code === '23505'
            ? 'Já há um pedido a ser tratado para este colaborador.'
            : error.message,
        variant: 'destructive',
      });
      void queryClient.invalidateQueries({ queryKey: key });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: key });
  };

  const start = () => {
    if (!employee.primavera_company?.trim()) {
      toast({ title: 'Escolha primeiro a entidade patronal.', variant: 'destructive' });
      return;
    }
    if (dirty) {
      toast({
        title: 'Guarde as alterações antes de importar',
        description: 'O PRIMAVERA recebe os dados que estão guardados na ficha.',
        variant: 'destructive',
      });
      return;
    }
    if (!employee.nif?.trim() || !employee.hire_date) {
      toast({
        title: 'Faltam dados na ficha',
        description: 'Preencha o NIF e a data de admissão antes de importar.',
        variant: 'destructive',
      });
      return;
    }
    setConfirming(true);
  };

  if (status.isLoading) {
    return <Loader2 className="h-5 w-5 animate-spin text-rz-primary" aria-label="A carregar" />;
  }
  if (status.isError) {
    if (compact) {
      return (
        <button
          type="button"
          onClick={() => void status.refetch()}
          className="text-[12.5px] font-semibold text-rose-700 underline"
        >
          PRIMAVERA: tentar outra vez
        </button>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-rose-700">
        <span>Não foi possível ver o estado no PRIMAVERA.</span>
        <button
          type="button"
          onClick={() => void status.refetch()}
          className="font-semibold underline"
        >
          Tentar outra vez
        </button>
      </div>
    );
  }

  const colaborador = status.data?.colaborador;
  if (colaborador?.existe) {
    const label = `PRIMAVERA ✓${colaborador.primavera_code ? ` ${colaborador.primavera_code}` : ''}`;
    const tip = [colaborador.primavera_nome, colaborador.primavera_company ?? entityName]
      .filter(Boolean)
      .join(' · ');
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className={`${PILL} bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {label}
          </span>
        </TooltipTrigger>
        {tip && <TooltipContent>{tip}</TooltipContent>}
      </Tooltip>
    );
  }

  if (isActive(ultimo?.estado) || sending) {
    return (
      <span className={`${PILL} bg-rz-canvas text-rz-muted ring-1 ring-rz-line`} role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />A importar para o PRIMAVERA…
      </span>
    );
  }

  const noEntity = !employee.primavera_company?.trim();
  const entity = entityName || employee.primavera_company || '';
  const lastError = ultimo?.estado === 'erro' ? ultimo.mensagem : null;

  const confirm = (
    <AlertDialog open={confirming} onOpenChange={setConfirming}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Importar para o PRIMAVERA</AlertDialogTitle>
          <AlertDialogDescription>
            Criar este colaborador no PRIMAVERA ({entity})?
            {compact && lastError && (
              <span className="mt-2 block text-rose-600">
                A última tentativa falhou: {lastError}
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => void request()}>Criar no PRIMAVERA</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  if (compact) {
    const tip = noEntity ? 'Escolha primeiro a entidade patronal.' : lastError;
    return (
      <>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={start}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-rz-primary ring-1 ring-rz-primary/40 hover:bg-rz-primary-soft ${noEntity ? 'opacity-50' : ''}`}
            >
              <Upload className="h-4 w-4" aria-hidden />
              Importar para o PRIMAVERA
              {lastError && (
                <span
                  className="h-2 w-2 rounded-full bg-rose-500"
                  aria-label="A última importação falhou"
                />
              )}
            </button>
          </TooltipTrigger>
          {tip && <TooltipContent>{tip}</TooltipContent>}
        </Tooltip>
        {confirm}
      </>
    );
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={start}
        disabled={noEntity}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-[13px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Upload className="h-4 w-4" aria-hidden />
        Importar para o PRIMAVERA
      </button>
      {noEntity && (
        <p className="text-[12.5px] text-rz-muted">Escolha primeiro a entidade patronal.</p>
      )}
      {ultimo?.estado === 'erro' && ultimo.mensagem && (
        <p className="text-[12.5px] font-medium text-rose-600" role="alert">
          {ultimo.mensagem}
        </p>
      )}

      {confirm}
    </div>
  );
};
