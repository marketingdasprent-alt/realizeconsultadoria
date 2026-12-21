import React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface SystemDeleteButtonProps {
  name: string;
  disabled: boolean;
  onConfirm: () => void;
}

/** Apagar um sistema, com confirmação (os tickets dele ficam sem sistema). */
export const SystemDeleteButton: React.FC<SystemDeleteButtonProps> = ({
  name,
  disabled,
  onConfirm,
}) => (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button
        variant="ghost"
        size="icon"
        className="text-destructive hover:text-destructive"
        disabled={disabled}
        aria-label={`Apagar ${name}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Apagar o sistema «{name}»?</AlertDialogTitle>
        <AlertDialogDescription>
          Deixa de aparecer no novo pedido e os tickets que o tinham ficam sem sistema. Para manter
          esses tickets no filtro, desative-o em vez de o apagar.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancelar</AlertDialogCancel>
        <AlertDialogAction
          onClick={onConfirm}
          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
        >
          Apagar
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
