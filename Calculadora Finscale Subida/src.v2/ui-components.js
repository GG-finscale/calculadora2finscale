import { f, f2, fp } from './finance-engine.js?v=SRCV2_20260228_29';
import { invokePdfTrigger, triggerBrowserPrint } from './export-service.js?v=SRCV2_20260228_11';

const React = window.React;
const html = window.html;
const {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell
} = window.Recharts;

/* ── Shared UI Components ──────────────────── */
const Inp = ({ label, value, onChange, pct, prefix = 'R$', step, suffix }) => {
  const [isEmpty, setIsEmpty] = React.useState(false);
  const isDecimalField = !pct && typeof step === 'number' && step < 1;

  const displayValue = isEmpty ? '' :
    (pct
      ? +(value * 100).toFixed(2)
      : isDecimalField
        ? Number(value || 0)
        : (value || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."));

  const handleChange = (e) => {
    let raw = e.target.value;
    if (raw === '') {
      setIsEmpty(true);
      onChange(0);
      return;
    }

    if (pct || isDecimalField) {
      setIsEmpty(false);
      const parsed = parseFloat(raw.toString().replace(',', '.'));
      onChange((Number.isFinite(parsed) ? parsed : 0) / (pct ? 100 : 1));
    } else {
      let cleanStr = raw.replace(/\D/g, '');
      if (cleanStr === '') {
        setIsEmpty(true);
        onChange(0);
      } else {
        setIsEmpty(false);
        onChange(parseInt(cleanStr, 10));
      }
    }
  };

  const handleBlur = () => {
    if (isEmpty) setIsEmpty(false);
  };

  return html`
    <div className="input-group">
      <label className="input-label">${label}</label>
      <div className="input-wrapper">
        ${!pct && prefix && html`<span className="input-prefix">${prefix}</span>`}
        <input 
          type=${(pct || isDecimalField) ? 'number' : 'text'} 
          step=${pct ? (step || 0.01) : (isDecimalField ? step : undefined)}
          className="input-field"
          value=${displayValue}
          aria-label=${label}
          onChange=${handleChange}
          onBlur=${handleBlur}
          onFocus=${() => value === 0 && setIsEmpty(true)}
        />
        ${pct && html`<span className="input-suffix">%</span>`}
        ${suffix && html`<span className="input-suffix">${suffix}</span>`}
      </div>
    </div>
  `;
};

const Kpi = ({ label, value, sub, color = 'accent' }) => html`
  <div className=${`kpi kpi-${color}`}>
    <div className="kpi-label">${label}</div>
    <div className="kpi-value">${value}</div>
    ${sub && html`<div className="kpi-sub">${sub}</div>`}
  </div>
`;

const Section = ({ title, children }) => html`
  <div className="card mb-20">
    <div className="card-title">${title}</div>
    ${children}
  </div>
`;

const PrintBtn = ({ label = '📄 Exportar PDF', onClick }) => html`
  <button
    className="print-btn"
    onClick=${onClick || (() => {
      if (invokePdfTrigger()) return;
      triggerBrowserPrint();
    })}
  >
    ${label}
  </button>
`;

const PrintHeader = ({ title, subtitle }) => html`
  <div className="print-page-title">${title}</div>
  ${subtitle && html`<div className="print-page-subtitle">${subtitle}</div>`}
`;

const PrintToolbar = ({ title, subtitle }) => html`
  <div className="print-toolbar no-print">
    <${PrintBtn} />
  </div>
  <${PrintHeader} title=${title} subtitle=${subtitle || 'Calculadora de Viabilidade Financeira Finscale'} />
`;

const Txt = ({
  label,
  value,
  onChange,
  placeholder = '',
  type = 'text',
  maxLength,
  inputMode,
  pattern,
  autoComplete,
  onKeyDown
}) => html`
  <div className="input-group">
    <label className="input-label">${label}</label>
    <div className="input-wrapper">
      <input
        type=${type}
        className="input-field"
        value=${value || ''}
        aria-label=${label}
        placeholder=${placeholder}
        maxLength=${maxLength}
        inputMode=${inputMode}
        pattern=${pattern}
        autoComplete=${autoComplete}
        onChange=${onChange}
        onKeyDown=${onKeyDown}
      />
    </div>
  </div>
`;

const ReadOnlyField = ({ label, value, prefix, suffix }) => html`
  <div className="input-group">
    <label className="input-label">${label}</label>
    <div className="input-wrapper">
      ${prefix && html`<span className="input-prefix">${prefix}</span>`}
      <input
        type="text"
        className="input-field"
        value=${value ?? ''}
        aria-label=${label}
        readOnly=${true}
        tabIndex=${-1}
      />
      ${suffix && html`<span className="input-suffix">${suffix}</span>`}
    </div>
  </div>
`;

const useGlobalUpdater = (setGlobalState) =>
  React.useCallback((k, v) => {
    setGlobalState(prev => ({ ...prev, [k]: v }));
  }, [setGlobalState]);


const ChartBox = ({ title, data, k1, k2, k3, k4, c1 = '#3b82f6', c2 = '#475569', c3 = '#10b981', c4 = '#f43f5e', type = 'area', nameKey = 'name', isAnimationActive = true }) => html`
  <div className="chart-box">
    ${title && html`<h4 style=${{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 12 }}>${title}</h4>`}
    <${ResponsiveContainer} width="100%" height=${250}>
      ${type === 'bar' ? html`
        <${BarChart} data=${data}>
          <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
          <${XAxis} dataKey=${nameKey} tick=${{ fill: '#9ca3af', fontSize: 11 }} />
          <${YAxis} tick=${{ fill: '#9ca3af', fontSize: 10 }} tickFormatter=${v => `${Math.round(v / 1000)}k`} />
          <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
          <${Legend} wrapperStyle=${{ fontSize: 11 }} />
          ${k1 && html`<${Bar} dataKey=${k1} fill=${c1} radius=${[4, 4, 0, 0]} name=${k1} isAnimationActive=${isAnimationActive}>
            ${data.map((d, i) => html`<${Cell} key=${i} fill=${(k1 === 'spread' || k1 === 'resultado') ? (d[k1] >= 0 ? '#10b981' : '#ef4444') : c1} />`)}
          </${Bar}>`}
          ${k2 && html`<${Bar} dataKey=${k2} fill=${c2} radius=${[4, 4, 0, 0]} name=${k2} isAnimationActive=${isAnimationActive}>
            ${data.map((d, i) => html`<${Cell} key=${i} fill=${(k2 === 'spread' || k2 === 'resultado') ? (d[k2] >= 0 ? '#10b981' : '#ef4444') : c2} />`)}
          </${Bar}>`}
          ${k3 && html`<${Bar} dataKey=${k3} fill=${c3} radius=${[4, 4, 0, 0]} name=${k3} isAnimationActive=${isAnimationActive}>
            ${data.map((d, i) => html`<${Cell} key=${i} fill=${(k3 === 'spread' || k3 === 'resultado') ? (d[k3] >= 0 ? '#10b981' : '#ef4444') : c3} />`)}
          </${Bar}>`}
          ${k4 && html`<${Bar} dataKey=${k4} fill=${c4} radius=${[4, 4, 0, 0]} name=${k4} isAnimationActive=${isAnimationActive}>
            ${data.map((d, i) => html`<${Cell} key=${i} fill=${(k4 === 'spread' || k4 === 'resultado') ? (d[k4] >= 0 ? '#10b981' : '#ef4444') : c4} />`)}
          </${Bar}>`}
        </${BarChart}>
      ` : type === 'line' ? html`
        <${LineChart} data=${data}>
          <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
          <${XAxis} dataKey=${nameKey} tick=${{ fill: '#9ca3af', fontSize: 11 }} interval="preserveStartEnd" />
          <${YAxis} domain=${['auto', 'auto']} tick=${{ fill: '#9ca3af', fontSize: 10 }} tickFormatter=${v => `${Math.round(v / 1000)}k`} />
          <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
          <${Legend} wrapperStyle=${{ fontSize: 11 }} />
          ${k1 && html`<${Line} type="monotone" dataKey=${k1} stroke=${c1} strokeWidth=${2.5} dot=${false} activeDot=${{ r: 4 }} name=${k1} isAnimationActive=${isAnimationActive} />`}
          ${k2 && html`<${Line} type="monotone" dataKey=${k2} stroke=${c2} strokeWidth=${2.5} dot=${false} activeDot=${{ r: 4 }} name=${k2} isAnimationActive=${isAnimationActive} />`}
          ${k3 && html`<${Line} type="monotone" dataKey=${k3} stroke=${c3} strokeWidth=${2.5} dot=${false} activeDot=${{ r: 4 }} name=${k3} isAnimationActive=${isAnimationActive} />`}
          ${k4 && html`<${Line} type="monotone" dataKey=${k4} stroke=${c4} strokeWidth=${2.5} dot=${false} activeDot=${{ r: 4 }} name=${k4} isAnimationActive=${isAnimationActive} />`}
        </${LineChart}>
      ` : html`
        <${AreaChart} data=${data}>
          <${CartesianGrid} strokeDasharray="3 3" stroke="#2a3042" />
          <${XAxis} dataKey=${nameKey} tick=${{ fill: '#9ca3af', fontSize: 11 }} />
          <${YAxis} tick=${{ fill: '#9ca3af', fontSize: 10 }} tickFormatter=${v => `${Math.round(v / 1000)}k`} />
          <${Tooltip} contentStyle=${{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} formatter=${v => f(v)} />
          <${Legend} wrapperStyle=${{ fontSize: 11 }} />
          ${k1 && html`<${Area} type="monotone" dataKey=${k1} stroke=${c1} fill=${c1} fillOpacity=${0.15} name=${k1} isAnimationActive=${isAnimationActive} />`}
          ${k2 && html`<${Area} type="monotone" dataKey=${k2} stroke=${c2} fill=${c2} fillOpacity=${0.1} name=${k2} isAnimationActive=${isAnimationActive} />`}
          ${k3 && html`<${Area} type="monotone" dataKey=${k3} stroke=${c3} fill=${c3} fillOpacity=${0.1} name=${k3} isAnimationActive=${isAnimationActive} />`}
          ${k4 && html`<${Area} type="monotone" dataKey=${k4} stroke=${c4} fill=${c4} fillOpacity=${0.1} name=${k4} isAnimationActive=${isAnimationActive} />`}
        </${AreaChart}>
      `}
    </${ResponsiveContainer}>
  </div>
`;

const InteractiveInsights = ({ manualViability, manualInsights, onChange }) => {
  const options = [
    { label: 'Viável', value: 'Viável', color: 'viabil-green', icon: '✅' },
    { label: 'Viável com ressalvas', value: 'Viável com ressalvas', color: 'viabil-yellow', icon: '⚠️' },
    { label: 'Não viável', value: 'Não viável', color: 'viabil-red', icon: '❌' }
  ];

  return html`
    <${Section} title="📊 Insights — Viabilidade do Projeto">
      <div className="no-print">
        <label className="input-label" style=${{ marginBottom: 12, display: 'block' }}>Selecione a Viabilidade:</label>
        <div className="viability-selector">
          ${options.map(opt => html`
            <button 
              key=${opt.value}
              className=${`viability-opt ${manualViability === opt.value ? 'active ' + opt.color : ''}`}
              onClick=${() => onChange('manualViability', opt.value)}
            >
              <span>${opt.icon}</span> ${opt.label}
            </button>
          `)}
        </div>

        <label className="input-label" style=${{ marginBottom: 12, display: 'block' }}>Observações do Analista (Editável):</label>
        <textarea 
          className="observations-area" 
          aria-label="Observações do Analista"
          placeholder="Escreva aqui as observações detalhadas sobre a viabilidade do projeto..."
          value=${manualInsights}
          maxLength="2000"
          onChange=${(e) => onChange('manualInsights', e.target.value)}
        ></textarea>
        <div className="char-counter">${manualInsights.length} / 2000 caracteres</div>
      </div>

      <div className="print-only" style=${{ display: 'none' }}>
         <div style=${{ marginBottom: 16 }}>
          <span className=${`viability-badge viability-${manualViability === 'Viável' ? 'green' : manualViability === 'Não viável' ? 'red' : 'yellow'}`}>
            ${manualViability === 'Viável' ? '✅' : manualViability === 'Não viável' ? '❌' : '⚠️'} ${manualViability}
          </span>
        </div>
        <div style=${{ fontSize: '0.85rem', fontWeight: 700, marginBottom: 8, color: 'var(--text)' }}>
          Observações do Analista
        </div>
        <div style=${{ whiteSpace: 'pre-wrap', fontSize: '0.9rem', color: 'var(--text)', lineHeight: '1.6' }}>
          ${manualInsights || 'Nenhuma observação inserida.'}
        </div>
      </div>
    </${Section}>
  `;
};


export {
  Inp,
  Kpi,
  Section,
  PrintBtn,
  PrintHeader,
  PrintToolbar,
  Txt,
  ReadOnlyField,
  useGlobalUpdater,
  ChartBox,
  InteractiveInsights
};
