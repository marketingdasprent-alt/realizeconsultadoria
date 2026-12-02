import React, { useState } from 'react';
import { companyInitials } from '@/lib/companyName';
import { cn } from '@/lib/utils';
import { companyLogoService } from '@/modules/admin/services/companyLogoService';

const SIZES = {
  sm: 'h-8 w-8 rounded-[10px] text-[11px]',
  md: 'h-10 w-10 rounded-xl text-[13px]',
  lg: 'h-24 w-24 rounded-2xl text-[28px]',
} as const;

// Com logo, a caixa mantém a altura mas ajusta-se à proporção: um logo comprido ocupa a largura
// toda (até ao máximo) em vez de ficar encolhido dentro de um quadrado.
// `w-fit` impede que o alinhamento por omissão (stretch) de um contentor em coluna a estique.
const LOGO_BOX: Record<keyof typeof SIZES, string> = {
  sm: 'h-8 w-fit min-w-8 max-w-20 rounded-[10px]',
  md: 'h-10 w-fit min-w-10 max-w-28 rounded-xl',
  lg: 'h-24 w-fit min-w-24 max-w-60 rounded-2xl',
};

interface CompanyLogoProps {
  name: string;
  logoPath?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}

/**
 * A logo da empresa, ou as iniciais quando não há (ou não carrega). Fica sempre sobre fundo claro:
 * as logos costumam ter letras escuras e desapareciam no tema escuro.
 */
export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  name,
  logoPath,
  size = 'md',
  className,
}) => {
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const url = logoPath && logoPath !== failedPath ? companyLogoService.publicUrl(logoPath) : null;
  return url ? (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-rz-line',
        LOGO_BOX[size],
        className
      )}
      style={{ backgroundColor: '#fff' }}
    >
      <img
        src={url}
        alt=""
        loading={size === 'sm' ? 'lazy' : 'eager'}
        className={cn(
          'h-full w-auto max-w-full object-contain',
          // Os ficheiros já levam margem própria: nas caixas pequenas só uma folga mínima.
          size === 'lg' ? 'p-1' : 'p-0.5'
        )}
        onError={() => setFailedPath(logoPath ?? null)}
      />
    </span>
  ) : (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-rz-primary-soft font-bold text-rz-primary',
        SIZES[size],
        className
      )}
    >
      {companyInitials(name)}
    </span>
  );
};
