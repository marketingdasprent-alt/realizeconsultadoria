// src/lib/constants.ts
// Constantes centralizadas do projeto

// Mensagens de erro
export const ERROR_MESSAGES = {
  AUTH: {
    INVALID_CREDENTIALS: 'Email ou password incorretos',
    NETWORK_ERROR: 'Erro de conexão. Verifique a sua internet.',
    SESSION_EXPIRED: 'Sua sessão expirou. Por favor, faça login novamente.',
    UNAUTHORIZED: 'Você não tem permissão para acessar este recurso.',
    UNEXPECTED: 'Ocorreu um erro inesperado. Tente novamente.',
  },
  VALIDATION: {
    EMAIL_REQUIRED: 'Email é obrigatório',
    PASSWORD_REQUIRED: 'Password é obrigatória',
    EMAIL_INVALID: 'Email inválido',
    PASSWORD_MIN_LENGTH: 'Password deve ter pelo menos 6 caracteres',
  },
  ADMIN: {
    NOT_FOUND: 'Administrador não encontrado',
    ALREADY_EXISTS: 'Este email já está associado a uma conta',
    OPERATION_FAILED: 'Operação falhou. Tente novamente.',
  },
};

// Rotas
export const ROUTES = {
  PUBLIC: {
    HOME: '/',
    SITE: '/site',
    INSTALL: '/instalar',
    PRIVACY: '/politica-privacidade',
    COOKIES: '/cookies',
    TERMS: '/termos-condicoes',
  },
  AUTH: {
    /** Login único (colaboradores e admins): a página inicial. */
    LOGIN: '/',
    CALLBACK: '/auth/callback',
    SET_PASSWORD: '/auth/set-password',
    /** Chegada do outro site já com a sessão (login único, botão "Ir para…"). */
    SWITCH: '/auth/trocar',
  },
  ADMIN: {
    /** Login único (o antigo /admin/login reencaminha para aqui). */
    LOGIN: '/',
    DASHBOARD: '/admin',
    LEGAL: '/admin/juridico',
    COMPANIES: '/admin/empresas',
    COMPANY_NEW: '/admin/empresas/nova',
    COMPANY_EDIT: '/admin/empresas/:id',
    /** Só redireciona: a Partilha vive na ficha de cada empresa (Empresas). */
    SHARING: '/admin/partilha',
    EMPLOYEES: '/admin/colaboradores',
    EMPLOYEE_NEW: '/admin/colaboradores/novo',
    EMPLOYEE_EDIT: '/admin/colaboradores/:id',
    CALENDAR: '/admin/calendario',
    /** Antiga página de pedidos; reencaminha para Férias e Ausências → Pedidos. */
    REQUESTS: '/admin/pedidos',
    PENDING_REQUESTS: '/admin/calendario?tab=pedidos&status=pending',
    SUPPORT: '/admin/suporte',
    ACCESSES: '/admin/acessos',
    SETTINGS: '/admin/configuracoes',
    TIMECLOCK: '/admin/ponto',
    DOCUMENTS: '/admin/documentos',
    FINANCE: '/admin/financeiro',
    BROADCASTS: '/admin/comunicados',
    /** Clientes da Realize Mail (app de email para clientes de fora). */
    MAIL_CLIENTS: '/admin/realize-mail',
    /** Diferenças entre o Realize e o PRIMAVERA que o RH tem de ver (serviço de integração). */
    PRIMAVERA_PENDING: '/admin/primavera-pendentes',
  },
  EMPLOYEE: {
    /** Login único (o antigo /colaborador/login reencaminha para aqui). */
    LOGIN: '/',
    DASHBOARD: '/colaborador',
    REQUESTS: '/colaborador/pedidos',
    TICKETS: '/colaborador/tickets',
    SETTINGS: '/colaborador/definicoes',
    DOCUMENTS: '/colaborador/definicoes/documentos',
    NOTICES: '/colaborador/avisos',
    MORE: '/colaborador/mais',
    TIMECLOCK: '/colaborador/ponto',
    /** URL gravado nas tags NFC (curto para caber numa NTAG213). */
    TIMECLOCK_NFC: '/ponto/nfc',
  },
};

// Timeouts
export const TIMEOUTS = {
  TOAST: 3000,
  REQUEST: 30000,
  SESSION_CHECK: 60000,
};

// Permissões
export const PERMISSIONS = {
  ADMIN: 'admin',
  COMPANY_ADMIN: 'company_admin',
  EMPLOYEE: 'employee',
} as const;

// Tamanhos de paginação
export const PAGE_SIZES = {
  DEFAULT: 20,
  SMALL: 10,
  LARGE: 50,
} as const;

// Status de ausência
export const ABSENCE_STATUSES = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PARTIALLY_APPROVED: 'partially_approved',
} as const;

// Status de ticket
export const TICKET_STATUSES = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  CLOSED: 'closed',
  RESOLVED: 'resolved',
} as const;
