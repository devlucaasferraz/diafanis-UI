import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
  cleanup,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TriageContainer } from './TriageContainer';
import {
  initialTriageCases,
  registeredClients,
  availableProcesses,
} from './mock-data';
import {
  buildClientWorkspaceEntries,
  buildIntakeWorkspaceEntries,
  buildHandoffMessage,
  buildWhatsAppUrl,
  computeMetrics,
  deriveTriageStatusFromDocuments,
  formatPhoneBR,
  mapTriageCaseFromAPI,
  summarizeCnj,
} from './utils';
import type { Documento, TriageCase } from './types';
import * as api from './api';

vi.mock('@/features/auth/AuthContext', () => ({
  useOptionalAuth: () => ({
    user: { nome: 'Lucas Ferraz' },
    escritorio: { nome: 'Silva & Associados' },
  }),
}));

vi.mock('./api', () => ({
  listarTriagens: vi.fn(),
  listarDocumentos: vi.fn(),
  listarHistoricoTriagem: vi.fn(),
  criarDocumentoManual: vi.fn(),
  vincularProcessoTriagem: vi.fn(),
  alternarBotTriagem: vi.fn(),
  concluirTriagem: vi.fn(),
  aprovarDocumento: vi.fn(),
  reprovarDocumento: vi.fn(),
  uploadDocumento: vi.fn(),
  obterArquivoDocumento: vi.fn(),
  listarClientes: vi.fn(),
  criarCliente: vi.fn(),
  listarProcessos: vi.fn(),
  criarProcesso: vi.fn(),
}));

function cloneCases(cases: TriageCase[]): TriageCase[] {
  return JSON.parse(JSON.stringify(cases));
}

function collectAllDocs(cases: TriageCase[]): Documento[] {
  return cases.flatMap((c) =>
    c.documentos.map((d) => ({ ...d, triagem_id: c.id }))
  );
}

describe('Documentos & Triagem — Utilitários', () => {
  it('monta mensagem personalizada de WhatsApp com cliente, advogado e escritório', () => {
    expect(
      buildHandoffMessage('João Santos', 'Lucas Ferraz', 'Silva & Associados')
    ).toBe(
      'Olá João, sou o Dr. Lucas Ferraz do escritório Silva & Associados. Vou assumir o seu atendimento a partir de agora.'
    );
    expect(
      buildHandoffMessage('Maria Oliveira', 'Dra. Ana Costa', 'Diafanís')
    ).toBe(
      'Olá Maria, sou Dra. Ana Costa do escritório Diafanís. Vou assumir o seu atendimento a partir de agora.'
    );
  });

  it('formata telefones, resume CNJ, gera URL WhatsApp e calcula métricas', () => {
    expect(formatPhoneBR('5551998234112')).toBe('(51) 99823-4112');
    expect(summarizeCnj('5012849-73.2026.4.04.7100')).toBe('5012849-73.2026...');
    expect(buildWhatsAppUrl('5551998234112', 'Olá Maria')).toContain(
      'https://wa.me/5551998234112?text='
    );
    expect(computeMetrics(initialTriageCases).totalActive).toBe(21);
    expect(deriveTriageStatusFromDocuments(initialTriageCases[0])).toBe(
      'Intervenção Manual'
    );
  });

  it('agrupa documentos persistidos e estado de ajuda por cliente, priorizando quem solicitou ajuda', () => {
    const entries = buildClientWorkspaceEntries(
      registeredClients,
      collectAllDocs(initialTriageCases.slice(0, 3)),
      initialTriageCases.slice(0, 3)
    );
    expect(entries[0].needsHelp).toBe(true);
    expect(entries[0].cliente.id).toBe('cli-01');
  });

  it('mantém fora da esteira clientes sem coleta e documentos de coletas encerradas', () => {
    const active = cloneCases(initialTriageCases.slice(0, 1));
    const archived = { ...active[0], id: 'old', arquivado: true, status_triagem: 'Concluído' as const };
    const oldDoc: Documento = { ...active[0].documentos[0], id: 'old-doc', triagem_id: 'old', status: 'Reprovado/Ilegível' };
    archived.documentos = [oldDoc];
    const entries = buildIntakeWorkspaceEntries(registeredClients, [oldDoc], [...active, archived]);
    expect(entries).toHaveLength(1);
    expect(entries[0].triagens.map(item => item.id)).toEqual([active[0].id]);
    expect(entries[0].documentos.some(doc => doc.id === 'old-doc')).toBe(false);
  });

  it('mapeia corretamente o payload da API para TriageCase', () => {
    const mapped = mapTriageCaseFromAPI({
      id: 'tri-api-1',
      protocolo: 'TRI-2026-001',
      cliente: {
        id: 'cli-1',
        nome: 'Maria Silva',
        cpf: '12345678901',
        telefone_whatsapp: '5551998234112',
      },
      processo: {
        id: 'proc-1',
        numero_processo: '5012849-73.2026.4.04.7100',
        vara: '2ª Vara Federal',
        comarca_nome: 'Porto Alegre/RS',
      },
      area_motivo: 'BPC/LOAS',
      status_triagem: 'PRONTO_PARA_ANALISE',
      motivo_relatado: 'Relato inicial',
      ultima_mensagem: 'Enviei os arquivos',
      ultima_mensagem_em: '2026-10-18T10:15:00Z',
      bot_pausado: false,
      arquivado: false,
      documentos: [
        {
          id: 'doc-1',
          cliente: 'cli-1',
          processo: 'proc-1',
          triagem: 'tri-api-1',
          nome: 'rg.pdf',
          tipo_documento: 'RG / CPF',
          url_arquivo: '/api/documentos/doc-1/download/',
          formato: 'pdf',
          tamanho: '500 KB',
          status: 'APROVADO',
          created_at: '2026-10-18T10:00:00Z',
          updated_at: '2026-10-18T10:10:00Z',
        },
      ],
      created_at: '2026-10-18T10:00:00Z',
      updated_at: '2026-10-18T10:15:00Z',
    });

    expect(mapped.cliente.cpf).toBe('123.456.789-01');
    expect(mapped.documentos[0].status).toBe('Aprovado');
  });
});

