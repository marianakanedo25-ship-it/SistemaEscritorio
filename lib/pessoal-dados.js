import 'server-only';
import { q } from './db';
import { resumoMes } from './pessoal';

/**
 * Resumo de todos os meses com lançamentos, encadeando o saldo:
 * o saldo que vem do mês anterior é a sobra prevista dele, a não ser que você tenha digitado outro valor.
 */
export async function resumoDosMeses() {
  const [linhas, meses] = await Promise.all([
    q('SELECT mes, tipo, valor, feito FROM pf_lancamentos'),
    q('SELECT mes, saldo_inicial FROM pf_meses'),
  ]);
  const porMes = {};
  for (const l of linhas) (porMes[l.mes] ||= []).push(l);
  const manual = Object.fromEntries(meses.filter((m) => m.saldo_inicial != null).map((m) => [m.mes, Number(m.saldo_inicial)]));
  const todos = [...new Set([...Object.keys(porMes), ...Object.keys(manual)])].sort();
  const out = {};
  let anterior = 0;
  for (const mes of todos) {
    const ini = mes in manual ? manual[mes] : anterior;
    const r = resumoMes(porMes[mes] || [], ini);
    out[mes] = { ...r, manual: mes in manual, temLinhas: !!porMes[mes] };
    anterior = r.sobra;
  }
  return { meses: todos, resumo: out };
}

/** Saldo que chega ao mês `mes` (sobra prevista do último mês anterior com dados). */
export function saldoQueChega(dados, mes) {
  const antes = dados.meses.filter((m) => m < mes);
  return antes.length ? dados.resumo[antes[antes.length - 1]].sobra : 0;
}

/** Coloca no mês os lançamentos fixos que valem para ele e ainda não entraram (cada um entra uma vez por mês). */
export async function aplicarFixos(mes) {
  const fixos = await q(`SELECT f.* FROM pf_fixos f
    WHERE f.ativo AND f.desde <= $1 AND (f.ate IS NULL OR f.ate >= $1)
      AND NOT EXISTS (SELECT 1 FROM pf_fixos_aplicados a WHERE a.fixo_id = f.id AND a.mes = $1)
    ORDER BY f.ordem, f.id`, [mes]);
  for (const f of fixos) {
    // Se o mês já tem esse mesmo lançamento (ex.: copiado com "Começar o mês"), não duplica
    const igual = await q(`SELECT 1 FROM pf_lancamentos WHERE mes = $1 AND tipo = $2 AND lower(trim(descricao)) = lower(trim($3)) LIMIT 1`, [mes, f.tipo, f.descricao]);
    if (!igual.length) await q(`INSERT INTO pf_lancamentos (mes, tipo, descricao, valor, feito, ordem, fixo_id) VALUES ($1, $2, $3, $4, false, $5, $6)`,
      [mes, f.tipo, f.descricao, f.valor, (f.tipo === 'entrada' ? 0 : 900) + f.ordem, f.id]);
    await q('INSERT INTO pf_fixos_aplicados (fixo_id, mes) VALUES ($1, $2) ON CONFLICT DO NOTHING', [f.id, mes]);
  }
  return fixos.length;
}
