import {
  NotificationItem,
  NotificationAPIResponse,
  MessageItem,
  MessageAPIResponse,
  TemplateItem,
  TemplateAPIResponse,
  ClientRecipient,
  ClienteAPIResponse,
  FaturaResumoAPIResponse,
  DocumentoResumoAPIResponse,
  LawsuitOption,
  FinancialOption,
} from './types';

function formatCurrencyBRL(valor?: string | number): string {
  const numeric = typeof valor === 'number' ? valor : Number(valor);
  if (!Number.isFinite(numeric)) return 'R$ 0,00';
  return numeric.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateBR(isoDate?: string | null): string {
  if (!isoDate) return '';
  const [datePart] = isoDate.split('T');
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function mapFinancialFromAPI(apiItem: FaturaResumoAPIResponse): FinancialOption {
  const id = String(apiItem.id);
  return {
    id,
    code: apiItem.descricao?.trim() || `FAT-${id.slice(0, 6)}`,
    amount: formatCurrencyBRL(apiItem.valor),
    dueDate: formatDateBR(apiItem.data_vencimento),
  };
}

export function mapDocumentoFromAPI(apiItem: DocumentoResumoAPIResponse): LawsuitOption {
  const id = String(apiItem.id);
  return {
    id,
    number: apiItem.numero_processo || apiItem.nome || 'Processo / Documento',
    court: apiItem.tipo_documento || 'Documento',
    jurisdiction: apiItem.comarca || '',
    title: apiItem.nome,
  };
}

/**
 * Converte resposta da API de Cliente (`Cliente` no backend Django)
 * para o modelo de destinatário do frontend (`ClientRecipient`).
 */
export function mapClientFromAPI(apiItem: ClienteAPIResponse): ClientRecipient {
  const fullName = apiItem.nome || 'Cliente';
  const firstName = fullName.trim().split(' ')[0] || 'Cliente';

  return {
    id: String(apiItem.id),
    name: firstName,
    fullName,
    birthDate: apiItem.data_nascimento || '',
    phone: apiItem.telefone_whatsapp || '',
  };
}

/**
 * Converte resposta da API de Notificação para o modelo de domínio do frontend.
 */
export function mapNotificationFromAPI(apiItem: NotificationAPIResponse): NotificationItem {
  return {
    id: String(apiItem.id),
    title: apiItem.titulo || 'Notificação',
    description: apiItem.texto || '',
    processNumber: apiItem.processo || '',
    assignedLawyer: apiItem.advogado_assinante || 'Advogado',
    deadline: apiItem.prazo || '',
    isFatal: false,
    isRead: Boolean(apiItem.lida),
    createdAt: apiItem.created_at || new Date().toISOString(),
  };
}

/**
 * Converte resposta da API de Mensagem (`Mensagem` no backend Django)
 * para o modelo de domínio da UI (`MessageItem`), resolvendo relacionamentos
 * de clientes, documentos e faturas a partir de mapas opcionais ou dados diretos.
 */
export function mapMessageFromAPI(
  apiItem: MessageAPIResponse,
  context?: {
    clientesMap?: Record<string, ClientRecipient>;
    faturasMap?: Record<string, FinancialOption>;
    documentosMap?: Record<string, LawsuitOption>;
  }
): MessageItem {
  // Resolução do cliente destinatário (prioriza `destinatario_detalhes` da API, com fallback para `context`)
  let resolvedClients: ClientRecipient[] = [];
  if (apiItem.destinatario_detalhes) {
    resolvedClients = [mapClientFromAPI(apiItem.destinatario_detalhes)];
  } else if (typeof apiItem.destinatario === 'object' && apiItem.destinatario !== null) {
    resolvedClients = [apiItem.destinatario];
  } else if (typeof apiItem.destinatario === 'string') {
    const found = context?.clientesMap?.[apiItem.destinatario];
    if (found) {
      resolvedClients = [found];
    } else {
      resolvedClients = [
        {
          id: apiItem.destinatario,
          name: 'Cliente',
          fullName: 'Cliente Vinculado',
          birthDate: '',
        },
      ];
    }
  }

  // Resolução da fatura vinculada (prioriza `fatura_detalhes` da API, com fallback para `context`)
  let resolvedFinancial: FinancialOption | null = null;
  if (apiItem.fatura_detalhes) {
    resolvedFinancial = mapFinancialFromAPI(apiItem.fatura_detalhes);
  } else if (typeof apiItem.fatura === 'object' && apiItem.fatura !== null) {
    resolvedFinancial = apiItem.fatura;
  } else if (typeof apiItem.fatura === 'string') {
    resolvedFinancial = context?.faturasMap?.[apiItem.fatura] || {
      id: apiItem.fatura,
      code: `FAT-${apiItem.fatura.slice(0, 6)}`,
      amount: 'R$ 0,00',
      dueDate: '',
    };
  }

  // Resolução do documento/processo vinculado (prioriza `documento_detalhes` da API, com fallback para `context`)
  let resolvedLawsuit: LawsuitOption | null = null;
  if (apiItem.documento_detalhes) {
    resolvedLawsuit = mapDocumentoFromAPI(apiItem.documento_detalhes);
  } else if (typeof apiItem.documento === 'object' && apiItem.documento !== null) {
    resolvedLawsuit = apiItem.documento;
  } else if (typeof apiItem.documento === 'string') {
    resolvedLawsuit = context?.documentosMap?.[apiItem.documento] || {
      id: apiItem.documento,
      number: 'Processo / Documento',
      court: 'Vara Judicial',
      jurisdiction: 'Comarca',
    };
  }

  return {
    id: String(apiItem.id),
    title: apiItem.titulo || 'Mensagem',
    content: apiItem.texto || '',
    category: 'general',
    hasAlert: Boolean(apiItem.urgente),
    clients: resolvedClients,
    selectedLawsuit: resolvedLawsuit,
    selectedFinancial: resolvedFinancial,
    selectedDate: null,
    scheduledAt: apiItem.data_disparo || null,
    createdAt: apiItem.created_at || new Date().toISOString(),
    updatedAt: apiItem.updated_at,
  };
}

/**
 * Converte resposta da API de Modelo de Mensagem (`ModeloMensagem` no backend Django)
 * para o modelo de domínio da UI (`TemplateItem`).
 */
export function mapTemplateFromAPI(apiItem: TemplateAPIResponse): TemplateItem {
  return {
    id: String(apiItem.id),
    title: apiItem.titulo || 'Modelo',
    content: apiItem.texto || '',
    category: 'general',
    clients: [],
    requiresLawsuit: false,
    requiresFinancial: false,
    requiresDate: false,
    selectedLawsuit: null,
    selectedFinancial: null,
    selectedDate: null,
    updatedAt: apiItem.updated_at || apiItem.created_at || new Date().toISOString(),
  };
}

