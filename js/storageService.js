import { INITIAL_DB } from './seedData.js';

const STORAGE_KEY = 'sigp_asi_homologacao_v1';
const SESSION_KEY = 'sigp_asi_session_v1';

class StorageService {
  constructor() {
    this._ensureInit();
  }

  _ensureInit() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
    }
  }

  _readDB() {
    this._ensureInit();
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  }

  _writeDB(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  _registrarAuditoria(db, { acao, entidade, registroId, detalhes, antes = null, depois = null }) {
    const session = this.getSession();
    db.auditLogs.unshift({
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      dataHora: new Date().toISOString(),
      usuario: session ? session.nome : 'Sistema',
      perfil: session ? session.perfil : 'SYSTEM',
      acao,
      entidade,
      registroId: String(registroId),
      detalhes,
      antes,
      depois
    });
  }

  // --- SESSÃO E AUTENTICAÇÃO ---
  getUsuarios() {
    return this._readDB().usuarios;
  }

  getSession() {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  login(usuarioId) {
    const db = this._readDB();
    const user = db.usuarios.find((u) => u.id === usuarioId);
    if (!user) return { ok: false, error: 'Usuário não encontrado.' };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return { ok: true, data: user };
  }

  logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  // --- LEITURAS ESTRUTURAIS ---
  getDatabaseSnapshot() {
    return this._readDB();
  }

  getUGAtiva(ugId = 'ug-1') {
    const db = this._readDB();
    return db.unidadesGestoras.find((u) => u.id === ugId) || db.unidadesGestoras[0];
  }

  // --- DASHBOARD ---
  getDashboardStats(ugId = 'ug-1') {
    const db = this._readDB();
    const ug = this.getUGAtiva(ugId);
    const bensUG = db.bens.filter((b) => b.ugId === ug.id && b.status !== 'BAIXADO');

    const valorTotalAcervo = bensUG.reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);
    const totalBensAtivos = bensUG.length;
    const bensEmUso = bensUG.filter((b) => b.status === 'UTILIZADO').length;
    const bensDisponiveis = bensUG.filter((b) => b.status === 'DISPONIVEL').length;
    const transferenciasPendentes = db.transferencias.filter(
      (t) => t.ugId === ug.id && t.status === 'PENDENTE_ACEITE'
    ).length;

    const porConta = db.planoContas
      .filter((c) => c.codigo !== '142129200')
      .map((conta) => {
        const bensConta = bensUG.filter((b) => b.contaContabil === conta.codigo);
        const valorAtual = bensConta.reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);
        return {
          codigo: conta.codigo,
          nome: conta.nome,
          quantidade: bensConta.length,
          valor: valorAtual
        };
      });

    return {
      ug,
      valorTotalAcervo,
      totalBensAtivos,
      bensEmUso,
      bensDisponiveis,
      transferenciasPendentes,
      porConta,
      ultimosLogs: db.auditLogs.slice(0, 6)
    };
  }

  // --- GERAÇÃO SEQUENCIAL DE TOMBAMENTO ---
  gerarProximoTombamento(ugId = 'ug-1', tipoIntervalo = 'EMPLAQUETADO') {
    const db = this._readDB();
    const faixa = db.intervalosPatrimoniais.find(
      (f) => f.ugId === ugId && f.tipo === tipoIntervalo
    ) || db.intervalosPatrimoniais[0];

    let proximo = (faixa ? faixa.ultimoUsado : 1000) + 1;
    const prefixo = faixa ? faixa.prefixo : '';

    // Garante que não colida com nenhum patrimônio já existente
    const existentes = new Set(db.bens.map((b) => b.numeroPatrimonial));
    let formatado = prefixo + String(proximo).padStart(6, '0');
    while (existentes.has(formatado)) {
      proximo += 1;
      formatado = prefixo + String(proximo).padStart(6, '0');
    }
    return formatado;
  }

  // --- ENTRADA / TOMBAMENTO DE BENS ---
  registrarEntradaBens(payload) {
    const db = this._readDB();
    const session = this.getSession();
    const ug = db.unidadesGestoras.find((u) => u.id === payload.ugId);

    if (!ug) return { ok: false, error: 'Unidade Gestora inválida.' };

    // Validação de competência aberta (Regra ASI)
    const compData = payload.dataContabilizacao.slice(0, 7).replace('-', '');
    if (ug.mesesFechados.includes(compData)) {
      return {
        ok: false,
        error: `Bloqueio Contábil: A competência ${compData} já está fechada no RMB para a ${ug.nome}.`
      };
    }
    if (compData !== ug.anoMesAberto) {
      return {
        ok: false,
        error: `A data de contabilização deve pertencer ao mês aberto da U.G. (${ug.anoMesAberto}).`
      };
    }

    // Validação NF vs Soma dos Itens (Regra ASI)
    const somaItens = payload.itens.reduce((acc, item) => acc + Number(item.valorUnitario || 0), 0);
    const valorNF = Number(payload.valorTotalDocumento || 0);
    if (Math.abs(somaItens - valorNF) > 0.01) {
      return {
        ok: false,
        error: `Divergência de valores: Total do Documento (R$ ${valorNF.toFixed(2)}) difere da soma dos itens (R$ ${somaItens.toFixed(2)}).`
      };
    }

    const material = db.catalogoMateriais.find((m) => m.codigo === payload.materialCodigo);
    const ul = db.unidadesLocalizacao.find((u) => u.id === payload.ulId);
    if (!material || !ul) {
      return { ok: false, error: 'Material ou Unidade de Localização não encontrados.' };
    }

    // Valida unicidade de tombamentos informados
    const existentes = new Set(db.bens.map((b) => b.numeroPatrimonial));
    for (const item of payload.itens) {
      if (!item.numeroPatrimonial) {
        return { ok: false, error: 'Todos os bens da entrada precisam de número patrimonial.' };
      }
      if (existentes.has(item.numeroPatrimonial)) {
        return { ok: false, error: `Número patrimonial ${item.numeroPatrimonial} já existe no acervo.` };
      }
      existentes.add(item.numeroPatrimonial);
    }

    const novosBens = payload.itens.map((item) => {
      const novoBem = {
        id: 'bem-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        numeroPatrimonial: item.numeroPatrimonial.trim(),
        numeroAntigo: (item.numeroAntigo || '').trim(),
        ugId: ug.id,
        ulId: ul.id,
        detentor: ul.responsavel,
        materialCodigo: material.codigo,
        materialNome: material.nome,
        contaContabil: material.contaContabil,
        tipoBem: payload.tipoBem,
        tipoAquisicao: payload.tipoAquisicao,
        status: 'DISPONIVEL',
        situacaoFisica: item.situacaoFisica || 'BOM',
        valorAquisicao: Number(item.valorUnitario),
        dataAquisicao: payload.dataAquisicao,
        dataContabilizacao: payload.dataContabilizacao,
        competenciaEntrada: compData,
        notaFiscal: payload.numeroDocumento.trim(),
        empenho: (payload.empenho || '').trim(),
        fornecedorNome: payload.fornecedorNome,
        garantiaAte: payload.garantiaAte || '',
        caracteristicas: item.caracteristicas || {},
        observacoes: [],
        historico: [
          {
            data: new Date().toISOString(),
            evento: `Entrada (${payload.tipoAquisicao})`,
            detalhe: `Doc. ${payload.numeroDocumento} — Alocado em ${ul.codigo} (${ul.nome})`,
            usuario: session ? session.nome : 'Operador'
          }
        ]
      };
      db.bens.unshift(novoBem);
      return novoBem;
    });

    // Atualiza ponteiro da faixa sequencial se aplicável
    const faixa = db.intervalosPatrimoniais.find((f) => f.ugId === ug.id && f.tipo === 'EMPLAQUETADO');
    if (faixa) {
      const maxNum = novosBens.reduce((max, b) => {
        const n = parseInt(b.numeroPatrimonial.replace(/\D/g, ''), 10);
        return !Number.isNaN(n) && n > max ? n : max;
      }, faixa.ultimoUsado);
      faixa.ultimoUsado = maxNum;
    }

    this._registrarAuditoria(db, {
      acao: 'ENTRADA_LOTE_BENS',
      entidade: 'BemPatrimonial',
      registroId: novosBens.map((b) => b.numeroPatrimonial).join(', '),
      detalhes: `Tombamento de ${novosBens.length} bem(ns) via ${payload.numeroDocumento} (${payload.tipoAquisicao})`,
      depois: novosBens
    });

    this._writeDB(db);
    return { ok: true, data: novosBens };
  }

  // --- TRANSFERÊNCIA INTERNA ---
  criarTransferenciaInterna(payload) {
    const db = this._readDB();
    const session = this.getSession();
    const ug = db.unidadesGestoras.find((u) => u.id === payload.ugId);

    const comp = payload.dataTransferencia.slice(0, 7).replace('-', '');
    if (ug.mesesFechados.includes(comp) || comp !== ug.anoMesAberto) {
      return { ok: false, error: `Data fora da competência aberta da U.G. (${ug.anoMesAberto}).` };
    }

    if (!payload.patrimonios || payload.patrimonios.length === 0) {
      return { ok: false, error: 'Selecione ao menos um bem patrimonial para transferir.' };
    }

    const ulDestino = db.unidadesLocalizacao.find((u) => u.id === payload.ulDestinoId);
    if (!ulDestino) return { ok: false, error: 'U.L. de destino inválida.' };

    const bensSelecionados = [];
    for (const pat of payload.patrimonios) {
      const bem = db.bens.find((b) => b.numeroPatrimonial === pat);
      if (!bem) return { ok: false, error: `Bem ${pat} não encontrado.` };
      if (!['DISPONIVEL', 'UTILIZADO'].includes(bem.status)) {
        return { ok: false, error: `O bem ${pat} está com status "${bem.status}" e não pode ser transferido.` };
      }
      if (bem.ulId === ulDestino.id && payload.modalidade === 'PERMANENTE') {
        return { ok: false, error: `O bem ${pat} já se encontra na U.L. de destino.` };
      }
      bensSelecionados.push(bem);
    }

    const numTermo = String(new Date().getFullYear()) + String(db.transferencias.length + 1).padStart(6, '0');
    const ulOrigemId = bensSelecionados[0].ulId;
    const efetivarAgora = !payload.exigeAssinatura;

    const novaTransf = {
      id: 'trf-' + Date.now(),
      numeroTermo,
      ugId: ug.id,
      competencia: comp,
      modalidade: payload.modalidade, // PERMANENTE | TEMPORARIA
      fluxo: payload.exigeAssinatura ? 'AGENDADA' : 'DIRETA',
      exigeAssinatura: Boolean(payload.exigeAssinatura),
      status: efetivarAgora ? 'EFETIVADA' : 'PENDENTE_ACEITE',
      ulOrigemId,
      ulDestinoId: ulDestino.id,
      novoDetentor: payload.novoDetentor || ulDestino.responsavel,
      dataTransferencia: payload.dataTransferencia,
      previsaoRetorno: payload.modalidade === 'TEMPORARIA' ? payload.previsaoRetorno : null,
      objetivo: payload.objetivo || '',
      itens: bensSelecionados.map((b) => b.numeroPatrimonial),
      criadoPor: session ? session.nome : 'Operador',
      dataAceite: efetivarAgora ? new Date().toISOString() : null,
      motivoRecusa: null
    };

    if (efetivarAgora) {
      this._aplicarMovimentacaoNosBens(db, novaTransf, session ? session.nome : 'Operador');
    }

    db.transferencias.unshift(novaTransf);

    this._registrarAuditoria(db, {
      acao: efetivarAgora ? 'TRANSFERENCIA_DIRETA' : 'TRANSFERENCIA_AGENDADA',
      entidade: 'TransferenciaInterna',
      registroId: numTermo,
      detalhes: `Termo ${numTermo} (${novaTransf.fluxo}) para ${ulDestino.nome} — ${novaTransf.itens.length} item(ns)`,
      depois: novaTransf
    });

    this._writeDB(db);
    return { ok: true, data: novaTransf };
  }

  responderTransferencia(transfId, aceitar, motivoRecusa = '') {
    const db = this._readDB();
    const session = this.getSession();
    const transf = db.transferencias.find((t) => t.id === transfId);

    if (!transf) return { ok: false, error: 'Transferência não encontrada.' };
    if (transf.status !== 'PENDENTE_ACEITE') {
      return { ok: false, error: 'Esta transferência já foi concluída e não pode ser alterada (Regra ASI).' };
    }

    if (!aceitar && !motivoRecusa.trim()) {
      return { ok: false, error: 'É obrigatório informar o motivo da recusa.' };
    }

    const antes = { status: transf.status };
    if (aceitar) {
      transf.status = 'EFETIVADA';
      transf.dataAceite = new Date().toISOString();
      this._aplicarMovimentacaoNosBens(db, transf, session ? session.nome : 'Receptor');
    } else {
      transf.status = 'RECUSADA';
      transf.motivoRecusa = motivoRecusa.trim();
    }

    this._registrarAuditoria(db, {
      acao: aceitar ? 'ACEITE_TRANSFERENCIA' : 'RECUSA_TRANSFERENCIA',
      entidade: 'TransferenciaInterna',
      registroId: transf.numeroTermo,
      detalhes: aceitar
        ? `Transferência ${transf.numeroTermo} aceita eletronicamente`
        : `Transferência ${transf.numeroTermo} recusada: ${motivoRecusa}`,
      antes,
      depois: { status: transf.status, motivoRecusa: transf.motivoRecusa }
    });

    this._writeDB(db);
    return { ok: true, data: transf };
  }

  _aplicarMovimentacaoNosBens(db, transf, usuarioNome) {
    const ulDestino = db.unidadesLocalizacao.find((u) => u.id === transf.ulDestinoId);
    for (const pat of transf.itens) {
      const bem = db.bens.find((b) => b.numeroPatrimonial === pat);
      if (!bem) continue;
      if (transf.modalidade === 'PERMANENTE') {
        bem.ulId = transf.ulDestinoId;
        bem.detentor = transf.novoDetentor || (ulDestino ? ulDestino.responsavel : bem.detentor);
        bem.status = 'UTILIZADO';
      } else {
        // Saída temporária mantém U.L. original e muda status (Regra ASI)
        bem.status = 'SAIDA_TEMPORARIA';
      }
      bem.historico.unshift({
        data: new Date().toISOString(),
        evento: `Transferência ${transf.modalidade} (${transf.numeroTermo})`,
        detalhe: `Destino: ${ulDestino ? ulDestino.nome : transf.ulDestinoId} | Responsável: ${bem.detentor}`,
        usuario: usuarioNome
      });
    }
  }

  // --- CONTABILIDADE E FECHAMENTO RMB ---
  calcularRMB(ugId = 'ug-1', competencia = null) {
    const db = this._readDB();
    const ug = this.getUGAtiva(ugId);
    const compAlvo = competencia || ug.anoMesAberto;

    const linhas = db.planoContas.map((conta) => {
      // Calcula saldo anterior (bens contabilizados antes da competência alvo)
      const bensAnteriores = db.bens.filter(
        (b) =>
          b.ugId === ug.id &&
          b.tipoBem === 'PROPRIO_CONTABILIZADO' &&
          b.contaContabil === conta.codigo &&
          b.competenciaEntrada < compAlvo &&
          b.status !== 'BAIXADO'
      );
      const saldoAnterior =
        Number(conta.saldoAnteriorNov2026 || 0) +
        bensAnteriores.reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);

      // Entradas Orçamentárias no mês (COMPRA)
      const entradasOrc = db.bens
        .filter(
          (b) =>
            b.ugId === ug.id &&
            b.tipoBem === 'PROPRIO_CONTABILIZADO' &&
            b.contaContabil === conta.codigo &&
            b.competenciaEntrada === compAlvo &&
            b.tipoAquisicao === 'COMPRA'
        )
        .reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);

      // Entradas Extra-Orçamentárias no mês (DOAÇÃO, CESSÃO, PERMUTA)
      const entradasExtra = db.bens
        .filter(
          (b) =>
            b.ugId === ug.id &&
            b.tipoBem === 'PROPRIO_CONTABILIZADO' &&
            b.contaContabil === conta.codigo &&
            b.competenciaEntrada === compAlvo &&
            b.tipoAquisicao !== 'COMPRA'
        )
        .reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);

      const saidas = 0;
      const saldoAtual = saldoAnterior + entradasOrc + entradasExtra - saidas;

      return {
        codigo: conta.codigo,
        descricao: conta.nome,
        saldoAnterior,
        entradasOrc,
        entradasExtra,
        saidas,
        saldoAtual
      };
    });

    const totais = linhas.reduce(
      (acc, l) => ({
        saldoAnterior: acc.saldoAnterior + l.saldoAnterior,
        entradasOrc: acc.entradasOrc + l.entradasOrc,
        entradasExtra: acc.entradasExtra + l.entradasExtra,
        saidas: acc.saidas + l.saidas,
        saldoAtual: acc.saldoAtual + l.saldoAtual
      }),
      { saldoAnterior: 0, entradasOrc: 0, entradasExtra: 0, saidas: 0, saldoAtual: 0 }
    );

    const conta92 = linhas.find((l) => l.codigo === '142129200');
    const conta92Zerada = !conta92 || Math.abs(conta92.saldoAtual) < 0.01;

    return {
      ug,
      competencia: compAlvo,
      fechada: ug.mesesFechados.includes(compAlvo),
      linhas,
      totais,
      conta92Zerada
    };
  }

  fecharMesUG(ugId = 'ug-1') {
    const db = this._readDB();
    const ug = db.unidadesGestoras.find((u) => u.id === ugId);
    if (!ug) return { ok: false, error: 'U.G. não encontrada.' };

    const rmb = this.calcularRMB(ug.id, ug.anoMesAberto);
    if (!rmb.conta92Zerada) {
      return {
        ok: false,
        error: 'Não é possível fechar o RMB: A Conta 92 (Almoxarifado) precisa estar zerada antes do fechamento (Regra ASI).'
      };
    }

    const mesFechado = ug.anoMesAberto;
    if (!ug.mesesFechados.includes(mesFechado)) {
      ug.mesesFechados.push(mesFechado);
    }

    // Avança para o próximo mês
    const ano = parseInt(mesFechado.slice(0, 4), 10);
    const mes = parseInt(mesFechado.slice(4, 6), 10);
    const proxAno = mes === 12 ? ano + 1 : ano;
    const proxMes = mes === 12 ? 1 : mes + 1;
    ug.anoMesAberto = `${proxAno}${String(proxMes).padStart(2, '0')}`;

    this._registrarAuditoria(db, {
      acao: 'FECHAMENTO_RMB',
      entidade: 'CompetenciaMensal',
      registroId: mesFechado,
      detalhes: `Fechamento mensal do RMB da ${ug.nome} para ${mesFechado}. Nova competência aberta: ${ug.anoMesAberto}.`,
      antes: { anoMesAberto: mesFechado },
      depois: { anoMesAberto: ug.anoMesAberto }
    });

    this._writeDB(db);
    return { ok: true, data: ug };
  }

  // --- CADASTROS AUXILIARES ---
  cadastrarUL(payload) {
    const db = this._readDB();
    const novaUL = {
      id: 'ul-' + Date.now(),
      ugId: payload.ugId || 'ug-1',
      uaId: payload.uaId,
      codigo: payload.codigo.trim().toUpperCase(),
      nome: payload.nome.trim(),
      responsavel: payload.responsavel.trim(),
      endereco: payload.endereco.trim(),
      bloqueado: false
    };
    db.unidadesLocalizacao.push(novaUL);
    this._registrarAuditoria(db, {
      acao: 'CADASTRO_UL',
      entidade: 'UnidadeLocalizacao',
      registroId: novaUL.codigo,
      detalhes: `Nova U.L. cadastrada: ${novaUL.codigo} - ${novaUL.nome}`,
      depois: novaUL
    });
    this._writeDB(db);
    return { ok: true, data: novaUL };
  }

  // --- UTILITÁRIOS DE HOMOLOGAÇÃO (BACKUP / RESET) ---
  exportarBackupJSON() {
    return JSON.stringify(this._readDB(), null, 2);
  }

  importarBackupJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed.bens || !parsed.unidadesGestoras) {
        return { ok: false, error: 'Arquivo JSON inválido: estrutura de patrimônio ausente.' };
      }
      this._writeDB(parsed);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: 'Erro ao ler JSON: ' + e.message };
    }
  }

  resetarHomologacao() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
    return { ok: true };
  }
}

export const storageService = new StorageService();
