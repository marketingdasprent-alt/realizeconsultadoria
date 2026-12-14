import { supabase } from '@/integrations/supabase/client';
import type { FeedAttachment } from '../types';

const BUCKET = 'notice-images';
const cache = new Map<string, { url: string; expires: number }>();

/** URL temporário (1 h) de uma imagem de comunicado; só quem vê o comunicado a pode abrir. */
export const noticeImageUrl = async (path: string): Promise<string | null> => {
  const cached = cache.get(path);
  if (cached && cached.expires > Date.now()) return cached.url;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (data?.signedUrl) cache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60_000 });
  return data?.signedUrl ?? null;
};

/** As imagens do comunicado no formato da grelha do Feed. */
export const noticeImageFiles = (paths: string[]): FeedAttachment[] =>
  paths.map((path, index) => ({
    path,
    name: `Imagem ${index + 1} do comunicado`,
    size: 0,
    mime: 'image/*',
  }));
