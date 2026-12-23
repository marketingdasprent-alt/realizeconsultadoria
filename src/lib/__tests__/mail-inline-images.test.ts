// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  INLINE_IMAGE_COUNT,
  INLINE_IMAGE_MAX,
  INLINE_IMAGE_TOTAL_MAX,
  pickInlineImages,
} from '../../../supabase/functions/_shared/mail/html';

const KB = 1024;
const MB = 1024 * KB;
const image = (id: string, size: number) => ({ id, size });

describe('imagens dentro do email (Microsoft 365 e Gmail)', () => {
  it('a assinatura em GIF de 1,2 MB entra no email em vez de ficar como anexo', () => {
    const signature = image('imagem-1.gif', 1.2 * MB);
    expect(pickInlineImages([signature])).toEqual([signature]);
  });

  it('cada imagem vai até 2,5 MB; acima disso fica como anexo', () => {
    expect(INLINE_IMAGE_MAX).toBe(2.5 * MB);
    const big = image('grande', INLINE_IMAGE_MAX + 1);
    const limit = image('no-limite', INLINE_IMAGE_MAX);
    expect(pickInlineImages([big, limit])).toEqual([limit]);
  });

  it('no total vão até 4 MB: a que passaria o total fica de fora, as pequenas seguintes entram', () => {
    expect(INLINE_IMAGE_TOTAL_MAX).toBe(4 * MB);
    const first = image('a', 2 * MB);
    const second = image('b', 2 * MB);
    const third = image('c', 1 * MB);
    const logo = image('logo', 20 * KB);
    expect(pickInlineImages([first, second, third, logo])).toEqual([first, second]);
    expect(pickInlineImages([first, third, logo])).toEqual([first, third, logo]);
  });

  it('no máximo 10 imagens, pela ordem do email', () => {
    const logos = Array.from({ length: 12 }, (_, i) => image(`logo${i}`, 5 * KB));
    expect(pickInlineImages(logos)).toEqual(logos.slice(0, INLINE_IMAGE_COUNT));
  });

  it('sem tamanho conta como zero (como antes)', () => {
    const unknown = { id: 'sem-tamanho', size: undefined };
    expect(pickInlineImages([unknown])).toEqual([unknown]);
  });
});
