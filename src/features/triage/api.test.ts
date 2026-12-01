import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, onApiTrialExpired, onApiUnauthorized } from '@/shared/api-client';
import * as api from './api';

const cliente = { id: 'cliente-1', nome: 'Cliente', cpf: null, telefone_whatsapp: '81999999999' };
const processo = { id: 'processo-1', cliente: cliente.id, numero_processo: '123', vara: '' };
const documento = { id: 'doc-1', cliente: cliente.id, processo: null, nome: 'rg.pdf', tipo_documento: 'RG',
  url_arquivo: '/api/documentos/doc-1/download/', formato: 'pdf', status: 'PENDENTE', created_at: '', updated_at: '' };
const triagem = { id: 'triagem-1', cliente, processo: null, documentos: [documento], protocolo: 'TRI-1',
  status_triagem: 'COLETA_EM_ANDAMENTO', created_at: '', updated_at: '' };
const historico = { id: 'hist-1', triagem: triagem.id, documento: documento.id, tipo: 'BOT_PAUSADO',
  mensagem: 'Equipe assumiu o atendimento.', enviado_whatsapp: false, created_at: '2026-12-01T10:00:00Z' };
const fetchMock = vi.fn<typeof fetch>();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' },
});

beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => vi.unstubAllGlobals());

