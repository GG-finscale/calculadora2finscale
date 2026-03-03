export const PROPOSTAS_STORAGE_KEY = 'finscale_propostas';
export const ADMIN_USER = 'Finscale';
export const ADMIN_PASSWORD = 'Finscale123#';
export const PRODUCT_COLUMNS = [
  'BaaS',
  'Float',
  'Crédito',
  'Antecipação Salarial',
  'Financiamento',
  'Payments (Adquirência)'
];

export const PROPOSAL_TYPE_OPTIONS = [
  'Time Comercial',
  'Time Estratégia'
];

export const normalizeProposalType = (value) => {
  const normalized = String(value || '').trim();
  if (normalized === 'Cotação' || normalized === 'Time Comercial') return 'Time Comercial';
  if (normalized === 'Projeto' || normalized === 'Time Estratégia') return 'Time Estratégia';
  return normalized;
};

export const resolveProposalProduct = (proposta, productName) => {
  if (!proposta?.products) return null;
  if (proposta.products[productName]) return proposta.products[productName];
  if (productName === 'Crédito') return proposta.products.Crédito || proposta.products['Microcrédito'] || null;
  if (productName === 'Payments (Adquirência)') return proposta.products['Payments (Adquirência)'] || proposta.products['Payments (MDR)'] || null;
  return null;
};

export const formatDateMask = (input) => {
  const digits = String(input || '').replace(/\D/g, '').slice(0, 8);
  if (!digits) return '';
  const dd = digits.slice(0, 2);
  const mm = digits.slice(2, 4);
  const yyyy = digits.slice(4, 8);
  return [dd, mm, yyyy].filter(Boolean).join('/');
};

export const formatCnpjMask = (input) => {
  const digits = String(input || '').replace(/\D/g, '').slice(0, 14);
  if (!digits) return '';

  const p1 = digits.slice(0, 2);
  const p2 = digits.slice(2, 5);
  const p3 = digits.slice(5, 8);
  const p4 = digits.slice(8, 12);
  const p5 = digits.slice(12, 14);

  let masked = p1;
  if (p2) masked += `.${p2}`;
  if (p3) masked += `.${p3}`;
  if (p4) masked += `/${p4}`;
  if (p5) masked += `-${p5}`;
  return masked;
};

export const isValidDateBR = (value) => {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value || '')) return false;
  const [d, m, y] = value.split('/').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === (m - 1) && date.getDate() === d;
};

export const isValidCnpjFormat = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 14;
};

export const getProposalRequiredError = (globalState) => {
  if (!(globalState.nomeCliente || '').trim()) {
    return 'Preencha o campo obrigatório: Razão Social.';
  }
  if (!isValidCnpjFormat(globalState.cnpjCliente || '')) {
    return 'Preencha o campo obrigatório: CNPJ.';
  }
  if (!isValidDateBR(globalState.dataCliente || '')) {
    return 'Preencha o campo obrigatório Data no formato DD/MM/AAAA.';
  }
  if (!(Number(globalState.numeroFuncionariosCliente) > 0)) {
    return 'Preencha o campo obrigatório: Número de Funcionários (qtd).';
  }
  if (!(Number(globalState.faturamentoAnualCliente) > 0)) {
    return 'Preencha o campo obrigatório: Faturamento Anual (R$).';
  }
  if (!(globalState.responsavelProposta || '').trim()) {
    return 'Preencha o campo obrigatório: Responsável pela proposta.';
  }
  if (!PROPOSAL_TYPE_OPTIONS.includes(normalizeProposalType(globalState.tipoProposta || ''))) {
    return 'Selecione o campo obrigatório: Tipo da proposta.';
  }
  return null;
};

export const validateAdminCredentials = (username, password) => {
  return (username || '').trim() === ADMIN_USER && password === ADMIN_PASSWORD;
};

export const loadPropostas = () => {
  try {
    const raw = localStorage.getItem(PROPOSTAS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.map((proposta) => ({
          ...proposta,
          tipoProposta: normalizeProposalType(proposta.tipoProposta)
        }))
      : [];
  } catch (error) {
    console.warn('Não foi possível carregar propostas do localStorage.', error);
    return [];
  }
};

export const persistPropostas = (propostas) => {
  try {
    localStorage.setItem(PROPOSTAS_STORAGE_KEY, JSON.stringify(propostas));
    return true;
  } catch (error) {
    console.warn('Não foi possível persistir propostas no localStorage.', error);
    return false;
  }
};

const toSnapshotNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const sumMonths = (months, start, end, selector) => months
  .slice(start, end)
  .reduce((total, month) => total + toSnapshotNumber(selector(month)), 0);

export const createProposalSnapshot = (globalState, simulation, analystConclusion) => {
  const meses = Array.isArray(simulation?.rPLC?.meses) ? simulation.rPLC.meses : [];
  const annual = [0, 1, 2].map((index) => {
    const start = index * 12;
    const end = start + 12;
    return {
      ano: `Ano ${index + 1}`,
      receita: sumMonths(meses, start, end, (month) => month.recBruta),
      ebitda: sumMonths(meses, start, end, (month) => month.ebitda)
    };
  });
  const maxBurn = meses.length
    ? Math.abs(Math.min(...meses.map((month) => toSnapshotNumber(month.caixa))))
    : 0;

  return {
    id: String(Date.now()),
    status: 'Em andamento',
    createdAt: new Date().toISOString(),
    razaoSocial: (globalState.nomeCliente || '').trim(),
    nomeCliente: (globalState.nomeCliente || '').trim(),
    cnpjCliente: globalState.cnpjCliente || '',
    numeroFuncionariosCliente: globalState.numeroFuncionariosCliente || 0,
    faturamentoAnualCliente: globalState.faturamentoAnualCliente || 0,
    responsavelProposta: (globalState.responsavelProposta || '').trim(),
    tipoProposta: normalizeProposalType(globalState.tipoProposta) || 'Time Comercial',
    dataCliente: globalState.dataCliente || '',
    inputs: { ...globalState },
    products: simulation.productContributions.reduce((acc, product) => {
      acc[product.name] = {
        receita3Anos: product.receita3Anos,
        custo3Anos: product.custo3Anos,
        resultado3Anos: product.resultado3Anos
      };
      return acc;
    }, {}),
    consolidated: {
      receitaTotal3Anos: simulation.consolidated.receitaTotal3Anos,
      ebitdaAcumulado: simulation.consolidated.ebitdaAcumulado,
      il: simulation.consolidated.il,
      roic: simulation.consolidated.roic ?? simulation.consolidated.roi,
      roi: simulation.consolidated.roic ?? simulation.consolidated.roi,
      vpl: simulation.consolidated.vpl,
      payback: simulation.consolidated.payback,
      maxBurn
    },
    results: {
      annual,
      maxBurn,
      receitaAno1: annual[0]?.receita || 0,
      ebitdaAno1: annual[0]?.ebitda || 0,
      receitaAno2: annual[1]?.receita || 0,
      ebitdaAno2: annual[1]?.ebitda || 0,
      receitaAno3: annual[2]?.receita || 0,
      ebitdaAno3: annual[2]?.ebitda || 0
    },
    analystConclusion: analystConclusion || ''
  };
};
