import { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Invoice } from './types';
import { cashFlowSeries } from './chart-data';
import { formatCurrency, formatDateBR } from './utils';

const compact = (value: number) =>
  new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
export default function FinancialChart({
  invoices,
  month,
}: {
  invoices: Invoice[];
  month: string;
}) {
  const reduce = useReducedMotion();
  const id = useId().replace(/:/g, '');
  const data = useMemo(
    () => cashFlowSeries(invoices, month),
    [invoices, month],
  );
  const hasRecords = invoices.some(
    (i) =>
      i.status !== 'CANCELADO' &&
      Boolean(i.status === 'PAGO' ? i.data_pagamento : i.data_vencimento) &&
      (month === 'all' ||
        (i.status === 'PAGO'
          ? i.data_pagamento
          : i.data_vencimento
        )?.startsWith(month)),
  );
  const undated =
    month === 'all'
      ? invoices.filter((i) => i.status === 'PAGO' && !i.data_pagamento).length
      : 0;
  const last = data[data.length - 1];
  const ticks = data
    .filter(
      (_, index) =>
        index === 0 ||
        index === data.length - 1 ||
        index % Math.max(1, Math.ceil(data.length / 5)) === 0,
    )
    .map((point) => point.date);
  return (
    <motion.figure
      className="finance-chart"
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <figcaption className="finance-chart-header">
        <div>
          <h2>Evolução do saldo</h2>
          <p>Acumulado dos lançamentos do período</p>
        </div>
        <div className="finance-chart-legend">
          <span>
            <i />
            Quitado
          </span>
          <span>
            <i />
            Com valores em aberto
          </span>
        </div>
      </figcaption>
      {hasRecords ? (
        <>
          <div className="finance-chart-canvas" key={month}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 800, height: 280 }}
            >
              <AreaChart
                data={data}
                margin={{ top: 18, right: 12, left: 0, bottom: 6 }}
                accessibilityLayer
              >
                <defs>
                  <linearGradient
                    id={`${id}-actual`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#e0dedb" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#e0dedb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient
                    id={`${id}-projected`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#baab98" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#baab98" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#ffffff0b"
                  strokeDasharray="3 7"
                />
                <XAxis
                  dataKey="date"
                  ticks={ticks}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#818181', fontSize: 11 }}
                  tickMargin={14}
                  minTickGap={42}
                  tickFormatter={(value) =>
                    month === 'all'
                      ? `${value.slice(5, 7)}/${value.slice(0, 4)}`
                      : value.slice(8, 10)
                  }
                />
                <YAxis
                  domain={[
                    (min: number) => Math.min(0, min),
                    (max: number) => Math.max(0, max),
                  ]}
                  width={48}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#818181', fontSize: 11 }}
                  tickFormatter={compact}
                />
                <ReferenceLine y={0} stroke="#ffffff1c" />
                <Tooltip
                  isAnimationActive={!reduce}
                  formatter={(value, name) => [
                    formatCurrency(Number(value)),
                    name,
                  ]}
                  labelFormatter={(label) => formatDateBR(String(label))}
                  contentStyle={{
                    background: '#202020',
                    border: '1px solid #ffffff20',
                    borderRadius: 8,
                    fontSize: 12,
                    color: '#e0e0e0',
                  }}
                  labelStyle={{ color: '#aaa', marginBottom: 6 }}
                  cursor={{ stroke: '#ffffff30', strokeDasharray: '4 4' }}
                />
                <Area
                  type="monotone"
                  dataKey="projected"
                  name="Com valores em aberto"
                  stroke="#baab98"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  fill={`url(#${id}-projected)`}
                  fillOpacity={1}
                  activeDot={{ r: 4, strokeWidth: 3, stroke: '#191919' }}
                  isAnimationActive={!reduce}
                  animationDuration={1000}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="actual"
                  name="Quitado"
                  stroke="#e6e4e1"
                  strokeWidth={2.5}
                  fill={`url(#${id}-actual)`}
                  fillOpacity={1}
                  activeDot={{ r: 5, strokeWidth: 3, stroke: '#191919' }}
                  isAnimationActive={!reduce}
                  animationDuration={900}
                  animationBegin={100}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="finance-chart-note">
            A projeção inclui recebimentos e despesas em aberto. Não representa
            saldo bancário.
          </p>
          <span className="sr-only">
            Saldo quitado no período: {formatCurrency(last?.actual ?? 0)}. Com
            valores em aberto: {formatCurrency(last?.projected ?? 0)}.
          </span>
        </>
      ) : (
        <p className="finance-chart-empty">
          Sem movimentações para exibir neste período.
        </p>
      )}
      {undated > 0 && (
        <p className="finance-chart-note">
          {undated} lançamento(s) sem data de quitação não entram na evolução.
        </p>
      )}
    </motion.figure>
  );
}
