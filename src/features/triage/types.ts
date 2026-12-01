export type DocumentStatus =
  | 'Aprovado'
  | 'Em Análise'
  | 'Reprovado/Ilegível'
  | 'Pendente';

export type DocumentStatusAPI =
  | 'APROVADO'
  | 'EM_ANALISE'
  | 'REPROVADO'
  | 'PENDENTE';

export type TriageStatus =
  | 'Pronto para Análise'
  | 'Intervenção Manual'
  | 'Coleta em Andamento'
  | 'Concluído';

export type TriageStatusAPI =
  | 'PRONTO_PARA_ANALISE'
  | 'INTERVENCAO_MANUAL'
  | 'COLETA_EM_ANDAMENTO'
  | 'CONCLUIDO';

export type TriageViewTab = 'triage' | 'clients';

export type TriageFilterTab =
  | 'all'
  | 'collection'
  | 'ready'
  | 'manual';

export type ProcessFilterType =
  | 'all'
  | 'leads'
  | 'ongoing';

export interface Cliente {
  id: string;
  nome: string;
  cpf: string;
  cnpj?: string | null;
  tipo_pessoa?: 'PF' | 'PJ';
  telefone: string;
  avatarUrl?: string;
}

export interface Processo {
  id: string;
  numero_cnj: string;
  vara: string;
  comarca?: string;
  cliente_id?: string;
}

export interface Documento {
  id: string;
  cliente_id: string;
  processo_id: string | null;
  triagem_id?: string | null;
  nome: string;
  tipo_documento: string;
  url_arquivo: string;
  formato: 'pdf' | 'image';
  tamanho?: string;
  status: DocumentStatus;
  motivo_reprovacao?: string;
  created_at: string;
  updated_at: string;
}

export interface HistoricoTriagemEvent {
  id: string;
  triagem_id: string;
  documento_id: string | null;
  tipo: string;
  mensagem: string;
  enviado_whatsapp: boolean;
  created_at: string;
}

export interface ClientDocumentGroup {
  cliente: Cliente;
  documentos: Documento[];
  lastUpdatedAt: string | null;
}

export type ClientDocumentsFilter =
  | 'all'
  | 'help'
  | 'approved'
  | 'collecting';

export interface ClientWorkspaceEntry {
  cliente: Cliente;
  activeTriage: TriageCase | null;
  triagens: TriageCase[];
  documentos: Documento[];
  approvedCount: number;
  needsHelp: boolean;
  assumedAttendance: boolean;
  inCollection: boolean;
  lastActivityAt: string | null;
}

export interface BotConversationSummary {
  motivo_relatado: string;
  ultima_mensagem: string;
  horario_ultima_mensagem: string;
  alerta_dificuldade?: string;
  bot_pausado: boolean;
}

export interface TriageCase {
  id: string;
  protocolo: string;
  cliente: Cliente;
  processo: Processo | null;
  area_motivo: string;
  status_triagem: TriageStatus;
  conversa_bot: BotConversationSummary;
  documentos: Documento[];
  arquivado: boolean;
  created_at: string;
  updated_at: string;
}

export type LegalPackageId =
  | 'aposentadoria'
  | 'bpc_loas'
  | 'auxilio_doenca'
  | 'trabalhista'
  | 'civel';

export interface LegalPackage {
  id: LegalPackageId;
  nome: string;
  area_motivo: string;
  descricao: string;
  documentos_padrao: string[];
}

export interface ClienteAPIResponse {
  id: string;
  nome: string;
  cpf: string | null;
  cnpj?: string | null;
  tipo_pessoa?: 'PF' | 'PJ';
  telefone_whatsapp: string;
  data_nascimento?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProcessoAPIResponse {
  id: string;
  numero_processo: string | null;
  cliente?: string;
  responsavel?: string | null;
  comarca?: string | null;
  comarca_nome?: string | null;
  vara?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DocumentoAPIResponse {
  id: string;
  cliente: string;
  processo: string | null;
  triagem?: string | null;
  nome: string;
  tipo_documento: string;
  arquivo?: string | null;
  url_arquivo: string;
  formato: 'pdf' | 'image';
  tamanho?: string;
  status: DocumentStatusAPI | string;
  motivo_reprovacao?: string;
  created_at: string;
  updated_at: string;
}

export interface SessaoTriagemAPIResponse {
  id: string;
  protocolo: string;
  cliente: ClienteAPIResponse;
  processo: ProcessoAPIResponse | null;
  area_motivo: string;
  status_triagem: TriageStatusAPI | string;
  motivo_relatado: string;
  ultima_mensagem: string;
  ultima_mensagem_em: string | null;
  alerta_dificuldade?: string;
  bot_pausado: boolean;
  arquivado: boolean;
  documentos: DocumentoAPIResponse[];
  created_at: string;
  updated_at: string;
}

export interface HistoricoTriagemAPIResponse {
  id: string;
  triagem: string;
  documento: string | null;
  tipo: string;
  mensagem: string;
  enviado_whatsapp: boolean;
  created_at: string;
}

export interface DocumentoActionAPIResponse {
  documento: DocumentoAPIResponse;
  triagem: SessaoTriagemAPIResponse | null;
}
