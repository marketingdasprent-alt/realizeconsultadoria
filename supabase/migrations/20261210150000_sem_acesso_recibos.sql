-- Contas sem acesso a salários (salary_access_blocked) também não veem os recibos de vencimento
-- dos outros (employee_documents, categoria recibo_vencimento). O próprio continua a ver os seus.
-- Reversão: DROP POLICY "Recibos: contas bloqueadas" ON public.employee_documents;

DROP POLICY IF EXISTS "Recibos: contas bloqueadas" ON public.employee_documents;
CREATE POLICY "Recibos: contas bloqueadas" ON public.employee_documents
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (category IS DISTINCT FROM 'recibo_vencimento'
         OR NOT (SELECT public.rz_salary_blocked())
         OR employee_id IN (SELECT e.id FROM public.employees e WHERE e.user_id = (SELECT auth.uid())))
  WITH CHECK (category IS DISTINCT FROM 'recibo_vencimento'
              OR NOT (SELECT public.rz_salary_blocked()));
