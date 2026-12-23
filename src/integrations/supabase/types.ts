export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.4';
  };
  public: {
    Tables: {
      _backup_dup_absences_20260723: {
        Row: {
          absence_type: string | null;
          approved_at: string | null;
          approved_by: string | null;
          company_id: string | null;
          created_at: string | null;
          created_by_role: string | null;
          employee_id: string | null;
          end_date: string | null;
          id: string | null;
          notes: string | null;
          rejection_reason: string | null;
          start_date: string | null;
          status: string | null;
          training_mode: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          absence_type?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          company_id?: string | null;
          created_at?: string | null;
          created_by_role?: string | null;
          employee_id?: string | null;
          end_date?: string | null;
          id?: string | null;
          notes?: string | null;
          rejection_reason?: string | null;
          start_date?: string | null;
          status?: string | null;
          training_mode?: string | null;
          updated_at?: string | null;
        };
        Update: {
          absence_type?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          company_id?: string | null;
          created_at?: string | null;
          created_by_role?: string | null;
          employee_id?: string | null;
          end_date?: string | null;
          id?: string | null;
          notes?: string | null;
          rejection_reason?: string | null;
          start_date?: string | null;
          status?: string | null;
          training_mode?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      _backup_dup_periods_20260723: {
        Row: {
          absence_id: string | null;
          business_days: number | null;
          created_at: string | null;
          end_date: string | null;
          end_time: string | null;
          id: string | null;
          period_type: string | null;
          start_date: string | null;
          start_time: string | null;
          status: string | null;
        };
        ComputedFields: never;
        Insert: {
          absence_id?: string | null;
          business_days?: number | null;
          created_at?: string | null;
          end_date?: string | null;
          end_time?: string | null;
          id?: string | null;
          period_type?: string | null;
          start_date?: string | null;
          start_time?: string | null;
          status?: string | null;
        };
        Update: {
          absence_id?: string | null;
          business_days?: number | null;
          created_at?: string | null;
          end_date?: string | null;
          end_time?: string | null;
          id?: string | null;
          period_type?: string | null;
          start_date?: string | null;
          start_time?: string | null;
          status?: string | null;
        };
        Relationships: [];
      };
      absence_documents: {
        Row: {
          absence_id: string;
          created_at: string;
          file_name: string;
          file_path: string;
          file_size: number;
          id: string;
          mime_type: string;
          uploaded_by: string;
        };
        ComputedFields: never;
        Insert: {
          absence_id: string;
          created_at?: string;
          file_name: string;
          file_path: string;
          file_size: number;
          id?: string;
          mime_type: string;
          uploaded_by: string;
        };
        Update: {
          absence_id?: string;
          created_at?: string;
          file_name?: string;
          file_path?: string;
          file_size?: number;
          id?: string;
          mime_type?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'absence_documents_absence_id_fkey';
            columns: ['absence_id'];
            isOneToOne: false;
            referencedRelation: 'absences';
            referencedColumns: ['id'];
          },
        ];
      };
      absence_periods: {
        Row: {
          absence_id: string;
          business_days: number;
          created_at: string;
          end_date: string;
          end_time: string | null;
          id: string;
          period_type: string;
          start_date: string;
          start_time: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          absence_id: string;
          business_days?: number;
          created_at?: string;
          end_date: string;
          end_time?: string | null;
          id?: string;
          period_type?: string;
          start_date: string;
          start_time?: string | null;
          status?: string;
        };
        Update: {
          absence_id?: string;
          business_days?: number;
          created_at?: string;
          end_date?: string;
          end_time?: string | null;
          id?: string;
          period_type?: string;
          start_date?: string;
          start_time?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'absence_periods_absence_id_fkey';
            columns: ['absence_id'];
            isOneToOne: false;
            referencedRelation: 'absences';
            referencedColumns: ['id'];
          },
        ];
      };
      absences: {
        Row: {
          absence_type: string;
          approved_at: string | null;
          approved_by: string | null;
          company_id: string;
          created_at: string;
          created_by_role: string | null;
          employee_id: string;
          end_date: string;
          id: string;
          notes: string | null;
          rejection_reason: string | null;
          start_date: string;
          status: string;
          training_mode: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          absence_type: string;
          approved_at?: string | null;
          approved_by?: string | null;
          company_id: string;
          created_at?: string;
          created_by_role?: string | null;
          employee_id: string;
          end_date: string;
          id?: string;
          notes?: string | null;
          rejection_reason?: string | null;
          start_date: string;
          status?: string;
          training_mode?: string | null;
          updated_at?: string;
        };
        Update: {
          absence_type?: string;
          approved_at?: string | null;
          approved_by?: string | null;
          company_id?: string;
          created_at?: string;
          created_by_role?: string | null;
          employee_id?: string;
          end_date?: string;
          id?: string;
          notes?: string | null;
          rejection_reason?: string | null;
          start_date?: string;
          status?: string;
          training_mode?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'absences_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'absences_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      access_categories: {
        Row: {
          created_at: string;
          icon: string | null;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          icon?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          icon?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      accesses: {
        Row: {
          category_id: string | null;
          company_id: string | null;
          created_at: string;
          employee_id: string | null;
          id: string;
          notes: string | null;
          password: string;
          password_encrypted: string | null;
          title: string;
          updated_at: string;
          url: string | null;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          company_id?: string | null;
          created_at?: string;
          employee_id?: string | null;
          id?: string;
          notes?: string | null;
          password: string;
          password_encrypted?: string | null;
          title: string;
          updated_at?: string;
          url?: string | null;
          username: string;
        };
        Update: {
          category_id?: string | null;
          company_id?: string | null;
          created_at?: string;
          employee_id?: string | null;
          id?: string;
          notes?: string | null;
          password?: string;
          password_encrypted?: string | null;
          title?: string;
          updated_at?: string;
          url?: string | null;
          username?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'accesses_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'access_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'accesses_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'accesses_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_group_companies: {
        Row: {
          company_id: string;
          created_at: string;
          group_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          group_id: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          group_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_group_companies_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admin_group_companies_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'admin_groups';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_group_company_groups: {
        Row: {
          company_group_id: string;
          created_at: string;
          group_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_group_id: string;
          created_at?: string;
          group_id: string;
        };
        Update: {
          company_group_id?: string;
          created_at?: string;
          group_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_group_company_groups_company_group_id_fkey';
            columns: ['company_group_id'];
            isOneToOne: false;
            referencedRelation: 'company_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admin_group_company_groups_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'admin_groups';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_group_members: {
        Row: {
          created_at: string;
          group_id: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          id?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_group_members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'admin_groups';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_group_permissions: {
        Row: {
          can_edit: boolean;
          can_execute: boolean;
          can_view: boolean;
          created_at: string;
          group_id: string;
          id: string;
          module_key: string;
          scope: string;
          topic_key: string | null;
        };
        ComputedFields: never;
        Insert: {
          can_edit?: boolean;
          can_execute?: boolean;
          can_view?: boolean;
          created_at?: string;
          group_id: string;
          id?: string;
          module_key: string;
          scope?: string;
          topic_key?: string | null;
        };
        Update: {
          can_edit?: boolean;
          can_execute?: boolean;
          can_view?: boolean;
          created_at?: string;
          group_id?: string;
          id?: string;
          module_key?: string;
          scope?: string;
          topic_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_group_permissions_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'admin_groups';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_group_support_departments: {
        Row: {
          created_at: string;
          department_id: string;
          group_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          department_id: string;
          group_id: string;
          id?: string;
        };
        Update: {
          created_at?: string;
          department_id?: string;
          group_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_group_support_departments_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'admin_group_support_departments_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'admin_groups';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_groups: {
        Row: {
          admin_scope: string;
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          is_super_admin: boolean;
          job_position_id: string | null;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_scope?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          is_super_admin?: boolean;
          job_position_id?: string | null;
          name: string;
          updated_at?: string;
        };
        Update: {
          admin_scope?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          is_super_admin?: boolean;
          job_position_id?: string | null;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_groups_job_position_id_fkey';
            columns: ['job_position_id'];
            isOneToOne: false;
            referencedRelation: 'job_positions';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_notification_preferences: {
        Row: {
          created_at: string;
          id: string;
          notify_absences: boolean;
          notify_support_tickets: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          notify_absences?: boolean;
          notify_support_tickets?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          notify_absences?: boolean;
          notify_support_tickets?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ai_conversations: {
        Row: {
          archived_at: string | null;
          company_id: string | null;
          created_at: string;
          id: string;
          last_message_at: string | null;
          model: string;
          summary: string | null;
          summary_updated_at: string | null;
          system_prompt: string | null;
          title: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          company_id?: string | null;
          created_at?: string;
          id?: string;
          last_message_at?: string | null;
          model?: string;
          summary?: string | null;
          summary_updated_at?: string | null;
          system_prompt?: string | null;
          title?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived_at?: string | null;
          company_id?: string | null;
          created_at?: string;
          id?: string;
          last_message_at?: string | null;
          model?: string;
          summary?: string | null;
          summary_updated_at?: string | null;
          system_prompt?: string | null;
          title?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ai_conversations_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      ai_messages: {
        Row: {
          completion_tokens: number | null;
          content: string;
          conversation_id: string;
          created_at: string;
          id: string;
          latency_ms: number | null;
          metadata: NonNullable<Json>;
          model: string | null;
          prompt_tokens: number | null;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          completion_tokens?: number | null;
          content: string;
          conversation_id: string;
          created_at?: string;
          id?: string;
          latency_ms?: number | null;
          metadata?: NonNullable<Json>;
          model?: string | null;
          prompt_tokens?: number | null;
          role: string;
        };
        Update: {
          completion_tokens?: number | null;
          content?: string;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          latency_ms?: number | null;
          metadata?: NonNullable<Json>;
          model?: string | null;
          prompt_tokens?: number | null;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ai_messages_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'ai_conversations';
            referencedColumns: ['id'];
          },
        ];
      };
      ai_preferences: {
        Row: {
          daily_digest: boolean;
          last_digest_on: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          daily_digest?: boolean;
          last_digest_on?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          daily_digest?: boolean;
          last_digest_on?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ai_reminders: {
        Row: {
          created_at: string;
          id: string;
          notified_at: string | null;
          remind_at: string;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          notified_at?: string | null;
          remind_at: string;
          text: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          notified_at?: string | null;
          remind_at?: string;
          text?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ai_requests: {
        Row: {
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      appreciation_reactions: {
        Row: {
          appreciation_id: string;
          created_at: string;
          emoji: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          appreciation_id: string;
          created_at?: string;
          emoji: string;
          user_id: string;
        };
        Update: {
          appreciation_id?: string;
          created_at?: string;
          emoji?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'appreciation_reactions_appreciation_id_fkey';
            columns: ['appreciation_id'];
            isOneToOne: false;
            referencedRelation: 'appreciations';
            referencedColumns: ['id'];
          },
        ];
      };
      appreciations: {
        Row: {
          company_id: string;
          created_at: string;
          id: string;
          is_public: boolean;
          kind: string;
          message: string | null;
          recipient_id: string;
          sender_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          id?: string;
          is_public?: boolean;
          kind: string;
          message?: string | null;
          recipient_id: string;
          sender_id?: string | null;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          id?: string;
          is_public?: boolean;
          kind?: string;
          message?: string | null;
          recipient_id?: string;
          sender_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'appreciations_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      assignment_items: {
        Row: {
          assignment_id: string;
          created_at: string;
          equipment_id: string;
          has_bag: boolean;
          has_case: boolean;
          has_charger: boolean;
          has_keyboard: boolean;
          has_mouse: boolean;
          has_mouse_pad: boolean;
          has_pen: boolean;
          has_screen_protector: boolean;
          id: string;
          phone_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          assignment_id: string;
          created_at?: string;
          equipment_id: string;
          has_bag?: boolean;
          has_case?: boolean;
          has_charger?: boolean;
          has_keyboard?: boolean;
          has_mouse?: boolean;
          has_mouse_pad?: boolean;
          has_pen?: boolean;
          has_screen_protector?: boolean;
          id?: string;
          phone_id?: string | null;
        };
        Update: {
          assignment_id?: string;
          created_at?: string;
          equipment_id?: string;
          has_bag?: boolean;
          has_case?: boolean;
          has_charger?: boolean;
          has_keyboard?: boolean;
          has_mouse?: boolean;
          has_mouse_pad?: boolean;
          has_pen?: boolean;
          has_screen_protector?: boolean;
          id?: string;
          phone_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'assignment_items_assignment_id_fkey';
            columns: ['assignment_id'];
            isOneToOne: false;
            referencedRelation: 'assignments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignment_items_equipment_id_fkey';
            columns: ['equipment_id'];
            isOneToOne: false;
            referencedRelation: 'equipments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignment_items_phone_id_fkey';
            columns: ['phone_id'];
            isOneToOne: false;
            referencedRelation: 'phones';
            referencedColumns: ['id'];
          },
        ];
      };
      assignments: {
        Row: {
          assigned_date: string;
          company_id: string;
          created_at: string;
          employee_id: string;
          id: string;
          keys_count: number | null;
          keys_locations: string[] | null;
          return_date: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_date?: string;
          company_id: string;
          created_at?: string;
          employee_id: string;
          id?: string;
          keys_count?: number | null;
          keys_locations?: string[] | null;
          return_date?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          assigned_date?: string;
          company_id?: string;
          created_at?: string;
          employee_id?: string;
          id?: string;
          keys_count?: number | null;
          keys_locations?: string[] | null;
          return_date?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'assignments_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'assignments_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      calendar_attendee_history: {
        Row: {
          action: string;
          changed_at: string;
          changed_by: string | null;
          event_id: string;
          event_owner_id: string | null;
          event_title: string | null;
          id: number;
          new_response: string | null;
          old_response: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          changed_at?: string;
          changed_by?: string | null;
          event_id: string;
          event_owner_id?: string | null;
          event_title?: string | null;
          id?: number;
          new_response?: string | null;
          old_response?: string | null;
          user_id: string;
        };
        Update: {
          action?: string;
          changed_at?: string;
          changed_by?: string | null;
          event_id?: string;
          event_owner_id?: string | null;
          event_title?: string | null;
          id?: number;
          new_response?: string | null;
          old_response?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      calendar_event_attendees: {
        Row: {
          event_id: string;
          response: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          event_id: string;
          response?: string;
          user_id: string;
        };
        Update: {
          event_id?: string;
          response?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'calendar_event_attendees_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id'];
          },
        ];
      };
      calendar_events: {
        Row: {
          all_day: boolean;
          color: string;
          company_id: string;
          created_at: string;
          description: string | null;
          ends_at: string;
          id: string;
          location: string | null;
          meeting_url: string | null;
          owner_id: string;
          recurrence: string | null;
          recurrence_until: string | null;
          reminder_minutes: number | null;
          starts_at: string;
          task_id: string | null;
          title: string;
          updated_at: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          color?: string;
          company_id: string;
          created_at?: string;
          description?: string | null;
          ends_at: string;
          id?: string;
          location?: string | null;
          meeting_url?: string | null;
          owner_id: string;
          recurrence?: string | null;
          recurrence_until?: string | null;
          reminder_minutes?: number | null;
          starts_at: string;
          task_id?: string | null;
          title: string;
          updated_at?: string;
          visibility?: string;
        };
        Update: {
          all_day?: boolean;
          color?: string;
          company_id?: string;
          created_at?: string;
          description?: string | null;
          ends_at?: string;
          id?: string;
          location?: string | null;
          meeting_url?: string | null;
          owner_id?: string;
          recurrence?: string | null;
          recurrence_until?: string | null;
          reminder_minutes?: number | null;
          starts_at?: string;
          task_id?: string | null;
          title?: string;
          updated_at?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'calendar_events_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendar_events_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      calendar_reminders_sent: {
        Row: {
          event_id: string;
          occurrence_start: string;
        };
        ComputedFields: never;
        Insert: {
          event_id: string;
          occurrence_start: string;
        };
        Update: {
          event_id?: string;
          occurrence_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'calendar_reminders_sent_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'calendar_events';
            referencedColumns: ['id'];
          },
        ];
      };
      capability_catalog: {
        Row: {
          capability: string;
          description: string;
          grantable: boolean;
          kind: string;
          min_role: string;
          module: string;
          sensitive: boolean;
        };
        ComputedFields: never;
        Insert: {
          capability: string;
          description: string;
          grantable?: boolean;
          kind: string;
          min_role: string;
          module: string;
          sensitive?: boolean;
        };
        Update: {
          capability?: string;
          description?: string;
          grantable?: boolean;
          kind?: string;
          min_role?: string;
          module?: string;
          sensitive?: boolean;
        };
        Relationships: [];
      };
      chat_conversations: {
        Row: {
          avatar_path: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          direct_key: string | null;
          id: string;
          is_default: boolean;
          kind: string;
          last_message_at: string | null;
          last_message_id: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          direct_key?: string | null;
          id?: string;
          is_default?: boolean;
          kind: string;
          last_message_at?: string | null;
          last_message_id?: string | null;
          title?: string | null;
        };
        Update: {
          avatar_path?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          direct_key?: string | null;
          id?: string;
          is_default?: boolean;
          kind?: string;
          last_message_at?: string | null;
          last_message_id?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_conversations_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_conversations_last_message_fk';
            columns: ['last_message_id'];
            isOneToOne: false;
            referencedRelation: 'chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_member_settings: {
        Row: {
          conversation_id: string;
          is_archived: boolean;
          is_muted: boolean;
          is_pinned: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          is_archived?: boolean;
          is_muted?: boolean;
          is_pinned?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          is_archived?: boolean;
          is_muted?: boolean;
          is_pinned?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_member_settings_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'chat_conversations';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_members: {
        Row: {
          conversation_id: string;
          joined_at: string;
          last_read_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          joined_at?: string;
          last_read_at?: string;
          role?: string;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          joined_at?: string;
          last_read_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_members_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'chat_conversations';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_message_transcripts: {
        Row: {
          created_at: string;
          message_id: string;
          model: string | null;
          requested_by: string | null;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          message_id: string;
          model?: string | null;
          requested_by?: string | null;
          text: string;
        };
        Update: {
          created_at?: string;
          message_id?: string;
          model?: string | null;
          requested_by?: string | null;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_message_transcripts_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: true;
            referencedRelation: 'chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_messages: {
        Row: {
          attachment_mime: string | null;
          attachment_name: string | null;
          attachment_path: string | null;
          attachment_size: number | null;
          body: string | null;
          conversation_id: string;
          created_at: string;
          deleted_at: string | null;
          duration_sec: number | null;
          edited_at: string | null;
          id: string;
          kind: string;
          mentions: string[];
          reply_to_id: string | null;
          sender_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attachment_mime?: string | null;
          attachment_name?: string | null;
          attachment_path?: string | null;
          attachment_size?: number | null;
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          deleted_at?: string | null;
          duration_sec?: number | null;
          edited_at?: string | null;
          id?: string;
          kind?: string;
          mentions?: string[];
          reply_to_id?: string | null;
          sender_id?: string | null;
        };
        Update: {
          attachment_mime?: string | null;
          attachment_name?: string | null;
          attachment_path?: string | null;
          attachment_size?: number | null;
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          duration_sec?: number | null;
          edited_at?: string | null;
          id?: string;
          kind?: string;
          mentions?: string[];
          reply_to_id?: string | null;
          sender_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_messages_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'chat_conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_messages_reply_to_id_fkey';
            columns: ['reply_to_id'];
            isOneToOne: false;
            referencedRelation: 'chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      chat_reactions: {
        Row: {
          conversation_id: string;
          created_at: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          emoji: string;
          message_id: string;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          emoji?: string;
          message_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chat_reactions_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'chat_conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chat_reactions_message_id_fkey';
            columns: ['message_id'];
            isOneToOne: false;
            referencedRelation: 'chat_messages';
            referencedColumns: ['id'];
          },
        ];
      };
      companies: {
        Row: {
          address: string | null;
          city: string | null;
          country: string | null;
          created_at: string;
          domain: string | null;
          email: string;
          id: string;
          is_active: boolean;
          logo_path: string | null;
          name: string;
          nif: string;
          notes: string | null;
          phone: string | null;
          plan: string | null;
          postal_code: string | null;
          primavera_company: string | null;
          registered_at: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          domain?: string | null;
          email: string;
          id?: string;
          is_active?: boolean;
          logo_path?: string | null;
          name: string;
          nif: string;
          notes?: string | null;
          phone?: string | null;
          plan?: string | null;
          postal_code?: string | null;
          primavera_company?: string | null;
          registered_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          domain?: string | null;
          email?: string;
          id?: string;
          is_active?: boolean;
          logo_path?: string | null;
          name?: string;
          nif?: string;
          notes?: string | null;
          phone?: string | null;
          plan?: string | null;
          postal_code?: string | null;
          primavera_company?: string | null;
          registered_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'companies_primavera_company_fkey';
            columns: ['primavera_company'];
            isOneToOne: false;
            referencedRelation: 'primavera_companies';
            referencedColumns: ['code'];
          },
        ];
      };
      company_group_members: {
        Row: {
          company_id: string;
          group_id: string;
          joined_at: string;
          left_at: string | null;
          origin: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          group_id: string;
          joined_at?: string;
          left_at?: string | null;
          origin?: string;
          status?: string;
        };
        Update: {
          company_id?: string;
          group_id?: string;
          joined_at?: string;
          left_at?: string | null;
          origin?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_group_members_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'company_group_members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'company_groups';
            referencedColumns: ['id'];
          },
        ];
      };
      company_groups: {
        Row: {
          created_at: string;
          created_by_company_id: string | null;
          default_capabilities: string[];
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by_company_id?: string | null;
          default_capabilities?: string[];
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          created_by_company_id?: string | null;
          default_capabilities?: string[];
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_groups_created_by_company_id_fkey';
            columns: ['created_by_company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      company_join_requests: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decision_note: string | null;
          expires_at: string;
          id: string;
          proposed: NonNullable<Json>;
          requested_by: string;
          requester_company_id: string;
          status: string;
          target_company_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_note?: string | null;
          expires_at?: string;
          id?: string;
          proposed?: NonNullable<Json>;
          requested_by: string;
          requester_company_id: string;
          status?: string;
          target_company_id: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_note?: string | null;
          expires_at?: string;
          id?: string;
          proposed?: NonNullable<Json>;
          requested_by?: string;
          requester_company_id?: string;
          status?: string;
          target_company_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_join_requests_requester_company_id_fkey';
            columns: ['requester_company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'company_join_requests_target_company_id_fkey';
            columns: ['target_company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      company_memberships: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          employee_id: string | null;
          id: string;
          origin: string;
          removed_at: string | null;
          role: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          employee_id?: string | null;
          id?: string;
          origin: string;
          removed_at?: string | null;
          role: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          employee_id?: string | null;
          id?: string;
          origin?: string;
          removed_at?: string | null;
          role?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_memberships_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'company_memberships_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      company_share_codes: {
        Row: {
          company_id: string;
          rotated_at: string;
          share_code: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          rotated_at?: string;
          share_code: string;
        };
        Update: {
          company_id?: string;
          rotated_at?: string;
          share_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_share_codes_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: true;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      company_shares: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          capability: string;
          created_at: string;
          grantee_company_id: string;
          id: string;
          legacy_confirmed_at: string | null;
          legacy_due_at: string | null;
          origin: string;
          owner_company_id: string;
          request_id: string | null;
          revoke_reason: string | null;
          revoked_at: string | null;
          revoked_by: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          capability: string;
          created_at?: string;
          grantee_company_id: string;
          id?: string;
          legacy_confirmed_at?: string | null;
          legacy_due_at?: string | null;
          origin?: string;
          owner_company_id: string;
          request_id?: string | null;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          revoked_by?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          capability?: string;
          created_at?: string;
          grantee_company_id?: string;
          id?: string;
          legacy_confirmed_at?: string | null;
          legacy_due_at?: string | null;
          origin?: string;
          owner_company_id?: string;
          request_id?: string | null;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          revoked_by?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_shares_capability_fkey';
            columns: ['capability'];
            isOneToOne: false;
            referencedRelation: 'capability_catalog';
            referencedColumns: ['capability'];
          },
          {
            foreignKeyName: 'company_shares_grantee_company_id_fkey';
            columns: ['grantee_company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'company_shares_owner_company_id_fkey';
            columns: ['owner_company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'company_shares_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: false;
            referencedRelation: 'company_join_requests';
            referencedColumns: ['id'];
          },
        ];
      };
      cross_company_audit: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      cross_company_audit_202611: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      cross_company_audit_202612: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      cross_company_audit_202701: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      cross_company_audit_202702: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      cross_company_audit_202703: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      cross_company_audit_default: {
        Row: {
          action: string;
          actor_company_id: string | null;
          actor_user_id: string | null;
          at: string;
          capability: string | null;
          id: number;
          ip: unknown;
          owner_company_id: string | null;
          request_id: string | null;
          resource_id: string | null;
          resource_type: string | null;
          share_id: string | null;
          support_grant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Update: {
          action?: string;
          actor_company_id?: string | null;
          actor_user_id?: string | null;
          at?: string;
          capability?: string | null;
          id?: number;
          ip?: unknown;
          owner_company_id?: string | null;
          request_id?: string | null;
          resource_id?: string | null;
          resource_type?: string | null;
          share_id?: string | null;
          support_grant_id?: string | null;
        };
        Relationships: [];
      };
      departments: {
        Row: {
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      employee_attachments: {
        Row: {
          created_at: string;
          description: string | null;
          employee_id: string;
          file_name: string;
          file_path: string;
          file_size: number;
          id: string;
          mime_type: string;
          source: string;
          uploaded_by: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          employee_id: string;
          file_name: string;
          file_path: string;
          file_size: number;
          id?: string;
          mime_type: string;
          source?: string;
          uploaded_by: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          employee_id?: string;
          file_name?: string;
          file_path?: string;
          file_size?: number;
          id?: string;
          mime_type?: string;
          source?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_attachments_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      employee_department_emails: {
        Row: {
          access_id: string;
          created_at: string;
          employee_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          access_id: string;
          created_at?: string;
          employee_id: string;
          id?: string;
        };
        Update: {
          access_id?: string;
          created_at?: string;
          employee_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_department_emails_access_id_fkey';
            columns: ['access_id'];
            isOneToOne: false;
            referencedRelation: 'accesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employee_department_emails_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      employee_documents: {
        Row: {
          category: string | null;
          created_at: string;
          description: string | null;
          document_number: string | null;
          employee_id: string;
          expiry_date: string | null;
          file_name: string;
          file_path: string;
          file_size: number;
          id: string;
          is_current: boolean;
          issue_date: string | null;
          mime_type: string;
          period_month: string | null;
          replaces_document_id: string | null;
          review_notes: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          uploaded_by: string;
          uploaded_by_name: string | null;
          uploaded_by_role: string | null;
        };
        ComputedFields: never;
        Insert: {
          category?: string | null;
          created_at?: string;
          description?: string | null;
          document_number?: string | null;
          employee_id: string;
          expiry_date?: string | null;
          file_name: string;
          file_path: string;
          file_size: number;
          id?: string;
          is_current?: boolean;
          issue_date?: string | null;
          mime_type: string;
          period_month?: string | null;
          replaces_document_id?: string | null;
          review_notes?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          uploaded_by: string;
          uploaded_by_name?: string | null;
          uploaded_by_role?: string | null;
        };
        Update: {
          category?: string | null;
          created_at?: string;
          description?: string | null;
          document_number?: string | null;
          employee_id?: string;
          expiry_date?: string | null;
          file_name?: string;
          file_path?: string;
          file_size?: number;
          id?: string;
          is_current?: boolean;
          issue_date?: string | null;
          mime_type?: string;
          period_month?: string | null;
          replaces_document_id?: string | null;
          review_notes?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          uploaded_by?: string;
          uploaded_by_name?: string | null;
          uploaded_by_role?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_documents_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      employee_extra_positions: {
        Row: {
          created_at: string;
          created_by: string | null;
          employee_id: string;
          position_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          employee_id: string;
          position_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          employee_id?: string;
          position_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_extra_positions_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employee_extra_positions_position_id_fkey';
            columns: ['position_id'];
            isOneToOne: false;
            referencedRelation: 'job_positions';
            referencedColumns: ['id'];
          },
        ];
      };
      employee_monthly_finances: {
        Row: {
          created_at: string;
          discount_items: NonNullable<Json>;
          employee_id: string;
          id: string;
          km_extras: number;
          month: number;
          notes: string | null;
          taxa_km: number;
          updated_at: string;
          valor_cartao_da: number;
          valor_descontado: number;
          valor_recebido: number;
          valor_subsidio_alimentacao: number;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          discount_items?: NonNullable<Json>;
          employee_id: string;
          id?: string;
          km_extras?: number;
          month: number;
          notes?: string | null;
          taxa_km?: number;
          updated_at?: string;
          valor_cartao_da?: number;
          valor_descontado?: number;
          valor_recebido?: number;
          valor_subsidio_alimentacao?: number;
          year: number;
        };
        Update: {
          created_at?: string;
          discount_items?: NonNullable<Json>;
          employee_id?: string;
          id?: string;
          km_extras?: number;
          month?: number;
          notes?: string | null;
          taxa_km?: number;
          updated_at?: string;
          valor_cartao_da?: number;
          valor_descontado?: number;
          valor_recebido?: number;
          valor_subsidio_alimentacao?: number;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_monthly_finances_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      employee_vacation_balances: {
        Row: {
          created_at: string;
          employee_id: string;
          id: string;
          self_schedulable_days: number | null;
          total_days: number;
          updated_at: string;
          used_days: number;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          employee_id: string;
          id?: string;
          self_schedulable_days?: number | null;
          total_days?: number;
          updated_at?: string;
          used_days?: number;
          year: number;
        };
        Update: {
          created_at?: string;
          employee_id?: string;
          id?: string;
          self_schedulable_days?: number | null;
          total_days?: number;
          updated_at?: string;
          used_days?: number;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'employee_vacation_balances_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      employees: {
        Row: {
          address: string | null;
          admin_user_id: string | null;
          birth_date: string | null;
          cartao_da: string | null;
          cartao_refeicao: string | null;
          city: string | null;
          company_id: string;
          contract_daily_hours: number;
          contract_weekday_hours: number[] | null;
          created_at: string;
          department: string | null;
          document_number: string | null;
          email: string;
          hire_date: string | null;
          iban: string | null;
          id: string;
          is_active: boolean;
          manager_id: string | null;
          name: string;
          nationality: string | null;
          nif: string | null;
          niss: string | null;
          notes: string | null;
          phone: string | null;
          position: string | null;
          postal_code: string | null;
          primavera_code: string | null;
          primavera_company: string | null;
          safety_checkup_date: string | null;
          safety_checkup_renewal_months: number | null;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          admin_user_id?: string | null;
          birth_date?: string | null;
          cartao_da?: string | null;
          cartao_refeicao?: string | null;
          city?: string | null;
          company_id: string;
          contract_daily_hours?: number;
          contract_weekday_hours?: number[] | null;
          created_at?: string;
          department?: string | null;
          document_number?: string | null;
          email: string;
          hire_date?: string | null;
          iban?: string | null;
          id?: string;
          is_active?: boolean;
          manager_id?: string | null;
          name: string;
          nationality?: string | null;
          nif?: string | null;
          niss?: string | null;
          notes?: string | null;
          phone?: string | null;
          position?: string | null;
          postal_code?: string | null;
          primavera_code?: string | null;
          primavera_company?: string | null;
          safety_checkup_date?: string | null;
          safety_checkup_renewal_months?: number | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          address?: string | null;
          admin_user_id?: string | null;
          birth_date?: string | null;
          cartao_da?: string | null;
          cartao_refeicao?: string | null;
          city?: string | null;
          company_id?: string;
          contract_daily_hours?: number;
          contract_weekday_hours?: number[] | null;
          created_at?: string;
          department?: string | null;
          document_number?: string | null;
          email?: string;
          hire_date?: string | null;
          iban?: string | null;
          id?: string;
          is_active?: boolean;
          manager_id?: string | null;
          name?: string;
          nationality?: string | null;
          nif?: string | null;
          niss?: string | null;
          notes?: string | null;
          phone?: string | null;
          position?: string | null;
          postal_code?: string | null;
          primavera_code?: string | null;
          primavera_company?: string | null;
          safety_checkup_date?: string | null;
          safety_checkup_renewal_months?: number | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'employees_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employees_manager_id_fkey';
            columns: ['manager_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'employees_primavera_company_fkey';
            columns: ['primavera_company'];
            isOneToOne: false;
            referencedRelation: 'primavera_companies';
            referencedColumns: ['code'];
          },
        ];
      };
      equipment_categories: {
        Row: {
          created_at: string | null;
          icon: string | null;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          icon?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string | null;
          icon?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      equipments: {
        Row: {
          brand: string;
          category_id: string | null;
          color: string | null;
          company_id: string;
          created_at: string | null;
          employee_id: string | null;
          equipment_number: number;
          id: string;
          invoice_url: string | null;
          model: string | null;
          notes: string | null;
          pass_year: string | null;
          serial_number: string | null;
          status: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          brand: string;
          category_id?: string | null;
          color?: string | null;
          company_id: string;
          created_at?: string | null;
          employee_id?: string | null;
          equipment_number?: number;
          id?: string;
          invoice_url?: string | null;
          model?: string | null;
          notes?: string | null;
          pass_year?: string | null;
          serial_number?: string | null;
          status?: string;
          updated_at?: string | null;
        };
        Update: {
          brand?: string;
          category_id?: string | null;
          color?: string | null;
          company_id?: string;
          created_at?: string | null;
          employee_id?: string | null;
          equipment_number?: number;
          id?: string;
          invoice_url?: string | null;
          model?: string | null;
          notes?: string | null;
          pass_year?: string | null;
          serial_number?: string | null;
          status?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'equipments_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'equipment_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'equipments_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'equipments_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      feed_comments: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          deleted_at: string | null;
          id: string;
          mentions: string[];
          parent_id: string | null;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          mentions?: string[];
          parent_id?: string | null;
          post_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          mentions?: string[];
          parent_id?: string | null;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'feed_comments_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'feed_comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'feed_comments_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'feed_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      feed_posts: {
        Row: {
          attachments: NonNullable<Json>;
          audience: string;
          author_id: string | null;
          body: string | null;
          company_id: string;
          created_at: string;
          deleted_at: string | null;
          department: string | null;
          edited_at: string | null;
          id: string;
          kind: string;
          mentions: string[];
          subject_day: string | null;
          subject_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attachments?: NonNullable<Json>;
          audience?: string;
          author_id?: string | null;
          body?: string | null;
          company_id: string;
          created_at?: string;
          deleted_at?: string | null;
          department?: string | null;
          edited_at?: string | null;
          id?: string;
          kind?: string;
          mentions?: string[];
          subject_day?: string | null;
          subject_id?: string | null;
        };
        Update: {
          attachments?: NonNullable<Json>;
          audience?: string;
          author_id?: string | null;
          body?: string | null;
          company_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          department?: string | null;
          edited_at?: string | null;
          id?: string;
          kind?: string;
          mentions?: string[];
          subject_day?: string | null;
          subject_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'feed_posts_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      feed_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'feed_reactions_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'feed_posts';
            referencedColumns: ['id'];
          },
        ];
      };
      feed_seen: {
        Row: {
          seen_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          seen_at?: string;
          user_id: string;
        };
        Update: {
          seen_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      file_delete_requests: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          entry_type: string;
          error: string | null;
          id: string;
          name: string;
          path: string;
          requested_by: string;
          requester_name: string | null;
          status: string;
          trash_path: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          entry_type: string;
          error?: string | null;
          id?: string;
          name: string;
          path: string;
          requested_by: string;
          requester_name?: string | null;
          status?: string;
          trash_path?: string | null;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          entry_type?: string;
          error?: string | null;
          id?: string;
          name?: string;
          path?: string;
          requested_by?: string;
          requester_name?: string | null;
          status?: string;
          trash_path?: string | null;
        };
        Relationships: [];
      };
      folder_assignments: {
        Row: {
          created_at: string;
          created_by: string | null;
          employee_id: string;
          id: string;
          label: string | null;
          path: string;
          permission: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          employee_id: string;
          id?: string;
          label?: string | null;
          path: string;
          permission?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          employee_id?: string;
          id?: string;
          label?: string | null;
          path?: string;
          permission?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'folder_assignments_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      health_reminders_sent: {
        Row: {
          checkup_date: string;
          employee_id: string;
          sent_at: string;
        };
        ComputedFields: never;
        Insert: {
          checkup_date: string;
          employee_id: string;
          sent_at?: string;
        };
        Update: {
          checkup_date?: string;
          employee_id?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'health_reminders_sent_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      holidays: {
        Row: {
          created_at: string;
          date: string;
          id: string;
          is_national: boolean;
          name: string;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          id?: string;
          is_national?: boolean;
          name: string;
          year: number;
        };
        Update: {
          created_at?: string;
          date?: string;
          id?: string;
          is_national?: boolean;
          name?: string;
          year?: number;
        };
        Relationships: [];
      };
      job_positions: {
        Row: {
          created_at: string;
          department_id: string | null;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          department_id?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          department_id?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'job_positions_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'departments';
            referencedColumns: ['id'];
          },
        ];
      };
      legal_agenda_events: {
        Row: {
          created_at: string;
          description: string | null;
          event_date: string;
          id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          event_date: string;
          id?: string;
          title: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          event_date?: string;
          id?: string;
          title?: string;
        };
        Relationships: [];
      };
      legal_client_documents: {
        Row: {
          client_id: string | null;
          content_type: string | null;
          created_at: string;
          file_name: string;
          file_path: string;
          file_size: number | null;
          id: string;
          invoice_date: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_id?: string | null;
          content_type?: string | null;
          created_at?: string;
          file_name: string;
          file_path: string;
          file_size?: number | null;
          id?: string;
          invoice_date?: string | null;
        };
        Update: {
          client_id?: string | null;
          content_type?: string | null;
          created_at?: string;
          file_name?: string;
          file_path?: string;
          file_size?: number | null;
          id?: string;
          invoice_date?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'legal_client_documents_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'legal_clients';
            referencedColumns: ['id'];
          },
        ];
      };
      legal_clients: {
        Row: {
          address: string | null;
          city: string | null;
          client_type: string | null;
          company_id: string;
          created_at: string;
          deadline_date: string | null;
          description: string | null;
          driver_license_categories: string | null;
          driver_license_number: string | null;
          driver_license_validity: string | null;
          email: string | null;
          iban: string | null;
          id: string;
          id_number: string | null;
          id_type: string | null;
          id_validity: string | null;
          litigation_type: string | null;
          litigation_value: number | null;
          name: string;
          nif: string | null;
          phone: string | null;
          postal_code: string | null;
          status: string | null;
          total_credits: number | null;
          total_debits: number | null;
          tvde_license_number: string | null;
          tvde_license_validity: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city?: string | null;
          client_type?: string | null;
          company_id: string;
          created_at?: string;
          deadline_date?: string | null;
          description?: string | null;
          driver_license_categories?: string | null;
          driver_license_number?: string | null;
          driver_license_validity?: string | null;
          email?: string | null;
          iban?: string | null;
          id?: string;
          id_number?: string | null;
          id_type?: string | null;
          id_validity?: string | null;
          litigation_type?: string | null;
          litigation_value?: number | null;
          name: string;
          nif?: string | null;
          phone?: string | null;
          postal_code?: string | null;
          status?: string | null;
          total_credits?: number | null;
          total_debits?: number | null;
          tvde_license_number?: string | null;
          tvde_license_validity?: string | null;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          city?: string | null;
          client_type?: string | null;
          company_id?: string;
          created_at?: string;
          deadline_date?: string | null;
          description?: string | null;
          driver_license_categories?: string | null;
          driver_license_number?: string | null;
          driver_license_validity?: string | null;
          email?: string | null;
          iban?: string | null;
          id?: string;
          id_number?: string | null;
          id_type?: string | null;
          id_validity?: string | null;
          litigation_type?: string | null;
          litigation_value?: number | null;
          name?: string;
          nif?: string | null;
          phone?: string | null;
          postal_code?: string | null;
          status?: string | null;
          total_credits?: number | null;
          total_debits?: number | null;
          tvde_license_number?: string | null;
          tvde_license_validity?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'legal_clients_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      legal_installments: {
        Row: {
          amount: number;
          client_id: string | null;
          created_at: string;
          due_date: string;
          id: string;
          installment_number: number;
          status: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          client_id?: string | null;
          created_at?: string;
          due_date: string;
          id?: string;
          installment_number: number;
          status?: string | null;
        };
        Update: {
          amount?: number;
          client_id?: string | null;
          created_at?: string;
          due_date?: string;
          id?: string;
          installment_number?: number;
          status?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'legal_installments_client_id_fkey';
            columns: ['client_id'];
            isOneToOne: false;
            referencedRelation: 'legal_clients';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_account_members: {
        Row: {
          account_id: string;
          color: string | null;
          created_at: string;
          notify: boolean;
          signature: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          color?: string | null;
          created_at?: string;
          notify?: boolean;
          signature?: string | null;
          user_id: string;
        };
        Update: {
          account_id?: string;
          color?: string | null;
          created_at?: string;
          notify?: boolean;
          signature?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_account_members_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_account_order: {
        Row: {
          account_id: string;
          label: string | null;
          position: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          label?: string | null;
          position: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string;
          label?: string | null;
          position?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_account_order_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_accounts: {
        Row: {
          access_id: string | null;
          auth_method: string;
          color: string;
          company_id: string | null;
          created_at: string;
          display_name: string | null;
          email: string;
          id: string;
          imap_host: string | null;
          imap_port: number | null;
          is_default: boolean;
          last_error: string | null;
          last_sync_at: string | null;
          notified_until: string | null;
          notify: boolean;
          polled_at: string | null;
          provider: string;
          secret_id: string | null;
          signature: string | null;
          smtp_host: string | null;
          smtp_port: number | null;
          status: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_id?: string | null;
          auth_method: string;
          color?: string;
          company_id?: string | null;
          created_at?: string;
          display_name?: string | null;
          email: string;
          id?: string;
          imap_host?: string | null;
          imap_port?: number | null;
          is_default?: boolean;
          last_error?: string | null;
          last_sync_at?: string | null;
          notified_until?: string | null;
          notify?: boolean;
          polled_at?: string | null;
          provider: string;
          secret_id?: string | null;
          signature?: string | null;
          smtp_host?: string | null;
          smtp_port?: number | null;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          access_id?: string | null;
          auth_method?: string;
          color?: string;
          company_id?: string | null;
          created_at?: string;
          display_name?: string | null;
          email?: string;
          id?: string;
          imap_host?: string | null;
          imap_port?: number | null;
          is_default?: boolean;
          last_error?: string | null;
          last_sync_at?: string | null;
          notified_until?: string | null;
          notify?: boolean;
          polled_at?: string | null;
          provider?: string;
          secret_id?: string | null;
          signature?: string | null;
          smtp_host?: string | null;
          smtp_port?: number | null;
          status?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_accounts_access_id_fkey';
            columns: ['access_id'];
            isOneToOne: true;
            referencedRelation: 'accesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mail_accounts_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_app_users: {
        Row: {
          company_id: string | null;
          created_at: string;
          disabled_at: string | null;
          last_login_at: string | null;
          mailbox: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          created_at?: string;
          disabled_at?: string | null;
          last_login_at?: string | null;
          mailbox: string;
          user_id: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          disabled_at?: string | null;
          last_login_at?: string | null;
          mailbox?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_app_users_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_cache_state: {
        Row: {
          account_id: string;
          done: boolean;
          page_token: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          done?: boolean;
          page_token?: string | null;
          updated_at?: string;
        };
        Update: {
          account_id?: string;
          done?: boolean;
          page_token?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_cache_state_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: true;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_contact_lists: {
        Row: {
          created_at: string;
          id: string;
          members: NonNullable<Json>;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          members?: NonNullable<Json>;
          name: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          members?: NonNullable<Json>;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      mail_contacts: {
        Row: {
          email: string;
          last_used_at: string;
          name: string | null;
          user_id: string;
          uses: number;
        };
        ComputedFields: never;
        Insert: {
          email: string;
          last_used_at?: string;
          name?: string | null;
          user_id: string;
          uses?: number;
        };
        Update: {
          email?: string;
          last_used_at?: string;
          name?: string | null;
          user_id?: string;
          uses?: number;
        };
        Relationships: [];
      };
      mail_draft_meta: {
        Row: {
          account_id: string;
          created_at: string;
          draft_id: string;
          meta: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          created_at?: string;
          draft_id: string;
          meta?: NonNullable<Json>;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          draft_id?: string;
          meta?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_draft_meta_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_forwarded: {
        Row: {
          account_id: string;
          forwarded_at: string;
          forwarded_by: string | null;
          message_key: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          forwarded_at?: string;
          forwarded_by?: string | null;
          message_key: string;
        };
        Update: {
          account_id?: string;
          forwarded_at?: string;
          forwarded_by?: string | null;
          message_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_forwarded_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_labels: {
        Row: {
          account_id: string;
          color: string;
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          on_apply: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          color?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          on_apply?: NonNullable<Json>;
        };
        Update: {
          account_id?: string;
          color?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          on_apply?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_labels_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_login_attempts: {
        Row: {
          created_at: string;
          id: number;
          ip: string | null;
          mailbox: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          ip?: string | null;
          mailbox?: string | null;
        };
        Update: {
          created_at?: string;
          id?: never;
          ip?: string | null;
          mailbox?: string | null;
        };
        Relationships: [];
      };
      mail_login_codes: {
        Row: {
          code: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      mail_message_labels: {
        Row: {
          account_id: string;
          created_at: string;
          created_by: string | null;
          label_id: string;
          message_key: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          created_at?: string;
          created_by?: string | null;
          label_id: string;
          message_key: string;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          created_by?: string | null;
          label_id?: string;
          message_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_message_labels_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mail_message_labels_label_id_fkey';
            columns: ['label_id'];
            isOneToOne: false;
            referencedRelation: 'mail_labels';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_oauth_states: {
        Row: {
          code_verifier: string;
          created_at: string;
          login: boolean;
          mail_provider: string;
          oauth_provider: string;
          redirect_to: string;
          state: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          code_verifier: string;
          created_at?: string;
          login?: boolean;
          mail_provider: string;
          oauth_provider: string;
          redirect_to: string;
          state: string;
          user_id?: string | null;
        };
        Update: {
          code_verifier?: string;
          created_at?: string;
          login?: boolean;
          mail_provider?: string;
          oauth_provider?: string;
          redirect_to?: string;
          state?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      mail_outbox: {
        Row: {
          account_id: string;
          attempts: number;
          created_at: string;
          id: string;
          last_error: string | null;
          payload: Json | null;
          sent_at: string | null;
          status: string;
          subject: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          attempts?: number;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          payload?: Json | null;
          sent_at?: string | null;
          status?: string;
          subject?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string;
          attempts?: number;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          payload?: Json | null;
          sent_at?: string | null;
          status?: string;
          subject?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_outbox_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_posto_boxes: {
        Row: {
          access_id: string;
          created_at: string;
          posto_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_id: string;
          created_at?: string;
          posto_id: string;
        };
        Update: {
          access_id?: string;
          created_at?: string;
          posto_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_posto_boxes_access_id_fkey';
            columns: ['access_id'];
            isOneToOne: false;
            referencedRelation: 'accesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mail_posto_boxes_posto_id_fkey';
            columns: ['posto_id'];
            isOneToOne: false;
            referencedRelation: 'mail_postos';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_posto_invites: {
        Row: {
          created_at: string;
          created_by: string | null;
          expires_at: string;
          id: string;
          posto_id: string;
          token_hash: string;
          used_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          expires_at: string;
          id?: string;
          posto_id: string;
          token_hash: string;
          used_at?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          expires_at?: string;
          id?: string;
          posto_id?: string;
          token_hash?: string;
          used_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_posto_invites_posto_id_fkey';
            columns: ['posto_id'];
            isOneToOne: false;
            referencedRelation: 'mail_postos';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_postos: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      mail_rule_hits: {
        Row: {
          created_at: string;
          message_key: string;
          rule_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          message_key: string;
          rule_id: string;
        };
        Update: {
          created_at?: string;
          message_key?: string;
          rule_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_rule_hits_rule_id_fkey';
            columns: ['rule_id'];
            isOneToOne: false;
            referencedRelation: 'mail_rules';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_rules: {
        Row: {
          account_id: string;
          created_at: string;
          created_by: string | null;
          folder_id: string | null;
          folder_name: string | null;
          from_contains: string | null;
          id: string;
          is_active: boolean;
          keyword: string | null;
          label_ids: string[];
          last_error: string | null;
          mark_read: boolean;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          created_at?: string;
          created_by?: string | null;
          folder_id?: string | null;
          folder_name?: string | null;
          from_contains?: string | null;
          id?: string;
          is_active?: boolean;
          keyword?: string | null;
          label_ids?: string[];
          last_error?: string | null;
          mark_read?: boolean;
          name?: string;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          created_by?: string | null;
          folder_id?: string | null;
          folder_name?: string | null;
          from_contains?: string | null;
          id?: string;
          is_active?: boolean;
          keyword?: string | null;
          label_ids?: string[];
          last_error?: string | null;
          mark_read?: boolean;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_rules_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_send_log: {
        Row: {
          account_id: string;
          attachments: number;
          code: string | null;
          created_at: string;
          id: number;
          message: string | null;
          ms: number;
          ok: boolean;
          recipients: number;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          attachments?: number;
          code?: string | null;
          created_at?: string;
          id?: number;
          message?: string | null;
          ms?: number;
          ok: boolean;
          recipients?: number;
          user_id?: string | null;
        };
        Update: {
          account_id?: string;
          attachments?: number;
          code?: string | null;
          created_at?: string;
          id?: number;
          message?: string | null;
          ms?: number;
          ok?: boolean;
          recipients?: number;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_send_log_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      mail_signatures: {
        Row: {
          account_id: string;
          created_at: string;
          html: string;
          id: string;
          is_default: boolean;
          name: string;
          position: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          created_at?: string;
          html: string;
          id?: string;
          is_default?: boolean;
          name: string;
          position?: number;
          user_id: string;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          html?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          position?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mail_signatures_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'mail_accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      marketing_emails: {
        Row: {
          attachments_metadata: Json | null;
          audience_label: string | null;
          cc_emails: string[] | null;
          company_id: string | null;
          created_at: string;
          created_by: string;
          failed_emails: string[];
          id: string;
          message: string;
          published_in_app: boolean;
          recipients_count: number;
          requested_count: number | null;
          sender: string;
          subject: string;
        };
        ComputedFields: never;
        Insert: {
          attachments_metadata?: Json | null;
          audience_label?: string | null;
          cc_emails?: string[] | null;
          company_id?: string | null;
          created_at?: string;
          created_by: string;
          failed_emails?: string[];
          id?: string;
          message: string;
          published_in_app?: boolean;
          recipients_count: number;
          requested_count?: number | null;
          sender: string;
          subject: string;
        };
        Update: {
          attachments_metadata?: Json | null;
          audience_label?: string | null;
          cc_emails?: string[] | null;
          company_id?: string | null;
          created_at?: string;
          created_by?: string;
          failed_emails?: string[];
          id?: string;
          message?: string;
          published_in_app?: boolean;
          recipients_count?: number;
          requested_count?: number | null;
          sender?: string;
          subject?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'marketing_emails_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      module_flags: {
        Row: {
          changed_at: string | null;
          changed_by: string | null;
          enabled: boolean;
          module: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string | null;
          changed_by?: string | null;
          enabled?: boolean;
          module: string;
          note?: string | null;
        };
        Update: {
          changed_at?: string | null;
          changed_by?: string | null;
          enabled?: boolean;
          module?: string;
          note?: string | null;
        };
        Relationships: [];
      };
      notice_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          notification_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji: string;
          notification_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          notification_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notice_reactions_notification_id_fkey';
            columns: ['notification_id'];
            isOneToOne: false;
            referencedRelation: 'notifications';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_emails_absences: {
        Row: {
          created_at: string;
          created_by: string | null;
          email: string;
          id: string;
          is_active: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          email: string;
          id?: string;
          is_active?: boolean;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          email?: string;
          id?: string;
          is_active?: boolean;
        };
        Relationships: [];
      };
      notification_emails_birthdays: {
        Row: {
          created_at: string;
          created_by: string | null;
          email: string;
          id: string;
          is_active: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          email: string;
          id?: string;
          is_active?: boolean;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          email?: string;
          id?: string;
          is_active?: boolean;
        };
        Relationships: [];
      };
      notification_emails_support: {
        Row: {
          created_at: string;
          created_by: string | null;
          department_id: string;
          email: string;
          id: string;
          is_active: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          department_id: string;
          email: string;
          id?: string;
          is_active?: boolean;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          department_id?: string;
          email?: string;
          id?: string;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_emails_support_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_emails_timeclock: {
        Row: {
          created_at: string;
          created_by: string | null;
          email: string;
          id: string;
          is_active: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          email: string;
          id?: string;
          is_active?: boolean;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          email?: string;
          id?: string;
          is_active?: boolean;
        };
        Relationships: [];
      };
      notification_reads: {
        Row: {
          employee_id: string;
          id: string;
          notification_id: string;
          read_at: string;
        };
        ComputedFields: never;
        Insert: {
          employee_id: string;
          id?: string;
          notification_id: string;
          read_at?: string;
        };
        Update: {
          employee_id?: string;
          id?: string;
          notification_id?: string;
          read_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_reads_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notification_reads_notification_id_fkey';
            columns: ['notification_id'];
            isOneToOne: false;
            referencedRelation: 'notifications';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          company_id: string | null;
          created_at: string;
          created_by: string;
          employee_id: string | null;
          expires_at: string | null;
          id: string;
          is_active: boolean;
          message: string;
          sender_name: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          company_id?: string | null;
          created_at?: string;
          created_by: string;
          employee_id?: string | null;
          expires_at?: string | null;
          id?: string;
          is_active?: boolean;
          message: string;
          sender_name?: string | null;
          title: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          created_by?: string;
          employee_id?: string | null;
          expires_at?: string | null;
          id?: string;
          is_active?: boolean;
          message?: string;
          sender_name?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      phones: {
        Row: {
          company_id: string;
          created_at: string;
          employee_id: string | null;
          id: string;
          label: string | null;
          notes: string | null;
          operator: string | null;
          phone_number: string;
          pin: string | null;
          pin_encrypted: string | null;
          puk: string | null;
          puk_encrypted: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          employee_id?: string | null;
          id?: string;
          label?: string | null;
          notes?: string | null;
          operator?: string | null;
          phone_number: string;
          pin?: string | null;
          pin_encrypted?: string | null;
          puk?: string | null;
          puk_encrypted?: string | null;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          employee_id?: string | null;
          id?: string;
          label?: string | null;
          notes?: string | null;
          operator?: string | null;
          phone_number?: string;
          pin?: string | null;
          pin_encrypted?: string | null;
          puk?: string | null;
          puk_encrypted?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'phones_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'phones_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      platform_admins: {
        Row: {
          active: boolean;
          created_at: string;
          created_by: string | null;
          mfa_required: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          created_by?: string | null;
          mfa_required?: boolean;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          created_by?: string | null;
          mfa_required?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      primavera_companies: {
        Row: {
          active: boolean;
          code: string;
          name: string;
          synced_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          code: string;
          name: string;
          synced_at?: string;
        };
        Update: {
          active?: boolean;
          code?: string;
          name?: string;
          synced_at?: string;
        };
        Relationships: [];
      };
      primavera_sync: {
        Row: {
          ambiente: string;
          company_id: string | null;
          created_at: string;
          employee_id: string | null;
          estado: string;
          id: number;
          lancado: Json | null;
          mensagem: string | null;
          no_primavera: Json | null;
          pretendido: Json | null;
          primavera_code: string | null;
          primavera_company: string | null;
          tipo: string;
          tratado: boolean;
          tratado_em: string | null;
          tratado_por: string | null;
          updated_at: string;
          work_date: string | null;
        };
        ComputedFields: never;
        Insert: {
          ambiente?: string;
          company_id?: string | null;
          created_at?: string;
          employee_id?: string | null;
          estado: string;
          id?: never;
          lancado?: Json | null;
          mensagem?: string | null;
          no_primavera?: Json | null;
          pretendido?: Json | null;
          primavera_code?: string | null;
          primavera_company?: string | null;
          tipo: string;
          tratado?: boolean;
          tratado_em?: string | null;
          tratado_por?: string | null;
          updated_at?: string;
          work_date?: string | null;
        };
        Update: {
          ambiente?: string;
          company_id?: string | null;
          created_at?: string;
          employee_id?: string | null;
          estado?: string;
          id?: never;
          lancado?: Json | null;
          mensagem?: string | null;
          no_primavera?: Json | null;
          pretendido?: Json | null;
          primavera_code?: string | null;
          primavera_company?: string | null;
          tipo?: string;
          tratado?: boolean;
          tratado_em?: string | null;
          tratado_por?: string | null;
          updated_at?: string;
          work_date?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'primavera_sync_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'primavera_sync_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          id: string;
          name: string;
          phone: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          name: string;
          phone?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          name?: string;
          phone?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      punch_reminders_sent: {
        Row: {
          day: string;
          sent_at: string;
          slot: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          sent_at?: string;
          slot: string;
          user_id: string;
        };
        Update: {
          day?: string;
          sent_at?: string;
          slot?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_issues: {
        Row: {
          created_at: string;
          detail: string | null;
          id: number;
          state: string;
          user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          detail?: string | null;
          id?: never;
          state: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          detail?: string | null;
          id?: never;
          state?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      recurring_services: {
        Row: {
          amount: number;
          billing_cycle: string;
          company_id: string | null;
          created_at: string;
          fidelity_end: string | null;
          id: string;
          last_paid_date: string | null;
          location: string | null;
          name: string;
          notes: string | null;
          provider: string | null;
          renewal_date: string;
          service_type: string;
          start_date: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          billing_cycle?: string;
          company_id?: string | null;
          created_at?: string;
          fidelity_end?: string | null;
          id?: string;
          last_paid_date?: string | null;
          location?: string | null;
          name: string;
          notes?: string | null;
          provider?: string | null;
          renewal_date: string;
          service_type: string;
          start_date?: string | null;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          billing_cycle?: string;
          company_id?: string | null;
          created_at?: string;
          fidelity_end?: string | null;
          id?: string;
          last_paid_date?: string | null;
          location?: string | null;
          name?: string;
          notes?: string | null;
          provider?: string | null;
          renewal_date?: string;
          service_type?: string;
          start_date?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recurring_services_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      session_transfers: {
        Row: {
          created_at: string | null;
          expires_at: string;
          id: string;
          token: string;
          used_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          expires_at?: string;
          id?: string;
          token: string;
          used_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          expires_at?: string;
          id?: string;
          token?: string;
          used_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      share_request_attempts: {
        Row: {
          at: string;
          company_id: string | null;
          id: number;
          ip: unknown;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          company_id?: string | null;
          id?: never;
          ip?: unknown;
        };
        Update: {
          at?: string;
          company_id?: string | null;
          id?: never;
          ip?: unknown;
        };
        Relationships: [];
      };
      site_domains: {
        Row: {
          created_at: string | null;
          domain_name: string;
          id: string;
          last_paid_year: number | null;
          renewal_date: string;
          renewal_value: number;
          start_date: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          domain_name: string;
          id?: string;
          last_paid_year?: number | null;
          renewal_date: string;
          renewal_value?: number;
          start_date?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          domain_name?: string;
          id?: string;
          last_paid_year?: number | null;
          renewal_date?: string;
          renewal_value?: number;
          start_date?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      support_access_grants: {
        Row: {
          company_id: string;
          created_at: string;
          expires_at: string;
          granted_by: string;
          id: string;
          platform_admin_user_id: string;
          reason: string;
          revoked_at: string | null;
          scope: string[];
          starts_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          expires_at: string;
          granted_by: string;
          id?: string;
          platform_admin_user_id: string;
          reason: string;
          revoked_at?: string | null;
          scope: string[];
          starts_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          expires_at?: string;
          granted_by?: string;
          id?: string;
          platform_admin_user_id?: string;
          reason?: string;
          revoked_at?: string | null;
          scope?: string[];
          starts_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_access_grants_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      support_department_members: {
        Row: {
          created_at: string;
          created_by: string | null;
          support_department_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          support_department_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          support_department_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_department_members_support_department_id_fkey';
            columns: ['support_department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
        ];
      };
      support_member_emails: {
        Row: {
          email: string;
          support_department_id: string;
          updated_at: string;
          updated_by: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          email: string;
          support_department_id: string;
          updated_at?: string;
          updated_by?: string | null;
          user_id: string;
        };
        Update: {
          email?: string;
          support_department_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_member_emails_support_department_id_fkey';
            columns: ['support_department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
        ];
      };
      support_department_teams: {
        Row: {
          created_at: string;
          department: string;
          support_department_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          department: string;
          support_department_id: string;
        };
        Update: {
          created_at?: string;
          department?: string;
          support_department_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_department_teams_support_department_id_fkey';
            columns: ['support_department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
        ];
      };
      support_departments: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      support_ticket_attachments: {
        Row: {
          content_type: string;
          created_at: string;
          file_name: string;
          file_path: string;
          file_size: number;
          id: string;
          ticket_id: string;
          uploaded_by: string;
        };
        ComputedFields: never;
        Insert: {
          content_type: string;
          created_at?: string;
          file_name: string;
          file_path: string;
          file_size: number;
          id?: string;
          ticket_id: string;
          uploaded_by: string;
        };
        Update: {
          content_type?: string;
          created_at?: string;
          file_name?: string;
          file_path?: string;
          file_size?: number;
          id?: string;
          ticket_id?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_ticket_attachments_ticket_id_fkey';
            columns: ['ticket_id'];
            isOneToOne: false;
            referencedRelation: 'support_tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      support_ticket_internal_notes: {
        Row: {
          notes: string;
          ticket_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          notes?: string;
          ticket_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          notes?: string;
          ticket_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'support_ticket_internal_notes_ticket_id_fkey';
            columns: ['ticket_id'];
            isOneToOne: true;
            referencedRelation: 'support_tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      support_ticket_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          from_user: string | null;
          id: string;
          ticket_id: string;
          to_user: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          from_user?: string | null;
          id?: string;
          ticket_id: string;
          to_user?: string | null;
          type: string;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          from_user?: string | null;
          id?: string;
          ticket_id?: string;
          to_user?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_ticket_events_ticket_id_fkey';
            columns: ['ticket_id'];
            isOneToOne: false;
            referencedRelation: 'support_tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      support_ticket_replies: {
        Row: {
          created_at: string;
          id: string;
          message: string;
          sender_role: string;
          ticket_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          message: string;
          sender_role: string;
          ticket_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          message?: string;
          sender_role?: string;
          ticket_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_ticket_replies_ticket_id_fkey';
            columns: ['ticket_id'];
            isOneToOne: false;
            referencedRelation: 'support_tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      support_systems: {
        Row: {
          created_at: string;
          department_id: string;
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          department_id: string;
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          department_id?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_systems_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
        ];
      };
      support_ticket_subjects: {
        Row: {
          created_at: string;
          default_priority: string;
          department_id: string | null;
          id: string;
          is_active: boolean;
          label: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_priority?: string;
          department_id?: string | null;
          id?: string;
          is_active?: boolean;
          label: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_priority?: string;
          department_id?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_ticket_subjects_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
        ];
      };
      support_tickets: {
        Row: {
          admin_notes: string | null;
          assigned_at: string | null;
          assigned_by: string | null;
          assignee_user_id: string | null;
          company_id: string;
          created_at: string;
          department_id: string | null;
          employee_id: string | null;
          id: string;
          message: string;
          priority: string;
          requester_email: string | null;
          requester_name: string | null;
          requester_user_id: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          status: string;
          subject: string;
          system_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_notes?: string | null;
          assigned_at?: string | null;
          assigned_by?: string | null;
          assignee_user_id?: string | null;
          company_id: string;
          created_at?: string;
          department_id?: string | null;
          employee_id?: string | null;
          id?: string;
          message: string;
          priority?: string;
          requester_email?: string | null;
          requester_name?: string | null;
          requester_user_id?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          subject: string;
          system_id?: string | null;
          updated_at?: string;
        };
        Update: {
          admin_notes?: string | null;
          assigned_at?: string | null;
          assigned_by?: string | null;
          assignee_user_id?: string | null;
          company_id?: string;
          created_at?: string;
          department_id?: string | null;
          employee_id?: string | null;
          id?: string;
          message?: string;
          priority?: string;
          requester_email?: string | null;
          requester_name?: string | null;
          requester_user_id?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          subject?: string;
          system_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_tickets_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'support_tickets_department_id_fkey';
            columns: ['department_id'];
            isOneToOne: false;
            referencedRelation: 'support_departments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'support_tickets_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      system_settings: {
        Row: {
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: string;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: string;
        };
        Update: {
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: string;
        };
        Relationships: [];
      };
      task_attachments: {
        Row: {
          created_at: string;
          id: string;
          mime: string | null;
          name: string;
          path: string;
          size: number;
          task_id: string;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          mime?: string | null;
          name: string;
          path: string;
          size?: number;
          task_id: string;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          mime?: string | null;
          name?: string;
          path?: string;
          size?: number;
          task_id?: string;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'task_attachments_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      task_checklist_items: {
        Row: {
          created_at: string;
          done: boolean;
          id: string;
          position: number;
          task_id: string;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done?: boolean;
          id?: string;
          position?: number;
          task_id: string;
          text: string;
        };
        Update: {
          created_at?: string;
          done?: boolean;
          id?: string;
          position?: number;
          task_id?: string;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_checklist_items_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      task_comments: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          task_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          id?: string;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_comments_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      task_participants: {
        Row: {
          task_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          task_id: string;
          user_id: string;
        };
        Update: {
          task_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_participants_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      tasks: {
        Row: {
          assignee_id: string | null;
          company_id: string;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          due_at: string | null;
          due_notified_at: string | null;
          id: string;
          parent_id: string | null;
          position: number;
          priority: string;
          recurrence: string | null;
          source_ref: string | null;
          source_type: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assignee_id?: string | null;
          company_id: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          due_at?: string | null;
          due_notified_at?: string | null;
          id?: string;
          parent_id?: string | null;
          position?: number;
          priority?: string;
          recurrence?: string | null;
          source_ref?: string | null;
          source_type?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          assignee_id?: string | null;
          company_id?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          due_at?: string | null;
          due_notified_at?: string | null;
          id?: string;
          parent_id?: string | null;
          position?: number;
          priority?: string;
          recurrence?: string | null;
          source_ref?: string | null;
          source_type?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tasks_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      time_clock_attempts: {
        Row: {
          accuracy_m: number | null;
          created_at: string;
          device_id: string | null;
          distance_m: number | null;
          employee_id: string | null;
          flags: string[];
          id: string;
          ip_address: string | null;
          ip_country: string | null;
          latitude: number | null;
          location_id: string | null;
          longitude: number | null;
          reason: string;
          source: string | null;
          tag_id: string | null;
          user_agent: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          created_at?: string;
          device_id?: string | null;
          distance_m?: number | null;
          employee_id?: string | null;
          flags?: string[];
          id?: string;
          ip_address?: string | null;
          ip_country?: string | null;
          latitude?: number | null;
          location_id?: string | null;
          longitude?: number | null;
          reason: string;
          source?: string | null;
          tag_id?: string | null;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Update: {
          accuracy_m?: number | null;
          created_at?: string;
          device_id?: string | null;
          distance_m?: number | null;
          employee_id?: string | null;
          flags?: string[];
          id?: string;
          ip_address?: string | null;
          ip_country?: string | null;
          latitude?: number | null;
          location_id?: string | null;
          longitude?: number | null;
          reason?: string;
          source?: string | null;
          tag_id?: string | null;
          user_agent?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'time_clock_attempts_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'time_clock_attempts_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'time_clock_locations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'time_clock_attempts_tag_id_fkey';
            columns: ['tag_id'];
            isOneToOne: false;
            referencedRelation: 'time_clock_tags';
            referencedColumns: ['id'];
          },
        ];
      };
      time_clock_config_history: {
        Row: {
          action: string;
          changed_at: string;
          changed_by: string | null;
          changed_by_name: string | null;
          changed_fields: string[];
          id: string;
          new_data: Json | null;
          old_data: Json | null;
          record_id: string;
          table_name: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          changed_at?: string;
          changed_by?: string | null;
          changed_by_name?: string | null;
          changed_fields?: string[];
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id: string;
          table_name: string;
        };
        Update: {
          action?: string;
          changed_at?: string;
          changed_by?: string | null;
          changed_by_name?: string | null;
          changed_fields?: string[];
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string;
          table_name?: string;
        };
        Relationships: [];
      };
      time_clock_entries: {
        Row: {
          accuracy_m: number | null;
          address: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          device_id: string | null;
          distance_m: number | null;
          employee_id: string;
          employee_note: string | null;
          entry_type: string;
          flags: string[];
          id: string;
          ip_address: string | null;
          ip_city: string | null;
          ip_country: string | null;
          ip_is_proxy: boolean | null;
          kind: string;
          latitude: number | null;
          location_id: string | null;
          longitude: number | null;
          notes: string | null;
          punched_at: string;
          source: string;
          status: string;
          tag_id: string | null;
          updated_at: string;
          updated_by: string | null;
          user_agent: string | null;
          work_mode: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          address?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          device_id?: string | null;
          distance_m?: number | null;
          employee_id: string;
          employee_note?: string | null;
          entry_type: string;
          flags?: string[];
          id?: string;
          ip_address?: string | null;
          ip_city?: string | null;
          ip_country?: string | null;
          ip_is_proxy?: boolean | null;
          kind?: string;
          latitude?: number | null;
          location_id?: string | null;
          longitude?: number | null;
          notes?: string | null;
          punched_at?: string;
          source: string;
          status?: string;
          tag_id?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          user_agent?: string | null;
          work_mode?: string;
        };
        Update: {
          accuracy_m?: number | null;
          address?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          device_id?: string | null;
          distance_m?: number | null;
          employee_id?: string;
          employee_note?: string | null;
          entry_type?: string;
          flags?: string[];
          id?: string;
          ip_address?: string | null;
          ip_city?: string | null;
          ip_country?: string | null;
          ip_is_proxy?: boolean | null;
          kind?: string;
          latitude?: number | null;
          location_id?: string | null;
          longitude?: number | null;
          notes?: string | null;
          punched_at?: string;
          source?: string;
          status?: string;
          tag_id?: string | null;
          updated_at?: string;
          updated_by?: string | null;
          user_agent?: string | null;
          work_mode?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'time_clock_entries_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'time_clock_entries_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'time_clock_entries_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'time_clock_locations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'time_clock_entries_tag_id_fkey';
            columns: ['tag_id'];
            isOneToOne: false;
            referencedRelation: 'time_clock_tags';
            referencedColumns: ['id'];
          },
        ];
      };
      time_clock_entry_history: {
        Row: {
          action: string;
          changed_at: string;
          changed_by: string | null;
          changed_by_name: string | null;
          changed_fields: string[];
          employee_id: string;
          entry_id: string;
          id: string;
          new_data: Json | null;
          old_data: Json | null;
          reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          changed_at?: string;
          changed_by?: string | null;
          changed_by_name?: string | null;
          changed_fields?: string[];
          employee_id: string;
          entry_id: string;
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          reason?: string | null;
        };
        Update: {
          action?: string;
          changed_at?: string;
          changed_by?: string | null;
          changed_by_name?: string | null;
          changed_fields?: string[];
          employee_id?: string;
          entry_id?: string;
          id?: string;
          new_data?: Json | null;
          old_data?: Json | null;
          reason?: string | null;
        };
        Relationships: [];
      };
      time_clock_locations: {
        Row: {
          address: string | null;
          allow_manual: boolean;
          block_vpn: boolean;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          latitude: number;
          longitude: number;
          max_accuracy_m: number;
          name: string;
          radius_m: number;
          trusted_ips: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          allow_manual?: boolean;
          block_vpn?: boolean;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          latitude: number;
          longitude: number;
          max_accuracy_m?: number;
          name: string;
          radius_m?: number;
          trusted_ips?: string[];
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          allow_manual?: boolean;
          block_vpn?: boolean;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          latitude?: number;
          longitude?: number;
          max_accuracy_m?: number;
          name?: string;
          radius_m?: number;
          trusted_ips?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'time_clock_locations_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      time_clock_settings: {
        Row: {
          absence_rules: NonNullable<Json>;
          daily_minutes: number;
          id: boolean;
          starts_on: string;
          updated_at: string;
          updated_by: string | null;
          workdays: number[];
        };
        ComputedFields: never;
        Insert: {
          absence_rules?: NonNullable<Json>;
          daily_minutes?: number;
          id?: boolean;
          starts_on?: string;
          updated_at?: string;
          updated_by?: string | null;
          workdays?: number[];
        };
        Update: {
          absence_rules?: NonNullable<Json>;
          daily_minutes?: number;
          id?: boolean;
          starts_on?: string;
          updated_at?: string;
          updated_by?: string | null;
          workdays?: number[];
        };
        Relationships: [];
      };
      time_clock_tags: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          label: string;
          last_counter: number;
          last_used_at: string | null;
          location_id: string;
          tag_type: string;
          token_hash: string | null;
          uid: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          label: string;
          last_counter?: number;
          last_used_at?: string | null;
          location_id: string;
          tag_type: string;
          token_hash?: string | null;
          uid?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string;
          last_counter?: number;
          last_used_at?: string | null;
          location_id?: string;
          tag_type?: string;
          token_hash?: string | null;
          uid?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'time_clock_tags_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'time_clock_locations';
            referencedColumns: ['id'];
          },
        ];
      };
      user_notifications: {
        Row: {
          actor_id: string | null;
          body: string | null;
          created_at: string;
          id: string;
          kind: string;
          link: string | null;
          read_at: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          body?: string | null;
          created_at?: string;
          id?: string;
          kind: string;
          link?: string | null;
          read_at?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          actor_id?: string | null;
          body?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          link?: string | null;
          read_at?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: {
          avatar_path: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          avatar_path?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database['public']['Enums']['app_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role?: Database['public']['Enums']['app_role'];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database['public']['Enums']['app_role'];
          user_id?: string;
        };
        Relationships: [];
      };
      work_schedules: {
        Row: {
          days: number[];
          end_time: string;
          lunch_end: string | null;
          lunch_start: string | null;
          reminders: boolean;
          start_time: string;
          tolerance_min: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          days?: number[];
          end_time: string;
          lunch_end?: string | null;
          lunch_start?: string | null;
          reminders?: boolean;
          start_time: string;
          tolerance_min?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          days?: number[];
          end_time?: string;
          lunch_end?: string | null;
          lunch_start?: string | null;
          reminders?: boolean;
          start_time?: string;
          tolerance_min?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      absence_day_conflict: {
        Args: { p_absence_id: string };
        Returns: {
          conflict_date: string;
          other_id: string;
          other_type: string;
        }[];
      };
      access_password: { Args: { _access_id: string }; Returns: string };
      access_password_key: { Args: Record<PropertyKey, never>; Returns: string };
      access_plain_password: {
        Args: { _encrypted: string; _password: string };
        Returns: string;
      };
      account_switch_target: {
        Args: { _to: string; _user_id: string };
        Returns: string;
      };
      account_switch_targets: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      admin_create_task: {
        Args: {
          _assignee_id: string;
          _company_id: string;
          _description: string;
          _due_at: string;
          _participant_ids: string[];
          _priority: string;
          _title: string;
        };
        Returns: string;
      };
      admin_employee_last_sign_in: {
        Args: Record<PropertyKey, never>;
        Returns: {
          employee_id: string;
          last_sign_in_at: string;
        }[];
      };
      admin_link_candidates: {
        Args: Record<PropertyKey, never>;
        Returns: {
          email: string;
          is_employee_account: boolean;
          linked_employee_id: string;
          linked_employee_name: string;
          name: string;
          user_id: string;
        }[];
      };
      admin_mail_client_save_signatures: {
        Args: { _account_id: string; _list: Json };
        Returns: undefined;
      };
      admin_mail_client_set_company: {
        Args: { _company_id: string; _user_id: string };
        Returns: undefined;
      };
      admin_mail_client_set_disabled: {
        Args: { _disabled: boolean; _user_id: string };
        Returns: undefined;
      };
      admin_mail_client_signatures: {
        Args: { _account_id: string };
        Returns: Json;
      };
      admin_mail_clients: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_mail_posto_accesses: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      admin_mail_postos: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_task_people: {
        Args: { _company_id: string };
        Returns: {
          department: string;
          name: string;
          user_id: string;
        }[];
      };
      ai_get_context: {
        Args: { _conversation_id: string; _limit?: number };
        Returns: Json;
      };
      ai_owns_conversation: {
        Args: { _conversation_id: string };
        Returns: boolean;
      };
      ai_suggestions: { Args: Record<PropertyKey, never>; Returns: Json };
      broadcast_sender: { Args: Record<PropertyKey, never>; Returns: Json };
      broadcast_sender_name: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      broadcast_signatures: {
        Args: Record<PropertyKey, never>;
        Returns: {
          account_email: string;
          html: string;
          id: string;
          is_default: boolean;
          name: string;
        }[];
      };
      cancel_absence_period: { Args: { p_period_id: string }; Returns: Json };
      chat_add_members: {
        Args: { _conversation_id: string; _user_ids: string[] };
        Returns: number;
      };
      chat_bootstrap: { Args: Record<PropertyKey, never>; Returns: undefined };
      chat_can_post: { Args: { _conversation_id: string }; Returns: boolean };
      chat_can_reach: { Args: { _user_id: string }; Returns: boolean };
      chat_contacts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          company_id: string;
          company_name: string;
          department: string;
          email: string;
          employee_id: string;
          manager_employee_id: string;
          name: string;
          phone: string;
          position: string;
          user_id: string;
        }[];
      };
      chat_create_group: {
        Args: { _member_ids: string[]; _title: string };
        Returns: string;
      };
      chat_directory: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          company_id: string;
          company_name: string;
          department: string;
          email: string;
          employee_id: string;
          manager_employee_id: string;
          name: string;
          phone: string;
          position: string;
          user_id: string;
        }[];
      };
      chat_group_company_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      chat_is_colleague: { Args: { _user_id: string }; Returns: boolean };
      chat_is_member: { Args: { _conversation_id: string }; Returns: boolean };
      chat_list_conversations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          id: string;
          is_archived: boolean;
          is_default: boolean;
          is_muted: boolean;
          is_pinned: boolean;
          kind: string;
          last_attachment_name: string;
          last_body: string;
          last_deleted: boolean;
          last_kind: string;
          last_message_at: string;
          last_sender_id: string;
          last_sender_name: string;
          member_count: number;
          my_role: string;
          peer_department: string;
          peer_name: string;
          peer_position: string;
          peer_user_id: string;
          title: string;
          unread: number;
        }[];
      };
      chat_mark_read: { Args: { _conversation_id: string }; Returns: undefined };
      chat_path_conversation: { Args: { _name: string }; Returns: string };
      chat_remove_member: {
        Args: { _conversation_id: string; _user_id: string };
        Returns: undefined;
      };
      chat_rename_group: {
        Args: { _conversation_id: string; _title: string };
        Returns: undefined;
      };
      chat_search_messages: {
        Args: { _limit?: number; _term: string };
        Returns: {
          body: string;
          conversation_id: string;
          created_at: string;
          id: string;
          sender_id: string;
        }[];
      };
      chat_set_group_avatar: {
        Args: { _conversation_id: string; _path: string };
        Returns: undefined;
      };
      chat_short_name: { Args: { p_user: string }; Returns: string };
      chat_start_direct: { Args: { _other_user_id: string }; Returns: string };
      cleanup_expired_session_transfers: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      event_can_see: { Args: { _event_id: string }; Returns: boolean };
      event_is_attendee: { Args: { _event_id: string }; Returns: boolean };
      feed_can_read: { Args: { _post_id: string }; Returns: boolean };
      feed_can_read_row: {
        Args: {
          _audience: string;
          _author_id: string;
          _company_id: string;
          _department: string;
        };
        Returns: boolean;
      };
      feed_can_see: { Args: { _post_id: string }; Returns: boolean };
      feed_can_see_row: {
        Args: {
          _audience: string;
          _author_id: string;
          _company_id: string;
          _department: string;
        };
        Returns: boolean;
      };
      feed_is_author: { Args: { _post_id: string }; Returns: boolean };
      feed_list_posts: {
        Args: { _before?: string; _limit?: number };
        Returns: {
          attachments: Json;
          audience: string;
          author_id: string;
          author_name: string;
          body: string;
          comment_count: number;
          company_id: string;
          company_name: string;
          created_at: string;
          department: string;
          edited_at: string;
          id: string;
          kind: string;
          mentions: string[];
          reactions: Json;
          subject_id: string;
        }[];
      };
      feed_mark_seen: { Args: Record<PropertyKey, never>; Returns: undefined };
      feed_post_people: {
        Args: { p_post_id: string };
        Returns: {
          company_id: string;
          company_name: string;
          name: string;
          user_id: string;
        }[];
      };
      feed_unread_count: { Args: Record<PropertyKey, never>; Returns: number };
      get_admin_permissions: {
        Args: { _user_id: string };
        Returns: {
          can_edit: boolean;
          can_execute: boolean;
          can_view: boolean;
          module_key: string;
          topic_key: string;
        }[];
      };
      get_employee_company_id: { Args: { _user_id: string }; Returns: string };
      get_employee_id_from_user: { Args: { _user_id: string }; Returns: string };
      get_user_support_departments: {
        Args: { _user_id: string };
        Returns: string[];
      };
      has_module_permission: {
        Args: {
          _module_key: string;
          _permission?: string;
          _topic_key?: string;
          _user_id: string;
        };
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database['public']['Enums']['app_role'];
          _user_id: string;
        };
        Returns: boolean;
      };
      has_timeclock_permission: {
        Args: { _permission?: string; _topic_key?: string; _user_id: string };
        Returns: boolean;
      };
      is_admin_account: { Args: { _user_id: string }; Returns: boolean };
      is_rh_member: { Args: { _user_id: string }; Returns: boolean };
      is_super_admin_member: { Args: { _user_id: string }; Returns: boolean };
      mail_access_status: {
        Args: Record<PropertyKey, never>;
        Returns: {
          access_id: string;
          account_id: string;
          last_error: string;
          last_sync_at: string;
          members: string[];
          provider: string;
          status: string;
        }[];
      };
      mail_access_wanted_members: {
        Args: { p_access: string };
        Returns: string[];
      };
      mail_account_delete: { Args: { p_account: string }; Returns: undefined };
      mail_is_email_access: { Args: { p_access: string }; Returns: boolean };
      mail_is_member: {
        Args: { p_account: string; p_user: string };
        Returns: boolean;
      };
      mail_remember_contacts: { Args: { _items: Json }; Returns: undefined };
      mail_request_share: { Args: { p_access: string }; Returns: undefined };
      mail_secret_get: { Args: { p_account: string }; Returns: string };
      mail_secret_set: {
        Args: { p_account: string; p_secret: string };
        Returns: undefined;
      };
      mail_support_companies: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          name: string;
        }[];
      };
      mail_sync_access_members: {
        Args: { p_access: string };
        Returns: undefined;
      };
      my_equipment: { Args: Record<PropertyKey, never>; Returns: Json };
      phone_codes: {
        Args: { _phone_ids: string[] };
        Returns: {
          id: string;
          pin: string;
          puk: string;
        }[];
      };
      position_admin_summary: {
        Args: Record<PropertyKey, never>;
        Returns: {
          admin_enabled: boolean;
          admin_scope: string;
          company_count: number;
          company_group_count: number;
          group_id: string;
          member_count: number;
          permission_count: number;
          position_id: string;
        }[];
      };
      position_permission_group: {
        Args: { _position_id: string };
        Returns: string;
      };
      reschedule_vacation: {
        Args: { p_absence_id: string; p_notes?: string; p_periods: Json };
        Returns: string;
      };
      reschedule_vacation_period: {
        Args: {
          p_end_date: string;
          p_end_time?: string;
          p_period_id: string;
          p_period_type?: string;
          p_start_date: string;
          p_start_time?: string;
        };
        Returns: Json;
      };
      review_employee_document: {
        Args: {
          _category?: string;
          _decision: string;
          _document_id: string;
          _document_number?: string;
          _expiry_date?: string;
          _issue_date?: string;
          _notes?: string;
          _period_month?: string;
        };
        Returns: undefined;
      };
      rz_access_token_hook: { Args: { event: Json }; Returns: Json };
      rz_add_company_admin: {
        Args: { p_company: string; p_role?: string; p_user: string };
        Returns: Json;
      };
      rz_add_super_admin: { Args: { p_user: string }; Returns: Json };
      rz_admin_company_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_admin_of_absence: { Args: { p_absence: string }; Returns: boolean };
      rz_admin_of_assignment: {
        Args: { p_assignment: string };
        Returns: boolean;
      };
      rz_admin_of_employee: { Args: { p_employee: string }; Returns: boolean };
      rz_admin_of_employee_path: { Args: { p_name: string }; Returns: boolean };
      rz_admin_of_event: { Args: { p_event: string }; Returns: boolean };
      rz_admin_of_mail_account: {
        Args: { p_account: string };
        Returns: boolean;
      };
      rz_admin_of_ticket: { Args: { p_ticket: string }; Returns: boolean };
      rz_admin_of_user: { Args: { p_user: string }; Returns: boolean };
      rz_ai_proactive: { Args: Record<PropertyKey, never>; Returns: undefined };
      rz_ai_user_events: {
        Args: { p_from: string; p_to: string; p_user: string };
        Returns: {
          all_day: boolean;
          end_at: string;
          event_id: string;
          start_at: string;
          title: string;
        }[];
      };
      rz_ai_user_tasks: {
        Args: { p_user: string };
        Returns: {
          due_at: string;
          task_id: string;
          title: string;
        }[];
      };
      rz_approve_share: {
        Args: { p_grant: string[]; p_request: string };
        Returns: Json;
      };
      rz_assert_admin: { Args: { p_company: string }; Returns: string };
      rz_assert_password_auth: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_assert_recent_auth: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_audit_cross: {
        Args: {
          p_action: string;
          p_actor_company: string;
          p_actor_user: string;
          p_capability: string;
          p_owner_company: string;
          p_request_id?: string;
          p_resource_id?: string;
          p_resource_type?: string;
          p_share_id?: string;
          p_support_grant?: string;
        };
        Returns: undefined;
      };
      rz_audit_ensure_partitions: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_birthdays_daily: { Args: Record<PropertyKey, never>; Returns: number };
      rz_call_system_function: { Args: { p_name: string }; Returns: undefined };
      rz_can_handle_ticket: { Args: { p_ticket: string }; Returns: boolean };
      rz_can_write_logo: { Args: { p_name: string }; Returns: boolean };
      rz_cancel_request: { Args: { p_request: string }; Returns: Json };
      rz_company_ids: { Args: { cap: string }; Returns: string[] };
      rz_company_ids_for: {
        Args: { p_cap: string; p_user: string };
        Returns: string[];
      };
      rz_company_viewers: {
        Args: { p_company: string };
        Returns: {
          email: string;
          is_company_admin: boolean;
          kind: string;
          name: string;
          role: string;
          user_id: string;
        }[];
      };
      rz_confirm_legacy_share: {
        Args: { p_company: string; p_share: string };
        Returns: Json;
      };
      rz_contract_minutes: {
        Args: { _day: string };
        Returns: { employee_id: string; minutes: number }[];
      };
      rz_create_company: {
        Args: {
          p_admin_user?: string;
          p_email: string;
          p_group?: string;
          p_group_name?: string;
          p_name: string;
          p_nif: string;
        };
        Returns: Json;
      };
      rz_create_group: {
        Args: {
          p_capabilities?: string[];
          p_companies: string[];
          p_name: string;
        };
        Returns: Json;
      };
      rz_delete_company: { Args: { p_company: string }; Returns: Json };
      rz_dissolve_group: { Args: { p_group: string }; Returns: Json };
      rz_enable_super_admin_mfa: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      rz_expire_requests: { Args: Record<PropertyKey, never>; Returns: number };
      rz_fail: {
        Args: { p_code: string; p_detail?: string };
        Returns: undefined;
      };
      rz_feed_peer_companies: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_first_name: { Args: { _user_id: string }; Returns: string };
      rz_gen_share_code: { Args: Record<PropertyKey, never>; Returns: string };
      rz_get_share_code: { Args: { p_company: string }; Returns: Json };
      rz_grant_support_access: {
        Args: {
          p_company: string;
          p_hours: number;
          p_platform_admin: string;
          p_reason: string;
          p_scope: string[];
        };
        Returns: Json;
      };
      rz_group_assert_super: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      rz_group_audit: {
        Args: {
          p_action: string;
          p_actor: string;
          p_companies: string[];
          p_group: string;
        };
        Returns: undefined;
      };
      rz_group_caps: { Args: { p_caps: string[] }; Returns: string[] };
      rz_group_check_companies: {
        Args: { p_companies: string[]; p_group: string };
        Returns: undefined;
      };
      rz_group_clean_companies: {
        Args: { p_companies: string[] };
        Returns: string[];
      };
      rz_group_name: { Args: { p_name: string }; Returns: string };
      rz_group_peer_companies: { Args: { p_cap: string }; Returns: string[] };
      rz_group_revoke_between: {
        Args: {
          p_actor: string;
          p_from: string[];
          p_group?: string;
          p_reason: string;
          p_to: string[];
        };
        Returns: number;
      };
      rz_health_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_hr_of_employee: { Args: { p_employee: string }; Returns: boolean };
      rz_identity_ids: { Args: { _user_id: string }; Returns: string[] };
      rz_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      rz_is_birthday: {
        Args: { _birth: string; _day: string };
        Returns: boolean;
      };
      rz_is_company_admin: { Args: { company: string }; Returns: boolean };
      rz_is_company_admin_for: {
        Args: { p_company: string; p_user: string };
        Returns: boolean;
      };
      rz_is_platform_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      rz_is_platform_admin_for: { Args: { p_user: string }; Returns: boolean };
      rz_is_platform_staff: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      rz_is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      rz_is_super_admin_for: { Args: { p_user: string }; Returns: boolean };
      rz_keep_functions_warm: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_leave_group: { Args: { p_company: string }; Returns: Json };
      rz_legal_global: { Args: Record<PropertyKey, never>; Returns: boolean };
      rz_legal_scope: { Args: { p_company: string }; Returns: boolean };
      rz_legal_scope_client: { Args: { p_client: string }; Returns: boolean };
      rz_list_group: {
        Args: { p_company: string };
        Returns: {
          company_id: string;
          default_capabilities: string[];
          group_id: string;
          is_me: boolean;
          joined_at: string;
          name: string;
          origin: string;
        }[];
      };
      rz_list_groups: {
        Args: Record<PropertyKey, never>;
        Returns: {
          company_id: string;
          company_name: string;
          default_capabilities: string[];
          group_created_at: string;
          group_id: string;
          group_name: string;
          joined_at: string;
          origin: string;
        }[];
      };
      rz_list_requests: {
        Args: { p_company: string; p_direction: string };
        Returns: {
          ask: string[];
          created_at: string;
          decided_at: string;
          decision_note: string;
          expires_at: string;
          offer: string[];
          other_company_id: string;
          other_company_name: string;
          request_id: string;
          status: string;
        }[];
      };
      rz_list_shares: {
        Args: { p_company: string; p_include_revoked?: boolean };
        Returns: {
          approved_at: string;
          capability: string;
          capability_description: string;
          direction: string;
          legacy_confirmed_at: string;
          legacy_due_at: string;
          origin: string;
          other_company_id: string;
          other_company_name: string;
          revoked_at: string;
          sensitive: boolean;
          share_id: string;
          status: string;
        }[];
      };
      rz_list_super_admins: {
        Args: Record<PropertyKey, never>;
        Returns: {
          added_by_name: string;
          email: string;
          is_self: boolean;
          mfa_enabled: boolean;
          name: string;
          since: string;
          user_id: string;
        }[];
      };
      rz_mail_access_ok_for: {
        Args: { p_access: string; p_user: string };
        Returns: boolean;
      };
      rz_mail_backfill: { Args: Record<PropertyKey, never>; Returns: undefined };
      rz_mail_client_in_scope: { Args: { p_user: string }; Returns: boolean };
      rz_mail_outbox: { Args: Record<PropertyKey, never>; Returns: undefined };
      rz_mail_poll: { Args: Record<PropertyKey, never>; Returns: undefined };
      rz_mail_posto_in_scope: { Args: { p_posto: string }; Returns: boolean };
      rz_mail_posto_ok_for: {
        Args: { p_posto: string; p_user: string };
        Returns: boolean;
      };
      rz_mail_report: { Args: Record<PropertyKey, never>; Returns: undefined };
      rz_member_of_employee_company: {
        Args: { p_employee: string };
        Returns: boolean;
      };
      rz_module_on: { Args: { modulo: string }; Returns: boolean };
      rz_my_admin_company_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_my_companies: {
        Args: Record<PropertyKey, never>;
        Returns: {
          company_id: string;
          is_group_member: boolean;
          name: string;
          origin: string;
          role: string;
          status: string;
        }[];
      };
      rz_my_company: { Args: Record<PropertyKey, never>; Returns: string };
      rz_my_company_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      rz_my_group_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      rz_my_own_employee_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_my_position_admin_company_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_my_scope: {
        Args: { p_cap: string };
        Returns: {
          company_id: string;
          kind: string;
          name: string;
        }[];
      };
      rz_my_team_employee_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_norm: { Args: { p_text: string }; Returns: string };
      rz_notify: {
        Args: {
          _actor_id: string;
          _body: string;
          _kind: string;
          _link: string;
          _title: string;
          _user_id: string;
        };
        Returns: undefined;
      };
      rz_other_usable_super_admins: {
        Args: { p_except: string };
        Returns: number;
      };
      rz_path_uuid: { Args: { p_name: string }; Returns: string };
      rz_assign_ticket: { Args: { p_ticket: string; p_user: string | null }; Returns: undefined };
      rz_person_name: { Args: { p_user: string }; Returns: string };
      rz_position_admin_company_ids_for: {
        Args: { p_user: string };
        Returns: string[];
      };
      rz_position_group_sync: {
        Args: { p_position: string };
        Returns: undefined;
      };
      rz_position_id_by_name: { Args: { p_name: string }; Returns: string };
      rz_position_is_admin: { Args: { p_name: string }; Returns: boolean };
      rz_punch_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_realtime_topic_allowed: { Args: { _topic: string }; Returns: boolean };
      rz_reject_request: {
        Args: { p_note?: string; p_request: string };
        Returns: Json;
      };
      rz_remove_company_admin: {
        Args: { p_company: string; p_user: string };
        Returns: Json;
      };
      rz_remove_super_admin: { Args: { p_user: string }; Returns: Json };
      rz_rename_group: {
        Args: { p_group: string; p_name: string };
        Returns: Json;
      };
      rz_request_ip: { Args: Record<PropertyKey, never>; Returns: unknown };
      rz_request_share: {
        Args: { p_code: string; p_company: string; p_proposed?: Json };
        Returns: Json;
      };
      rz_revoke_share: {
        Args: { p_company: string; p_reason?: string; p_share: string };
        Returns: Json;
      };
      rz_revoke_support_access: {
        Args: { p_company: string; p_grant: string };
        Returns: Json;
      };
      rz_role_rank: { Args: { p_role: string }; Returns: number };
      rz_rotate_share_code: { Args: { p_company: string }; Returns: Json };
      rz_save_push_subscription: {
        Args: {
          _auth: string;
          _endpoint: string;
          _p256dh: string;
          _user_agent: string;
        };
        Returns: undefined;
      };
      rz_send_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      rz_set_group_capabilities: {
        Args: { p_capabilities: string[]; p_group: string };
        Returns: Json;
      };
      rz_set_group_members: {
        Args: { p_companies: string[]; p_group: string };
        Returns: Json;
      };
      rz_set_module_flag: {
        Args: { p_enabled: boolean; p_module: string; p_note?: string };
        Returns: Json;
      };
      rz_set_shares: {
        Args: { p_capabilities: string[]; p_company: string; p_other: string };
        Returns: Json;
      };
      rz_super_admin_assert: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      rz_super_admin_candidates: {
        Args: Record<PropertyKey, never>;
        Returns: {
          companies: string;
          email: string;
          mfa_enabled: boolean;
          name: string;
          user_id: string;
        }[];
      };
      rz_super_admin_direct: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      rz_support_desk_departments: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_team_absences: {
        Args: { p_from: string; p_to: string };
        Returns: {
          employee_id: string;
          end_date: string;
          name: string;
          start_date: string;
          user_id: string;
        }[];
      };
      rz_team_allows: { Args: { p_employee: string }; Returns: boolean };
      rz_team_employee_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      rz_team_limited: { Args: Record<PropertyKey, never>; Returns: boolean };
      rz_ticket_link: { Args: { p_ticket: string }; Returns: string };
      rz_ticket_owner: { Args: { p_ticket: string }; Returns: string };
      rz_transfer_employee: {
        Args: { p_employee: string; p_note?: string; p_to_company: string };
        Returns: Json;
      };
      rz_transfer_employees: {
        Args: { p_employees: string[]; p_to_company: string };
        Returns: Json;
      };
      rz_uid: { Args: Record<PropertyKey, never>; Returns: string };
      rz_upcoming_birthdays: {
        Args: { _days?: number };
        Returns: {
          birthday: string;
          days_until: number;
          name: string;
          user_id: string;
        }[];
      };
      rz_user_admins_company: {
        Args: { p_company: string; p_user: string };
        Returns: boolean;
      };
      rz_validate_caps: {
        Args: { p_caps: string[]; p_need_grantable?: boolean };
        Returns: string[];
      };
      set_employee_admin: {
        Args: { _employee_id: string; _group_ids: string[] };
        Returns: undefined;
      };
      support_desk_tickets: { Args: Record<PropertyKey, never>; Returns: Json };
      support_department_people: {
        Args: Record<PropertyKey, never>;
        Returns: { support_department_id: string; user_id: string }[];
      };
      support_people: {
        Args: { p_users: string[] };
        Returns: { avatar_path: string | null; name: string; user_id: string }[];
      };
      support_ticket_assignees: {
        Args: { p_ticket: string };
        Returns: {
          avatar_path: string | null;
          name: string;
          open_count: number;
          user_id: string;
        }[];
      };
      task_can_see: { Args: { _task_id: string }; Returns: boolean };
      task_is_participant: { Args: { _task_id: string }; Returns: boolean };
      task_valid_assignee: { Args: { _user_id: string }; Returns: boolean };
      ticket_is_mine: { Args: { p_ticket: string }; Returns: boolean };
      ticket_path_ticket: { Args: { p_name: string }; Returns: string };
      time_clock_actor_name: { Args: { _user_id: string }; Returns: string };
      time_clock_admin_create_entry: {
        Args: {
          _employee_id: string;
          _entry_type: string;
          _kind?: string;
          _location_id?: string;
          _notes?: string;
          _punched_at: string;
          _reason: string;
        };
        Returns: string;
      };
      time_clock_admin_review: {
        Args: { _decision: string; _entry_ids: string[]; _reason?: string };
        Returns: number;
      };
      time_clock_admin_set_status: {
        Args: { _entry_id: string; _reason: string; _status: string };
        Returns: undefined;
      };
      time_clock_admin_update_entry: {
        Args: {
          _entry_id: string;
          _entry_type: string;
          _kind?: string;
          _notes?: string;
          _punched_at: string;
          _reason: string;
        };
        Returns: undefined;
      };
      time_clock_assert_not_self: {
        Args: { _employee_id: string };
        Returns: undefined;
      };
      time_clock_correct_entry: {
        Args: { _at: string; _entry_id: string; _reason: string };
        Returns: undefined;
      };
      time_clock_recent_punchers: {
        Args: { _days?: number };
        Returns: {
          employee_id: string;
        }[];
      };
      time_clock_register_punch: { Args: { _payload: Json }; Returns: Json };
      time_clock_swap_own_entry: {
        Args: { _entry_id: string };
        Returns: string;
      };
      time_clock_undo_own_entry: {
        Args: { _entry_id: string };
        Returns: string;
      };
      time_clock_workday_state: {
        Args: { _employee_id: string };
        Returns: string;
      };
    };
    Enums: {
      app_role: 'admin' | 'company_admin' | 'employee';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ['admin', 'company_admin', 'employee'],
    },
  },
} as const;
