'use server';
import { revalidatePath } from 'next/cache';
import { q } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { mesAtual, addMes } from '@/lib/format';
import { TIPOS, linhasDoProximoMes, interpretarPlanilha } from '@/lib/pessoal';
import { lerXlsx, dataExcel } from '@/lib/xlsx-lite';

const TIPOS_OK = new Set([...TIPOS.map((t) => t.id), 'extra', 'extra_entrada']);
const mesOk = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ''));
const dataOk = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? d : null);

async function gravarLinhas(mes, linhas) {
  await q('DELETE FROM pf_lancamentos WHERE mes = $1', [mes]);
  const validas = linhas.filter((l) => TIPOS_OK.has(l.tipo) && (String(l.descricao || '').trim() || Number(l.valor)));
  if (!validas.length) return;
  const vals = [];
  const ph = validas.map((l, i) => {
    vals.push(mes, l.tipo, String(l.descricao || '').trim().slice(0, 200), Math.round((Number(String(l.valor).replace(',', '.')) || 0) * 100) / 100,
      !!l.feito, String(l.parcela || '').trim() || null, dataOk(l.data), String(l.obs || '').trim() || null, i, l.feito ? dataOk(l.pago_em) : null,
      Number(l.fixo_id) || null, Number(l.parcelado_id) || null);
    const b = i * 12;
    return `(${Array.from({ length: 12 }, (_, k) => `$${b + k + 1}`).join(',')})`;
  });
  await q(`INSERT INTO pf_lancamentos (mes, tipo, descricao, valor, feito, parcela, data, obs, ordem, pago_em, fixo_id, parcelado_id) VALUES ${ph.join(',')}`, vals);
}

async function gravarSaldo(mes, saldo) {
  const v = saldo === '' || saldo == null ? null : Number(String(saldo).replace(',', '.'));
  await q(`INSERT INTO pf_meses (mes, saldo_inicial) VALUES ($1, $2) ON CONFLICT (mes) DO UPDATE SET saldo_inicial = EXCLUDED.saldo_inicial`,
    [mes, Number.isFinite(v) ? v : null]);
}

/** Salva o mês inteiro (as linhas da tela substituem as do banco). */
export async function salvarMesPessoal(mes, dados) {
  await exigir('pessoal');
  if (!mesOk(mes)) return { erro: 'Mês inválido.' };
  await gravarLinhas(mes, Array.isArray(dados?.linhas) ? dados.linhas : []);
  if (dados && 'saldoManual' in dados) await gravarSaldo(mes, dados.saldoManual);
  // Sem revalidatePath: a tela já está com os dados e o salvamento é automático enquanto você digita.
  return { ok: true };
}

/** Começa o mês com as contas fixas e as próximas parcelas do último mês preenchido. */
export async function comecarMesPessoal(mes) {
  await exigir('pessoal');
  if (!mesOk(mes)) return { erro: 'Mês inválido.' };
  // Os fixos (que entram sozinhos) não contam: o mês ainda pode ser começado
  const ja = await q('SELECT 1 FROM pf_lancamentos WHERE mes = $1 AND fixo_id IS NULL AND parcelado_id IS NULL LIMIT 1', [mes]);
  if (ja.length) return { erro: 'Este mês já tem lançamentos.' };
  const fixosDoMes = await q('SELECT * FROM pf_lancamentos WHERE mes = $1 AND (fixo_id IS NOT NULL OR parcelado_id IS NOT NULL) ORDER BY ordem, id', [mes]);
  const ant = await q('SELECT max(mes) AS m FROM pf_lancamentos WHERE mes < $1', [mes]);
  if (!ant[0]?.m) return { erro: 'Nenhum mês anterior preenchido.' };
  const linhas = await q('SELECT * FROM pf_lancamentos WHERE mes = $1 ORDER BY ordem, id', [ant[0].m]);
  // Do mês anterior não vêm os fixos (eles já estão neste mês)
  await gravarLinhas(mes, [...linhasDoProximoMes(linhas.filter((l) => !l.fixo_id && !l.parcelado_id)), ...fixosDoMes]);
  revalidatePath('/pessoal');
  return { ok: true, de: ant[0].m };
}

