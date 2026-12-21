/** Um ticket de suporte como a fila o recebe (RPC support_desk_tickets). */
export interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  admin_notes: string | null;
  /** Quem responde ao ticket (0 ou 1 pessoa); atribuído pela BD ao responder ou por quem trata. */
  assignee_user_id?: string | null;
  assigned_at?: string | null;
  assigned_by?: string | null;
  /** null nos tickets de clientes da Realize Mail (vêm com requester_*). */
  employee_id: string | null;
  requester_user_id?: string | null;
  requester_name?: string | null;
  requester_email?: string | null;
  company_id: string;
  department_id: string | null;
  /** Sistema do problema (support_systems), nas equipas que têm sistemas. */
  system_id?: string | null;
  employees: {
    name: string;
    email: string;
    /** Conta de quem pediu, para a fotografia (falta nos clientes de fora). */
    user_id?: string | null;
  };
  companies: {
    name: string;
  };
}
