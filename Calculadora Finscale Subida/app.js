import {
  getSimulationData
} from './src.v2/finance-engine.js?v=SRCV2_20260302_38';
import {
  getProposalRequiredError,
  validateAdminCredentials,
  loadPropostas,
  persistPropostas,
  createProposalSnapshot
} from './src.v2/admin-service.js?v=SRCV2_20260302_16';
import {
  buildAdminProposalsCSVRows,
  buildProposalDetailCSVFilename,
  buildProposalDetailCSVRows,
  buildUnifiedProposalsCSVFilename,
  buildUnifiedProposalsCSVRows,
  downloadCSV,
  filterProposalsForUnifiedExport,
  registerPdfTrigger,
  triggerBrowserPrint
} from './src.v2/export-service.js?v=SRCV2_20260302_15';
import { TABS, ReportPDF } from './src.v2/pages.js?v=SRCV2_20260302_43';

const React = window.React;
const html = window.html;
const { useState, useCallback, useEffect } = React;
const APP_LOGIN_USER = 'Finscale1';
const APP_LOGIN_PASSWORD = 'Finscale32#';
const APP_AUTH_STORAGE_KEY = 'finscale_calculadora_auth';
const APP_DRAFT_STORAGE_KEY = 'finscale_calculadora_draft_session_v1';
const LEGACY_APP_DRAFT_STORAGE_KEY = 'finscale_calculadora_draft_v1';

