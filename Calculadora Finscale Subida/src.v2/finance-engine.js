/* ═══════════════════════════════════════════════
   CALC ENGINE — Produtos Financeiros
   ═══════════════════════════════════════════════ */

/* ── Helpers ───────────────────────────────── */
/**
 * Soma os valores de um array.
 * @param {Array} arr
 * @param {(item: any) => number} [fn]
 * @returns {number}
 */
const sum = (arr, fn) => arr.reduce((s, x) => s + (fn ? fn(x) : x), 0);
/**
 * Divide com proteção contra denominador zero.
 * @param {number} num
 * @param {number} den
 * @returns {number}
 */
const safeDiv = (num, den) => den ? num / den : 0;
/**
 * Converte qualquer valor para número finito.
 * @param {*} value
 * @returns {number}
 */
const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const pickDefinedValue = (...candidates) => {
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null && candidate !== '') return candidate;
  }
  return 0;
};
const resolveRevenueTaxRate = (...candidates) => Math.max(0, toNumber(pickDefinedValue(...candidates)));
const resolveDiscountRate = (...candidates) => Math.max(0, toNumber(pickDefinedValue(...candidates)));
const formatNumberBR = (value, minFractionDigits = 0, maxFractionDigits = minFractionDigits) => {
  const min = Math.max(0, Math.min(2, minFractionDigits));
  const max = Math.max(min, Math.min(2, maxFractionDigits));
  return toNumber(value).toLocaleString('pt-BR', {
    minimumFractionDigits: min,
    maximumFractionDigits: max
  });
};
const f = (v) => v == null ? '-' : toNumber(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const f2 = (v) => v == null ? '-' : toNumber(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fn = (v, d = 0) => v == null ? '-' : formatNumberBR(v, d, d);
const fp = (v, d = 1) => `${formatNumberBR(toNumber(v) * 100, Math.min(2, d), Math.min(2, d))}%`;
const roundCurrency = (value) => Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;
const MONTHS_PER_YEAR = 12;
const SIMULATION_YEARS = 3;
const SIMULATION_HORIZON = MONTHS_PER_YEAR * SIMULATION_YEARS;
const annualToMonthlyRate = (annualRate) => {
  const rate = toNumber(annualRate);
  if (!rate || rate <= -1) return 0;
  return Math.pow(1 + rate, 1 / MONTHS_PER_YEAR) - 1;
};
const average = (arr) => arr.length ? sum(arr) / arr.length : 0;
const ANNUAL_PERIODS = Array.from({ length: SIMULATION_YEARS }, (_, idx) => `Ano ${idx + 1}`);
const FLOAT_SENSITIVITY_DAYS = [5, 10, 15, 20, 25, 30];
const FLOAT_SENSITIVITY_SLEEP_PCTS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
const buildFixedSeries = (value, months) => Array.from({ length: months }, () => value);
const getAnnualSliceBounds = (yearIdx) => {
  const start = yearIdx * MONTHS_PER_YEAR;
  return { start, end: start + MONTHS_PER_YEAR };
};
const sliceYear = (arr, yearIdx) => {
  const { start, end } = getAnnualSliceBounds(yearIdx);
  return arr.slice(start, end);
};
const buildAnnualRowsFromMonthly = (receitaMensal, custosMensal) => ANNUAL_PERIODS.map((ano, idx) => {
  const { start, end } = getAnnualSliceBounds(idx);
  const receita = sum(receitaMensal.slice(start, end));
  const custos = sum(custosMensal.slice(start, end));
  return { ano, receita, custos: -custos, resultado: receita - custos };
});
const buildAnnualRowsFromRevenueCostsAndTaxes = (receitaMensal, custosOperacionaisMensal, impostosMensal) => ANNUAL_PERIODS.map((ano, idx) => {
  const { start, end } = getAnnualSliceBounds(idx);
  const receita = sum(receitaMensal.slice(start, end));
  const custosOperacionais = sum(custosOperacionaisMensal.slice(start, end));
  const impostos = sum(impostosMensal.slice(start, end));
  const custoTotal = custosOperacionais + impostos;
  return {
    ano,
    receita,
    custos: -custosOperacionais,
    impostos: -impostos,
    custoTotal: -custoTotal,
    resultado: receita - custoTotal
  };
});
const buildAnnualRowsFromRevenueAndTaxes = (receitaMensal, impostosMensal) => ANNUAL_PERIODS.map((ano, idx) => {
  const { start, end } = getAnnualSliceBounds(idx);
  const receita = sum(receitaMensal.slice(start, end));
  const impostos = sum(impostosMensal.slice(start, end));
  return {
    ano,
    receita,
    custos: 0,
    impostos: -impostos,
    resultado: receita - impostos
  };
});
const getAnnualRowTotalCost = (row) => toNumber(row?.custoTotal ?? row?.custos);
const hasCashflowSignChange = (cashflows) => cashflows.some((cf) => cf < 0) && cashflows.some((cf) => cf > 0);
const buildTaxSeries = (receitaMensal, rate) => Array.from(
  { length: receitaMensal.length },
  (_, idx) => toNumber(receitaMensal[idx]) * toNumber(rate)
);
const calculateNpv = (cashflows, rate) => cashflows.reduce(
  (total, cashflow, period) => total + (toNumber(cashflow) / Math.pow(1 + toNumber(rate), period)),
  0
);
const calculateIrr = (cashflows, {
  tolerance = 1e-7,
  maxIterations = 200,
  minRate = -0.9999,
  initialHighRate = 1,
  maxHighRate = 1024
} = {}) => {
  if (!hasCashflowSignChange(cashflows)) return 0;

  let low = minRate;
  let high = initialHighRate;
  let npvLow = calculateNpv(cashflows, low);
  let npvHigh = calculateNpv(cashflows, high);

  while ((npvLow * npvHigh) > 0 && high < maxHighRate) {
    high *= 2;
    npvHigh = calculateNpv(cashflows, high);
  }

  if ((npvLow * npvHigh) > 0) return 0;

  for (let iter = 0; iter < maxIterations; iter++) {
    const mid = (low + high) / 2;
    const npvMid = calculateNpv(cashflows, mid);

    if (Math.abs(npvMid) < tolerance) return mid;

    if ((npvLow * npvMid) <= 0) {
      high = mid;
      npvHigh = npvMid;
    } else {
      low = mid;
      npvLow = npvMid;
    }
  }

  return (low + high) / 2;
};
const annualizeRate = (periodRate, periodsPerYear = MONTHS_PER_YEAR) => {
  const rate = toNumber(periodRate);
  if (rate <= -1) return -1;
  return Math.pow(1 + rate, periodsPerYear) - 1;
};
const buildFallbackSeries = ({
  length = SIMULATION_HORIZON,
  active,
  fixedValue = 0,
  variableValue = 0,
  upfrontValue = 0,
  rampScenario = 'Sem Rampagem',
  rampVariable = false
}) => Array.from({ length }, (_, idx) => {
  if (!active) return 0;
  const ramp = rampVariable ? getRamp(idx, rampScenario) : 1;
  return (idx === 0 ? toNumber(upfrontValue) : 0) + toNumber(fixedValue) + (toNumber(variableValue) * ramp);
});
const resolveMonthlySeries = (series, fallback, length = SIMULATION_HORIZON) => Array.from(
  { length },
  (_, idx) => toNumber(Array.isArray(series) && series.length ? series[idx] : fallback[idx])
);
const buildMonthlyRowsFromAnnual = (resultadoAnual, months = SIMULATION_HORIZON) => Array.from({ length: months }, (_, idx) => {
  const yearIdx = Math.min(resultadoAnual.length - 1, Math.floor(idx / MONTHS_PER_YEAR));
  const row = resultadoAnual[yearIdx] || { receita: 0, custos: 0 };
  return {
    receita: safeDiv(row.receita || 0, MONTHS_PER_YEAR),
    custos: safeDiv(Math.abs(row.custos || 0), MONTHS_PER_YEAR)
  };
});
const buildQuadrimesterSeries = (resultadoMensal) => Array.from({ length: Math.ceil(resultadoMensal.length / 4) }, (_, idx) => ({
  periodo: `Q${idx + 1}`,
  resultado: sum(resultadoMensal.slice(idx * 4, idx * 4 + 4))
}));
const buildOpexSchedule = (baseMonthly, growthYear2Rate = 0, growthYear3Rate = 0) => {
  const opexMensalAno1 = Math.max(0, Math.abs(toNumber(baseMonthly)));
  const opexMensalAno2 = Math.max(0, opexMensalAno1 * (1 + toNumber(growthYear2Rate)));
  const opexMensalAno3 = Math.max(0, opexMensalAno2 * (1 + toNumber(growthYear3Rate)));

  return {
    monthly: [opexMensalAno1, opexMensalAno2, opexMensalAno3],
    annual: [opexMensalAno1 * MONTHS_PER_YEAR, opexMensalAno2 * MONTHS_PER_YEAR, opexMensalAno3 * MONTHS_PER_YEAR],
    monthlySeries: Array.from({ length: SIMULATION_HORIZON }, (_, idx) => {
      if (idx < MONTHS_PER_YEAR) return opexMensalAno1;
      if (idx < MONTHS_PER_YEAR * 2) return opexMensalAno2;
      return opexMensalAno3;
    })
  };
};
const buildFloatSensitivityMatrix = ({ dinheiroDisponivel, cdiDiario, percentualCDI }) => {
  const matriz = FLOAT_SENSITIVITY_SLEEP_PCTS.map(percentualDormindo => ({
    percentualDormindo,
    valores: FLOAT_SENSITIVITY_DAYS.map((diasColuna) => {
      const valorBase = dinheiroDisponivel * percentualDormindo;
      const taxaPeriodo = (Math.pow(1 + cdiDiario, diasColuna) - 1) * percentualCDI;
      return valorBase * taxaPeriodo;
    })
  }));
  const matrizMax = Math.max(0, ...matriz.flatMap(row => row.valores));
  return {
    matrizDias: FLOAT_SENSITIVITY_DAYS,
    matrizPercentuaisDormindo: FLOAT_SENSITIVITY_SLEEP_PCTS,
    matriz,
    matrizMax
  };
};

/* Helpers de Rampagem (Curvas de Maturidade)
   Mês 0 é o primeiro mês. O teto é sempre 1.0 (100%).
*/
const RAMP_CURVES = {
  'Sem Rampagem': () => 1.0,
  'Otimista': (month) => Math.min(1.0, 0.15 + (month * 0.0772)),
  'Conservador': (month) => Math.min(1.0, 0.10 + (month * 0.0391)),
  'Pessimista': (month) => Math.min(1.0, 0.05 + (month * 0.0271))
};
const getRamp = (month, scenario = 'Sem Rampagem') => (RAMP_CURVES[scenario] || RAMP_CURVES['Sem Rampagem'])(month);
const buildRampSeries = (baseValue, months, scenario) => Array.from(
  { length: months },
  (_, month) => Math.max(0, toNumber(baseValue)) * getRamp(month, scenario)
);

const buildFinanciamentoFallbackQtd = (p) => safeDiv(toNumber(p.contratos), MONTHS_PER_YEAR);
const buildMicrocreditoFallbackQtd = (p) => safeDiv(
  (toNumber(p.nClientesMic) * toNumber(p.pctConsultadosMic) * toNumber(p.pctFechadosMic)),
  MONTHS_PER_YEAR
);

const buildFinanciamentoUnitTable = ({
  ticketMedio,
  prazoMeses,
  taxaJurosMes,
  sistema
}) => {
  const principal = Math.max(0, toNumber(ticketMedio));
  const prazo = Math.max(1, Math.round(toNumber(prazoMeses) || 1));
  const jurosMes = Math.max(0, toNumber(taxaJurosMes));

  if (principal <= 0) return [];

  const tabela = [];
  let saldo = principal;
  const amortConst = safeDiv(principal, prazo);
  const pmtPrice = jurosMes === 0
    ? amortConst
    : principal * (jurosMes * Math.pow(1 + jurosMes, prazo)) / (Math.pow(1 + jurosMes, prazo) - 1);

  for (let mes = 1; mes <= prazo; mes++) {
    const saldoBase = Math.max(saldo, 0);
    const juros = saldoBase * jurosMes;
    const amortizacao = sistema === 'PRICE'
      ? Math.max(0, pmtPrice - juros)
      : amortConst;
    const parcela = sistema === 'PRICE' ? pmtPrice : amortizacao + juros;

    tabela.push({
      mes,
      saldo: saldoBase,
      parcela,
      amortizacao,
      juros
    });

    saldo = Math.max(0, saldoBase - amortizacao);
  }

  return tabela;
};

const createCreditProjectionBuckets = (horizon) => ({
  originacaoMensal: Array(horizon).fill(0),
  contratosOriginados: Array(horizon).fill(0),
  contratosAtivos: Array(horizon).fill(0),
  carteiraAtiva: Array(horizon).fill(0),
  receitaJuros: Array(horizon).fill(0),
  despesaFunding: Array(horizon).fill(0),
  perdasPDD: Array(horizon).fill(0),
  impostosMensal: Array(horizon).fill(0),
  custosCaaS: Array(horizon).fill(0)
});

const getCreditContractsForMonth = (qtdContratosMensal, qtdContratosMensais, month) => (
  Array.isArray(qtdContratosMensais)
    ? Math.max(0, toNumber(qtdContratosMensais[month]))
    : Math.max(0, toNumber(qtdContratosMensal))
);

const applyCreditFixedCosts = (projection, month, mensalidade, fixedExtra, setup) => {
  projection.custosCaaS[month] += mensalidade + fixedExtra;
  if (month === 0) projection.custosCaaS[month] += setup;
};

const startCreditCohort = (projection, month, qtdContratos, ticket, emissao) => {
  const volumeSafra = qtdContratos * ticket;
  projection.originacaoMensal[month] = volumeSafra;
  projection.contratosOriginados[month] = qtdContratos;
  projection.custosCaaS[month] += volumeSafra * emissao;
  return volumeSafra;
};

const processCreditCohortParcels = ({
  projection,
  startMonth,
  qtdContratos,
  volumeSafra,
  prazo,
  jurosMes,
  fundingMes,
  pddMes,
  gestao,
  sistema,
  horizon
}) => {
  let saldoDevedor = volumeSafra;
  const pmtPrice = (sistema === 'PRICE' && jurosMes > 0)
    ? volumeSafra * (jurosMes * Math.pow(1 + jurosMes, prazo)) / (Math.pow(1 + jurosMes, prazo) - 1)
    : safeDiv(volumeSafra, prazo);
  const amortizacaoSAC = safeDiv(volumeSafra, prazo);

  for (let parcela = 1; parcela <= prazo; parcela++) {
    const mesFluxo = startMonth + parcela;
    if (mesFluxo >= horizon) break;

    const saldoBase = Math.max(saldoDevedor, 0);
    const jurosParcela = saldoBase * jurosMes;
    const amortizacaoParcela = sistema === 'PRICE'
      ? Math.max(0, pmtPrice - jurosParcela)
      : amortizacaoSAC;

    projection.carteiraAtiva[mesFluxo] += saldoBase;
    projection.contratosAtivos[mesFluxo] += qtdContratos;
    projection.receitaJuros[mesFluxo] += jurosParcela;
    projection.despesaFunding[mesFluxo] += saldoBase * fundingMes;
    projection.perdasPDD[mesFluxo] += (amortizacaoParcela + jurosParcela) * pddMes;
    projection.custosCaaS[mesFluxo] += qtdContratos * gestao;

    saldoDevedor = Math.max(0, saldoBase - amortizacaoParcela);
  }
};

const finalizeCreditProjection = (projection, horizon, impostoReceitaRate) => {
  const custosMensal = Array.from({ length: horizon }, (_, idx) =>
    projection.despesaFunding[idx] + projection.perdasPDD[idx] + projection.custosCaaS[idx]
  );
  const impostosMensal = buildTaxSeries(projection.receitaJuros, impostoReceitaRate);
  const custosTotaisMensal = Array.from({ length: horizon }, (_, idx) =>
    custosMensal[idx] + impostosMensal[idx]
  );
  const resultadoMensal = Array.from({ length: horizon }, (_, idx) => projection.receitaJuros[idx] - custosTotaisMensal[idx]);

  return {
    ...projection,
    impostosMensal,
    custosMensal,
    custosTotaisMensal,
    resultadoMensal
  };
};

const buildCreditCohortProjection = ({
  qtdContratosMensal,
  qtdContratosMensais,
  ticketMedio,
  prazoMeses,
  taxaJurosMes,
  fundingRate,
  pddRate,
  impostoReceita,
  sistema,
  custoEmissaoCCB,
  custoGestaoCarteira,
  mensalidadeFixa,
  setupInicial,
  extraFixedMonthly = 0,
  months = SIMULATION_HORIZON
}) => {
  const horizon = Math.max(1, Math.round(toNumber(months) || SIMULATION_HORIZON));
  const ticket = Math.max(0, toNumber(ticketMedio));
  const prazo = Math.max(1, Math.round(toNumber(prazoMeses) || 1));
  const jurosMes = Math.max(0, toNumber(taxaJurosMes));
  const fundingMes = Math.max(0, toNumber(fundingRate));
  const pddMes = Math.max(0, toNumber(pddRate));
  const impostoReceitaRate = Math.max(0, toNumber(impostoReceita));
  const emissao = Math.max(0, toNumber(custoEmissaoCCB));
  const gestao = Math.max(0, toNumber(custoGestaoCarteira));
  const mensalidade = Math.max(0, toNumber(mensalidadeFixa));
  const setup = Math.max(0, toNumber(setupInicial));
  const fixedExtra = Math.max(0, toNumber(extraFixedMonthly));
  const projection = createCreditProjectionBuckets(horizon);

  for (let m = 0; m < horizon; m++) {
    applyCreditFixedCosts(projection, m, mensalidade, fixedExtra, setup);
    const qtdContratos = getCreditContractsForMonth(qtdContratosMensal, qtdContratosMensais, m);

    if (qtdContratos <= 0 || ticket <= 0) continue;

    const volumeSafra = startCreditCohort(projection, m, qtdContratos, ticket, emissao);
    processCreditCohortParcels({
      projection,
      startMonth: m,
      qtdContratos,
      volumeSafra,
      prazo,
      jurosMes,
      fundingMes,
      pddMes,
      gestao,
      sistema,
      horizon
    });
  }

  return finalizeCreditProjection(projection, horizon, impostoReceitaRate);
};

/* ═══════════════════════════════════════════════
   1. FINANCIAMENTO (PRICE + SAC)
   ═══════════════════════════════════════════════ */
function calcFinanciamento(inputs, months = SIMULATION_HORIZON) {
  const rampScenario = inputs.scenario || 'Sem Rampagem';
  const prazoMeses = Math.max(1, Math.round(toNumber(inputs.prazoMeses) || 1));
  const sistema = inputs.sistema === 'SAC' ? 'SAC' : 'PRICE';
  const qtdContratosMensal = Math.max(0, toNumber(inputs.qtdContratosMensal));
  const qtdContratosMensais = Array.isArray(inputs.qtdContratosMensais) && inputs.qtdContratosMensais.length
    ? inputs.qtdContratosMensais.map(v => Math.max(0, toNumber(v)))
    : buildRampSeries(qtdContratosMensal, months, rampScenario);
  const ticketMedio = Math.max(0, toNumber(inputs.ticketMedio));
  const volumeMensal = average(qtdContratosMensais.slice(0, MONTHS_PER_YEAR)) * ticketMedio;
  const jm = Math.max(0, toNumber(inputs.taxaJurosMes));
  const fm = Math.max(0, toNumber(inputs.custoFundingMes));
  const impostoReceita = Math.max(0, toNumber(inputs.impostoReceita));
  const pddRate = Math.max(0, toNumber(inputs.inadimplencia));
  const custoEmissaoCCB = Math.max(0, toNumber(inputs.custoEmissaoCCB));
  const custoGestaoCaaS = Math.max(0, toNumber(inputs.custoGestaoCaaS));
  const mensalidadeCaaS = Math.max(0, toNumber(inputs.mensalidadeCaaS));
  const setupCaaS = Math.max(0, toNumber(inputs.setupCaaS));

  const projection = buildCreditCohortProjection({
    qtdContratosMensal,
    qtdContratosMensais,
    ticketMedio,
    prazoMeses,
    taxaJurosMes: jm,
    fundingRate: fm,
    pddRate,
    impostoReceita,
    sistema,
    custoEmissaoCCB,
    custoGestaoCarteira: custoGestaoCaaS,
    mensalidadeFixa: mensalidadeCaaS,
    setupInicial: setupCaaS,
    months
  });

  const resultado = buildAnnualRowsFromRevenueCostsAndTaxes(
    projection.receitaJuros,
    projection.custosMensal,
    projection.impostosMensal
  );
  const total3anos = sum(resultado, row => row.resultado);
  const tabela = buildFinanciamentoUnitTable({
    ticketMedio,
    prazoMeses,
    taxaJurosMes: jm,
    sistema
  });
  const contratosMes = average(qtdContratosMensais.slice(0, MONTHS_PER_YEAR));
  const carteiraMedia36 = average(projection.carteiraAtiva);

  return {
    tabela,
    fluxoMensal: Array.from({ length: months }, (_, idx) => ({
      mes: idx + 1,
      volumeOriginado: projection.originacaoMensal[idx],
      contratosOriginados: projection.contratosOriginados[idx],
      contratosAtivos: projection.contratosAtivos[idx],
      carteiraAtiva: projection.carteiraAtiva[idx],
      receita: projection.receitaJuros[idx],
      custosOperacionais: projection.custosMensal[idx],
      impostos: projection.impostosMensal[idx],
      custos: projection.custosTotaisMensal[idx],
      resultado: projection.resultadoMensal[idx],
      funding: projection.despesaFunding[idx],
      pdd: projection.perdasPDD[idx],
      caas: projection.custosCaaS[idx]
    })),
    receitaMensal: projection.receitaJuros,
    custosMensal: projection.custosMensal,
    custosTotaisMensal: projection.custosTotaisMensal,
    impostosMensal: projection.impostosMensal,
    resultadoMensal: projection.resultadoMensal,
    lucro12: sum(projection.resultadoMensal.slice(0, MONTHS_PER_YEAR)),
    desembolsoMes: volumeMensal,
    volumeMensal,
    qtdContratosMensal,
    qtdContratosMensais,
    contratosMes,
    contratosAno: contratosMes * MONTHS_PER_YEAR,
    resultadoBrutoAnual: sum(projection.receitaJuros.slice(0, MONTHS_PER_YEAR)),
    resultado,
    total3anos,
    receita: resultado.map(row => row.receita),
    custos: resultado.map(row => Math.abs(row.custoTotal ?? row.custos)),
    jm,
    fm,
    sistema,
    scenario: rampScenario,
    prazoMeses,
    carteiraMedia36,
    graficos: {
      lucroLiquidoQuadrimestral: buildQuadrimesterSeries(projection.resultadoMensal)
    }
  };
}

/* ═══════════════════════════════════════════════
   2. ANTECIPAÇÃO SALARIAL
   ═══════════════════════════════════════════════ */
function calcAntecipacao(p, months = SIMULATION_HORIZON) {
  const horizon = Math.max(1, Math.round(toNumber(months) || SIMULATION_HORIZON));
  const rampScenario = p.scenario || 'Sem Rampagem';
  const ticketMedio = Math.max(0, toNumber(p.ticketMedio));
  const nFuncionarios = Math.max(0, toNumber(p.nFuncionarios));
  const taxaJurosMes = Math.max(0, toNumber(p.taxaJurosMes));
  const impostoReceita = Math.max(0, toNumber(p.impostoReceita));
  const inadimplencia = Math.max(0, toNumber(p.inadimplencia));
  const custoFundingMes = Math.max(0, toNumber(p.custoFundingMes));
  const setupSH = Math.max(0, toNumber(p.setupSH));
  const mensalSH = Math.max(0, toNumber(p.mensalSH));
  const setupCaaS = Math.max(0, toNumber(p.setupCaaS));
  const mensalCaaS = Math.max(0, toNumber(p.mensalCaaS));
  const custoCCB = Math.max(0, toNumber(p.custoCCB));
  const custoGestaoCarteira = Math.max(0, toNumber(p.custoGestaoCarteira));
  const contratacaoAno = [
    Math.max(0, toNumber(p.pctContratacaoAno1)),
    Math.max(0, toNumber(p.pctContratacaoAno2)),
    Math.max(0, toNumber(p.pctContratacaoAno3))
  ];

  const contratosMensal = Array.from({ length: horizon }, (_, month) => {
    const yearIdx = Math.min(contratacaoAno.length - 1, Math.floor(month / MONTHS_PER_YEAR));
    const baseContratos = nFuncionarios * contratacaoAno[yearIdx];
    return baseContratos * getRamp(month, rampScenario);
  });
  const desembolsoMensal = contratosMensal.map(qtd => qtd * ticketMedio);
  const receitaMensal = desembolsoMensal.map(volume => volume * taxaJurosMes);
  const custosOperacionaisMensal = Array.from({ length: horizon }, (_, month) => {
    const volume = desembolsoMensal[month];
    const contratos = contratosMensal[month];
    const custoFixoMensal = mensalSH + mensalCaaS;
    const setup = month === 0 ? (setupSH + setupCaaS) : 0;
    const custoFunding = volume * custoFundingMes;
    const custoPDD = volume * inadimplencia;
    const custoEmissao = volume * custoCCB;
    const custoGestao = contratos * custoGestaoCarteira;
    return setup + custoFixoMensal + custoFunding + custoPDD + custoEmissao + custoGestao;
  });
  const impostosMensal = receitaMensal.map(receita => receita * impostoReceita);
  const custosTotaisMensal = Array.from({ length: horizon }, (_, month) => custosOperacionaisMensal[month] + impostosMensal[month]);
  const resultadoMensal = Array.from({ length: horizon }, (_, month) => receitaMensal[month] - custosTotaisMensal[month]);

  const contratosMes = ANNUAL_PERIODS.map((_, idx) => average(sliceYear(contratosMensal, idx)));
  const contratosAno = ANNUAL_PERIODS.map((_, idx) => sum(sliceYear(contratosMensal, idx)));
  const desembolsoAno = ANNUAL_PERIODS.map((_, idx) => sum(sliceYear(desembolsoMensal, idx)));
  const resultado = buildAnnualRowsFromRevenueCostsAndTaxes(
    receitaMensal,
    custosOperacionaisMensal,
    impostosMensal
  );
  const receita = resultado.map(row => row.receita);
  const custos = resultado.map(row => Math.abs(row.custoTotal ?? row.custos));
  const spread = resultado.map(row => row.resultado);
  const spread3 = sum(spread);
  const custoTotal = sum(custosTotaisMensal);
  const il = custoTotal > 0 ? sum(receita) / custoTotal : 0;

  return {
    nContratos: contratosAno[0] || 0,
    contratosMes,
    contratosAno,
    desembolso: desembolsoAno[0] || 0,
    desembolsoAno,
    receita,
    custos,
    spread,
    spread3,
    il,
    receitaMensal,
    custosMensal: custosOperacionaisMensal,
    custosTotaisMensal,
    impostosMensal,
    resultadoMensal,
    scenario: rampScenario,
    resultado
  };
}

/* ═══════════════════════════════════════════════
   3. MICROCRÉDITO
   ═══════════════════════════════════════════════ */
function calcMicrocredito(inputs, months = SIMULATION_HORIZON) {
  const rampScenario = inputs.scenario || 'Sem Rampagem';
  const prazoMeses = Math.max(1, Math.round(toNumber(inputs.prazoMeses) || 1));
  const qtdContratosMensal = Math.max(0, toNumber(inputs.qtdContratosMensal));
  const qtdContratosMensais = Array.isArray(inputs.qtdContratosMensais) && inputs.qtdContratosMensais.length
    ? inputs.qtdContratosMensais.map(v => Math.max(0, toNumber(v)))
    : buildRampSeries(qtdContratosMensal, months, rampScenario);
  const ticketMedio = Math.max(0, toNumber(inputs.ticketMedio));
  const volumeMensal = average(qtdContratosMensais.slice(0, MONTHS_PER_YEAR)) * ticketMedio;
  const jm = Math.max(0, toNumber(inputs.taxaJurosMes));
  const fm = Math.max(0, toNumber(inputs.custoFundingMes));
  const impostoReceita = Math.max(0, toNumber(inputs.impostoReceita));
  const pddRate = Math.max(0, toNumber(inputs.inadimplencia));
  const custoEmissaoCCB = Math.max(0, toNumber(inputs.custoEmissaoCCB));
  const custoGestaoCaaS = Math.max(0, toNumber(inputs.custoGestaoCaaS));
  const mensalidadeCaaS = Math.max(0, toNumber(inputs.mensalidadeCaaS));
  const setupCaaS = Math.max(0, toNumber(inputs.setupCaaS));

  const projection = buildCreditCohortProjection({
    qtdContratosMensal,
    qtdContratosMensais,
    ticketMedio,
    prazoMeses,
    taxaJurosMes: jm,
    fundingRate: fm,
    pddRate,
    impostoReceita,
    sistema: 'PRICE',
    custoEmissaoCCB,
    custoGestaoCarteira: custoGestaoCaaS,
    mensalidadeFixa: mensalidadeCaaS,
    setupInicial: setupCaaS,
    extraFixedMonthly: toNumber(inputs.outrosCustosFixosMensais),
    months
  });

  const resultado = buildAnnualRowsFromRevenueCostsAndTaxes(
    projection.receitaJuros,
    projection.custosMensal,
    projection.impostosMensal
  );
  const receita = resultado.map(row => row.receita);
  const custos = resultado.map(row => Math.abs(row.custoTotal ?? row.custos));
  const spread = resultado.map(row => row.resultado);
  const spread3 = sum(spread);
  const contratosMes = average(qtdContratosMensais.slice(0, MONTHS_PER_YEAR));
  const volume3Anos = sum(projection.originacaoMensal);
  const roi = volume3Anos > 0 ? spread3 / volume3Anos : 0;
  const saldoCarteira = [
    average(sliceYear(projection.carteiraAtiva, 0)),
    average(sliceYear(projection.carteiraAtiva, 1)),
    average(sliceYear(projection.carteiraAtiva, 2))
  ];

  return {
    sistema: 'PRICE',
    fluxoMensal: Array.from({ length: months }, (_, idx) => ({
      mes: idx + 1,
      volumeOriginado: projection.originacaoMensal[idx],
      contratosOriginados: projection.contratosOriginados[idx],
      contratosAtivos: projection.contratosAtivos[idx],
      carteiraAtiva: projection.carteiraAtiva[idx],
      receita: projection.receitaJuros[idx],
      custosOperacionais: projection.custosMensal[idx],
      impostos: projection.impostosMensal[idx],
      custos: projection.custosTotaisMensal[idx],
      resultado: projection.resultadoMensal[idx],
      funding: projection.despesaFunding[idx],
      pdd: projection.perdasPDD[idx],
      caas: projection.custosCaaS[idx]
    })),
    receitaMensal: projection.receitaJuros,
    custosMensal: projection.custosMensal,
    custosTotaisMensal: projection.custosTotaisMensal,
    impostosMensal: projection.impostosMensal,
    resultadoMensal: projection.resultadoMensal,
    nContratos: contratosMes * MONTHS_PER_YEAR,
    contratosMes,
    qtdContratosMensal,
    qtdContratosMensais,
    desembolso: volumeMensal * MONTHS_PER_YEAR,
    desembolsoMes: volumeMensal,
    saldoCarteira,
    receita,
    custos,
    spread,
    spread3,
    roi,
    resultado,
    scenario: rampScenario,
    carteiraMedia36: average(projection.carteiraAtiva),
    graficos: {
      lucroLiquidoQuadrimestral: buildQuadrimesterSeries(projection.resultadoMensal)
    }
  };
}

/* ═══════════════════════════════════════════════
   4. BAAS (BANKING AS A SERVICE)
   ═══════════════════════════════════════════════ */
function calcBaaS(p, months = SIMULATION_HORIZON) {
  const horizon = Math.max(1, Math.round(toNumber(months) || SIMULATION_HORIZON));
  const rampScenario = p.scenario || 'Sem Rampagem';
  const nClientes = Math.max(0, toNumber(p.nClientes));
  const mensalidadeConta = Math.max(0, toNumber(p.mensalidadeConta));
  const custoSetupBaaS = Math.max(0, toNumber(p.custoSetupBaaS));
  const custoMensalidadeBaaS = Math.max(0, toNumber(p.custoMensalidadeBaaS));
  const custoNovaConta = Math.max(0, toNumber(p.custoNovaConta));
  const custoMensalContaAtiva = Math.max(0, toNumber(p.custoMensalContaAtiva));
  const impostoReceita = Math.max(0, toNumber(p.impostoReceita));

  const qtdPixOutCliente = Math.max(0, toNumber(p.qtdPixOutCliente));
  const receitaPixUnit = Math.max(0, toNumber(p.receitaPixUnit));
  const custoPixUnit = Math.max(0, toNumber(p.custoPixUnit));

  const qtdBoletoCliente = Math.max(0, toNumber(p.qtdBoletoCliente));
  const receitaBoletoUnit = Math.max(0, toNumber(p.receitaBoletoUnit));
  const custoBoletoUnit = Math.max(0, toNumber(p.custoBoletoUnit));

  const qtdCartoesEmitidos = Math.max(0, toNumber(p.qtdCartoesEmitidos));
  const gastoMedioCartao = Math.max(0, toNumber(p.gastoMedioCartao));
  const feeCartao = Math.max(0, toNumber(p.feeCartao));
  const receitaMensalidadeCartao = Math.max(0, toNumber(p.receitaMensalidadeCartao));
  const custoEmissaoCartaoUnit = Math.max(0, toNumber(p.custoEmissaoCartaoUnit));
  const custoMensalidadeCartaoAtivo = Math.max(0, toNumber(p.custoMensalidadeCartaoAtivo));

  const qtdDebitosAutomaticos = Math.max(0, toNumber(p.qtdDebitosAutomaticos));
  const receitaDebitoAutomaticoUnit = Math.max(0, toNumber(p.receitaDebitoAutomaticoUnit));
  const custoDebitoAutomaticoUnit = Math.max(0, toNumber(p.custoDebitoAutomaticoUnit));

  const clientesMensal = buildRampSeries(nClientes, horizon, rampScenario);
  const novasContasMensal = clientesMensal.map((clientes, idx) => Math.max(0, clientes - (idx > 0 ? clientesMensal[idx - 1] : 0)));
  const cartoesMensal = buildRampSeries(qtdCartoesEmitidos, horizon, rampScenario);
  const novosCartoesMensal = cartoesMensal.map((quantidade, idx) => Math.max(0, quantidade - (idx > 0 ? cartoesMensal[idx - 1] : 0)));
  const debitosMensal = buildRampSeries(qtdDebitosAutomaticos, horizon, rampScenario);

  const receitaMensal = Array.from({ length: horizon }, (_, idx) => {
    const clientesAtivos = clientesMensal[idx];
    const cartoesAtivos = cartoesMensal[idx];
    const debitos = debitosMensal[idx];
    const pixTotal = clientesAtivos * qtdPixOutCliente;
    const boletoTotal = clientesAtivos * qtdBoletoCliente;
    const contaDigitalReceita = clientesAtivos * mensalidadeConta;
    const pixReceita = pixTotal * receitaPixUnit;
    const boletoReceita = boletoTotal * receitaBoletoUnit;
    const cartaoReceita = (cartoesAtivos * gastoMedioCartao * feeCartao) + (cartoesAtivos * receitaMensalidadeCartao);
    const debitoReceita = debitos * receitaDebitoAutomaticoUnit;
    return contaDigitalReceita + pixReceita + boletoReceita + cartaoReceita + debitoReceita;
  });

  const custosOperacionaisMensal = Array.from({ length: horizon }, (_, idx) => {
    const clientesAtivos = clientesMensal[idx];
    const novasContas = novasContasMensal[idx];
    const cartoesAtivos = cartoesMensal[idx];
    const novosCartoes = novosCartoesMensal[idx];
    const debitos = debitosMensal[idx];
    const pixTotal = clientesAtivos * qtdPixOutCliente;
    const boletoTotal = clientesAtivos * qtdBoletoCliente;
    const contaDigitalCusto = custoMensalidadeBaaS + (clientesAtivos * custoMensalContaAtiva);
    const pixCusto = pixTotal * custoPixUnit;
    const boletoCusto = boletoTotal * custoBoletoUnit;
    const cartaoCusto = (cartoesAtivos * custoMensalidadeCartaoAtivo) + (novosCartoes * custoEmissaoCartaoUnit);
    const debitoCusto = debitos * custoDebitoAutomaticoUnit;
    const setup = idx === 0 ? custoSetupBaaS : 0;
    const custoNovasContas = novasContas * custoNovaConta;
    return setup + custoNovasContas + contaDigitalCusto + pixCusto + boletoCusto + cartaoCusto + debitoCusto;
  });

  const pixTotalMensal = nClientes * qtdPixOutCliente;
  const pixReceitaMensal = pixTotalMensal * receitaPixUnit;
  const pixCustoMensal = pixTotalMensal * custoPixUnit;

  const boletoTotalMensal = nClientes * qtdBoletoCliente;
  const boletoReceitaMensal = boletoTotalMensal * receitaBoletoUnit;
  const boletoCustoMensal = boletoTotalMensal * custoBoletoUnit;

  const contaDigitalReceitaMensal = nClientes * mensalidadeConta;
  const contaDigitalCustoMensal = custoMensalidadeBaaS + (nClientes * custoMensalContaAtiva);
  const contaDigitalCustoD0 = custoSetupBaaS + (nClientes * custoNovaConta);

  const cartaoReceitaMensal = (qtdCartoesEmitidos * gastoMedioCartao * feeCartao) + (qtdCartoesEmitidos * receitaMensalidadeCartao);
  const cartaoCustoMensal = qtdCartoesEmitidos * custoMensalidadeCartaoAtivo;
  const cartaoCustoD0 = qtdCartoesEmitidos * custoEmissaoCartaoUnit;

  const debitoAutomaticoReceitaMensal = qtdDebitosAutomaticos * receitaDebitoAutomaticoUnit;
  const debitoAutomaticoCustoMensal = qtdDebitosAutomaticos * custoDebitoAutomaticoUnit;

  const receitaRecorrenteMensal =
    contaDigitalReceitaMensal +
    pixReceitaMensal +
    boletoReceitaMensal +
    cartaoReceitaMensal +
    debitoAutomaticoReceitaMensal;

  const custoRecorrenteMensal =
    contaDigitalCustoMensal +
    pixCustoMensal +
    boletoCustoMensal +
    cartaoCustoMensal +
    debitoAutomaticoCustoMensal;

  const custoD0 = contaDigitalCustoD0 + cartaoCustoD0;

  const impostosMensal = Array.from({ length: horizon }, (_, idx) => receitaMensal[idx] * impostoReceita);
  const custosTotaisMensal = Array.from({ length: horizon }, (_, idx) => custosOperacionaisMensal[idx] + impostosMensal[idx]);
  const resultadoMensal = Array.from({ length: horizon }, (_, idx) => receitaMensal[idx] - custosTotaisMensal[idx]);

  const resultado = ANNUAL_PERIODS.map((ano, idx) => {
    const { start, end } = getAnnualSliceBounds(idx);
    const receita = sum(receitaMensal.slice(start, end));
    const custosOperacionais = sum(custosOperacionaisMensal.slice(start, end));
    const impostos = sum(impostosMensal.slice(start, end));
    const custoTotal = custosOperacionais + impostos;
    return {
      ano,
      receita,
      custos: -custosOperacionais,
      impostos: -impostos,
      custoTotal: -custoTotal,
      resultado: receita - custoTotal
    };
  });

  const receita3Anos = sum(receitaMensal);
  const custoOperacional3Anos = sum(custosOperacionaisMensal);
  const imposto3Anos = sum(impostosMensal);
  const custoTotal3Anos = custoOperacional3Anos + imposto3Anos;
  const resultado3Anos = sum(resultadoMensal);

  return {
    resultado,
    receitaMensal,
    custosOperacionaisMensal,
    impostosMensal,
    custosMensal: custosTotaisMensal,
    resultadoMensal,
    receitaRecorrenteMensal,
    custoRecorrenteMensal,
    custoD0,
    receita3Anos,
    custoOperacional3Anos,
    imposto3Anos,
    custoTotal3Anos,
    resultado3Anos,
    resultadoMes1: resultadoMensal[0] || 0,
    resultadoMesRecorrente: resultadoMensal[1] || (receitaRecorrenteMensal - custoRecorrenteMensal - (receitaRecorrenteMensal * impostoReceita)),
    subprodutos: {
      contaDigital: {
        clientes: nClientes,
        receitaMensal: contaDigitalReceitaMensal,
        custoMensal: contaDigitalCustoMensal,
        custoD0: contaDigitalCustoD0
      },
      pix: {
        totalMensal: pixTotalMensal,
        receitaMensal: pixReceitaMensal,
        custoMensal: pixCustoMensal
      },
      boleto: {
        totalMensal: boletoTotalMensal,
        receitaMensal: boletoReceitaMensal,
        custoMensal: boletoCustoMensal
      },
      cartao: {
        quantidade: qtdCartoesEmitidos,
        receitaMensal: cartaoReceitaMensal,
        custoMensal: cartaoCustoMensal,
        custoD0: cartaoCustoD0
      },
      debitoAutomatico: {
        quantidade: qtdDebitosAutomaticos,
        receitaMensal: debitoAutomaticoReceitaMensal,
        custoMensal: debitoAutomaticoCustoMensal
      }
    },
    graficos: {
      lucroLiquidoQuadrimestral: buildQuadrimesterSeries(resultadoMensal)
    },
    scenario: rampScenario
  };
}

/* ═══════════════════════════════════════════════
   5. PAYMENTS (ADQUIRENCIA)
   ═══════════════════════════════════════════════ */
function calcPayments(inputs, months = SIMULATION_HORIZON) {
  const horizon = Math.max(1, Math.round(toNumber(months) || SIMULATION_HORIZON));
  const rampScenario = inputs.scenario || 'Sem Rampagem';
  const qtdNovosClientesMensalBase = Math.max(0, toNumber(inputs.qtdNovosClientesMensal));
  const qtdClientesMensais = Array.from({ length: horizon }, (_, idx) => (
    Array.isArray(inputs.qtdClientesMensais)
      ? Math.max(0, toNumber(inputs.qtdClientesMensais[idx]))
      : qtdNovosClientesMensalBase * getRamp(idx, rampScenario)
  ));
  const tpvMedio = Math.max(0, toNumber(inputs.tpvMedio));
  const spreadMdr = Math.max(0, toNumber(inputs.spreadMdr));
  const percAntecipacao = Math.max(0, toNumber(inputs.percAntecipacao));
  const spreadAntecipacao = Math.max(0, toNumber(inputs.spreadAntecipacao));
  const modeloPOS = inputs.modeloMaquininha === 'Venda' ? 'Venda' : 'Aluguel';
  const receitaPOS = Math.max(0, toNumber(inputs.receitaMaquininha));
  const custoPOS = Math.max(0, toNumber(inputs.custoMaquininha));
  const setupAaaS = Math.max(0, toNumber(inputs.setupAaaS));
  const mensalidadeAaaS = Math.max(0, toNumber(inputs.mensalidadeAaaS));
  const impostosRate = Math.max(0, toNumber(inputs.impostos));

  const novosClientesArray = Array(horizon).fill(0);
  const baseAtivaTotal = Array(horizon).fill(0);
  const tpvTotal = Array(horizon).fill(0);
  const receitaMdrTotal = Array(horizon).fill(0);
  const receitaAntTotal = Array(horizon).fill(0);
  const receitaMaqTotal = Array(horizon).fill(0);
  const custoMaqTotal = Array(horizon).fill(0);
  const custoSetupTotal = Array(horizon).fill(0);
  const custoMensalidadeTotal = Array.from({ length: horizon }, () => mensalidadeAaaS);
  const receitaBrutaArray = Array(horizon).fill(0);
  const impostosArray = Array(horizon).fill(0);
  const custosTotaisArray = Array(horizon).fill(0);
  const lucroLiquido = Array(horizon).fill(0);

  if (horizon > 0) {
    custoSetupTotal[0] = setupAaaS;
  }

  for (let m = 0; m < horizon; m++) {
    const novosClientes = qtdClientesMensais[m];
    if (novosClientes <= 0) continue;

    novosClientesArray[m] = novosClientes;

    if (modeloPOS === 'Venda') {
      receitaMaqTotal[m] += novosClientes * receitaPOS;
      custoMaqTotal[m] += novosClientes * custoPOS;
    }

    for (let p = 0; m + p < horizon; p++) {
      const mesAtual = m + p;
      const tpvSafra = novosClientes * tpvMedio;

      baseAtivaTotal[mesAtual] += novosClientes;
      tpvTotal[mesAtual] += tpvSafra;
      receitaMdrTotal[mesAtual] += tpvSafra * spreadMdr;
      receitaAntTotal[mesAtual] += tpvSafra * percAntecipacao * spreadAntecipacao;

      if (modeloPOS === 'Aluguel') {
        receitaMaqTotal[mesAtual] += novosClientes * receitaPOS;
        custoMaqTotal[mesAtual] += novosClientes * custoPOS;
      }
    }
  }

  for (let i = 0; i < horizon; i++) {
    receitaBrutaArray[i] = receitaMdrTotal[i] + receitaAntTotal[i] + receitaMaqTotal[i];
    impostosArray[i] = receitaBrutaArray[i] * impostosRate;
    custosTotaisArray[i] = custoMaqTotal[i] + custoSetupTotal[i] + custoMensalidadeTotal[i];
    lucroLiquido[i] = receitaBrutaArray[i] - impostosArray[i] - custosTotaisArray[i];
  }

  const resultado = ANNUAL_PERIODS.map((ano, idx) => {
    const { start, end } = getAnnualSliceBounds(idx);
    const receita = roundCurrency(sum(receitaBrutaArray.slice(start, end)));
    const custosOperacionais = roundCurrency(sum(custosTotaisArray.slice(start, end)));
    const impostos = roundCurrency(sum(impostosArray.slice(start, end)));
    const resultadoLiquido = roundCurrency(receita - custosOperacionais - impostos);
    return {
      ano,
      receita,
      custos: -custosOperacionais,
      impostos: -impostos,
      custoTotal: -(custosOperacionais + impostos),
      resultado: resultadoLiquido
    };
  });

  const receitaTotalProjeto = roundCurrency(sum(resultado, row => row.receita));
  const custosOperacionaisTotalProjeto = roundCurrency(Math.abs(sum(resultado, row => row.custos)));
  const impostosTotalProjeto = roundCurrency(Math.abs(sum(resultado, row => row.impostos)));
  const lucroTotalProjeto = roundCurrency(sum(resultado, row => row.resultado));

  const resultadosAnuais = {
    ano1: { receita: resultado[0]?.receita || 0, lucro: resultado[0]?.resultado || 0 },
    ano2: { receita: resultado[1]?.receita || 0, lucro: resultado[1]?.resultado || 0 },
    ano3: { receita: resultado[2]?.receita || 0, lucro: resultado[2]?.resultado || 0 },
    total: {
      receita: receitaTotalProjeto,
      custos: custosOperacionaisTotalProjeto,
      impostos: impostosTotalProjeto,
      custoTotal: roundCurrency(custosOperacionaisTotalProjeto + impostosTotalProjeto),
      lucro: lucroTotalProjeto
    }
  };

  const cohortMensal = Array.from({ length: horizon }, (_, idx) => ({
    mes: idx + 1,
    novosClientes: novosClientesArray[idx],
    baseAtiva: baseAtivaTotal[idx],
    tpvTotal: tpvTotal[idx],
    receitaBruta: receitaBrutaArray[idx],
    custos: custosTotaisArray[idx],
    impostos: impostosArray[idx],
    lucro: lucroLiquido[idx]
  }));

  const qtdNovosClientesMensal = qtdClientesMensais[0] || 0;
  const tpvSafraMensal = qtdNovosClientesMensal * tpvMedio;
  const receita3Anos = receitaTotalProjeto;
  const custoOperacional3Anos = custosOperacionaisTotalProjeto;
  const imposto3Anos = impostosTotalProjeto;
  const custoTotal3Anos = resultadosAnuais.total.custoTotal;
  const resultado3Anos = lucroTotalProjeto;

  return {
    modeloPOS,
    qtdNovosClientesMensal,
    tpvMedio,
    tpvSafraMensal,
    baseAtivaTotal,
    tpvTotal,
    receitaMdrTotal,
    receitaAntTotal,
    receitaMaqTotal,
    custoMaqTotal,
    custoSetupTotal,
    custoMensalidadeTotal,
    receitaBrutaArray,
    impostosArray,
    custosTotaisArray,
    lucroLiquido,
    cohortMensal,
    cohort12: cohortMensal.slice(0, MONTHS_PER_YEAR),
    receitaAnual: resultadosAnuais.ano1.receita,
    receita3Anos,
    custoOperacional3Anos,
    imposto3Anos,
    custoTotal3Anos,
    resultado3Anos,
    resultadosAnuais,
    resultado,
    scenario: rampScenario,
    linhasPnl: { tpvTotal, receitaBrutaArray, custosTotaisArray, impostosArray, lucroLiquido },
    graficos: {
      receitaCustoLucroMensal: cohortMensal.map(row => ({
        name: `M${row.mes}`,
        receita: row.receitaBruta,
        custo: row.custos + row.impostos,
        lucro: row.lucro
      })),
      lucroLiquidoQuadrimestral: buildQuadrimesterSeries(lucroLiquido)
    }
  };
}

/* ═══════════════════════════════════════════════
   7. FLOAT
   ═══════════════════════════════════════════════ */
function calcFloat(inputs, months = SIMULATION_HORIZON) {
  const horizon = Math.max(1, Math.round(toNumber(months) || SIMULATION_HORIZON));
  const rampScenario = 'Sem Rampagem';
  const legacyDinheiroDisponivel = toNumber(inputs.fluxoAnual) * toNumber(inputs.pctDorme) * toNumber(inputs.pctBancoDomicilio);
  const dinheiroDisponivel = Math.max(0, toNumber(
    inputs.dinheiroDisponivel !== undefined ? inputs.dinheiroDisponivel : legacyDinheiroDisponivel
  ));
  const diasNaConta = Math.max(0, Math.round(toNumber(inputs.diasNaConta)));
  const cdiAnual = Math.max(0, toNumber(inputs.cdiAnual !== undefined ? inputs.cdiAnual : inputs.cdiAno));
  const percentualCDI = Math.max(0, toNumber(inputs.percentualCDI !== undefined ? inputs.percentualCDI : inputs.pctCDI));
  const impostosRate = Math.max(0, toNumber(inputs.impostos));

  const cdiDiario = cdiAnual > -1 ? Math.pow(1 + cdiAnual, 1 / 252) - 1 : 0;
  const taxaPeriodo = diasNaConta > 0
    ? (Math.pow(1 + cdiDiario, diasNaConta) - 1) * percentualCDI
    : 0;

  const dinheiroDisponivelMensal = buildRampSeries(dinheiroDisponivel, horizon, rampScenario);
  const receitaMensalArray = Array.from({ length: horizon }, (_, idx) => dinheiroDisponivelMensal[idx] * taxaPeriodo);
  const impostoArray = Array.from({ length: horizon }, (_, idx) => receitaMensalArray[idx] * impostosRate);
  const lucroArray = Array.from({ length: horizon }, (_, idx) => receitaMensalArray[idx] - impostoArray[idx]);
  const receitaMensal = receitaMensalArray[0] || 0;
  const impostoMensal = impostoArray[0] || 0;
  const lucroMensal = lucroArray[0] || 0;
  const resultado = buildAnnualRowsFromRevenueAndTaxes(receitaMensalArray, impostoArray);
  const { matrizDias, matrizPercentuaisDormindo, matriz, matrizMax } = buildFloatSensitivityMatrix({
    dinheiroDisponivel,
    cdiDiario,
    percentualCDI
  });
  const receitaAnual = sum(receitaMensalArray.slice(0, MONTHS_PER_YEAR));
  const impostoAnual = sum(impostoArray.slice(0, MONTHS_PER_YEAR));
  const lucroAnual = sum(lucroArray.slice(0, MONTHS_PER_YEAR));

  return {
    dinheiroDisponivel,
    saldo: dinheiroDisponivel,
    diasNaConta,
    cdiAnual,
    percentualCDI,
    impostosRate,
    cdiDiario,
    taxaPeriodo,
    receitaMensal,
    receitaAnual,
    receita: receitaAnual,
    impostoMensal,
    impostoAnual,
    lucroMensal,
    lucroAnual,
    resultado,
    scenario: rampScenario,
    linhasPnl: {
      receitaFloat: receitaMensalArray,
      impostosFloat: impostoArray,
      lucroFloat: lucroArray
    },
    matrizDias,
    matrizPercentuaisDormindo,
    matriz,
    matrizMax
  };
}

/* ═══════════════════════════════════════════════
   P&L COMPLETO (36 MESES)
   ═══════════════════════════════════════════════ */
function calcPnLCompleto(params) {
  const {
    investimento,
    setupFinscale,
    baasReceitaMensal = [],
    baasCustosMensal = [],
    baasImpostosMensal = [],
    paymentsReceitaMensal = [],
    paymentsCustosMensal = [],
    paymentsImpostosMensal = [],
    floatReceitaMensal = [],
    floatImpostosMensal = [],
    creditoReceitaMensal = [],
    creditoCustosMensal = [],
    creditoImpostosMensal = [],
    opexPessoas,
    opexMarketing,
    opexVendas,
    opexOutros,
    opexDevs,
    opexJuridico,
    mensalidadeFinscale,
    impostoGlobal,
    taxaDescontoVPL,
    crescimentoOpexAno2,
    crescimentoOpexAno3,
    activeFin,
    activeAnt,
    activeMic,
    activeBol,
    activePay,
    activeFlo
  } = params;
  const capexProjeto = Math.abs(toNumber(investimento));
  const setupFinscaleInicial = Math.abs(toNumber(setupFinscale));
  const opexOperacionalMensal = Math.abs(toNumber(opexPessoas)) + Math.abs(toNumber(opexMarketing)) + Math.abs(toNumber(opexVendas)) + Math.abs(toNumber(opexOutros)) + Math.abs(toNumber(opexDevs)) + Math.abs(toNumber(opexJuridico));
  const mensalidadeFinscaleMensal = Math.abs(toNumber(mensalidadeFinscale));
  const impostoReceitaGlobal = resolveRevenueTaxRate(impostoGlobal);
  const taxaDesconto = resolveDiscountRate(taxaDescontoVPL);
  const opexAno2Rate = toNumber(crescimentoOpexAno2);
  const opexAno3Rate = toNumber(crescimentoOpexAno3);
  const opexSchedule = buildOpexSchedule(opexOperacionalMensal, opexAno2Rate, opexAno3Rate);

  // O P&L consolidado consome as séries mensais reais montadas em buildConsolidatedPnLParams.
  // Se algum caller externo não enviar séries, zera sem recorrer aos placeholders escalares legados.
  const zeroSeries = buildFixedSeries(0, SIMULATION_HORIZON);
  const creditReceitaSeries = resolveMonthlySeries(creditoReceitaMensal, zeroSeries, SIMULATION_HORIZON);
  const creditCustosSeries = resolveMonthlySeries(creditoCustosMensal, zeroSeries, SIMULATION_HORIZON);
  const creditImpostosSeries = resolveMonthlySeries(creditoImpostosMensal, zeroSeries, SIMULATION_HORIZON);
  const baasReceitaSeries = resolveMonthlySeries(baasReceitaMensal, zeroSeries, SIMULATION_HORIZON);
  const baasCustosSeries = resolveMonthlySeries(baasCustosMensal, zeroSeries, SIMULATION_HORIZON);
  const baasImpostosSeries = resolveMonthlySeries(baasImpostosMensal, zeroSeries, SIMULATION_HORIZON);
  const paymentsReceitaSeries = resolveMonthlySeries(paymentsReceitaMensal, zeroSeries, SIMULATION_HORIZON);
  const paymentsCustosSeries = resolveMonthlySeries(paymentsCustosMensal, zeroSeries, SIMULATION_HORIZON);
  const paymentsImpostosSeries = resolveMonthlySeries(paymentsImpostosMensal, zeroSeries, SIMULATION_HORIZON);
  const floatReceitaSeries = resolveMonthlySeries(floatReceitaMensal, zeroSeries, SIMULATION_HORIZON);
  const floatImpostosSeries = resolveMonthlySeries(floatImpostosMensal, zeroSeries, SIMULATION_HORIZON);

  const meses = [];
  for (let i = 0; i < SIMULATION_HORIZON; i++) {
    // Receitas mensais com ramp
    const recBaas = activeBol ? baasReceitaSeries[i] : 0;
    const recPayments = activePay ? paymentsReceitaSeries[i] : 0;
    const recFloatTotal = activeFlo ? floatReceitaSeries[i] : 0;
    const recFloatAg = recFloatTotal * 0.5;
    const recFloatCl = recFloatTotal * 0.5;
    const recCred = (activeMic || activeAnt || activeFin) ? creditReceitaSeries[i] : 0;
    const recServicos = recBaas + recPayments + recFloatAg + recFloatCl;
    const recBruta = recServicos + recCred;
    const impostosBaaS = activeBol ? -baasImpostosSeries[i] : 0;
    const impostosPayments = activePay ? -paymentsImpostosSeries[i] : 0;
    const impostosFloat = activeFlo ? -floatImpostosSeries[i] : 0;
    const impostosCredito = (activeMic || activeAnt || activeFin) ? -creditImpostosSeries[i] : 0;
    const impostos = impostosBaaS + impostosPayments + impostosFloat + impostosCredito;
    const recLiquida = recBruta + impostos;

    // Custos
    const cSetup = 0;
    const cBaaS = activeBol ? -baasCustosSeries[i] : 0;
    const cPayments = activePay ? -paymentsCustosSeries[i] : 0;
    const cCredito = (activeMic || activeAnt || activeFin) ? -creditCustosSeries[i] : 0;
    const custosTrans = cSetup + cBaaS + cPayments + cCredito;
    const lucroBruto = recLiquida + custosTrans;

    // OPEX
    const opexOperacional = -Math.abs(opexSchedule.monthlySeries[i]);
    const opexFinscale = -mensalidadeFinscaleMensal;
    const opex = opexOperacional + opexFinscale;
    const ebitda = lucroBruto + opex;
    const ir = Math.max(0, ebitda) * 0.32;

    meses.push({
      mes: i + 1, recBruta, impostos, recLiquida, custosTrans, lucroBruto, opex, ebitda, ir,
      recBaas, recPayments, recFloatAg, recFloatCl, recCred, recServicos, cCredito, cBaaS, cPayments, impostosCredito,
      opexOperacional, opexFinscale
    });
  }

  // Acumular caixa D0
  let caixa = -(capexProjeto + setupFinscaleInicial);
  meses.forEach(m => { caixa += (m.ebitda - m.ir); m.caixa = caixa; });

  // Indicadores anuais
  const ano1 = sliceYear(meses, 0);
  const ano2 = sliceYear(meses, 1);
  const ano3 = sliceYear(meses, 2);
  const ebitdaAno = [sum(ano1, m => m.ebitda), sum(ano2, m => m.ebitda), sum(ano3, m => m.ebitda)];
  const fcfAno1 = sum(ano1, m => m.ebitda - m.ir);
  const fcfAno2 = sum(ano2, m => m.ebitda - m.ir);
  const fcfAno3 = sum(ano3, m => m.ebitda - m.ir);
  const ebitda36 = sum(ebitdaAno);
  const caixaFinal = meses[SIMULATION_HORIZON - 1].caixa;

  // Breakeven (primeiro mês com EBITDA positivo)
  const breakeven = meses.findIndex(m => m.ebitda > 0) + 1 || 'N/A';

  // ROIC
  const caixaInic = capexProjeto + setupFinscaleInicial;
  const custosProdutosTotais = sum(meses, m => Math.abs(m.custosTrans));
  const opexTotal = sum(meses, m => Math.abs(m.opex));
  const impostosTotais = sum(meses, m => Math.abs(m.impostos) + m.ir);
  const gastoTotalProjeto = caixaInic + custosProdutosTotais + opexTotal + impostosTotais;
  const ganhosTotaisProjeto = sum(meses, m => m.recBruta);
  const retornoLiquidoProjeto = ganhosTotaisProjeto - gastoTotalProjeto;
  // Payback (primeiro mês com caixa acumulado > 0)
  const paybackIdx = caixaInic > 0 ? meses.findIndex(m => m.caixa >= 0) : -1;
  const payback = paybackIdx >= 0 ? paybackIdx + 1 : 'N/A';
  const il = caixaInic > 0 ? ebitda36 / caixaInic : 0;
  const roic = gastoTotalProjeto > 0 ? retornoLiquidoProjeto / gastoTotalProjeto : 0;
  const fcfMensal = meses.map((m) => m.ebitda - m.ir);
  const cfMensal = [-Math.abs(caixaInic), ...fcfMensal];
  const tirMensal = calculateIrr(cfMensal);
  // Anuais para VPL e abertura de auditoria
  const cfAnual = [-Math.abs(caixaInic), fcfAno1, fcfAno2, fcfAno3];
  const tir = annualizeRate(tirMensal, MONTHS_PER_YEAR);
  const vpl = calculateNpv(cfAnual, taxaDesconto);

  return {
    meses,
    ebitdaAno,
    fcfAno: [fcfAno1, fcfAno2, fcfAno3],
    fcfMensal,
    ebitda36,
    caixaFinal,
    breakeven,
    payback,
    il,
    roic,
    roi: roic,
    tir,
    vpl,
    investimento: caixaInic,
    capexProjeto,
    setupFinscaleInicial,
    opexOperacionalMensal,
    opexOperacionalMensalAno: opexSchedule.monthly,
    opexOperacionalAno: opexSchedule.annual,
    crescimentoOpexAno2: opexAno2Rate,
    crescimentoOpexAno3: opexAno3Rate,
    mensalidadeFinscaleMensal,
    impostoGlobal: impostoReceitaGlobal,
    taxaDescontoVPL: taxaDesconto,
    gastoTotalProjeto,
    ganhosTotaisProjeto,
    retornoLiquidoProjeto,
    tirMensal,
    cfMensal,
    cfAnual
  };
}

/* ═══════════════════════════════════════════════
   P&L SIMPLIFICADO (ANUAL)
   ═══════════════════════════════════════════════ */
function calcPnLSimplificado(p, precomputedOutputs) {
  let caixaAcumulado = -Math.abs((p.investimento || 0) + (p.setupFinscale || 0));
  const capexProjeto = Math.abs(toNumber(p.investimento));
  const setupFinscaleD0 = Math.abs(toNumber(p.setupFinscale));
  const opexOperacionalMensalBase = Math.abs(
    (p.opexPessoas || 0) + (p.opexMarketing || 0) + (p.opexVendas || 0) + (p.opexJuridico || 0) + (p.opexOutros || 0) + (p.opexDevs || 0)
  );
  const opexSchedule = buildOpexSchedule(opexOperacionalMensalBase, p.crescimentoOpexAno2, p.crescimentoOpexAno3);
  const opexFinscaleAnual = -Math.abs((p.mensalidadeFinscale || 0) * MONTHS_PER_YEAR);
  const {
    rFin = {},
    rAnt = {},
    rMic = {},
    rBaaS = {},
    rPay = {},
    rFlo = {}
  } = precomputedOutputs || getActiveProductOutputs(p);

  // 1. Calcular resultados reais de cada produto para os 3 anos (motores de cálculo individuais)
  const anos = [0, 1, 2].map(i => {
    // Check actives e soma receitas REAIS vinculadas das abas
    const recBaaS = p.activeBol ? (rBaaS.resultado?.[i]?.receita || 0) : 0;

    // Vinculação de Crédito (Soma das Receitas Brutas Anuais das abas)
    const recFin = p.activeFin ? (rFin.resultado?.[i]?.receita || 0) : 0;
    const recAnt = p.activeAnt ? (rAnt.resultado?.[i]?.receita || 0) : 0;
    const recMic = p.activeMic ? (rMic.resultado?.[i]?.receita || 0) : 0;
    const recCredito = recFin + recAnt + recMic;

    const recBanking = recBaaS;
    const recPayments = p.activePay ? (rPay.resultado?.[i]?.receita || 0) : 0;
    const recFloat = p.activeFlo ? (rFlo.resultado?.[i]?.receita || 0) : 0;

    const recServicos = recBanking + recPayments + recFloat;
    const recBruta = recServicos + recCredito;
    const impostosBaaS = p.activeBol ? (rBaaS.resultado?.[i]?.impostos || 0) : 0;
    const impostosPayments = p.activePay ? (rPay.resultado?.[i]?.impostos || 0) : 0;
    const impostosFloat = p.activeFlo ? (rFlo.resultado?.[i]?.impostos || 0) : 0;
    const impostosFin = p.activeFin ? (rFin.resultado?.[i]?.impostos || 0) : 0;
    const impostosAnt = p.activeAnt ? (rAnt.resultado?.[i]?.impostos || 0) : 0;
    const impostosMic = p.activeMic ? (rMic.resultado?.[i]?.impostos || 0) : 0;
    const impostos = impostosBaaS + impostosPayments + impostosFloat + impostosFin + impostosAnt + impostosMic;
    const recLiquida = recBruta + impostos;

    // Custos vinculados
    const custoBaaS = p.activeBol ? (rBaaS.resultado?.[i]?.custos || 0) : 0;
    const custoPayments = p.activePay ? (rPay.resultado?.[i]?.custos || 0) : 0;
    const cFin = p.activeFin ? (rFin.resultado?.[i]?.custos || 0) : 0;
    const cAnt = p.activeAnt ? (rAnt.resultado?.[i]?.custos || 0) : 0;
    const cMic = p.activeMic ? (rMic.resultado?.[i]?.custos || 0) : 0;
    const custoCredito = cFin + cAnt + cMic;

    const custosTrans = custoBaaS + custoPayments + custoCredito;
    const lucroBruto = recLiquida + custosTrans;
    const margemBruta = recLiquida > 0 ? (lucroBruto / recLiquida) : 0;

    // OPEX
    const opexOperacionalAno = -Math.abs(opexSchedule.annual[i] || 0);
    const opexAno = opexOperacionalAno + opexFinscaleAnual;

    const ebitda = lucroBruto + opexAno;
    const margemEbitda = recLiquida > 0 ? (ebitda / recLiquida) : 0;
    const ir = Math.max(0, ebitda) * 0.32;
    caixaAcumulado += (ebitda - ir);

    return {
      ano: `Ano ${i + 1}`, recBanking, recPayments, recFloat, recCredito, recBruta,
      impostos, recLiquida, custoBaaS, custoPayments, custoCredito, custosTrans,
      lucroBruto, margemBruta, opex: opexAno, opexOperacional: opexOperacionalAno, opexFinscale: opexFinscaleAnual,
      capexProjeto: i === 0 ? -capexProjeto : 0, setupFinscaleD0: i === 0 ? -setupFinscaleD0 : 0,
      ebitda, ir, margemEbitda, caixaAcum: caixaAcumulado,
      pctBanking: recBruta > 0 ? recBanking / recBruta : 0, pctPayments: recBruta > 0 ? recPayments / recBruta : 0,
      pctFloat: recBruta > 0 ? recFloat / recBruta : 0, pctCredito: recBruta > 0 ? recCredito / recBruta : 0
    };
  });
  return anos;
}

const mapFinanciamentoParams = (p) => {
  const explicitTicketMedio = toNumber(p.ticketMedioFin);
  const explicitPrazo = toNumber(p.prazoFin);
  const explicitTaxaMensal = toNumber(p.taxaJurosMesFin);
  const explicitFundingMensal = toNumber(p.custoFundingMesFin);
  const ticketMedio = explicitTicketMedio > 0 ? explicitTicketMedio : toNumber(p.valor);
  const explicitQtdContratosMensal = toNumber(p.qtdContratosMensalFin);
  const fallbackQtdFromVolume = ticketMedio > 0 ? safeDiv(toNumber(p.volumeMensalFin), ticketMedio) : 0;

  return {
    qtdContratosMensal: explicitQtdContratosMensal > 0 ? explicitQtdContratosMensal : (fallbackQtdFromVolume > 0 ? fallbackQtdFromVolume : buildFinanciamentoFallbackQtd(p)),
    ticketMedio,
    prazoMeses: explicitPrazo > 0 ? explicitPrazo : toNumber(p.prazo),
    taxaJurosMes: explicitTaxaMensal > 0 ? explicitTaxaMensal : annualToMonthlyRate(p.jurosAno),
    impostoReceita: resolveRevenueTaxRate(p.impostoGlobal),
    inadimplencia: toNumber(p.inadimplenciaFin),
    custoFundingMes: explicitFundingMensal > 0 ? explicitFundingMensal : annualToMonthlyRate(p.custoFundingAno),
    custoEmissaoCCB: toNumber(p.custoEmissaoCCBFin),
    custoGestaoCaaS: toNumber(p.custoGestaoCaaSFin),
    mensalidadeCaaS: toNumber(p.mensalidadeCaaSFin ?? p.mensalidadeCaaS),
    setupCaaS: toNumber(p.setupCaaSFin ?? p.custoSetup),
    sistema: p.sistemaFin || p.sistema || 'PRICE',
    scenario: p.rampScenario || 'Sem Rampagem'
  };
};

const mapAntecipacaoParams = (p) => {
  const fallbackConversao = Math.max(0, toNumber(p.pctConsultadosAnt)) * Math.max(0, toNumber(p.pctFechadosAnt));
  const hasTaxaMensal = p.taxaJurosMesAnt !== undefined && p.taxaJurosMesAnt !== null && p.taxaJurosMesAnt !== '';
  const hasConversaoAno1 = p.pctContratacaoAno1Ant !== undefined && p.pctContratacaoAno1Ant !== null && p.pctContratacaoAno1Ant !== '';
  const hasConversaoAno2 = p.pctContratacaoAno2Ant !== undefined && p.pctContratacaoAno2Ant !== null && p.pctContratacaoAno2Ant !== '';
  const hasConversaoAno3 = p.pctContratacaoAno3Ant !== undefined && p.pctContratacaoAno3Ant !== null && p.pctContratacaoAno3Ant !== '';

  return {
    ticketMedio: toNumber(p.ticketMedioAnt),
    nFuncionarios: toNumber(p.nFuncionariosAnt),
    taxaJurosMes: hasTaxaMensal ? toNumber(p.taxaJurosMesAnt) : annualToMonthlyRate(p.jurosAnoAnt),
    pctContratacaoAno1: hasConversaoAno1 ? toNumber(p.pctContratacaoAno1Ant) : fallbackConversao,
    pctContratacaoAno2: hasConversaoAno2 ? toNumber(p.pctContratacaoAno2Ant) : fallbackConversao,
    pctContratacaoAno3: hasConversaoAno3 ? toNumber(p.pctContratacaoAno3Ant) : fallbackConversao,
    impostoReceita: resolveRevenueTaxRate(p.impostoGlobal),
    inadimplencia: toNumber(p.inadimplenciaAnt),
    custoFundingMes: toNumber(p.custoFundingMesAnt),
    setupSH: toNumber(p.setupSH),
    mensalSH: toNumber(p.mensalSH),
    setupCaaS: toNumber(p.setupCaaSAnt),
    mensalCaaS: toNumber(p.mensalCaaSAnt),
    custoCCB: toNumber(p.custoCCBAnt),
    custoGestaoCarteira: toNumber(p.custoGestaoCarteiraAnt),
    scenario: p.rampScenario || 'Sem Rampagem'
  };
};

const mapMicrocreditoParams = (p) => {
  const explicitTaxaMensal = toNumber(p.taxaJurosMesMic);
  const explicitFundingMensal = toNumber(p.custoFundingMesMic);
  const ticketMedio = toNumber(p.ticketMedioMic);
  const explicitQtdContratosMensal = toNumber(p.qtdContratosMensalMic);
  const fallbackQtdFromVolume = ticketMedio > 0 ? safeDiv(toNumber(p.volumeMensalMic), ticketMedio) : 0;

  return {
    qtdContratosMensal: explicitQtdContratosMensal > 0 ? explicitQtdContratosMensal : (fallbackQtdFromVolume > 0 ? fallbackQtdFromVolume : buildMicrocreditoFallbackQtd(p)),
    ticketMedio,
    prazoMeses: toNumber(p.prazoMic),
    taxaJurosMes: explicitTaxaMensal > 0 ? explicitTaxaMensal : annualToMonthlyRate(p.jurosAnoMic),
    impostoReceita: resolveRevenueTaxRate(p.impostoGlobal),
    inadimplencia: toNumber(p.inadimplenciaMic),
    custoFundingMes: explicitFundingMensal > 0 ? explicitFundingMensal : 0,
    custoEmissaoCCB: toNumber(p.custoCCBMic),
    custoGestaoCaaS: toNumber(p.custoContaAtiva),
    mensalidadeCaaS: toNumber(p.mensalidadeMic),
    setupCaaS: toNumber(p.setupCaaSMic),
    outrosCustosFixosMensais: safeDiv(toNumber(p.custoSerasa), MONTHS_PER_YEAR),
    scenario: p.rampScenario || 'Sem Rampagem'
  };
};

const mapBaaSParams = (p) => ({
  nClientes: toNumber(p.nClientesBaas ?? p.nClientesBol),
  mensalidadeConta: toNumber(p.mensalidadeContaBaas),
  custoSetupBaaS: toNumber(p.custoSetupBaas),
  custoMensalidadeBaaS: toNumber(p.custoMensalidadeBaas),
  custoNovaConta: toNumber(p.custoNovaContaBaas),
  custoMensalContaAtiva: toNumber(p.custoMensalContaAtivaBaas),
  impostoReceita: resolveRevenueTaxRate(p.impostoGlobal),
  qtdPixOutCliente: toNumber(p.qtdPixOutClienteBaas),
  receitaPixUnit: toNumber(p.receitaPixBaas ?? p.receitaPix),
  custoPixUnit: toNumber(p.custoPixBaas ?? p.custoPix),
  qtdBoletoCliente: toNumber(p.qtdBoletoClienteBaas ?? p.boletosMes),
  receitaBoletoUnit: toNumber(p.receitaBoletoBaas ?? p.receitaBoleto),
  custoBoletoUnit: toNumber(p.custoBoletoBaas ?? p.custoBoleto),
  qtdCartoesEmitidos: toNumber(p.qtdCartoesBaas),
  gastoMedioCartao: toNumber(p.gastoMedioCartaoBaas),
  feeCartao: toNumber(p.feeReceitaCartaoBaas),
  receitaMensalidadeCartao: toNumber(p.receitaMensalidadeCartaoBaas),
  custoEmissaoCartaoUnit: toNumber(p.custoEmissaoCartaoBaas),
  custoMensalidadeCartaoAtivo: toNumber(p.custoMensalidadeCartaoBaas),
  qtdDebitosAutomaticos: toNumber(p.qtdDebitosAutoBaas),
  receitaDebitoAutomaticoUnit: toNumber(p.receitaDebitoAutoBaas),
  custoDebitoAutomaticoUnit: toNumber(p.custoDebitoAutoBaas ?? p.custoDebAuto),
  scenario: p.rampScenario || 'Sem Rampagem'
});
const mapPaymentsParams = (p) => ({
  qtdNovosClientesMensal: toNumber(p.qtdNovosClientesPay ?? p.nClientesPay),
  tpvMedio: toNumber(p.tpvMedioPay ?? p.ticketMedioPay),
  spreadMdr: toNumber(p.spreadMdrPay ?? p.spreadMDR),
  percAntecipacao: toNumber(p.percAntecipacaoPay),
  spreadAntecipacao: toNumber(p.spreadAntecipacaoPay),
  modeloMaquininha: p.modeloMaquininhaPay === 'Aluguel' ? 'Aluguel' : 'Venda',
  receitaMaquininha: toNumber(p.receitaMaquininhaPay),
  custoMaquininha: toNumber(p.custoMaquininhaPay),
  setupAaaS: toNumber(p.setupAaaSPay),
  mensalidadeAaaS: toNumber(p.mensalidadeAaaSPay),
  impostos: resolveRevenueTaxRate(p.impostoGlobal),
  scenario: p.rampScenario || 'Sem Rampagem'
});

const mapFloatParams = (p) => {
  const explicitDinheiroDisponivel = toNumber(p.dinheiroDisponivel);
  const legacyDinheiroDisponivel = toNumber(p.fluxoAnual) * toNumber(p.pctDorme) * toNumber(p.pctBancoDomicilio);
  const hasCdiAnual = p.cdiAnual !== undefined && p.cdiAnual !== null && p.cdiAnual !== '';
  const hasPercentualCDI = p.percentualCDI !== undefined && p.percentualCDI !== null && p.percentualCDI !== '';

  return {
    dinheiroDisponivel: explicitDinheiroDisponivel > 0 ? explicitDinheiroDisponivel : legacyDinheiroDisponivel,
    diasNaConta: toNumber(p.diasNaConta),
    cdiAnual: hasCdiAnual ? toNumber(p.cdiAnual) : toNumber(p.cdiAno),
    percentualCDI: hasPercentualCDI ? toNumber(p.percentualCDI) : toNumber(p.pctCDI),
    impostos: resolveRevenueTaxRate(p.impostoGlobal),
    scenario: 'Sem Rampagem'
  };
};

const buildConsolidatedPnLParams = (globalState, outputs) => {
  const buildOutputSeries = (active, series) => Array.from({ length: SIMULATION_HORIZON }, (_, idx) =>
    active ? toNumber(series?.[idx]) : 0
  );
  const antReceitaMensal = buildOutputSeries(globalState.activeAnt, outputs.rAnt?.receitaMensal);
  const antCustosMensal = buildOutputSeries(globalState.activeAnt, outputs.rAnt?.custosMensal);
  const antImpostosMensal = buildOutputSeries(globalState.activeAnt, outputs.rAnt?.impostosMensal);
  const baasReceitaMensal = buildOutputSeries(globalState.activeBol, outputs.rBaaS?.receitaMensal);
  const baasCustosMensal = buildOutputSeries(globalState.activeBol, outputs.rBaaS?.custosOperacionaisMensal);
  const baasImpostosMensal = buildOutputSeries(globalState.activeBol, outputs.rBaaS?.impostosMensal);
  const paymentsReceitaMensal = buildOutputSeries(globalState.activePay, outputs.rPay?.linhasPnl?.receitaBrutaArray);
  const paymentsCustosMensal = buildOutputSeries(globalState.activePay, outputs.rPay?.linhasPnl?.custosTotaisArray);
  const paymentsImpostosMensal = buildOutputSeries(globalState.activePay, outputs.rPay?.linhasPnl?.impostosArray);
  const floatReceitaMensal = buildOutputSeries(globalState.activeFlo, outputs.rFlo?.linhasPnl?.receitaFloat);
  const floatImpostosMensal = buildOutputSeries(globalState.activeFlo, outputs.rFlo?.linhasPnl?.impostosFloat);
  const finReceitaMensal = buildOutputSeries(globalState.activeFin, outputs.rFin?.receitaMensal);
  const finCustosMensal = buildOutputSeries(globalState.activeFin, outputs.rFin?.custosMensal);
  const finImpostosMensal = buildOutputSeries(globalState.activeFin, outputs.rFin?.impostosMensal);
  const micReceitaMensal = buildOutputSeries(globalState.activeMic, outputs.rMic?.receitaMensal);
  const micCustosMensal = buildOutputSeries(globalState.activeMic, outputs.rMic?.custosMensal);
  const micImpostosMensal = buildOutputSeries(globalState.activeMic, outputs.rMic?.impostosMensal);
  const creditoReceitaMensal = Array.from({ length: SIMULATION_HORIZON }, (_, idx) =>
    finReceitaMensal[idx] +
    micReceitaMensal[idx] +
    antReceitaMensal[idx]
  );
  const creditoCustosMensal = Array.from({ length: SIMULATION_HORIZON }, (_, idx) =>
    finCustosMensal[idx] +
    micCustosMensal[idx] +
    antCustosMensal[idx]
  );
  const creditoImpostosMensal = Array.from({ length: SIMULATION_HORIZON }, (_, idx) =>
    finImpostosMensal[idx] +
    micImpostosMensal[idx] +
    antImpostosMensal[idx]
  );

  // O consolidado mensal já é derivado dos motores individuais; não propagar placeholders escalares legados.
  return {
    ...globalState,
    impostoGlobal: resolveRevenueTaxRate(globalState.impostoGlobal),
    taxaDescontoVPL: resolveDiscountRate(globalState.taxaDescontoVPL),
    baasReceitaMensal,
    baasCustosMensal,
    baasImpostosMensal,
    paymentsReceitaMensal,
    paymentsCustosMensal,
    paymentsImpostosMensal,
    floatReceitaMensal,
    floatImpostosMensal,
    creditoReceitaMensal,
    creditoCustosMensal,
    creditoImpostosMensal
  };
};

const mapProductContributions = (globalState, outputs) => {
  const allProducts = [
    {
      name: 'Financiamento',
      active: globalState.activeFin,
      receita3Anos: globalState.activeFin ? sum(outputs.rFin.resultado || [], row => row.receita) : 0,
      custo3Anos: globalState.activeFin ? Math.abs(sum(outputs.rFin.resultado || [], getAnnualRowTotalCost)) : 0,
      resultado3Anos: globalState.activeFin ? toNumber(outputs.rFin.total3anos) : 0
    },
    {
      name: 'Antecipação Salarial',
      active: globalState.activeAnt,
      receita3Anos: globalState.activeAnt ? sum(outputs.rAnt.resultado || [], row => row.receita) : 0,
      custo3Anos: globalState.activeAnt ? Math.abs(sum(outputs.rAnt.resultado || [], getAnnualRowTotalCost)) : 0,
      resultado3Anos: globalState.activeAnt ? toNumber(outputs.rAnt.spread3) : 0
    },
    {
      name: 'Crédito',
      active: globalState.activeMic,
      receita3Anos: globalState.activeMic ? sum(outputs.rMic.resultado || [], row => row.receita) : 0,
      custo3Anos: globalState.activeMic ? Math.abs(sum(outputs.rMic.resultado || [], getAnnualRowTotalCost)) : 0,
      resultado3Anos: globalState.activeMic ? toNumber(outputs.rMic.spread3) : 0
    },
    {
      name: 'BaaS',
      active: globalState.activeBol,
      receita3Anos: globalState.activeBol ? toNumber(outputs.rBaaS.receita3Anos) : 0,
      custo3Anos: globalState.activeBol ? toNumber(outputs.rBaaS.custoTotal3Anos) : 0,
      resultado3Anos: globalState.activeBol ? toNumber(outputs.rBaaS.resultado3Anos) : 0
    },
    {
      name: 'Payments (Adquirência)',
      active: globalState.activePay,
      receita3Anos: globalState.activePay ? toNumber(outputs.rPay.receita3Anos) : 0,
      custo3Anos: globalState.activePay ? toNumber(outputs.rPay.custoTotal3Anos) : 0,
      resultado3Anos: globalState.activePay ? toNumber(outputs.rPay.resultado3Anos) : 0
    },
    {
      name: 'Float',
      active: globalState.activeFlo,
      receita3Anos: globalState.activeFlo ? toNumber(outputs.rFlo.receitaAnual) * 3 : 0,
      custo3Anos: globalState.activeFlo ? toNumber(outputs.rFlo.impostoAnual) * 3 : 0,
      resultado3Anos: globalState.activeFlo ? toNumber(outputs.rFlo.lucroAnual) * 3 : 0
    }
  ];

  return allProducts.filter(product => product.active);
};

const getActiveProductOutputs = (globalState) => ({
  rFin: globalState.activeFin ? calcFinanciamento(mapFinanciamentoParams(globalState)) : {},
  rAnt: globalState.activeAnt ? calcAntecipacao(mapAntecipacaoParams(globalState)) : {},
  rMic: globalState.activeMic ? calcMicrocredito(mapMicrocreditoParams(globalState)) : {},
  rBaaS: globalState.activeBol ? calcBaaS(mapBaaSParams(globalState)) : {},
  rPay: globalState.activePay ? calcPayments(mapPaymentsParams(globalState)) : {},
  rFlo: globalState.activeFlo ? calcFloat(mapFloatParams(globalState)) : {},
});

const getSimulationData = (globalState) => {
  const {
    rFin,
    rAnt,
    rMic,
    rBaaS,
    rPay,
    rFlo
  } = getActiveProductOutputs(globalState);
  const rPLS = calcPnLSimplificado(globalState, { rFin, rAnt, rMic, rBaaS, rPay, rFlo });
  const rPLC = calcPnLCompleto(buildConsolidatedPnLParams(globalState, { rFin, rAnt, rMic, rBaaS, rPay, rFlo }));

  const productContributions = mapProductContributions(globalState, { rFin, rAnt, rMic, rBaaS, rPay, rFlo });
  const totalProductResultado = sum(productContributions, p => p.resultado3Anos);
  const bestProduct = productContributions.reduce((best, current) =>
    (current.resultado3Anos > best.resultado3Anos ? current : best),
  { name: 'Nenhum produto ativo', resultado3Anos: 0, receita3Anos: 0, custo3Anos: 0 });

  return {
    rFin,
    rAnt,
    rMic,
    rBaaS,
    rPay,
    rFlo,
    rPLS,
    rPLC,
    productContributions,
    consolidated: {
      receitaTotal3Anos: sum(rPLC.meses, m => m.recBruta),
      ebitdaAcumulado: rPLC.ebitda36,
      il: rPLC.il,
      roic: rPLC.roic,
      roi: rPLC.roic,
      vpl: rPLC.vpl,
      tir: rPLC.tir,
      payback: rPLC.payback,
      breakeven: rPLC.breakeven,
      impostosTotal3Anos: sum(rPLC.meses, m => Math.abs(m.impostos) + m.ir),
      custosOperacionais3Anos: sum(rPLC.meses, m => Math.abs(m.custosTrans) + Math.abs(m.opex))
    },
    bestProduct,
    totalProductResultado
  };
};

export {
  MONTHS_PER_YEAR,
  SIMULATION_YEARS,
  SIMULATION_HORIZON,
  ANNUAL_PERIODS,
  getRamp,
  f,
  f2,
  fn,
  fp,
  sum,
  safeDiv,
  calcFinanciamento,
  calcAntecipacao,
  calcMicrocredito,
  calcBaaS,
  calcPayments,
  calcFloat,
  calcPnLCompleto,
  calcPnLSimplificado,
  mapFinanciamentoParams,
  mapAntecipacaoParams,
  mapMicrocreditoParams,
  mapBaaSParams,
  mapPaymentsParams,
  mapFloatParams,
  buildConsolidatedPnLParams,
  mapProductContributions,
  getActiveProductOutputs,
  getSimulationData
};
