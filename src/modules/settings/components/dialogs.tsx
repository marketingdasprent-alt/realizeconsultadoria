import React, { useId, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FIELD, SELECT } from '../lib/styles';
import { SettingsButton } from './controls';

interface FieldProps {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({ label, htmlFor, children, hint }) => (
  <div>
    <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] leading-5 text-rz-muted">
      {label}
    </label>
    {children}
    {hint && <p className="mt-1.5 text-[13px] leading-5 text-rz-muted">{hint}</p>}
  </div>
);

interface FormDialogProps {
  title: string;
  submitLabel: string;
  isPending: boolean;
  canSubmit: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
}

/** Janela pequena com um formulário. É montada só quando está aberta. */
export const FormDialog: React.FC<FormDialogProps> = ({
  title,
  submitLabel,
  isPending,
  canSubmit,
  onClose,
  onSubmit,
  children,
}) => (
  <Dialog open onOpenChange={open => !open && !isPending && onClose()}>
    <DialogContent
      aria-describedby={undefined}
      className="max-h-[90dvh] max-w-md gap-5 overflow-y-auto rounded-xl"
    >
      <DialogHeader>
        <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
      </DialogHeader>
      <form
        className="space-y-4 text-[15px]"
        onSubmit={event => {
          event.preventDefault();
          if (canSubmit && !isPending) onSubmit();
        }}
      >
        {children}
        <div className="flex justify-end gap-2 pt-2">
          <SettingsButton onClick={onClose} disabled={isPending}>
            Cancelar
          </SettingsButton>
          <SettingsButton type="submit" tone="primary" isPending={isPending} disabled={!canSubmit}>
            {submitLabel}
          </SettingsButton>
        </div>
      </form>
    </DialogContent>
  </Dialog>
);

interface NameDialogProps {
  title: string;
  submitLabel: string;
  initialName?: string;
  /** Com esta lista, pede também o departamento. */
  departments?: { id: string; name: string }[];
  initialDepartmentId?: string;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (name: string, departmentId: string) => void;
}

export const NameDialog: React.FC<NameDialogProps> = ({
  title,
  submitLabel,
  initialName = '',
  departments,
  initialDepartmentId = '',
  isPending,
  onClose,
  onSubmit,
}) => {
  const id = useId();
  const [name, setName] = useState(initialName);
  const [departmentId, setDepartmentId] = useState(initialDepartmentId);
  const clean = name.trim();
  return (
    <FormDialog
      title={title}
      submitLabel={submitLabel}
      isPending={isPending}
      canSubmit={!!clean && clean !== initialName && (!departments || !!departmentId)}
      onClose={onClose}
      onSubmit={() => onSubmit(clean, departmentId)}
    >
      <Field label="Nome" htmlFor={`${id}-name`}>
        <input
          id={`${id}-name`}
          value={name}
          onChange={event => setName(event.target.value)}
          className={FIELD}
          maxLength={120}
          autoFocus
        />
      </Field>
      {departments && (
        <Field label="Departamento" htmlFor={`${id}-department`}>
          <select
            id={`${id}-department`}
            value={departmentId}
            onChange={event => setDepartmentId(event.target.value)}
            className={SELECT}
          >
            <option value="">Escolher</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
      )}
    </FormDialog>
  );
};

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  isPending?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  title,
  description,
  confirmLabel,
  isPending,
  onClose,
  onConfirm,
}) => (
  <AlertDialog open onOpenChange={open => !open && !isPending && onClose()}>
    <AlertDialogContent className="max-w-md rounded-xl">
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-semibold">{title}</AlertDialogTitle>
        <AlertDialogDescription className="text-[15px] leading-6">
          {description}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending} className="h-9 rounded-lg">
          Cancelar
        </AlertDialogCancel>
        <AlertDialogAction
          disabled={isPending}
          className="h-9 rounded-lg bg-rz-primary text-white hover:bg-rz-primary/90"
          onClick={event => {
            event.preventDefault();
            onConfirm();
          }}
        >
          {confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
