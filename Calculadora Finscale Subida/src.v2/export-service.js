import {
  PRODUCT_COLUMNS,
  normalizeProposalType,
  resolveProposalProduct
} from './admin-service.js?v=SRCV2_20260228_14';

const PDF_TRIGGER_KEY = '__triggerFinscalePdf';
const CSV_BOM = '\uFEFF';
const CSV_SEPARATOR = ';';
const INPUT_KEYS_TO_SKIP = new Set([
  'manualInsights',
  'manualViability',
  'rampScenarioDraft',
  'impostoReceitaBaas',
  'impostosPay',
  'impostos',
  'aliquotaIOFFin',
  'aliquotaIOFAnt',
  'aliquotaIOFMic'
]);
const PERCENT_INPUT_KEYS = new Set([
  'impostoGlobal',
  'taxaDescontoVPL',
  'crescimentoOpexAno2',
  'crescimentoOpexAno3',
  'jurosAno',
  'custoFundingAno',
  'taxaJurosMesFin',
  'aliquotaIOFFin',
  'inadimplenciaFin',
  'custoFundingMesFin',
  'custoEmissaoCCBFin',
  'pctContratacaoAno1Ant',
  'pctContratacaoAno2Ant',
  'pctContratacaoAno3Ant',
  'taxaJurosMesAnt',
  'aliquotaIOFAnt',
  'custoFundingMesAnt',
  'pctConsultadosAnt',
  'pctFechadosAnt',
  'jurosAnoAnt',
  'custoCCBAnt',
  'inadimplenciaAnt',
  'taxaJurosMesMic',
  'aliquotaIOFMic',
  'custoFundingMesMic',
  'pctConsultadosMic',
  'pctFechadosMic',
  'jurosAnoMic',
  'custoCCBMic',
  'inadimplenciaMic',
  'impostoReceitaBaas',
  'feeReceitaCartaoBaas',
  'spreadMdrPay',
  'percAntecipacaoPay',
  'spreadAntecipacaoPay',
  'impostosPay',
  'cdiAnual',
  'percentualCDI',
  'impostos',
  'pctBoleto',
  'pctPix',
  'pctDebAuto',
  'pctDorme',
  'pctBancoDomicilio',
  'pctCDI',
  'pctLink',
  'pctCheckout',
  'penetracaoLink',
  'penetracaoCheckout',
  'spreadMDR',
  'cdiAno'
]);
const FIELD_LABELS = {
  activeFin: 'Produto ativo - Financiamento',
  activeAnt: 'Produto ativo - Antecipação Salarial',
  activeMic: 'Produto ativo - Crédito',
  activeBol: 'Produto ativo - BaaS',
  activePay: 'Produto ativo - Payments (Adquirência)',
  activeFlo: 'Produto ativo - Float',
  rampScenario: 'Cenário de Rampagem (Tração)',
  nomeCliente: 'Razão Social',
  cnpjCliente: 'CNPJ',
  numeroFuncionariosCliente: 'Número de Funcionários (qtd)',
  faturamentoAnualCliente: 'Faturamento Anual (R$)',
  responsavelProposta: 'Responsável pela proposta',
  tipoProposta: 'Tipo da Proposta',
  dataCliente: 'Data',
  setupFinscale: 'Setup Finscale (R$ Inicial - d0)',
  mensalidadeFinscale: 'Mensalidade Finscale (R$ mensal)',
  impostoGlobal: 'Imposto Global sobre Receita (%)',
  taxaDescontoVPL: 'Taxa de Desconto VPL (% a.a.)',
  investimento: 'Verba de investimento inicial destinada ao projeto (R$) - d0',
  opexPessoas: 'OPEX - Pessoas (Salários)',
  opexMarketing: 'OPEX - Marketing',
  opexVendas: 'OPEX - Vendas',
  opexJuridico: 'OPEX - Jurídico & Compliance',
  opexOutros: 'OPEX - Outros',
  opexDevs: 'OPEX - Devs & Tecnologia',
  crescimentoOpexAno2: 'Crescimento de OPEX Ano 2 (%)',
  crescimentoOpexAno3: 'Crescimento de OPEX Ano 3 (%)',
  sistemaFin: 'Sistema de Amortização - Financiamento',
  qtdContratosMensalFin: 'Quantidade de Contratos (mensal) - Financiamento',
  ticketMedioFin: 'Ticket Médio (R$) - Financiamento',
  prazoFin: 'Prazo Médio (Meses) - Financiamento',
  taxaJurosMesFin: 'Taxa de Juros Cliente (% a.m.) - Financiamento',
  aliquotaIOFFin: 'Alíquota de IOF (%) - Financiamento',
  inadimplenciaFin: 'Inadimplência / PDD (%) - Financiamento',
  custoFundingMesFin: 'Custo de Funding / Captação (% a.m.) - Financiamento',
  custoEmissaoCCBFin: 'Emissão de CCB (%) - Financiamento',
  custoGestaoCaaSFin: 'Gestão de Carteira (R$ por contrato ativo) - Financiamento',
  mensalidadeCaaSFin: 'Mensalidade CaaS (R$) - Financiamento',
  setupCaaSFin: 'Setup CaaS (R$) - Financiamento',
  ticketMedioAnt: 'Ticket médio do salário (R$)',
  nFuncionariosAnt: 'Número de funcionários (qtd) - Antecipação Salarial',
  pctContratacaoAno1Ant: '% de contratação a.m. - Ano 1',
  pctContratacaoAno2Ant: '% de contratação a.m. - Ano 2',
  pctContratacaoAno3Ant: '% de contratação a.m. - Ano 3',
  taxaJurosMesAnt: 'Taxa de Juros Cliente (% a.m.) - Antecipação Salarial',
  aliquotaIOFAnt: 'Alíquota de IOF (%) - Antecipação Salarial',
  inadimplenciaAnt: 'Inadimplência (%) - Antecipação Salarial',
  custoFundingMesAnt: 'Custo de Funding / Captação (%) - Antecipação Salarial',
  setupSH: 'Custo SH (R$) - Inicial',
  mensalSH: 'Mensalidade SH (R$) - Mensal',
  setupCaaSAnt: 'Setup CaaS (R$) - Inicial',
  mensalCaaSAnt: 'Mensalidade CaaS (R$) - Mensal',
  custoCCBAnt: 'Emissão de CCB (%) - Antecipação Salarial',
  custoGestaoCarteiraAnt: 'Gestão de Carteira (R$ por contrato ativo)',
  qtdContratosMensalMic: 'Quantidade de Contratos (mensal) - Crédito',
  ticketMedioMic: 'Ticket Médio (R$) - Crédito',
  prazoMic: 'Prazo Médio (Meses) - Crédito',
  taxaJurosMesMic: 'Taxa de Juros Cliente (% a.m.) - Crédito',
  aliquotaIOFMic: 'Alíquota de IOF (%) - Crédito',
  inadimplenciaMic: 'Inadimplência / PDD (%) - Crédito',
  custoFundingMesMic: 'Custo de Funding / Captação (% a.m.) - Crédito',
  custoCCBMic: 'Emissão de CCB (%) - Crédito',
  custoContaAtiva: 'Gestão de Carteira (R$ por contrato ativo) - Crédito',
  mensalidadeMic: 'Mensalidade CaaS (R$) - Crédito',
  setupCaaSMic: 'Setup CaaS (R$) - Crédito',
  custoSerasa: 'Custos adicionais de validação / bureau (R$)',
  nClientesBaas: 'Número de clientes (Qtd) - BaaS',
  mensalidadeContaBaas: 'Mensalidade da Conta (R$)',
  custoSetupBaas: 'Custo Setup BaaS (R$)',
  custoMensalidadeBaas: 'Custo Mensalidade BaaS (R$)',
  custoNovaContaBaas: 'Custo por Nova Conta Criada (R$)',
  custoMensalContaAtivaBaas: 'Custo de Mensalidade por Conta Ativa (R$)',
  impostoReceitaBaas: 'Imposto sobre a Receita (%) - BaaS',
  qtdPixOutClienteBaas: 'Quantidade de Pix Out por Cliente (un/mês)',
  receitaPixBaas: 'Receita por Pix Realizado (R$)',
  custoPixBaas: 'Custo por Pix Realizado (R$)',
  qtdBoletoClienteBaas: 'Quantidade de Boletos por Cliente (un/mês)',
  receitaBoletoBaas: 'Receita por Boleto Realizado (R$)',
  custoBoletoBaas: 'Custo por Boleto Realizado (R$)',
  qtdCartoesBaas: 'Quantidade de Cartões Emitidos (Qtd)',
  gastoMedioCartaoBaas: 'Gasto Médio em cada cartão/mês (R$)',
  feeReceitaCartaoBaas: 'Receita Fee Cartão (%)',
  receitaMensalidadeCartaoBaas: 'Receita de Mensalidade por Cartão (R$)',
  custoEmissaoCartaoBaas: 'Custo de Emissão de Cartão unitário (R$)',
  custoMensalidadeCartaoBaas: 'Custo Mensalidade por Cartão Ativo (R$)',
  qtdDebitosAutoBaas: 'Quantidade de Débitos Automáticos (mês)',
  receitaDebitoAutoBaas: 'Receita por Débito Automático (R$)',
  custoDebitoAutoBaas: 'Custo por Débito Automático (R$)',
  qtdNovosClientesPay: 'Quantidade de Novos Clientes (mês)',
  tpvMedioPay: 'TPV Médio por Cliente (R$)',
  spreadMdrPay: 'Spread MDR (%)',
  percAntecipacaoPay: '% da Base que Antecipa',
  spreadAntecipacaoPay: 'Spread Antecipação (%)',
  modeloMaquininhaPay: 'Modelo Maquininha',
  receitaMaquininhaPay: 'Receita por Maquininha (R$)',
  custoMaquininhaPay: 'Custo da Maquininha (R$)',
  setupAaaSPay: 'Custo Setup Plataforma (Único)',
  mensalidadeAaaSPay: 'Mensalidade Fixa AaaS (R$/mês)',
  impostosPay: 'Impostos (%) - Payments',
  dinheiroDisponivel: 'Dinheiro disponível para o float (mês) - R$',
  diasNaConta: 'Qts dias o dinheiro dorme na conta',
  cdiAnual: 'CDI Anual - %',
  percentualCDI: 'Remuneração do Float - % do CDI',
  impostos: 'Impostos - %'
};

