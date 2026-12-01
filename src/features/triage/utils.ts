import {
  ClientDocumentGroup,
  ClientWorkspaceEntry,
  Cliente,
  ClienteAPIResponse,
  Documento,
  DocumentoAPIResponse,
  DocumentStatus,
  HistoricoTriagemAPIResponse,
  HistoricoTriagemEvent,
  LegalPackage,
  Processo,
  ProcessoAPIResponse,
  SessaoTriagemAPIResponse,
  TriageCase,
  TriageStatus,
} from './types';
import { getApiBaseUrl } from '@/shared/api-client';

export const legalPackages: LegalPackage[] = [
  {
    id: 'aposentadoria',
    nome: 'Aposentadoria (Rural / Urbana)',
    area_motivo: 'Aposentadoria Rural',
    descricao:
      'Coleta padrão para requerimento ou revisão de aposentadoria junto ao INSS.',
    documentos_padrao: [
      'RG / CPF',
      'Comprovante de Residência',
      'Extrato CNIS Completo',
      'Autodeclaração Rural / Bloco de Notas',
      'Carteira de Trabalho (CTPS)',
    ],
  },
  {
    id: 'bpc_loas',
    nome: 'BPC / LOAS (Idoso ou PcD)',
    area_motivo: 'BPC/LOAS',
    descricao:
      'Pacote assistencial com documentos socioeconômicos, CadÚnico e laudos médicos.',
    documentos_padrao: [
      'RG / CPF do Requerente',
      'Comprovante de Residência Atualizado',
      'Folha Resumo CadÚnico',
      'Laudo Médico com CID-10',
      'RG / CPF do Grupo Familiar',
    ],
  },
  {
    id: 'auxilio_doenca',
    nome: 'Auxílio-Doença / Incapacidade',
    area_motivo: 'Auxílio-Doença',
    descricao:
      'Documentação médica, receituários, atestados de afastamento e comunicação de decisão.',
    documentos_padrao: [
      'RG / CPF',
      'Comprovante de Residência',
      'Laudo Médico Detalhado (CID)',
      'Exames Complementares e Receitas',
      'Carta de Indeferimento INSS',
    ],
  },
  {
    id: 'trabalhista',
    nome: 'Reclamatória Trabalhista',
    area_motivo: 'Reclamatória Trabalhista',
    descricao:
      'Verbas rescisórias, vínculo empregatício, horas extras e FGTS.',
    documentos_padrao: [
      'RG / CPF',
      'Comprovante de Residência',
      'Carteira de Trabalho (CTPS Digital)',
      'Termo de Rescisão (TRCT)',
      'Extrato Analítico do FGTS',
      'Holerites / Contracheques',
    ],
  },
  {
    id: 'civel',
    nome: 'Cível / Indenizatória',
    area_motivo: 'Cível / Consumidor',
    descricao:
      'Contratos, comprovantes de pagamento, protocolos e provas documentais.',
    documentos_padrao: [
      'RG / CPF',
      'Comprovante de Residência',
      'Contrato ou Fatura Objeto da Ação',
      'Comprovantes de Pagamento / Extratos',
      'Prints de Conversas / Protocolos',
    ],
  },
];

export function formatCpfBR(cpf: string | null | undefined): string {
  if (!cpf) return 'Não informado';
  const digits = cpf.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  }
  return cpf;
}

export function formatPhoneBR(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const withoutCountry =
    digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (withoutCountry.length === 11) {
    return `(${withoutCountry.slice(0, 2)}) ${withoutCountry.slice(2, 7)}-${withoutCountry.slice(7)}`;
  }
  if (withoutCountry.length === 10) {
    return `(${withoutCountry.slice(0, 2)}) ${withoutCountry.slice(2, 6)}-${withoutCountry.slice(6)}`;
  }
  return phone;
}

export function summarizeCnj(cnj: string): string {
  if (!cnj || cnj.length < 15) return cnj;
  const parts = cnj.split('.');
  if (parts.length >= 2) {
    return `${parts[0]}.${parts[1]}...`;
  }
  return `${cnj.slice(0, 15)}...`;
}

