import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { DocumentPreview } from './DocumentPreview';
import { obterArquivoDocumento } from './api';
import type { Documento } from './types';

vi.mock('./api', () => ({ obterArquivoDocumento: vi.fn() }));
const documento: Documento = { id: 'doc-1', nome: 'rg.pdf', cliente_id: 'cliente-1', processo_id: null,
  tipo_documento: 'RG', formato: 'pdf', url_arquivo: 'https://host-invalido.test/documento', status: 'Pendente',
  created_at: '', updated_at: '2026-11-29T12:00:00Z' };
const createUrl = vi.fn(() => 'blob:arquivo-protegido');
const revokeUrl = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('URL', class extends URL { static createObjectURL = createUrl; static revokeObjectURL = revokeUrl; });
});
afterEach(() => vi.unstubAllGlobals());

it('usa o blob autenticado na prévia e no download, liberando-o ao fechar', async () => {
  vi.mocked(obterArquivoDocumento).mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }));
  const { unmount } = render(<DocumentPreview documento={documento} />);
  const link = await screen.findByRole('link', { name: 'Baixar original' });
  expect(link).toHaveAttribute('href', 'blob:arquivo-protegido');
  expect(screen.getByTitle('rg.pdf')).toHaveAttribute('src', 'blob:arquivo-protegido');
  expect(obterArquivoDocumento).toHaveBeenCalledWith('doc-1', expect.any(AbortSignal));
  unmount();
  expect(revokeUrl).toHaveBeenCalledWith('blob:arquivo-protegido');
});

it('não cria prévia ou download quando a API nega acesso', async () => {
  vi.mocked(obterArquivoDocumento).mockRejectedValue(new Error('Sem acesso ao arquivo.'));
  render(<DocumentPreview documento={documento} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem acesso ao arquivo.');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(createUrl).not.toHaveBeenCalled();
});

it('cancela o carregamento e ignora uma resposta tardia depois de fechar', async () => {
  let complete!: (blob: Blob) => void;
  vi.mocked(obterArquivoDocumento).mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  const { unmount } = render(<DocumentPreview documento={documento} />);
  const signal = vi.mocked(obterArquivoDocumento).mock.calls[0][1]!;
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => complete(new Blob(['%PDF'], { type: 'application/pdf' })));
  expect(createUrl).not.toHaveBeenCalled();
});
