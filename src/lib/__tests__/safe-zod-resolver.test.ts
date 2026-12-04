import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { safeZodResolver } from '@/lib/safeZodResolver';

const schema = z.object({ a: z.string().min(2, 'A curto'), b: z.string().min(2, 'B curto') });
const run = (values: Record<string, string>) =>
  safeZodResolver<{ a: string; b: string }>(schema)(values as never, undefined, {
    fields: {},
    shouldUseNativeValidation: false,
  });

describe('safeZodResolver', () => {
  it('devolve os erros do zod 4 em vez de lançar (um ou vários)', async () => {
    await expect(run({ a: 'x', b: 'yy' })).resolves.toEqual({
      values: {},
      errors: { a: { type: 'too_small', message: 'A curto' } },
    });
    const { errors } = await run({ a: 'x', b: 'y' });
    expect(Object.keys(errors)).toEqual(['a', 'b']);
  });

  it('com dados válidos devolve os valores', async () => {
    await expect(run({ a: 'xx', b: 'yy' })).resolves.toEqual({
      values: { a: 'xx', b: 'yy' },
      errors: {},
    });
  });
});