/** Importa a 000_PLANILHA (.xlsx). Os meses que vierem com lançamentos substituem os do sistema. */
export async function importarPlanilhaPessoal(fd) {
  await exigir('pessoal');
  const arq = fd.get('arquivo');
  if (!arq || typeof arq === 'string' || !arq.size) return { erro: 'Escolha o arquivo .xlsx da planilha.' };
  if (arq.size > 5 * 1024 * 1024) return { erro: 'Arquivo muito grande (máx. 5 MB).' };
  let meses;
  try {
    meses = interpretarPlanilha(lerXlsx(Buffer.from(await arq.arrayBuffer())), dataExcel);
  } catch {
    return { erro: 'Não consegui ler este arquivo. Ele precisa ser .xlsx (no Google Sheets: Arquivo → Fazer download → Microsoft Excel).' };
  }
  if (!meses.length) return { erro: 'Não encontrei abas de mês (ex.: "Novembro 2026") com lançamentos.' };
  for (const m of meses) {
    await gravarLinhas(m.mes, m.linhas);
    await gravarSaldo(m.mes, m.saldoManual);
  }
  revalidatePath('/pessoal');
  return { ok: true, meses: meses.map((m) => m.mes), linhas: meses.reduce((s, m) => s + m.linhas.length, 0) };
}

/** Salva a lista de lançamentos fixos. Mudar o valor atualiza os meses de agora em diante que ainda não foram pagos. */
export async function salvarFixos(lista) {
  await exigir('pessoal');
  const atual = mesAtual();
  const ids = [];
  for (const [i, f] of (Array.isArray(lista) ? lista : []).entries()) {
    const descricao = String(f.descricao || '').trim().slice(0, 200);
    if (!descricao || !TIPOS_OK.has(f.tipo) || !mesOk(f.desde)) continue;
    const valor = Math.round((Number(String(f.valor ?? '').replace(',', '.')) || 0) * 100) / 100;
    const ate = mesOk(f.ate) ? f.ate : null;
    if (f.id) {
      await q('UPDATE pf_fixos SET tipo=$2, descricao=$3, valor=$4, desde=$5, ate=$6, ativo=$7, ordem=$8 WHERE id=$1', [f.id, f.tipo, descricao, valor, f.desde, ate, f.ativo !== false, i]);
      await q('UPDATE pf_lancamentos SET descricao=$2, valor=$3 WHERE fixo_id=$1 AND mes >= $4 AND NOT feito', [f.id, descricao, valor, atual]);
      ids.push(Number(f.id));
    } else {
      const r = await q('INSERT INTO pf_fixos (tipo, descricao, valor, desde, ate, ativo, ordem) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id', [f.tipo, descricao, valor, f.desde, ate, f.ativo !== false, i]);
      ids.push(r[0].id);
    }
  }
  // Fixos removidos da lista: param de entrar nos próximos meses (o que já foi lançado fica)
  const todos = await q('SELECT id FROM pf_fixos');
  for (const t of todos) if (!ids.includes(t.id)) await q('UPDATE pf_fixos SET ativo = false WHERE id = $1', [t.id]);
  revalidatePath('/pessoal');
  return { ok: true };
}


/** Coloca de novo no mês os fixos que foram apagados dele. */
export async function reporFixosNoMes(mes) {
  await exigir('pessoal');
  if (!mesOk(mes)) return { erro: 'Mês inválido.' };
  await q(`DELETE FROM pf_fixos_aplicados a WHERE a.mes = $1
    AND NOT EXISTS (SELECT 1 FROM pf_lancamentos l WHERE l.fixo_id = a.fixo_id AND l.mes = a.mes)`, [mes]);
  revalidatePath('/pessoal');
  return { ok: true };
}

/** Valor de cada parcela: divisão em centavos, a diferença do arredondamento vai na última. */
function valoresParcelas(total, n) {
  const c = Math.round(total * 100);
  const base = Math.floor(c / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? c - base * (n - 1) : base) / 100);
}

