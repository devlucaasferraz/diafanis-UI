import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { TriageContainer } from './TriageContainer';
import {
  initialTriageCases,
  registeredClients,
  availableProcesses,
} from './mock-data';
import {
  computeMetrics,
  formatPhoneBR,
  summarizeCnj,
  buildWhatsAppUrl,
  deriveTriageStatusFromDocuments,
  mapTriageCaseFromAPI,
  groupApprovedDocumentsByClient,
} from './utils';
import type { Documento, TriageCase } from './types';
import * as api from './api';

vi.mock('./api', () => ({
  listarTriagens: vi.fn(),
  listarDocumentos: vi.fn(),
  listarHistoricoTriagem: vi.fn(),
  criarTriagem: vi.fn(),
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

function collectApprovedDocs(cases: TriageCase[]): Documento[] {
  return cases.flatMap((c) =>
    c.documentos
      .filter((d) => d.status === 'Aprovado')
      .map((d) => ({ ...d, triagem_id: c.id }))
  );
}

describe('Triage Utilities & Calculations', () => {
  it('deve calcular corretamente as métricas dos 3 indicadores e filtros', () => {
    const metrics = computeMetrics(initialTriageCases);
    expect(metrics.totalActive).toBe(21);
    expect(metrics.inCollectionCount).toBe(7);
    expect(metrics.readyForAnalysisCount).toBe(7);
    expect(metrics.manualInterventionCount).toBe(7);
    expect(metrics.leadsCount).toBe(9);
    expect(metrics.ongoingCount).toBe(12);
  });

  it('deve formatar telefones, resumir número CNJ e gerar URL do WhatsApp', () => {
    expect(formatPhoneBR('5551998234112')).toBe('(51) 99823-4112');
    expect(summarizeCnj('5012849-73.2026.4.04.7100')).toBe('5012849-73.2026...');
    expect(buildWhatsAppUrl('5551998234112', 'Olá Maria')).toContain(
      'https://wa.me/5551998234112?text='
    );
  });

  it('deve derivar o status da triagem a partir dos documentos e estado do bot', () => {
    const readyCase = initialTriageCases[2];
    expect(deriveTriageStatusFromDocuments(readyCase)).toBe('Pronto para Análise');

    const manualCase = initialTriageCases[0];
    expect(deriveTriageStatusFromDocuments(manualCase)).toBe('Intervenção Manual');
  });

  it('deve agrupar documentos aprovados por cliente separando de pendentes e priorizando clientes com acervo', () => {
    const docs: Documento[] = [
      {
        id: 'd-old',
        cliente_id: 'cli-02',
        processo_id: null,
        triagem_id: 'tri-archived',
        nome: 'rg_antigo.pdf',
        tipo_documento: 'RG / CPF',
        url_arquivo: '/api/documentos/d-old/download/',
        formato: 'pdf',
        status: 'Aprovado',
        created_at: '2026-08-10T10:00:00Z',
        updated_at: '2026-08-10T10:00:00Z',
      },
      {
        id: 'd-pending',
        cliente_id: 'cli-01',
        processo_id: null,
        nome: 'pendente.pdf',
        tipo_documento: 'Comprovante',
        url_arquivo: '',
        formato: 'pdf',
        status: 'Pendente',
        created_at: '2026-10-10T10:00:00Z',
        updated_at: '2026-10-10T10:00:00Z',
      },
      {
        id: 'd-new',
        cliente_id: 'cli-02',
        processo_id: 'proc-101',
        triagem_id: null,
        nome: 'procuracao.pdf',
        tipo_documento: 'Procuração',
        url_arquivo: '/api/documentos/d-new/download/',
        formato: 'pdf',
        status: 'Aprovado',
        created_at: '2026-11-20T10:00:00Z',
        updated_at: '2026-11-20T10:00:00Z',
      },
    ];

    const groups = groupApprovedDocumentsByClient(
      registeredClients.slice(0, 3),
      docs
    );
    expect(groups[0].cliente.id).toBe('cli-02');
    expect(groups[0].documentos.map((d) => d.id)).toEqual(['d-new', 'd-old']);
    expect(groups.find((g) => g.cliente.id === 'cli-01')?.documentos).toEqual([]);
  });

  it('deve mapear corretamente o payload da API para TriageCase', () => {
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
    expect(mapped.processo?.numero_cnj).toBe('5012849-73.2026.4.04.7100');
    expect(mapped.status_triagem).toBe('Pronto para Análise');
    expect(mapped.documentos[0].status).toBe('Aprovado');
    expect(mapped.documentos[0].triagem_id).toBe('tri-api-1');
  });
});

describe('Documentos Prisma — Triagem e Acervo por Cliente Integrados à API', () => {
  let dbCases: TriageCase[];
  let dbApprovedDocs: Documento[];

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
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as MediaQueryList
    );

    dbCases = cloneCases(initialTriageCases);
    // Documento aprovado pertencente a triagem já arquivada/concluída (fora da fila ativa de triagem)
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
    dbApprovedDocs = [archivedApprovedDoc, ...collectApprovedDocs(dbCases)];

    vi.mocked(api.obterArquivoDocumento).mockRejectedValue(
      new Error('Arquivo não disponível na fixture.')
    );
    vi.mocked(api.listarTriagens).mockImplementation(async () =>
      cloneCases(dbCases)
    );
    vi.mocked(api.listarDocumentos).mockImplementation(async () =>
      JSON.parse(JSON.stringify(dbApprovedDocs))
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

    vi.mocked(api.aprovarDocumento).mockImplementation(async (docId) => {
      const foundCase = dbCases.find((c) =>
        c.documentos.some((d) => d.id === docId)
      )!;
      foundCase.documentos = foundCase.documentos.map((d) =>
        d.id === docId
          ? { ...d, status: 'Aprovado', motivo_reprovacao: undefined }
          : d
      );
      foundCase.status_triagem = deriveTriageStatusFromDocuments(foundCase);
      const doc = foundCase.documentos.find((d) => d.id === docId)!;
      dbApprovedDocs = [
        { ...doc, triagem_id: foundCase.id },
        ...dbApprovedDocs.filter((d) => d.id !== doc.id),
      ];
      return { documento: { ...doc }, triagem: cloneCases([foundCase])[0] };
    });

    vi.mocked(api.reprovarDocumento).mockImplementation(
      async (docId, reason, notify) => {
        const foundCase = dbCases.find((c) =>
          c.documentos.some((d) => d.id === docId)
        )!;
        foundCase.documentos = foundCase.documentos.map((d) =>
          d.id === docId
            ? { ...d, status: 'Reprovado/Ilegível', motivo_reprovacao: reason }
            : d
        );
        foundCase.status_triagem = 'Intervenção Manual';
        if (notify) {
          foundCase.conversa_bot.ultima_mensagem = `[Solicitação de reenvio enviada]: ${reason}`;
        }
        dbApprovedDocs = dbApprovedDocs.filter((d) => d.id !== docId);
        const doc = foundCase.documentos.find((d) => d.id === docId)!;
        return { documento: { ...doc }, triagem: cloneCases([foundCase])[0] };
      }
    );

    vi.mocked(api.uploadDocumento).mockImplementation(async (docId, file) => {
      const foundCase = dbCases.find((c) =>
        c.documentos.some((d) => d.id === docId)
      )!;
      foundCase.documentos = foundCase.documentos.map((d) =>
        d.id === docId
          ? {
              ...d,
              nome: file.name,
              url_arquivo: `/api/documentos/${docId}/download/`,
              formato: /\.(jpg|jpeg|png|webp)$/i.test(file.name)
                ? 'image'
                : 'pdf',
              tamanho: '1.1 MB',
              status: 'Aprovado',
              motivo_reprovacao: undefined,
            }
          : d
      );
      foundCase.status_triagem = deriveTriageStatusFromDocuments(foundCase);
      const doc = foundCase.documentos.find((d) => d.id === docId)!;
      dbApprovedDocs = [
        { ...doc, triagem_id: foundCase.id },
        ...dbApprovedDocs.filter((d) => d.id !== doc.id),
      ];
      return { documento: { ...doc }, triagem: cloneCases([foundCase])[0] };
    });

    vi.mocked(api.vincularProcessoTriagem).mockImplementation(
      async (caseId, processId) => {
        const foundCase = dbCases.find((c) => c.id === caseId)!;
        const foundProc = availableProcesses.find((p) => p.id === processId)!;
        foundCase.processo = foundProc;
        foundCase.documentos = foundCase.documentos.map((d) => ({
          ...d,
          processo_id: foundProc.id,
        }));
        return cloneCases([foundCase])[0];
      }
    );

    vi.mocked(api.alternarBotTriagem).mockImplementation(
      async (caseId, botPausado) => {
        const foundCase = dbCases.find((c) => c.id === caseId)!;
        foundCase.conversa_bot.bot_pausado = botPausado;
        foundCase.status_triagem = botPausado
          ? 'Intervenção Manual'
          : deriveTriageStatusFromDocuments(foundCase);
        return cloneCases([foundCase])[0];
      }
    );

    vi.mocked(api.concluirTriagem).mockImplementation(async (caseId) => {
      const foundCase = dbCases.find((c) => c.id === caseId)!;
      foundCase.arquivado = true;
      foundCase.status_triagem = 'Concluído';
      return cloneCases([foundCase])[0];
    });

    vi.mocked(api.criarTriagem).mockImplementation(async (payload) => {
      const client = registeredClients.find((c) => c.id === payload.cliente)!;
      const proc = payload.processo
        ? availableProcesses.find((p) => p.id === payload.processo) || null
        : null;
      const nowIso = new Date().toISOString();
      const created: TriageCase = {
        id: 'tri-created-1',
        protocolo: 'TRI-2026-099',
        cliente: client,
        processo: proc,
        area_motivo: payload.area_motivo,
        status_triagem: 'Coleta em Andamento',
        conversa_bot: {
          motivo_relatado: `Coleta iniciada para ${payload.area_motivo}`,
          ultima_mensagem: 'Coleta registrada sem envio automático.',
          horario_ultima_mensagem: 'Agora mesmo',
          bot_pausado: false,
        },
        documentos: payload.documentos_solicitados.map((tipo, i) => ({
          id: `doc-new-${i}`,
          cliente_id: client.id,
          processo_id: proc ? proc.id : null,
          nome: 'Aguardando envio pelo cliente',
          tipo_documento: tipo,
          url_arquivo: '',
          formato: 'pdf',
          status: 'Pendente',
          created_at: nowIso,
          updated_at: nowIso,
        })),
        arquivado: false,
        created_at: nowIso,
        updated_at: nowIso,
      };
      dbCases = [created, ...dbCases];
      return cloneCases([created])[0];
    });
  });

  it('carrega triagens e documentos aprovados da API e exibe as duas visões (Triagem e Por cliente)', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(
        screen.getByText('Maria de Lourdes Conceição')
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { name: 'Documentos' })
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Triagem/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: /Por cliente/i })).toHaveAttribute(
      'aria-selected',
      'false'
    );
    expect(screen.getByTestId('metric-in-collection')).toHaveTextContent('7');
    expect(screen.getByTestId('metric-ready-analysis')).toHaveTextContent('7');
    expect(screen.getByTestId('metric-manual-intervention')).toHaveTextContent(
      '7'
    );
    expect(api.listarTriagens).toHaveBeenCalledTimes(1);
    expect(api.listarDocumentos).toHaveBeenCalledWith({ status: 'APROVADO' });
  });

  it('pagina as triagens e filtra por situação e fase processual', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(
        screen.getByText('Maria de Lourdes Conceição')
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Mostrando 1–6 de 21 atendimentos/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(
      screen.getByText(/Mostrando 7–12 de 21 atendimentos/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Em coleta/i }));
    expect(screen.getByText('João Batista Oliveira Filho')).toBeInTheDocument();
    expect(
      screen.queryByText('Maria de Lourdes Conceição')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Todos/i }));
    fireEvent.change(screen.getByLabelText(/Filtrar por fase processual/i), {
      target: { value: 'leads' },
    });
    expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    expect(
      screen.queryByText('Sebastião Ferreira dos Santos')
    ).not.toBeInTheDocument();
  });

  it('abre o detalhe da triagem, carrega histórico real, aprova documento e faz upload manual', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(
        screen.getByText('Sebastião Ferreira dos Santos')
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Sebastião Ferreira dos Santos'));

    expect(
      await screen.findByText(/Bot Diafanís iniciou a coleta de documentos\./i)
    ).toBeInTheDocument();
    expect(api.listarHistoricoTriagem).toHaveBeenCalledWith(
      'tri-02',
      expect.any(AbortSignal)
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Aprovar Extrato CNIS Completo' })
    );

    await waitFor(() => {
      expect(api.aprovarDocumento).toHaveBeenCalledWith('doc-203');
      expect(
        screen.getByText(
          /Documento aprovado e disponibilizado no acervo permanente do cliente/i
        )
      ).toBeInTheDocument();
    });

    const fileInput = screen.getByTestId(
      'manual-file-input'
    ) as HTMLInputElement;
    const mockFile = new File(['conteudo-pdf'], 'cnis_manual.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [mockFile] } });

    await waitFor(() => {
      expect(api.uploadDocumento).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/Arquivo "cnis_manual\.pdf" anexado manualmente/i)
      ).toBeInTheDocument();
    });

    // Documento recém-aprovado aparece imediatamente no acervo "Por cliente"
    fireEvent.click(screen.getByRole('button', { name: /Acervo do cliente/i }));
    expect(
      await screen.findByText('Extrato CNIS Completo')
    ).toBeInTheDocument();
  });

  it('reprova documento com envio automático WhatsApp desabilitado e remove do acervo aprovado', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(
        screen.getByText('Maria de Lourdes Conceição')
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Maria de Lourdes Conceição'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Reprovar RG / CPF' })
    );

    expect(
      screen.getByRole('checkbox', {
        name: /Enviar solicitação de reenvio no WhatsApp/i,
      })
    ).toBeDisabled();

    fireEvent.change(
      screen.getByLabelText(/Mensagem personalizada para o cliente/i),
      {
        target: {
          value: 'Dona Maria, por favor envie uma foto também do verso do RG.',
        },
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: /Confirmar Recusa & Solicitar Reenvio/i,
      })
    );

    await waitFor(() => {
      expect(api.reprovarDocumento).toHaveBeenCalledWith(
        'doc-101',
        'Dona Maria, por favor envie uma foto também do verso do RG.',
        false
      );
      expect(
        screen.getByText(
          /Dona Maria, por favor envie uma foto também do verso do RG\./i
        )
      ).toBeInTheDocument();
    });
  });

  it('vincula processo, pausa bot ao assumir atendimento e conclui triagem preservando documentos no acervo', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(
        screen.getByText('Maria de Lourdes Conceição')
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Maria de Lourdes Conceição'));

    // Vincular processo
    fireEvent.click(screen.getByRole('button', { name: /Vincular processo/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /^Vincular Processo$/i })
    );
    await waitFor(() => {
      expect(api.vincularProcessoTriagem).toHaveBeenCalledWith(
        'tri-01',
        'proc-101'
      );
    });

    // Assumir atendimento (pausa bot + abre WhatsApp)
    fireEvent.click(
      screen.getByRole('button', { name: /Assumir atendimento/i })
    );
    await waitFor(() => {
      expect(api.alternarBotTriagem).toHaveBeenCalledWith(
        'tri-01',
        true,
        expect.any(String)
      );
      expect(window.open).toHaveBeenCalledTimes(1);
    });

    // Concluir triagem com pendências -> alerta -> forçar
    fireEvent.click(screen.getByRole('button', { name: /Concluir triagem/i }));
    expect(
      screen.getByText(/Existem documentos pendentes ou reprovados/i)
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /Forçar Conclusão e Arquivar/i })
    );

    await waitFor(() => {
      expect(api.concluirTriagem).toHaveBeenCalledWith('tri-01');
      expect(
        screen.getByText(/documentos aprovados continuam disponíveis em Por cliente/i)
      ).toBeInTheDocument();
    });
  });

  it('recupera documentos aprovados agrupados por cliente na aba Por cliente, inclusive de triagens arquivadas', async () => {
    vi.mocked(api.obterArquivoDocumento).mockResolvedValue(
      new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    );
    const createUrl = vi.fn(() => 'blob:doc-aprovado');
    const revokeUrl = vi.fn();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = createUrl;
        static revokeObjectURL = revokeUrl;
      }
    );

    try {
      render(
        <TriageContainer initialTab="clients" initialClientId="cli-01" />
      );

      // Mostra o documento aprovado histórico da Maria mesmo vindo de uma triagem concluída
      expect(
        await screen.findByText('Procuração Assinada (Histórico)')
      ).toBeInTheDocument();
      expect(
        screen.getByText('procuracao_assinada_2025.pdf')
      ).toBeInTheDocument();

      // Abre prévia autenticada por blob
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Visualizar Procuração Assinada (Histórico)',
        })
      );
      expect(
        await screen.findByRole('link', { name: 'Baixar original' })
      ).toHaveAttribute('href', 'blob:doc-aprovado');
      expect(api.obterArquivoDocumento).toHaveBeenCalledWith(
        'doc-archived-901',
        expect.any(AbortSignal)
      );

      // Busca por tipo de documento filtra a lista de clientes
      fireEvent.change(
        screen.getByLabelText(/Buscar cliente ou documento aprovado/i),
        { target: { value: 'Procuração Assinada' } }
      );
      const sidebar = screen.getByLabelText('Clientes com documentos');
      expect(
        within(sidebar).getByText('Maria de Lourdes Conceição')
      ).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('cria nova sessão de coleta a partir do modal e exibe aviso quando clientId da URL não existe', async () => {
    render(
      <TriageContainer initialTab="clients" initialClientId="inexistente" />
    );

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Cliente não encontrado.');

    fireEvent.click(screen.getByRole('button', { name: 'Nova coleta' }));
    fireEvent.change(screen.getByLabelText(/Selecionar cliente/i), {
      target: { value: 'cli-07' },
    });
    fireEvent.change(
      screen.getByLabelText(/3\. Seleção do Pacote Jurídico/i),
      { target: { value: 'bpc_loas' } }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Iniciar Sessão de Coleta/i })
    );

    await waitFor(() => {
      expect(api.criarTriagem).toHaveBeenCalledWith(
        expect.objectContaining({
          cliente: 'cli-07',
          area_motivo: 'BPC/LOAS',
          disparar_whatsapp: false,
        })
      );
      expect(screen.getByText('Helena Vargas Silveira')).toBeInTheDocument();
    });
  });

  it('não mascara falha ao carregar documentos aprovados ou clientes como lista vazia', async () => {
    vi.mocked(api.listarDocumentos).mockRejectedValueOnce(
      new Error('Falha ao consultar documentos aprovados.')
    );
    render(<TriageContainer initialTab="clients" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha ao consultar documentos aprovados.'
    );
  });
});
