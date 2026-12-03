import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CatalogItem } from '../../services/catalogService';

interface MovePositionDialogProps {
  /** Função a mudar; null fecha a janela. */
  position: (CatalogItem & { departmentId?: string | null }) | null;
  departments: CatalogItem[];
  isPending: boolean;
  onClose: () => void;
  onConfirm: (departmentId: string) => Promise<void>;
}

/**
 * Mudar uma função de departamento, de propósito e com confirmação: antes era um seletor sempre
 * visível em cada função, fácil de mudar sem querer.
 */
export const MovePositionDialog: React.FC<MovePositionDialogProps> = ({
  position,
  departments,
  isPending,
  onClose,
  onConfirm,
}) => {
  const [target, setTarget] = useState('');

  useEffect(() => setTarget(''), [position?.id]);

  const options = departments.filter(d => d.id !== position?.departmentId);
  const current = departments.find(d => d.id === position?.departmentId)?.name;

  return (
    <Dialog open={!!position} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mudar de departamento</DialogTitle>
          <DialogDescription>
            {current
              ? `A função «${position?.name}» está em ${current}. As fichas de quem a tem não mudam de departamento.`
              : `Escolha o departamento da função «${position?.name}».`}
          </DialogDescription>
        </DialogHeader>
        <Select value={target} onValueChange={setTarget}>
          <SelectTrigger aria-label={`Novo departamento de ${position?.name ?? ''}`}>
            <SelectValue placeholder="Escolher departamento" />
          </SelectTrigger>
          <SelectContent>
            {options.map(department => (
              <SelectItem key={department.id} value={department.id}>
                {department.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full px-4 text-[13.5px] font-semibold ring-1 ring-rz-line"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!target || isPending}
            onClick={() => void onConfirm(target)}
            className="flex h-10 items-center gap-1.5 rounded-full bg-rz-primary px-4 text-[13.5px] font-bold text-white disabled:opacity-50"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Mudar
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
