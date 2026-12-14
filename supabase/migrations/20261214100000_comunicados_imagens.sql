-- Imagens dos comunicados no Feed (pedido do Thiago, 14/12): o envio (broadcast-send) copia as
-- imagens anexadas para o bucket notice-images e guarda os caminhos em notifications.images.
-- Só as vê quem pode ver o comunicado (a política lê notifications com o RLS de quem pede).
-- Reversão: DROP POLICY "Comunicados: ver imagens" ON storage.objects; DELETE FROM storage.buckets WHERE id = 'notice-images'; ALTER TABLE public.notifications DROP COLUMN images;

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS images jsonb;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('notice-images', 'notice-images', false, 15728640,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Comunicados: ver imagens" ON storage.objects;
CREATE POLICY "Comunicados: ver imagens" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'notice-images'
    AND EXISTS (SELECT 1 FROM public.notifications n WHERE n.images ? storage.objects.name)
  );
