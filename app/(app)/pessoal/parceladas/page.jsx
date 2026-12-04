import Link from 'next/link';
import { q } from '@/lib/db';
import { brl, data, nomeMes, mesAtual, addMes, hoje } from '@/lib/format';
import Modal from '@/components/Modal';
import ConfirmButton from '@/components/ConfirmButton';
import { salvarParcelada, excluirParcelada } from '../actions';

export const metadata = { title: 'Compras parceladas' };

const FORMAS = {
  cartao: { titulo: 'No cartão de crédito', bloco: 'Cartão XP', novo: '+ Compra no cartão', mes: '1ª parcela cai na fatura de', proximo: 1 },
  conta: { titulo: 'Na notinha (sem cartão)', bloco: 'Contas', novo: '+ Compra na notinha', mes: '1ª parcela vence em', proximo: 0 },
};

function Campos({ p = {}, tipo }) {
  const f = FORMAS[tipo];
  return (
    <div className="form">
      {p.id && <input type="hidden" name="id" value={p.id} />}
      <input type="hidden" name="tipo" value={tipo} />
      <label className="fld full"><span>O que comprou {tipo === 'conta' ? '(e onde)' : ''}</span><input name="descricao" required defaultValue={p.descricao || ''} placeholder={tipo === 'conta' ? 'Ex.: Móveis — Loja Central' : 'Ex.: Geladeira, Passagem, Curso'} /></label>
      <label className="fld"><span>Valor total (R$)</span><input name="valor_total" type="number" step="0.01" min="0" defaultValue={p.valor_total ?? ''} placeholder="Ex.: 1800,00" /></label>
      <label className="fld"><span>Nº de parcelas</span><input name="parcelas" type="number" min="1" max="48" required defaultValue={p.parcelas ?? (tipo === 'conta' ? 3 : 6)} /></label>
      <label className="fld"><span>Ou o valor de cada parcela (R$)</span><input name="valor_parcela" type="number" step="0.01" min="0" placeholder="Se não souber o total" /></label>
      <label className="fld"><span>{f.mes}</span><input name="primeiro_mes" type="month" required defaultValue={p.primeiro_mes || addMes(mesAtual(), f.proximo)} /></label>
      {tipo === 'conta' && <label className="fld"><span>Dia do vencimento</span><input name="dia_venc" type="number" min="1" max="31" defaultValue={p.dia_venc ?? ''} placeholder="Ex.: 10" /></label>}
      <label className="fld"><span>Data da compra</span><input name="data_compra" type="date" defaultValue={p.data_compra || hoje()} /></label>
      <p className="small full" style={{ margin: 0 }}>Cada parcela entra no bloco <strong>{f.bloco}</strong> do mês dela, com o número (1/{p.parcelas || 'n'}…){tipo === 'conta' ? ' e o vencimento no dia escolhido' : ''}. Ao editar, as parcelas já pagas não mudam.</p>
    </div>
  );
}

export default async function ParceladasPage() {
  const compras = await q(`SELECT p.*,
      (SELECT count(*)::int FROM pf_lancamentos l WHERE l.parcelado_id = p.id AND l.feito) AS pagas,
      (SELECT coalesce(sum(l.valor), 0) FROM pf_lancamentos l WHERE l.parcelado_id = p.id AND NOT l.feito) AS falta
    FROM pf_parceladas p ORDER BY p.primeiro_mes DESC, p.id DESC`);
  const atual = mesAtual();
  const fimDe = (c) => addMes(c.primeiro_mes, c.parcelas - 1);
  const ativas = compras.filter((c) => fimDe(c) >= atual);
  const faltaTotal = compras.reduce((s, c) => s + Number(c.falta), 0);
  const noMes = ativas.filter((c) => c.primeiro_mes <= atual).reduce((s, c) => s + Number(c.valor_total) / c.parcelas, 0);

  return (
    <>
      <div className="stats">
        <div className="card stat"><span className="lbl">Compras em andamento</span><span className="val">{ativas.length}</span><span className="hint">{compras.length} no total</span></div>
        <div className="card stat"><span className="lbl">Parcelas neste mês</span><span className="val">{brl(noMes)}</span><span className="hint">{nomeMes(atual)} · cartão e notinha</span></div>
        <div className="card stat"><span className="lbl">Ainda falta pagar</span><span className="val wrn">{brl(faltaTotal)}</span><span className="hint">somando todas as parcelas em aberto</span></div>
      </div>

      {Object.entries(FORMAS).map(([tipo, f]) => {
        const lista = compras.filter((c) => (c.tipo || 'cartao') === tipo);
        const falta = lista.reduce((s, c) => s + Number(c.falta), 0);
        return (
          <section key={tipo} className="card pad" style={{ marginBottom: 20 }}>
            <div className="card-head">
              <div><h2>{f.titulo}</h2><span className="small">As parcelas caem no bloco {f.bloco} de cada mês{falta > 0 ? ` · falta pagar ${brl(falta)}` : ''}</span></div>
              <Modal titulo={`Nova compra parcelada · ${f.titulo.toLowerCase()}`} botao={f.novo} classe="btn primary" action={salvarParcelada} enviar="Lançar parcelas"><Campos tipo={tipo} /></Modal>
            </div>
            {lista.length ? (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>Compra</th><th className="r">Total</th><th className="r">Parcela</th><th>{tipo === 'conta' ? 'Vencimentos' : 'Faturas'}</th><th>Pagas</th><th className="r">Falta</th><th></th></tr></thead>
                  <tbody>
                    {lista.map((c) => {
                      async function del() { 'use server'; await excluirParcelada(c.id); }
                      const fim = fimDe(c);
                      return (
                        <tr key={c.id} style={fim < atual ? { opacity: 0.6 } : undefined}>
                          <td><strong>{c.descricao}</strong>{c.data_compra && <span className="sm">comprado em {data(c.data_compra)}</span>}</td>
                          <td className="r num">{brl(c.valor_total)}</td>
                          <td className="r num">{c.parcelas}× {brl(Number(c.valor_total) / c.parcelas)}</td>
                          <td className="small">{nomeMes(c.primeiro_mes)} a {nomeMes(fim)}{tipo === 'conta' && c.dia_venc ? ` · dia ${String(c.dia_venc).padStart(2, '0')}` : ''}</td>
                          <td>
                            <div className="small">{c.pagas} de {c.parcelas}</div>
                            <div className="bar" style={{ marginTop: 4, minWidth: 80 }}><i style={{ width: `${Math.round((c.pagas / c.parcelas) * 100)}%` }} /></div>
                          </td>
                          <td className={'r num ' + (Number(c.falta) > 0 ? 'wrn' : 'pos')}>{Number(c.falta) > 0 ? brl(c.falta) : 'Quitada'}</td>
                          <td className="r" style={{ whiteSpace: 'nowrap' }}>
                            <Modal titulo="Editar compra parcelada" botao="Editar" classe="btn sm" action={salvarParcelada} extraFoot={<ConfirmButton action={del} />}><Campos p={c} tipo={tipo} /></Modal>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small">Nenhuma compra ainda. Clique em “{f.novo}”: você lança uma vez e as parcelas aparecem sozinhas no bloco {f.bloco} de cada mês, em <Link href="/pessoal">Mês a mês</Link>.</p>
            )}
          </section>
        );
      })}
      <p className="small">Para marcar uma parcela como paga, use a coluna “Pago?” do mês. Excluir uma compra tira as parcelas que ainda não foram pagas.</p>
    </>
  );
}
