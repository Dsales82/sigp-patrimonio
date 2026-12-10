import { storageService } from './storageService.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatAnoMes,
  getStatusBadge,
  getTipoBemLabel
} from './formatters.js';

const state = {
  route: 'dashboard',
  ugId: 'ug-1',
  filtrosConsulta: {
    texto: '',
    status: 'TODOS',
    ulId: 'TODAS'
  },
  entradaItens: [
    {
      numeroPatrimonial: storageService.gerarProximoTombamento('ug-1', 'EMPLAQUETADO'),
      numeroAntigo: '',
      valorUnitario: '',
      situacaoFisica: 'BOM',
      caracteristicas: { Marca: '', Modelo: '', 'Número de Série': '' }
    }
  ],
  entradaMaterialCodigo: '100010395',
  reqSelecionadaId: null,
  invSubTab: 'coleta',
  invSelecionadoId: null,
  baixaSubTab: 'cadastro',
  baixaDetalheId: null,
  depreciacaoFatorTurno: 1.0
};

function showToast(message, type = 'success') {
  const existing = document.getElementById('toast-banner');
  if (existing) existing.remove();

  const cls =
    type === 'error'
      ? 'bg-slate-900 border-l-4 border-sky-400 text-white'
      : 'bg-blue-900 border-l-4 border-sky-300 text-white';

  const el = document.createElement('div');
  el.id = 'toast-banner';
  el.className = `fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-lg shadow-xl text-sm font-medium flex items-center gap-3 ${cls}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4800);
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

function render() {
  const session = storageService.getSession();
  const root = document.getElementById('app');

  if (!session) {
    root.innerHTML = renderLoginScreen();
    bindLoginEvents();
    return;
  }

  const db = storageService.getDatabaseSnapshot();
  const ug = storageService.getUGAtiva(state.ugId);
  const pendentesTrfCount = db.transferencias.filter(
    (t) => t.ugId === ug.id && t.status === 'PENDENTE_ACEITE'
  ).length;
  const pendentesReqCount = db.requisicoes.filter(
    (r) => r.ugId === ug.id && r.status === 'AGUARDANDO_ATENDIMENTO'
  ).length;

  root.innerHTML = `
    <div class="min-h-screen flex flex-col lg:flex-row">
      <!-- Sidebar -->
      <aside class="w-full lg:w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 no-print">
        <div class="p-5 border-b border-slate-800">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white">P</div>
            <div>
              <div class="font-bold text-white tracking-tight leading-none">SIGP Patrimônio</div>
              <div class="text-[11px] text-sky-400 mt-1">Release 2 • Padrão ASI</div>
            </div>
          </div>
        </div>

        <nav class="flex-1 p-3 space-y-5 overflow-y-auto text-sm">
          <div>
            <div class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Visão Geral</div>
            ${navItem('dashboard', 'Painel Executivo')}
          </div>

          <div>
            <div class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Operacional</div>
            ${navItem('entrada', 'Entrada / Tombamento')}
            ${navItem('consulta', 'Consulta do Acervo')}
          </div>

          <div>
            <div class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Movimentações</div>
            ${navItem('requisicoes', 'Requisição e Atendimento', pendentesReqCount)}
            ${navItem('transferencias', 'Transferência Interna', pendentesTrfCount)}
          </div>

          <div>
            <div class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Governança & Desfazimento</div>
            ${navItem('inventario', 'Inventário e Conciliação')}
            ${navItem('baixas', 'Baixa e Estorno')}
          </div>

          <div>
            <div class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Contábil & Auditoria</div>
            ${navItem('depreciacao', 'Depreciação Mensal')}
            ${navItem('rmb', 'Fechamento RMB')}
            ${navItem('auditoria', 'Trilha de Auditoria')}
          </div>

          <div>
            <div class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Parametrização</div>
            ${navItem('tabelas', 'Tabelas Base (UL / Contas)')}
          </div>
        </nav>

        <div class="p-4 border-t border-slate-800 bg-slate-950/50 text-xs space-y-2">
          <div class="text-slate-400 font-medium">Ambiente de Testes GitHub</div>
          <div class="flex gap-1.5">
            <button id="btn-export-json" class="flex-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 transition">Exportar JSON</button>
            <button id="btn-reset-db" class="flex-1 px-2 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-sky-300 transition">Resetar Base</button>
          </div>
        </div>
      </aside>

      <!-- Main Content -->
      <div class="flex-1 flex flex-col min-w-0">
        <!-- Topbar -->
        <header class="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 no-print">
          <div class="flex items-center gap-3">
            <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Órgão: ${escapeHtml(db.meta.orgao.sigla)}</span>
            <span class="text-slate-300">|</span>
            <select id="select-ug" class="text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:border-blue-500">
              ${db.unidadesGestoras
                .map((u) => `<option value="${u.id}" ${u.id === ug.id ? 'selected' : ''}>${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)}</option>`)
                .join('')}
            </select>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              Competência Aberta: ${formatAnoMes(ug.anoMesAberto)}
            </span>
          </div>

          <div class="flex items-center gap-4">
            <div class="text-right">
              <div class="text-sm font-semibold text-slate-800">${escapeHtml(session.nome)}</div>
              <div class="text-xs text-slate-500">${escapeHtml(session.perfilLabel)}</div>
            </div>
            <button id="btn-logout" class="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition">
              Trocar Perfil
            </button>
          </div>
        </header>

        <!-- View Container -->
        <main class="flex-1 p-6 max-w-7xl w-full mx-auto">
          ${renderCurrentView(db, ug, session)}
        </main>
      </div>
    </div>
  `;

  bindGlobalEvents();
  bindViewEvents(db, ug, session);
}

function navItem(routeKey, label, badgeCount = 0) {
  const active = state.route === routeKey;
  const cls = active
    ? 'bg-blue-600 text-white font-medium shadow-sm'
    : 'text-slate-300 hover:bg-slate-800 hover:text-white';
  const badge =
    badgeCount > 0
      ? `<span class="ml-auto px-2 py-0.5 text-[11px] font-semibold rounded-full bg-sky-500 text-slate-950">${badgeCount}</span>`
      : '';
  return `
    <button data-route="${routeKey}" class="w-full flex items-center px-3 py-2 rounded-lg transition text-left ${cls}">
      <span class="truncate">${escapeHtml(label)}</span>
      ${badge}
    </button>
  `;
}

// ==========================================
// 1. TELA DE LOGIN / SELEÇÃO DE PERFIL
// ==========================================
function renderLoginScreen() {
  const usuarios = storageService.getUsuarios();
  return `
    <div class="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div class="max-w-md w-full bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div class="bg-gradient-to-r from-slate-900 via-blue-950 to-blue-900 p-6 text-white">
          <div class="text-xs font-semibold uppercase tracking-widest text-sky-300">Ambiente de Homologação • Release 2</div>
          <h1 class="text-2xl font-bold mt-1">SIGP — Gestão Patrimonial</h1>
          <p class="text-sm text-slate-300 mt-1">Regras de negócio baseadas no padrão ASI / IN 205-88</p>
        </div>

        <form id="form-login" class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Selecione o Perfil Operacional para Teste</label>
            <select id="login-usuario-id" class="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-blue-600">
              ${usuarios
                .map(
                  (u) =>
                    `<option value="${u.id}">${escapeHtml(u.nome)} (Mat. ${escapeHtml(u.matricula)}) — ${escapeHtml(u.perfilLabel)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-900 space-y-1">
            <div class="font-semibold">Novidades prontas para teste nesta Release 2:</div>
            <p>• <strong>Requisição e Atendimento:</strong> Normal, Parcial e Pendente (gera nova requisição do saldo).<br/>
               • <strong>Inventário:</strong> Comissões, conciliação e retorno automático de extraviados.<br/>
               • <strong>Baixa e Estorno:</strong> Roteiro de etapas e reflexo direto no RMB.<br/>
               • <strong>Depreciação Mensal:</strong> Cálculo automático pela vida útil das contas.</p>
          </div>

          <button type="submit" class="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm transition shadow">
            Acessar Sistema
          </button>
        </form>
      </div>
    </div>
  `;
}

function bindLoginEvents() {
  const form = document.getElementById('form-login');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const userId = document.getElementById('login-usuario-id').value;
    const res = storageService.login(userId);
    if (res.ok) {
      render();
    } else {
      showToast(res.error, 'error');
    }
  });
}

// ==========================================
// ROTEAMENTO DE TELAS
// ==========================================
function renderCurrentView(db, ug, session) {
  switch (state.route) {
    case 'dashboard':
      return renderDashboard(ug);
    case 'entrada':
      return renderEntradaView(db, ug);
    case 'consulta':
      return renderConsultaView(db, ug);
    case 'requisicoes':
      return renderRequisicoesView(db, ug, session);
    case 'transferencias':
      return renderTransferenciasView(db, ug);
    case 'inventario':
      return renderInventarioView(db, ug);
    case 'baixas':
      return renderBaixasView(db, ug);
    case 'depreciacao':
      return renderDepreciacaoView(db, ug);
    case 'rmb':
      return renderRMBView(ug);
    case 'auditoria':
      return renderAuditoriaView(db);
    case 'tabelas':
      return renderTabelasView(db, ug);
    default:
      return renderDashboard(ug);
  }
}

