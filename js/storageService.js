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
      return;
    }
    // Migração automática segura caso a base seja da Release 1
    try {
      const parsed = JSON.parse(raw);
      let changed = false;
      const arrayKeys = [
        'orgaosExternos',
        'roteirosBaixa',
        'requisicoes',
        'comissoesInventario',
        'inventarios',
        'baixas',
        'depreciacoesProcessadas'
      ];
      for (const k of arrayKeys) {
        if (!Array.isArray(parsed[k])) {
          parsed[k] = JSON.parse(JSON.stringify(INITIAL_DB[k] || []));
          changed = true;
        }
      }
      if (Array.isArray(parsed.bens)) {
        for (const b of parsed.bens) {
          if (b.depreciacaoAcumulada === undefined) {
            b.depreciacaoAcumulada = 0;
            changed = true;
          }
          if (b.competenciaBaixa === undefined) {
            b.competenciaBaixa = null;
            changed = true;
          }
          if (b.statusAnteriorBaixa === undefined) {
            b.statusAnteriorBaixa = null;
            changed = true;
          }
        }
      }
      if (changed) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      }
    } catch {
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
    const totalDepreciacao = bensUG.reduce((acc, b) => acc + Number(b.depreciacaoAcumulada || 0), 0);
    const totalBensAtivos = bensUG.length;
    const bensEmUso = bensUG.filter((b) => b.status === 'UTILIZADO').length;
    const bensDisponiveis = bensUG.filter((b) => b.status === 'DISPONIVEL').length;
    const transferenciasPendentes = db.transferencias.filter(
      (t) => t.ugId === ug.id && t.status === 'PENDENTE_ACEITE'
    ).length;
    const requisicoesPendentes = db.requisicoes.filter(
      (r) => r.ugId === ug.id && r.status === 'AGUARDANDO_ATENDIMENTO'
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
      valorLiquidoContabil: Math.max(0, valorTotalAcervo - totalDepreciacao),
      totalBensAtivos,
      bensEmUso,
      bensDisponiveis,
      transferenciasPendentes,
      requisicoesPendentes,
      porConta,
      ultimosLogs: db.auditLogs.slice(0, 6)
    };
  }

  // --- GERAÇÃO SEQUENCIAL DE TOMBAMENTO ---
  gerarProximoTombamento(ugId = 'ug-1', tipoIntervalo = 'EMPLAQUETADO') {
    const db = this._readDB();
    const faixa =
      db.intervalosPatrimoniais.find((f) => f.ugId === ugId && f.tipo === tipoIntervalo) ||
      db.intervalosPatrimoniais[0];

    let proximo = (faixa ? faixa.ultimoUsado : 1000) + 1;
    const prefixo = faixa ? faixa.prefixo : '';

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
        depreciacaoAcumulada: 0,
        dataAquisicao: payload.dataAquisicao,
        dataContabilizacao: payload.dataContabilizacao,
        competenciaEntrada: compData,
        competenciaBaixa: null,
        statusAnteriorBaixa: null,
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

  // --- REQUISIÇÃO DE MATERIAL PERMANENTE E ATENDIMENTO ---
  criarRequisicao(payload) {
    const db = this._readDB();
    const session = this.getSession();
    const ug = db.unidadesGestoras.find((u) => u.id === payload.ugId);
    const ul = db.unidadesLocalizacao.find((u) => u.id === payload.ulSolicitanteId);
    const mat = db.catalogoMateriais.find((m) => m.codigo === payload.materialCodigo);

    if (!ug || !ul || !mat) {
      return { ok: false, error: 'Dados de U.G., U.L. ou Material inválidos.' };
    }
    const qtd = parseInt(payload.quantidadeSolicitada, 10);
    if (!qtd || qtd < 1) {
      return { ok: false, error: 'A quantidade solicitada deve ser maior ou igual a 1.' };
    }

    const numero = `REQ-${new Date().getFullYear()}-${String(db.requisicoes.length + 1).padStart(4, '0')}`;
    const novaReq = {
      id: 'req-' + Date.now(),
      numero,
      ugId: ug.id,
      ulSolicitanteId: ul.id,
      solicitante: payload.solicitante || (session ? session.nome : 'Solicitante'),
      dataSolicitacao: payload.dataSolicitacao,
      materialCodigo: mat.codigo,
      materialNome: mat.nome,
      quantidadeSolicitada: qtd,
      quantidadeAtendida: 0,
      status: 'AGUARDANDO_ATENDIMENTO',
      requisicaoOrigemNumero: null,
      observacao: (payload.observacao || '').trim(),
      dataAtendimento: null,
      atendidoPor: null,
      patrimoniosVinculados: [],
      transferenciaGeradaTermo: null
    };

    db.requisicoes.unshift(novaReq);
    this._registrarAuditoria(db, {
      acao: 'CADASTRO_REQUISICAO',
      entidade: 'Requisicao',
      registroId: numero,
      detalhes: `Requisição ${numero} criada pela ${ul.codigo} (${qtd}x ${mat.nome})`,
      depois: novaReq
    });

    this._writeDB(db);
    return { ok: true, data: novaReq };
  }

  atenderRequisicao({ requisicaoId, tipoAtendimento, dataAtendimento, exigeAssinatura, patrimoniosSelecionados, observacaoAtendimento }) {
    const db = this._readDB();
    const session = this.getSession();
    const req = db.requisicoes.find((r) => r.id === requisicaoId);

    if (!req) return { ok: false, error: 'Requisição não encontrada.' };
    if (req.status !== 'AGUARDANDO_ATENDIMENTO') {
      return { ok: false, error: 'Esta requisição já foi processada anteriormente.' };
    }

    const ug = db.unidadesGestoras.find((u) => u.id === req.ugId);
    const comp = dataAtendimento.slice(0, 7).replace('-', '');
    if (ug.mesesFechados.includes(comp) || comp !== ug.anoMesAberto) {
      return { ok: false, error: `A data de atendimento deve estar dentro do mês aberto da U.G. (${ug.anoMesAberto}).` };
    }

    if (tipoAtendimento === 'CANCELADA') {
      req.status = 'CANCELADA';
      req.dataAtendimento = dataAtendimento;
      req.atendidoPor = session ? session.nome : 'Patrimônio';
      if (observacaoAtendimento) {
        req.observacao = `${req.observacao} | Cancelamento: ${observacaoAtendimento}`.trim();
      }
      this._registrarAuditoria(db, {
        acao: 'CANCELAMENTO_REQUISICAO',
        entidade: 'Requisicao',
        registroId: req.numero,
        detalhes: `Requisição ${req.numero} cancelada no atendimento.`,
        depois: req
      });
      this._writeDB(db);
      return { ok: true, data: { requisicao: req, novaRequisicaoPendente: null, transferencia: null } };
    }

    const qtdAtendida = patrimoniosSelecionados.length;
    if (qtdAtendida === 0) {
      return { ok: false, error: 'Selecione ao menos 1 bem disponível para atender a requisição.' };
    }
    if (qtdAtendida > req.quantidadeSolicitada) {
      return { ok: false, error: `Quantidade atendida (${qtdAtendida}) não pode exceder a solicitada (${req.quantidadeSolicitada}).` };
    }
    if (tipoAtendimento === 'NORMAL' && qtdAtendida !== req.quantidadeSolicitada) {
      return { ok: false, error: 'Atendimento Normal exige o atendimento integral da quantidade solicitada. Para quantidade menor, selecione Parcial ou Pendente.' };
    }
    if ((tipoAtendimento === 'PARCIAL' || tipoAtendimento === 'PENDENTE') && qtdAtendida === req.quantidadeSolicitada) {
      return { ok: false, error: 'Todos os itens foram atendidos; utilize a modalidade Normal.' };
    }

    // Valida disponibilidade dos bens
    const bensAlocados = [];
    for (const pat of patrimoniosSelecionados) {
      const bem = db.bens.find((b) => b.numeroPatrimonial === pat);
      if (!bem || bem.status !== 'DISPONIVEL' || bem.materialCodigo !== req.materialCodigo) {
        return { ok: false, error: `O patrimônio ${pat} não está disponível ou não pertence ao material requisitado.` };
      }
      bensAlocados.push(bem);
    }

    // Gera Transferência Interna Permanente automaticamente (Regra ASI)
    const ulDestino = db.unidadesLocalizacao.find((u) => u.id === req.ulSolicitanteId);
    const numTermo = String(new Date().getFullYear()) + String(db.transferencias.length + 1).padStart(6, '0');
    const efetivarAgora = !exigeAssinatura;

    const novaTransf = {
      id: 'trf-' + Date.now(),
      numeroTermo: numTermo,
      ugId: ug.id,
      competencia: comp,
      modalidade: 'PERMANENTE',
      fluxo: exigeAssinatura ? 'AGENDADA' : 'DIRETA',
      exigeAssinatura: Boolean(exigeAssinatura),
      status: efetivarAgora ? 'EFETIVADA' : 'PENDENTE_ACEITE',
      ulOrigemId: bensAlocados[0].ulId,
      ulDestinoId: ulDestino.id,
      novoDetentor: req.solicitante || ulDestino.responsavel,
      dataTransferencia: dataAtendimento,
      previsaoRetorno: null,
      objetivo: `Atendimento da Requisição ${req.numero}`,
      itens: bensAlocados.map((b) => b.numeroPatrimonial),
      criadoPor: session ? session.nome : 'Patrimônio',
      dataAceite: efetivarAgora ? new Date().toISOString() : null,
      motivoRecusa: null
    };

    if (efetivarAgora) {
      this._aplicarMovimentacaoNosBens(db, novaTransf, session ? session.nome : 'Patrimônio');
    }
    db.transferencias.unshift(novaTransf);

    // Atualiza requisição atual
    req.quantidadeAtendida = qtdAtendida;
    req.dataAtendimento = dataAtendimento;
    req.atendidoPor = session ? session.nome : 'Patrimônio';
    req.patrimoniosVinculados = bensAlocados.map((b) => b.numeroPatrimonial);
    req.transferenciaGeradaTermo = numTermo;
    req.status =
      tipoAtendimento === 'NORMAL'
        ? 'ATENDIDA_NORMAL'
        : tipoAtendimento === 'PARCIAL'
        ? 'ATENDIDA_PARCIAL'
        : 'ATENDIDA_COM_PENDENCIA';

    // Se tipo = PENDENTE, gera nova requisição com saldo faltante (Regra ASI)
    let novaReqFilha = null;
    if (tipoAtendimento === 'PENDENTE') {
      const saldoFaltante = req.quantidadeSolicitada - qtdAtendida;
      const novoNumero = `REQ-${new Date().getFullYear()}-${String(db.requisicoes.length + 1).padStart(4, '0')}`;
      novaReqFilha = {
        id: 'req-' + (Date.now() + 1),
        numero: novoNumero,
        ugId: req.ugId,
        ulSolicitanteId: req.ulSolicitanteId,
        solicitante: req.solicitante,
        dataSolicitacao: dataAtendimento,
        materialCodigo: req.materialCodigo,
        materialNome: req.materialNome,
        quantidadeSolicitada: saldoFaltante,
        quantidadeAtendida: 0,
        status: 'AGUARDANDO_ATENDIMENTO',
        requisicaoOrigemNumero: req.numero,
        observacao: `Saldo remanescente da ${req.numero}`,
        dataAtendimento: null,
        atendidoPor: null,
        patrimoniosVinculados: [],
        transferenciaGeradaTermo: null
      };
      db.requisicoes.unshift(novaReqFilha);
    }

    this._registrarAuditoria(db, {
      acao: `ATENDIMENTO_REQUISICAO_${tipoAtendimento}`,
      entidade: 'Requisicao',
      registroId: req.numero,
      detalhes: `Requisição ${req.numero} atendida (${qtdAtendida}/${req.quantidadeSolicitada}) — Gerou Transferência ${numTermo}${novaReqFilha ? ` e nova requisição ${novaReqFilha.numero}` : ''}.`,
      depois: req
    });

    this._writeDB(db);
    return {
      ok: true,
      data: {
        requisicao: req,
        novaRequisicaoPendente: novaReqFilha,
        transferencia: novaTransf
      }
    };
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
      numeroTermo: numTermo,
      ugId: ug.id,
      competencia: comp,
      modalidade: payload.modalidade,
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

  // --- INVENTÁRIO FÍSICO E CONCILIAÇÃO ---
  criarComissaoInventario(payload) {
    const db = this._readDB();
    if (!payload.nome || !payload.processo || !payload.presidente) {
      return { ok: false, error: 'Informe nome da comissão, número do processo e o presidente.' };
    }
    const integrantes = [
      { nome: payload.presidente.trim(), presidente: true },
      ...(payload.membros || [])
        .map((m) => m.trim())
        .filter((m) => m && m !== payload.presidente.trim())
        .map((m) => ({ nome: m, presidente: false }))
    ];

    const codigo = `COM-${new Date().getFullYear()}-${String(db.comissoesInventario.length + 1).padStart(2, '0')}`;
    const novaComissao = {
      id: 'com-' + Date.now(),
      codigo,
      ugId: payload.ugId || 'ug-1',
      nome: payload.nome.trim(),
      processo: payload.processo.trim(),
      portaria: (payload.portaria || '').trim(),
      dataFormacao: payload.dataFormacao,
      dataExtincao: '',
      integrantes
    };

    db.comissoesInventario.unshift(novaComissao);
    this._registrarAuditoria(db, {
      acao: 'FORMACAO_COMISSAO_INVENTARIO',
      entidade: 'ComissaoInventario',
      registroId: codigo,
      detalhes: `Comissão ${codigo} formada (${novaComissao.nome}) — Presidente: ${payload.presidente}`,
      depois: novaComissao
    });
    this._writeDB(db);
    return { ok: true, data: novaComissao };
  }

  excluirComissaoInventario(comissaoId) {
    const db = this._readDB();
    const vinculada = db.inventarios.some((inv) => inv.comissaoId === comissaoId);
    if (vinculada) {
      return {
        ok: false,
        error: 'Bloqueio ASI: Não é possível excluir uma comissão já associada a um inventário.'
      };
    }
    db.comissoesInventario = db.comissoesInventario.filter((c) => c.id !== comissaoId);
    this._writeDB(db);
    return { ok: true };
  }

  registrarInventario({ ugId, ulId, comissaoId, objetivo, dataLevantamento, plaquetasColetadas }) {
    const db = this._readDB();
    const session = this.getSession();
    const ug = db.unidadesGestoras.find((u) => u.id === ugId);
    const ul = db.unidadesLocalizacao.find((u) => u.id === ulId);

    if (!ug || !ul) return { ok: false, error: 'U.G. ou U.L. inválidas.' };
    if ((objetivo === 'INVENTARIO_GERAL' || objetivo === 'INSPECAO_AVALIACAO') && !comissaoId) {
      return { ok: false, error: 'Para Inventário Geral ou Inspeção/Avaliação é obrigatório vincular uma Comissão.' };
    }

    const codigosLidos = Array.from(
      new Set(
        plaquetasColetadas
          .map((p) => p.trim().toUpperCase())
          .filter(Boolean)
      )
    );

    if (codigosLidos.length === 0) {
      return { ok: false, error: 'Informe ao menos um número patrimonial coletado para conciliar.' };
    }

    const bensEsperadosNaUL = db.bens.filter(
      (b) => b.ugId === ug.id && b.ulId === ul.id && b.status !== 'BAIXADO'
    );
    const mapaAcervo = Object.fromEntries(
      db.bens.filter((b) => b.ugId === ug.id).map((b) => [b.numeroPatrimonial.toUpperCase(), b])
    );

    const conformes = [];
    const divergentesLocal = [];
    const extraviadosEncontrados = [];
    const naoCadastrados = [];

    for (const pat of codigosLidos) {
      const bem = mapaAcervo[pat];
      if (!bem) {
        naoCadastrados.push(pat);
        continue;
      }
      if (bem.status === 'EXTRAVIADO') {
        extraviadosEncontrados.push({
          numeroPatrimonial: bem.numeroPatrimonial,
          materialNome: bem.materialNome,
          contaContabil: bem.contaContabil,
          ulAtualId: bem.ulId,
          regularizado: false
        });
      }
      if (bem.ulId === ul.id) {
        conformes.push(bem.numeroPatrimonial);
      } else {
        divergentesLocal.push({
          numeroPatrimonial: bem.numeroPatrimonial,
          materialNome: bem.materialNome,
          ulCadastradaId: bem.ulId,
          status: bem.status
        });
      }
    }

    const setLidos = new Set(codigosLidos);
    const naoLocalizados = bensEsperadosNaUL
      .filter((b) => !setLidos.has(b.numeroPatrimonial.toUpperCase()))
      .map((b) => ({
        numeroPatrimonial: b.numeroPatrimonial,
        materialNome: b.materialNome,
        detentor: b.detentor,
        status: b.status
      }));

    const numeroLevantamento = `${new Date().getFullYear()}${String(db.inventarios.length + 1).padStart(5, '0')}`;
    const novoInv = {
      id: 'inv-' + Date.now(),
      numeroLevantamento,
      ugId: ug.id,
      ulId: ul.id,
      comissaoId: comissaoId || null,
      objetivo,
      dataLevantamento,
      inventariante: session ? session.nome : 'Inventariante',
      totalColetado: codigosLidos.length,
      conformes,
      divergentesLocal,
      naoLocalizados,
      extraviadosEncontrados,
      naoCadastrados
    };

    db.inventarios.unshift(novoInv);
    this._registrarAuditoria(db, {
      acao: 'CONCILIACAO_INVENTARIO',
      entidade: 'Inventario',
      registroId: numeroLevantamento,
      detalhes: `Levantamento ${numeroLevantamento} na ${ul.codigo}: ${conformes.length} conformes, ${divergentesLocal.length} divergentes, ${naoLocalizados.length} faltantes, ${extraviadosEncontrados.length} extraviados localizados.`,
      depois: novoInv
    });

    this._writeDB(db);
    return { ok: true, data: novoInv };
  }

  regularizarExtraviadosInventario(inventarioId) {
    const db = this._readDB();
    const session = this.getSession();
    const inv = db.inventarios.find((i) => i.id === inventarioId);
    if (!inv) return { ok: false, error: 'Inventário não encontrado.' };

    const pendentes = inv.extraviadosEncontrados.filter((e) => !e.regularizado);
    if (pendentes.length === 0) {
      return { ok: false, error: 'Não há bens extraviados pendentes de regularização neste levantamento.' };
    }

    let atualizados = 0;
    for (const item of pendentes) {
      const bem = db.bens.find((b) => b.numeroPatrimonial === item.numeroPatrimonial);
      if (bem && bem.status === 'EXTRAVIADO') {
        bem.status = 'UTILIZADO';
        bem.ulId = inv.ulId;
        bem.historico.unshift({
          data: new Date().toISOString(),
          evento: `Localizado no Inventário (${inv.numeroLevantamento})`,
          detalhe: 'Status alterado automaticamente de EXTRAVIADO para UTILIZADO via registro de Levantamento (Regra ASI).',
          usuario: session ? session.nome : 'Inventariante'
        });
        item.regularizado = true;
        atualizados += 1;
      }
    }

    this._registrarAuditoria(db, {
      acao: 'RETORNO_EXTRAVIADO_LEVANTAMENTO',
      entidade: 'Inventario',
      registroId: inv.numeroLevantamento,
      detalhes: `${atualizados} bem(ns) com status EXTRAVIADO retornaram para UTILIZADO no levantamento ${inv.numeroLevantamento}.`
    });

    this._writeDB(db);
    return { ok: true, data: atualizados };
  }

  // --- BAIXA PATRIMONIAL E ESTORNO ---
  registrarBaixa({ ugId, tipoBem, tipoBaixa, dataInicio, situacao, orgaoExternoId, portador, patrimonios }) {
    const db = this._readDB();
    const session = this.getSession();
    const ug = db.unidadesGestoras.find((u) => u.id === ugId);
    if (!ug) return { ok: false, error: 'U.G. inválida.' };

    const comp = dataInicio.slice(0, 7).replace('-', '');
    if (ug.mesesFechados.includes(comp) || comp !== ug.anoMesAberto) {
      return { ok: false, error: `A data da baixa deve pertencer ao mês aberto da U.G. (${ug.anoMesAberto}).` };
    }

    if (!patrimonios || patrimonios.length === 0) {
      return { ok: false, error: 'Selecione ao menos um bem patrimonial para compor o processo de baixa.' };
    }

    const itensBaixa = [];
    for (const pat of patrimonios) {
      const bem = db.bens.find((b) => b.numeroPatrimonial === pat);
      if (!bem) return { ok: false, error: `Bem ${pat} não encontrado.` };
      if (bem.status === 'BAIXADO') {
        return { ok: false, error: `O bem ${pat} já se encontra baixado.` };
      }
      if (bem.tipoBem !== tipoBem) {
        return { ok: false, error: `O bem ${pat} pertence a outra classificação (${bem.tipoBem}).` };
      }
      itensBaixa.push(bem);
    }

    const roteiroCfg =
      db.roteirosBaixa.find((r) => r.tipoBaixa === tipoBaixa) || db.roteirosBaixa[0];

    const tramitacao = roteiroCfg.etapas.map((tarefa, i) => ({
      ordem: i + 1,
      tarefa,
      concluida: i === 0 || situacao === 'AUTORIZADA',
      dataExecucao: i === 0 || situacao === 'AUTORIZADA' ? dataInicio : '',
      responsavel: i === 0 || situacao === 'AUTORIZADA' ? (session ? session.nome : 'Patrimônio') : ''
    }));

    const numeroTramite = `${new Date().getFullYear()}${String(db.baixas.length + 1).padStart(6, '0')}`;
    const orgaoDest = db.orgaosExternos.find((o) => o.id === orgaoExternoId);

    const novaBaixa = {
      id: 'bx-' + Date.now(),
      numeroTramite,
      ugId: ug.id,
      competencia: comp,
      tipoBem,
      tipoBaixa,
      dataInicio,
      situacao, // EM_ANDAMENTO | AUTORIZADA | NAO_AUTORIZADA
      orgaoExternoNome: orgaoDest ? orgaoDest.nome : 'Não aplicável',
      portador: (portador || '').trim(),
      itens: itensBaixa.map((b) => ({
        numeroPatrimonial: b.numeroPatrimonial,
        materialNome: b.materialNome,
        contaContabil: b.contaContabil,
        valorAquisicao: Number(b.valorAquisicao),
        ulAnteriorId: b.ulId,
        estornado: false,
        dataEstorno: null
      })),
      tramitacao,
      criadoPor: session ? session.nome : 'Patrimônio'
    };

    if (situacao === 'AUTORIZADA') {
      this._efetivarBaixaNosBens(db, novaBaixa, session ? session.nome : 'Patrimônio');
    }

    db.baixas.unshift(novaBaixa);
    this._registrarAuditoria(db, {
      acao: `BAIXA_${situacao}`,
      entidade: 'BaixaPatrimonial',
      registroId: numeroTramite,
      detalhes: `Processo de baixa ${numeroTramite} (${tipoBaixa}) — Situação: ${situacao} — ${itensBaixa.length} item(ns).`,
      depois: novaBaixa
    });

    this._writeDB(db);
    return { ok: true, data: novaBaixa };
  }

  autorizarBaixa(baixaId) {
    const db = this._readDB();
    const session = this.getSession();
    const baixa = db.baixas.find((b) => b.id === baixaId);
    if (!baixa) return { ok: false, error: 'Processo de baixa não encontrado.' };
    if (baixa.situacao === 'AUTORIZADA') {
      return { ok: false, error: 'Esta baixa já está autorizada.' };
    }

    const ug = db.unidadesGestoras.find((u) => u.id === baixa.ugId);
    baixa.situacao = 'AUTORIZADA';
    baixa.competencia = ug.anoMesAberto;
    for (const etapa of baixa.tramitacao) {
      if (!etapa.concluida) {
        etapa.concluida = true;
        etapa.dataExecucao = new Date().toISOString().slice(0, 10);
        etapa.responsavel = session ? session.nome : 'Gestor';
      }
    }

    this._efetivarBaixaNosBens(db, baixa, session ? session.nome : 'Gestor');
    this._registrarAuditoria(db, {
      acao: 'AUTORIZACAO_BAIXA',
      entidade: 'BaixaPatrimonial',
      registroId: baixa.numeroTramite,
      detalhes: `Baixa ${baixa.numeroTramite} autorizada e contabilizada na competência ${baixa.competencia}.`
    });

    this._writeDB(db);
    return { ok: true, data: baixa };
  }

  _efetivarBaixaNosBens(db, baixa, usuarioNome) {
    for (const item of baixa.itens) {
      const bem = db.bens.find((b) => b.numeroPatrimonial === item.numeroPatrimonial);
      if (!bem || bem.status === 'BAIXADO') continue;
      bem.statusAnteriorBaixa = bem.status;
      bem.status = 'BAIXADO';
      bem.competenciaBaixa = baixa.competencia;
      bem.historico.unshift({
        data: new Date().toISOString(),
        evento: `Baixa Patrimonial (${baixa.numeroTramite})`,
        detalhe: `Modalidade: ${baixa.tipoBaixa} | Destino: ${baixa.orgaoExternoNome}`,
        usuario: usuarioNome
      });
    }
  }

  estornarBaixa(baixaId, dataEstorno) {
    const db = this._readDB();
    const session = this.getSession();
    const baixa = db.baixas.find((b) => b.id === baixaId);
    if (!baixa) return { ok: false, error: 'Baixa não encontrada.' };
    if (baixa.situacao !== 'AUTORIZADA') {
      return { ok: false, error: 'Somente baixas autorizadas podem ser estornadas.' };
    }

    const ug = db.unidadesGestoras.find((u) => u.id === baixa.ugId);
    const compEstorno = dataEstorno.slice(0, 7).replace('-', '');
    if (ug.mesesFechados.includes(compEstorno) || compEstorno !== ug.anoMesAberto) {
      return { ok: false, error: `A data do estorno deve manter-se no mês aberto da U.G. (${ug.anoMesAberto}).` };
    }

    let estornadosCount = 0;
    for (const item of baixa.itens) {
      if (item.estornado) continue;
      const bem = db.bens.find((b) => b.numeroPatrimonial === item.numeroPatrimonial);
      if (bem && bem.status === 'BAIXADO') {
        bem.status = bem.statusAnteriorBaixa || 'UTILIZADO';
        bem.ulId = item.ulAnteriorId || bem.ulId;
        bem.competenciaBaixa = null;
        bem.statusAnteriorBaixa = null;
        bem.historico.unshift({
          data: new Date().toISOString(),
          evento: `Estorno de Baixa (${baixa.numeroTramite})`,
          detalhe: `Bem reintegrado à carga patrimonial na localização anterior em ${dataEstorno}.`,
          usuario: session ? session.nome : 'Gestor'
        });
        item.estornado = true;
        item.dataEstorno = dataEstorno;
        estornadosCount += 1;
      }
    }

    if (estornadosCount === 0) {
      return { ok: false, error: 'Todos os itens desta baixa já foram estornados.' };
    }

    baixa.situacao = 'ESTORNADA';
    this._registrarAuditoria(db, {
      acao: 'ESTORNO_BAIXA',
      entidade: 'BaixaPatrimonial',
      registroId: baixa.numeroTramite,
      detalhes: `Estorno da baixa ${baixa.numeroTramite} executado em ${dataEstorno} (${estornadosCount} bem(ns) reintegrados).`
    });

    this._writeDB(db);
    return { ok: true, data: baixa };
  }

  // --- CÁLCULO AUTOMÁTICO DE DEPRECIAÇÃO MENSAL ---
  simularDepreciacaoMensal(ugId = 'ug-1', fatorTurno = 1.0) {
    const db = this._readDB();
    const ug = this.getUGAtiva(ugId);
    const comp = ug.anoMesAberto;
    const contasMap = Object.fromEntries(db.planoContas.map((c) => [c.codigo, c]));

    const jaProcessada = db.depreciacoesProcessadas.some(
      (d) => d.ugId === ug.id && d.competencia === comp
    );

    const elegiveis = db.bens.filter((b) => {
      if (b.ugId !== ug.id) return false;
      if (b.status === 'BAIXADO') return false;
      if (b.tipoBem !== 'PROPRIO_CONTABILIZADO') return false;
      // Regra RIR/99 art. 305: só deprecia após instalado / posto em serviço (não em estoque disponível)
      if (b.competenciaEntrada > comp) return false;
      const conta = contasMap[b.contaContabil];
      if (!conta || !conta.vidaUtilAnos || conta.vidaUtilAnos <= 0) return false;
      const depAcum = Number(b.depreciacaoAcumulada || 0);
      return depAcum < Number(b.valorAquisicao);
    });

    const itensCalculados = elegiveis.map((b) => {
      const conta = contasMap[b.contaContabil];
      const valorAquisicao = Number(b.valorAquisicao);
      const depAnterior = Number(b.depreciacaoAcumulada || 0);
      const mesesVidaUtil = conta.vidaUtilAnos * 12;
      const quotaBaseMensal = (valorAquisicao / mesesVidaUtil) * Number(fatorTurno || 1.0);
      const quotaAplicada = Math.min(Number(quotaBaseMensal.toFixed(2)), Number((valorAquisicao - depAnterior).toFixed(2)));
      const novaDepAcumulada = Number((depAnterior + quotaAplicada).toFixed(2));
      const valorLiquidoContabil = Number((valorAquisicao - novaDepAcumulada).toFixed(2));

      return {
        bemId: b.id,
        numeroPatrimonial: b.numeroPatrimonial,
        materialNome: b.materialNome,
        contaContabil: b.contaContabil,
        contaNome: conta.nome,
        vidaUtilAnos: conta.vidaUtilAnos,
        taxaAnual: conta.taxaDepreciacaoAnual * Number(fatorTurno || 1.0),
        valorAquisicao,
        depAnterior,
        quotaMensal: quotaAplicada,
        novaDepAcumulada,
        valorLiquidoContabil
      };
    });

    const totais = itensCalculados.reduce(
      (acc, i) => ({
        valorAquisicao: acc.valorAquisicao + i.valorAquisicao,
        depAnterior: acc.depAnterior + i.depAnterior,
        quotaMensal: acc.quotaMensal + i.quotaMensal,
        novaDepAcumulada: acc.novaDepAcumulada + i.novaDepAcumulada,
        valorLiquidoContabil: acc.valorLiquidoContabil + i.valorLiquidoContabil
      }),
      { valorAquisicao: 0, depAnterior: 0, quotaMensal: 0, novaDepAcumulada: 0, valorLiquidoContabil: 0 }
    );

    return {
      ug,
      competencia: comp,
      fatorTurno: Number(fatorTurno || 1.0),
      jaProcessada,
      itens: itensCalculados,
      totais
    };
  }

  processarDepreciacaoMensal(ugId = 'ug-1', fatorTurno = 1.0) {
    const sim = this.simularDepreciacaoMensal(ugId, fatorTurno);
    if (sim.jaProcessada) {
      return { ok: false, error: `A depreciação da competência ${sim.competencia} já foi contabilizada para esta U.G.` };
    }
    if (sim.itens.length === 0) {
      return { ok: false, error: 'Não há bens elegíveis com saldo depreciável nesta competência.' };
    }

    const db = this._readDB();
    const session = this.getSession();

    for (const item of sim.itens) {
      const bem = db.bens.find((b) => b.id === item.bemId);
      if (!bem) continue;
      bem.depreciacaoAcumulada = item.novaDepAcumulada;
      bem.historico.unshift({
        data: new Date().toISOString(),
        evento: `Depreciação Mensal (${sim.competencia})`,
        detalhe: `Quota: R$ ${item.quotaMensal.toFixed(2)} | Acumulada: R$ ${item.novaDepAcumulada.toFixed(2)} | Líquido: R$ ${item.valorLiquidoContabil.toFixed(2)}`,
        usuario: session ? session.nome : 'Contabilidade'
      });
    }

    db.depreciacoesProcessadas.unshift({
      id: 'dep-' + Date.now(),
      ugId: sim.ug.id,
      competencia: sim.competencia,
      fatorTurno: sim.fatorTurno,
      totalQuotaMensal: sim.totais.quotaMensal,
      quantidadeBens: sim.itens.length,
      dataProcessamento: new Date().toISOString(),
      usuario: session ? session.nome : 'Contabilidade'
    });

    this._registrarAuditoria(db, {
      acao: 'CONTABILIZACAO_DEPRECIACAO',
      entidade: 'CalculoDepreciacao',
      registroId: sim.competencia,
      detalhes: `Depreciação mensal (${sim.competencia}) processada para ${sim.itens.length} bem(ns) — Encargo total: R$ ${sim.totais.quotaMensal.toFixed(2)}.`
    });

    this._writeDB(db);
    return { ok: true, data: sim };
  }

  // --- CONTABILIDADE E FECHAMENTO RMB ---
  calcularRMB(ugId = 'ug-1', competencia = null) {
    const db = this._readDB();
    const ug = this.getUGAtiva(ugId);
    const compAlvo = competencia || ug.anoMesAberto;

    const linhas = db.planoContas.map((conta) => {
      const bensAnteriores = db.bens.filter(
        (b) =>
          b.ugId === ug.id &&
          b.tipoBem === 'PROPRIO_CONTABILIZADO' &&
          b.contaContabil === conta.codigo &&
          b.competenciaEntrada < compAlvo &&
          (!b.competenciaBaixa || b.competenciaBaixa >= compAlvo)
      );
      const saldoAnterior =
        Number(conta.saldoAnteriorNov2026 || 0) +
        bensAnteriores.reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);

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

      // Saídas contábeis por Baixa Autorizada na competência
      const saidas = db.bens
        .filter(
          (b) =>
            b.ugId === ug.id &&
            b.tipoBem === 'PROPRIO_CONTABILIZADO' &&
            b.contaContabil === conta.codigo &&
            b.status === 'BAIXADO' &&
            b.competenciaBaixa === compAlvo
        )
        .reduce((acc, b) => acc + Number(b.valorAquisicao || 0), 0);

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

  resetarHomologacao() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
    return { ok: true };
  }
}

export const storageService = new StorageService();
