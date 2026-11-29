import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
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
} from './utils';
import { TriageCase } from './types';
import * as api from './api';

vi.mock('./api', () => ({
  listarTriagens: vi.fn(),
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

describe('Triage Utilities & Calculations', () => {
  it('deve calcular corretamente as métricas dos 3 cards de topo e abas', () => {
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
          nome: 'rg.pdf',
          tipo_documento: 'RG / CPF',
          url_arquivo: '/media/documentos/rg.pdf',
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
  });
});

describe('Central de Documentos & Triagem — Interface Integrada à API', () => {
  let dbCases: TriageCase[];

  beforeEach(() => {
    vi.mocked(api.obterArquivoDocumento).mockRejectedValue(new Error('Arquivo não disponível na fixture.'));
    vi.clearAllMocks();
    vi.spyOn(window, 'open').mockImplementation(() => null);
    dbCases = cloneCases(initialTriageCases);

    vi.mocked(api.listarTriagens).mockImplementation(async () => cloneCases(dbCases));
    vi.mocked(api.listarClientes).mockResolvedValue([...registeredClients]);
    vi.mocked(api.listarProcessos).mockResolvedValue([...availableProcesses]);

    vi.mocked(api.aprovarDocumento).mockImplementation(async (docId) => {
      const foundCase = dbCases.find((c) => c.documentos.some((d) => d.id === docId))!;
      foundCase.documentos = foundCase.documentos.map((d) =>
        d.id === docId ? { ...d, status: 'Aprovado', motivo_reprovacao: undefined } : d
      );
      foundCase.status_triagem = deriveTriageStatusFromDocuments(foundCase);
      const doc = foundCase.documentos.find((d) => d.id === docId)!;
      return { documento: { ...doc }, triagem: cloneCases([foundCase])[0] };
    });

    vi.mocked(api.reprovarDocumento).mockImplementation(
      async (docId, reason, notify) => {
        const foundCase = dbCases.find((c) => c.documentos.some((d) => d.id === docId))!;
        foundCase.documentos = foundCase.documentos.map((d) =>
          d.id === docId
            ? { ...d, status: 'Reprovado/Ilegível', motivo_reprovacao: reason }
            : d
        );
        foundCase.status_triagem = 'Intervenção Manual';
        if (notify) {
          foundCase.conversa_bot.ultima_mensagem = `[Solicitação de reenvio enviada]: ${reason}`;
        }
        const doc = foundCase.documentos.find((d) => d.id === docId)!;
        return { documento: { ...doc }, triagem: cloneCases([foundCase])[0] };
      }
    );

    vi.mocked(api.uploadDocumento).mockImplementation(async (docId, file) => {
      const foundCase = dbCases.find((c) => c.documentos.some((d) => d.id === docId))!;
      foundCase.documentos = foundCase.documentos.map((d) =>
        d.id === docId
          ? {
              ...d,
              nome: file.name,
              url_arquivo: `/media/documentos/${file.name}`,
              formato: /\.(jpg|jpeg|png|webp)$/i.test(file.name) ? 'image' : 'pdf',
              tamanho: '1.1 MB',
              status: 'Aprovado',
              motivo_reprovacao: undefined,
            }
          : d
      );
      foundCase.status_triagem = deriveTriageStatusFromDocuments(foundCase);
      const doc = foundCase.documentos.find((d) => d.id === docId)!;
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
          ultima_mensagem: 'Bot WhatsApp: Mensagem inicial disparada.',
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

  it('deve carregar dados da API e renderizar os 3 cards indicadores e barra de filtros', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { name: /Central de Documentos & Triagem/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('metric-in-collection')).toHaveTextContent('7');
    expect(screen.getByTestId('metric-ready-analysis')).toHaveTextContent('7');
    expect(screen.getByTestId('metric-manual-intervention')).toHaveTextContent('7');
    expect(api.listarTriagens).toHaveBeenCalledTimes(1);
  });

  it('deve paginar os atendimentos e permitir navegar entre as páginas', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    expect(screen.getByText(/mostrando 1–5 de 21 atendimentos/i)).toBeInTheDocument();
    expect(screen.queryByText('Marcos Vinícius Peixoto')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Próximo/i }));

    expect(screen.getByText('Marcos Vinícius Peixoto')).toBeInTheDocument();
    expect(screen.getByText(/mostrando 6–10 de 21 atendimentos/i)).toBeInTheDocument();
  });

  it('deve filtrar pela aba "Em Coleta (Bot)" e pelo seletor de fase processual (Leads)', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Em Coleta \(Bot\)/i }));

    expect(screen.getByText('João Batista Oliveira Filho')).toBeInTheDocument();
    expect(screen.getByText('Marcos Vinícius Peixoto')).toBeInTheDocument();
    expect(screen.queryByText('Maria de Lourdes Conceição')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Todos/i }));
    fireEvent.change(screen.getByLabelText(/Filtrar por fase processual/i), {
      target: { value: 'leads' },
    });

    expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    expect(screen.queryByText('Sebastião Ferreira dos Santos')).not.toBeInTheDocument();
  });

  it('deve abrir o Drawer, aprovar documento e realizar upload manual via API', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Sebastião Ferreira dos Santos')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Sebastião Ferreira dos Santos'));

    expect(screen.getByText(/Resumo da Conversa com o Bot/i)).toBeInTheDocument();
    expect(screen.getByText(/Conferência Digital Diafanís/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Aprovar Extrato CNIS Completo/i })
    );

    await waitFor(() => {
      expect(api.aprovarDocumento).toHaveBeenCalledWith('doc-203');
      expect(
        screen.getByText(/Documento aprovado e validado no checklist/i)
      ).toBeInTheDocument();
    });

    // Testar upload real via input file
    const fileInput = screen.getByTestId('manual-file-input') as HTMLInputElement;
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
  });

  it('deve abrir o modal de reprovação e enviar motivo para a API', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Maria de Lourdes Conceição'));
    fireEvent.click(
      screen.getByRole('button', { name: /Solicitar Reenvio \/ Recusar RG \/ CPF/i })
    );

    expect(screen.getByRole('checkbox', { name: /Enviar solicitação de reenvio no WhatsApp/i })).toBeDisabled();
    const textarea = screen.getByLabelText(/Mensagem personalizada para o cliente/i);
    fireEvent.change(textarea, {
      target: {
        value: 'Dona Maria, por favor envie uma foto também do verso do RG.',
      },
    });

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
        screen.getAllByText(
          /Dona Maria, por favor envie uma foto também do verso do RG\./i
        ).length
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it('deve vincular um atendimento pré-processual a um processo existente via API', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Maria de Lourdes Conceição'));
    fireEvent.click(
      screen.getByRole('button', { name: /\[\+ Vincular a Processo Existente\]/i })
    );

    fireEvent.click(screen.getByRole('button', { name: /^Vincular Processo$/i }));

    await waitFor(() => {
      expect(api.vincularProcessoTriagem).toHaveBeenCalledWith(
        'tri-01',
        'proc-101'
      );
      expect(
        screen.getByText(/Atendimento vinculado com sucesso ao processo/i)
      ).toBeInTheDocument();
    });
  });

  it('deve pausar o bot via API e abrir o WhatsApp ao clicar no atalho', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    const takeoverButtons = screen.getAllByRole('button', {
      name: /Assumir no WhatsApp/i,
    });
    fireEvent.click(takeoverButtons[0]);

    await waitFor(() => {
      expect(api.alternarBotTriagem).toHaveBeenCalledTimes(1);
      expect(window.open).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/Atendimento humano ativado no WhatsApp/i)
      ).toBeInTheDocument();
    });
  });

  it('deve exibir alerta ao concluir triagem com pendências e arquivar via API ao forçar', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Maria de Lourdes Conceição'));
    fireEvent.click(
      screen.getByRole('button', { name: /Concluir Triagem & Arquivar/i })
    );

    expect(
      screen.getByText(/Existem documentos pendentes ou reprovados/i)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Forçar Conclusão e Arquivar/i })
    );

    await waitFor(() => {
      expect(api.concluirTriagem).toHaveBeenCalledWith('tri-01');
      expect(
        screen.getByText(/concluída e arquivada com sucesso/i)
      ).toBeInTheDocument();
    });
  });

  it('deve criar nova sessão de coleta via API no modal "+ Nova Sessão de Coleta"', async () => {
    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByText('Maria de Lourdes Conceição')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Nova Sessão de Coleta/i })
    );

    const clientSelect = screen.getByLabelText(/Selecionar cliente/i);
    fireEvent.change(clientSelect, { target: { value: 'cli-07' } });

    const packageSelect = screen.getByLabelText(/3\. Seleção do Pacote Jurídico/i);
    fireEvent.change(packageSelect, { target: { value: 'bpc_loas' } });

    const extraDocInput = screen.getByLabelText(
      /Adicionar documento extra ao pacote/i
    );
    fireEvent.change(extraDocInput, {
      target: { value: 'Procuração Ad Judicia Assinada' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item/i }));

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
      const table = screen.getByRole('table');
      expect(within(table).getByText('Helena Vargas Silveira')).toBeInTheDocument();
    });
  });

  it('deve exibir banner de erro quando a listagem inicial da API falhar', async () => {
    vi.mocked(api.listarTriagens).mockRejectedValueOnce(
      new Error('Falha de conexão com a API')
    );

    render(<TriageContainer />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Falha de conexão com a API'
      );
    });
  });
  it('não transforma uma recusa ao carregar clientes em lista vazia', async () => {
    vi.mocked(api.listarClientes).mockRejectedValueOnce(new Error('Acesso aos clientes negado.'));
    render(<TriageContainer />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Acesso aos clientes negado.');
  });

});