const csvEscape = (value) => {
  const cell = String(value ?? '');
  return `"${cell.replace(/"/g, '""')}"`;
};

const sanitizeFilename = (value) => String(value || 'proposta')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9_-]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .toLowerCase() || 'proposta';

const toNumeric = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatCsvNumber = (value, maxFractionDigits = 6) => {
  const numeric = toNumeric(value);
  if (numeric == null) return value == null ? '' : String(value);
  const hasFraction = Math.abs(numeric % 1) > 1e-9;
  return numeric.toLocaleString('pt-BR', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: maxFractionDigits
  });
};

const formatCsvPercent = (value) => {
  const numeric = toNumeric(value);
  if (numeric == null) return value == null ? '' : String(value);
  return `${(numeric * 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}%`;
};

const normalizeCsvCell = (value) => {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'number') return formatCsvNumber(value);
  return String(value);
};

const getInputLabel = (key) => FIELD_LABELS[key] || key;
const INPUT_COLUMN_ORDER = Object.keys(FIELD_LABELS);

const getActiveProductsLabel = (proposta) => {
  const inputs = proposta?.inputs || {};
  const activeProducts = [
    inputs.activeBol && 'BaaS',
    inputs.activePay && 'Payments (Adquirência)',
    inputs.activeFlo && 'Float',
    inputs.activeMic && 'Crédito',
    inputs.activeAnt && 'Antecipação Salarial',
    inputs.activeFin && 'Financiamento'
  ].filter(Boolean);

  if (activeProducts.length) return activeProducts.join(', ');

  const fallbackProducts = PRODUCT_COLUMNS.filter((name) => {
    const product = resolveProposalProduct(proposta, name);
    return product && (
      Number(product.receita3Anos || 0) !== 0 ||
      Number(product.custo3Anos || 0) !== 0 ||
      Number(product.resultado3Anos || 0) !== 0
    );
  });

  return fallbackProducts.join(', ');
};

