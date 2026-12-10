export const INITIAL_DB = {
  meta: {
    versao: '2.0.0-homologacao',
    orgao: { codigo: '001', sigla: 'ALEPE', nome: 'Assembleia Legislativa do Estado' }
  },
  usuarios: [
    {
      id: 'usr-1',
      matricula: '10452',
      nome: 'Davi Salles',
      cargo: 'Analista de Processos e Sistemas',
      perfil: 'ADMIN_PATRIMONIO',
      perfilLabel: 'Gestor Patrimonial (Acesso Total)',
      ugPadraoId: 'ug-1'
    },
    {
      id: 'usr-2',
      matricula: '10891',
      nome: 'Manuella Costa',
      cargo: 'Chefe de Seção de Patrimônio',
      perfil: 'OPERADOR_PATRIMONIO',
      perfilLabel: 'Operador de Tombamento e Movimentação',
      ugPadraoId: 'ug-1'
    },
    {
      id: 'usr-3',
      matricula: '11204',
      nome: 'Paulo Henrique',
      cargo: 'Coordenador de TI',
      perfil: 'CONSIGNATARIO',
      perfilLabel: 'Responsável de Setor (Solicitante / Aceite)',
      ugPadraoId: 'ug-1'
    }
  ],
  unidadesGestoras: [
    {
      id: 'ug-1',
      codigo: '010101',
      nome: 'UG Sede Administrativa',
      anoMesAberto: '202612',
      mesesFechados: ['202610', '202611']
    },
    {
      id: 'ug-2',
      codigo: '010102',
      nome: 'UG Anexo Legislativo',
      anoMesAberto: '202612',
      mesesFechados: ['202610', '202611']
    }
  ],
  unidadesAdministrativas: [
    { id: 'ua-1', ugId: 'ug-1', codigo: 'UA-01', sigla: 'DGPAT', nome: 'Departamento de Gestão Patrimonial', responsavel: 'Manuella Costa', bloqueado: false },
    { id: 'ua-2', ugId: 'ug-1', codigo: 'UA-02', sigla: 'COTIC', nome: 'Coordenadoria de Tecnologia da Informação', responsavel: 'Paulo Henrique', bloqueado: false },
    { id: 'ua-3', ugId: 'ug-1', codigo: 'UA-03', sigla: 'ALMOX', nome: 'Divisão de Almoxarifado Central', responsavel: 'Alexandre Lima', bloqueado: false }
  ],
  unidadesLocalizacao: [
    { id: 'ul-1', ugId: 'ug-1', uaId: 'ua-3', codigo: 'UL-001', nome: 'Depósito Central — Bens em Distribuição', responsavel: 'Alexandre Lima', endereco: 'Ed. Sede, Subsolo, Sala 04', bloqueado: false },
    { id: 'ul-2', ugId: 'ug-1', uaId: 'ua-2', codigo: 'UL-002', nome: 'Sala de Infraestrutura e Redes — COTIC', responsavel: 'Paulo Henrique', endereco: 'Ed. Sede, 2º Andar, Sala 205', bloqueado: false },
    { id: 'ul-3', ugId: 'ug-1', uaId: 'ua-1', codigo: 'UL-003', nome: 'Seção de Controle Patrimonial', responsavel: 'Manuella Costa', endereco: 'Ed. Sede, 1º Andar, Sala 102', bloqueado: false }
  ],
  planoContas: [
    { codigo: '142123500', nome: 'Equipamentos de Processamento de Dados', vidaUtilAnos: 5, taxaDepreciacaoAnual: 20, saldoAnteriorNov2026: 184500.00 },
    { codigo: '142124200', nome: 'Mobiliário em Geral', vidaUtilAnos: 10, taxaDepreciacaoAnual: 10, saldoAnteriorNov2026: 96200.00 },
    { codigo: '142123300', nome: 'Equipamentos para Áudio, Vídeo e Foto', vidaUtilAnos: 10, taxaDepreciacaoAnual: 10, saldoAnteriorNov2026: 42800.00 },
    { codigo: '142122800', nome: 'Máquinas e Equipamentos Energéticos', vidaUtilAnos: 10, taxaDepreciacaoAnual: 10, saldoAnteriorNov2026: 65000.00 },
    { codigo: '142129200', nome: 'Bens Móveis em Almoxarifado (Conta Transitória)', vidaUtilAnos: 0, taxaDepreciacaoAnual: 0, saldoAnteriorNov2026: 0.00 }
  ],
  intervalosPatrimoniais: [
    { id: 'int-1', ugId: 'ug-1', tipo: 'EMPLAQUETADO', prefixo: '', inicio: 1, fim: 499999, ultimoUsado: 1005, obrigatorio: true },
    { id: 'int-2', ugId: 'ug-1', tipo: 'CONTROLADO', prefixo: 'CTRL-', inicio: 700000, fim: 799999, ultimoUsado: 700002, obrigatorio: false },
    { id: 'int-3', ugId: 'ug-1', tipo: 'BIBLIOGRAFICO', prefixo: 'B', inicio: 520000, fim: 599999, ultimoUsado: 520000, obrigatorio: true }
  ],
  catalogoMateriais: [
    {
      codigo: '100010395',
      grupo: '70 - Equipamentos de TI',
      nome: 'MICROCOMPUTADOR PORTÁTIL (NOTEBOOK)',
      contaContabil: '142123500',
      unidadeMedida: 'UN',
      emplaquetavel: true,
      caracteristicasObrigatorias: ['Marca', 'Modelo', 'Número de Série', 'Processador / Memória'],
      bloqueado: false
    },
    {
      codigo: '100011326',
      grupo: '71 - Mobiliário',
      nome: 'CADEIRA GIRATÓRIA ERGONÔMICA COM BRAÇOS',
      contaContabil: '142124200',
      unidadeMedida: 'UN',
      emplaquetavel: true,
      caracteristicasObrigatorias: ['Marca', 'Cor / Acabamento'],
      bloqueado: false
    },
    {
      codigo: '100013491',
      grupo: '58 - Áudio e Vídeo',
      nome: 'MONITOR LED 27 POLEGADAS 4K',
      contaContabil: '142123300',
      unidadeMedida: 'UN',
      emplaquetavel: true,
      caracteristicasObrigatorias: ['Marca', 'Modelo', 'Número de Série'],
      bloqueado: false
    },
    {
      codigo: '100015800',
      grupo: '61 - Energia',
      nome: 'NOBREAK SENOIDAL 3000VA',
      contaContabil: '142122800',
      unidadeMedida: 'UN',
      emplaquetavel: true,
      caracteristicasObrigatorias: ['Marca', 'Modelo', 'Número de Série'],
      bloqueado: false
    }
  ],
  fornecedores: [
    { id: 'forn-1', cnpj: '04.828.784/0001-00', razaoSocial: 'Acesso Informática e Soluções Ltda', cidade: 'Recife/PE' },
    { id: 'forn-2', cnpj: '12.450.910/0001-33', razaoSocial: 'Norte Office Mobiliário Corporativo S.A.', cidade: 'Olinda/PE' },
    { id: 'forn-3', cnpj: '33.102.889/0001-77', razaoSocial: 'Energia Segura Equipamentos Elétricos Ltda', cidade: 'Recife/PE' }
  ],
  orgaosExternos: [
    { id: 'org-ext-1', cnpj: '09.771.230/0001-18', nome: 'Associação Beneficente Educação e Cidadania', sigla: 'ABEC', cidade: 'Recife/PE' },
    { id: 'org-ext-2', cnpj: '10.572.048/0001-28', nome: 'Secretaria Estadual de Administração — Central de Bens', sigla: 'SAD-PE', cidade: 'Recife/PE' }
  ],
  roteirosBaixa: [
    {
      tipoBaixa: 'DOACAO',
      nome: 'Roteiro Padrão para Doação (Decreto 99.658/90)',
      etapas: [
        'Selecionar bens inservíveis/ociosos para baixa',
        'Emitir laudo técnico de avaliação e classificação',
        'Instruir processo administrativo e termo de doação',
        'Autorização formal da Diretoria Administrativa',
        'Assinatura do Termo de Baixa e entrega ao donatário',
        'Contabilização e arquivo do processo'
      ]
    },
    {
      tipoBaixa: 'INUTILIZACAO',
      nome: 'Roteiro Padrão para Inutilização / Descarte Ecológico',
      etapas: [
        'Vistoria técnica comprovando inviabilidade econômica (>50%)',
        'Retirada de peças/componentes aproveitáveis',
        'Lavratura do Termo de Inutilização',
        'Autorização da autoridade competente',
        'Destinação ambientalmente adequada e baixa contábil'
      ]
    },
    {
      tipoBaixa: 'ALIENACAO_VENDA',
      nome: 'Roteiro Padrão para Alienação / Leilão',
      etapas: [
        'Agrupamento de lotes antieconômicos/irrecuperáveis',
        'Avaliação de mercado por comissão especial',
        'Homologação do procedimento licitatório/leilão',
        'Comprovação de recolhimento financeiro e baixa'
      ]
    },
    {
      tipoBaixa: 'FURTO_ROUBO',
      nome: 'Roteiro Padrão para Extravio / Furto / Roubo',
      etapas: [
        'Registro de Boletim de Ocorrência e comunicação imediata',
        'Abertura de Sindicância / Processo de Apuração',
        'Parecer conclusivo sobre responsabilidade ou ressarcimento',
        'Autorização de descarga patrimonial'
      ]
    }
  ],
  bens: [
    {
      id: 'bem-1',
      numeroPatrimonial: '001001',
      numeroAntigo: 'ANT-8841',
      ugId: 'ug-1',
      ulId: 'ul-2',
      detentor: 'Paulo Henrique',
      materialCodigo: '100010395',
      materialNome: 'MICROCOMPUTADOR PORTÁTIL (NOTEBOOK)',
      contaContabil: '142123500',
      tipoBem: 'PROPRIO_CONTABILIZADO',
      tipoAquisicao: 'COMPRA',
      status: 'UTILIZADO',
      situacaoFisica: 'BOM',
      valorAquisicao: 7850.00,
      depreciacaoAcumulada: 130.83,
      dataAquisicao: '2026-10-15',
      dataContabilizacao: '2026-10-18',
      competenciaEntrada: '202610',
      competenciaBaixa: null,
      statusAnteriorBaixa: null,
      notaFiscal: 'NF-44910',
      empenho: '2026NE000412',
      fornecedorNome: 'Acesso Informática e Soluções Ltda',
      garantiaAte: '2029-10-15',
      caracteristicas: {
        'Marca': 'Dell',
        'Modelo': 'Latitude 5450',
        'Número de Série': 'BR-99812-DL',
        'Processador / Memória': 'Core Ultra 7 / 32GB RAM'
      },
      observacoes: [
        { data: '2026-10-18T10:30:00', autor: 'Davi Salles', finalidade: 'Recebimento Técnico', texto: 'Equipamento conferido pela COTIC e entregue com fonte original.' }
      ],
      historico: [
        { data: '2026-10-18T10:00:00', evento: 'Tombamento / Entrada', detalhe: 'Entrada via NF-44910 na UL-001', usuario: 'Davi Salles' },
        { data: '2026-10-20T14:15:00', evento: 'Transferência Interna', detalhe: 'Movimentado para UL-002 (COTIC) — Aceito por Paulo Henrique', usuario: 'Manuella Costa' }
      ]
    },
    {
      id: 'bem-2',
      numeroPatrimonial: '001002',
      numeroAntigo: '',
      ugId: 'ug-1',
      ulId: 'ul-2',
      detentor: 'Paulo Henrique',
      materialCodigo: '100013491',
      materialNome: 'MONITOR LED 27 POLEGADAS 4K',
      contaContabil: '142123300',
      tipoBem: 'PROPRIO_CONTABILIZADO',
      tipoAquisicao: 'COMPRA',
      status: 'UTILIZADO',
      situacaoFisica: 'BOM',
      valorAquisicao: 2490.00,
      depreciacaoAcumulada: 0,
      dataAquisicao: '2026-11-05',
      dataContabilizacao: '2026-11-06',
      competenciaEntrada: '202611',
      competenciaBaixa: null,
      statusAnteriorBaixa: null,
      notaFiscal: 'NF-45102',
      empenho: '2026NE000518',
      fornecedorNome: 'Acesso Informática e Soluções Ltda',
      garantiaAte: '2028-11-05',
      caracteristicas: {
        'Marca': 'LG',
        'Modelo': '27UP850N',
        'Número de Série': 'LG4K-77410'
      },
      observacoes: [],
      historico: [
        { data: '2026-11-06T09:20:00', evento: 'Tombamento / Entrada', detalhe: 'Entrada via NF-45102 na UL-002', usuario: 'Manuella Costa' }
      ]
    },
    {
      id: 'bem-3',
      numeroPatrimonial: '001003',
      numeroAntigo: '',
      ugId: 'ug-1',
      ulId: 'ul-1',
      detentor: 'Alexandre Lima',
      materialCodigo: '100011326',
      materialNome: 'CADEIRA GIRATÓRIA ERGONÔMICA COM BRAÇOS',
      contaContabil: '142124200',
      tipoBem: 'PROPRIO_CONTABILIZADO',
      tipoAquisicao: 'COMPRA',
      status: 'DISPONIVEL',
      situacaoFisica: 'BOM',
      valorAquisicao: 1650.00,
      depreciacaoAcumulada: 0,
      dataAquisicao: '2026-12-02',
      dataContabilizacao: '2026-12-02',
      competenciaEntrada: '202612',
      competenciaBaixa: null,
      statusAnteriorBaixa: null,
      notaFiscal: 'NF-8821',
      empenho: '2026NE000601',
      fornecedorNome: 'Norte Office Mobiliário Corporativo S.A.',
      garantiaAte: '2028-12-02',
      caracteristicas: {
        'Marca': 'Flexform',
        'Cor / Acabamento': 'Preta Tela Mesh'
      },
      observacoes: [],
      historico: [
        { data: '2026-12-02T11:00:00', evento: 'Tombamento / Entrada', detalhe: 'Entrada via NF-8821 no Depósito Central (UL-001)', usuario: 'Davi Salles' }
      ]
    },
    {
      id: 'bem-4',
      numeroPatrimonial: '001004',
      numeroAntigo: 'ANT-5519',
      ugId: 'ug-1',
      ulId: 'ul-3',
      detentor: 'Manuella Costa',
      materialCodigo: '100015800',
      materialNome: 'NOBREAK SENOIDAL 3000VA',
      contaContabil: '142122800',
      tipoBem: 'PROPRIO_CONTABILIZADO',
      tipoAquisicao: 'DOACAO',
      status: 'UTILIZADO',
      situacaoFisica: 'BOM',
      valorAquisicao: 4200.00,
      depreciacaoAcumulada: 0,
      dataAquisicao: '2026-12-04',
      dataContabilizacao: '2026-12-04',
      competenciaEntrada: '202612',
      competenciaBaixa: null,
      statusAnteriorBaixa: null,
      notaFiscal: 'TERMO-DOA-09/2026',
      empenho: 'EXTRA-ORÇAMENTÁRIO',
      fornecedorNome: 'Energia Segura Equipamentos Elétricos Ltda',
      garantiaAte: '2027-12-04',
      caracteristicas: {
        'Marca': 'APC',
        'Modelo': 'Smart-UPS 3000',
        'Número de Série': 'APC-3000-991'
      },
      observacoes: [],
      historico: [
        { data: '2026-12-04T15:40:00', evento: 'Tombamento / Doação', detalhe: 'Incorporação Extra-Orçamentária na UL-003', usuario: 'Davi Salles' }
      ]
    },
    {
      id: 'bem-5',
      numeroPatrimonial: '001005',
      numeroAntigo: 'ANT-3302',
      ugId: 'ug-1',
      ulId: 'ul-2',
      detentor: 'Paulo Henrique',
      materialCodigo: '100010395',
      materialNome: 'MICROCOMPUTADOR PORTÁTIL (NOTEBOOK)',
      contaContabil: '142123500',
      tipoBem: 'PROPRIO_CONTABILIZADO',
      tipoAquisicao: 'COMPRA',
      status: 'EXTRAVIADO',
      situacaoFisica: 'BOM',
      valorAquisicao: 5400.00,
      depreciacaoAcumulada: 90.00,
      dataAquisicao: '2026-10-10',
      dataContabilizacao: '2026-10-10',
      competenciaEntrada: '202610',
      competenciaBaixa: null,
      statusAnteriorBaixa: null,
      notaFiscal: 'NF-44800',
      empenho: '2026NE000390',
      fornecedorNome: 'Acesso Informática e Soluções Ltda',
      garantiaAte: '2028-10-10',
      caracteristicas: {
        'Marca': 'Lenovo',
        'Modelo': 'ThinkPad T14',
        'Número de Série': 'PF-44109-LN'
      },
      observacoes: [],
      historico: [
        { data: '2026-10-10T09:00:00', evento: 'Tombamento / Entrada', detalhe: 'Entrada via NF-44800', usuario: 'Davi Salles' },
        { data: '2026-11-28T17:00:00', evento: 'Modificação de Status', detalhe: 'Marcado como EXTRAVIADO na conferência prévia (disponível para teste de localização no Inventário)', usuario: 'Manuella Costa' }
      ]
    }
  ],
  transferencias: [
    {
      id: 'trf-1',
      numeroTermo: '2026000001',
      ugId: 'ug-1',
      competencia: '202612',
      modalidade: 'PERMANENTE',
      fluxo: 'AGENDADA',
      exigeAssinatura: true,
      status: 'PENDENTE_ACEITE',
      ulOrigemId: 'ul-1',
      ulDestinoId: 'ul-3',
      novoDetentor: 'Manuella Costa',
      dataTransferencia: '2026-12-08',
      previsaoRetorno: null,
      objetivo: 'Atendimento de posto de trabalho da Seção de Patrimônio',
      itens: ['001003'],
      criadoPor: 'Davi Salles',
      dataAceite: null,
      motivoRecusa: null
    }
  ],
  requisicoes: [
    {
      id: 'req-1',
      numero: 'REQ-2026-0001',
      ugId: 'ug-1',
      ulSolicitanteId: 'ul-2',
      solicitante: 'Paulo Henrique',
      dataSolicitacao: '2026-12-07',
      materialCodigo: '100011326',
      materialNome: 'CADEIRA GIRATÓRIA ERGONÔMICA COM BRAÇOS',
      quantidadeSolicitada: 2,
      quantidadeAtendida: 0,
      status: 'AGUARDANDO_ATENDIMENTO',
      requisicaoOrigemNumero: null,
      observacao: 'Novos postos de atendimento da equipe de suporte COTIC',
      dataAtendimento: null,
      atendidoPor: null,
      patrimoniosVinculados: [],
      transferenciaGeradaTermo: null
    }
  ],
  comissoesInventario: [
    {
      id: 'com-1',
      codigo: 'COM-2026-01',
      ugId: 'ug-1',
      nome: 'Comissão Permanente de Inventário Anual 2026',
      processo: '2026.00419-8',
      portaria: 'Portaria DGPAT nº 142/2026',
      dataFormacao: '2026-11-15',
      dataExtincao: '',
      integrantes: [
        { nome: 'Manuella Costa', presidente: true },
        { nome: 'Alexandre Lima', presidente: false },
        { nome: 'Davi Salles', presidente: false }
      ]
    }
  ],
  inventarios: [],
  baixas: [],
  depreciacoesProcessadas: [],
  auditLogs: [
    {
      id: 'log-1',
      dataHora: '2026-12-02T11:00:00',
      usuario: 'Davi Salles',
      perfil: 'ADMIN_PATRIMONIO',
      acao: 'ENTRADA_BEM',
      entidade: 'BemPatrimonial',
      registroId: '001003',
      detalhes: 'Tombamento realizado via NF-8821 (R$ 1.650,00)',
      antes: null,
      depois: { numeroPatrimonial: '001003', valorAquisicao: 1650.00, ulId: 'ul-1' }
    },
    {
      id: 'log-2',
      dataHora: '2026-12-08T16:10:00',
      usuario: 'Davi Salles',
      perfil: 'ADMIN_PATRIMONIO',
      acao: 'TRANSFERENCIA_AGENDADA',
      entidade: 'TransferenciaInterna',
      registroId: '2026000001',
      detalhes: 'Transferência agendada do bem 001003 para UL-003 aguardando assinatura eletrônica',
      antes: { ulId: 'ul-1', status: 'DISPONIVEL' },
      depois: { ulDestinoId: 'ul-3', status: 'PENDENTE_ACEITE' }
    }
  ]
};
