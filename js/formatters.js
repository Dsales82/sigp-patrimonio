export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDate(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString('pt-BR');
}

export function formatAnoMes(anoMes) {
  if (!anoMes || String(anoMes).length !== 6) return anoMes || '-';
  const s = String(anoMes);
  return `${s.slice(4, 6)}/${s.slice(0, 4)}`;
}

export function getStatusBadge(status) {
  const map = {
    UTILIZADO: { label: 'Utilizado', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
    DISPONIVEL: { label: 'Disponível', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
    INDISPONIVEL: { label: 'Indisponível', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
    SAIDA_TEMPORARIA: { label: 'Saída Temporária', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    EXTRAVIADO: { label: 'Extraviado', cls: 'bg-slate-200 text-slate-800 border-slate-400' },
    BAIXADO: { label: 'Baixado', cls: 'bg-slate-100 text-slate-500 border-slate-200 line-through' }
  };
  const cfg = map[status] || { label: status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cfg.cls}">${escapeHtml(cfg.label)}</span>`;
}

export function getTipoBemLabel(tipo) {
  const map = {
    PROPRIO_CONTABILIZADO: 'Próprio Contabilizado',
    PROPRIO_CONTROLADO: 'Próprio Controlado',
    DE_TERCEIROS: 'De Terceiros'
  };
  return map[tipo] || tipo;
}
