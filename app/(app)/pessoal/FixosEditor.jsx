'use client';
import { useState, useTransition } from 'react';
import { brl } from '@/lib/format';

const TIPOS_FIXO = { cartao: 'Cartão XP', conta: 'Contas', entrada: 'Entradas', investimento: 'Investimentos' };
let seq = 0;

/** Lista dos lançamentos fixos: entram sozinhos em todo mês a partir do mês de início. */
export default function FixosEditor({ inicial, salvar, mes, repor, faltando = 0 }) {
  const [lista, setLista] = useState(() => inicial.map((f) => ({ ...f, key: 'f' + f.id, ate: f.ate || '' })));
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState('');
  const [sujo, setSujo] = useState(false);
  const [pending, start] = useTransition();
  const set = (key, patch) => { setLista((l) => l.map((f) => (f.key === key ? { ...f, ...patch } : f))); setSujo(true); };
  const total = lista.filter((f) => f.tipo !== 'entrada').reduce((s, f) => s + (Number(f.valor) || 0), 0);
  const inp = { border: '1px solid var(--line-2)', borderRadius: 6, padding: '6px 8px', width: '100%', minWidth: 0, background: 'var(--surface)', font: 'inherit' };

  function gravar() {
    start(async () => {
      const r = await salvar(lista.map(({ key, ...f }) => f));
      if (r?.erro) setMsg(r.erro);
      else { setMsg('Fixos salvos'); setSujo(false); setTimeout(() => window.location.reload(), 600); }
    });
  }

  return (
    <section className="card pad" style={{ marginTop: 18 }}>
      <div className="card-head" style={{ marginBottom: aberto ? 12 : 0 }}>
        <div>
          <h2>Lançamentos fixos todo mês</h2>
          <span className="small">Assinaturas e contas que se repetem: entram sozinhas em cada mês a partir do início. {lista.length} fixo{lista.length === 1 ? '' : 's'} · {brl(total)} por mês</span>
        </div>
        <div className="actions">
          {faltando > 0 && (
            <button type="button" className="btn sm" disabled={pending} title="Coloca de novo neste mês os fixos que foram apagados"
              onClick={() => start(async () => { await repor(mes); window.location.reload(); })}>
              Colocar de novo neste mês ({faltando})
            </button>
          )}
          <button type="button" className="btn sm" onClick={() => setAberto((a) => !a)}>{aberto ? 'Fechar' : 'Ver e editar'}</button>
        </div>
      </div>
      {aberto && (
        <>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Descrição</th><th style={{ width: 130 }}>Bloco</th><th className="r" style={{ width: 120 }}>Valor</th><th style={{ width: 150 }}>A partir de</th><th style={{ width: 150 }}>Até (opcional)</th><th style={{ width: 34 }}></th></tr></thead>
              <tbody>
                {lista.map((f) => (
                  <tr key={f.key}>
                    <td><input style={inp} value={f.descricao} onChange={(e) => set(f.key, { descricao: e.target.value })} aria-label="Descrição" /></td>
                    <td><select style={inp} value={f.tipo} onChange={(e) => set(f.key, { tipo: e.target.value })} aria-label="Bloco">{Object.entries(TIPOS_FIXO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></td>
                    <td><input style={{ ...inp, textAlign: 'right' }} type="number" step="0.01" min="0" value={f.valor} placeholder="0,00" onChange={(e) => set(f.key, { valor: e.target.value })} aria-label="Valor" /></td>
                    <td><input style={inp} type="month" value={f.desde} onChange={(e) => set(f.key, { desde: e.target.value })} aria-label="A partir de" /></td>
                    <td><input style={inp} type="month" value={f.ate} onChange={(e) => set(f.key, { ate: e.target.value })} aria-label="Até" /></td>
                    <td className="r"><button type="button" className="btn ghost sm" aria-label="Remover fixo" onClick={() => { setLista((l) => l.filter((x) => x.key !== f.key)); setSujo(true); }}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-foot" style={{ marginTop: 10, alignItems: 'center' }}>
            <button type="button" className="btn ghost sm" onClick={() => { setLista((l) => [...l, { key: 'n' + (++seq), tipo: 'cartao', descricao: '', valor: '', desde: mes, ate: '' }]); setSujo(true); }}>+ Adicionar fixo</button>
            <span className="small" role="status" style={{ marginLeft: 'auto' }}>{msg}</span>
            <button type="button" className="btn primary sm" disabled={pending || !sujo} onClick={gravar}>{pending ? 'Salvando…' : 'Salvar fixos'}</button>
          </div>
          <p className="small" style={{ margin: '10px 0 0' }}>Mudar o valor atualiza os meses deste mês em diante que ainda não foram pagos. Remover um fixo faz ele parar de entrar nos próximos meses (o que já foi lançado continua).</p>
        </>
      )}
    </section>
  );
}
