import React, { useState } from 'react';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { equipmentService } from '@/modules/admin/services/equipmentService';

export interface CreatedEquipmentCategory {
  id: string;
  name: string;
  icon: string | null;
}

interface NewEquipmentCategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingNames: string[];
  onCreated: (category: CreatedEquipmentCategory) => void;
}

const categoryNameSchema = z
  .string()
  .trim()
  .min(2, 'O nome precisa de pelo menos 2 letras')
  .max(40, 'O nome pode ter até 40 caracteres');

export const NewEquipmentCategoryDialog: React.FC<NewEquipmentCategoryDialogProps> = ({
  open,
  onOpenChange,
  existingNames,
  onCreated,
}) => {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (isSaving) return;
    if (!next) {
      setName('');
      setError(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const parsed = categoryNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Nome inválido');
      return;
    }
    const clean = parsed.data;
    const exists = existingNames.some(n => n.trim().toLowerCase() === clean.toLowerCase());
    if (exists) {
      setError('Já existe uma categoria com este nome');
      return;
    }

    setIsSaving(true);
    const { data, error: createError } = await equipmentService.createCategory(clean);
    setIsSaving(false);

    if (createError || !data) {
      // PostgrestError não é instância de Error: ler a mensagem do objeto.
      const msg = (createError as { message?: string } | null)?.message ?? 'Não foi possível criar';
      toast({ title: 'Erro ao criar categoria', description: msg, variant: 'destructive' });
      return;
    }

    toast({ title: `Categoria "${data.name}" criada` });
    onCreated(data as CreatedEquipmentCategory);
    setName('');
    setError(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Nova categoria</DialogTitle>
            <DialogDescription>Fica disponível para todos os equipamentos.</DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-4">
            <Label htmlFor="new_category_name">Nome</Label>
            <Input
              id="new_category_name"
              value={name}
              onChange={e => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex: Impressora"
              autoFocus
              aria-invalid={!!error}
              aria-describedby={error ? 'new_category_error' : undefined}
            />
            {error && (
              <p id="new_category_error" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