describe('Contrato autenticado da triagem', () => {
  it('envia cookies e proteção CSRF em leituras, mutações e ações, sem token no header', async () => {
    const requests: Array<[() => Promise<unknown>, unknown, string]> = [
      [() => api.listarTriagens(), [triagem], '/api/triagens/'],
      [() => api.listarDocumentos({ status: 'APROVADO', cliente: cliente.id }), [documento], '/api/documentos/?cliente=cliente-1&status=APROVADO'],
      [() => api.listarHistoricoTriagem(triagem.id), [historico], '/api/triagens/triagem-1/historico/'],
      [() => api.listarClientes(), [cliente], '/api/clientes/'],
      [() => api.listarProcessos(), [processo], '/api/processos/'],
      [() => api.criarCliente({ nome: 'Cliente', telefone_whatsapp: '81999999999' }), cliente, '/api/clientes/'],
      [() => api.criarProcesso({ numero_processo: '123', cliente: cliente.id }), processo, '/api/processos/'],
      [() => api.criarTriagem({ cliente: cliente.id, area_motivo: 'Consulta', documentos_solicitados: ['RG'], disparar_whatsapp: false }), triagem, '/api/triagens/'],
      [() => api.vincularProcessoTriagem(triagem.id, processo.id), triagem, '/api/triagens/triagem-1/vincular-processo/'],
      [() => api.alternarBotTriagem(triagem.id, true), triagem, '/api/triagens/triagem-1/alternar-bot/'],
      [() => api.concluirTriagem(triagem.id), triagem, '/api/triagens/triagem-1/concluir/'],
      [() => api.aprovarDocumento(documento.id), { documento, triagem }, '/api/documentos/doc-1/aprovar/'],
      [() => api.reprovarDocumento(documento.id, 'Ilegível', false), { documento, triagem }, '/api/documentos/doc-1/reprovar/'],
    ];
    for (const [request, response, path] of requests) {
      fetchMock.mockResolvedValueOnce(json(response));
      await request();
      const [url, options] = fetchMock.mock.lastCall!;
      expect(String(url)).toContain(path);
      expect(options?.credentials).toBe('include');
      const headers = new Headers(options?.headers);
      expect(headers.get('X-Requested-With')).toBe('XMLHttpRequest');
      expect(headers.has('Authorization')).toBe(false);
    }
  });

  it('mantém o boundary multipart do navegador ao anexar um arquivo', async () => {
    fetchMock.mockResolvedValueOnce(json({ documento, triagem }));
    const file = new File(['%PDF'], 'rg.pdf', { type: 'application/pdf' });
    await api.uploadDocumento(documento.id, file);
    const [, options] = fetchMock.mock.lastCall!;
    expect(options?.credentials).toBe('include');
    expect(new Headers(options?.headers).has('Content-Type')).toBe(false);
    expect(options?.body).toBeInstanceOf(FormData);
    expect((options?.body as FormData).get('arquivo')).toBe(file);
  });

  it('cadastra documento manual diretamente para o cliente via multipart em POST /api/documentos/', async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        ...documento,
        id: 'doc-manual-1',
        status: 'APROVADO',
        arquivo: '/media/documentos/procuracao.pdf',
        url_arquivo: '',
      }, 201)
    );
    const file = new File(['%PDF'], 'procuracao.pdf', { type: 'application/pdf' });
    const created = await api.criarDocumentoManual({
      cliente: cliente.id,
      tipo_documento: 'Procuração',
      arquivo: file,
    });
    const [url, options] = fetchMock.mock.lastCall!;
    expect(String(url)).toContain('/api/documentos/');
    expect(options?.method).toBe('POST');
    expect(options?.credentials).toBe('include');
    expect(new Headers(options?.headers).has('Content-Type')).toBe(false);
    const body = options?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('cliente')).toBe(cliente.id);
    expect(body.get('tipo_documento')).toBe('Procuração');
    expect(body.get('status')).toBe('PENDENTE');
    expect(body.get('arquivo')).toBe(file);
    expect(created.url_arquivo).toContain('/api/documentos/doc-manual-1/download/');
  });

  it('preserva 401 e avisa o gerenciamento de sessão', async () => {
    const listener = vi.fn();
    const unsubscribe = onApiUnauthorized(listener);
    try {
      fetchMock.mockResolvedValueOnce(json({ detail: 'Sessão expirada.' }, 401));
      await expect(api.listarTriagens()).rejects.toMatchObject({ status: 401 });
      expect(listener).toHaveBeenCalledOnce();
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally { unsubscribe(); }
  });

  it('preserva a recusa de escopo sem tentar novamente como requisição anônima', async () => {
    fetchMock.mockResolvedValueOnce(json({ detail: 'Escopo insuficiente.', code: 'insufficient_scope' }, 403));
    await expect(api.concluirTriagem(triagem.id)).rejects.toMatchObject({ status: 403, code: 'insufficient_scope' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('propaga trial expirado pelo mesmo fluxo usado pelo restante da aplicação', async () => {
    const listener = vi.fn();
    const unsubscribe = onApiTrialExpired(listener);
    try {
      fetchMock.mockResolvedValueOnce(json({ detail: 'Trial encerrado.', code: 'trial_expired', redirect_to: '/planos' }, 403));
      await expect(api.listarTriagens()).rejects.toMatchObject({ status: 403, code: 'trial_expired', redirectTo: '/planos' });
      expect(listener).toHaveBeenCalledOnce();
    } finally { unsubscribe(); }
  });

  it('lê arquivo pelo endpoint protegido e preserva o cancelamento', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(new Response('%PDF', { headers: { 'Content-Type': 'application/pdf' } }));
    const blob = await api.obterArquivoDocumento(documento.id, controller.signal);
    expect(blob.type).toBe('application/pdf');
    const [url, options] = fetchMock.mock.lastCall!;
    expect(String(url)).toContain('/api/documentos/doc-1/download/');
    expect(options?.credentials).toBe('include');
    expect(options?.signal).toBe(controller.signal);
  });

  it('não transforma erro de autorização ou HTML em prévia de arquivo', async () => {
    fetchMock.mockResolvedValueOnce(json({ detail: 'Sem acesso ao arquivo.' }, 403));
    await expect(api.obterArquivoDocumento(documento.id)).rejects.toBeInstanceOf(ApiError);
    fetchMock.mockResolvedValueOnce(new Response('<html>login</html>', { headers: { 'Content-Type': 'text/html' } }));
    await expect(api.obterArquivoDocumento(documento.id)).rejects.toThrow('não é um PDF ou imagem');
  });
});
