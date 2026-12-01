import { afterEach, describe, it, expect, vi } from 'vitest';
import { PaymentMethod } from './payment-method.enum';
import {
  atualizarFatura,
  criarFatura,
  listarFaturas,
  gerarRelatorio,
  UnconfirmedFinancialError,
} from './api';
const id = '00000000-0000-4000-8000-000000000001';
const raw = {
  id,
  cliente: null,
  processo: null,
  descricao: 'Assessoria',
  valor: '1234.56',
  tipo: 'RECEITA',
  status: 'PENDENTE',
  data_vencimento: '2026-12-10',
  data_pagamento: null,
  forma_pagamento: null,
};
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
afterEach(() => vi.unstubAllGlobals());
describe('Contrato financeiro', () => {
  it('carrega todas as páginas antes de calcular os totais', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        response({ results: [raw], next: '/api/faturas/?page=2' }),
      )
      .mockResolvedValueOnce(
        response({
          results: [
            {
              ...raw,
              id: '00000000-0000-4000-8000-000000000002',
              status: 'CANCELADO',
            },
          ],
          next: null,
        }),
      );
    vi.stubGlobal('fetch', fetch);
    expect(await listarFaturas()).toHaveLength(2);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][1].credentials).toBe('include');
  });
  it('recusa paginação externa sem encaminhar a sessão', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        response({ results: [], next: 'https://example.com/api/faturas/' }),
      );
    vi.stubGlobal('fetch', fetch);
    await expect(listarFaturas()).rejects.toThrow('Paginação inválida');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('envia a forma e a data no contrato existente e confere a resposta', async () => {
    const fetch = vi.fn().mockResolvedValue(
      response({
        ...raw,
        status: 'PAGO',
        data_pagamento: '2026-12-01',
        forma_pagamento: 'PIX',
      }),
    );
    vi.stubGlobal('fetch', fetch);
    const payload = {
      status: 'PAGO' as const,
      data_pagamento: '2026-12-01',
      forma_pagamento: PaymentMethod.PIX,
    };
    expect(await atualizarFatura(id, payload)).toMatchObject({
      ...payload,
      valor: 1234.56,
    });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(payload);
  });
  it('não confirma uma API antiga que ignora a forma de pagamento', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          response({ ...raw, status: 'PAGO', data_pagamento: '2026-12-01' }),
        ),
    );
    await expect(
      atualizarFatura(id, {
        status: 'PAGO',
        data_pagamento: '2026-12-01',
        forma_pagamento: PaymentMethod.PIX,
      }),
    ).rejects.toBeInstanceOf(UnconfirmedFinancialError);
  });
  it('não confirma uma data ignorada ou outro registro', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response({
          ...raw,
          status: 'PAGO',
          data_pagamento: '2026-11-01',
          forma_pagamento: 'PIX',
        }),
      ),
    );
    await expect(
      atualizarFatura(id, {
        status: 'PAGO',
        data_pagamento: '2026-12-01',
        forma_pagamento: PaymentMethod.PIX,
      }),
    ).rejects.toThrow('data do pagamento');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          response({ ...raw, id: '00000000-0000-4000-8000-000000000002' }),
        ),
    );
    await expect(
      atualizarFatura(id, { descricao: 'Revisada' }),
    ).rejects.toThrow('outra cobrança');
  });
  it('não repete uma criação após falha de rede', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('network'));
    vi.stubGlobal('fetch', fetch);
    await expect(
      criarFatura({ ...raw, status: 'PENDENTE', forma_pagamento: null }),
    ).rejects.toBeInstanceOf(UnconfirmedFinancialError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('preserva erros de permissão sem inventar sucesso', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(response({ detail: 'Sem permissão.' }, 403)),
    );
    await expect(
      atualizarFatura(id, { descricao: 'Alterada' }),
    ).rejects.toMatchObject({ status: 403, message: 'Sem permissão.' });
  });
  it('considera resposta inválida e falhas 500 como resultado incerto', async () => {
    for (const body of [
      response({}, 201),
      response({ ...raw, valor: 'NaN' }, 201),
      response({}, 500),
    ]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(body));
      await expect(
        criarFatura({ ...raw, status: 'PENDENTE', forma_pagamento: null }),
      ).rejects.toBeInstanceOf(UnconfirmedFinancialError);
    }
  });
});

it('gera relatório do período com sessão e verifica o conteúdo antes do download', async () => {
  const fetch = vi.fn().mockResolvedValue(
    new Response('%PDF-1.7 sample', {
      headers: { 'content-type': 'application/pdf' },
    }),
  );
  vi.stubGlobal('fetch', fetch);
  expect((await gerarRelatorio({ ano: 2026 }, id)).type).toBe(
    'application/pdf',
  );
  expect(fetch.mock.calls[0][0]).toContain(
    `/api/faturas/relatorio/?ano=2026&escritorio=${id}`,
  );
  expect(fetch.mock.calls[0][1].credentials).toBe('include');
  fetch.mockResolvedValueOnce(
    new Response('not a PDF', {
      headers: { 'content-type': 'application/pdf' },
    }),
  );
  await expect(
    gerarRelatorio({ data_inicio: '2026-11-01', data_fim: '2026-12-31' }),
  ).rejects.toThrow('inválido');
  fetch.mockResolvedValueOnce(response({ detail: 'No permission' }, 403));
  await expect(
    gerarRelatorio({ data_inicio: '2026-11-01', data_fim: '2026-12-31' }),
  ).rejects.toThrow();
  fetch.mockResolvedValueOnce(response({}));
  await expect(
    gerarRelatorio({ data_inicio: '2026-11-01', data_fim: '2026-12-31' }),
  ).rejects.toThrow('não retornou');
});