const INITIAL_GLOBAL_STATE = {
  activeFin: true,
  activeAnt: true,
  activeMic: true,
  activeBol: true,
  activePay: true,
  activeFlo: true,
  rampScenario: 'Sem Rampagem',
  rampScenarioDraft: 'Sem Rampagem',
  nomeCliente: '',
  cnpjCliente: '',
  numeroFuncionariosCliente: 0,
  faturamentoAnualCliente: 0,
  responsavelProposta: '',
  tipoProposta: 'Time Comercial',
  dataCliente: '',
  setupFinscale: 0,
  mensalidadeFinscale: 0,
  impostoGlobal: 0,
  taxaDescontoVPL: 0,
  investimento: 0,
  opexPessoas: 0,
  opexMarketing: 0,
  opexVendas: 0,
  opexJuridico: 0,
  opexOutros: 0,
  opexDevs: 0,
  crescimentoOpexAno2: 0,
  crescimentoOpexAno3: 0,
  valor: 0,
  jurosAno: 0,
  prazo: 0,
  tempoTotalContrato: 0,
  custoFundingAno: 0,
  contratos: 0,
  sistema: 'PRICE',
  sistemaFin: 'PRICE',
  qtdContratosMensalFin: 0,
  volumeMensalFin: 0,
  ticketMedioFin: 0,
  prazoFin: 0,
  taxaJurosMesFin: 0,
  aliquotaIOFFin: 0,
  inadimplenciaFin: 0,
  custoFundingMesFin: 0,
  custoEmissaoCCBFin: 0,
  custoGestaoCaaSFin: 0,
  mensalidadeCaaSFin: 0,
  setupCaaSFin: 0,
  custoSetup: 0,
  mensalidadeCaaS: 0,
  custosVariaveis: 0,
  ticketMedioAnt: 0,
  prazoAnt: 0,
  nFuncionariosAnt: 0,
  pctContratacaoAno1Ant: 0,
  pctContratacaoAno2Ant: 0,
  pctContratacaoAno3Ant: 0,
  taxaJurosMesAnt: 0,
  aliquotaIOFAnt: 0,
  custoFundingMesAnt: 0,
  pctConsultadosAnt: 0,
  pctFechadosAnt: 0,
  jurosAnoAnt: 0,
  setupCaaSAnt: 0,
  setupSH: 0,
  mensalSH: 0,
  mensalCaaSAnt: 0,
  custoCCBAnt: 0,
  custoGestaoCarteiraAnt: 0,
  inadimplenciaAnt: 0,
  ticketMedioMic: 0,
  salarioMedioMic: 0,
  prazoMic: 0,
  qtdContratosMensalMic: 0,
  volumeMensalMic: 0,
  taxaJurosMesMic: 0,
  aliquotaIOFMic: 0,
  custoFundingMesMic: 0,
  nClientesMic: 0,
  pctConsultadosMic: 0,
  pctFechadosMic: 0,
  jurosAnoMic: 0,
  setupCaaSMic: 0,
  mensalidadeMic: 0,
  custoCCBMic: 0,
  custoSerasa: 0,
  custoContaAtiva: 0,
  inadimplenciaMic: 0,
  nClientesBaas: 0,
  mensalidadeContaBaas: 0,
  custoSetupBaas: 0,
  custoMensalidadeBaas: 0,
  custoNovaContaBaas: 0,
  custoMensalContaAtivaBaas: 0,
  impostoReceitaBaas: 0,
  qtdPixOutClienteBaas: 0,
  receitaPixBaas: 0,
  custoPixBaas: 0,
  qtdBoletoClienteBaas: 0,
  receitaBoletoBaas: 0,
  custoBoletoBaas: 0,
  qtdCartoesBaas: 0,
  gastoMedioCartaoBaas: 0,
  feeReceitaCartaoBaas: 0,
  receitaMensalidadeCartaoBaas: 0,
  custoEmissaoCartaoBaas: 0,
  custoMensalidadeCartaoBaas: 0,
  qtdDebitosAutoBaas: 0,
  receitaDebitoAutoBaas: 0,
  custoDebitoAutoBaas: 0,
  nClientesBol: 0,
  boletosMes: 0,
  pctBoleto: 0,
  pctPix: 0,
  custoBoleto: 0,
  custoPix: 0,
  receitaBoleto: 0,
  receitaPix: 0,
  custoDebAuto: 0,
  pctDebAuto: 0,
  qtdNovosClientesPay: 0,
  tpvMedioPay: 0,
  spreadMdrPay: 0,
  percAntecipacaoPay: 0,
  spreadAntecipacaoPay: 0,
  modeloMaquininhaPay: 'Venda',
  receitaMaquininhaPay: 0,
  custoMaquininhaPay: 0,
  setupAaaSPay: 0,
  mensalidadeAaaSPay: 0,
  impostosPay: 0,
  nClientesPay: 0,
  ticketMedioPay: 0,
  pctLink: 0,
  pctCheckout: 0,
  penetracaoLink: 0,
  penetracaoCheckout: 0,
  spreadMDR: 0,
  dinheiroDisponivel: 0,
  diasNaConta: 0,
  cdiAnual: 0,
  percentualCDI: 0,
  impostos: 0,
  fluxoAnual: 0,
  pctDorme: 0,
  pctBancoDomicilio: 0,
  cdiAno: 0,
  pctCDI: 0,
  manualViability: 'Viável com ressalvas',
  manualInsights: ''
};

const getDraftStorage = () => {
  try {
    return window.sessionStorage;
  } catch (error) {
    return null;
  }
};

const clearLegacyDraftState = () => {
  try {
    window.localStorage.removeItem(LEGACY_APP_DRAFT_STORAGE_KEY);
  } catch (error) {
    // noop
  }
};

const loadDraftState = () => {
  clearLegacyDraftState();
  try {
    const storage = getDraftStorage();
    if (!storage) return INITIAL_GLOBAL_STATE;
    const raw = storage.getItem(APP_DRAFT_STORAGE_KEY);
    if (!raw) return INITIAL_GLOBAL_STATE;
    const parsed = JSON.parse(raw);
    const draft = parsed?.state && typeof parsed.state === 'object' ? parsed.state : parsed;
    return { ...INITIAL_GLOBAL_STATE, ...draft };
  } catch (error) {
    console.warn('Não foi possível carregar o rascunho da calculadora.', error);
    return INITIAL_GLOBAL_STATE;
  }
};

const persistDraftState = (state) => {
  try {
    const storage = getDraftStorage();
    if (!storage) return false;
    storage.setItem(APP_DRAFT_STORAGE_KEY, JSON.stringify({
      updatedAt: new Date().toISOString(),
      state
    }));
    return true;
  } catch (error) {
    console.warn('Não foi possível salvar o rascunho da calculadora.', error);
    return false;
  }
};