export function buildWhatsAppUrl(
  phone: string,
  customMessage?: string
): string {
  const digits = (phone || '').replace(/\D/g, '');
  const normalized = digits.startsWith('55') ? digits : `55${digits}`;
  const base = `https://wa.me/${normalized}`;
  if (!customMessage) return base;
  return `${base}?text=${encodeURIComponent(customMessage)}`;
}

export function formatRelativeMessageTime(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sem registros';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  const now = new Date();
  const timeStr = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return `Hoje, ${timeStr}`;
  if (diffDays === 1) return `Ontem, ${timeStr}`;

  const dayStr = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
  return `${dayStr}, ${timeStr}`;
}

export function computeMetrics(cases: TriageCase[]) {
  const activeCases = cases.filter((c) => !c.arquivado);
  return {
    inCollectionCount: activeCases.filter(
      (c) => c.status_triagem === 'Coleta em Andamento'
    ).length,
    readyForAnalysisCount: activeCases.filter(
      (c) => c.status_triagem === 'Pronto para Análise'
    ).length,
    manualInterventionCount: activeCases.filter(
      (c) => c.status_triagem === 'Intervenção Manual'
    ).length,
    leadsCount: activeCases.filter((c) => c.processo === null).length,
    ongoingCount: activeCases.filter((c) => c.processo !== null).length,
    totalActive: activeCases.length,
    archivedCount: cases.filter((c) => c.arquivado).length,
  };
}

export function deriveTriageStatusFromDocuments(
  currentCase: TriageCase
): TriageStatus {
  if (currentCase.arquivado) return 'Concluído';

  const hasRejected = currentCase.documentos.some(
    (d) => d.status === 'Reprovado/Ilegível'
  );
  if (
    hasRejected ||
    Boolean(currentCase.conversa_bot.alerta_dificuldade) ||
    currentCase.conversa_bot.bot_pausado
  ) {
    return 'Intervenção Manual';
  }

  const allReceived =
    currentCase.documentos.length > 0 &&
    currentCase.documentos.every(
      (d) => d.status === 'Aprovado' || d.status === 'Em Análise'
    );

  if (allReceived) {
    return 'Pronto para Análise';
  }

  return 'Coleta em Andamento';
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function mapDocumentStatusFromAPI(status: string): DocumentStatus {
  switch ((status || '').toUpperCase()) {
    case 'APROVADO':
      return 'Aprovado';
    case 'EM_ANALISE':
    case 'EM ANÁLISE':
      return 'Em Análise';
    case 'REPROVADO':
    case 'REPROVADO/ILEGÍVEL':
      return 'Reprovado/Ilegível';
    case 'PENDENTE':
    default:
      return 'Pendente';
  }
}

export function mapTriageStatusFromAPI(status: string): TriageStatus {
  switch ((status || '').toUpperCase()) {
    case 'PRONTO_PARA_ANALISE':
    case 'PRONTO PARA ANÁLISE':
      return 'Pronto para Análise';
    case 'INTERVENCAO_MANUAL':
    case 'INTERVENÇÃO MANUAL':
      return 'Intervenção Manual';
    case 'CONCLUIDO':
    case 'CONCLUÍDO':
      return 'Concluído';
    case 'COLETA_EM_ANDAMENTO':
    case 'COLETA EM ANDAMENTO':
    default:
      return 'Coleta em Andamento';
  }
}

export function resolveDocumentUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) {
    return `${getApiBaseUrl()}${url}`;
  }
  return url;
}

export function mapClienteFromAPI(data: ClienteAPIResponse): Cliente {
  return {
    id: data.id,
    nome: data.nome,
    cpf: formatCpfBR(data.cpf),
    cnpj: data.cnpj || null,
    tipo_pessoa: data.tipo_pessoa === 'PJ' ? 'PJ' : 'PF',
    telefone: data.telefone_whatsapp || '',
  };
}

export function mapProcessoFromAPI(data: ProcessoAPIResponse): Processo {
  return {
    id: data.id,
    numero_cnj: data.numero_processo || 'Sem número CNJ',
    vara: data.vara || data.comarca_nome || 'Vara não informada',
    comarca: data.comarca_nome || undefined,
    cliente_id: data.cliente,
  };
}