describe('Documentos Prisma — Fluxo passivo por cliente, upload arrastável e transição para WhatsApp', () => {
  let dbCases: TriageCase[];
  let dbDocs: Documento[];

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as MediaQueryList
    );

    dbCases = cloneCases(initialTriageCases.slice(0, 4));
    const archivedApprovedDoc: Documento = {
      id: 'doc-archived-901',
      cliente_id: 'cli-01',
      processo_id: 'proc-101',
      triagem_id: 'tri-archived-01',
      nome: 'procuracao_assinada_2025.pdf',
      tipo_documento: 'Procuração Assinada (Histórico)',
      url_arquivo: '/api/documentos/doc-archived-901/download/',
      formato: 'pdf',
      tamanho: '420 KB',
      status: 'Aprovado',
      created_at: '2025-11-12T10:00:00Z',
      updated_at: '2025-11-12T10:00:00Z',
    };
    dbDocs = [archivedApprovedDoc, ...collectAllDocs(dbCases)];

    vi.mocked(api.obterArquivoDocumento).mockRejectedValue(
      new Error('Arquivo não disponível na fixture.')
    );
    vi.mocked(api.listarTriagens).mockImplementation(async () =>
      cloneCases(dbCases)
    );
    vi.mocked(api.listarDocumentos).mockImplementation(async () =>
      JSON.parse(JSON.stringify(dbDocs))
    );
    vi.mocked(api.listarHistoricoTriagem).mockResolvedValue([
      {
        id: 'hist-01',
        triagem_id: 'tri-01',
        documento_id: null,
        tipo: 'SESSAO_CRIADA',
        mensagem: 'Bot Diafanís iniciou a coleta de documentos.',
        enviado_whatsapp: false,
        created_at: '2026-10-18T09:00:00Z',
      },
    ]);
    vi.mocked(api.listarClientes).mockResolvedValue([...registeredClients]);
    vi.mocked(api.listarProcessos).mockResolvedValue([...availableProcesses]);

    vi.mocked(api.criarDocumentoManual).mockImplementation(async (payload) => {
      const created: Documento = {
        id: 'doc-manual-101',
        cliente_id: payload.cliente,
        processo_id: payload.processo ?? null,
        triagem_id: payload.triagem ?? null,
        nome: payload.arquivo.name,
        tipo_documento: payload.tipo_documento,
        url_arquivo: '/api/documentos/doc-manual-101/download/',
        formato: 'pdf',
        tamanho: '12 KB',
        status: 'Pendente',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      };
      dbDocs = [created, ...dbDocs];
      return created;
    });

    vi.mocked(api.aprovarDocumento).mockImplementation(async (docId) => {
      const foundCase = dbCases.find((c) =>
        c.documentos.some((d) => d.id === docId)
      );
      if (foundCase) {
        foundCase.documentos = foundCase.documentos.map((d) =>
          d.id === docId
            ? { ...d, status: 'Aprovado', motivo_reprovacao: undefined }
            : d
        );
        foundCase.status_triagem = deriveTriageStatusFromDocuments(foundCase);
      }
      dbDocs = dbDocs.map((d) =>
        d.id === docId
          ? { ...d, status: 'Aprovado', motivo_reprovacao: undefined }
          : d
      );
      const doc = dbDocs.find((d) => d.id === docId)!;
      return {
        documento: { ...doc },
        triagem: foundCase ? cloneCases([foundCase])[0] : null,
      };
    });

    vi.mocked(api.reprovarDocumento).mockImplementation(
      async (docId, reason) => {
        const foundCase = dbCases.find((c) =>
          c.documentos.some((d) => d.id === docId)
        );
        if (foundCase) {
          foundCase.documentos = foundCase.documentos.map((d) =>
            d.id === docId
              ? { ...d, status: 'Reprovado/Ilegível', motivo_reprovacao: reason }
              : d
          );
          foundCase.status_triagem = 'Intervenção Manual';
        }
        dbDocs = dbDocs.map((d) =>
          d.id === docId
            ? { ...d, status: 'Reprovado/Ilegível', motivo_reprovacao: reason }
            : d
        );
        const doc = dbDocs.find((d) => d.id === docId)!;
        return {
          documento: { ...doc },
          triagem: foundCase ? cloneCases([foundCase])[0] : null,
        };
      }
    );

    vi.mocked(api.alternarBotTriagem).mockImplementation(
      async (caseId, botPausado) => {
        const foundCase = dbCases.find((c) => c.id === caseId)!;
        foundCase.conversa_bot.bot_pausado = botPausado;
        return cloneCases([foundCase])[0];
      }
    );

    vi.mocked(api.vincularProcessoTriagem).mockImplementation(
      async (caseId, processId) => {
        const foundCase = dbCases.find((c) => c.id === caseId)!;
        const foundProc = availableProcesses.find((p) => p.id === processId)!;
        foundCase.processo = foundProc;
        return cloneCases([foundCase])[0];
      }
    );

    vi.mocked(api.concluirTriagem).mockImplementation(async (caseId) => {
      const foundCase = dbCases.find((c) => c.id === caseId)!;
      foundCase.arquivado = true;
      foundCase.status_triagem = 'Concluído';
      return cloneCases([foundCase])[0];
    });
  });

  it('exibe visão única por cliente sem botão de criar triagem, destaca quem solicitou ajuda e executa transição para o WhatsApp com saudação do advogado', async () => {
    const user = userEvent.setup();
    render(<TriageContainer />);

    // Não existe botão manual de criar triagem no cabeçalho
    expect(
      await screen.findByRole('heading', { name: 'Atendimento' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Nova coleta/i })
    ).not.toBeInTheDocument();

    // A notificação pertence ao sino global; a esteira mantém a seleção pela lista.
    expect(screen.queryByRole('button', { name: /precisa de ajuda/i })).not.toBeInTheDocument();
    const helpClient = await screen.findByRole('button', {
      name: /Maria de Lourdes Conceição Solicitou ajuda/i,
    });
    await user.click(helpClient);

    // A esteira mostra o resumo ativo, sem misturar o arquivo histórico
    expect(screen.getByText('Resumo do atendimento')).toBeInTheDocument();
    expect(screen.queryByText('Procuração Assinada (Histórico)')).not.toBeInTheDocument();

    // Assumir atendimento pausa bot na API e dispara animação de redirecionamento para WhatsApp Web
    await user.click(
      screen.getByRole('button', { name: 'Assumir atendimento' })
    );
    await waitFor(() => {
      expect(api.alternarBotTriagem).toHaveBeenCalledWith(
        'tri-01',
        true,
        expect.stringContaining('Lucas Ferraz')
      );
    });

    const redirectDialog = await screen.findByRole('dialog');
    expect(
      within(redirectDialog).getByText('Abrindo o WhatsApp')
    ).toBeInTheDocument();
    const expectedMessage =
      'Olá Maria, sou o Dr. Lucas Ferraz do escritório Silva & Associados. Vou assumir o seu atendimento a partir de agora.';
    expect(within(redirectDialog).getByText(expectedMessage)).toBeInTheDocument();

    await waitFor(() => {
      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining(encodeURIComponent(expectedMessage)),
        '_blank',
        'noopener,noreferrer'
      );
    });
  });

  it('permite cadastrar documento manualmente por arrastar e soltar na pasta do cliente', async () => {
    const user = userEvent.setup();
    render(<TriageContainer initialClientId="cli-01" />);

    expect(
      await screen.findByRole('heading', { name: 'Maria de Lourdes Conceição' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Adicionar documento' }));
    const dropzone = screen.getByRole('button', {
      name: /Arrastar ou selecionar documento para Maria de Lourdes Conceição/i,
    });
    const pdfFile = new File(['%PDF-1.4'], 'procuracao_helena.pdf', {
      type: 'application/pdf',
    });

    fireEvent.drop(dropzone, {
      dataTransfer: { files: [pdfFile] },
    });

    expect(screen.getByText('procuracao_helena.pdf')).toBeInTheDocument();
    const typeInput = screen.getByLabelText('Tipo do documento');
    fireEvent.change(typeInput, { target: { value: 'Procuração' } });

    await user.click(screen.getByRole('button', { name: 'Salvar documento' }));

    await waitFor(() => {
      expect(api.criarDocumentoManual).toHaveBeenCalledWith({
        cliente: 'cli-01',
        tipo_documento: 'Procuração',
        arquivo: pdfFile,
        processo: null,
        triagem: 'tri-01',
        status: 'PENDENTE',
      });
      expect(screen.getByText('Procuração')).toBeInTheDocument();
    });
  });

  it('abre prévia autenticada por blob e aprova/reprova documentos dentro da pasta do cliente', async () => {
    const user = userEvent.setup();
    vi.mocked(api.obterArquivoDocumento).mockResolvedValue(
      new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    );
    const createUrl = vi.fn(() => 'blob:doc-autenticado');
    const revokeUrl = vi.fn();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = createUrl;
        static revokeObjectURL = revokeUrl;
      }
    );

    try {
      render(<TriageContainer initialClientId="cli-01" />);

      expect(
        await screen.findByText('RG / CPF')
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: 'Visualizar RG / CPF',
        })
      );
      const previewDialog = await screen.findByRole('dialog');
      expect(
        await within(previewDialog).findByRole('link', {
          name: 'Baixar original',
        })
      ).toHaveAttribute('href', 'blob:doc-autenticado');
      await user.click(
        within(previewDialog).getByRole('button', {
          name: 'Fechar prévia do documento',
        })
      );

      // Reprovar documento via menu discreto
      await user.click(
        screen.getByRole('button', { name: 'Mais ações para RG / CPF' })
      );
      await user.click(
        screen.getByRole('menuitem', { name: 'Reprovar RG / CPF' })
      );
      await user.click(
        screen.getByRole('button', { name: 'Confirmar reprovação' })
      );
      await waitFor(() => {
        expect(api.reprovarDocumento).toHaveBeenCalledWith(
          'doc-101',
          expect.any(String),
          false
        );
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('alerta quando clientId da URL não existe e não mascara erro da API', async () => {
    render(<TriageContainer initialClientId="inexistente" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nenhum atendimento em andamento para este cliente.'
    );
    cleanup();

    vi.mocked(api.listarDocumentos).mockRejectedValueOnce(
      new Error('Falha ao carregar documentos.')
    );
    render(<TriageContainer />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha ao carregar documentos.'
    );
  });
});
