import Link from 'next/link';
import { q } from '@/lib/db';
import { brl, data, nomeMes, mesAtual, addMes, hoje } from '@/lib/format';
import Modal from '@/components/Modal';
import ConfirmButton from '@/components/ConfirmButton';
import { salvarParcelada, excluirParcelada } from '../actions';

export const metadata = { title: 'Compras parceladas' };

function Campos({ p = {} }) {
  return (
    <div className="form">
      {p.id && <input type="hidden" name="id" value={p.id} />}
      <label className="fld full"><span>O que comprou</span><input name="descricao" required defaultValue={p.descricao || ''} placeholder="Ex.: Geladeira, Passagem, Curso" /></label>
      <label className="fld"><span>Valor total (R$)</span><input name="valor_total" type="number" step="0.01" min="0" defaultValue={p.valor_total ?? ''} placeholder="Ex.: 1800,00" /></label>
      <label className="fld"><span>Nº de parcelas</span><input name="parcelas" type="number" min="1" max="48" required defaultValue={p.parcelas ?? 6} /></label>
      <label className="fld"><span>Ou o valor de cada parcela (R$)</span><input name="valor_parcela" type="number" step="0.01" min="0" placeholder="Se não souber o total" /></label>
      <label className="fld"><span>1ª parcela cai na fatura de</span><input name="primeiro_mes" type="month" required defaultValue={p.primeiro_mes || addMes(mesAtual(), 1)} /></label>
      <label className="fld"><span>Data da compra</span><input name="data_compra" type="date" defaultValue={p.data_compra || hoje()} /></label>
      <p className="small full" style={{ margin: 0 }}>Cada parcela entra no bloco <strong>Cartão XP</strong> do mês dela, com o número (1/6, 2/6…). Ao editar, as parcelas já pagas não mudam.</p>
    </div>
  );
}

export default async function ParceladasPage() {
  const compras = await q(`SELECT p.*,
      (SELECT count(*)::int FROM pf_lancamentos l WHERE l.parcelado_id = p.id AND l.feito) AS pagas,
      (SELECT coalesce(sum(l.valor), 0) FROM pf_lancamentos l WHERE l.parcelado_id = p.id AND NOT l.feito) AS falta
    FROM pf_parceladas p ORDER BY p.primeiro_mes DESC, p.id DESC`);
  const atual = mesAtual();
  const ativas = compras.filter((c) => addMes(c.primeiro_mes, c.parcelas - 1) >= atual);
  const faltaTotal = compras.reduce((s, c) => s + Number(c.falta), 0);
  const noMes = ativas.filter((c) => c.primeiro_mes <= atual).reduce((s, c) => s + Number(c.valor_total) / c.parcelas, 0);

  return (
    <>
      <div className="stats">
        <div className="card stat"><span className="lbl">Compras em andamento</span><span className="val">{ativas.length}</span><span className="hint">{compras.length} no total</span></div>
        <div className="card stat"><span className="lbl">Parcelas neste mês</span><span className="val">{brl(noMes)}</span><span className="hint">{nomeMes(atual)}</span></div>
        <div className="card stat"><span className="lbl">Ainda falta pagar</span><span className="val wrn">{brl(faltaTotal)}</span><span className="hint">somando todas as parcelas em aberto</span></div>
      </div>

      <section className="card pad">
        <div className="card-head">
          <h2>Compras parceladas no cartão</h2>
          <Modal titulo="Nova compra parcelada" botao="+ Compra parcelada" classe="btn primary" action={salvarParcelada} enviar="Lançar parcelas"><Campos /></Modal>
        </div>
        {compras.length ? (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Compra</th><th className="r">Total</th><th className="r">Parcela</th><th>Fatura</th><th>Pagas</th><th className="r">Falta</th><th></th></tr></thead>
              <tbody>
                {compras.map((c) => {
                  async function del() { 'use server'; await excluirParcelada(c.id); }
                  const fim = addMes(c.primeiro_mes, c.parcelas - 1);
                  return (
                    <tr key={c.id} style={fim < atual ? { opacity: 0.6 } : undefined}>
                      <td><strong>{c.descricao}</strong>{c.data_compra && <span className="sm">comprado em {data(c.data_compra)}</span>}</td>
                      <td className="r num">{brl(c.valor_total)}</td>
                      <td className="r num">{c.parcelas}× {brl(Number(c.valor_total) / c.parcelas)}</td>
                      <td className="small">{nomeMes(c.primeiro_mes)} a {nomeMes(fim)}</td>
                      <td>
                        <div className="small">{c.pagas} de {c.parcelas}</div>
                        <div className="bar" style={{ marginTop: 4, minWidth: 80 }}><i style={{ width: `${Math.round((c.pagas / c.parcelas) * 100)}%` }} /></div>
                      </td>
                      <td className={'r num ' + (Number(c.falta) > 0 ? 'wrn' : 'pos')}>{Number(c.falta) > 0 ? brl(c.falta) : 'Quitada'}</td>
                      <td className="r" style={{ whiteSpace: 'nowrap' }}>
                        <Modal titulo="Editar compra parcelada" botao="Editar" classe="btn sm" action={salvarParcelada} extraFoot={<ConfirmButton action={del} />}><Campos p={c} /></Modal>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="small">Nenhuma compra parcelada ainda. Clique em “+ Compra parcelada”: você lança uma vez e as parcelas aparecem sozinhas no Cartão XP de cada mês, em <Link href="/pessoal">Mês a mês</Link>.</p>
        )}
        <p className="small" style={{ marginTop: 12 }}>Para marcar uma parcela como paga, use a coluna “Pago?” no Cartão XP do mês. Excluir uma compra tira as parcelas que ainda não foram pagas.</p>
      </section>
    </>
  );
}