export function mapDocumentoFromAPI(data: DocumentoAPIResponse): Documento {
  const rawUrl =
    data.url_arquivo ||
    (data.arquivo ? `/api/documentos/${data.id}/download/` : '');
  return {
    id: data.id,
    cliente_id: data.cliente,
    processo_id: data.processo,
    triagem_id: data.triagem ?? null,
    nome: data.nome || 'Aguardando envio pelo cliente',
    tipo_documento: data.tipo_documento,
    url_arquivo: resolveDocumentUrl(rawUrl),
    formato: data.formato === 'image' ? 'image' : 'pdf',
    tamanho: data.tamanho || undefined,
    status: mapDocumentStatusFromAPI(data.status),
    motivo_reprovacao: data.motivo_reprovacao || undefined,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}

export function mapHistoricoTriagemFromAPI(
  data: HistoricoTriagemAPIResponse
): HistoricoTriagemEvent {
  return {
    id: data.id,
    triagem_id: data.triagem,
    documento_id: data.documento ?? null,
    tipo: data.tipo,
    mensagem: data.mensagem || '',
    enviado_whatsapp: Boolean(data.enviado_whatsapp),
    created_at: data.created_at,
  };
}

export function formatDocumentDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sem data';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatHistoryEventType(tipo: string): string {
  switch ((tipo || '').toUpperCase()) {
    case 'SESSAO_CRIADA':
      return 'Coleta iniciada';
    case 'DISPARO_WHATSAPP':
      return 'WhatsApp';
    case 'DOCUMENTO_APROVADO':
      return 'Documento aprovado';
    case 'DOCUMENTO_REPROVADO':
      return 'Documento reprovado';
    case 'SOLICITACAO_REENVIO':
      return 'Reenvio solicitado';
    case 'UPLOAD_MANUAL':
      return 'Upload manual';
    case 'BOT_PAUSADO':
      return 'Atendimento humano';
    case 'BOT_RETOMADO':
      return 'Bot retomado';
    case 'PROCESSO_VINCULADO':
      return 'Processo vinculado';
    case 'TRIAGEM_CONCLUIDA':
      return 'Triagem concluída';
    default:
      return tipo || 'Evento';
  }
}

