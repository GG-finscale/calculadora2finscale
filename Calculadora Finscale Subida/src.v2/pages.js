import {
  ANNUAL_PERIODS,
  MONTHS_PER_YEAR,
  SIMULATION_HORIZON,
  calcFinanciamento,
  calcAntecipacao,
  calcMicrocredito,
  calcBaaS,
  calcPayments,
  calcFloat,
  calcPnLSimplificado,
  calcPnLCompleto,
  mapFinanciamentoParams,
  mapAntecipacaoParams,
  mapMicrocreditoParams,
  mapBaaSParams,
  mapPaymentsParams,
  mapFloatParams,
  buildConsolidatedPnLParams,
  getActiveProductOutputs,
  getSimulationData,
  f,
  f2,
  fn,
  fp,
  sum
} from './finance-engine.js?v=SRCV2_20260302_38';
import {
  Inp,
  Kpi,
  Section,
  PrintToolbar,
  Txt,
  ReadOnlyField,
  useGlobalUpdater,
  ChartBox,
  InteractiveInsights
} from './ui-components.js?v=SRCV2_20260302_22';
import {
  PRODUCT_COLUMNS,
  PROPOSAL_TYPE_OPTIONS,
  formatDateMask,
  formatCnpjMask,
  normalizeProposalType,
  resolveProposalProduct
} from './admin-service.js?v=SRCV2_20260228_14';

const React = window.React;
const html = window.html;
const { useMemo, useState, useEffect } = React;
const {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  BarChart,
  Bar
} = window.Recharts;

const getFloatHeatStyle = (value, maxValue) => {
  const intensity = maxValue > 0 ? Math.min(1, value / maxValue) : 0;
  const start = { r: 234, g: 179, b: 8 };
  const end = { r: 16, g: 185, b: 129 };
  const heatR = Math.round(start.r + ((end.r - start.r) * intensity));
  const heatG = Math.round(start.g + ((end.g - start.g) * intensity));
  const heatB = Math.round(start.b + ((end.b - start.b) * intensity));
  const whiteMix = 0.7 - (intensity * 0.2);
  const r = Math.round(heatR + ((255 - heatR) * whiteMix));
  const g = Math.round(heatG + ((255 - heatG) * whiteMix));
  const b = Math.round(heatB + ((255 - heatB) * whiteMix));

  return {
    backgroundColor: `rgb(${r}, ${g}, ${b})`,
    color: '#000000',
    fontWeight: 600,
    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.35)'
  };
};

const getPaymentsProfitCellStyle = (value) => ({
  backgroundColor: value >= 0 ? 'rgba(16, 185, 129, 0.18)' : 'rgba(239, 68, 68, 0.18)',
  color: value >= 0 ? '#6ee7b7' : '#fca5a5',
  fontWeight: 700
});
const getIndicatorColor = (value, positive = 'green', neutral = 'accent') => {
  if (typeof value === 'number') return value < 0 ? 'red' : positive;
  return neutral;
};
const getAnnualCostValue = (row) => row?.custoTotal ?? row?.custos ?? 0;
const sumAnnualCostValue = (rows) => sum(rows, getAnnualCostValue);

const FloatSensitivityTable = ({ matrixDias, matriz, matrizMax }) => html`
  <div className="table-container">
    <table>
      <thead>
        <tr><th>% do Dinheiro que Dorme</th>${matrixDias.map(dias => html`<th key=${dias}>${dias} dias</th>`)}</tr>
      </thead>
      <tbody>
        ${matriz.map(row => html`
          <tr key=${row.percentualDormindo}>
            <td>${fp(row.percentualDormindo, 0)}</td>
            ${row.valores.map((v, i) => html`<td key=${i} style=${getFloatHeatStyle(v, matrizMax)}>${f(v)}</td>`)}
          </tr>
        `)}
      </tbody>
    </table>
  </div>
`;

const TOTAL_SIMULATION_MONTHS = SIMULATION_HORIZON;
const EMPTY_ANNUAL_ROWS = ANNUAL_PERIODS.map((ano) => ({
  ano,
  receita: 0,
  custos: 0,
  impostos: 0,
  custoTotal: 0,
  resultado: 0
}));
const EMPTY_QUADRIMESTER_ROWS = Array.from({ length: 9 }, (_, idx) => ({
  periodo: `Q${idx + 1}`,
  resultado: 0
}));
const EMPTY_PAYMENTS_COHORT = Array.from({ length: SIMULATION_HORIZON }, (_, idx) => ({
  mes: idx + 1,
  novosClientes: 0,
  baseAtiva: 0,
  tpvTotal: 0,
  receitaBruta: 0,
  custos: 0,
  impostos: 0,
  lucro: 0
}));
const EMPTY_FLOAT_MATRIX = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((percentualDormindo) => ({
  percentualDormindo,
  valores: [0, 0, 0, 0, 0, 0]
}));
const EMPTY_FINANCIAMENTO_RESULT = {
  tabela: [],
  volumeMensal: 0,
  contratosMes: 0,
  sistema: 'PRICE',
  resultadoBrutoAnual: 0,
  total3anos: 0,
  carteiraMedia36: 0,
  resultado: EMPTY_ANNUAL_ROWS,
  graficos: { lucroLiquidoQuadrimestral: EMPTY_QUADRIMESTER_ROWS }
};
const EMPTY_ANTECIPACAO_RESULT = {
  contratosMes: [0, 0, 0],
  desembolsoAno: [0, 0, 0],
  spread3: 0,
  il: 0,
  resultado: EMPTY_ANNUAL_ROWS
};
const EMPTY_MICROCREDITO_RESULT = {
  desembolsoMes: 0,
  contratosMes: 0,
  receita: [0, 0, 0],
  spread3: 0,
  carteiraMedia36: 0,
  resultado: EMPTY_ANNUAL_ROWS,
  graficos: { lucroLiquidoQuadrimestral: EMPTY_QUADRIMESTER_ROWS }
};
const EMPTY_BAAS_RESULT = {
  receitaRecorrenteMensal: 0,
  custoRecorrenteMensal: 0,
  custoD0: 0,
  resultadoMes1: 0,
  receita3Anos: 0,
  custoTotal3Anos: 0,
  resultado3Anos: 0,
  resultado: EMPTY_ANNUAL_ROWS,
  subprodutos: {
    contaDigital: { clientes: 0, receitaMensal: 0, custoMensal: 0, custoD0: 0 },
    pix: { totalMensal: 0, receitaMensal: 0, custoMensal: 0 },
    boleto: { totalMensal: 0, receitaMensal: 0, custoMensal: 0 },
    cartao: { quantidade: 0, receitaMensal: 0, custoMensal: 0, custoD0: 0 },
    debitoAutomatico: { quantidade: 0, receitaMensal: 0, custoMensal: 0 }
  }
};
const EMPTY_PAYMENTS_RESULT = {
  qtdNovosClientesMensal: 0,
  tpvSafraMensal: 0,
  receita3Anos: 0,
  custoTotal3Anos: 0,
  resultado3Anos: 0,
  resultado: EMPTY_ANNUAL_ROWS,
  resultadosAnuais: {
    ano1: { receita: 0, lucro: 0 },
    ano2: { receita: 0, lucro: 0 },
    ano3: { receita: 0, lucro: 0 },
    total: { receita: 0, custos: 0, impostos: 0, custoTotal: 0, lucro: 0 }
  },
  cohortMensal: EMPTY_PAYMENTS_COHORT,
  cohort12: EMPTY_PAYMENTS_COHORT.slice(0, MONTHS_PER_YEAR),
  graficos: {
    receitaCustoLucroMensal: EMPTY_PAYMENTS_COHORT.map((row) => ({ name: `M${row.mes}`, receita: 0, custo: 0, lucro: 0 })),
    lucroLiquidoQuadrimestral: EMPTY_QUADRIMESTER_ROWS
  }
};
const EMPTY_FLOAT_RESULT = {
  cdiDiario: 0,
  taxaPeriodo: 0,
  receitaMensal: 0,
  receitaAnual: 0,
  impostoMensal: 0,
  lucroMensal: 0,
  lucroAnual: 0,
  matrizDias: [5, 10, 15, 20, 25, 30],
  matriz: EMPTY_FLOAT_MATRIX,
  matrizMax: 0
};

