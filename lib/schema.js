// Estrutura do banco de dados. Roda automaticamente na primeira conexão:
// cria o que estiver faltando e não apaga nada.
// Datas são guardadas como texto no formato AAAA-MM-DD.

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    cargo TEXT,
    papel TEXT NOT NULL DEFAULT 'membro',
    abas TEXT[] NOT NULL DEFAULT '{}',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS clientes (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL,
    telefone TEXT, email TEXT, documento TEXT, nascimento TEXT,
    endereco TEXT, cidade TEXT, origem TEXT, profissao TEXT,
    pasta_drive TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS projetos (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    nome TEXT NOT NULL,
    tipo TEXT, area DOUBLE PRECISION, endereco_obra TEXT,
    status TEXT NOT NULL DEFAULT 'andamento',
    cor TEXT NOT NULL DEFAULT '#7C847A',
    valor DOUBLE PRECISION, inicio TEXT, previsao TEXT,
    pasta_drive TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS etapas (
    id SERIAL PRIMARY KEY,
    projeto_id INTEGER NOT NULL REFERENCES projetos(id) ON DELETE CASCADE,
    ordem INTEGER NOT NULL DEFAULT 0,
    nome TEXT NOT NULL,
    inicio TEXT, prazo TEXT,
    status TEXT NOT NULL DEFAULT 'pendente',
    obs TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS contratos (
    id SERIAL PRIMARY KEY,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE CASCADE,
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    descricao TEXT, valor DOUBLE PRECISION,
    status TEXT NOT NULL DEFAULT 'rascunho',
    enviado_em TEXT, assinado_em TEXT, link TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS eventos (
    id SERIAL PRIMARY KEY,
    titulo TEXT NOT NULL,
    data TEXT NOT NULL, hora TEXT,
    tipo TEXT NOT NULL DEFAULT 'reuniao',
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE CASCADE,
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    local TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS receitas (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE SET NULL,
    descricao TEXT NOT NULL,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    vencimento TEXT NOT NULL,
    pago_em TEXT, forma TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS despesas (
    id SERIAL PRIMARY KEY,
    descricao TEXT NOT NULL,
    categoria TEXT, fornecedor TEXT,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE SET NULL,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    vencimento TEXT NOT NULL,
    pago_em TEXT, forma TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS notas_fiscais (
    id SERIAL PRIMARY KEY,
    numero TEXT,
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE SET NULL,
    receita_id INTEGER REFERENCES receitas(id) ON DELETE SET NULL,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    emissao TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'emitida',
    link TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS compras (
    id SERIAL PRIMARY KEY,
    fornecedor TEXT, descricao TEXT NOT NULL,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE SET NULL,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    data TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'orcado',
    pago_em TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS repasses (
    id SERIAL PRIMARY KEY,
    parceiro TEXT NOT NULL, descricao TEXT,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE SET NULL,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    vencimento TEXT NOT NULL,
    pago_em TEXT, forma TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS servicos (
    id SERIAL PRIMARY KEY,
    nome TEXT NOT NULL, descricao TEXT,
    unidade TEXT NOT NULL DEFAULT 'm²',
    valor DOUBLE PRECISION NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS orcamentos (
    id SERIAL PRIMARY KEY,
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    projeto_id INTEGER REFERENCES projetos(id) ON DELETE SET NULL,
    nome TEXT, tipo TEXT, area DOUBLE PRECISION,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'rascunho',
    data TEXT NOT NULL,
    dados JSONB NOT NULL DEFAULT '{}',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS config (
    chave TEXT PRIMARY KEY,
    valor JSONB NOT NULL
  )`,
  `ALTER TABLE clientes ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE projetos ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE contratos ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE eventos ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE eventos ADD COLUMN IF NOT EXISTS hora_fim TEXT`,
  `ALTER TABLE eventos ADD COLUMN IF NOT EXISTS concluido BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE eventos ADD COLUMN IF NOT EXISTS etapa_id INTEGER REFERENCES etapas(id) ON DELETE SET NULL`,
  `ALTER TABLE receitas ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE despesas ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE notas_fiscais ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE compras ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE repasses ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE servicos ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE orcamentos ADD COLUMN IF NOT EXISTS exemplo BOOLEAN NOT NULL DEFAULT FALSE`,
  `CREATE TABLE IF NOT EXISTS kit_unidades (
    id SERIAL PRIMARY KEY,
    grupo TEXT NOT NULL,
    numero INTEGER NOT NULL DEFAULT 1,
    endereco TEXT, locador TEXT,
    inquilino TEXT, telefone TEXT, documento TEXT,
    aluguel DOUBLE PRECISION NOT NULL DEFAULT 0,
    vencimento_dia INTEGER,
    inicio TEXT, fim TEXT,
    franquia_kwh DOUBLE PRECISION NOT NULL DEFAULT 150,
    valor_kwh DOUBLE PRECISION NOT NULL DEFAULT 0.966,
    uc_agua TEXT, pasta_drive TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS kit_leituras (
    id SERIAL PRIMARY KEY,
    unidade_id INTEGER NOT NULL REFERENCES kit_unidades(id) ON DELETE CASCADE,
    data_anterior TEXT, leitura_anterior DOUBLE PRECISION NOT NULL DEFAULT 0,
    data_atual TEXT NOT NULL, leitura_atual DOUBLE PRECISION NOT NULL DEFAULT 0,
    valor_kwh DOUBLE PRECISION NOT NULL DEFAULT 0,
    franquia_kwh DOUBLE PRECISION NOT NULL DEFAULT 150,
    pago_em TEXT, obs TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE kit_unidades ADD COLUMN IF NOT EXISTS qualificacao TEXT`,
  `ALTER TABLE kit_unidades ADD COLUMN IF NOT EXISTS rg TEXT`,
  `ALTER TABLE kit_unidades ADD COLUMN IF NOT EXISTS cpf TEXT`,
  `ALTER TABLE kit_unidades ADD COLUMN IF NOT EXISTS contrato JSONB`,
  `ALTER TABLE kit_unidades ADD COLUMN IF NOT EXISTS vistoria JSONB`,
  `ALTER TABLE kit_unidades ADD COLUMN IF NOT EXISTS complemento TEXT`,
  // Uma vez só: cada projeto existente ganha uma cor diferente (na ordem em que foram criados)
  `UPDATE projetos p SET cor = (ARRAY['#7C847A','#A0826D','#4F6D8A','#B5727A','#8C7AA0','#B8913F','#4E8577','#9A5E4B','#6F7F8F','#7A8F4E','#A0607A','#5C5F99'])[((r.n - 1) % 12) + 1]
     FROM (SELECT id, row_number() OVER (ORDER BY (status = 'concluido'), id) AS n FROM projetos) r
     WHERE p.id = r.id AND NOT EXISTS (SELECT 1 FROM config WHERE chave = 'cores_projetos_v1')`,
  `INSERT INTO config (chave, valor) VALUES ('cores_projetos_v1', '1') ON CONFLICT (chave) DO NOTHING`,
  // Reajuste Equatorial Goiás de 22/10/2026 (+7,36% residencial): R$ 0,90 → R$ 0,966 por kWh. Roda uma única vez.
  `UPDATE kit_unidades SET valor_kwh = 0.966 WHERE NOT EXISTS (SELECT 1 FROM config WHERE chave = 'kwh_reajuste_2026_10')`,
  `INSERT INTO config (chave, valor) VALUES ('kwh_reajuste_2026_10', '0.966') ON CONFLICT (chave) DO NOTHING`,
  `CREATE TABLE IF NOT EXISTS pf_lancamentos (
    id SERIAL PRIMARY KEY,
    mes TEXT NOT NULL,
    tipo TEXT NOT NULL,
    descricao TEXT NOT NULL DEFAULT '',
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    feito BOOLEAN NOT NULL DEFAULT FALSE,
    parcela TEXT, data TEXT, obs TEXT,
    ordem INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS pf_lancamentos_mes_idx ON pf_lancamentos (mes)`,
  `ALTER TABLE pf_lancamentos ADD COLUMN IF NOT EXISTS pago_em TEXT`,
  `CREATE TABLE IF NOT EXISTS pf_meses (
    mes TEXT PRIMARY KEY,
    saldo_inicial DOUBLE PRECISION
  )`,
  // Lançamentos fixos (ex.: assinaturas no cartão): entram sozinhos em todo mês a partir de "desde"
  `CREATE TABLE IF NOT EXISTS pf_fixos (
    id SERIAL PRIMARY KEY,
    tipo TEXT NOT NULL,
    descricao TEXT NOT NULL,
    valor DOUBLE PRECISION NOT NULL DEFAULT 0,
    desde TEXT NOT NULL,
    ate TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ordem INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS pf_fixos_aplicados (
    fixo_id INTEGER NOT NULL REFERENCES pf_fixos(id) ON DELETE CASCADE,
    mes TEXT NOT NULL,
    PRIMARY KEY (fixo_id, mes)
  )`,
  `ALTER TABLE pf_lancamentos ADD COLUMN IF NOT EXISTS fixo_id INTEGER`,
  // Compras parceladas no cartão: cada parcela é lançada no mês dela
  `CREATE TABLE IF NOT EXISTS pf_parceladas (
    id SERIAL PRIMARY KEY,
    descricao TEXT NOT NULL,
    valor_total DOUBLE PRECISION NOT NULL,
    parcelas INTEGER NOT NULL,
    primeiro_mes TEXT NOT NULL,
    data_compra TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE pf_lancamentos ADD COLUMN IF NOT EXISTS parcelado_id INTEGER`,
  `ALTER TABLE pf_parceladas ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'cartao'`,
  `ALTER TABLE pf_parceladas ADD COLUMN IF NOT EXISTS dia_venc INTEGER`,
  // Uma vez só: assinaturas do cartão a partir de janeiro/2027 (valores são preenchidos na tela)
  `INSERT INTO pf_fixos (tipo, descricao, valor, desde, ordem)
     SELECT 'cartao', d, 0, '2027-01', o FROM (VALUES ('Apple Store', 1), ('Claude', 2), ('Chat', 3), ('HBO', 4)) v(d, o)
     WHERE NOT EXISTS (SELECT 1 FROM config WHERE chave = 'pf_fixos_v1')`,
  `INSERT INTO config (chave, valor) VALUES ('pf_fixos_v1', '1') ON CONFLICT (chave) DO NOTHING`,
  // Uma vez só: janeiro/2027 volta a receber os fixos que foram apagados (entram de novo ao abrir o mês)
  `DELETE FROM pf_fixos_aplicados a WHERE a.mes = '2027-01'
     AND NOT EXISTS (SELECT 1 FROM pf_lancamentos l WHERE l.fixo_id = a.fixo_id AND l.mes = a.mes)
     AND NOT EXISTS (SELECT 1 FROM config WHERE chave = 'pf_fixos_jan27_v1')`,
  `INSERT INTO config (chave, valor) VALUES ('pf_fixos_jan27_v1', '1') ON CONFLICT (chave) DO NOTHING`,
  // Uma vez só: as entradas de janeiro/2027 passam a se repetir todo mês a partir de fevereiro/2027
  `INSERT INTO pf_fixos (tipo, descricao, valor, desde, ordem)
     SELECT 'entrada', l.descricao, l.valor, '2027-02', 100 + l.ordem FROM pf_lancamentos l
     WHERE l.mes = '2027-01' AND l.tipo = 'entrada' AND l.fixo_id IS NULL AND l.parcelado_id IS NULL AND l.valor > 0
       AND NOT EXISTS (SELECT 1 FROM config WHERE chave = 'pf_entradas_jan27_v1')`,
  `INSERT INTO config (chave, valor) VALUES ('pf_entradas_jan27_v1', '1') ON CONFLICT (chave) DO NOTHING`,
  `CREATE INDEX IF NOT EXISTS etapas_prazo_idx ON etapas (prazo)`,
  `CREATE INDEX IF NOT EXISTS receitas_venc_idx ON receitas (vencimento)`,
  `CREATE INDEX IF NOT EXISTS despesas_venc_idx ON despesas (vencimento)`,
];
