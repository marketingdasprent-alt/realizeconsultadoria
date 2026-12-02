import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EmployeeRecordView } from '../components/employee/EmployeeRecordView';
import { useEmployeeRoutes } from '../hooks/useEmployeeRoutes';

/**
 * Ficha do colaborador na área de admin (`/admin/colaboradores/:id`; sem id, a criação).
 * O conteúdo está em `EmployeeRecordView`; aqui ficam só os caminhos e o `?tab=` e `?empresa=`.
 */
const EmployeeFormPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const routes = useEmployeeRoutes();
  const [params, setParams] = useSearchParams();

  return (
    <EmployeeRecordView
      key={id ?? 'novo'}
      employeeId={id}
      defaultCompanyId={params.get('empresa') ?? undefined}
      onBack={() => navigate(routes.list)}
      onCreated={newId => navigate(routes.record(newId))}
      tab={params.get('tab')}
      onTabChange={next =>
        setParams(
          previous => {
            const updated = new URLSearchParams(previous);
            if (next === 'perfil') updated.delete('tab');
            else updated.set('tab', next);
            return updated;
          },
          { replace: true }
        )
      }
    />
  );
};

export default EmployeeFormPage;