const PageFinanciamento = ({ globalState, setGlobalState }) => {
  const p = globalState;
  const u = useGlobalUpdater(setGlobalState);
  const finParams = useMemo(() => mapFinanciamentoParams(p), [p]);
  const r = useMemo(() => (p.activeFin ? calcFinanciamento(finParams) : EMPTY_FINANCIAMENTO_RESULT), [finParams, p.activeFin]);
  const contratosMesLabel = fn(r.contratosMes, 1);
  const volumeMensalDisplay = f((p.qtdContratosMensalFin || 0) * (p.ticketMedioFin || 0));

  return html`<div className="fade-in">
    <${PrintToolbar} title="🏦 Financiamento" />
    <${Section} title="1. Originação e Receita">
      <div style=${{ marginBottom: 16 }}>
        <div className="text-xs text-muted" style=${{ marginBottom: 8 }}>Sistema de amortização</div>
        <div className="flex gap-8" style=${{ marginBottom: 12 }}>
          ${['PRICE', 'SAC'].map(s => html`
            <button key=${s} className=${`nav-tab ${(p.sistemaFin || 'PRICE') === s ? 'active' : ''}`} onClick=${() => u('sistemaFin', s)}>
              Sistema ${s}
            </button>
          `)}
        </div>
        <div className="text-xs text-muted">${(p.sistemaFin || 'PRICE') === 'PRICE' ? 'Parcelas fixas com amortização crescente.' : 'Amortização fixa com parcelas decrescentes.'}</div>
      </div>
      <div className="grid-4">
        <${Inp} label="Quantidade de Contratos (mensal)" value=${p.qtdContratosMensalFin} onChange=${v => u('qtdContratosMensalFin', v)} prefix="" />
        <${Inp} label="Ticket Médio (R$)" value=${p.ticketMedioFin} onChange=${v => u('ticketMedioFin', v)} />
        <${ReadOnlyField} label="Volume Total Desembolsado (Mês)" value=${volumeMensalDisplay} />
        <${Inp} label="Prazo Médio (Meses)" value=${p.prazoFin} onChange=${v => u('prazoFin', v)} prefix="" suffix="meses" />
        <${Inp} label="Taxa de Juros Cliente (% a.m.)" value=${p.taxaJurosMesFin} onChange=${v => u('taxaJurosMesFin', v)} pct=${true} />
      </div>
    </${Section}>

    <${Section} title="2. Custos, Risco e Funding">
      <div className="grid-3">
        <${Inp} label="Inadimplência / PDD (%)" value=${p.inadimplenciaFin} onChange=${v => u('inadimplenciaFin', v)} pct=${true} />
        <${Inp} label="Custo de Funding / Captação (% a.m.)" value=${p.custoFundingMesFin} onChange=${v => u('custoFundingMesFin', v)} pct=${true} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Imposto sobre a receita definido em Premissas Gerais: ${fp(p.impostoGlobal || 0, 2)}.</div>
    </${Section}>

    <${Section} title="3. CaaS">
      <div className="grid-4">
        <${Inp} label="Taxa de Emissão de CCB (% do valor do contrato)" value=${p.custoEmissaoCCBFin} onChange=${v => u('custoEmissaoCCBFin', v)} pct=${true} />
        <${Inp} label="Gestão de Carteira (R$ por contrato ativo/mês)" value=${p.custoGestaoCaaSFin} onChange=${v => u('custoGestaoCaaSFin', v)} step=${0.01} />
        <${Inp} label="Mensalidade CaaS" value=${p.mensalidadeCaaSFin} onChange=${v => u('mensalidadeCaaSFin', v)} />
        <${Inp} label="Setup CaaS" value=${p.setupCaaSFin} onChange=${v => u('setupCaaSFin', v)} />
      </div>
    </${Section}>

    <div className="grid-5 mb-20">
      <${Kpi} label="Volume/Mês" value=${f(r.volumeMensal)} color="accent" />
      <${Kpi} label="Contratos/Mês" value=${contratosMesLabel} sub=${`Sistema ${r.sistema}`} color="blue" />
      <${Kpi} label="Receita de Juros (Ano 1)" value=${f(r.resultadoBrutoAnual)} color="blue" />
      <${Kpi} label="Total 3 Anos" value=${f(r.total3anos)} color="green" />
      <${Kpi} label="Carteira Média 36m" value=${f(r.carteiraMedia36)} color="purple" />
    </div>

    <div className="grid-2 mb-20">
      <${Section} title=${`📈 Tabela ${r.sistema} — Ticket Médio Unitário Bruto`}>
        <div className="table-container">
          <table>
            <thead><tr><th>Mês</th><th>Saldo</th><th>Parcela</th><th>Amortização</th><th>Juros</th></tr></thead>
            <tbody>${r.tabela.map(row => html`
              <tr key=${row.mes}><td>M${row.mes}</td><td>${f(row.saldo)}</td><td>${f2(row.parcela)}</td><td>${f2(row.amortizacao)}</td><td className="val-pos">${f2(row.juros)}</td></tr>
            `)}</tbody>
          </table>
        </div>
      </${Section}>
      <${ChartBox} title="Lucro Líquido Quadrimestral" data=${r.graficos.lucroLiquidoQuadrimestral} k1="resultado" type="bar" c1="#10b981" nameKey="periodo" />
    </div>

    <${Section} title="💰 Resultado por Ano">
        <div className="table-container">
          <table>
            <thead><tr><th>Período</th><th>Receita de Juros</th><th>Custos</th><th>Resultado</th></tr></thead>
            <tbody>
            ${r.resultado.map(row => html`
              <tr key=${row.ano}><td>${row.ano}</td><td className="val-pos">${f(row.receita)}</td><td className="val-neg">${f(getAnnualCostValue(row))}</td><td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td></tr>
            `)}
            <tr className="row-total"><td>Total 3 Anos</td><td className="val-pos">${f(sum(r.resultado, row => row.receita))}</td><td className="val-neg">${f(sumAnnualCostValue(r.resultado))}</td><td className="val-pos">${f(r.total3anos)}</td></tr>
          </tbody>
        </table>
      </div>
    </${Section}>

  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: ANTECIPAÇÃO SALARIAL
   ═══════════════════════════════════════════════ */
const PageAntecipacao = ({ globalState, setGlobalState }) => {
  const p = globalState;
  const u = useGlobalUpdater(setGlobalState);
  const antParams = useMemo(() => mapAntecipacaoParams(p), [p]);
  const r = useMemo(() => (p.activeAnt ? calcAntecipacao(antParams) : EMPTY_ANTECIPACAO_RESULT), [antParams, p.activeAnt]);

  return html`<div className="fade-in">
    <${PrintToolbar} title="💳 Antecipação Salarial" />
    <${Section} title="1. Originação e Receita">
      <div className="grid-4">
        <${Inp} label="Ticket médio do salário (R$)" value=${p.ticketMedioAnt} onChange=${v => u('ticketMedioAnt', v)} />
        <${Inp} label="Número de funcionários (qtd)" value=${p.nFuncionariosAnt} onChange=${v => u('nFuncionariosAnt', v)} prefix="" />
        <${Inp} label="% de contratação a.m. - Ano 1" value=${p.pctContratacaoAno1Ant} onChange=${v => u('pctContratacaoAno1Ant', v)} pct=${true} />
        <${Inp} label="% de contratação a.m. - Ano 2" value=${p.pctContratacaoAno2Ant} onChange=${v => u('pctContratacaoAno2Ant', v)} pct=${true} />
        <${Inp} label="% de contratação a.m. - Ano 3" value=${p.pctContratacaoAno3Ant} onChange=${v => u('pctContratacaoAno3Ant', v)} pct=${true} />
        <${Inp} label="Taxa de Juros Cliente (% a.m.)" value=${p.taxaJurosMesAnt} onChange=${v => u('taxaJurosMesAnt', v)} pct=${true} />
      </div>
    </${Section}>

    <${Section} title="2. Custos, Risco e Funding">
      <div className="grid-3">
        <${Inp} label="Inadimplência (%)" value=${p.inadimplenciaAnt} onChange=${v => u('inadimplenciaAnt', v)} pct=${true} />
        <${Inp} label="Custo de Funding - Captação (% a.m.)" value=${p.custoFundingMesAnt} onChange=${v => u('custoFundingMesAnt', v)} pct=${true} />
        <${Inp} label="Custo SH (R$) - Inicial" value=${p.setupSH} onChange=${v => u('setupSH', v)} />
        <${Inp} label="Mensalidade SH (R$) Mensal" value=${p.mensalSH} onChange=${v => u('mensalSH', v)} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Imposto sobre a receita definido em Premissas Gerais: ${fp(p.impostoGlobal || 0, 2)}.</div>
    </${Section}>

    <${Section} title="3. CaaS">
      <div className="grid-4">
        <${Inp} label="Setup CaaS (R$) - Custo inicial" value=${p.setupCaaSAnt} onChange=${v => u('setupCaaSAnt', v)} />
        <${Inp} label="Mensalidade CaaS (R$) Mensal" value=${p.mensalCaaSAnt} onChange=${v => u('mensalCaaSAnt', v)} />
        <${Inp} label="Emissão de CCB (% sobre o valor originado)" value=${p.custoCCBAnt} onChange=${v => u('custoCCBAnt', v)} pct=${true} />
        <${Inp} label="Gestão de Carteira (R$ por contrato ativo)" value=${p.custoGestaoCarteiraAnt} onChange=${v => u('custoGestaoCarteiraAnt', v)} step=${0.01} />
      </div>
    </${Section}>

    <div className="grid-4 mb-20">
      <${Kpi} label="Contratos/Mês Ano 1" value=${fn(r.contratosMes[0] || 0, 1)} color="accent" />
      <${Kpi} label="Volume Originado Ano 1" value=${f(r.desembolsoAno[0] || 0)} color="blue" />
      <${Kpi} label="Spread 3 Anos" value=${f(r.spread3)} color="green" />
      <${Kpi} label="Índ. Lucratividade" value=${`${fn(r.il, 2)}x`} sub="Receita / Custo" color=${r.il > 1.5 ? 'green' : 'accent'} />
    </div>

    <div className="grid-2 mb-20">
      <${Section} title="💰 Resultado por Ano">
        <div className="table-container">
          <table>
            <thead><tr><th>Período</th><th>Receita</th><th>Custos</th><th>Resultado</th></tr></thead>
            <tbody>
              ${r.resultado.map(row => html`
                <tr key=${row.ano}><td>${row.ano}</td><td className="val-pos">${f(row.receita)}</td><td className="val-neg">${f(getAnnualCostValue(row))}</td><td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td></tr>
              `)}
              <tr className="row-total"><td>Total</td><td className="val-pos">${f(sum(r.resultado, row => row.receita))}</td><td className="val-neg">${f(sumAnnualCostValue(r.resultado))}</td><td className="val-pos">${f(r.spread3)}</td></tr>
            </tbody>
          </table>
        </div>
      </${Section}>
      <${ChartBox} title="Receita vs Custos por Ano" type="bar" data=${r.resultado} k1="receita" k2="custoTotal" k3="resultado" c1="#3b82f6" c2="#475569" c3="#10b981" />
    </div>

  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: MICROCRÉDITO
   ═══════════════════════════════════════════════ */
const PageMicrocredito = ({ globalState, setGlobalState }) => {
  const p = globalState;
  const u = useGlobalUpdater(setGlobalState);
  const micParams = useMemo(() => mapMicrocreditoParams(p), [p]);
  const r = useMemo(() => (p.activeMic ? calcMicrocredito(micParams) : EMPTY_MICROCREDITO_RESULT), [micParams, p.activeMic]);
  const contratosMesLabel = fn(r.contratosMes, 1);
  const volumeMensalDisplay = f((p.qtdContratosMensalMic || 0) * (p.ticketMedioMic || 0));
  const parcelaMaximaColaborador = (p.salarioMedioMic || 0) * 0.3;
  const emprestimoMaximoColaborador = useMemo(() => {
    const prazo = Math.max(0, Number(p.prazoMic) || 0);
    const taxa = Math.max(0, Number(p.taxaJurosMesMic) || 0);
    const pmt = Math.max(0, Number(parcelaMaximaColaborador) || 0);

    if (!prazo || !pmt) return 0;
    if (taxa === 0) return pmt * prazo;

    return pmt * ((1 - Math.pow(1 + taxa, -prazo)) / taxa);
  }, [parcelaMaximaColaborador, p.prazoMic, p.taxaJurosMesMic]);

  return html`<div className="fade-in">
    <${PrintToolbar} title="💰 Crédito" />
    <${Section} title="1. Originação e Receita">
      <div className="text-xs text-muted" style=${{ marginBottom: 12 }}>Sistema de amortização fixo em PRICE para Crédito.</div>
      <div className="grid-4">
        <${Inp} label="Salário Médio dos Funcionários (R$)" value=${p.salarioMedioMic} onChange=${v => u('salarioMedioMic', v)} />
        <${Inp} label="Quantidade de Contratos (mensal)" value=${p.qtdContratosMensalMic} onChange=${v => u('qtdContratosMensalMic', v)} prefix="" />
        <${Inp} label="Ticket Médio do Empréstimo (R$)" value=${p.ticketMedioMic} onChange=${v => u('ticketMedioMic', v)} />
        <${ReadOnlyField} label="Volume Total Desembolsado (Mês)" value=${volumeMensalDisplay} />
        <${Inp} label="Prazo Médio (Meses)" value=${p.prazoMic} onChange=${v => u('prazoMic', v)} prefix="" suffix="meses" />
        <${Inp} label="Taxa de Juros Cliente (% a.m.)" value=${p.taxaJurosMesMic} onChange=${v => u('taxaJurosMesMic', v)} pct=${true} />
        <${ReadOnlyField} label="Parcela Máxima do Colaborador (30% do salário)" value=${f2(parcelaMaximaColaborador)} />
        <${ReadOnlyField} label="Empréstimo Máximo Elegível" value=${f2(emprestimoMaximoColaborador)} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>
        Valores informativos com base no salário médio, prazo e taxa de juros. Não entram no P&L nem nas tabelas do produto.
      </div>
    </${Section}>

    <${Section} title="2. Custos, Risco e Funding">
      <div className="grid-3">
        <${Inp} label="Inadimplência / PDD (%)" value=${p.inadimplenciaMic} onChange=${v => u('inadimplenciaMic', v)} pct=${true} />
        <${Inp} label="Custo de Funding / Captação (% a.m.)" value=${p.custoFundingMesMic} onChange=${v => u('custoFundingMesMic', v)} pct=${true} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Imposto sobre a receita definido em Premissas Gerais: ${fp(p.impostoGlobal || 0, 2)}.</div>
    </${Section}>

    <${Section} title="3. CaaS">
      <div className="grid-4">
        <${Inp} label="Taxa de Emissão de CCB (% do valor do contrato)" value=${p.custoCCBMic} onChange=${v => u('custoCCBMic', v)} pct=${true} />
        <${Inp} label="Gestão de Carteira (R$ por contrato ativo/mês)" value=${p.custoContaAtiva} onChange=${v => u('custoContaAtiva', v)} step=${0.01} />
        <${Inp} label="Mensalidade CaaS" value=${p.mensalidadeMic} onChange=${v => u('mensalidadeMic', v)} />
        <${Inp} label="Setup CaaS" value=${p.setupCaaSMic} onChange=${v => u('setupCaaSMic', v)} />
      </div>
    </${Section}>

    <div className="grid-5 mb-20">
      <${Kpi} label="Volume/Mês" value=${f(r.desembolsoMes)} color="accent" />
      <${Kpi} label="Contratos/Mês" value=${contratosMesLabel} sub="Sistema PRICE" color="blue" />
      <${Kpi} label="Receita de Juros (3 anos)" value=${f(sum(r.receita))} color="blue" />
      <${Kpi} label="Spread 3 Anos" value=${f(r.spread3)} color="green" />
      <${Kpi} label="Carteira Média 36m" value=${f(r.carteiraMedia36)} color="purple" />
    </div>

    <div className="grid-2 mb-20">
      <${Section} title="💰 Resultado por Ano">
        <div className="table-container">
          <table>
            <thead><tr><th>Período</th><th>Receita</th><th>Custos</th><th>Spread</th></tr></thead>
            <tbody>
              ${r.resultado.map(row => html`
                <tr key=${row.ano}><td>${row.ano}</td><td className="val-pos">${f(row.receita)}</td><td className="val-neg">${f(getAnnualCostValue(row))}</td><td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td></tr>
              `)}
              <tr className="row-total"><td>Total</td><td>${f(sum(r.resultado, row => row.receita))}</td><td>${f(sumAnnualCostValue(r.resultado))}</td><td className="val-pos">${f(r.spread3)}</td></tr>
            </tbody>
          </table>
        </div>
      </${Section}>
      <${ChartBox} title="Lucro Líquido Quadrimestral" type="bar" data=${r.graficos.lucroLiquidoQuadrimestral} k1="resultado" c1="#10b981" nameKey="periodo" />
    </div>

  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: BAAS
   ═══════════════════════════════════════════════ */
const PageBaaS = ({ globalState, setGlobalState }) => {
  const p = globalState;
  const u = useGlobalUpdater(setGlobalState);
  const baasParams = useMemo(() => mapBaaSParams(p), [p]);
  const r = useMemo(() => (p.activeBol ? calcBaaS(baasParams) : EMPTY_BAAS_RESULT), [baasParams, p.activeBol]);
  const chartData = [
    {
      name: 'Conta Digital',
      receita: r.subprodutos.contaDigital.receitaMensal * TOTAL_SIMULATION_MONTHS,
      custo: (r.subprodutos.contaDigital.custoMensal * TOTAL_SIMULATION_MONTHS) + r.subprodutos.contaDigital.custoD0,
      resultado: (r.subprodutos.contaDigital.receitaMensal * TOTAL_SIMULATION_MONTHS) - ((r.subprodutos.contaDigital.custoMensal * TOTAL_SIMULATION_MONTHS) + r.subprodutos.contaDigital.custoD0)
    },
    {
      name: 'PIX',
      receita: r.subprodutos.pix.receitaMensal * TOTAL_SIMULATION_MONTHS,
      custo: r.subprodutos.pix.custoMensal * TOTAL_SIMULATION_MONTHS,
      resultado: (r.subprodutos.pix.receitaMensal - r.subprodutos.pix.custoMensal) * TOTAL_SIMULATION_MONTHS
    },
    {
      name: 'Boleto',
      receita: r.subprodutos.boleto.receitaMensal * TOTAL_SIMULATION_MONTHS,
      custo: r.subprodutos.boleto.custoMensal * TOTAL_SIMULATION_MONTHS,
      resultado: (r.subprodutos.boleto.receitaMensal - r.subprodutos.boleto.custoMensal) * TOTAL_SIMULATION_MONTHS
    },
    {
      name: 'Cartão',
      receita: r.subprodutos.cartao.receitaMensal * TOTAL_SIMULATION_MONTHS,
      custo: (r.subprodutos.cartao.custoMensal * TOTAL_SIMULATION_MONTHS) + r.subprodutos.cartao.custoD0,
      resultado: (r.subprodutos.cartao.receitaMensal * TOTAL_SIMULATION_MONTHS) - ((r.subprodutos.cartao.custoMensal * TOTAL_SIMULATION_MONTHS) + r.subprodutos.cartao.custoD0)
    },
    {
      name: 'Débito Auto',
      receita: r.subprodutos.debitoAutomatico.receitaMensal * TOTAL_SIMULATION_MONTHS,
      custo: r.subprodutos.debitoAutomatico.custoMensal * TOTAL_SIMULATION_MONTHS,
      resultado: (r.subprodutos.debitoAutomatico.receitaMensal - r.subprodutos.debitoAutomatico.custoMensal) * TOTAL_SIMULATION_MONTHS
    },
    {
      name: 'Total BaaS',
      receita: r.receita3Anos,
      custo: r.custoTotal3Anos,
      resultado: r.resultado3Anos
    }
  ];

  return html`<div className="fade-in">
    <${PrintToolbar} title="🏦 BaaS (Banking as a Service)" />

    <${Section} title="1. Conta Digital">
      <div className="grid-4">
        <${Inp} label="Número de clientes (Qtd)" value=${p.nClientesBaas} onChange=${v => u('nClientesBaas', v)} prefix="" />
        <${Inp} label="Mensalidade da Conta (R$)" value=${p.mensalidadeContaBaas} onChange=${v => u('mensalidadeContaBaas', v)} step=${0.01} />
        <${Inp} label="Custo Setup BaaS (R$)" value=${p.custoSetupBaas} onChange=${v => u('custoSetupBaas', v)} />
        <${Inp} label="Custo Mensalidade BaaS (R$)" value=${p.custoMensalidadeBaas} onChange=${v => u('custoMensalidadeBaas', v)} step=${0.01} />
        <${Inp} label="Custo por Nova Conta Criada (R$)" value=${p.custoNovaContaBaas} onChange=${v => u('custoNovaContaBaas', v)} step=${0.01} />
        <${Inp} label="Custo de Mensalidade por Conta Ativa (R$)" value=${p.custoMensalContaAtivaBaas} onChange=${v => u('custoMensalContaAtivaBaas', v)} step=${0.01} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Imposto sobre a receita definido em Premissas Gerais: ${fp(p.impostoGlobal || 0, 2)}.</div>
    </${Section}>

    <${Section} title="2. PIX">
      <div className="grid-4">
        <${Inp} label="Quantidade de Pix Out por Cliente (un/mês)" value=${p.qtdPixOutClienteBaas} onChange=${v => u('qtdPixOutClienteBaas', v)} prefix="" />
        <${ReadOnlyField} label="Total de Pix Realizados" value=${fn(r.subprodutos.pix.totalMensal)} />
        <${Inp} label="Receita por Pix Realizado (R$)" value=${p.receitaPixBaas} onChange=${v => u('receitaPixBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Receita Total Pix" value=${f(r.subprodutos.pix.receitaMensal)} />
        <${Inp} label="Custo por Pix Realizado (R$)" value=${p.custoPixBaas} onChange=${v => u('custoPixBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Custo Total Pix" value=${f(r.subprodutos.pix.custoMensal)} />
      </div>
    </${Section}>

    <${Section} title="3. Boleto">
      <div className="grid-4">
        <${Inp} label="Quantidade de Boletos por Cliente (un/mês)" value=${p.qtdBoletoClienteBaas} onChange=${v => u('qtdBoletoClienteBaas', v)} prefix="" />
        <${ReadOnlyField} label="Total de Boletos Realizados" value=${fn(r.subprodutos.boleto.totalMensal)} />
        <${Inp} label="Receita por Boleto Realizado (R$)" value=${p.receitaBoletoBaas} onChange=${v => u('receitaBoletoBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Receita Total Boleto" value=${f(r.subprodutos.boleto.receitaMensal)} />
        <${Inp} label="Custo por Boleto Realizado (R$)" value=${p.custoBoletoBaas} onChange=${v => u('custoBoletoBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Custo Total Boleto" value=${f(r.subprodutos.boleto.custoMensal)} />
      </div>
    </${Section}>

    <${Section} title="4. Cartão">
      <div className="grid-4">
        <${Inp} label="Quantidade de Cartões Emitidos (Qtd)" value=${p.qtdCartoesBaas} onChange=${v => u('qtdCartoesBaas', v)} prefix="" />
        <${Inp} label="Gasto Médio em cada cartão/mês (R$)" value=${p.gastoMedioCartaoBaas} onChange=${v => u('gastoMedioCartaoBaas', v)} />
        <${Inp} label="Receita Fee Cartão (%)" value=${p.feeReceitaCartaoBaas} onChange=${v => u('feeReceitaCartaoBaas', v)} pct=${true} />
        <${Inp} label="Receita de Mensalidade por Cartão (R$)" value=${p.receitaMensalidadeCartaoBaas} onChange=${v => u('receitaMensalidadeCartaoBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Receita Total Cartão" value=${f(r.subprodutos.cartao.receitaMensal)} />
        <${Inp} label="Custo de Emissão de Cartão unitário (R$)" value=${p.custoEmissaoCartaoBaas} onChange=${v => u('custoEmissaoCartaoBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Custo Total de Emissão" value=${f(r.subprodutos.cartao.custoD0)} />
        <${Inp} label="Custo Mensalidade por Cartão Ativo (R$)" value=${p.custoMensalidadeCartaoBaas} onChange=${v => u('custoMensalidadeCartaoBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Custo Total Mensalidade Cartão" value=${f(r.subprodutos.cartao.custoMensal)} />
      </div>
    </${Section}>

    <${Section} title="5. Débito Automático">
      <div className="grid-4">
        <${Inp} label="Quantidade de Débitos Automáticos (mês)" value=${p.qtdDebitosAutoBaas} onChange=${v => u('qtdDebitosAutoBaas', v)} prefix="" />
        <${Inp} label="Receita por Débito Automático (R$)" value=${p.receitaDebitoAutoBaas} onChange=${v => u('receitaDebitoAutoBaas', v)} step=${0.01} />
        <${Inp} label="Custo por Débito Automático (R$)" value=${p.custoDebitoAutoBaas} onChange=${v => u('custoDebitoAutoBaas', v)} step=${0.01} />
        <${ReadOnlyField} label="Receita Total Débito Automático" value=${f(r.subprodutos.debitoAutomatico.receitaMensal)} />
        <${ReadOnlyField} label="Custo Total Débito Automático" value=${f(r.subprodutos.debitoAutomatico.custoMensal)} />
      </div>
    </${Section}>

    <div className="grid-5 mb-20">
      <${Kpi} label="Receita Recorrente / mês" value=${f(r.receitaRecorrenteMensal)} color="blue" />
      <${Kpi} label="Custo Recorrente / mês" value=${f(r.custoRecorrenteMensal)} color="red" />
      <${Kpi} label="Custo D0" value=${f(r.custoD0)} color="accent" />
      <${Kpi} label="Resultado Mês 1" value=${f(r.resultadoMes1)} color=${r.resultadoMes1 >= 0 ? 'green' : 'red'} />
      <${Kpi} label="Resultado 3 Anos" value=${f(r.resultado3Anos)} color=${r.resultado3Anos >= 0 ? 'green' : 'red'} />
    </div>

    <div className="grid-2 mb-20">
      <${Section} title="📋 Resultado do BaaS por Ano">
        <div className="table-container">
          <table>
            <thead><tr><th>Período</th><th>Receita</th><th>Custo</th><th>Lucro</th></tr></thead>
            <tbody>
              ${r.resultado.map(row => html`
                <tr key=${row.ano}>
                  <td>${row.ano}</td>
                  <td className="val-pos">${f(row.receita)}</td>
                  <td className="val-neg">${f(row.custoTotal)}</td>
                  <td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td>
                </tr>
              `)}
              <tr className="row-total">
                <td>Total 3 Anos</td>
                <td className="val-pos">${f(r.receita3Anos)}</td>
                <td className="val-neg">${f(-r.custoTotal3Anos)}</td>
                <td className=${r.resultado3Anos >= 0 ? 'val-pos' : 'val-neg'}>${f(r.resultado3Anos)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </${Section}>
      <${ChartBox} title="Receita vs Custo vs Resultado — BaaS Consolidado" type="bar" data=${chartData} k1="receita" k2="custo" k3="resultado" c1="#3b82f6" c2="#475569" c3="#10b981" />
    </div>

  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: PAYMENTS (ADQUIRENCIA)
   ═══════════════════════════════════════════════ */
const PagePayments = ({ globalState, setGlobalState }) => {
  const p = globalState;
  const u = useGlobalUpdater(setGlobalState);
  const paymentsParams = useMemo(() => mapPaymentsParams(p), [p]);
  const r = useMemo(() => (p.activePay ? calcPayments(paymentsParams) : EMPTY_PAYMENTS_RESULT), [paymentsParams, p.activePay]);
  const tpvMes12 = r.cohortMensal[MONTHS_PER_YEAR - 1]?.tpvTotal || 0;
  const baseAtivaMes12 = r.cohortMensal[MONTHS_PER_YEAR - 1]?.baseAtiva || 0;

  return html`<div className="fade-in">
    <${PrintToolbar} title="💎 Payments (Adquirência)" />
    <${Section} title="1. Receitas">
      <div className="grid-4">
        <${Inp} label="Quantidade de Novos Clientes (mês)" value=${p.qtdNovosClientesPay} onChange=${v => u('qtdNovosClientesPay', v)} prefix="" />
        <${Inp} label="TPV Médio por Cliente (R$)" value=${p.tpvMedioPay} onChange=${v => u('tpvMedioPay', v)} />
        <${ReadOnlyField} label="TPV Total Processado (R$)" value=${f(r.tpvSafraMensal)} />
        <${Inp} label="Spread MDR (%)" value=${p.spreadMdrPay} onChange=${v => u('spreadMdrPay', v)} pct=${true} />
        <${Inp} label="% da Base que Antecipa" value=${p.percAntecipacaoPay} onChange=${v => u('percAntecipacaoPay', v)} pct=${true} />
        <${Inp} label="Spread Antecipação (%)" value=${p.spreadAntecipacaoPay} onChange=${v => u('spreadAntecipacaoPay', v)} pct=${true} />
        <div className="input-group">
          <label className="input-label">Modelo Maquininha</label>
          <div className="input-wrapper">
            <select className="input-field" value=${p.modeloMaquininhaPay || 'Venda'} onChange=${e => u('modeloMaquininhaPay', e.target.value)}>
              <option value="Venda">Venda</option>
              <option value="Aluguel">Aluguel</option>
            </select>
          </div>
        </div>
        <${Inp} label="Receita por Maquininha (R$)" value=${p.receitaMaquininhaPay} onChange=${v => u('receitaMaquininhaPay', v)} step=${0.01} />
      </div>
    </${Section}>

    <${Section} title="2. Custos">
      <div className="grid-4">
        <${Inp} label="Custo da Maquininha (R$)" value=${p.custoMaquininhaPay} onChange=${v => u('custoMaquininhaPay', v)} step=${0.01} />
        <${Inp} label="Custo Setup Plataforma (Único)" value=${p.setupAaaSPay} onChange=${v => u('setupAaaSPay', v)} step=${0.01} />
        <${Inp} label="Mensalidade Fixa AaaS (R$/mês)" value=${p.mensalidadeAaaSPay} onChange=${v => u('mensalidadeAaaSPay', v)} step=${0.01} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Imposto sobre a receita definido em Premissas Gerais: ${fp(p.impostoGlobal || 0, 2)}.</div>
    </${Section}>

    <div className="grid-5 mb-20">
      <${Kpi} label="Novos Clientes / mês" value=${fn(r.qtdNovosClientesMensal)} sub=${paymentsParams.modeloMaquininha} color="accent" />
      <${Kpi} label="TPV Safra / mês" value=${f(r.tpvSafraMensal)} color="purple" />
      <${Kpi} label="Base Ativa M12" value=${fn(Math.round(baseAtivaMes12))} color="blue" />
      <${Kpi} label="Receita Ano 1" value=${f(r.resultadosAnuais.ano1.receita)} color="green" />
      <${Kpi} label="Lucro 3 Anos" value=${f(r.resultado3Anos)} color=${r.resultado3Anos >= 0 ? 'green' : 'red'} />
    </div>

    <div className="grid-2 mb-20">
      <${ChartBox}
        title="Receita e Custos (36 meses)"
        type="line"
        data=${r.graficos.receitaCustoLucroMensal}
        k1="receita"
        k2="custo"
        c1="#10b981"
        c2="#ef4444"
      />
      <${Section} title="📋 Cohort - 12 meses">
        <div className="table-container">
          <table>
            <thead><tr><th>Mês</th><th>Novos Clientes</th><th>Base Ativa</th><th>TPV</th><th>Receita</th><th>Custos</th><th>Impostos</th><th>Lucro</th></tr></thead>
            <tbody>
              ${r.cohort12.map(row => html`
                <tr key=${row.mes}>
                  <td>M${row.mes}</td>
                  <td>${fn(Math.round(row.novosClientes))}</td>
                  <td>${fn(Math.round(row.baseAtiva))}</td>
                  <td>${f(row.tpvTotal)}</td>
                  <td className="val-pos">${f(row.receitaBruta)}</td>
                  <td className="val-neg">${f(-row.custos)}</td>
                  <td className="val-neg">${f(-row.impostos)}</td>
                  <td className=${row.lucro >= 0 ? 'val-pos' : 'val-neg'} style=${getPaymentsProfitCellStyle(row.lucro)}>${f(row.lucro)}</td>
                </tr>
              `)}
            </tbody>
          </table>
        </div>
      </${Section}>
    </div>

    <${Section} title="💰 Resultado por Ano">
      <div className="table-container">
        <table>
          <thead><tr><th>Período</th><th>Receita</th><th>Custo</th><th>Lucro</th></tr></thead>
          <tbody>
            ${r.resultado.map(row => html`
              <tr key=${row.ano}>
                <td>${row.ano}</td>
                <td className="val-pos">${f(row.receita)}</td>
                <td className="val-neg">${f(row.custoTotal)}</td>
                <td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td>
              </tr>
            `)}
            <tr className="row-total">
              <td>Total (Projeto)</td>
              <td className="val-pos">${f(r.resultadosAnuais.total.receita)}</td>
              <td className="val-neg">${f(-r.custoTotal3Anos)}</td>
              <td className=${r.resultado3Anos >= 0 ? 'val-pos' : 'val-neg'}>${f(r.resultado3Anos)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </${Section}>

    <div className="grid-2 mb-20">
      <${ChartBox} title="Lucro Líquido Quadrimestral" type="bar" data=${r.graficos.lucroLiquidoQuadrimestral} k1="resultado" c1="#10b981" nameKey="periodo" />
      <${Section} title="📌 KPIs de Empilhamento">
        <div className="grid-2">
          <${Kpi} label="TPV Mês 12" value=${f(tpvMes12)} color="purple" />
          <${Kpi} label="Receita Mês 12" value=${f(r.cohortMensal[MONTHS_PER_YEAR - 1]?.receitaBruta || 0)} color="green" />
          <${Kpi} label="Custos Mês 12" value=${f(-(r.cohortMensal[MONTHS_PER_YEAR - 1]?.custos || 0))} color="red" />
          <${Kpi} label="Lucro Mês 12" value=${f(r.cohortMensal[MONTHS_PER_YEAR - 1]?.lucro || 0)} color=${(r.cohortMensal[MONTHS_PER_YEAR - 1]?.lucro || 0) >= 0 ? 'green' : 'red'} />
        </div>
      </${Section}>
    </div>

  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: FLOAT
   ═══════════════════════════════════════════════ */
const PageFloat = ({ globalState, setGlobalState }) => {
  const p = globalState;
  const u = useGlobalUpdater(setGlobalState);
  const floatParams = useMemo(() => mapFloatParams(p), [p]);
  const r = useMemo(() => (p.activeFlo ? calcFloat(floatParams) : EMPTY_FLOAT_RESULT), [floatParams, p.activeFlo]);

  return html`<div className="fade-in">
    <${PrintToolbar} title="📈 Float" />
    <${Section} title="⚙️ Premissas — Float">
      <div className="grid-5">
        <${Inp} label="Dinheiro disponível para o float (mês) - R$" value=${p.dinheiroDisponivel} onChange=${v => u('dinheiroDisponivel', v)} />
        <${Inp} label="Qts dias o dinheiro dorme na conta" value=${p.diasNaConta} onChange=${v => u('diasNaConta', v)} prefix="" />
        <${Inp} label="CDI Anual - %" value=${p.cdiAnual} onChange=${v => u('cdiAnual', v)} pct=${true} />
        <${Inp} label="Remuneração do Float - % do CDI" value=${p.percentualCDI} onChange=${v => u('percentualCDI', v)} pct=${true} />
        <${ReadOnlyField} label="Receita Mensal (R$)" value=${f(r.receitaMensal)} />
        <${ReadOnlyField} label="Receita Anual (R$)" value=${f(r.receitaAnual)} />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Imposto sobre a receita definido em Premissas Gerais: ${fp(p.impostoGlobal || 0, 2)}.</div>
    </${Section}>

    <div className="grid-4 mb-20">
      <${Kpi} label="Taxa Diária CDI" value=${fp(r.cdiDiario, 2)} color="accent" />
      <${Kpi} label="Taxa Efetiva do Período" value=${fp(r.taxaPeriodo, 2)} color="blue" />
      <${Kpi} label="Imposto Mensal" value=${f(r.impostoMensal)} color="red" />
      <${Kpi} label="Lucro Mensal Líquido" value=${f(r.lucroMensal)} color="green" />
    </div>

    <${Section} title="📊 Matriz de Sensibilidade — Receita Float">
      <${FloatSensitivityTable} matrixDias=${r.matrizDias} matriz=${r.matriz} matrizMax=${r.matrizMax} />
    </${Section}>

  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: P&L SIMPLIFICADO
   ═══════════════════════════════════════════════ */
const PagePnLSimplificado = ({ globalState }) => {
  const r = useMemo(() => calcPnLSimplificado(globalState), [globalState]);
  const ano3 = r[2] || { recBanking: 0, recPayments: 0, recFloat: 0, recCredito: 0, recBruta: 0 };
  const capexProjeto = Math.abs(globalState.investimento || 0);
  const setupFinscaleD0 = Math.abs(globalState.setupFinscale || 0);
  const opexOperacionalAno1 = Math.abs(r[0]?.opexOperacional || 0);
  const opexOperacionalAno2 = Math.abs(r[1]?.opexOperacional || 0);
  const opexOperacionalAno3 = Math.abs(r[2]?.opexOperacional || 0);
  const mensalidadeFinscaleMensal = Math.abs(globalState.mensalidadeFinscale || 0);

  const COLORS = ['#f0b429', '#3b82f6', '#a855f7', '#10b981'];
  const pieData = [
    { name: 'BaaS', value: ano3.recBanking },
    { name: 'Payments', value: ano3.recPayments },
    { name: 'Float', value: ano3.recFloat },
    { name: 'Crédito', value: ano3.recCredito },
  ];

  return html`<div className="fade-in">
      <${PrintToolbar} title="📋 P&L Simplificado" />
      <div className="grid-5 mb-20">
        ${pieData.map((d, i) => html`
          <${Kpi} key=${d.name} label=${d.name} value=${f(d.value)} sub=${fp(ano3.recBruta > 0 ? d.value / ano3.recBruta : 0)} color=${['accent', 'blue', 'purple', 'green'][i]} />
        `)}
      </div>

    <div className="grid-2 mb-20">
      <${Section} title="📊 Composição da Receita (Ano 3)">
        <${ResponsiveContainer} width="100%" height=${280}>
          <${PieChart}>
            <${Pie} data=${pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius=${100} innerRadius=${55} strokeWidth=${2} stroke="#1a1f2e">
              ${pieData.map((_, i) => html`<${Cell} key=${i} fill=${COLORS[i]} />`)}
            </${Pie}>
            <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
            <${Legend} wrapperStyle=${{ fontSize: 11 }} />
          </${PieChart}>
        </${ResponsiveContainer}>
      </${Section}>
      <${ChartBox} title="Receita Bruta por Ano" type="bar" data=${r} k1="recBanking" k2="recPayments" k3="recFloat" k4="recCredito" c1="#f0b429" c2="#3b82f6" c3="#a855f7" c4="#10b981" />
    </div>

    <${Section} title="💼 CAPEX e OPEX Conectados ao P&L">
      <div className="grid-5">
        <${Kpi} label="CAPEX Projeto (D0)" value=${f(capexProjeto)} color="purple" />
        <${Kpi} label="Setup Finscale (D0)" value=${f(setupFinscaleD0)} color="accent" />
        <${Kpi} label="OPEX Operacional Ano 1" value=${f(opexOperacionalAno1)} color="blue" />
        <${Kpi} label="OPEX Operacional Ano 2" value=${f(opexOperacionalAno2)} color="blue" />
        <${Kpi} label="OPEX Operacional Ano 3" value=${f(opexOperacionalAno3)} color="blue" />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Mensalidade Finscale fixa durante os 36 meses: ${f(mensalidadeFinscaleMensal)}/mês.</div>
    </${Section}>

    <${Section} title="📋 DRE Simplificado">
      <div className="table-container">
        <table>
          <thead><tr><th>Linha</th>${r.map(a => html`<th key=${a.ano}>${a.ano}</th>`)}</tr></thead>
          <tbody>
            <tr><td>1.1 BaaS</td>${r.map(a => html`<td key=${a.ano}>${f(a.recBanking)}</td>`)}</tr>
            <tr><td>1.2 Payments</td>${r.map(a => html`<td key=${a.ano}>${f(a.recPayments)}</td>`)}</tr>
            <tr><td>1.3 Float</td>${r.map(a => html`<td key=${a.ano}>${f(a.recFloat)}</td>`)}</tr>
            <tr><td>1.4 Crédito</td>${r.map(a => html`<td key=${a.ano}>${f(a.recCredito)}</td>`)}</tr>
            <tr className="row-total"><td><strong>Receita Bruta</strong></td>${r.map(a => html`<td key=${a.ano}><strong>${f(a.recBruta)}</strong></td>`)}</tr>
            <tr><td>(-) Impostos sobre Receitas</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.impostos)}</td>`)}</tr>
            <tr className="row-total"><td><strong>Receita Líquida</strong></td>${r.map(a => html`<td key=${a.ano}><strong>${f(a.recLiquida)}</strong></td>`)}</tr>
            <tr><td>Custos Infra (BaaS)</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.custoBaaS)}</td>`)}</tr>
            <tr><td>Custos Payments</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.custoPayments || 0)}</td>`)}</tr>
            <tr><td>Custo Crédito</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.custoCredito)}</td>`)}</tr>
            <tr className="row-total"><td><strong>Lucro Bruto</strong></td>${r.map(a => html`<td key=${a.ano} className=${a.lucroBruto >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(a.lucroBruto)}</strong></td>`)}</tr>
            <tr><td>Margem Bruta</td>${r.map(a => html`<td key=${a.ano}>${fp(a.margemBruta)}</td>`)}</tr>
            <tr style=${{ height: 16 }}></tr>
            <tr><td>(-) OPEX Operacional</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.opexOperacional)}</td>`)}</tr>
            <tr><td>(-) Mensalidade Finscale</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.opexFinscale)}</td>`)}</tr>
            <tr className="row-total"><td><strong>OPEX Total</strong></td>${r.map(a => html`<td key=${a.ano} className="val-neg"><strong>${f(a.opex)}</strong></td>`)}</tr>
            <tr className="row-total"><td><strong>EBITDA</strong></td>${r.map(a => html`<td key=${a.ano} className=${a.ebitda >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(a.ebitda)}</strong></td>`)}</tr>
            <tr><td>Margem EBITDA</td>${r.map(a => html`<td key=${a.ano}>${fp(a.margemEbitda || 0)}</td>`)}</tr>
            <tr><td>(-) Imposto de Renda (32%)</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.ir)}</td>`)}</tr>
            <tr style=${{ height: 16 }}></tr>
            <tr><td>CAPEX Projeto (D0)</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.capexProjeto)}</td>`)}</tr>
            <tr><td>Setup Finscale (D0)</td>${r.map(a => html`<td key=${a.ano} className="val-neg">${f(a.setupFinscaleD0)}</td>`)}</tr>
            <tr className="row-total" style=${{ background: 'rgba(59, 130, 246, 0.1)' }}><td><strong>Fluxo de Caixa Acumulado</strong></td>${r.map(a => html`<td key=${a.ano} className=${a.caixaAcum >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(a.caixaAcum)}</strong></td>`)}</tr>
          </tbody>
        </table>
      </div>
    </${Section}>
  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: P&L COMPLETO (36 MESES)
   ═══════════════════════════════════════════════ */
const PagePnLCompleto = ({ globalState, setGlobalState }) => {
  const summaryUpdater = useGlobalUpdater(setGlobalState);
  const simulation = useMemo(() => getSimulationData(globalState), [globalState]);
  const r = simulation.rPLC;
  const opexOperacionalAno1 = Math.abs(r.opexOperacionalAno?.[0] || 0);
  const opexOperacionalAno2 = Math.abs(r.opexOperacionalAno?.[1] || 0);
  const opexOperacionalAno3 = Math.abs(r.opexOperacionalAno?.[2] || 0);

  const chartData = r.meses.map(m => ({
    name: `M${m.mes}`,
    Receita: m.recBruta,
    EBITDA: m.ebitda,
    Custos: -(Math.abs(m.custosTrans) + Math.abs(m.opex))
  }));
  const anualChart = [
    { name: 'Ano 1', EBITDA: r.ebitdaAno[0] }, { name: 'Ano 2', EBITDA: r.ebitdaAno[1] }, { name: 'Ano 3', EBITDA: r.ebitdaAno[2] }
  ];
  const paybackValue = typeof r.payback === 'number' ? `Mês ${r.payback}` : 'N/A';
  const ilValue = typeof r.il === 'number' ? `${fn(r.il, 2)}x` : '-';

  return html`<div className="fade-in">
    <${PrintToolbar} title="📊 P&L Completo (36 Meses)" />
    <div className="grid-5 mb-20">
      <${Kpi} label="EBITDA 36 meses" value=${f(r.ebitda36)} color=${getIndicatorColor(r.ebitda36)} />
      <${Kpi} label="Caixa Final" value=${f(r.caixaFinal)} sub=${`Investimento: ${f(r.investimento)}`} color=${getIndicatorColor(r.caixaFinal)} />
      <${Kpi} label="IL" value=${ilValue} sub="EBITDA / Investimento" color=${getIndicatorColor(r.il)} />
      <${Kpi} label="ROIC" value=${fp(r.roic ?? r.roi)} color=${getIndicatorColor(r.roic ?? r.roi)} />
      <${Kpi} label="VPL" value=${f(r.vpl)} sub=${`Descontado a ${fp(r.taxaDescontoVPL || 0, 2)}`} color=${getIndicatorColor(r.vpl)} />
    </div>

    <div className="grid-3 mb-20">
      <${Kpi} label="Breakeven" value=${typeof r.breakeven === 'number' && r.breakeven > 0 ? `Mês ${r.breakeven}` : 'N/A'} sub="EBITDA positivo" color=${typeof r.breakeven === 'number' && r.breakeven > 0 ? 'accent' : 'red'} />
      <${Kpi} label="Payback" value=${paybackValue} sub="Recuperação do investimento" color=${typeof r.payback === 'number' ? 'blue' : 'red'} />
      <${Kpi} label="Investimento" value=${f(r.investimento)} color=${getIndicatorColor(-Math.abs(r.investimento), 'purple', 'purple')} />
    </div>

    <${Section} title="💼 Estrutura de CAPEX e OPEX">
      <div className="grid-5">
        <${Kpi} label="CAPEX Projeto (D0)" value=${f(r.capexProjeto)} color="purple" />
        <${Kpi} label="Setup Finscale (D0)" value=${f(r.setupFinscaleInicial)} color="accent" />
        <${Kpi} label="OPEX Operacional Ano 1" value=${f(opexOperacionalAno1)} color="blue" />
        <${Kpi} label="OPEX Operacional Ano 2" value=${f(opexOperacionalAno2)} color="blue" />
        <${Kpi} label="OPEX Operacional Ano 3" value=${f(opexOperacionalAno3)} color="blue" />
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Mensalidade Finscale fixa durante os 36 meses: ${f(r.mensalidadeFinscaleMensal)}/mês.</div>
    </${Section}>

    <div className="grid-2 mb-20">
      <${Section} title="📈 Receita, EBITDA e Custos (36 meses)">
        <${ResponsiveContainer} width="100%" height=${300}>
          <${LineChart} data=${chartData}>
            <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
            <${XAxis} dataKey="name" tick=${{ fill: '#9ca3af', fontSize: 9 }} interval=${2} />
            <${YAxis} domain=${['auto', 'auto']} tick=${{ fill: '#9ca3af', fontSize: 10 }} tickFormatter=${v => `${Math.round(v / 1000)}k`} />
            <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
            <${Legend} wrapperStyle=${{ fontSize: 11 }} />
            <${Line} type="monotone" dataKey="Receita" stroke="#10b981" strokeWidth=${2.5} dot=${false} />
            <${Line} type="monotone" dataKey="EBITDA" stroke="#f0b429" strokeWidth=${2.5} dot=${false} />
            <${Line} type="monotone" dataKey="Custos" stroke="#ef4444" strokeWidth=${2.5} dot=${false} />
          </${LineChart}>
        </${ResponsiveContainer}>
      </${Section}>

      <${Section} title="📊 EBITDA Anual">
        <${ResponsiveContainer} width="100%" height=${300}>
          <${BarChart} data=${anualChart}>
            <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
            <${XAxis} dataKey="name" tick=${{ fill: '#9ca3af', fontSize: 11 }} />
            <${YAxis} tick=${{ fill: '#9ca3af', fontSize: 10 }} tickFormatter=${v => `${Math.round(v / 1000)}k`} />
            <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
            <${Bar} dataKey="EBITDA" radius=${[6, 6, 0, 0]}>
              ${anualChart.map((e, i) => html`<${Cell} key=${i} fill=${e.EBITDA >= 0 ? '#10b981' : '#ef4444'} />`)}
            </${Bar}>
          </${BarChart}>
        </${ResponsiveContainer}>
      </${Section}>
    </div>

    <${InteractiveInsights} 
      manualViability=${globalState.manualViability} 
      manualInsights=${globalState.manualInsights} 
      onChange=${summaryUpdater}
    />

    <${Section} title="📄 DRE Detalhado Mensal (36 Meses)">
      <div className="table-container" style=${{ maxHeight: '500px', overflowY: 'auto' }}>
        <table>
          <thead style=${{ position: 'sticky', top: 0, background: '#111827', zIndex: 10 }}>
            <tr><th>Mês</th><th>Receita Bruta</th><th>Impostos</th><th>Lucro Bruto</th><th>EBITDA</th><th>IR (32%)</th><th>Caixa Acum.</th></tr>
          </thead>
          <tbody>
            ${r.meses.map(m => html`
              <tr key=${m.mes}>
                <td>M${m.mes}</td>
                <td className="val-pos">${f(m.recBruta)}</td>
                <td className="val-neg">${f(m.impostos)}</td>
                <td className=${m.lucroBruto >= 0 ? 'val-pos' : 'val-neg'}>${f(m.lucroBruto)}</td>
                <td className=${m.ebitda >= 0 ? 'val-pos' : 'val-neg'}>${f(m.ebitda)}</td>
                <td className="val-neg">${f(m.ir)}</td>
                <td className=${m.caixa >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(m.caixa)}</strong></td>
              </tr>
            `)}
          </tbody>
        </table>
      </div>
    </${Section}>
  </div>`;
};

/* ═══════════════════════════════════════════════
   PAGE: PREMISSAS GERAIS
   ═══════════════════════════════════════════════ */
const PagePremissasGerais = ({ globalState, setGlobalState }) => {
  const u = useGlobalUpdater(setGlobalState);
  const opexMensalBase = Math.abs(globalState.opexPessoas || 0)
    + Math.abs(globalState.opexMarketing || 0)
    + Math.abs(globalState.opexVendas || 0)
    + Math.abs(globalState.opexJuridico || 0)
    + Math.abs(globalState.opexOutros || 0)
    + Math.abs(globalState.opexDevs || 0);
  const opexTotalAno1 = opexMensalBase * MONTHS_PER_YEAR;
  const opexTotalAno2 = opexTotalAno1 * (1 + (globalState.crescimentoOpexAno2 || 0));
  const opexTotalAno3 = opexTotalAno2 * (1 + (globalState.crescimentoOpexAno3 || 0));
  const rampOptions = [
    {
      value: 'Sem Rampagem',
      title: 'Flag 1 - Sem Rampagem (100% Capacity)',
      text: 'Cenário plano no papel. Assume operação plena desde o mês 1.'
    },
    {
      value: 'Otimista',
      title: 'Flag 2 - Otimista (Maturidade no Mês 12)',
      text: 'Começa em 15% da capacidade e chega a 100% no final do Ano 1.'
    },
    {
      value: 'Conservador',
      title: 'Flag 3 - Conservador / Base (Maturidade no Mês 24)',
      text: 'Começa em 10% e chega a 100% apenas no final do Ano 2.'
    },
    {
      value: 'Pessimista',
      title: 'Flag 4 - Pessimista (Maturidade no Mês 36)',
      text: 'Começa em 5% e só atinge a capacidade plena no fim do terceiro ano.'
    }
  ];
  const applyRampScenario = () => {
    setGlobalState(prev => ({
      ...prev,
      rampScenario: prev.rampScenarioDraft || prev.rampScenario || 'Sem Rampagem'
    }));
  };

  return html`<div className="fade-in">
    <div className="grid-2">
      <div style=${{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <${Section} title="🎯 Produtos Ativos do Portfólio">
          <div style=${{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '10px 0' }}>
            <label className="checkbox-label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#f1f5f9' }}>
              <input type="checkbox" checked=${globalState.activeBol} onChange=${e => u('activeBol', e.target.checked)} /> BaaS
            </label>
            <label className="checkbox-label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#f1f5f9' }}>
              <input type="checkbox" checked=${globalState.activeFlo} onChange=${e => u('activeFlo', e.target.checked)} /> Float
            </label>
            <label className="checkbox-label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#f1f5f9' }}>
              <input type="checkbox" checked=${globalState.activeMic} onChange=${e => u('activeMic', e.target.checked)} /> Crédito
            </label>
            <label className="checkbox-label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#f1f5f9' }}>
              <input type="checkbox" checked=${globalState.activeAnt} onChange=${e => u('activeAnt', e.target.checked)} /> Antecipação Salarial
            </label>
            <label className="checkbox-label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#f1f5f9' }}>
              <input type="checkbox" checked=${globalState.activeFin} onChange=${e => u('activeFin', e.target.checked)} /> Financiamento
            </label>
            <label className="checkbox-label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: '#f1f5f9' }}>
              <input type="checkbox" checked=${globalState.activePay} onChange=${e => u('activePay', e.target.checked)} /> Payments (Adquirência)
            </label>
          </div>
        </${Section}>

        <${Section} title="🚀 Ramp-up (Tração)">
          <div style=${{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            ${rampOptions.map(option => html`
              <label key=${option.value} className="checkbox-label" style=${{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                cursor: 'pointer',
                color: '#f1f5f9',
                padding: '10px 12px',
                borderRadius: 12,
                border: (globalState.rampScenarioDraft || globalState.rampScenario || 'Sem Rampagem') === option.value ? '1px solid rgba(59,130,246,0.5)' : '1px solid rgba(148,163,184,0.15)',
                background: (globalState.rampScenarioDraft || globalState.rampScenario || 'Sem Rampagem') === option.value ? 'rgba(59,130,246,0.08)' : 'rgba(15,23,42,0.3)'
              }}>
                <input
                  type="radio"
                  name="rampScenario"
                  checked=${(globalState.rampScenarioDraft || globalState.rampScenario || 'Sem Rampagem') === option.value}
                  onChange=${() => u('rampScenarioDraft', option.value)}
                />
                <div>
                  <div style=${{ fontWeight: 700, marginBottom: 4 }}>${option.title}</div>
                  <div className="text-xs text-muted">${option.text}</div>
                </div>
              </label>
            `)}
          </div>
          <div style=${{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button className="print-btn" onClick=${applyRampScenario}>Atualizar Cenário</button>
            <div className="text-xs text-muted">Cenário aplicado na calculadora: <strong>${globalState.rampScenario || 'Sem Rampagem'}</strong></div>
          </div>
        </${Section}>
      </div>

      <div style=${{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <${Section} title="1. 🧾 Dados da Proposta (Obrigatório)">
          <div className="grid-2">
            <${Txt}
              label="Razão Social *"
              value=${globalState.nomeCliente}
              placeholder="Ex.: Empresa ABC Ltda"
              maxLength=${120}
              onChange=${(e) => u('nomeCliente', e.target.value)}
            />
            <${Txt}
              label="CNPJ *"
              value=${globalState.cnpjCliente}
              placeholder="00.000.000/0000-00"
              maxLength=${18}
              inputMode="numeric"
              autoComplete="off"
              onChange=${(e) => u('cnpjCliente', formatCnpjMask(e.target.value))}
            />
            <${Txt}
              label="Data *"
              value=${globalState.dataCliente}
              placeholder="DD/MM/AAAA"
              maxLength=${10}
              inputMode="numeric"
              pattern="\\d{2}/\\d{2}/\\d{4}"
              autoComplete="off"
              onChange=${(e) => u('dataCliente', formatDateMask(e.target.value))}
            />
            <${Inp} label="Número de Funcionários (qtd) *" value=${globalState.numeroFuncionariosCliente} onChange=${v => u('numeroFuncionariosCliente', v)} prefix="" />
            <${Inp} label="Faturamento Anual (R$) *" value=${globalState.faturamentoAnualCliente} onChange=${v => u('faturamentoAnualCliente', v)} />
            <${Txt}
              label="Responsável pela proposta *"
              value=${globalState.responsavelProposta}
              placeholder="Nome do responsável"
              maxLength=${120}
              onChange=${(e) => u('responsavelProposta', e.target.value)}
            />
          </div>
          <div style=${{ marginTop: 16 }}>
            <div className="text-xs text-muted" style=${{ marginBottom: 8 }}>Tipo da proposta *</div>
            <div className="flex gap-8">
              ${PROPOSAL_TYPE_OPTIONS.map(tipo => html`
                <button
                  key=${tipo}
                  className=${`nav-tab ${normalizeProposalType(globalState.tipoProposta || 'Time Comercial') === tipo ? 'active' : ''}`}
                  onClick=${() => u('tipoProposta', tipo)}
                >
                  ${tipo}
                </button>
              `)}
            </div>
          </div>
        </${Section}>

        <${Section} title="2. 💎 CAPEX">
          <div className="grid-2">
            <${Inp} label="Verba de investimento inicial destinada ao projeto (R$) - d0" value=${globalState.investimento} onChange=${v => u('investimento', v)} />
          </div>
        </${Section}>

        <${Section} title="3. 🏢 OPEX">
          <div className="grid-2">
            <${Inp} label="Setup Finscale (R$ Inicial - d0)" value=${globalState.setupFinscale} onChange=${v => u('setupFinscale', v)} />
            <${Inp} label="Mensalidade Finscale (R$ mensal)" value=${globalState.mensalidadeFinscale} onChange=${v => u('mensalidadeFinscale', v)} />
            <${Inp} label="Pessoas (Salários)" value=${globalState.opexPessoas} onChange=${v => u('opexPessoas', v)} />
            <${Inp} label="Marketing" value=${globalState.opexMarketing} onChange=${v => u('opexMarketing', v)} />
            <${Inp} label="Vendas" value=${globalState.opexVendas} onChange=${v => u('opexVendas', v)} />
            <${Inp} label="Jurídico & Compliance" value=${globalState.opexJuridico} onChange=${v => u('opexJuridico', v)} />
            <${Inp} label="Devs & Tecnologia" value=${globalState.opexDevs} onChange=${v => u('opexDevs', v)} />
            <${Inp} label="Outros" value=${globalState.opexOutros} onChange=${v => u('opexOutros', v)} />
          </div>
          <div className="grid-2" style=${{ marginTop: 16 }}>
            <${ReadOnlyField} label="Custo Total de OPEX (Ano 1)" value=${f(opexTotalAno1)} />
            <${Inp} label="Crescimento de OPEX Ano 2 (%)" value=${globalState.crescimentoOpexAno2} onChange=${v => u('crescimentoOpexAno2', v)} pct=${true} />
            <${Inp} label="Crescimento de OPEX Ano 3 (%)" value=${globalState.crescimentoOpexAno3} onChange=${v => u('crescimentoOpexAno3', v)} pct=${true} />
            <${ReadOnlyField} label="Custo Total de OPEX (Ano 2)" value=${f(opexTotalAno2)} />
            <${ReadOnlyField} label="Custo Total de OPEX (Ano 3)" value=${f(opexTotalAno3)} />
          </div>
          <div className="text-xs text-muted" style=${{ marginTop: 12 }}>Mensalidade Finscale permanece fixa durante os 36 meses. O crescimento acima vale apenas para as demais células de OPEX.</div>
        </${Section}>

        <${Section} title="4. 📐 Premissas Financeiras">
          <div className="grid-2">
            <${Inp} label="Imposto Global sobre Receita (%)" value=${globalState.impostoGlobal} onChange=${v => u('impostoGlobal', v)} pct=${true} />
            <${Inp} label="Taxa de Desconto VPL (% a.a.)" value=${globalState.taxaDescontoVPL} onChange=${v => u('taxaDescontoVPL', v)} pct=${true} />
          </div>
          <div className="text-xs text-muted" style=${{ marginTop: 12 }}>
            O imposto global é aplicado sobre a receita bruta de todos os produtos para formar a receita líquida. A taxa de desconto é usada exclusivamente no cálculo do VPL no P&L Completo.
          </div>
        </${Section}>
      </div>
    </div>
  </div>`;
};

const PageAdminPropostas = ({ propostas, onUpdateStatus, onDeleteProposta, onDeleteSelectedPropostas, onDownloadProposalCSV, onExportGlobalCSV, isAuthenticated, authForm, onAuthFieldChange, onLogin, onLogout }) => {
  const statusOptions = ['Em andamento', 'Fechada', 'Declinada'];
  const [selectedIds, setSelectedIds] = useState([]);
  const [globalExportFilters, setGlobalExportFilters] = useState({
    startDate: '',
    endDate: '',
    selectAll: true
  });
  const visibleIds = useMemo(() => propostas.map((proposta) => proposta.id), [propostas]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => visibleIds.includes(id)));
  }, [visibleIds]);

  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const selectedCount = selectedIds.length;

  const toggleAll = (checked) => {
    setSelectedIds(checked ? visibleIds : []);
  };

  const toggleOne = (id, checked) => {
    setSelectedIds((prev) => (
      checked
        ? Array.from(new Set([...prev, id]))
        : prev.filter((currentId) => currentId !== id)
    ));
  };

  const handleDeleteSelected = () => {
    if (!selectedIds.length) return;
    onDeleteSelectedPropostas(selectedIds);
    setSelectedIds([]);
  };

  if (!isAuthenticated) {
    return html`<div className="fade-in">
      <${Section} title="🔒 Login Admin">
        <div className="admin-login-grid">
          <${Txt}
            label="Usuário"
            value=${authForm.username}
            placeholder="Finscale"
            autoComplete="username"
            onKeyDown=${(e) => e.key === 'Enter' && onLogin()}
            onChange=${(e) => onAuthFieldChange('username', e.target.value)}
          />
          <${Txt}
            label="Senha"
            type="password"
            value=${authForm.password}
            placeholder="Digite sua senha"
            autoComplete="current-password"
            onKeyDown=${(e) => e.key === 'Enter' && onLogin()}
            onChange=${(e) => onAuthFieldChange('password', e.target.value)}
          />
        </div>
        <div className="admin-login-actions">
          <button className="print-btn" onClick=${onLogin}>Entrar no Admin</button>
        </div>
        ${authForm.error && html`<div className="admin-login-error">${authForm.error}</div>`}
      </${Section}>
    </div>`;
  }

  return html`<div className="fade-in">
    <${PrintToolbar} title="📋 Admin - Propostas" subtitle="Pipeline de propostas salvas" />
    <${Section} title="🗂️ Exportação Global de Dados">
      <div className="admin-login-grid">
        <${Txt}
          label="Data de Início"
          type="date"
          value=${globalExportFilters.startDate}
          onChange=${(e) => setGlobalExportFilters((prev) => ({ ...prev, startDate: e.target.value }))}
        />
        <${Txt}
          label="Data Final"
          type="date"
          value=${globalExportFilters.endDate}
          onChange=${(e) => setGlobalExportFilters((prev) => ({ ...prev, endDate: e.target.value }))}
        />
        <div className="input-group">
          <label className="input-label">Selecionar Tudo</label>
          <div className="input-wrapper" style=${{ minHeight: '46px', display: 'flex', alignItems: 'center', padding: '0 14px' }}>
            <input
              type="checkbox"
              checked=${globalExportFilters.selectAll}
              onChange=${(e) => setGlobalExportFilters((prev) => ({ ...prev, selectAll: e.target.checked }))}
            />
          </div>
        </div>
      </div>
      <div className="admin-login-actions" style=${{ marginTop: 12 }}>
        <button className="print-btn" onClick=${() => onExportGlobalCSV(globalExportFilters)}>Exportar Base Completa (CSV)</button>
      </div>
      <div className="text-xs text-muted" style=${{ marginTop: 10 }}>
        ${globalExportFilters.selectAll
          ? 'Selecionar Tudo ativo: a exportação vai ignorar o filtro de datas e puxar toda a base salva.'
          : 'Filtro por período: a exportação considera a Data de Criação entre a Data de Início e a Data Final, incluindo o fim do dia.'}
      </div>
    </${Section}>
    <${Section} title="📌 Propostas Salvas">
      <div className="admin-login-actions" style=${{ marginBottom: 12 }}>
        <button className="print-btn print-btn-outline" onClick=${onLogout}>Sair do Admin</button>
        <button
          className="print-btn print-btn-outline"
          onClick=${handleDeleteSelected}
          disabled=${selectedCount === 0}
          style=${selectedCount === 0 ? { opacity: 0.55, cursor: 'not-allowed' } : {}}
        >
          Excluir Selecionados${selectedCount ? ` (${selectedCount})` : ''}
        </button>
      </div>
      ${propostas.length === 0 ? html`
        <div className="text-sm text-muted">Nenhuma proposta salva ainda. Ao gerar o PDF no portal principal, a proposta é registrada automaticamente aqui.</div>
      ` : html`
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked=${allSelected}
                    onChange=${(e) => toggleAll(e.target.checked)}
                  />
                </th>
                <th>ID</th>
                <th>Razão Social</th>
                <th>CNPJ</th>
                <th>Funcionários</th>
                <th>Faturamento Anual</th>
                <th>Responsável</th>
                <th>Tipo</th>
                <th>Data</th>
                <th>Status</th>
                <th>Criação</th>
                ${PRODUCT_COLUMNS.map(name => html`<th key=${name}>${name}</th>`)}
                <th>Ações</th>
                <th>EBITDA Consolidado</th>
              </tr>
            </thead>
            <tbody>
              ${propostas.map(proposta => html`
                <tr key=${proposta.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked=${selectedIds.includes(proposta.id)}
                      onChange=${(e) => toggleOne(proposta.id, e.target.checked)}
                    />
                  </td>
                  <td>${proposta.id}</td>
                  <td>${proposta.razaoSocial || proposta.nomeCliente || '-'}</td>
                  <td>${proposta.cnpjCliente || '-'}</td>
                  <td>${proposta.numeroFuncionariosCliente ?? '-'}</td>
                  <td>${proposta.faturamentoAnualCliente ? f(proposta.faturamentoAnualCliente) : '-'}</td>
                  <td>${proposta.responsavelProposta || '-'}</td>
                  <td>${normalizeProposalType(proposta.tipoProposta) || '-'}</td>
                  <td>${proposta.dataCliente || '-'}</td>
                  <td>
                    <select
                      className="admin-select"
                      value=${proposta.status}
                      onChange=${(e) => onUpdateStatus(proposta.id, e.target.value)}
                    >
                      ${statusOptions.map(status => html`<option key=${status} value=${status}>${status}</option>`)}
                    </select>
                  </td>
                  <td>${new Date(proposta.createdAt).toLocaleString('pt-BR')}</td>
                  ${PRODUCT_COLUMNS.map(name => {
      const product = resolveProposalProduct(proposta, name);
      return html`<td key=${name}>
                      ${product ? html`
                        <div className="proposal-cell">R: ${f(product.receita3Anos)}</div>
                        <div className="proposal-cell">C: ${f(product.custo3Anos)}</div>
                        <div className=${`proposal-cell ${product.resultado3Anos >= 0 ? 'val-pos' : 'val-neg'}`}>L: ${f(product.resultado3Anos)}</div>
                      ` : '-'}
                    </td>`;
    })}
                  <td>
                    <div style=${{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button className="print-btn-outline" onClick=${() => onDownloadProposalCSV(proposta)}>Baixar CSV</button>
                      <button className="print-btn-outline" onClick=${() => onDeleteProposta(proposta.id)}>Excluir</button>
                    </div>
                  </td>
                  <td className=${proposta.consolidated.ebitdaAcumulado >= 0 ? 'val-pos' : 'val-neg'}>
                    ${f(proposta.consolidated.ebitdaAcumulado)}
                  </td>
                </tr>
              `)}
            </tbody>
          </table>
        </div>
      `}
    </${Section}>
  </div>`;
};

/* ═══════════════════════════════════════════════
   APP ROOT
   ═══════════════════════════════════════════════ */
export const TABS = [
  { id: 'ger', label: '⚙️ Premissas Gerais', comp: PagePremissasGerais },
  { id: 'bol', label: '🏦 BaaS', comp: PageBaaS, activeKey: 'activeBol' },
  { id: 'flo', label: '📈 Float', comp: PageFloat, activeKey: 'activeFlo' },
  { id: 'mic', label: '💰 Crédito', comp: PageMicrocredito, activeKey: 'activeMic' },
  { id: 'ant', label: '💳 Antecipação Salarial', comp: PageAntecipacao, activeKey: 'activeAnt' },
  { id: 'fin', label: '🏦 Financiamento', comp: PageFinanciamento, activeKey: 'activeFin' },
  { id: 'pay', label: '💎 Payments (Adquirência)', comp: PagePayments, activeKey: 'activePay' },
  { id: 'pls', label: '📋 P&L Simplificado', comp: PagePnLSimplificado },
  { id: 'plc', label: '📊 P&L Completo', comp: PagePnLCompleto },
  { id: 'adm', label: '📋 Admin - Propostas', comp: PageAdminPropostas },
];

/* ── Report PDF Components ── */
const RptHeader = ({ title, pageNum, totalPages, date }) => html`
  <div className="report-header">
    <div>
      <div className="report-header-title">${title}</div>
      <div className="report-header-sub">Calculadora de Viabilidade Financeira Finscale — Resultado de Simulação Dinâmica</div>
    </div>
    <div style=${{ textAlign: 'right' }}>
      <div className="report-header-badge">Página ${pageNum}/${totalPages}</div>
      <div className="report-header-sub" style=${{ marginTop: 4 }}>${date}</div>
    </div>
  </div>
`;

const RptKpi = ({ label, value, cls }) => html`
  <div className="report-kpi-box">
    <div className="report-kpi-label">${label}</div>
    <div className=${`report-kpi-value ${cls || ''}`}>${value}</div>
  </div>
`;

const RptParam = ({ label, value }) => html`
  <div className="report-premissa">
    <div className="report-premissa-label">${label}</div>
    <div className="report-premissa-value">${value}</div>
  </div>
`;

/* ═══════════════════════════════════════════════
   REPORT PDF — 9 páginas curadas
   ═══════════════════════════════════════════════ */
export const ReportPDF = ({ globalState }) => {
  const { useEffect } = React;
  useEffect(() => {
    const timer = setTimeout(() => window.print(), 2000);
    return () => clearTimeout(timer);
  }, []);

  const gs = globalState;
  const date = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  // Compute only active product data for the report.
  const finParams = useMemo(() => (gs.activeFin ? mapFinanciamentoParams(gs) : {}), [gs]);
  const antParams = useMemo(() => (gs.activeAnt ? mapAntecipacaoParams(gs) : {}), [gs]);
  const micParams = useMemo(() => (gs.activeMic ? mapMicrocreditoParams(gs) : {}), [gs]);
  const baasParams = useMemo(() => (gs.activeBol ? mapBaaSParams(gs) : {}), [gs]);
  const paymentsParams = useMemo(() => (gs.activePay ? mapPaymentsParams(gs) : {}), [gs]);
  const floatParams = useMemo(() => (gs.activeFlo ? mapFloatParams(gs) : {}), [gs]);
  const productOutputs = useMemo(() => getActiveProductOutputs(gs), [gs]);
  const { rFin = {}, rAnt = {}, rMic = {}, rBaaS = {}, rPay = {}, rFlo = {} } = productOutputs;
  const rPLS = useMemo(() => calcPnLSimplificado(gs, productOutputs), [gs, productOutputs]);
  const rPLC = useMemo(() => calcPnLCompleto(buildConsolidatedPnLParams(gs, { rFin, rAnt, rMic, rBaaS, rPay, rFlo })), [gs, rFin, rAnt, rMic, rBaaS, rPay, rFlo]);
  const reportOpexAno1 = Math.abs(rPLS[0]?.opexOperacional || 0);
  const reportOpexAno2 = Math.abs(rPLS[1]?.opexOperacional || 0);
  const reportOpexAno3 = Math.abs(rPLS[2]?.opexOperacional || 0);

  // Count active products for total pages
  const activeProducts = [
    gs.activeFin && 'fin', gs.activeAnt && 'ant', gs.activeMic && 'mic',
    gs.activeBol && 'bol', gs.activePay && 'pay', gs.activeFlo && 'flo'
  ].filter(Boolean);
  const totalPages = 1 + activeProducts.length + 2; // Resumo + products + PLS + PLC
  let pageNum = 0;

  // Chart data for P&L Completo
  const chartDataPLC = rPLC.meses.map(m => ({
    name: 'M' + m.mes,
    Receita: m.recBruta,
    EBITDA: m.ebitda,
    Custos: -(Math.abs(m.custosTrans) + Math.abs(m.opex))
  }));
  const anualChartPLC = [
    { name: 'Ano 1', EBITDA: rPLC.ebitdaAno[0] }, { name: 'Ano 2', EBITDA: rPLC.ebitdaAno[1] }, { name: 'Ano 3', EBITDA: rPLC.ebitdaAno[2] }
  ];

  // Pie data for Resumo
  const pieData = [
    { name: 'BaaS', value: rPLS[2]?.recBanking || 0 },
    { name: 'Payments', value: rPLS[2]?.recPayments || 0 },
    { name: 'Float', value: rPLS[2]?.recFloat || 0 },
    { name: 'Crédito', value: rPLS[2]?.recCredito || 0 },
  ];
  const COLORS = ['#f0b429', '#3b82f6', '#a855f7', '#10b981'];

  return html`<div>

    <!-- ════ PÁGINA 1: RESUMO EXECUTIVO ════ -->
    <div className="report-page">
      <${RptHeader} title="📊 Resumo Executivo" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      
      <div className="report-kpi-row">
        <${RptKpi} label="VPL" value=${f(rPLC.vpl)} cls=${rPLC.vpl > 0 ? 'positive' : 'negative'} />
        <${RptKpi} label="IL" value=${fn(rPLC.il, 2) + 'x'} cls=${rPLC.il >= 0 ? 'positive' : 'negative'} />
        <${RptKpi} label="ROIC Projetado" value=${fp(rPLC.roic ?? rPLC.roi)} cls=${(rPLC.roic ?? rPLC.roi) >= 0 ? 'positive' : 'negative'} />
        <${RptKpi} label="Payback" value=${typeof rPLC.payback === 'number' ? ('Mês ' + rPLC.payback) : 'N/A'} cls=${typeof rPLC.payback === 'number' ? 'accent' : 'negative'} />
        <${RptKpi} label="Breakeven Operacional" value=${typeof rPLC.breakeven === 'number' && rPLC.breakeven > 0 ? ('Mês ' + rPLC.breakeven) : 'N/A'} cls=${typeof rPLC.breakeven === 'number' && rPLC.breakeven > 0 ? 'accent' : 'negative'} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Investimento Total" value=${f(rPLC.investimento)} cls="negative" />
        <${RptKpi} label="EBITDA Acum. 36m" value=${f(rPLC.ebitda36)} cls="positive" />
        <${RptKpi} label="Caixa Final Acumulado" value=${f(rPLC.caixaFinal)} cls=${rPLC.caixaFinal > 0 ? 'positive' : 'negative'} />
      </div>

      <div className="report-premissas">
        <${RptParam} label="Razão Social" value=${gs.nomeCliente || '-'} />
        <${RptParam} label="CNPJ" value=${gs.cnpjCliente || '-'} />
        <${RptParam} label="Funcionários" value=${gs.numeroFuncionariosCliente ? fn(gs.numeroFuncionariosCliente) : '-'} />
        <${RptParam} label="Faturamento Anual" value=${gs.faturamentoAnualCliente ? f(gs.faturamentoAnualCliente) : '-'} />
        <${RptParam} label="Responsável" value=${gs.responsavelProposta || '-'} />
        <${RptParam} label="Tipo" value=${gs.tipoProposta || '-'} />
        <${RptParam} label="Data" value=${gs.dataCliente || '-'} />
        <${RptParam} label="Setup Finscale (D0)" value=${f(gs.setupFinscale || 0)} />
        <${RptParam} label="Mensalidade Finscale" value=${f(gs.mensalidadeFinscale || 0)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
        <${RptParam} label="Taxa Desconto VPL" value=${fp(gs.taxaDescontoVPL || 0, 2)} />
        <${RptParam} label="OPEX Ano 1" value=${f(reportOpexAno1)} />
        <${RptParam} label="Crescimento OPEX Ano 2" value=${fp(gs.crescimentoOpexAno2 || 0, 2)} />
        <${RptParam} label="OPEX Ano 2" value=${f(reportOpexAno2)} />
        <${RptParam} label="Crescimento OPEX Ano 3" value=${fp(gs.crescimentoOpexAno3 || 0, 2)} />
        <${RptParam} label="OPEX Ano 3" value=${f(reportOpexAno3)} />
      </div>

      <div className="grid-2">
        <${Section} title="📊 Composição da Receita (Ano 3)">
          <${ResponsiveContainer} width="100%" height=${220}>
            <${PieChart}>
              <${Pie} data=${pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius=${85} innerRadius=${45} strokeWidth=${2} stroke="#1a1f2e" isAnimationActive=${false}>
                ${pieData.map((_, i) => html`<${Cell} key=${i} fill=${COLORS[i]} />`)}
              </${Pie}>
              <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
              <${Legend} wrapperStyle=${{ fontSize: 10 }} />
            </${PieChart}>
          </${ResponsiveContainer}>
        </${Section}>
        <${Section} title="📈 EBITDA Anual">
          <${ResponsiveContainer} width="100%" height=${220}>
            <${BarChart} data=${anualChartPLC}>
              <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
              <${XAxis} dataKey="name" tick=${{ fill: '#9ca3af', fontSize: 11 }} />
              <${YAxis} tick=${{ fill: '#9ca3af', fontSize: 10 }} tickFormatter=${v => Math.round(v / 1000) + 'k'} />
              <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
              <${Bar} dataKey="EBITDA" radius=${[6, 6, 0, 0]} isAnimationActive=${false}>
                ${anualChartPLC.map((e, i) => html`<${Cell} key=${i} fill=${e.EBITDA >= 0 ? '#10b981' : '#ef4444'} />`)}
              </${Bar}>
            </${BarChart}>
          </${ResponsiveContainer}>
        </${Section}>
      </div>
    </div>

    <!-- ════ PÁGINA 2: FINANCIAMENTO ════ -->
    ${gs.activeFin && html`<div className="report-page">
      <${RptHeader} title="🏦 Financiamento" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-premissas">
        <${RptParam} label="Sistema" value=${finParams.sistema} />
        <${RptParam} label="Contratos/Mês" value=${fn(finParams.qtdContratosMensal, 1)} />
        <${RptParam} label="Ticket Médio" value=${f(finParams.ticketMedio)} />
        <${RptParam} label="Volume Desembolsado/Mês" value=${f(finParams.qtdContratosMensal * finParams.ticketMedio)} />
        <${RptParam} label="Prazo Médio" value=${finParams.prazoMeses + ' meses'} />
        <${RptParam} label="Juros Cliente (% a.m.)" value=${fp(finParams.taxaJurosMes, 2)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
        <${RptParam} label="PDD" value=${fp(finParams.inadimplencia, 2)} />
        <${RptParam} label="Funding (% a.m.)" value=${fp(finParams.custoFundingMes, 2)} />
        <${RptParam} label="CCB (% sobre ticket)" value=${fp(finParams.custoEmissaoCCB, 2)} />
        <${RptParam} label="Gestão / Contrato Ativo" value=${f2(finParams.custoGestaoCaaS)} />
        <${RptParam} label="Mensalidade CaaS" value=${f(finParams.mensalidadeCaaS)} />
        <${RptParam} label="Setup CaaS" value=${f(finParams.setupCaaS)} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Volume Mensal" value=${f(rFin.volumeMensal)} cls="accent" />
        <${RptKpi} label="Contratos/Mês" value=${fn(rFin.contratosMes, 1)} cls="accent" />
        <${RptKpi} label="Receita Juros Ano 1" value=${f(rFin.resultadoBrutoAnual)} cls="positive" />
        <${RptKpi} label="Total 3 Anos" value=${f(rFin.total3anos)} cls="positive" />
        <${RptKpi} label="Carteira Média 36m" value=${f(rFin.carteiraMedia36)} cls="accent" />
      </div>
      <div className="grid-2">
        <${Section} title=${'\ud83d\udcca Tabela ' + rFin.sistema + ' — Ticket Médio Unitário Bruto'}>
          <div className="table-container">
            <table><thead><tr><th>Mês</th><th>Saldo</th><th>Parcela</th><th>Amortização</th><th>Juros</th></tr></thead>
            <tbody>${rFin.tabela.slice(0, MONTHS_PER_YEAR).map(row => html`
              <tr key=${row.mes}><td>M${row.mes}</td><td>${f(row.saldo)}</td><td>${f2(row.parcela)}</td><td>${f2(row.amortizacao)}</td><td className="val-pos">${f2(row.juros)}</td></tr>
            `)}</tbody></table>
          </div>
        </${Section}>
        <${Section} title="💰 Resultado por Ano">
        <div className="table-container">
          <table><thead><tr><th>Período</th><th>Receita de Juros</th><th>Custos</th><th>Resultado</th></tr></thead>
            <tbody>
              ${rFin.resultado.map(row => html`
                <tr key=${row.ano}><td>${row.ano}</td><td className="val-pos">${f(row.receita)}</td><td className="val-neg">${f(getAnnualCostValue(row))}</td><td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td></tr>
              `)}
              <tr className="row-total"><td>Total 3 Anos</td><td className="val-pos">${f(sum(rFin.resultado, row => row.receita))}</td><td className="val-neg">${f(sumAnnualCostValue(rFin.resultado))}</td><td className="val-pos">${f(rFin.total3anos)}</td></tr>
            </tbody></table>
          </div>
        </${Section}>
      </div>
    </div>`}

    <!-- ════ PÁGINA 3: ANTECIPAÇÃO SALARIAL ════ -->
    ${gs.activeAnt && html`<div className="report-page">
      <${RptHeader} title="💳 Antecipação Salarial" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-premissas">
        <${RptParam} label="Ticket médio do salário" value=${f(antParams.ticketMedio)} />
        <${RptParam} label="Número de funcionários" value=${fn(antParams.nFuncionarios)} />
        <${RptParam} label="% contratação a.m. - Ano 1" value=${fp(antParams.pctContratacaoAno1, 2)} />
        <${RptParam} label="% contratação a.m. - Ano 2" value=${fp(antParams.pctContratacaoAno2, 2)} />
        <${RptParam} label="% contratação a.m. - Ano 3" value=${fp(antParams.pctContratacaoAno3, 2)} />
        <${RptParam} label="Taxa de Juros Cliente (% a.m.)" value=${fp(antParams.taxaJurosMes, 2)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
        <${RptParam} label="Inadimplência" value=${fp(antParams.inadimplencia, 2)} />
        <${RptParam} label="Funding (% a.m.)" value=${fp(antParams.custoFundingMes, 2)} />
        <${RptParam} label="Custo SH Inicial" value=${f(antParams.setupSH)} />
        <${RptParam} label="Mensalidade SH" value=${f(antParams.mensalSH)} />
        <${RptParam} label="Setup CaaS" value=${f(antParams.setupCaaS)} />
        <${RptParam} label="Mensalidade CaaS" value=${f(antParams.mensalCaaS)} />
        <${RptParam} label="Emissão CCB (% originado)" value=${fp(antParams.custoCCB, 2)} />
        <${RptParam} label="Gestão / Contrato Ativo" value=${f2(antParams.custoGestaoCarteira)} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Contratos/Mês Ano 1" value=${fn(rAnt.contratosMes[0] || 0, 1)} cls="accent" />
        <${RptKpi} label="Volume Originado Ano 1" value=${f(rAnt.desembolsoAno[0] || 0)} cls="accent" />
        <${RptKpi} label="Spread 3 Anos" value=${f(rAnt.spread3)} cls="positive" />
        <${RptKpi} label="Índ. Lucratividade" value=${fn(rAnt.il, 2) + 'x'} cls=${rAnt.il > 1.5 ? 'positive' : 'accent'} />
      </div>
      <${Section} title="💰 Resultado por Ano">
        <div className="table-container">
          <table><thead><tr><th>Período</th><th>Receita</th><th>Custos</th><th>Resultado</th></tr></thead>
          <tbody>
            ${rAnt.resultado.map(row => html`
              <tr key=${row.ano}><td>${row.ano}</td><td className="val-pos">${f(row.receita)}</td><td className="val-neg">${f(getAnnualCostValue(row))}</td><td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td></tr>
            `)}
            <tr className="row-total"><td>Total</td><td className="val-pos">${f(sum(rAnt.resultado, row => row.receita))}</td><td className="val-neg">${f(sumAnnualCostValue(rAnt.resultado))}</td><td className="val-pos">${f(rAnt.spread3)}</td></tr>
          </tbody></table>
        </div>
      </${Section}>
      <${ChartBox} title="Receita vs Custos por Ano" type="bar" data=${rAnt.resultado} k1="receita" k2="custoTotal" k3="resultado" c1="#3b82f6" c2="#475569" c3="#10b981" isAnimationActive=${false} />
    </div>`}

    <!-- ════ PÁGINA 4: MICROCRÉDITO ════ -->
    ${gs.activeMic && html`<div className="report-page">
      <${RptHeader} title="💰 Crédito" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-premissas">
        <${RptParam} label="Sistema" value="PRICE" />
        <${RptParam} label="Contratos/Mês" value=${fn(micParams.qtdContratosMensal, 1)} />
        <${RptParam} label="Ticket Médio" value=${f(micParams.ticketMedio)} />
        <${RptParam} label="Volume Desembolsado/Mês" value=${f(micParams.qtdContratosMensal * micParams.ticketMedio)} />
        <${RptParam} label="Prazo Médio" value=${micParams.prazoMeses + ' meses'} />
        <${RptParam} label="Juros Cliente (% a.m.)" value=${fp(micParams.taxaJurosMes, 2)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
        <${RptParam} label="PDD" value=${fp(micParams.inadimplencia, 2)} />
        <${RptParam} label="Funding (% a.m.)" value=${fp(micParams.custoFundingMes, 2)} />
        <${RptParam} label="CCB (% sobre ticket)" value=${fp(micParams.custoEmissaoCCB, 2)} />
        <${RptParam} label="Gestão / Contrato Ativo" value=${f2(micParams.custoGestaoCaaS)} />
        <${RptParam} label="Mensalidade CaaS" value=${f(micParams.mensalidadeCaaS)} />
        <${RptParam} label="Setup CaaS" value=${f(micParams.setupCaaS)} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Volume Mensal" value=${f(rMic.desembolsoMes)} cls="accent" />
        <${RptKpi} label="Contratos/Mês" value=${fn(rMic.contratosMes, 1)} cls="accent" />
        <${RptKpi} label="Receita Juros 3 Anos" value=${f(sum(rMic.receita))} cls="positive" />
        <${RptKpi} label="Spread 3 Anos" value=${f(rMic.spread3)} cls="positive" />
        <${RptKpi} label="Carteira Média 36m" value=${f(rMic.carteiraMedia36)} cls="accent" />
      </div>
      <${Section} title="💰 Resultado por Ano">
        <div className="table-container">
          <table><thead><tr><th>Período</th><th>Receita de Juros</th><th>Custos</th><th>Spread</th></tr></thead>
          <tbody>
            ${rMic.resultado.map(row => html`
              <tr key=${row.ano}><td>${row.ano}</td><td className="val-pos">${f(row.receita)}</td><td className="val-neg">${f(getAnnualCostValue(row))}</td><td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td></tr>
            `)}
            <tr className="row-total"><td>Total</td><td>${f(sum(rMic.resultado, row => row.receita))}</td><td>${f(sumAnnualCostValue(rMic.resultado))}</td><td className="val-pos">${f(rMic.spread3)}</td></tr>
          </tbody></table>
        </div>
      </${Section}>
      <${ChartBox} title="Lucro Líquido Quadrimestral" type="bar" data=${rMic.graficos.lucroLiquidoQuadrimestral} k1="resultado" c1="#10b981" isAnimationActive=${false} nameKey="periodo" />
    </div>`}

    <!-- ════ PÁGINA 5: BAAS ════ -->
    ${gs.activeBol && html`<div className="report-page">
      <${RptHeader} title="🏦 BaaS (Banking as a Service)" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-premissas">
        <${RptParam} label="Clientes" value=${fn(baasParams.nClientes)} />
        <${RptParam} label="Mensalidade Conta" value=${f(baasParams.mensalidadeConta)} />
        <${RptParam} label="Setup BaaS" value=${f(baasParams.custoSetupBaaS)} />
        <${RptParam} label="Mensalidade BaaS" value=${f(baasParams.custoMensalidadeBaaS)} />
        <${RptParam} label="Custo Nova Conta" value=${f2(baasParams.custoNovaConta)} />
        <${RptParam} label="Custo Conta Ativa" value=${f2(baasParams.custoMensalContaAtiva)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
        <${RptParam} label="PIX por Cliente" value=${fn(baasParams.qtdPixOutCliente)} />
        <${RptParam} label="Boleto por Cliente" value=${fn(baasParams.qtdBoletoCliente)} />
        <${RptParam} label="Cartões Emitidos" value=${fn(baasParams.qtdCartoesEmitidos)} />
        <${RptParam} label="Débitos Automáticos" value=${fn(baasParams.qtdDebitosAutomaticos)} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Receita Recorrente / mês" value=${f(rBaaS.receitaRecorrenteMensal)} cls="positive" />
        <${RptKpi} label="Custo Recorrente / mês" value=${f(rBaaS.custoRecorrenteMensal)} cls="negative" />
        <${RptKpi} label="Custo D0" value=${f(rBaaS.custoD0)} cls="negative" />
        <${RptKpi} label="Resultado 3 Anos" value=${f(rBaaS.resultado3Anos)} cls=${rBaaS.resultado3Anos >= 0 ? 'positive' : 'negative'} />
      </div>
      <${Section} title="📊 Breakdown dos Subprodutos">
        <div className="table-container">
          <table><thead><tr><th>Item</th><th>Volume</th><th>Custo</th><th>Receita</th></tr></thead>
          <tbody>
            <tr><td>Conta Digital</td><td>${fn(rBaaS.subprodutos.contaDigital.clientes)}</td><td className="val-neg">${f((rBaaS.subprodutos.contaDigital.custoMensal * TOTAL_SIMULATION_MONTHS) + rBaaS.subprodutos.contaDigital.custoD0)}</td><td className="val-pos">${f(rBaaS.subprodutos.contaDigital.receitaMensal * TOTAL_SIMULATION_MONTHS)}</td></tr>
            <tr><td>PIX</td><td>${fn(rBaaS.subprodutos.pix.totalMensal)}</td><td className="val-neg">${f(rBaaS.subprodutos.pix.custoMensal * TOTAL_SIMULATION_MONTHS)}</td><td className="val-pos">${f(rBaaS.subprodutos.pix.receitaMensal * TOTAL_SIMULATION_MONTHS)}</td></tr>
            <tr><td>Boleto</td><td>${fn(rBaaS.subprodutos.boleto.totalMensal)}</td><td className="val-neg">${f(rBaaS.subprodutos.boleto.custoMensal * TOTAL_SIMULATION_MONTHS)}</td><td className="val-pos">${f(rBaaS.subprodutos.boleto.receitaMensal * TOTAL_SIMULATION_MONTHS)}</td></tr>
            <tr><td>Cartão</td><td>${fn(rBaaS.subprodutos.cartao.quantidade)}</td><td className="val-neg">${f((rBaaS.subprodutos.cartao.custoMensal * TOTAL_SIMULATION_MONTHS) + rBaaS.subprodutos.cartao.custoD0)}</td><td className="val-pos">${f(rBaaS.subprodutos.cartao.receitaMensal * TOTAL_SIMULATION_MONTHS)}</td></tr>
            <tr><td>Débito Automático</td><td>${fn(rBaaS.subprodutos.debitoAutomatico.quantidade)}</td><td className="val-neg">${f(rBaaS.subprodutos.debitoAutomatico.custoMensal * TOTAL_SIMULATION_MONTHS)}</td><td className="val-pos">${f(rBaaS.subprodutos.debitoAutomatico.receitaMensal * TOTAL_SIMULATION_MONTHS)}</td></tr>
            <tr className="row-total"><td>Total BaaS</td><td>-</td><td className="val-neg">${f(-rBaaS.custoTotal3Anos)}</td><td className="val-pos">${f(rBaaS.receita3Anos)}</td></tr>
          </tbody></table>
        </div>
      </${Section}>
      <${Section} title="📋 Resultado por Ano">
        <div className="table-container">
          <table><thead><tr><th>Período</th><th>Receita</th><th>Custo</th><th>Lucro</th></tr></thead>
          <tbody>
            ${rBaaS.resultado.map(row => html`
              <tr key=${row.ano}>
                <td>${row.ano}</td>
                <td className="val-pos">${f(row.receita)}</td>
                <td className="val-neg">${f(row.custoTotal)}</td>
                <td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td>
              </tr>
            `)}
            <tr className="row-total">
              <td>Total 3 Anos</td>
              <td className="val-pos">${f(rBaaS.receita3Anos)}</td>
              <td className="val-neg">${f(-rBaaS.custoTotal3Anos)}</td>
              <td className=${rBaaS.resultado3Anos >= 0 ? 'val-pos' : 'val-neg'}>${f(rBaaS.resultado3Anos)}</td>
            </tr>
          </tbody></table>
        </div>
      </${Section}>
    </div>`}

    <!-- ════ PÁGINA 6: PAYMENTS ════ -->
    ${gs.activePay && html`<div className="report-page">
      <${RptHeader} title="💎 Payments (Adquirência)" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-premissas">
        <${RptParam} label="Novos Clientes / mês" value=${fn(paymentsParams.qtdNovosClientesMensal)} />
        <${RptParam} label="TPV Médio / Cliente" value=${f(paymentsParams.tpvMedio)} />
        <${RptParam} label="TPV Safra / mês" value=${f(rPay.tpvSafraMensal)} />
        <${RptParam} label="Spread MDR" value=${fp(paymentsParams.spreadMdr, 2)} />
        <${RptParam} label="% Base que Antecipa" value=${fp(paymentsParams.percAntecipacao, 2)} />
        <${RptParam} label="Spread Antecipação" value=${fp(paymentsParams.spreadAntecipacao, 2)} />
        <${RptParam} label="Modelo Maquininha" value=${paymentsParams.modeloMaquininha} />
        <${RptParam} label="Receita por Maquininha" value=${f(paymentsParams.receitaMaquininha)} />
        <${RptParam} label="Custo Maquininha" value=${f(paymentsParams.custoMaquininha)} />
        <${RptParam} label="Setup Plataforma (Único)" value=${f(paymentsParams.setupAaaS)} />
        <${RptParam} label="Mensalidade Fixa AaaS" value=${f(paymentsParams.mensalidadeAaaS)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Base Ativa M12" value=${fn(Math.round(rPay.cohortMensal[MONTHS_PER_YEAR - 1]?.baseAtiva || 0))} cls="accent" />
        <${RptKpi} label="TPV M12" value=${f(rPay.cohortMensal[MONTHS_PER_YEAR - 1]?.tpvTotal || 0)} cls="accent" />
        <${RptKpi} label="Receita Ano 1" value=${f(rPay.resultadosAnuais.ano1.receita)} cls="positive" />
        <${RptKpi} label="Lucro 3 Anos" value=${f(rPay.resultado3Anos)} cls=${rPay.resultado3Anos >= 0 ? 'positive' : 'negative'} />
      </div>
      <div className="grid-2">
        <${Section} title="💰 Resultado por Ano">
          <div className="table-container">
            <table><thead><tr><th>Período</th><th>Receita</th><th>Custo</th><th>Lucro</th></tr></thead>
            <tbody>
              ${rPay.resultado.map(row => html`
                <tr key=${row.ano}>
                  <td>${row.ano}</td>
                  <td className="val-pos">${f(row.receita)}</td>
                  <td className="val-neg">${f(row.custoTotal)}</td>
                  <td className=${row.resultado >= 0 ? 'val-pos' : 'val-neg'}>${f(row.resultado)}</td>
                </tr>
              `)}
              <tr className="row-total">
                <td>Total</td>
                <td className="val-pos">${f(rPay.resultadosAnuais.total.receita)}</td>
                <td className="val-neg">${f(-rPay.custoTotal3Anos)}</td>
                <td className=${rPay.resultado3Anos >= 0 ? 'val-pos' : 'val-neg'}>${f(rPay.resultado3Anos)}</td>
              </tr>
            </tbody></table>
          </div>
        </${Section}>
        <${Section} title="📋 Cohort - 12 meses">
          <div className="table-container">
            <table><thead><tr><th>Mês</th><th>Novos</th><th>Base Ativa</th><th>TPV</th><th>Receita</th><th>Lucro</th></tr></thead>
            <tbody>
              ${rPay.cohort12.map(row => html`
                <tr key=${row.mes}>
                  <td>M${row.mes}</td>
                  <td>${fn(Math.round(row.novosClientes))}</td>
                  <td>${fn(Math.round(row.baseAtiva))}</td>
                  <td>${f(row.tpvTotal)}</td>
                  <td className="val-pos">${f(row.receitaBruta)}</td>
                  <td className=${row.lucro >= 0 ? 'val-pos' : 'val-neg'} style=${getPaymentsProfitCellStyle(row.lucro)}>${f(row.lucro)}</td>
                </tr>
              `)}
            </tbody></table>
          </div>
        </${Section}>
      </div>
    </div>`}

    <!-- ════ PÁGINA 7: FLOAT ════ -->
    ${gs.activeFlo && html`<div className="report-page">
      <${RptHeader} title="📈 Float" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-premissas">
        <${RptParam} label="Dinheiro disponível / mês" value=${f(floatParams.dinheiroDisponivel)} />
        <${RptParam} label="Dias na conta" value=${fn(floatParams.diasNaConta)} />
        <${RptParam} label="CDI Anual" value=${fp(floatParams.cdiAnual, 2)} />
        <${RptParam} label="Remuneração do Float" value=${fp(floatParams.percentualCDI, 2)} />
        <${RptParam} label="Imposto Global Receita" value=${fp(gs.impostoGlobal || 0, 2)} />
        <${RptParam} label="Taxa Diária CDI" value=${fp(rFlo.cdiDiario, 2)} />
        <${RptParam} label="Taxa Efetiva do Período" value=${fp(rFlo.taxaPeriodo, 2)} />
        <${RptParam} label="Receita Mensal" value=${f(rFlo.receitaMensal)} />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Receita Mensal" value=${f(rFlo.receitaMensal)} cls="positive" />
        <${RptKpi} label="Receita Anual" value=${f(rFlo.receitaAnual)} cls="positive" />
        <${RptKpi} label="Imposto Mensal" value=${f(rFlo.impostoMensal)} cls="negative" />
        <${RptKpi} label="Lucro Mensal" value=${f(rFlo.lucroMensal)} cls=${rFlo.lucroMensal >= 0 ? 'positive' : 'negative'} />
      </div>
      <${Section} title="📊 Matriz de Sensibilidade — Receita Float">
        <${FloatSensitivityTable} matrixDias=${rFlo.matrizDias} matriz=${rFlo.matriz} matrizMax=${rFlo.matrizMax} />
      </${Section}>
    </div>`}

    <!-- ════ PÁGINA 8: P&L SIMPLIFICADO ════ -->
    <div className="report-page">
      <${RptHeader} title="📋 P&L Simplificado — DRE Anual" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <${Section} title="📋 DRE Simplificado">
        <div className="table-container">
          <table>
            <thead><tr><th>Linha</th>${rPLS.map(a => html`<th key=${a.ano}>${a.ano}</th>`)}</tr></thead>
            <tbody>
              <tr><td>1.1 BaaS</td>${rPLS.map(a => html`<td key=${a.ano}>${f(a.recBanking)}</td>`)}</tr>
              <tr><td>1.2 Payments</td>${rPLS.map(a => html`<td key=${a.ano}>${f(a.recPayments)}</td>`)}</tr>
              <tr><td>1.3 Float</td>${rPLS.map(a => html`<td key=${a.ano}>${f(a.recFloat)}</td>`)}</tr>
              <tr><td>1.4 Crédito</td>${rPLS.map(a => html`<td key=${a.ano}>${f(a.recCredito)}</td>`)}</tr>
              <tr className="row-total"><td><strong>Receita Bruta</strong></td>${rPLS.map(a => html`<td key=${a.ano}><strong>${f(a.recBruta)}</strong></td>`)}</tr>
              <tr><td>(-) Impostos sobre Receitas</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.impostos)}</td>`)}</tr>
              <tr className="row-total"><td><strong>Receita Líquida</strong></td>${rPLS.map(a => html`<td key=${a.ano}><strong>${f(a.recLiquida)}</strong></td>`)}</tr>
              <tr><td>Custos Infra (BaaS)</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.custoBaaS)}</td>`)}</tr>
              <tr><td>Custos Payments</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.custoPayments || 0)}</td>`)}</tr>
              <tr><td>Custo Crédito</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.custoCredito)}</td>`)}</tr>
              <tr className="row-total"><td><strong>Lucro Bruto</strong></td>${rPLS.map(a => html`<td key=${a.ano} className=${a.lucroBruto >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(a.lucroBruto)}</strong></td>`)}</tr>
              <tr><td>Margem Bruta</td>${rPLS.map(a => html`<td key=${a.ano}>${fp(a.margemBruta)}</td>`)}</tr>
              <tr style=${{ height: 8 }}></tr>
              <tr><td>(-) OPEX Operacional</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.opexOperacional)}</td>`)}</tr>
              <tr><td>(-) Mensalidade Finscale</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.opexFinscale)}</td>`)}</tr>
              <tr className="row-total"><td><strong>OPEX Total</strong></td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg"><strong>${f(a.opex)}</strong></td>`)}</tr>
              <tr className="row-total"><td><strong>EBITDA</strong></td>${rPLS.map(a => html`<td key=${a.ano} className=${a.ebitda >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(a.ebitda)}</strong></td>`)}</tr>
              <tr><td>Margem EBITDA</td>${rPLS.map(a => html`<td key=${a.ano}>${fp(a.margemEbitda || 0)}</td>`)}</tr>
              <tr><td>(-) Imposto de Renda (32%)</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.ir)}</td>`)}</tr>
              <tr style=${{ height: 8 }}></tr>
              <tr><td>CAPEX Projeto (D0)</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.capexProjeto)}</td>`)}</tr>
              <tr><td>Setup Finscale (D0)</td>${rPLS.map(a => html`<td key=${a.ano} className="val-neg">${f(a.setupFinscaleD0)}</td>`)}</tr>
              <tr className="row-total" style=${{ background: 'rgba(59, 130, 246, 0.1)' }}><td><strong>Fluxo de Caixa Acumulado</strong></td>${rPLS.map(a => html`<td key=${a.ano} className=${a.caixaAcum >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(a.caixaAcum)}</strong></td>`)}</tr>
            </tbody>
          </table>
        </div>
      </${Section}>
    </div>

    <!-- ════ PÁGINA 9: P&L COMPLETO ════ -->
    <div className="report-page">
      <${RptHeader} title="📊 P&L Completo — Fluxo de Caixa 36 Meses" pageNum=${++pageNum} totalPages=${totalPages} date=${date} />
      <div className="report-kpi-row">
        <${RptKpi} label="Investimento Inicial" value=${f(rPLC.investimento)} cls="negative" />
        <${RptKpi} label="CAPEX Projeto (D0)" value=${f(rPLC.capexProjeto)} cls="negative" />
        <${RptKpi} label="Setup Finscale (D0)" value=${f(rPLC.setupFinscaleInicial)} cls="negative" />
        <${RptKpi} label="Mensalidade Finscale" value=${f(rPLC.mensalidadeFinscaleMensal)} cls="accent" />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="OPEX Operac. Ano 1" value=${f(Math.abs(rPLC.opexOperacionalAno?.[0] || 0))} cls="accent" />
        <${RptKpi} label="OPEX Operac. Ano 2" value=${f(Math.abs(rPLC.opexOperacionalAno?.[1] || 0))} cls="accent" />
        <${RptKpi} label="OPEX Operac. Ano 3" value=${f(Math.abs(rPLC.opexOperacionalAno?.[2] || 0))} cls="accent" />
        <${RptKpi} label="Exposição Máx. Caixa" value=${f(Math.min(...rPLC.meses.map(m => m.caixa)))} cls="negative" />
      </div>
      <div className="report-kpi-row">
        <${RptKpi} label="Breakeven EBITDA" value=${'Mês ' + rPLC.breakeven} cls="accent" />
        <${RptKpi} label="Impostos Totais 36m" value=${f(sum(rPLC.meses, m => Math.abs(m.impostos) + m.ir))} cls="negative" />
      </div>
      <${Section} title="📈 Receita, EBITDA e Custos">
        <${ResponsiveContainer} width="100%" height=${250}>
          <${LineChart} data=${chartDataPLC}>
            <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
            <${XAxis} dataKey="name" tick=${{ fill: '#9ca3af', fontSize: 8 }} interval=${2} />
            <${YAxis} domain=${['auto', 'auto']} tick=${{ fill: '#9ca3af', fontSize: 9 }} tickFormatter=${v => Math.round(v / 1000) + 'k'} />
            <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
            <${Legend} wrapperStyle=${{ fontSize: 10 }} />
            <${Line} type="monotone" dataKey="Receita" stroke="#10b981" strokeWidth=${2.5} dot=${false} isAnimationActive=${false} />
            <${Line} type="monotone" dataKey="EBITDA" stroke="#f0b429" strokeWidth=${2.5} dot=${false} isAnimationActive=${false} />
            <${Line} type="monotone" dataKey="Custos" stroke="#ef4444" strokeWidth=${2.5} dot=${false} isAnimationActive=${false} />
          </${LineChart}>
        </${ResponsiveContainer}>
      </${Section}>
      <${Section} title="📊 Insights — Viabilidade do Projeto">
        <div style=${{ marginBottom: 16 }}>
          <span className=${`viability-badge viability-${gs.manualViability === 'Viável' ? 'green' : gs.manualViability === 'Não viável' ? 'red' : 'yellow'}`}>
            ${gs.manualViability === 'Viável' ? '✅' : gs.manualViability === 'Não viável' ? '❌' : '⚠️'} ${gs.manualViability}
          </span>
        </div>
        <div style=${{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 8, color: '#1a1a1a' }}>
          Observações do Analista
        </div>
        <div style=${{ whiteSpace: 'pre-wrap', fontSize: '0.9rem', color: '#1a1a1a', lineHeight: '1.6' }}>
          ${gs.manualInsights || 'Nenhuma observação inserida.'}
        </div>
      </${Section}>

      <${Section} title="📄 DRE Mensal Resumido">
        <div className="table-container">
          <table>
            <thead><tr><th>Mês</th><th>Rec. Bruta</th><th>Impostos</th><th>EBITDA</th><th>IR (32%)</th><th>Caixa Acum.</th></tr></thead>
            <tbody>
              ${rPLC.meses.filter((m, i) => i % 3 === 0 || i === 35).map(m => html`
                <tr key=${m.mes}>
                  <td>M${m.mes}</td>
                  <td className="val-pos">${f(m.recBruta)}</td>
                  <td className="val-neg">${f(m.impostos)}</td>
                  <td className=${m.ebitda >= 0 ? 'val-pos' : 'val-neg'}>${f(m.ebitda)}</td>
                  <td className="val-neg">${f(m.ir)}</td>
                  <td className=${m.caixa >= 0 ? 'val-pos' : 'val-neg'}><strong>${f(m.caixa)}</strong></td>
                </tr>
              `)}
            </tbody>
          </table>
        </div>
      </${Section}>
    </div>

  </div>`;
};
