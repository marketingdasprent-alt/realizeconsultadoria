import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';

// «Importar para o PRIMAVERA» (pedido do Thiago, mensagem 2712). Base simulada; nada real.
type Imp = { id: number; estado: string; mensagem: string | null; pedido_em: string };
const h = vi.hoisted(() => ({
  colab: null as null | Record<string, unknown>,
  last: null as null | Imp,
  insertError: null as null | { code: string; message: string },
  calls: [] as string[],
  filters: [] as string[],
  toast: vi.fn(),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: (col: string, val: string) => {
          h.filters.push(`${table}.${col}=${val}`);
          return q;
        },
        order: () => q,
        limit: () => q,
        maybeSingle: async () => {
          h.calls.push(`read ${table}`);
          return { data: table === 'primavera_colaboradores' ? h.colab : h.last, error: null };
        },
        insert: async (row: unknown) => {
          h.calls.push(`insert ${table} ${JSON.stringify(row)}`);
          if (h.insertError) return { error: h.insertError };
          h.last = { id: 7, estado: 'pendente', mensagem: null, pedido_em: '2026-12-04T10:00:00Z' };
          return { error: null };
        },
        update: () => {
          h.calls.push(`UPDATE ${table}`);
          return q;
        },
        delete: () => {
          h.calls.push(`DELETE ${table}`);
          return q;
        },
      };
      return q;
    },
  },
}));

import { PrimaveraImportStatus } from '../PrimaveraImportStatus';

const base = {
  id: 'e1',
  company_id: 'c1',
  primavera_company: 'DASP',
  nif: '123456789',
  hire_date: '2026-01-05',
};
const renderIt = (over: Partial<typeof base> = {}, onImported = vi.fn()) => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TooltipProvider>
        <PrimaveraImportStatus
          employee={{ ...base, ...over }}
          entityName="Dasprent, Lda"
          onImported={onImported}
        />
      </TooltipProvider>
    </QueryClientProvider>
  );
  return { onImported };
};

beforeEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  h.colab = null;
  h.last = null;
  h.insertError = null;
  h.calls = [];
  h.filters = [];
});

describe('PrimaveraImportStatus', () => {
  it('lê sempre com ambiente = producao, nas duas tabelas', async () => {
    renderIt();
    await screen.findByRole('button', { name: /Importar para o PRIMAVERA/ });
    expect(h.filters).toContain('primavera_colaboradores.ambiente=producao');
    expect(h.filters).toContain('primavera_importacoes.ambiente=producao');
  });

  it('existe: etiqueta verde com o código e tooltip com nome e entidade; sem botão', async () => {
    h.colab = {
      existe: true,
      primavera_code: '051',
      primavera_nome: 'INÊS RICARDO',
      primavera_company: 'DASP',
    };
    renderIt();
    const pill = await screen.findByText('PRIMAVERA ✓ 051');
    expect(screen.queryByRole('button', { name: /Importar/ })).toBeNull();
    await userEvent.hover(pill);
    expect((await screen.findAllByText('INÊS RICARDO · DASP')).length).toBeGreaterThan(0);
  });

  it('pedido pendente: «A importar…» sem botão, e volta a ler de 10 em 10 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.last = { id: 3, estado: 'a_processar', mensagem: null, pedido_em: 'x' };
    renderIt();
    expect(await screen.findByRole('status')).toHaveTextContent('A importar para o PRIMAVERA…');
    expect(screen.queryByRole('button', { name: /Importar/ })).toBeNull();
    const reads = h.calls.filter(c => c === 'read primavera_importacoes').length;
    await vi.advanceTimersByTimeAsync(10_500);
    await waitFor(() =>
      expect(h.calls.filter(c => c === 'read primavera_importacoes').length).toBeGreaterThan(reads)
    );
    vi.useRealTimers();
  });

  it('sem entidade patronal: botão desligado com o aviso', async () => {
    renderIt({ primavera_company: '' });
    expect(await screen.findByRole('button', { name: /Importar para o PRIMAVERA/ })).toBeDisabled();
    expect(screen.getByText('Escolha primeiro a entidade patronal.')).toBeInTheDocument();
  });

  it.each([
    ['sem NIF', { nif: '  ' }],
    ['sem data de admissão', { hire_date: '' }],
  ])('%s: avisa e não envia', async (_, over) => {
    renderIt(over);
    await userEvent.click(await screen.findByRole('button', { name: /Importar para o PRIMAVERA/ }));
    expect(h.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Preencha o NIF e a data de admissão antes de importar.',
      })
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(h.calls.some(c => c.startsWith('insert'))).toBe(false);
  });

  it('confirma com a entidade e insere só employee_id e company_id; Cancelar não envia', async () => {
    renderIt();
    await userEvent.click(await screen.findByRole('button', { name: /Importar para o PRIMAVERA/ }));
    let dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Criar este colaborador no PRIMAVERA (Dasprent, Lda)?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(h.calls.some(c => c.startsWith('insert'))).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: /Importar para o PRIMAVERA/ }));
    dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Criar no PRIMAVERA' }));
    await waitFor(() =>
      expect(h.calls).toContain(
        'insert primavera_importacoes {"employee_id":"e1","company_id":"c1"}'
      )
    );
    expect(await screen.findByRole('status')).toHaveTextContent('A importar para o PRIMAVERA…');
  });

  it('último pedido em erro: a mensagem a vermelho por baixo do botão', async () => {
    h.last = { id: 4, estado: 'erro', mensagem: 'Falta preencher na ficha: NIF.', pedido_em: 'x' };
    renderIt();
    expect(await screen.findByRole('alert')).toHaveTextContent('Falta preencher na ficha: NIF.');
    expect(screen.getByRole('button', { name: /Importar para o PRIMAVERA/ })).toBeEnabled();
  });

  it('de pendente para concluido: toast com a mensagem tal como vem, relê a ficha, etiqueta verde', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.last = { id: 5, estado: 'pendente', mensagem: null, pedido_em: 'x' };
    const { onImported } = renderIt();
    await screen.findByRole('status');
    h.last = {
      id: 5,
      estado: 'concluido',
      mensagem:
        'Criado com o código 051. Reveja no PRIMAVERA o vencimento, a categoria, o contrato e o IRS.',
      pedido_em: 'x',
    };
    h.colab = {
      existe: true,
      primavera_code: '051',
      primavera_nome: 'X',
      primavera_company: 'DASP',
    };
    await vi.advanceTimersByTimeAsync(10_500);
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description:
            'Criado com o código 051. Reveja no PRIMAVERA o vencimento, a categoria, o contrato e o IRS.',
        })
      )
    );
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('PRIMAVERA ✓ 051')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('um pedido já concluído ao abrir a ficha não volta a dar o aviso', async () => {
    h.last = { id: 6, estado: 'concluido', mensagem: 'Já feito.', pedido_em: 'x' };
    const { onImported } = renderIt();
    await screen.findByRole('button', { name: /Importar para o PRIMAVERA/ });
    expect(h.toast).not.toHaveBeenCalled();
    expect(onImported).not.toHaveBeenCalled();
  });

  it('23505 traduzido; nunca altera nem apaga', async () => {
    h.insertError = { code: '23505', message: 'duplicate key' };
    renderIt();
    await userEvent.click(await screen.findByRole('button', { name: /Importar para o PRIMAVERA/ }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Criar no PRIMAVERA',
      })
    );
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          description: 'Já há um pedido a ser tratado para este colaborador.',
        })
      )
    );
    expect(h.calls.some(c => /UPDATE|DELETE/.test(c))).toBe(false);
  });
});
