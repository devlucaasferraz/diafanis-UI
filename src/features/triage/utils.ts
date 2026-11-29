import {
  Cliente,
  ClienteAPIResponse,
  Documento,
  DocumentoAPIResponse,
  DocumentStatus,
  LegalPackage,
  Processo,
  ProcessoAPIResponse,
  SessaoTriagemAPIResponse,
  TriageCase,
  TriageStatus,
} from './types';
import { getApiBaseUrl, isBrowserWithProxy } from '@/shared/api';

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
  if (url.startsWith('/') && !isBrowserWithProxy()) {
    return `${getApiBaseUrl()}${url}`;
  }
  return url;
}

export function mapClienteFromAPI(data: ClienteAPIResponse): Cliente {
  return {
    id: data.id,
    nome: data.nome,
    cpf: formatCpfBR(data.cpf),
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
  return {
    id: data.id,
    cliente_id: data.cliente,
    processo_id: data.processo,
    nome: data.nome || 'Aguardando envio pelo cliente',
    tipo_documento: data.tipo_documento,
    url_arquivo: resolveDocumentUrl(data.url_arquivo),
    formato: data.formato === 'image' ? 'image' : 'pdf',
    tamanho: data.tamanho || undefined,
    status: mapDocumentStatusFromAPI(data.status),
    motivo_reprovacao: data.motivo_reprovacao || undefined,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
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