const buildProposalInputRows = (proposta) => {
  const inputs = proposta?.inputs || {};
  const entries = Object.entries(inputs).filter(([key]) => !INPUT_KEYS_TO_SKIP.has(key));

  if (!entries.length) {
    return [['Premissas salvas', 'Não disponível para esta proposta.']];
  }

  return entries.map(([key, value]) => {
    if (PERCENT_INPUT_KEYS.has(key)) {
      return [getInputLabel(key), formatCsvPercent(value)];
    }
    return [getInputLabel(key), normalizeCsvCell(value)];
  });
};

const normalizeUnifiedInputValue = (key, value) => {
  if (value == null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  const numeric = toNumeric(value);
  if (numeric == null) return String(value);
  if (PERCENT_INPUT_KEYS.has(key)) return numeric * 100;
  return numeric;
};

const buildUnifiedInputKeys = (propostas) => {
  const extraKeys = Array.from(new Set(
    propostas.flatMap((proposta) => Object.keys(proposta?.inputs || {}))
  ))
    .filter((key) => !INPUT_KEYS_TO_SKIP.has(key) && !INPUT_COLUMN_ORDER.includes(key))
    .sort((a, b) => getInputLabel(a).localeCompare(getInputLabel(b), 'pt-BR'));

  return [...INPUT_COLUMN_ORDER, ...extraKeys].filter((key) => !INPUT_KEYS_TO_SKIP.has(key));
};

const toDateStart = (value) => new Date(`${value}T00:00:00`);
const toDateEnd = (value) => new Date(`${value}T23:59:59.999`);
const formatDateForFilename = (value) => {
  if (!value) return '';
  const [year, month, day] = String(value).split('-');
  return [day, month, year].filter(Boolean).join('-');
};

export const downloadCSV = (rows, filename) => {
  const csvContent = CSV_BOM + rows
    .map((row) => row.map((cell) => csvEscape(normalizeCsvCell(cell))).join(CSV_SEPARATOR))
    .join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const buildSimulationCSVRows = (globalState, simulation, proposalId) => {
  const rows = [[
    'Produto',
    'Premissa',
    'Valor',
    'Receita 3 anos',
    'Custo 3 anos',
    'Resultado 3 anos',
    'EBITDA Projeto',
    'IL (x)',
    'ROIC',
    'VPL',
    'Payback'
  ]];

  rows.push(['Viabilidade do Projeto', 'Viabilidade Manual', globalState.manualViability || '', '', '', '', '', '', '', '', '']);
  rows.push(['Viabilidade do Projeto', 'Conclusão do Analista', globalState.manualInsights || '', '', '', '', '', '', '', '', '']);

  rows.push(['Proposta', 'Razão Social', globalState.nomeCliente || '', '', '', '', '', '', '', '', '']);
  rows.push(['Proposta', 'CNPJ', globalState.cnpjCliente || '', '', '', '', '', '', '', '', '']);
  rows.push(['Proposta', 'Funcionários', globalState.numeroFuncionariosCliente || 0, '', '', '', '', '', '', '', '']);
  rows.push(['Proposta', 'Faturamento Anual', globalState.faturamentoAnualCliente || 0, '', '', '', '', '', '', '', '']);
  rows.push(['Proposta', 'Responsável', globalState.responsavelProposta || '', '', '', '', '', '', '', '', '']);
  rows.push(['Proposta', 'Tipo', globalState.tipoProposta || '', '', '', '', '', '', '', '', '']);
  rows.push(['Proposta', 'Data', globalState.dataCliente || '', '', '', '', '', '', '', '', '']);

  simulation.productContributions.forEach((product) => {
    rows.push([
      product.name,
      'Resultado consolidado',
      '',
      product.receita3Anos,
      product.custo3Anos,
      product.resultado3Anos,
      simulation.consolidated.ebitdaAcumulado,
      simulation.consolidated.il,
      simulation.consolidated.roic ?? simulation.consolidated.roi,
      simulation.consolidated.vpl,
      simulation.consolidated.payback
    ]);
  });

  Object.entries(globalState).forEach(([key, value]) => {
    rows.push([
      'Premissas Gerais',
      key,
      value,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ''
    ]);
  });

  rows.push(['Controle', 'Proposta ID', proposalId, '', '', '', '', '', '', '', '']);
  rows.push(['Controle', 'Data de exportação', new Date().toISOString(), '', '', '', '', '', '', '', '']);

  return rows;
};

export const buildAdminProposalsCSVRows = (propostas) => {
  const productHeaders = PRODUCT_COLUMNS.flatMap((name) => [
    `${name} Receita 3 anos`,
    `${name} Custo 3 anos`,
    `${name} Resultado 3 anos`
  ]);

  const rows = [[
    'ID',
    'Razão Social',
    'CNPJ',
    'Funcionários',
    'Faturamento Anual',
    'Responsável',
    'Tipo',
    'Data',
    'Status',
    'Criação',
    ...productHeaders,
    'EBITDA Consolidado'
  ]];

  propostas.forEach((proposta) => {
    const productCells = PRODUCT_COLUMNS.flatMap((name) => {
      const product = resolveProposalProduct(proposta, name);
      return [
        product?.receita3Anos ?? '',
        product?.custo3Anos ?? '',
        product?.resultado3Anos ?? ''
      ];
    });

    rows.push([
      proposta.id || '',
      proposta.razaoSocial || proposta.nomeCliente || '',
      proposta.cnpjCliente || '',
      proposta.numeroFuncionariosCliente ?? '',
      proposta.faturamentoAnualCliente ?? '',
      proposta.responsavelProposta || '',
      normalizeProposalType(proposta.tipoProposta) || '',
      proposta.dataCliente || '',
      proposta.status || '',
      proposta.createdAt ? new Date(proposta.createdAt).toLocaleString('pt-BR') : '',
      ...productCells,
      proposta.consolidated?.ebitdaAcumulado ?? ''
    ]);
  });

  return rows;
};

export const filterProposalsForUnifiedExport = (propostas, filters) => {
  const selectAll = Boolean(filters?.selectAll);
  const startDate = filters?.startDate || '';
  const endDate = filters?.endDate || '';

  if (selectAll) {
    return { filtered: propostas };
  }

  if (!startDate || !endDate) {
    return { error: 'Preencha Data de Início e Data Final ou marque Selecionar Tudo.' };
  }

  const start = toDateStart(startDate);
  const end = toDateEnd(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { error: 'Preencha um intervalo de datas válido para exportação.' };
  }
  if (start > end) {
    return { error: 'A Data de Início não pode ser maior que a Data Final.' };
  }

  const filtered = propostas.filter((proposta) => {
    const createdAt = proposta?.createdAt ? new Date(proposta.createdAt) : null;
    if (!createdAt || Number.isNaN(createdAt.getTime())) return false;
    return createdAt >= start && createdAt <= end;
  });

  return { filtered };
};

export const buildUnifiedProposalsCSVRows = (propostas) => {
  const inputKeys = buildUnifiedInputKeys(propostas);
  const header = [
    'ID',
    'Nome da Proposta',
    'Data',
    'Produtos Ativos',
    'Status',
    'Data de Criação',
    ...inputKeys.map(getInputLabel),
    'VPL (R$)',
    'IL (x)',
    'ROIC (%)',
    'Payback (Meses)',
    'Caixa Máximo (Burn) (R$)',
    'Receita Ano 1 (R$)',
    'EBITDA Ano 1 (R$)',
    'Receita Ano 2 (R$)',
    'EBITDA Ano 2 (R$)',
    'Receita Ano 3 (R$)',
    'EBITDA Ano 3 (R$)',
    'EBITDA Consolidado (R$)'
  ];

  const rows = [header];

  propostas.forEach((proposta) => {
    const annual = Array.isArray(proposta?.results?.annual) ? proposta.results.annual : [];
    const ano1 = annual[0] || {};
    const ano2 = annual[1] || {};
    const ano3 = annual[2] || {};

    rows.push([
      proposta?.id || '',
      proposta?.razaoSocial || proposta?.nomeCliente || '',
      proposta?.dataCliente || '',
      getActiveProductsLabel(proposta),
      proposta?.status || '',
      proposta?.createdAt ? new Date(proposta.createdAt).toLocaleString('pt-BR') : '',
      ...inputKeys.map((key) => normalizeUnifiedInputValue(key, proposta?.inputs?.[key])),
      proposta?.consolidated?.vpl ?? '',
      proposta?.consolidated?.il ?? '',
      toNumeric(proposta?.consolidated?.roic ?? proposta?.consolidated?.roi) == null ? '' : toNumeric(proposta?.consolidated?.roic ?? proposta?.consolidated?.roi) * 100,
      proposta?.consolidated?.payback ?? '',
      proposta?.results?.maxBurn ?? proposta?.consolidated?.maxBurn ?? '',
      ano1.receita ?? proposta?.results?.receitaAno1 ?? '',
      ano1.ebitda ?? proposta?.results?.ebitdaAno1 ?? '',
      ano2.receita ?? proposta?.results?.receitaAno2 ?? '',
      ano2.ebitda ?? proposta?.results?.ebitdaAno2 ?? '',
      ano3.receita ?? proposta?.results?.receitaAno3 ?? '',
      ano3.ebitda ?? proposta?.results?.ebitdaAno3 ?? '',
      proposta?.consolidated?.ebitdaAcumulado ?? ''
    ]);
  });

  return rows;
};

export const buildUnifiedProposalsCSVFilename = (filters) => {
  if (filters?.selectAll) {
    return 'exportacao_global_completa.csv';
  }
  const start = formatDateForFilename(filters?.startDate);
  const end = formatDateForFilename(filters?.endDate);
  return `exportacao_global_${start}_a_${end}.csv`;
};

export const buildProposalDetailCSVRows = (proposta) => {
  const annual = Array.isArray(proposta?.results?.annual) ? proposta.results.annual : [];
  const ano1 = annual[0] || {};
  const ano2 = annual[1] || {};
  const ano3 = annual[2] || {};
  const maxBurn = proposta?.results?.maxBurn ?? proposta?.consolidated?.maxBurn ?? '';

  return [
    ['BLOCO 1: METADADOS DA PROPOSTA', ''],
    ['Nome da Proposta', proposta?.razaoSocial || proposta?.nomeCliente || ''],
    ['Data de Criação', proposta?.createdAt ? new Date(proposta.createdAt).toLocaleString('pt-BR') : ''],
    ['Produtos Ativos', getActiveProductsLabel(proposta)],
    ['', ''],
    ['BLOCO 2: PREMISSAS DE ENTRADA (INPUTS DO USUÁRIO)', ''],
    ...buildProposalInputRows(proposta),
    ['', ''],
    ['BLOCO 3: RESULTADOS - P&L SIMPLIFICADO E INDICADORES', ''],
    ['VPL (R$)', proposta?.consolidated?.vpl ?? ''],
    ['IL (x)', proposta?.consolidated?.il ?? ''],
    ['ROIC (%)', formatCsvPercent(proposta?.consolidated?.roic ?? proposta?.consolidated?.roi ?? '')],
    ['Payback (Meses)', proposta?.consolidated?.payback ?? ''],
    ['Necessidade de Caixa / Max Burn (R$)', maxBurn],
    ['Receita Total Ano 1 (R$)', ano1.receita ?? proposta?.results?.receitaAno1 ?? ''],
    ['EBITDA Ano 1 (R$)', ano1.ebitda ?? proposta?.results?.ebitdaAno1 ?? ''],
    ['Receita Total Ano 2 (R$)', ano2.receita ?? proposta?.results?.receitaAno2 ?? ''],
    ['EBITDA Ano 2 (R$)', ano2.ebitda ?? proposta?.results?.ebitdaAno2 ?? ''],
    ['Receita Total Ano 3 (R$)', ano3.receita ?? proposta?.results?.receitaAno3 ?? ''],
    ['EBITDA Ano 3 (R$)', ano3.ebitda ?? proposta?.results?.ebitdaAno3 ?? '']
  ];
};

export const buildProposalDetailCSVFilename = (proposta) => {
  const baseName = sanitizeFilename(proposta?.razaoSocial || proposta?.nomeCliente || 'proposta');
  return `proposta_${baseName}_${proposta?.id || Date.now()}.csv`;
};

export const registerPdfTrigger = (handler) => {
  window[PDF_TRIGGER_KEY] = handler;
  return () => {
    if (window[PDF_TRIGGER_KEY] === handler) {
      delete window[PDF_TRIGGER_KEY];
    }
  };
};

export const invokePdfTrigger = () => {
  if (typeof window[PDF_TRIGGER_KEY] === 'function') {
    window[PDF_TRIGGER_KEY]();
    return true;
  }
  return false;
};

export const triggerBrowserPrint = () => {
  window.print();
};
