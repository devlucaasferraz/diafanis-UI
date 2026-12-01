import { useRef, useState, type FormEvent } from 'react';
import { Drawer } from './FinancialDrawer';
import {
  BrazilianDateInput,
  brazilianDateToIso,
  isoDateToBrazilian,
} from '@/features/ui/brazilian-date-input';
import { gerarRelatorio } from './api';
import { todayCivil } from './utils';
import type { ReportPeriod } from './types';

export function ReportDrawer({
  month,
  office,
  onClose,
  onReturnFocus,
}: {
  month: string;
  office?: string;
  onClose: () => void;
  onReturnFocus: () => void;
}) {
  const initial = month === 'all' ? todayCivil().slice(0, 7) : month;
  const [mode, setMode] = useState<'year' | 'range'>('year');
  const [year, setYear] = useState(initial.slice(0, 4));
  const [start, setStart] = useState(isoDateToBrazilian(`${initial}-01`));
  const [end, setEnd] = useState(() => {
    const [y, m] = initial.split('-').map(Number);
    return isoDateToBrazilian(
      new Date(Date.UTC(y, m, 0, 12)).toISOString().slice(0, 10),
    );
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    setError('');
    let period: ReportPeriod;
    let filename: string;
    if (mode === 'year') {
      if (!/^\d{4}$/.test(year) || Number(year) < 1) {
        setError('Informe um ano válido com quatro dígitos.');
        return;
      }
      period = { ano: Number(year) };
      filename = year;
    } else {
      const from = brazilianDateToIso(start),
        to = brazilianDateToIso(end);
      if (!from || !to) {
        setError('Informe as datas inicial e final válidas.');
        return;
      }
      if (from > to) {
        setError('A data final deve ser igual ou posterior à inicial.');
        return;
      }
      period = { data_inicio: from, data_fim: to };
      filename = `${from}-a-${to}`;
    }
    lock.current = true;
    setBusy(true);
    try {
      const blob = await gerarRelatorio(period, office);
      const url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = `relatorio-financeiro-${filename}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Não foi possível gerar o relatório.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Drawer
      title="Relatório financeiro"
      description="Escolha o período do relatório."
      busy={busy}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      <p className="finance-drawer-description">
        Recebimentos, despesas e balanço do período escolhido.
      </p>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy}>
          <label>
            Período do relatório
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'year' | 'range')}
            >
              <option value="year">Anual</option>
              <option value="range">Intervalo de datas</option>
            </select>
          </label>
          {mode === 'year' ? (
            <label>
              Ano
              <input
                inputMode="numeric"
                maxLength={4}
                value={year}
                onChange={(e) =>
                  setYear(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
              />
            </label>
          ) : (
            <>
              <label htmlFor="report-start">Data inicial</label>
              <BrazilianDateInput
                id="report-start"
                value={start}
                onChange={setStart}
              />
              <label htmlFor="report-end">Data final</label>
              <BrazilianDateInput
                id="report-end"
                value={end}
                onChange={setEnd}
              />
            </>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="finance-error">
            {error}
          </p>
        )}
        <button className="finance-primary" disabled={busy} aria-busy={busy}>
          {busy ? 'Gerando PDF…' : 'Gerar PDF'}
        </button>
      </form>
    </Drawer>
  );
}
