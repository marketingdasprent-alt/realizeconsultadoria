import React, { useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Loader2, X } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { downloadFile } from '../../lib/downloadFile';
import { useFileUrl } from '../../hooks/useFileUrl';
import type { FeedAttachment } from '../../types';

interface ImageLightboxProps {
  images: FeedAttachment[];
  /** Imagem aberta (null = fechada). */
  index: number | null;
  onIndex: (index: number | null) => void;
  /** De onde vem o URL de cada imagem (por omissão, os ficheiros do Feed). */
  resolveUrl?: (path: string) => Promise<string | null>;
  /**
   * Deixa abrir a imagem noutro separador e copiá-la (botões, botão direito e toque longo). Sem
   * isto (Feed), a imagem fica protegida contra cópia.
   */
  allowCopy?: boolean;
}

const TOP_BUTTON =
  'inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-3.5 text-[13px] font-bold text-white backdrop-blur hover:bg-white/30 sm:px-4';

/** A imagem em PNG (o único formato que todos os navegadores aceitam na área de transferência). */
const toPngBlob = async (url: string): Promise<Blob> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('fetch');
  const blob = await response.blob();
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(png => (png ? resolve(png) : reject(new Error('png'))), 'image/png')
  );
};

const copyImage = async (url: string) => {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    toast({
      title: 'Este navegador não deixa copiar imagens',
      description: 'Use «Abrir» e copie a imagem no separador novo.',
      variant: 'destructive',
    });
    return;
  }
  try {
    // O Safari só deixa copiar no próprio clique: passa-se a promessa ao ClipboardItem.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPngBlob(url) })]);
    toast({ title: 'Imagem copiada' });
  } catch {
    toast({ title: 'Não foi possível copiar a imagem', variant: 'destructive' });
  }
};

const ARROW =
  'absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition-colors hover:bg-white/30';

/** Pré-carrega a vizinha para a passagem ser instantânea. */
const Preload: React.FC<{
  file?: FeedAttachment;
  resolveUrl?: (path: string) => Promise<string | null>;
}> = ({ file, resolveUrl }) => {
  useFileUrl(file?.path ?? '', resolveUrl);
  return null;
};

/** Galeria: a imagem em ecrã cheio, com setas, teclado (← → Esc) e contador. */
export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  images,
  index,
  onIndex,
  resolveUrl,
  allowCopy,
}) => {
  const open = index !== null;
  const current = open ? images[index] : undefined;
  const url = useFileUrl(current?.path ?? '', resolveUrl);
  const many = images.length > 1;

  useEffect(() => {
    if (index === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (!many) return;
      if (event.key === 'ArrowRight') onIndex((index + 1) % images.length);
      if (event.key === 'ArrowLeft') onIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, images.length, many, onIndex]);

  if (!open || !current) return null;
  return (
    <Dialog.Root open onOpenChange={next => !next && onIndex(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/90" />
        <Dialog.Content
          data-protected-image={allowCopy ? undefined : ''}
          className="fixed inset-0 z-[70] flex select-none items-center justify-center p-4 outline-none sm:p-12"
          onClick={event => event.target === event.currentTarget && onIndex(null)}
        >
          <Dialog.Title className="sr-only">{current.name}</Dialog.Title>
          <Dialog.Description className="sr-only">Galeria de imagens</Dialog.Description>
          {url ? (
            <img
              src={url}
              alt={current.name}
              draggable={!!allowCopy}
              className={
                allowCopy
                  ? 'max-h-full max-w-full select-auto rounded-lg object-contain'
                  : 'pointer-events-none max-h-full max-w-full rounded-lg object-contain [-webkit-touch-callout:none]'
              }
            />
          ) : (
            <Loader2 className="h-8 w-8 animate-spin text-white/70" />
          )}
          <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
            {url && allowCopy && (
              <>
                <button
                  type="button"
                  onClick={() => window.open(url, '_blank', 'noopener')}
                  className={TOP_BUTTON}
                  aria-label={`Abrir ${current.name} noutro separador`}
                >
                  <ExternalLink className="h-4 w-4" />
                  <span className="hidden sm:inline">Abrir</span>
                </button>
                <button
                  type="button"
                  onClick={() => void copyImage(url)}
                  className={TOP_BUTTON}
                  aria-label={`Copiar ${current.name}`}
                >
                  <Copy className="h-4 w-4" />
                  <span className="hidden sm:inline">Copiar</span>
                </button>
              </>
            )}
            {url && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await downloadFile(url, current.name);
                  if (!ok)
                    toast({ title: 'Não foi possível guardar a imagem', variant: 'destructive' });
                }}
                className={TOP_BUTTON}
                aria-label={`Guardar ${current.name}`}
              >
                <Download className="h-4 w-4" />
                <span className={allowCopy ? 'hidden sm:inline' : undefined}>Guardar</span>
              </button>
            )}
            <Dialog.Close
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/30"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          {many && (
            <>
              <button
                type="button"
                className={`${ARROW} left-3 sm:left-5`}
                onClick={() => onIndex((index - 1 + images.length) % images.length)}
                aria-label="Imagem anterior"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                className={`${ARROW} right-3 sm:right-5`}
                onClick={() => onIndex((index + 1) % images.length)}
                aria-label="Imagem seguinte"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold text-white backdrop-blur">
                {index + 1} / {images.length}
              </span>
              <Preload file={images[(index + 1) % images.length]} resolveUrl={resolveUrl} />
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
