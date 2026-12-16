import React from 'react';
import { cn } from '@/lib/utils';

interface WorkspacePageProps {
  children: React.ReactNode;
  /** Largura máxima do conteúdo (as páginas antigas usam a coluna estreita). */
  width?: 'narrow' | 'wide' | 'full';
  className?: string;
  /**
   * A página enche a altura do painel (o conteúdo cresce até ao fundo em vez de a página
   * deslizar), como o Suporte. Só desliza se o ecrã for mais baixo que o mínimo do conteúdo.
   */
  fill?: boolean;
}

const WIDTHS = {
  narrow: 'max-w-3xl',
  wide: 'max-w-6xl',
  full: 'max-w-none',
};

/**
 * Página com deslocamento próprio dentro do painel central; deixa espaço para a
 * barra inferior no telemóvel.
 */
export const WorkspacePage: React.FC<WorkspacePageProps> = ({
  children,
  width = 'wide',
  className,
  fill = false,
}) => (
  <div className="rz-scroll h-full overflow-y-auto">
    <div
      className={cn(
        'rz-rise mx-auto w-full px-4 pb-32 pt-5 md:px-8 md:pb-10 md:pt-7',
        // md+: altura exata do painel, para a lista e a conversa deslizarem por dentro. No
        // telemóvel a página cresce com o conteúdo (e deixa o espaço da barra inferior).
        fill && 'flex min-h-full flex-col md:h-full md:pb-4 md:pt-5',
        WIDTHS[width],
        className
      )}
    >
      {children}
    </div>
  </div>
);
