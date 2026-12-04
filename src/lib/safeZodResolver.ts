import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import type { ZodType } from 'zod';

/**
 * Resolver do react-hook-form com `safeParse`. O `zodResolver` do @hookform/resolvers 3.x não
 * reconhece os erros do zod 4 (procura `error.errors`) e lança em vez de os devolver ao
 * formulário: os campos nunca ficavam marcados e o `onInvalid` não corria.
 */
export const safeZodResolver =
  <TValues extends FieldValues>(schema: ZodType): Resolver<TValues> =>
  async values => {
    const result = await schema.safeParseAsync(values);
    if (result.success) return { values: result.data as TValues, errors: {} };
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.');
      if (!errors[key]) errors[key] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: errors as FieldErrors<TValues> };
  };