// ==========================================
// 2. DASHBOARD EXECUTIVO
// ==========================================
function renderDashboard(ug) {
  const stats = storageService.getDashboardStats(ug.id);
  const maxValor = Math.max(...stats.porConta.map((c) => c.valor), 1);

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Painel Executivo Patrimonial</h2>
          <p class="text-sm text-slate-500">Posição consolidada da ${escapeHtml(ug.nome)} na competência ${formatAnoMes(ug.anoMesAberto)}</p>
        </div>
        <div class="flex gap-2">
          <button data-route="requisicoes" class="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium rounded-lg transition">
            Atender Requisições (${stats.requisicoesPendentes})
          </button>
          <button data-route="entrada" class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg shadow-sm transition">
            + Novo Tombamento
          </button>
        </div>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Valor Bruto do Acervo</div>
          <div class="text-2xl font-bold text-slate-900 mt-1">${formatCurrency(stats.valorTotalAcervo)}</div>
          <div class="text-xs text-blue-600 mt-1 font-medium">Líquido Contábil: ${formatCurrency(stats.valorLiquidoContabil)}</div>
        </div>

        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Bens em Uso / Disponíveis</div>
          <div class="text-2xl font-bold text-slate-900 mt-1">${stats.bensEmUso} <span class="text-sm font-normal text-slate-400">/ ${stats.bensDisponiveis} disp.</span></div>
          <div class="text-xs text-slate-500 mt-1">${stats.totalBensAtivos} bens ativos na U.G.</div>
        </div>

        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Requisições Pendentes</div>
          <div class="text-2xl font-bold text-blue-700 mt-1">${stats.requisicoesPendentes}</div>
          <div class="text-xs text-slate-500 mt-1">Aguardando atendimento do patrimônio</div>
        </div>

        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Aceites Eletrônicos</div>
          <div class="text-2xl font-bold text-blue-700 mt-1">${stats.transferenciasPendentes}</div>
          <div class="text-xs text-slate-500 mt-1">Termos aguardando assinatura</div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div class="mb-6">
            <h3 class="font-semibold text-slate-900">Distribuição Patrimonial por Conta Contábil</h3>
            <p class="text-xs text-slate-500">Valores acumulados ativos por natureza contábil</p>
          </div>

          <div class="h-60 flex items-end justify-around gap-4 pt-6 pb-2 px-2 border-b border-slate-200">
            ${stats.porConta
              .map((c) => {
                const pct = Math.max(Math.round((c.valor / maxValor) * 100), 6);
                return `
                  <div class="flex-1 flex flex-col items-center h-full justify-end">
                    <div class="text-xs font-semibold text-slate-700 mb-1.5 text-center">${formatCurrency(c.valor)}</div>
                    <div class="w-full max-w-[64px] bar-gradient transition-all duration-300" style="height: ${pct}%"></div>
                  </div>
                `;
              })
              .join('')}
          </div>
          <div class="flex justify-around gap-4 pt-3 px-2">
            ${stats.porConta
              .map(
                (c) => `
                <div class="flex-1 text-center">
                  <div class="text-[11px] font-semibold text-slate-700 leading-tight">${escapeHtml(c.nome)}</div>
                  <div class="text-[10px] text-slate-400 mt-0.5">${c.quantidade} un.</div>
                </div>
              `
              )
              .join('')}
          </div>
        </div>

        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-semibold text-slate-900">Últimos Registros de Auditoria</h3>
            <button data-route="auditoria" class="text-xs font-medium text-blue-600 hover:underline">Ver tudo</button>
          </div>
          <div class="space-y-3 flex-1 overflow-y-auto">
            ${stats.ultimosLogs
              .map(
                (log) => `
                <div class="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                  <div class="flex items-center justify-between font-semibold text-slate-800">
                    <span>${escapeHtml(log.acao)}</span>
                    <span class="text-[11px] font-normal text-slate-400">${formatDateTime(log.dataHora)}</span>
                  </div>
                  <p class="text-slate-600 mt-1">${escapeHtml(log.detalhes)}</p>
                  <div class="text-[11px] text-blue-700 mt-1 font-medium">Operador: ${escapeHtml(log.usuario)}</div>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 3. ENTRADA / TOMBAMENTO DE BENS
// ==========================================
function renderEntradaView(db, ug) {
  const matSelecionado =
    db.catalogoMateriais.find((m) => m.codigo === state.entradaMaterialCodigo) || db.catalogoMateriais[0];
  const somaItens = state.entradaItens.reduce((acc, it) => acc + (Number(it.valorUnitario) || 0), 0);

  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Entrada e Tombamento de Bens Permanentes</h2>
        <p class="text-sm text-slate-500">Incorporação patrimonial com conferência documental e geração sequencial de plaquetas</p>
      </div>

      <form id="form-entrada-bens" class="space-y-6">
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
            1. Dados Gerais e Documento Hábil
          </h3>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Tipo de Bem *</label>
              <select id="ent-tipo-bem" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="PROPRIO_CONTABILIZADO">Próprio Contabilizado</option>
                <option value="PROPRIO_CONTROLADO">Próprio Controlado</option>
                <option value="DE_TERCEIROS">De Terceiros</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Tipo de Aquisição *</label>
              <select id="ent-tipo-aquisicao" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="COMPRA">Compra (Orçamentária)</option>
                <option value="DOACAO">Doação (Extra-Orçamentária)</option>
                <option value="CESSAO">Cessão</option>
                <option value="PERMUTA">Permuta</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">U.L. de Recebimento / Destino *</label>
              <select id="ent-ul-id" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                ${db.unidadesLocalizacao
                  .filter((u) => u.ugId === ug.id && !u.bloqueado)
                  .map((u) => `<option value="${u.id}">${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)}</option>`)
                  .join('')}
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nº Nota Fiscal / Termo *</label>
              <input id="ent-num-doc" type="text" required placeholder="Ex: NF-50210" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nota de Empenho</label>
              <input id="ent-empenho" type="text" placeholder="Ex: 2026NE000715" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Valor Total da NF / Documento (R$) *</label>
              <input id="ent-valor-doc" type="number" step="0.01" min="0.01" required placeholder="0,00" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Data de Aquisição *</label>
              <input id="ent-data-aquisicao" type="date" required value="2026-12-09" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Data de Contabilização (Mês Aberto) *</label>
              <input id="ent-data-contab" type="date" required value="2026-12-09" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Fornecedor / Entidade *</label>
              <select id="ent-fornecedor" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                ${db.fornecedores
                  .map((f) => `<option value="${escapeHtml(f.razaoSocial)}">${escapeHtml(f.razaoSocial)} (${escapeHtml(f.cnpj)})</option>`)
                  .join('')}
              </select>
            </div>
          </div>
        </div>

        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800">
              2. Material do Catálogo e Tombamento Individual
            </h3>
            <button type="button" id="btn-add-item-bem" class="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition">
              + Adicionar Unidade ao Lote
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div class="md:col-span-2">
              <label class="block text-xs font-semibold text-slate-700 mb-1">Material (Catálogo Federal Supply) *</label>
              <select id="ent-material-codigo" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
                ${db.catalogoMateriais
                  .map(
                    (m) =>
                      `<option value="${m.codigo}" ${m.codigo === matSelecionado.codigo ? 'selected' : ''}>${escapeHtml(m.codigo)} — ${escapeHtml(m.nome)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Conta Contábil Vinculada</label>
              <input type="text" disabled value="${escapeHtml(matSelecionado.contaContabil)} (${matSelecionado.emplaquetavel ? 'Emplaquetável' : 'Não Emplaquetável'})" class="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-600" />
            </div>
          </div>

          <div class="space-y-3" id="entrada-itens-container">
            ${state.entradaItens
              .map(
                (item, idx) => `
              <div class="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-700">Unidade #${idx + 1}</span>
                  ${
                    state.entradaItens.length > 1
                      ? `<button type="button" data-remove-item="${idx}" class="text-xs text-slate-500 hover:text-slate-900 underline">Remover</button>`
                      : ''
                  }
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nº Patrimonial *</label>
                    <input type="text" data-field="numeroPatrimonial" data-idx="${idx}" value="${escapeHtml(item.numeroPatrimonial)}" required class="w-full border border-slate-300 rounded px-2.5 py-1.5 text-sm font-mono font-semibold text-blue-800" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Nº Patrimonial Antigo</label>
                    <input type="text" data-field="numeroAntigo" data-idx="${idx}" value="${escapeHtml(item.numeroAntigo)}" placeholder="Opcional" class="w-full border border-slate-300 rounded px-2.5 py-1.5 text-sm font-mono" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Valor Unitário (R$) *</label>
                    <input type="number" step="0.01" min="0.01" data-field="valorUnitario" data-idx="${idx}" value="${escapeHtml(item.valorUnitario)}" required placeholder="0,00" class="w-full border border-slate-300 rounded px-2.5 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 mb-1">Situação Física</label>
                    <select data-field="situacaoFisica" data-idx="${idx}" class="w-full border border-slate-300 rounded px-2.5 py-1.5 text-sm">
                      <option value="BOM" ${item.situacaoFisica === 'BOM' ? 'selected' : ''}>Bom</option>
                      <option value="OCIOSO" ${item.situacaoFisica === 'OCIOSO' ? 'selected' : ''}>Ocioso</option>
                      <option value="RECUPERAVEL" ${item.situacaoFisica === 'RECUPERAVEL' ? 'selected' : ''}>Recuperável</option>
                    </select>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label class="block text-[11px] font-medium text-slate-500 mb-1">Marca</label>
                    <input type="text" data-carac="Marca" data-idx="${idx}" value="${escapeHtml(item.caracteristicas?.Marca || '')}" placeholder="Ex: Dell, HP, Flexform" class="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-500 mb-1">Modelo</label>
                    <input type="text" data-carac="Modelo" data-idx="${idx}" value="${escapeHtml(item.caracteristicas?.Modelo || '')}" placeholder="Ex: Latitude 5450" class="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-500 mb-1">Número de Série</label>
                    <input type="text" data-carac="Número de Série" data-idx="${idx}" value="${escapeHtml(item.caracteristicas?.['Número de Série'] || '')}" placeholder="Ex: SN-99281" class="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs" />
                  </div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
            <div class="text-sm">
              <span class="text-slate-500">Soma das Unidades Lançadas:</span>
              <strong id="lbl-soma-itens" class="text-slate-900 ml-1">${formatCurrency(somaItens)}</strong>
            </div>
            <button type="submit" class="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm shadow transition">
              Confirmar Tombamento e Incorporar ao Acervo
            </button>
          </div>
        </div>
      </form>
    </div>
  `;
}

// ==========================================
// 4. CONSULTA DO ACERVO E FICHA DO BEM
// ==========================================
function renderConsultaView(db, ug) {
  const { texto, status, ulId } = state.filtrosConsulta;
  const termo = texto.trim().toLowerCase();

  const bensFiltrados = db.bens.filter((b) => {
    if (b.ugId !== ug.id) return false;
    if (status !== 'TODOS' && b.status !== status) return false;
    if (ulId !== 'TODAS' && b.ulId !== ulId) return false;
    if (termo) {
      const alvo = `${b.numeroPatrimonial} ${b.numeroAntigo} ${b.materialNome} ${b.detentor} ${b.notaFiscal}`.toLowerCase();
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });

  const ulMap = Object.fromEntries(db.unidadesLocalizacao.map((u) => [u.id, u]));

  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Consulta Analítica do Acervo</h2>
        <p class="text-sm text-slate-500">Pesquisa por tombamento, localização, detentor e emissão de Termo de Responsabilidade</p>
      </div>

      <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3">
        <div class="md:col-span-2">
          <label class="block text-xs font-semibold text-slate-600 mb-1">Busca Rápida (Plaqueta, Material, Detentor, NF)</label>
          <input id="filtro-texto" type="text" value="${escapeHtml(texto)}" placeholder="Digite nº patrimonial, nome do bem ou responsável..." class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-600 mb-1">Status Operacional</label>
          <select id="filtro-status" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
            <option value="TODOS" ${status === 'TODOS' ? 'selected' : ''}>Todos os Status</option>
            <option value="UTILIZADO" ${status === 'UTILIZADO' ? 'selected' : ''}>Utilizado</option>
            <option value="DISPONIVEL" ${status === 'DISPONIVEL' ? 'selected' : ''}>Disponível</option>
            <option value="SAIDA_TEMPORARIA" ${status === 'SAIDA_TEMPORARIA' ? 'selected' : ''}>Saída Temporária</option>
            <option value="EXTRAVIADO" ${status === 'EXTRAVIADO' ? 'selected' : ''}>Extraviado</option>
            <option value="INDISPONIVEL" ${status === 'INDISPONIVEL' ? 'selected' : ''}>Indisponível</option>
            <option value="BAIXADO" ${status === 'BAIXADO' ? 'selected' : ''}>Baixado</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-600 mb-1">Unidade de Localização (U.L.)</label>
          <select id="filtro-ul" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
            <option value="TODAS">Todas as Localizações</option>
            ${db.unidadesLocalizacao
              .filter((u) => u.ugId === ug.id)
              .map((u) => `<option value="${u.id}" ${ulId === u.id ? 'selected' : ''}>${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)}</option>`)
              .join('')}
          </select>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-600">${bensFiltrados.length} bem(ns) encontrado(s)</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 bg-slate-50/50">
                <th class="py-3 px-4">Patrimônio</th>
                <th class="py-3 px-4">Material / Descrição</th>
                <th class="py-3 px-4">Localização (U.L.)</th>
                <th class="py-3 px-4">Detentor</th>
                <th class="py-3 px-4">Status</th>
                <th class="py-3 px-4 text-right">Valor Aquisição</th>
                <th class="py-3 px-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${
                bensFiltrados.length === 0
                  ? `<tr><td colspan="7" class="py-8 text-center text-slate-400 text-sm">Nenhum bem encontrado com os filtros aplicados.</td></tr>`
                  : bensFiltrados
                      .map((b) => {
                        const ul = ulMap[b.ulId];
                        return `
                          <tr class="hover:bg-slate-50/80 transition">
                            <td class="py-3 px-4 font-mono font-bold text-blue-800">
                              ${escapeHtml(b.numeroPatrimonial)}
                              ${b.numeroAntigo ? `<div class="text-[10px] font-normal text-slate-400">Ant: ${escapeHtml(b.numeroAntigo)}</div>` : ''}
                            </td>
                            <td class="py-3 px-4">
                              <div class="font-medium text-slate-900">${escapeHtml(b.materialNome)}</div>
                              <div class="text-xs text-slate-500">Conta: ${escapeHtml(b.contaContabil)} • ${escapeHtml(b.notaFiscal)}</div>
                            </td>
                            <td class="py-3 px-4 text-xs text-slate-700">${ul ? escapeHtml(ul.nome) : '-'}</td>
                            <td class="py-3 px-4 text-xs font-medium text-slate-800">${escapeHtml(b.detentor)}</td>
                            <td class="py-3 px-4">${getStatusBadge(b.status)}</td>
                            <td class="py-3 px-4 text-right font-medium text-slate-800">${formatCurrency(b.valorAquisicao)}</td>
                            <td class="py-3 px-4 text-center">
                              <button data-ver-bem="${b.id}" class="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-md text-xs font-semibold transition">
                                Dossiê / Termo
                              </button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 5. REQUISIÇÃO DE MATERIAL PERMANENTE E ATENDIMENTO
// ==========================================
function renderRequisicoesView(db, ug, session) {
  const ulMap = Object.fromEntries(db.unidadesLocalizacao.map((u) => [u.id, u]));
  const reqsUG = db.requisicoes.filter((r) => r.ugId === ug.id);
  const reqAtiva = reqsUG.find((r) => r.id === state.reqSelecionadaId) || reqsUG.find((r) => r.status === 'AGUARDANDO_ATENDIMENTO') || null;

  const bensDisponiveisParaReq = reqAtiva
    ? db.bens.filter((b) => b.ugId === ug.id && b.status === 'DISPONIVEL' && b.materialCodigo === reqAtiva.materialCodigo)
    : [];

  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Requisição e Atendimento de Material Permanente</h2>
        <p class="text-sm text-slate-500">Solicitação pelas U.L.s e atendimento Normal, Parcial, Pendente (gera nova requisição) ou Cancelado</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Nova Requisição -->
        <form id="form-nova-requisicao" class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
            1. Cadastrar Nova Requisição
          </h3>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">U.L. Requisitante *</label>
            <select id="req-ul-id" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              ${db.unidadesLocalizacao
                .filter((u) => u.ugId === ug.id && !u.bloqueado)
                .map((u) => `<option value="${u.id}">${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)}</option>`)
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Material Permanente *</label>
            <select id="req-mat-codigo" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              ${db.catalogoMateriais
                .map((m) => `<option value="${m.codigo}">${escapeHtml(m.codigo)} — ${escapeHtml(m.nome)}</option>`)
                .join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Quantidade *</label>
              <input id="req-qtd" type="number" min="1" value="1" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Data *</label>
              <input id="req-data" type="date" value="2026-12-09" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Solicitante</label>
            <input id="req-solicitante" type="text" value="${escapeHtml(session.nome)}" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Justificativa / Observação</label>
            <input id="req-obs" type="text" placeholder="Ex: Necessidade para novo servidor" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          <button type="submit" class="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm shadow transition">
            Enviar Requisição
          </button>
        </form>

        <!-- Fila e Atendimento -->
        <div class="lg:col-span-2 space-y-6">
          <!-- Painel de Atendimento da Requisição Selecionada -->
          ${
            reqAtiva && reqAtiva.status === 'AGUARDANDO_ATENDIMENTO'
              ? `
              <form id="form-atender-requisicao" class="bg-white p-6 rounded-xl border-2 border-blue-200 shadow-sm space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span class="text-xs font-bold uppercase tracking-wider text-blue-700">2. Atendimento de Requisição</span>
                    <h3 class="text-base font-bold text-slate-900">${escapeHtml(reqAtiva.numero)} — ${escapeHtml(reqAtiva.materialNome)}</h3>
                  </div>
                  <span class="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                    Qtd. Solicitada: ${reqAtiva.quantidadeSolicitada} un.
                  </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Tipo de Atendimento *</label>
                    <select id="atd-tipo" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium">
                      <option value="NORMAL">Normal (Atendimento Integral)</option>
                      <option value="PARCIAL">Parcial (Encerra sem nova req.)</option>
                      <option value="PENDENTE">Pendente (Gera req. do saldo)</option>
                      <option value="CANCELADA">Cancelada (Recusar pedido)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Data Atendimento *</label>
                    <input id="atd-data" type="date" value="2026-12-09" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 mb-1">Exige Assinatura na Transf.?</label>
                    <select id="atd-assinatura" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                      <option value="SIM">Sim (Transferência Agendada)</option>
                      <option value="NAO">Não (Transferência Direta)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1.5">
                    Vincular Números Patrimoniais Disponíveis (${bensDisponiveisParaReq.length} em estoque para este material):
                  </label>
                  ${
                    bensDisponiveisParaReq.length === 0
                      ? `<div class="p-3 rounded-lg bg-slate-100 text-xs text-slate-600">Nenhum bem com status DISPONÍVEL para este material no momento. Você pode tombar novas unidades na tela de Entrada ou cancelar a requisição.</div>`
                      : `
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 border border-slate-200 rounded-lg bg-slate-50">
                        ${bensDisponiveisParaReq
                          .map(
                            (b) => `
                            <label class="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 text-xs cursor-pointer hover:border-blue-400">
                              <input type="checkbox" name="atd-patrimonio" value="${escapeHtml(b.numeroPatrimonial)}" class="rounded text-blue-600" />
                              <span class="font-mono font-bold text-blue-800">${escapeHtml(b.numeroPatrimonial)}</span>
                              <span class="text-slate-500 truncate">(${formatCurrency(b.valorAquisicao)})</span>
                            </label>
                          `
                          )
                          .join('')}
                      </div>
                    `
                  }
                </div>

                <div class="flex justify-end">
                  <button type="submit" class="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg shadow transition">
                    Confirmar Atendimento e Gerar Transferência
                  </button>
                </div>
              </form>
            `
              : ''
          }

          <!-- Lista de Requisições -->
          <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
              Histórico de Requisições (${reqsUG.length})
            </div>
            <div class="divide-y divide-slate-100">
              ${reqsUG
                .map((r) => {
                  const ul = ulMap[r.ulSolicitanteId];
                  const isPendente = r.status === 'AGUARDANDO_ATENDIMENTO';
                  const badgeCls = isPendente
                    ? 'bg-sky-100 text-blue-900 border-sky-300'
                    : r.status === 'CANCELADA'
                    ? 'bg-slate-100 text-slate-600 border-slate-300'
                    : 'bg-blue-50 text-blue-700 border-blue-200';
                  return `
                    <div class="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div class="space-y-1">
                        <div class="flex items-center gap-2">
                          <span class="font-mono font-bold text-sm text-slate-900">${escapeHtml(r.numero)}</span>
                          <span class="px-2.5 py-0.5 rounded-full font-semibold border ${badgeCls}">${escapeHtml(r.status)}</span>
                          ${r.requisicaoOrigemNumero ? `<span class="text-[11px] text-blue-700 font-medium">(Saldo de ${escapeHtml(r.requisicaoOrigemNumero)})</span>` : ''}
                        </div>
                        <div class="text-slate-700 font-medium">${escapeHtml(r.materialNome)} — Solicitado: <strong>${r.quantidadeSolicitada}</strong> | Atendido: <strong>${r.quantidadeAtendida}</strong></div>
                        <div class="text-slate-500">Setor: ${ul ? escapeHtml(ul.nome) : '-'} • Solicitante: ${escapeHtml(r.solicitante)} (${formatDate(r.dataSolicitacao)})</div>
                        ${r.transferenciaGeradaTermo ? `<div class="text-blue-700 font-medium">Transferência Gerada: #${escapeHtml(r.transferenciaGeradaTermo)} (${escapeHtml(r.patrimoniosVinculados.join(', '))})</div>` : ''}
                      </div>
                      ${
                        isPendente
                          ? `<button data-selecionar-req="${r.id}" class="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg transition">Atender</button>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 6. TRANSFERÊNCIA INTERNA E ACEITE ELETRÔNICO
// ==========================================
function renderTransferenciasView(db, ug) {
  const ulMap = Object.fromEntries(db.unidadesLocalizacao.map((u) => [u.id, u]));
  const bensMovimentaveis = db.bens.filter(
    (b) => b.ugId === ug.id && ['DISPONIVEL', 'UTILIZADO'].includes(b.status)
  );
  const transferenciasUG = db.transferencias.filter((t) => t.ugId === ug.id);

  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Transferência Interna de Bens</h2>
        <p class="text-sm text-slate-500">Movimentação permanente ou temporária com fluxo Direto ou Agendado (Assinatura Eletrônica)</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form id="form-transferencia" class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
            Nova Guia de Transferência
          </h3>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Bem Patrimonial *</label>
            <select id="trf-patrimonio" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              ${bensMovimentaveis
                .map((b) => {
                  const ul = ulMap[b.ulId];
                  return `<option value="${escapeHtml(b.numeroPatrimonial)}">${escapeHtml(b.numeroPatrimonial)} — ${escapeHtml(b.materialNome)} (Atual: ${ul ? escapeHtml(ul.codigo) : ''})</option>`;
                })
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">U.L. de Destino *</label>
            <select id="trf-ul-destino" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              ${db.unidadesLocalizacao
                .filter((u) => u.ugId === ug.id && !u.bloqueado)
                .map((u) => `<option value="${u.id}">${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)} (Resp: ${escapeHtml(u.responsavel)})</option>`)
                .join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Modalidade *</label>
              <select id="trf-modalidade" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                <option value="PERMANENTE">Permanente</option>
                <option value="TEMPORARIA">Temporária</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Data *</label>
              <input id="trf-data" type="date" required value="2026-12-09" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>

          <div id="box-previsao-retorno" class="hidden">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Previsão de Retorno (Saída Temporária) *</label>
            <input id="trf-previsao" type="date" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Exige Assinatura Eletrônica do Receptor? *</label>
            <select id="trf-assinatura" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              <option value="SIM">Sim — Transferência Agendada (Aguarda Aceite)</option>
              <option value="NAO">Não — Transferência Direta (Efetiva na Hora)</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Objetivo / Justificativa</label>
            <input id="trf-objetivo" type="text" placeholder="Ex: Atendimento de demanda interna" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          <button type="submit" class="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm shadow transition">
            Registrar Transferência
          </button>
        </form>

        <div class="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 class="font-semibold text-slate-900">Termos de Transferência Registrados</h3>
            <span class="text-xs text-slate-500">Após aceite eletrônico, o termo torna-se imutável</span>
          </div>

          <div class="divide-y divide-slate-100">
            ${transferenciasUG
              .map((t) => {
                const orig = ulMap[t.ulOrigemId];
                const dest = ulMap[t.ulDestinoId];
                const pendente = t.status === 'PENDENTE_ACEITE';
                const statusBadge =
                  t.status === 'EFETIVADA'
                    ? '<span class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">Efetivada</span>'
                    : t.status === 'PENDENTE_ACEITE'
                    ? '<span class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-blue-900 border border-sky-300">Aguardando Assinatura</span>'
                    : '<span class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-300">Recusada</span>';

                return `
                  <div class="p-5 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span class="font-mono font-bold text-sm text-slate-900">Termo #${escapeHtml(t.numeroTermo)}</span>
                        <span class="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">${escapeHtml(t.modalidade)} • ${escapeHtml(t.fluxo)}</span>
                      </div>
                      ${statusBadge}
                    </div>

                    <div class="text-xs text-slate-600 grid grid-cols-1 sm:grid-cols-2 gap-1">
                      <div><strong>Origem:</strong> ${orig ? escapeHtml(orig.nome) : '-'}</div>
                      <div><strong>Destino:</strong> ${dest ? escapeHtml(dest.nome) : '-'}</div>
                      <div><strong>Bens:</strong> <span class="font-mono font-semibold text-blue-800">${escapeHtml(t.itens.join(', '))}</span></div>
                      <div><strong>Data:</strong> ${formatDate(t.dataTransferencia)} • <strong>Receptor:</strong> ${escapeHtml(t.novoDetentor)}</div>
                    </div>

                    ${t.objetivo ? `<div class="text-xs text-slate-500">Objetivo: ${escapeHtml(t.objetivo)}</div>` : ''}
                    ${t.motivoRecusa ? `<div class="text-xs text-slate-700 bg-slate-100 p-2 rounded">Motivo da recusa: ${escapeHtml(t.motivoRecusa)}</div>` : ''}

                    ${
                      pendente
                        ? `
                        <div class="pt-2 flex flex-wrap gap-2">
                          <button data-aceitar-trf="${t.id}" class="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition">
                            Assinar e Receber Bens
                          </button>
                          <button data-recusar-trf="${t.id}" class="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition">
                            Recusar Transferência
                          </button>
                        </div>
                      `
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 7. INVENTÁRIO FÍSICO E CONCILIAÇÃO
// ==========================================
function renderInventarioView(db, ug) {
  const ulMap = Object.fromEntries(db.unidadesLocalizacao.map((u) => [u.id, u]));
  const comissoesUG = db.comissoesInventario.filter((c) => c.ugId === ug.id);
  const inventariosUG = db.inventarios.filter((i) => i.ugId === ug.id);
  const invAtivo = inventariosUG.find((i) => i.id === state.invSelecionadoId) || inventariosUG[0] || null;

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Inventário Físico e Conciliação</h2>
          <p class="text-sm text-slate-500">Formação de comissões, importação de coleta e regularização de extraviados</p>
        </div>
        <div class="flex gap-2 bg-white p-1 rounded-lg border border-slate-200 text-xs font-semibold">
          <button data-inv-tab="coleta" class="px-3 py-1.5 rounded-md transition ${state.invSubTab === 'coleta' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'}">
            Coleta e Crítica
          </button>
          <button data-inv-tab="comissoes" class="px-3 py-1.5 rounded-md transition ${state.invSubTab === 'comissoes' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'}">
            Comissões (${comissoesUG.length})
          </button>
        </div>
      </div>

      ${
        state.invSubTab === 'comissoes'
          ? `
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form id="form-nova-comissao" class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
                Formar Comissão de Inventário
              </h3>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Nome da Comissão *</label>
                <input id="com-nome" type="text" required placeholder="Ex: Comissão Especial de Inventário" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Nº Processo *</label>
                  <input id="com-processo" type="text" required placeholder="2026.00810-1" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Portaria</label>
                  <input id="com-portaria" type="text" placeholder="Portaria nº 188/2026" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Data de Formação *</label>
                <input id="com-data" type="date" value="2026-12-09" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Presidente da Comissão *</label>
                <input id="com-presidente" type="text" required placeholder="Nome completo do presidente" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Demais Integrantes (separados por vírgula)</label>
                <input id="com-membros" type="text" placeholder="Ex: Alexandre Lima, Davi Salles" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <button type="submit" class="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm shadow transition">
                Registrar Comissão
              </button>
            </form>

            <div class="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
                Comissões Instituídas na U.G.
              </div>
              <div class="divide-y divide-slate-100">
                ${comissoesUG
                  .map(
                    (c) => `
                    <div class="p-4 flex flex-wrap items-start justify-between gap-3 text-xs">
                      <div class="space-y-1">
                        <div class="font-bold text-sm text-slate-900">${escapeHtml(c.codigo)} — ${escapeHtml(c.nome)}</div>
                        <div class="text-slate-600">Processo: <strong>${escapeHtml(c.processo)}</strong> • Portaria: ${escapeHtml(c.portaria || '-')} • Formação: ${formatDate(c.dataFormacao)}</div>
                        <div class="flex flex-wrap gap-1.5 pt-1">
                          ${c.integrantes
                            .map(
                              (m) => `
                              <span class="px-2 py-0.5 rounded ${m.presidente ? 'bg-blue-50 text-blue-800 border border-blue-200 font-semibold' : 'bg-slate-100 text-slate-700'}">
                                ${escapeHtml(m.nome)}${m.presidente ? ' (Presidente)' : ''}
                              </span>
                            `
                            )
                            .join('')}
                        </div>
                      </div>
                      <button data-excluir-com="${c.id}" class="px-2.5 py-1 border border-slate-300 hover:bg-slate-50 rounded text-slate-600 font-medium">
                        Excluir
                      </button>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>
          </div>
        `
          : `
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <!-- Formulário de Coleta / Importação -->
            <form id="form-inventario-coleta" class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
                Importar Coleta / Levantamento
              </h3>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">U.L. Vistoriada *</label>
                <select id="inv-ul-id" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  ${db.unidadesLocalizacao
                    .filter((u) => u.ugId === ug.id)
                    .map((u) => `<option value="${u.id}" ${u.id === 'ul-2' ? 'selected' : ''}>${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)}</option>`)
                    .join('')}
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Objetivo do Levantamento *</label>
                <select id="inv-objetivo" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  <option value="INVENTARIO_GERAL">Inventário Geral</option>
                  <option value="CONFERENCIA">Conferência Gerencial</option>
                  <option value="PASSAGEM_CARGA">Passagem de Carga</option>
                  <option value="LEVANTAMENTO">Levantamento Avulso</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Comissão Responsável</label>
                <select id="inv-comissao-id" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
                  <option value="">Sem comissão (apenas conferência)</option>
                  ${comissoesUG
                    .map((c) => `<option value="${c.id}" selected>${escapeHtml(c.codigo)} — ${escapeHtml(c.nome)}</option>`)
                    .join('')}
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Data do Levantamento *</label>
                <input id="inv-data" type="date" value="2026-12-09" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
              </div>

              <div>
                <div class="flex items-center justify-between mb-1">
                  <label class="block text-xs font-semibold text-slate-700">Plaquetas Lidas no Coletor *</label>
                  <button type="button" id="btn-simular-coletor" class="text-[11px] font-semibold text-blue-600 hover:underline">
                    Simular Leitura da U.L.
                  </button>
                </div>
                <textarea id="inv-plaquetas" rows="5" required placeholder="Digite ou cole um número patrimonial por linha. Ex:&#10;001001&#10;001005&#10;009999" class="w-full border border-slate-300 rounded-lg p-2.5 text-xs font-mono"></textarea>
                <p class="text-[11px] text-slate-400 mt-1">Dica: inclua <strong>001005</strong> (extraviado) ou um código inexistente para testar a crítica.</p>
              </div>

              <button type="submit" class="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm shadow transition">
                Processar Conciliação
              </button>
            </form>

            <!-- Resultado da Crítica de Inventário -->
            <div class="lg:col-span-2 space-y-4">
              ${
                !invAtivo
                  ? `
                  <div class="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
                    Nenhum levantamento processado ainda. Use o formulário ao lado (ou clique em <strong>Simular Leitura da U.L.</strong>) para rodar a primeira conciliação.
                  </div>
                `
                  : `
                  <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <span class="text-xs font-bold uppercase tracking-wider text-blue-800">Crítica do Levantamento #${escapeHtml(invAtivo.numeroLevantamento)}</span>
                        <h3 class="text-base font-bold text-slate-900">${ulMap[invAtivo.ulId] ? escapeHtml(ulMap[invAtivo.ulId].nome) : '-'}</h3>
                        <p class="text-xs text-slate-500">Data: ${formatDate(invAtivo.dataLevantamento)} • Inventariante: ${escapeHtml(invAtivo.inventariante)}</p>
                      </div>
                      ${
                        inventariosUG.length > 1
                          ? `
                          <select id="select-inv-historico" class="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs">
                            ${inventariosUG
                              .map((i) => `<option value="${i.id}" ${i.id === invAtivo.id ? 'selected' : ''}>Levantamento #${escapeHtml(i.numeroLevantamento)}</option>`)
                              .join('')}
                          </select>
                        `
                          : ''
                      }
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div class="p-3 rounded-lg bg-blue-50 border border-blue-100">
                        <div class="text-lg font-bold text-blue-800">${invAtivo.conformes.length}</div>
                        <div class="text-[11px] font-medium text-blue-900">Conformes na U.L.</div>
                      </div>
                      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <div class="text-lg font-bold text-slate-800">${invAtivo.divergentesLocal.length}</div>
                        <div class="text-[11px] font-medium text-slate-600">De Outra U.L.</div>
                      </div>
                      <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <div class="text-lg font-bold text-slate-800">${invAtivo.naoLocalizados.length}</div>
                        <div class="text-[11px] font-medium text-slate-600">Não Localizados</div>
                      </div>
                      <div class="p-3 rounded-lg bg-sky-50 border border-sky-200">
                        <div class="text-lg font-bold text-blue-900">${invAtivo.naoCadastrados.length}</div>
                        <div class="text-[11px] font-medium text-blue-900">Sem Cadastro</div>
                      </div>
                    </div>

                    ${
                      invAtivo.extraviadosEncontrados.length > 0
                        ? `
                        <div class="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="text-xs font-bold text-blue-900">
                              Bens com status EXTRAVIADO localizados na coleta (${invAtivo.extraviadosEncontrados.length}):
                            </div>
                            ${
                              invAtivo.extraviadosEncontrados.some((e) => !e.regularizado)
                                ? `<button id="btn-regularizar-extraviados" data-inv-id="${invAtivo.id}" class="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg shadow-sm">
                                    Retornar para UTILIZADO (Levantamento)
                                  </button>`
                                : `<span class="text-xs font-semibold text-blue-700">✓ Regularizados</span>`
                            }
                          </div>
                          <div class="text-xs text-blue-800">
                            ${invAtivo.extraviadosEncontrados.map((e) => `${escapeHtml(e.numeroPatrimonial)} — ${escapeHtml(e.materialNome)}`).join(' | ')}
                          </div>
                        </div>
                      `
                        : ''
                    }

                    ${
                      invAtivo.naoLocalizados.length > 0
                        ? `
                        <div class="space-y-1.5">
                          <div class="text-xs font-bold text-slate-700">Bens da U.L. Não Bipados (Faltantes):</div>
                          <div class="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                            ${invAtivo.naoLocalizados
                              .map(
                                (f) => `
                                <div class="p-2.5 flex justify-between">
                                  <span><strong class="font-mono text-blue-800">${escapeHtml(f.numeroPatrimonial)}</strong> — ${escapeHtml(f.materialNome)}</span>
                                  <span class="text-slate-500">Detentor: ${escapeHtml(f.detentor)}</span>
                                </div>
                              `
                              )
                              .join('')}
                          </div>
                        </div>
                      `
                        : ''
                    }

                    ${
                      invAtivo.naoCadastrados.length > 0
                        ? `
                        <div class="text-xs p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <strong>Plaquetas levantadas sem cadastro no sistema:</strong>
                          <span class="font-mono text-blue-800 ml-1">${escapeHtml(invAtivo.naoCadastrados.join(', '))}</span>
                        </div>
                      `
                        : ''
                    }
                  </div>
                `
              }
            </div>
          </div>
        `
      }
    </div>
  `;
}

// ==========================================
// 8. BAIXA PATRIMONIAL E ESTORNO
// ==========================================
function renderBaixasView(db, ug) {
  const bensBaixaveis = db.bens.filter((b) => b.ugId === ug.id && b.status !== 'BAIXADO');
  const baixasUG = db.baixas.filter((b) => b.ugId === ug.id);

  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Baixa Patrimonial, Tramitação e Estorno</h2>
        <p class="text-sm text-slate-500">Desfazimento de bens com roteiro padrão por etapas e reversão contábil no mês aberto</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form id="form-nova-baixa" class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3.5">
          <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
            Cadastrar Processo de Baixa
          </h3>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Tipo de Bem *</label>
            <select id="bx-tipo-bem" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              <option value="PROPRIO_CONTABILIZADO">Próprio Contabilizado</option>
              <option value="PROPRIO_CONTROLADO">Próprio Controlado</option>
              <option value="DE_TERCEIROS">De Terceiros</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Modalidade de Baixa *</label>
            <select id="bx-tipo-baixa" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              <option value="DOACAO">Doação</option>
              <option value="INUTILIZACAO">Inutilização / Abandono</option>
              <option value="ALIENACAO_VENDA">Alienação / Leilão</option>
              <option value="FURTO_ROUBO">Furto / Roubo / Extravio</option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Situação *</label>
              <select id="bx-situacao" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-medium">
                <option value="EM_ANDAMENTO">Em Andamento</option>
                <option value="AUTORIZADA">Autorizada (Baixar Já)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Data *</label>
              <input id="bx-data" type="date" value="2026-12-09" required class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Órgão / Entidade Destino</label>
            <select id="bx-destino" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              <option value="">Não aplicável (Descarte / Sinistro)</option>
              ${db.orgaosExternos
                .map((o) => `<option value="${o.id}">${escapeHtml(o.sigla)} — ${escapeHtml(o.nome)}</option>`)
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Portador / Responsável Entrega</label>
            <input id="bx-portador" type="text" placeholder="Nome do portador" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Bens a Baixar *</label>
            <div class="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2 bg-slate-50 space-y-1.5">
              ${bensBaixaveis
                .map(
                  (b) => `
                  <label class="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 text-xs cursor-pointer hover:border-blue-400">
                    <input type="checkbox" name="bx-patrimonio" value="${escapeHtml(b.numeroPatrimonial)}" />
                    <span class="font-mono font-bold text-blue-800">${escapeHtml(b.numeroPatrimonial)}</span>
                    <span class="truncate text-slate-700">${escapeHtml(b.materialNome)}</span>
                  </label>
                `
                )
                .join('')}
            </div>
          </div>

          <button type="submit" class="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm shadow transition">
            Registrar Processo de Baixa
          </button>
        </form>

        <div class="lg:col-span-2 space-y-4">
          ${
            baixasUG.length === 0
              ? `<div class="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">Nenhum processo de baixa cadastrado nesta U.G.</div>`
              : baixasUG
                  .map((bx) => {
                    const totalValor = bx.itens.reduce((acc, i) => acc + Number(i.valorAquisicao), 0);
                    const badgeCls =
                      bx.situacao === 'AUTORIZADA'
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : bx.situacao === 'ESTORNADA'
                        ? 'bg-slate-100 text-slate-600 border-slate-300 line-through'
                        : 'bg-sky-100 text-blue-900 border-sky-300';

                    return `
                      <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div>
                            <div class="flex items-center gap-2">
                              <span class="font-mono font-bold text-sm text-slate-900">Trâmite #${escapeHtml(bx.numeroTramite)}</span>
                              <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeCls}">${escapeHtml(bx.situacao)}</span>
                            </div>
                            <div class="text-xs text-slate-500 mt-1">
                              Modalidade: <strong>${escapeHtml(bx.tipoBaixa)}</strong> • Destino: ${escapeHtml(bx.orgaoExternoNome)} • Valor Total: <strong>${formatCurrency(totalValor)}</strong>
                            </div>
                          </div>

                          <div class="flex gap-2">
                            ${
                              bx.situacao === 'EM_ANDAMENTO'
                                ? `<button data-autorizar-bx="${bx.id}" class="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition">
                                    Autorizar e Contabilizar Baixa
                                  </button>`
                                : ''
                            }
                            ${
                              bx.situacao === 'AUTORIZADA'
                                ? `<button data-estornar-bx="${bx.id}" class="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition">
                                    Estornar Baixa
                                  </button>`
                                : ''
                            }
                          </div>
                        </div>

                        <div class="text-xs">
                          <span class="font-semibold text-slate-700">Bens vinculados:</span>
                          <span class="font-mono text-blue-800 ml-1">${bx.itens.map((i) => `${i.numeroPatrimonial} (${formatCurrency(i.valorAquisicao)})`).join(', ')}</span>
                        </div>

                        <!-- Roteiro Padrão de Tramitação -->
                        <div class="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5">
                          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Roteiro Padrão de Tramitação</div>
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                            ${bx.tramitacao
                              .map(
                                (et) => `
                                <div class="flex items-center gap-2 ${et.concluida ? 'text-slate-800' : 'text-slate-400'}">
                                  <span class="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                    et.concluida ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'
                                  }">${et.concluida ? '✓' : et.ordem}</span>
                                  <span class="truncate">${escapeHtml(et.tarefa)}</span>
                                </div>
                              `
                              )
                              .join('')}
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 9. CÁLCULO AUTOMÁTICO DE DEPRECIAÇÃO MENSAL
// ==========================================
function renderDepreciacaoView(db, ug) {
  const sim = storageService.simularDepreciacaoMensal(ug.id, state.depreciacaoFatorTurno);

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Depreciação Mensal do Ativo Imobilizado</h2>
          <p class="text-sm text-slate-500">Cálculo automático pela vida útil de cada conta contábil (IN SRF 162/98 e RIR/99)</p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
            <span class="font-semibold text-slate-600">Regime de Turnos:</span>
            <select id="dep-fator-turno" class="font-semibold text-blue-800 bg-transparent focus:outline-none">
              <option value="1" ${state.depreciacaoFatorTurno === 1 ? 'selected' : ''}>1 Turno 8h (Coef. 1,0)</option>
              <option value="1.5" ${state.depreciacaoFatorTurno === 1.5 ? 'selected' : ''}>2 Turnos 8h (Coef. 1,5)</option>
              <option value="2" ${state.depreciacaoFatorTurno === 2 ? 'selected' : ''}>3 Turnos 8h (Coef. 2,0)</option>
            </select>
          </div>

          <button onclick="window.print()" class="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition">
            Imprimir Memória (PDF)
          </button>

          ${
            sim.jaProcessada
              ? `<span class="px-4 py-2 bg-blue-50 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold">✓ Competência ${formatAnoMes(sim.competencia)} Contabilizada</span>`
              : `<button id="btn-processar-depreciacao" class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg shadow transition">
                  Contabilizar Depreciação ${formatAnoMes(sim.competencia)}
                </button>`
          }
        </div>
      </div>

      <div id="print-area" class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-blue-800">Memória de Cálculo de Encargos de Depreciação</div>
            <h3 class="text-base font-bold text-slate-900 mt-0.5">${escapeHtml(ug.codigo)} — ${escapeHtml(ug.nome)} • Competência ${formatAnoMes(sim.competencia)}</h3>
          </div>
          <div class="text-xs text-slate-500">
            Coeficiente Aplicado: <strong>${sim.fatorTurno.toFixed(1)}x</strong> • Bens Elegíveis: <strong>${sim.itens.length}</strong>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                <th class="py-3 px-4">Patrimônio</th>
                <th class="py-3 px-4">Bem / Conta Contábil</th>
                <th class="py-3 px-4 text-center">Vida Útil / Taxa</th>
                <th class="py-3 px-4 text-right">Custo Aquisição</th>
                <th class="py-3 px-4 text-right">Dep. Anterior</th>
                <th class="py-3 px-4 text-right">Quota Mês</th>
                <th class="py-3 px-4 text-right">Dep. Acumulada</th>
                <th class="py-3 px-4 text-right">Valor Líquido</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${sim.itens
                .map(
                  (i) => `
                  <tr class="hover:bg-slate-50/70">
                    <td class="py-3 px-4 font-mono font-bold text-blue-800">${escapeHtml(i.numeroPatrimonial)}</td>
                    <td class="py-3 px-4">
                      <div class="font-medium text-slate-900">${escapeHtml(i.materialNome)}</div>
                      <div class="text-xs text-slate-500">${escapeHtml(i.contaContabil)} — ${escapeHtml(i.contaNome)}</div>
                    </td>
                    <td class="py-3 px-4 text-center text-xs">
                      <span class="font-semibold">${i.vidaUtilAnos} anos</span>
                      <div class="text-slate-400">${i.taxaAnual.toFixed(1)}% a.a.</div>
                    </td>
                    <td class="py-3 px-4 text-right">${formatCurrency(i.valorAquisicao)}</td>
                    <td class="py-3 px-4 text-right text-slate-500">${formatCurrency(i.depAnterior)}</td>
                    <td class="py-3 px-4 text-right font-semibold text-blue-700">${formatCurrency(i.quotaMensal)}</td>
                    <td class="py-3 px-4 text-right">${formatCurrency(i.novaDepAcumulada)}</td>
                    <td class="py-3 px-4 text-right font-bold text-slate-900">${formatCurrency(i.valorLiquidoContabil)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
            <tfoot>
              <tr class="bg-slate-900 text-white font-semibold text-xs">
                <td colspan="3" class="py-3.5 px-4 text-sm">TOTAL CONSOLIDADO DE DEPRECIAÇÃO</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(sim.totais.valorAquisicao)}</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(sim.totais.depAnterior)}</td>
                <td class="py-3.5 px-4 text-right text-sky-300">${formatCurrency(sim.totais.quotaMensal)}</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(sim.totais.novaDepAcumulada)}</td>
                <td class="py-3.5 px-4 text-right text-sky-300">${formatCurrency(sim.totais.valorLiquidoContabil)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 10. FINANCEIRO & FECHAMENTO RMB
// ==========================================
function renderRMBView(ug) {
  const rmb = storageService.calcularRMB(ug.id, ug.anoMesAberto);

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Resumo Mensal de Bens Móveis (RMB)</h2>
          <p class="text-sm text-slate-500">Demonstrativo contábil por conta e encerramento de competência da U.G.</p>
        </div>

        <div class="flex gap-2">
          <button onclick="window.print()" class="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium rounded-lg transition">
            Imprimir RMB (PDF)
          </button>
          <button id="btn-fechar-rmb" class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg shadow transition">
            Fechar Competência ${formatAnoMes(rmb.competencia)}
          </button>
        </div>
      </div>

      <div id="print-area" class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-blue-800">Relatório Oficial de Movimentação Patrimonial</div>
            <h3 class="text-lg font-bold text-slate-900 mt-0.5">${escapeHtml(ug.codigo)} — ${escapeHtml(ug.nome)}</h3>
            <p class="text-xs text-slate-500">Competência de Referência: <strong>${formatAnoMes(rmb.competencia)}</strong></p>
          </div>
          <div class="text-right text-xs">
            <span class="inline-flex items-center px-3 py-1 rounded-full font-semibold ${
              rmb.conta92Zerada ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-slate-200 text-slate-900'
            }">
              Conta 92 (Almoxarifado): ${rmb.conta92Zerada ? 'Zerada (Apta p/ Fechamento)' : 'Com Saldo Pendente'}
            </span>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                <th class="py-3 px-4">Conta</th>
                <th class="py-3 px-4">Descrição da Conta Contábil</th>
                <th class="py-3 px-4 text-right">Saldo Anterior</th>
                <th class="py-3 px-4 text-right">Entradas Orç.</th>
                <th class="py-3 px-4 text-right">Entradas Extra</th>
                <th class="py-3 px-4 text-right">Saídas (Baixas)</th>
                <th class="py-3 px-4 text-right">Saldo Atual</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${rmb.linhas
                .map(
                  (l) => `
                  <tr class="hover:bg-slate-50/70">
                    <td class="py-3 px-4 font-mono font-semibold text-slate-700">${escapeHtml(l.codigo)}</td>
                    <td class="py-3 px-4 text-slate-800">${escapeHtml(l.descricao)}</td>
                    <td class="py-3 px-4 text-right">${formatCurrency(l.saldoAnterior)}</td>
                    <td class="py-3 px-4 text-right text-blue-700 font-medium">${formatCurrency(l.entradasOrc)}</td>
                    <td class="py-3 px-4 text-right text-sky-700 font-medium">${formatCurrency(l.entradasExtra)}</td>
                    <td class="py-3 px-4 text-right text-slate-700 font-medium">${formatCurrency(l.saidas)}</td>
                    <td class="py-3 px-4 text-right font-bold text-slate-900">${formatCurrency(l.saldoAtual)}</td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
            <tfoot>
              <tr class="bg-slate-900 text-white font-semibold text-sm">
                <td colspan="2" class="py-3.5 px-4">TOTAL CONSOLIDADO DA U.G.</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(rmb.totais.saldoAnterior)}</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(rmb.totais.entradasOrc)}</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(rmb.totais.entradasExtra)}</td>
                <td class="py-3.5 px-4 text-right">${formatCurrency(rmb.totais.saidas)}</td>
                <td class="py-3.5 px-4 text-right text-sky-300">${formatCurrency(rmb.totais.saldoAtual)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 11. TRILHA DE AUDITORIA IMUTÁVEL
// ==========================================
function renderAuditoriaView(db) {
  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Trilha de Auditoria Imutável</h2>
        <p class="text-sm text-slate-500">Registro cronológico de todas as operações críticas com snapshot de dados</p>
      </div>

      <div class="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100">
        ${db.auditLogs
          .map(
            (log) => `
            <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <div class="space-y-1">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono text-xs font-semibold">${escapeHtml(log.acao)}</span>
                  <span class="font-semibold text-slate-800">Ref: ${escapeHtml(log.registroId)}</span>
                </div>
                <p class="text-slate-600 text-xs">${escapeHtml(log.detalhes)}</p>
              </div>
              <div class="text-left sm:text-right text-xs text-slate-500 shrink-0">
                <div class="font-semibold text-slate-800">${escapeHtml(log.usuario)}</div>
                <div>${formatDateTime(log.dataHora)}</div>
              </div>
            </div>
          `
          )
          .join('')}
      </div>
    </div>
  `;
}

// ==========================================
// 12. TABELAS BASE (UL / PLANO DE CONTAS)
// ==========================================
function renderTabelasView(db, ug) {
  return `
    <div class="space-y-6">
      <div>
        <h2 class="text-xl font-bold text-slate-900">Tabelas Base e Estrutura Organizacional</h2>
        <p class="text-sm text-slate-500">Unidades de Localização (U.L.), Plano de Contas e Vida Útil Contábil</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form id="form-nova-ul" class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <h3 class="text-sm font-bold uppercase tracking-wider text-blue-800 border-b border-slate-100 pb-2">
            Cadastrar Nova U.L.
          </h3>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Código da U.L. *</label>
            <input id="ul-codigo" type="text" required placeholder="Ex: UL-004" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Unidade Administrativa (U.A.) *</label>
            <select id="ul-ua" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              ${db.unidadesAdministrativas
                .filter((a) => a.ugId === ug.id)
                .map((a) => `<option value="${a.id}">${escapeHtml(a.sigla)} — ${escapeHtml(a.nome)}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Nome do Setor / Sala *</label>
            <input id="ul-nome" type="text" required placeholder="Ex: Sala de Reuniões — Presidência" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Responsável pela Carga *</label>
            <input id="ul-resp" type="text" required placeholder="Ex: Davi Salles" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Endereço Físico *</label>
            <input id="ul-end" type="text" required placeholder="Ex: Ed. Sede, 3º Andar, Sala 301" class="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" class="w-full py-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm transition">
            Salvar Unidade de Localização
          </button>
        </form>

        <div class="lg:col-span-2 space-y-6">
          <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
              Unidades de Localização Cadastradas (${ug.nome})
            </div>
            <div class="divide-y divide-slate-100">
              ${db.unidadesLocalizacao
                .filter((u) => u.ugId === ug.id)
                .map(
                  (u) => `
                  <div class="p-4 flex items-center justify-between text-sm">
                    <div>
                      <div class="font-bold text-slate-900">${escapeHtml(u.codigo)} — ${escapeHtml(u.nome)}</div>
                      <div class="text-xs text-slate-500">${escapeHtml(u.endereco)}</div>
                    </div>
                    <div class="text-right text-xs">
                      <div class="font-semibold text-blue-800">Resp: ${escapeHtml(u.responsavel)}</div>
                    </div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>

          <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
              Plano de Contas e Vida Útil (Parâmetros de Depreciação)
            </div>
            <div class="divide-y divide-slate-100 text-xs">
              ${db.planoContas
                .map(
                  (c) => `
                  <div class="p-3.5 flex items-center justify-between">
                    <div>
                      <span class="font-mono font-bold text-blue-800">${escapeHtml(c.codigo)}</span> —
                      <span class="font-medium text-slate-800">${escapeHtml(c.nome)}</span>
                    </div>
                    <div class="text-slate-600 font-semibold">
                      ${c.vidaUtilAnos > 0 ? `Vida útil: ${c.vidaUtilAnos} anos (${c.taxaDepreciacaoAnual}% a.a.)` : 'Não depreciável'}
                    </div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// MODAL DE DOSSIÊ DO BEM E TERMO DE RESPONSABILIDADE
// ==========================================
function openBemModal(bemId) {
  const db = storageService.getDatabaseSnapshot();
  const bem = db.bens.find((b) => b.id === bemId);
  if (!bem) return;
  const ul = db.unidadesLocalizacao.find((u) => u.id === bem.ulId);
  const ug = db.unidadesGestoras.find((u) => u.id === bem.ugId);

  const caracEntries = Object.entries(bem.caracteristicas || {}).filter(([, v]) => v);
  const valorLiquido = Math.max(0, Number(bem.valorAquisicao) - Number(bem.depreciacaoAcumulada || 0));

  document.getElementById('modal-root').innerHTML = `
    <div class="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div class="bg-white max-w-3xl w-full rounded-2xl shadow-2xl overflow-hidden my-8">
        <div class="px-6 py-4 bg-slate-900 text-white flex items-center justify-between no-print">
          <div class="font-bold">Dossiê Patrimonial e Termo de Responsabilidade</div>
          <button id="btn-close-modal" class="text-slate-300 hover:text-white text-sm font-semibold">Fechar ✕</button>
        </div>

        <div id="print-area" class="p-6 space-y-5 text-sm">
          <div class="border-b border-slate-200 pb-4 flex items-start justify-between">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-blue-800">${escapeHtml(db.meta.orgao.nome)}</div>
              <h3 class="text-lg font-bold text-slate-900 mt-0.5">Termo de Responsabilidade Individual</h3>
              <p class="text-xs text-slate-500">U.G.: ${ug ? escapeHtml(ug.nome) : '-'} • Emissão: ${new Date().toLocaleDateString('pt-BR')}</p>
            </div>
            <div class="text-right">
              <div class="text-xs text-slate-500">Registro Patrimonial</div>
              <div class="text-xl font-mono font-bold text-blue-800">${escapeHtml(bem.numeroPatrimonial)}</div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div><strong>Material:</strong> ${escapeHtml(bem.materialCodigo)} — ${escapeHtml(bem.materialNome)}</div>
            <div><strong>Classificação:</strong> ${escapeHtml(getTipoBemLabel(bem.tipoBem))}</div>
            <div><strong>Localização Atual (U.L.):</strong> ${ul ? escapeHtml(ul.nome) : '-'}</div>
            <div><strong>Consignatário / Detentor:</strong> ${escapeHtml(bem.detentor)}</div>
            <div><strong>Conta Contábil:</strong> ${escapeHtml(bem.contaContabil)}</div>
            <div><strong>Situação Física:</strong> ${escapeHtml(bem.situacaoFisica)}</div>
            <div><strong>Valor de Aquisição:</strong> ${formatCurrency(bem.valorAquisicao)}</div>
            <div><strong>Valor Líquido Contábil:</strong> ${formatCurrency(valorLiquido)} (Dep. Acum.: ${formatCurrency(bem.depreciacaoAcumulada || 0)})</div>
          </div>

          ${
            caracEntries.length > 0
              ? `
              <div>
                <div class="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Especificações Técnicas</div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  ${caracEntries
                    .map(
                      ([k, v]) => `
                      <div class="p-2 rounded border border-slate-200">
                        <span class="text-slate-400 block text-[10px]">${escapeHtml(k)}</span>
                        <span class="font-semibold text-slate-800">${escapeHtml(v)}</span>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              </div>
            `
              : ''
          }

          <div class="text-xs text-slate-600 leading-relaxed border-t border-slate-200 pt-3">
            Declaro, nos termos da Instrução Normativa nº 205/88, ter recebido o bem patrimonial acima especificado em perfeitas condições de uso, assumindo a responsabilidade pela sua guarda, conservação e comunicação imediata à Seção de Patrimônio em caso de qualquer irregularidade ou movimentação.
          </div>

          <div class="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
            <div class="border-t border-slate-400 pt-2">
              <div class="font-semibold text-slate-800">${escapeHtml(bem.detentor)}</div>
              <div class="text-slate-500">Consignatário / Responsável pela Carga</div>
            </div>
            <div class="border-t border-slate-400 pt-2">
              <div class="font-semibold text-slate-800">Departamento de Gestão Patrimonial</div>
              <div class="text-slate-500">Seção de Controle Patrimonial</div>
            </div>
          </div>

          <div class="no-print border-t border-slate-200 pt-4">
            <div class="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Histórico de Custódia e Contabilidade do Bem</div>
            <div class="space-y-2 max-h-36 overflow-y-auto">
              ${bem.historico
                .map(
                  (h) => `
                  <div class="text-xs p-2 rounded bg-slate-50 border border-slate-100 flex justify-between">
                    <span><strong>${escapeHtml(h.evento)}:</strong> ${escapeHtml(h.detalhe)}</span>
                    <span class="text-slate-400 shrink-0 ml-2">${formatDateTime(h.data)}</span>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 no-print">
          <button onclick="window.print()" class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg shadow">
            Imprimir / Salvar PDF
          </button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
}

// ==========================================
// EVENTOS GLOBAIS E POR TELA
// ==========================================
function bindGlobalEvents() {
  document.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.route = btn.getAttribute('data-route');
      render();
    });
  });

  const selectUG = document.getElementById('select-ug');
  if (selectUG) {
    selectUG.addEventListener('change', (e) => {
      state.ugId = e.target.value;
      render();
    });
  }

  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      storageService.logout();
      render();
    });
  }

  const btnExport = document.getElementById('btn-export-json');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const json = storageService.exportarBackupJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_patrimonio_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON exportado com sucesso.');
    });
  }

  const btnReset = document.getElementById('btn-reset-db');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      if (confirm('Deseja restaurar a base de homologação para os dados iniciais da Release 2?')) {
        storageService.resetarHomologacao();
        showToast('Base de homologação restaurada.');
        render();
      }
    });
  }
}

function bindViewEvents(db, ug) {
  // 1. Entrada
  if (state.route === 'entrada') {
    const selMat = document.getElementById('ent-material-codigo');
    if (selMat) {
      selMat.addEventListener('change', (e) => {
        state.entradaMaterialCodigo = e.target.value;
        render();
      });
    }

    const btnAdd = document.getElementById('btn-add-item-bem');
    if (btnAdd) {
      btnAdd.addEventListener('click', () => {
        const ultimo = state.entradaItens[state.entradaItens.length - 1];
        const numBase = parseInt((ultimo?.numeroPatrimonial || '001005').replace(/\D/g, ''), 10) + 1;
        state.entradaItens.push({
          numeroPatrimonial: String(numBase).padStart(6, '0'),
          numeroAntigo: '',
          valorUnitario: ultimo?.valorUnitario || '',
          situacaoFisica: 'BOM',
          caracteristicas: { Marca: '', Modelo: '', 'Número de Série': '' }
        });
        render();
      });
    }

    document.querySelectorAll('[data-remove-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-remove-item'));
        state.entradaItens.splice(idx, 1);
        render();
      });
    });

    document.querySelectorAll('[data-field]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const idx = Number(e.target.getAttribute('data-idx'));
        const field = e.target.getAttribute('data-field');
        state.entradaItens[idx][field] = e.target.value;
        if (field === 'valorUnitario') {
          const soma = state.entradaItens.reduce((acc, it) => acc + (Number(it.valorUnitario) || 0), 0);
          const lbl = document.getElementById('lbl-soma-itens');
          if (lbl) lbl.textContent = formatCurrency(soma);
        }
      });
    });

    document.querySelectorAll('[data-carac]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const idx = Number(e.target.getAttribute('data-idx'));
        const key = e.target.getAttribute('data-carac');
        state.entradaItens[idx].caracteristicas[key] = e.target.value;
      });
    });

    const formEntrada = document.getElementById('form-entrada-bens');
    if (formEntrada) {
      formEntrada.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = storageService.registrarEntradaBens({
          ugId: ug.id,
          tipoBem: document.getElementById('ent-tipo-bem').value,
          tipoAquisicao: document.getElementById('ent-tipo-aquisicao').value,
          ulId: document.getElementById('ent-ul-id').value,
          numeroDocumento: document.getElementById('ent-num-doc').value,
          empenho: document.getElementById('ent-empenho').value,
          valorTotalDocumento: document.getElementById('ent-valor-doc').value,
          dataAquisicao: document.getElementById('ent-data-aquisicao').value,
          dataContabilizacao: document.getElementById('ent-data-contab').value,
          fornecedorNome: document.getElementById('ent-fornecedor').value,
          materialCodigo: state.entradaMaterialCodigo,
          itens: state.entradaItens
        });

        if (res.ok) {
          showToast(`${res.data.length} bem(ns) tombado(s) com sucesso!`);
          state.entradaItens = [
            {
              numeroPatrimonial: storageService.gerarProximoTombamento(ug.id, 'EMPLAQUETADO'),
              numeroAntigo: '',
              valorUnitario: '',
              situacaoFisica: 'BOM',
              caracteristicas: { Marca: '', Modelo: '', 'Número de Série': '' }
            }
          ];
          state.route = 'consulta';
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }
  }

  // 2. Consulta
  if (state.route === 'consulta') {
    const fTexto = document.getElementById('filtro-texto');
    const fStatus = document.getElementById('filtro-status');
    const fUl = document.getElementById('filtro-ul');

    if (fTexto) {
      fTexto.addEventListener('input', (e) => {
        state.filtrosConsulta.texto = e.target.value;
        render();
        const restored = document.getElementById('filtro-texto');
        if (restored) {
          restored.focus();
          restored.setSelectionRange(restored.value.length, restored.value.length);
        }
      });
    }
    if (fStatus) {
      fStatus.addEventListener('change', (e) => {
        state.filtrosConsulta.status = e.target.value;
        render();
      });
    }
    if (fUl) {
      fUl.addEventListener('change', (e) => {
        state.filtrosConsulta.ulId = e.target.value;
        render();
      });
    }

    document.querySelectorAll('[data-ver-bem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openBemModal(btn.getAttribute('data-ver-bem'));
      });
    });
  }

  // 3. Requisições
  if (state.route === 'requisicoes') {
    const formReq = document.getElementById('form-nova-requisicao');
    if (formReq) {
      formReq.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = storageService.criarRequisicao({
          ugId: ug.id,
          ulSolicitanteId: document.getElementById('req-ul-id').value,
          materialCodigo: document.getElementById('req-mat-codigo').value,
          quantidadeSolicitada: document.getElementById('req-qtd').value,
          dataSolicitacao: document.getElementById('req-data').value,
          solicitante: document.getElementById('req-solicitante').value,
          observacao: document.getElementById('req-obs').value
        });
        if (res.ok) {
          showToast(`Requisição ${res.data.numero} registrada!`);
          state.reqSelecionadaId = res.data.id;
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }

    document.querySelectorAll('[data-selecionar-req]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reqSelecionadaId = btn.getAttribute('data-selecionar-req');
        render();
      });
    });

    const formAtd = document.getElementById('form-atender-requisicao');
    if (formAtd) {
      formAtd.addEventListener('submit', (e) => {
        e.preventDefault();
        const reqsUG = db.requisicoes.filter((r) => r.ugId === ug.id);
        const reqAtiva =
          reqsUG.find((r) => r.id === state.reqSelecionadaId) ||
          reqsUG.find((r) => r.status === 'AGUARDANDO_ATENDIMENTO');
        if (!reqAtiva) return;

        const selecionados = Array.from(
          document.querySelectorAll('input[name="atd-patrimonio"]:checked')
        ).map((el) => el.value);

        const res = storageService.atenderRequisicao({
          requisicaoId: reqAtiva.id,
          tipoAtendimento: document.getElementById('atd-tipo').value,
          dataAtendimento: document.getElementById('atd-data').value,
          exigeAssinatura: document.getElementById('atd-assinatura').value === 'SIM',
          patrimoniosSelecionados: selecionados
        });

        if (res.ok) {
          const msgExtra = res.data.novaRequisicaoPendente
            ? ` Nova requisição ${res.data.novaRequisicaoPendente.numero} gerada para o saldo.`
            : '';
          showToast(`Atendimento concluído!${msgExtra}`);
          state.reqSelecionadaId = null;
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }
  }

  // 4. Transferências
  if (state.route === 'transferencias') {
    const modSelect = document.getElementById('trf-modalidade');
    const boxRetorno = document.getElementById('box-previsao-retorno');
    if (modSelect && boxRetorno) {
      modSelect.addEventListener('change', () => {
        boxRetorno.classList.toggle('hidden', modSelect.value !== 'TEMPORARIA');
      });
    }

    const formTrf = document.getElementById('form-transferencia');
    if (formTrf) {
      formTrf.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = storageService.criarTransferenciaInterna({
          ugId: ug.id,
          patrimonios: [document.getElementById('trf-patrimonio').value],
          ulDestinoId: document.getElementById('trf-ul-destino').value,
          modalidade: document.getElementById('trf-modalidade').value,
          dataTransferencia: document.getElementById('trf-data').value,
          previsaoRetorno: document.getElementById('trf-previsao').value,
          exigeAssinatura: document.getElementById('trf-assinatura').value === 'SIM',
          objetivo: document.getElementById('trf-objetivo').value
        });
        if (res.ok) {
          showToast(`Transferência ${res.data.numeroTermo} registrada (${res.data.status}).`);
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }

    document.querySelectorAll('[data-aceitar-trf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = storageService.responderTransferencia(btn.getAttribute('data-aceitar-trf'), true);
        if (res.ok) {
          showToast('Assinatura eletrônica registrada e carga atualizada!');
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    });

    document.querySelectorAll('[data-recusar-trf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const motivo = prompt('Informe o motivo da recusa desta transferência:');
        if (motivo === null) return;
        const res = storageService.responderTransferencia(btn.getAttribute('data-recusar-trf'), false, motivo);
        if (res.ok) {
          showToast('Transferência recusada.');
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    });
  }

  // 5. Inventário
  if (state.route === 'inventario') {
    document.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.invSubTab = btn.getAttribute('data-inv-tab');
        render();
      });
    });

    const formCom = document.getElementById('form-nova-comissao');
    if (formCom) {
      formCom.addEventListener('submit', (e) => {
        e.preventDefault();
        const membrosRaw = document.getElementById('com-membros').value;
        const res = storageService.criarComissaoInventario({
          ugId: ug.id,
          nome: document.getElementById('com-nome').value,
          processo: document.getElementById('com-processo').value,
          portaria: document.getElementById('com-portaria').value,
          dataFormacao: document.getElementById('com-data').value,
          presidente: document.getElementById('com-presidente').value,
          membros: membrosRaw ? membrosRaw.split(',') : []
        });
        if (res.ok) {
          showToast(`Comissão ${res.data.codigo} registrada!`);
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }

    document.querySelectorAll('[data-excluir-com]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = storageService.excluirComissaoInventario(btn.getAttribute('data-excluir-com'));
        if (res.ok) {
          showToast('Comissão excluída.');
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    });

    const btnSimular = document.getElementById('btn-simular-coletor');
    if (btnSimular) {
      btnSimular.addEventListener('click', () => {
        const ulId = document.getElementById('inv-ul-id').value;
        const bensUL = db.bens
          .filter((b) => b.ugId === ug.id && b.ulId === ulId && b.status !== 'BAIXADO')
          .map((b) => b.numeroPatrimonial);
        const txt = document.getElementById('inv-plaquetas');
        if (txt) txt.value = [...bensUL, '009999'].join('\n');
      });
    }

    const formInv = document.getElementById('form-inventario-coleta');
    if (formInv) {
      formInv.addEventListener('submit', (e) => {
        e.preventDefault();
        const linhas = document.getElementById('inv-plaquetas').value.split(/[\n,;]+/);
        const res = storageService.registrarInventario({
          ugId: ug.id,
          ulId: document.getElementById('inv-ul-id').value,
          comissaoId: document.getElementById('inv-comissao-id').value,
          objetivo: document.getElementById('inv-objetivo').value,
          dataLevantamento: document.getElementById('inv-data').value,
          plaquetasColetadas: linhas
        });
        if (res.ok) {
          showToast(`Conciliação #${res.data.numeroLevantamento} concluída!`);
          state.invSelecionadoId = res.data.id;
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }

    const selInvHist = document.getElementById('select-inv-historico');
    if (selInvHist) {
      selInvHist.addEventListener('change', (e) => {
        state.invSelecionadoId = e.target.value;
        render();
      });
    }

    const btnRegExt = document.getElementById('btn-regularizar-extraviados');
    if (btnRegExt) {
      btnRegExt.addEventListener('click', () => {
        const res = storageService.regularizarExtraviadosInventario(btnRegExt.getAttribute('data-inv-id'));
        if (res.ok) {
          showToast(`${res.data} bem(ns) retornado(s) para UTILIZADO via Levantamento!`);
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }
  }

  // 6. Baixa e Estorno
  if (state.route === 'baixas') {
    const formBx = document.getElementById('form-nova-baixa');
    if (formBx) {
      formBx.addEventListener('submit', (e) => {
        e.preventDefault();
        const selecionados = Array.from(
          document.querySelectorAll('input[name="bx-patrimonio"]:checked')
        ).map((el) => el.value);

        const res = storageService.registrarBaixa({
          ugId: ug.id,
          tipoBem: document.getElementById('bx-tipo-bem').value,
          tipoBaixa: document.getElementById('bx-tipo-baixa').value,
          situacao: document.getElementById('bx-situacao').value,
          dataInicio: document.getElementById('bx-data').value,
          orgaoExternoId: document.getElementById('bx-destino').value,
          portador: document.getElementById('bx-portador').value,
          patrimonios: selecionados
        });
        if (res.ok) {
          showToast(`Processo de baixa #${res.data.numeroTramite} registrado (${res.data.situacao}).`);
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    }

    document.querySelectorAll('[data-autorizar-bx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm('Confirma a autorização e contabilização desta baixa? Os bens sairão do ativo no RMB.')) {
          const res = storageService.autorizarBaixa(btn.getAttribute('data-autorizar-bx'));
          if (res.ok) {
            showToast('Baixa autorizada e contabilizada no RMB!');
            render();
          } else {
            showToast(res.error, 'error');
          }
        }
      });
    });

    document.querySelectorAll('[data-estornar-bx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dataEst = prompt('Informe a data do estorno (AAAA-MM-DD, dentro do mês aberto):', '2026-12-09');
        if (!dataEst) return;
        const res = storageService.estornarBaixa(btn.getAttribute('data-estornar-bx'), dataEst);
        if (res.ok) {
          showToast('Baixa estornada! Bens reintegrados à localização e carga anteriores.');
          render();
        } else {
          showToast(res.error, 'error');
        }
      });
    });
  }

  // 7. Depreciação Mensal
  if (state.route === 'depreciacao') {
    const selTurno = document.getElementById('dep-fator-turno');
    if (selTurno) {
      selTurno.addEventListener('change', (e) => {
        state.depreciacaoFatorTurno = Number(e.target.value);
        render();
      });
    }

    const btnProcDep = document.getElementById('btn-processar-depreciacao');
    if (btnProcDep) {
      btnProcDep.addEventListener('click', () => {
        if (confirm(`Confirma a contabilização da depreciação mensal para a competência ${formatAnoMes(ug.anoMesAberto)}?`)) {
          const res = storageService.processarDepreciacaoMensal(ug.id, state.depreciacaoFatorTurno);
          if (res.ok) {
            showToast(`Depreciação contabilizada (${formatCurrency(res.data.totais.quotaMensal)})!`);
            render();
          } else {
            showToast(res.error, 'error');
          }
        }
      });
    }
  }

  // 8. RMB
  if (state.route === 'rmb') {
    const btnFechar = document.getElementById('btn-fechar-rmb');
    if (btnFechar) {
      btnFechar.addEventListener('click', () => {
        if (confirm(`Confirma o encerramento contábil do RMB da competência ${formatAnoMes(ug.anoMesAberto)}? Movimentações neste mês serão bloqueadas.`)) {
          const res = storageService.fecharMesUG(ug.id);
          if (res.ok) {
            showToast(`Competência encerrada! Novo mês aberto: ${formatAnoMes(res.data.anoMesAberto)}.`);
            render();
          } else {
            showToast(res.error, 'error');
          }
        }
      });
    }
  }

  // 9. Tabelas Base
  if (state.route === 'tabelas') {
    const formUL = document.getElementById('form-nova-ul');
    if (formUL) {
      formUL.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = storageService.cadastrarUL({
          ugId: ug.id,
          codigo: document.getElementById('ul-codigo').value,
          uaId: document.getElementById('ul-ua').value,
          nome: document.getElementById('ul-nome').value,
          responsavel: document.getElementById('ul-resp').value,
          endereco: document.getElementById('ul-end').value
        });
        if (res.ok) {
          showToast(`Unidade ${res.data.codigo} cadastrada com sucesso.`);
          render();
        }
      });
    }
  }
}

render();