/** Lança as parcelas que ainda não foram pagas (as pagas ficam como estão). */
async function lancarParcelas(p) {
  const pagas = await q('SELECT parcela FROM pf_lancamentos WHERE parcelado_id = $1 AND feito', [p.id]);
  const jaPagas = new Set(pagas.map((x) => x.parcela));
  await q('DELETE FROM pf_lancamentos WHERE parcelado_id = $1 AND NOT feito', [p.id]);
  const valores = valoresParcelas(Number(p.valor_total), Number(p.parcelas));
  for (let i = 0; i < p.parcelas; i++) {
    const parcela = `${i + 1}/${p.parcelas}`;
    if (jaPagas.has(parcela)) continue;
    const mes = addMes(p.primeiro_mes, i);
    // Notinha: vencimento no dia escolhido de cada mês (ajustado ao fim do mês). Cartão: vence com a fatura.
    let venc = null;
    if (p.tipo === 'conta' && p.dia_venc) {
      const [y, m] = mes.split('-').map(Number);
      const ult = new Date(Date.UTC(y, m, 0)).getUTCDate();
      venc = `${mes}-${String(Math.min(p.dia_venc, ult)).padStart(2, '0')}`;
    }
    await q(`INSERT INTO pf_lancamentos (mes, tipo, descricao, valor, feito, parcela, ordem, parcelado_id, data)
      VALUES ($1, $2, $3, $4, false, $5, 800, $6, $7)`, [mes, p.tipo === 'conta' ? 'conta' : 'cartao', p.descricao, valores[i], parcela, p.id, venc]);
  }
}

export async function salvarParcelada(fd) {
  await exigir('pessoal');
  const id = Number(fd.get('id')) || null;
  const descricao = String(fd.get('descricao') || '').trim().slice(0, 200);
  const parcelas = Math.round(Number(fd.get('parcelas')) || 0);
  let total = Number(String(fd.get('valor_total') || '').replace(',', '.')) || 0;
  const porParcela = Number(String(fd.get('valor_parcela') || '').replace(',', '.')) || 0;
  if (!total && porParcela && parcelas) total = Math.round(porParcela * parcelas * 100) / 100;
  const primeiro = String(fd.get('primeiro_mes') || '');
  const dataCompra = dataOk(String(fd.get('data_compra') || ''));
  const tipo = fd.get('tipo') === 'conta' ? 'conta' : 'cartao';
  const diaVenc = Math.min(31, Math.max(1, Number(fd.get('dia_venc')) || 0)) || null;
  if (!descricao) return { erro: 'Informe o que foi comprado.' };
  if (!(parcelas >= 1 && parcelas <= 48)) return { erro: 'Número de parcelas entre 1 e 48.' };
  if (!(total > 0)) return { erro: 'Informe o valor total ou o valor de cada parcela.' };
  if (!mesOk(primeiro)) return { erro: 'Informe o mês da 1ª parcela.' };
  let p;
  if (id) p = (await q('UPDATE pf_parceladas SET descricao=$2, valor_total=$3, parcelas=$4, primeiro_mes=$5, data_compra=$6, tipo=$7, dia_venc=$8 WHERE id=$1 RETURNING *', [id, descricao, total, parcelas, primeiro, dataCompra, tipo, diaVenc]))[0];
  else p = (await q('INSERT INTO pf_parceladas (descricao, valor_total, parcelas, primeiro_mes, data_compra, tipo, dia_venc) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *', [descricao, total, parcelas, primeiro, dataCompra, tipo, diaVenc]))[0];
  if (!p) return { erro: 'Compra não encontrada.' };
  await lancarParcelas(p);
  revalidatePath('/pessoal');
  revalidatePath('/pessoal/parceladas');
  return { ok: true };
}

/** Exclui a compra e as parcelas ainda não pagas (as pagas continuam nos meses). */
export async function excluirParcelada(id) {
  await exigir('pessoal');
  await q('DELETE FROM pf_lancamentos WHERE parcelado_id = $1 AND NOT feito', [id]);
  await q('UPDATE pf_lancamentos SET parcelado_id = NULL WHERE parcelado_id = $1', [id]);
  await q('DELETE FROM pf_parceladas WHERE id = $1', [id]);
  revalidatePath('/pessoal');
  revalidatePath('/pessoal/parceladas');
}