export function groupApprovedDocumentsByClient(
  clients: Cliente[],
  approvedDocuments: Documento[],
  cases: TriageCase[] = []
): ClientDocumentGroup[] {
  const clientMap = new Map<string, Cliente>();
  for (const client of clients) {
    clientMap.set(client.id, client);
  }
  for (const triageCase of cases) {
    if (!clientMap.has(triageCase.cliente.id)) {
      clientMap.set(triageCase.cliente.id, triageCase.cliente);
    }
  }

  const docsByClient = new Map<string, Map<string, Documento>>();
  for (const doc of approvedDocuments) {
    if (doc.status !== 'Aprovado') continue;
    let bucket = docsByClient.get(doc.cliente_id);
    if (!bucket) {
      bucket = new Map<string, Documento>();
      docsByClient.set(doc.cliente_id, bucket);
    }
    bucket.set(doc.id, doc);
  }

  // Ensure any client referenced by an approved doc still appears even if missing from client list.
  for (const clientId of docsByClient.keys()) {
    if (!clientMap.has(clientId)) {
      clientMap.set(clientId, {
        id: clientId,
        nome: 'Cliente',
        cpf: 'Não informado',
        telefone: '',
      });
    }
  }

  const groups: ClientDocumentGroup[] = [];
  for (const cliente of clientMap.values()) {
    const docs = Array.from(docsByClient.get(cliente.id)?.values() ?? []).sort(
      (a, b) => {
        const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
        const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
        if (timeB !== timeA) return timeB - timeA;
        return a.tipo_documento.localeCompare(b.tipo_documento, 'pt-BR');
      }
    );
    const lastUpdatedAt = docs[0] ? docs[0].updated_at || docs[0].created_at || null : null;
    groups.push({ cliente, documentos: docs, lastUpdatedAt });
  }

  return groups.sort((a, b) => {
    const aHas = a.documentos.length > 0 ? 1 : 0;
    const bHas = b.documentos.length > 0 ? 1 : 0;
    if (bHas !== aHas) return bHas - aHas;
    if (aHas && bHas) {
      const timeB = new Date(b.lastUpdatedAt || 0).getTime();
      const timeA = new Date(a.lastUpdatedAt || 0).getTime();
      if (timeB !== timeA) return timeB - timeA;
    }
    return a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR');
  });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function buildHandoffMessage(
  clientName: string,
  lawyerName?: string | null,
  officeName?: string | null
): string {
  const firstName = (clientName || '').trim().split(/\s+/)[0] || 'cliente';
  const cleanLawyer = (lawyerName || '').trim();
  const cleanOffice = (officeName || '').trim();

  if (cleanLawyer) {
    const hasHonorific = /^dra?\.?\s/i.test(cleanLawyer);
    const intro = hasHonorific ? cleanLawyer : `Dr. ${cleanLawyer}`;
    if (cleanOffice) {
      return `Olá ${firstName}, sou ${hasHonorific ? '' : 'o '}${intro} do escritório ${cleanOffice}. Vou assumir o seu atendimento a partir de agora.`;
    }
    return `Olá ${firstName}, sou ${hasHonorific ? '' : 'o '}${intro}. Vou assumir o seu atendimento a partir de agora.`;
  }

  if (cleanOffice) {
    return `Olá ${firstName}, sou da equipe do escritório ${cleanOffice}. Vou assumir o seu atendimento a partir de agora.`;
  }
  return `Olá ${firstName}, vou assumir o seu atendimento a partir de agora.`;
}

export function buildClientWorkspaceEntries(
  clients: Cliente[],
  documents: Documento[],
  cases: TriageCase[]
): ClientWorkspaceEntry[] {
  const clientMap = new Map<string, Cliente>();
  for (const client of clients) clientMap.set(client.id, client);
  for (const triageCase of cases) {
    if (!clientMap.has(triageCase.cliente.id)) {
      clientMap.set(triageCase.cliente.id, triageCase.cliente);
    }
  }

  const casesByClient = new Map<string, TriageCase[]>();
  for (const triageCase of cases) {
    const list = casesByClient.get(triageCase.cliente.id) ?? [];
    list.push(triageCase);
    casesByClient.set(triageCase.cliente.id, list);
  }

  const docsByClient = new Map<string, Map<string, Documento>>();
  const addDoc = (doc: Documento) => {
    let bucket = docsByClient.get(doc.cliente_id);
    if (!bucket) {
      bucket = new Map<string, Documento>();
      docsByClient.set(doc.cliente_id, bucket);
    }
    bucket.set(doc.id, doc);
  };

  for (const triageCase of cases) {
    for (const doc of triageCase.documentos) {
      addDoc({ ...doc, triagem_id: doc.triagem_id ?? triageCase.id });
    }
  }
  for (const doc of documents) {
    addDoc(doc);
    if (!clientMap.has(doc.cliente_id)) {
      clientMap.set(doc.cliente_id, {
        id: doc.cliente_id,
        nome: 'Cliente',
        cpf: 'Não informado',
        telefone: '',
      });
    }
  }

  const statusOrder: Record<DocumentStatus, number> = {
    'Reprovado/Ilegível': 0,
    'Em Análise': 1,
    Aprovado: 2,
    Pendente: 3,
  };

  const entries: ClientWorkspaceEntry[] = [];
  for (const cliente of clientMap.values()) {
    const triagens = [...(casesByClient.get(cliente.id) ?? [])].sort(
      (a, b) =>
        new Date(b.updated_at || b.created_at || 0).getTime() -
        new Date(a.updated_at || a.created_at || 0).getTime()
    );
    const activeCases = triagens.filter((t) => !t.arquivado);
    const activeTriage =
      activeCases.find(
        (t) =>
          !t.conversa_bot.bot_pausado &&
          (t.status_triagem === 'Intervenção Manual' ||
            Boolean(t.conversa_bot.alerta_dificuldade))
      ) ??
      activeCases.find((t) => t.conversa_bot.bot_pausado) ??
      activeCases[0] ??
      null;

    const allDocs = Array.from(docsByClient.get(cliente.id)?.values() ?? []).sort(
      (a, b) => {
        const orderDiff = statusOrder[a.status] - statusOrder[b.status];
        if (orderDiff !== 0) return orderDiff;
        const timeDiff =
          new Date(b.updated_at || b.created_at || 0).getTime() -
          new Date(a.updated_at || a.created_at || 0).getTime();
        if (timeDiff !== 0) return timeDiff;
        return a.tipo_documento.localeCompare(b.tipo_documento, 'pt-BR');
      }
    );

    const approvedCount = allDocs.filter((d) => d.status === 'Aprovado').length;
    const hasRejectedDoc = allDocs.some(
      (d) => d.status === 'Reprovado/Ilegível'
    );
    const assumedAttendance = Boolean(activeTriage?.conversa_bot.bot_pausado);
    const needsHelp =
      !assumedAttendance &&
      Boolean(
        (activeTriage &&
          (activeTriage.status_triagem === 'Intervenção Manual' ||
            Boolean(activeTriage.conversa_bot.alerta_dificuldade))) ||
          (activeTriage && hasRejectedDoc)
      );
    const inCollection = Boolean(
      activeTriage &&
        !needsHelp &&
        !assumedAttendance &&
        activeTriage.status_triagem === 'Coleta em Andamento'
    );

    const timestamps = [
      ...allDocs.map((d) => d.updated_at || d.created_at),
      ...triagens.map((t) => t.updated_at || t.created_at),
    ]
      .filter(Boolean)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    entries.push({
      cliente,
      activeTriage,
      triagens,
      documentos: allDocs,
      approvedCount,
      needsHelp,
      assumedAttendance,
      inCollection,
      lastActivityAt: timestamps[0] ?? null,
    });
  }

  return entries.sort((a, b) => {
    const rank = (e: ClientWorkspaceEntry) =>
      e.needsHelp
        ? 4
        : e.assumedAttendance
          ? 3
          : e.approvedCount > 0 || e.documentos.length > 0
            ? 2
            : e.inCollection
              ? 1
              : 0;
    const rankDiff = rank(b) - rank(a);
    if (rankDiff !== 0) return rankDiff;
    if (a.lastActivityAt && b.lastActivityAt) {
      const timeDiff =
        new Date(b.lastActivityAt).getTime() -
        new Date(a.lastActivityAt).getTime();
      if (timeDiff !== 0) return timeDiff;
    }
    return a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR');
  });
}

export function mapTriageCaseFromAPI(
  data: SessaoTriagemAPIResponse
): TriageCase {
  return {
    id: data.id,
    protocolo: data.protocolo,
    cliente: mapClienteFromAPI(data.cliente),
    processo: data.processo ? mapProcessoFromAPI(data.processo) : null,
    area_motivo: data.area_motivo,
    status_triagem: mapTriageStatusFromAPI(data.status_triagem),
    conversa_bot: {
      motivo_relatado: data.motivo_relatado || '',
      ultima_mensagem: data.ultima_mensagem || '',
      horario_ultima_mensagem: formatRelativeMessageTime(
        data.ultima_mensagem_em || data.updated_at
      ),
      alerta_dificuldade: data.alerta_dificuldade || undefined,
      bot_pausado: Boolean(data.bot_pausado),
    },
    documentos: (data.documentos || []).map(mapDocumentoFromAPI),
    arquivado: Boolean(data.arquivado),
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
}


/** A esteira contém apenas atendimentos abertos, nunca o arquivo histórico do cliente. */
export function buildIntakeWorkspaceEntries(clients: Cliente[], documents: Documento[], cases: TriageCase[]): ClientWorkspaceEntry[] {
  const activeCases = cases.filter(item => !item.arquivado && item.status_triagem !== 'Concluído');
  const activeIds = new Set(activeCases.map(item => item.id));
  const activeDocuments = documents.filter(doc => Boolean(doc.triagem_id && activeIds.has(doc.triagem_id)));
  return buildClientWorkspaceEntries(clients, activeDocuments, activeCases).filter(entry => entry.activeTriage !== null);
}
