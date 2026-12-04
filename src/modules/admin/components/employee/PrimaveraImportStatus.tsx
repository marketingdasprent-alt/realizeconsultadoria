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
 */
export const PrimaveraImportStatus = ({
  employee,
  entityName,
  onImported,
}: {
  employee: PrimaveraEmployee;
  /** Nome da entidade patronal da ficha (primavera_companies), para a confirmação. */
  entityName?: string | null;
  /** Voltar a ler a ficha (o serviço grava lá o código PRIMAVERA). */
  onImported?: () => void;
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

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Importar para o PRIMAVERA</AlertDialogTitle>
            <AlertDialogDescription>
              Criar este colaborador no PRIMAVERA ({entity})?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void request()}>Criar no PRIMAVERA</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
