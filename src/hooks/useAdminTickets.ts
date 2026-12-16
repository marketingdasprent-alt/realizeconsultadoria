import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { TablesUpdate } from '@/integrations/supabase/types';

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
  employees: {
    name: string;
    email: string;
    /** Conta de quem pediu, para a fotografia (a fila da equipa não a traz). */
    user_id?: string | null;
  };
  companies: {
    name: string;
  };
}

export const useAdminTickets = () => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadTickets = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('support_tickets')
        .select(
          `
          *,
          employees(name, email, user_id),
          companies(name)
        `
        )
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }
      // Clientes da Realize Mail não têm ficha: o nome e o email vêm do próprio ticket
      setTickets(
        ((data as unknown as SupportTicket[]) || []).map(ticket =>
          ticket.employees
            ? ticket
            : {
                ...ticket,
                employees: {
                  name: ticket.requester_name ?? 'Cliente',
                  email: ticket.requester_email ?? '',
                },
              }
        )
      );
    } catch (error) {
      console.error('Error loading tickets:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const sendStatusNotification = async (
    ticket: SupportTicket,
    newStatus: string,
    notes: string | null,
    notificationType: 'status_change' | 'notes_added'
  ) => {
    try {
      await supabase.functions.invoke('send-ticket-status-notification', {
        body: {
          ticketId: ticket.id,
          employeeEmail: ticket.employees.email,
          employeeName: ticket.employees.name,
          ticketSubject: ticket.subject,
          oldStatus: ticket.status,
          newStatus: newStatus,
          adminNotes: notes,
          notificationType,
        },
      });
      console.log('Status notification sent successfully');
    } catch (error) {
      console.error('Failed to send status notification:', error);
    }
  };

  const updateTicketStatus = async (ticketId: string, newStatus: string) => {
    const ticket = tickets.find(t => t.id === ticketId);
    const oldStatus = ticket?.status;

    const updateData: TablesUpdate<'support_tickets'> = {
      status: newStatus,
    };

    if (newStatus === 'resolved' || newStatus === 'closed') {
      updateData.resolved_at = new Date().toISOString();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) updateData.resolved_by = user.id;
    }

    const { error } = await supabase.from('support_tickets').update(updateData).eq('id', ticketId);

    if (error) throw error;

    if (ticket && oldStatus !== newStatus) {
      const { data: updatedTicket } = await supabase
        .from('support_tickets')
        .select('admin_notes')
        .eq('id', ticketId)
        .single();

      await sendStatusNotification(
        ticket,
        newStatus,
        updatedTicket?.admin_notes || null,
        'status_change'
      );
    }

    await loadTickets();
  };

  const saveAdminNotes = async (ticket: SupportTicket, notes: string) => {
    const { error } = await supabase
      .from('support_tickets')
      .update({ admin_notes: notes })
      .eq('id', ticket.id);

    if (error) throw error;

    await sendStatusNotification(ticket, ticket.status, notes, 'notes_added');

    await loadTickets();
  };

  return {
    tickets,
    isLoading,
    refetch: loadTickets,
    updateTicketStatus,
    saveAdminNotes,
  };
};
