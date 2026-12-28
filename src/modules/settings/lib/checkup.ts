import type { safetyCheckupView } from '@/lib/employee-home';

type Checkup = NonNullable<ReturnType<typeof safetyCheckupView>>;

/** Quanto falta para a consulta, só quando já está perto (60 dias) ou passou. */
export const checkupWhen = ({ daysLeft }: Pick<Checkup, 'daysLeft'>): string | null => {
  if (daysLeft > 60) return null;
  if (daysLeft < 0) return 'em atraso';
  if (daysLeft === 0) return 'hoje';
  return daysLeft === 1 ? 'amanhã' : `daqui a ${daysLeft} dias`;
};