const clearDraftState = () => {
  try {
    const storage = getDraftStorage();
    storage?.removeItem(APP_DRAFT_STORAGE_KEY);
    clearLegacyDraftState();
  } catch (error) {
    console.warn('Não foi possível limpar o rascunho da calculadora.', error);
  }
};

const buildManualConclusionText = (state) => {
  const viability = (state?.manualViability || '').trim();
  const notes = (state?.manualInsights || '').trim();
  if (viability && notes) return `Viabilidade: ${viability}\n\n${notes}`;
  if (viability) return `Viabilidade: ${viability}`;
  return notes;
};

const App = () => {
  const [tab, setTab] = useState('ger');
  const [printAll, setPrintAll] = useState(false);
  const [propostas, setPropostas] = useState(loadPropostas);
  const [isAppAuthenticated, setIsAppAuthenticated] = useState(() => {
    try {
      return window.sessionStorage.getItem(APP_AUTH_STORAGE_KEY) === '1';
    } catch (error) {
      return false;
    }
  });
  const [appAuthForm, setAppAuthForm] = useState({ username: '', password: '', error: '' });
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [authForm, setAuthForm] = useState({ username: '', password: '', error: '' });
  const [globalState, setGlobalState] = useState(loadDraftState);

  const setAndPersistPropostas = useCallback((updater) => {
    setPropostas((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const persisted = persistPropostas(next);
      if (!persisted) {
        setTimeout(() => {
          alert('Não foi possível salvar as propostas no navegador. Os dados podem ser perdidos ao recarregar a página.');
        }, 0);
      }
      return next;
    });
  }, []);

  const saveCurrentProposal = useCallback((simulation) => {
    const proposta = createProposalSnapshot(globalState, simulation, buildManualConclusionText(globalState));
    setAndPersistPropostas((prev) => [proposta, ...prev]);
    return proposta;
  }, [globalState, setAndPersistPropostas]);

  const runTransaction = useCallback(() => {
    const validationError = getProposalRequiredError(globalState);
    if (validationError) {
      alert(validationError);
      return null;
    }

    const simulation = getSimulationData(globalState);
    const proposta = saveCurrentProposal(simulation);

    return { simulation, proposta };
  }, [globalState, saveCurrentProposal]);

  const handlePrintReport = useCallback(() => {
    const tx = runTransaction();
    if (!tx) return;
    setPrintAll(true);
  }, [runTransaction]);

  const handleResetCalculator = useCallback(() => {
    const shouldReset = window.confirm('Deseja reiniciar a calculadora? Todas as premissas atuais serão limpas.');
    if (!shouldReset) return;
    setTab('ger');
    setPrintAll(false);
    setGlobalState(INITIAL_GLOBAL_STATE);
    clearDraftState();
  }, []);

  const handleExportAdminCSV = useCallback(() => {
    const rows = buildAdminProposalsCSVRows(propostas);
    downloadCSV(rows, `finscale_admin_propostas_${new Date().toISOString().slice(0, 10)}.csv`);
  }, [propostas]);

  const handleExportUnifiedCSV = useCallback((filters) => {
    const { filtered, error } = filterProposalsForUnifiedExport(propostas, filters);
    if (error) {
      alert(error);
      return;
    }
    if (!filtered.length) {
      alert('Nenhuma proposta encontrada para o filtro selecionado.');
      return;
    }

    const rows = buildUnifiedProposalsCSVRows(filtered);
    const filename = buildUnifiedProposalsCSVFilename(filters);
    downloadCSV(rows, filename);
  }, [propostas]);

  const handlePrintCurrentView = useCallback(() => {
    const tx = runTransaction();
    if (!tx) return;
    triggerBrowserPrint();
  }, [runTransaction]);

  useEffect(() => registerPdfTrigger(handlePrintCurrentView), [handlePrintCurrentView]);

  const onAuthFieldChange = useCallback((key, value) => {
    setAuthForm((prev) => ({ ...prev, [key]: value, error: '' }));
  }, []);

  const handleAdminLogin = useCallback(() => {
    if (validateAdminCredentials(authForm.username, authForm.password)) {
      setIsAdminAuthenticated(true);
      setAuthForm({ username: '', password: '', error: '' });
      return;
    }
    setAuthForm((prev) => ({ ...prev, error: 'Credenciais inválidas. Verifique usuário e senha.' }));
  }, [authForm.password, authForm.username]);

  const handleAdminLogout = useCallback(() => {
    setIsAdminAuthenticated(false);
    setAuthForm({ username: '', password: '', error: '' });
  }, []);

  const onAppAuthFieldChange = useCallback((key, value) => {
    setAppAuthForm((prev) => ({ ...prev, [key]: value, error: '' }));
  }, []);

  const handleAppLogin = useCallback(() => {
    if ((appAuthForm.username || '').trim() === APP_LOGIN_USER && appAuthForm.password === APP_LOGIN_PASSWORD) {
      setIsAppAuthenticated(true);
      setAppAuthForm({ username: '', password: '', error: '' });
      try {
        window.sessionStorage.setItem(APP_AUTH_STORAGE_KEY, '1');
      } catch (error) {
        // noop
      }
      return;
    }
    setAppAuthForm((prev) => ({ ...prev, error: 'Credenciais inválidas. Verifique login e senha.' }));
  }, [appAuthForm.password, appAuthForm.username]);

  const handleAppLogout = useCallback(() => {
    setIsAppAuthenticated(false);
    setIsAdminAuthenticated(false);
    setTab('ger');
    setPrintAll(false);
    setAppAuthForm({ username: '', password: '', error: '' });
    try {
      window.sessionStorage.removeItem(APP_AUTH_STORAGE_KEY);
    } catch (error) {
      // noop
    }
  }, []);

  const updatePropostaStatus = useCallback((id, status) => {
    setAndPersistPropostas((prev) => prev.map((proposta) => (
      proposta.id === id ? { ...proposta, status } : proposta
    )));
  }, [setAndPersistPropostas]);

  const deleteProposta = useCallback((id) => {
    setAndPersistPropostas((prev) => prev.filter((proposta) => proposta.id !== id));
  }, [setAndPersistPropostas]);

  const deleteSelectedPropostas = useCallback((ids) => {
    setAndPersistPropostas((prev) => prev.filter((proposta) => !ids.includes(proposta.id)));
  }, [setAndPersistPropostas]);

  const handleDownloadProposalCSV = useCallback((proposta) => {
    const rows = buildProposalDetailCSVRows(proposta);
    const filename = buildProposalDetailCSVFilename(proposta);
    downloadCSV(rows, filename);
  }, []);

  useEffect(() => {
    const handler = () => setPrintAll(false);
    window.addEventListener('afterprint', handler);
    return () => window.removeEventListener('afterprint', handler);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistDraftState(globalState);
    }, 150);

    return () => window.clearTimeout(timer);
  }, [globalState]);

  useEffect(() => {
    const persistCurrentDraft = () => persistDraftState(globalState);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistCurrentDraft();
    };

    window.addEventListener('beforeunload', persistCurrentDraft);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', persistCurrentDraft);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [globalState]);

  if (!isAppAuthenticated) {
    const headerLogoSrc = window.FINSCALE_LOGO_SRC || '';

    return html`
      <div className="app-container">
        <div className="header">
          <div className="header-title-area">
            ${headerLogoSrc ? html`
              <img
                className="header-logo"
                src=${headerLogoSrc}
                alt="Logo Finscale"
                style=${{ mixBlendMode: 'lighten' }}
              />
            ` : null}
            <div>
              <h1 style=${{ color: '#ffffff', margin: 0 }}>Calculadora de Viabilidade Financeira Finscale</h1>
              <div className="header-sub">Acesso restrito</div>
            </div>
          </div>
          <span style=${{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>v4.40</span>
        </div>

        <div style=${{ display: 'flex', justifyContent: 'center', padding: '48px 20px' }}>
          <div className="card" style=${{ width: '100%', maxWidth: '520px' }}>
            <div className="card-title">🔒 Entrar na Calculadora</div>
            <div className="admin-login-grid">
              <div className="input-group">
                <label className="input-label">Login</label>
                <div className="input-wrapper">
                  <input
                    type="text"
                    className="input-field"
                    value=${appAuthForm.username}
                    autoComplete="username"
                    aria-label="Login da Calculadora"
                    onKeyDown=${(e) => e.key === 'Enter' && handleAppLogin()}
                    onChange=${(e) => onAppAuthFieldChange('username', e.target.value)}
                  />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Senha</label>
                <div className="input-wrapper">
                  <input
                    type="password"
                    className="input-field"
                    value=${appAuthForm.password}
                    autoComplete="current-password"
                    aria-label="Senha da Calculadora"
                    onKeyDown=${(e) => e.key === 'Enter' && handleAppLogin()}
                    onChange=${(e) => onAppAuthFieldChange('password', e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="admin-login-actions">
              <button className="print-btn" onClick=${handleAppLogin}>Entrar</button>
            </div>
            ${appAuthForm.error && html`<div className="admin-login-error">${appAuthForm.error}</div>`}
          </div>
        </div>
      </div>
    `;
  }

  if (printAll) {
    return html`<div className="app-container">
      <${ReportPDF} globalState=${globalState} />
    </div>`;
  }

  const activeTab = TABS.find((t) => t.id === tab) || TABS[0];
  const ActivePage = activeTab.comp;
  const headerLogoSrc = window.FINSCALE_LOGO_SRC || '';

  return html`
    <div className="app-container">
      <div className="header">
        <div className="header-title-area">
          ${headerLogoSrc ? html`
            <img
              className="header-logo"
              src=${headerLogoSrc}
              alt="Logo Finscale"
              style=${{ mixBlendMode: 'lighten' }}
            />
          ` : null}
          <div>
            <h1 style=${{ color: '#ffffff', margin: 0 }}>Calculadora de Viabilidade Financeira Finscale</h1>
            <div className="header-sub">Análise de produtos financeiros • P&L • Viabilidade do projeto</div>
          </div>
        </div>
        <div style=${{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button className="print-btn print-btn-outline" onClick=${handleAppLogout}>Sair</button>
          <button className="print-btn print-btn-outline" onClick=${() => setTab('adm')}>📋 Admin</button>
          ${tab === 'adm' && isAdminAuthenticated
            ? html`<button className="print-btn" onClick=${handleExportAdminCSV}>💾 Exportar Tabela (CSV)</button>`
            : tab !== 'adm'
              ? html`
                <button className="print-btn" onClick=${handlePrintReport}>📋 Relatório Completo (PDF)</button>
                <button className="print-btn print-btn-outline" onClick=${handleResetCalculator}>↺ Reiniciar Calculadora</button>
              `
              : null}
          <span style=${{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>v4.40 • Propostas: ${propostas.length}</span>
        </div>
      </div>

      <div className="nav-tabs">
        ${TABS.filter(t => t.id !== 'adm').map((t) => html`
          <button key=${t.id} className=${`nav-tab ${tab === t.id ? 'active' : ''}`} onClick=${() => setTab(t.id)}>
            ${t.label}
          </button>
        `)}
      </div>

      ${tab === 'adm'
      ? html`<${ActivePage}
          propostas=${propostas}
          onUpdateStatus=${updatePropostaStatus}
          onDeleteProposta=${deleteProposta}
          onDeleteSelectedPropostas=${deleteSelectedPropostas}
          onDownloadProposalCSV=${handleDownloadProposalCSV}
          onExportGlobalCSV=${handleExportUnifiedCSV}
          isAuthenticated=${isAdminAuthenticated}
          authForm=${authForm}
          onAuthFieldChange=${onAuthFieldChange}
          onLogin=${handleAdminLogin}
          onLogout=${handleAdminLogout}
        />`
      : html`<${ActivePage} globalState=${globalState} setGlobalState=${setGlobalState} />`}
    </div>
  `;
};

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`);
  }, 50);
});
