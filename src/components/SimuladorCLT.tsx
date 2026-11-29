import { useMemo, useState } from 'react';
import { ArrowRight, Briefcase } from 'lucide-react';
import { FinancialTable } from '../types';

const fmtBRL = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtPct = (v: number) => `${Number(v).toFixed(2).replace('.', ',')}%`;
const num = (s: string) => {
  const t = s.trim();
  if (!t) return 0;
  const n = parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
  return isNaN(n) ? 0 : n;
};

/** Tabela entra no simulador CLT quando o produto (tipo de proposta) contém "CLT". */
const ehCLT = (tipo: string | null | undefined) => /\bCLT\b/i.test(tipo || '');

export interface CLTPrefill {
  convenio_id: string;
  bank_id: string;
  table_id: string;
  value: string;
}

interface Props {
  tables: FinancialTable[];
  loading: boolean;
  isAdmin: boolean;
  onSendProposal: (data: CLTPrefill) => void;
}

export function SimuladorCLT({ tables, loading, isAdmin, onSendProposal }: Props) {
  const [valorTxt, setValorTxt] = useState('');
  const valor = num(valorTxt);

  const linhas = useMemo(() => {
    const out = [];
    for (const t of tables) {
      if (!t.active || !ehCLT(t.tipo_proposta)) continue;
      const coef = Number(t.coef_final ?? t.coef_inicial ?? t.coeficiente) || 0; // opcional no CLT
      const empPct = Number(t.comissao_empresa) || 0;
      const corPct = Number(t.comissao_corretor) || 0;
      out.push({
        t, coef, empPct, corPct,
        prazo: Number(t.prazo_final ?? t.prazo_inicial) || 0,
        parcela: coef ? valor * coef : null,
        empVal: valor * empPct / 100,
        corVal: valor * corPct / 100,
      });
    }
    return out.sort((a, b) => b.corVal - a.corVal || b.corPct - a.corPct);
  }, [tables, valor]);

  // posições das colunas numéricas (contando de 1) para o data-table alinhar à direita
  const colunas = ['Banco', 'Tabela', 'Produto', 'Prazo', 'Parcela',
    ...(isAdmin ? ['Emp %'] : []), 'Cor %', ...(isAdmin ? ['Com. Empresa'] : []), 'Com. Corretor', ''];
  const numericas = ['Prazo', 'Parcela', 'Emp %', 'Cor %', 'Com. Empresa', 'Com. Corretor'];
  const dataNum = colunas.map((c, i) => (numericas.includes(c) ? i + 1 : 0)).filter(Boolean).join(' ');

  const melhor = linhas[0];

  return (
    <div>
      <div className="card card-pad mb-5">
        <div className="mb-4">
          <h2 className="section-title">Novo CLT</h2>
          <p className="field-hint">
            Puxa as tabelas ativas cujo produto contém <b>CLT</b>. A comissão é calculada sobre o valor liberado.
          </p>
        </div>
        <div className="max-w-xs">
          <label className="field-label" htmlFor="clt-valor">Valor liberado (R$)</label>
          <input
            id="clt-valor"
            className="input-cyber w-full px-3 py-3 text-base font-semibold rounded-xl"
            value={valorTxt}
            onChange={e => setValorTxt(e.target.value)}
            placeholder="2.000,00"
            inputMode="decimal"
            autoFocus
          />
        </div>

        {valor > 0 && melhor && (
          <div className="kpi-strip mt-5">
            <div className="kpi-cell kpi-cell-primary">
              <p className="kpi-label">Maior comissão do corretor</p>
              <p className="kpi-value truncate" style={{ color: 'var(--accent)' }}>{fmtBRL(melhor.corVal)}</p>
            </div>
            <div className="kpi-cell">
              <p className="kpi-label">Tabela</p>
              <p className="kpi-value truncate" title={melhor.t.name}>{melhor.t.name || '—'}</p>
            </div>
            <div className="kpi-cell">
              <p className="kpi-label">Tabelas CLT</p>
              <p className="kpi-value">{linhas.length}</p>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="card empty-state">Carregando tabelas...</div>
      ) : linhas.length === 0 ? (
        <div className="card empty-state">
          <Briefcase />
          <strong>Nenhuma tabela CLT ativa</strong>
          <span>Cadastre a tabela no admin com o produto (tipo de proposta) CLT e a comissão.</span>
        </div>
      ) : !(valor > 0) ? (
        <div className="card empty-state">
          <Briefcase />
          <strong>Informe o valor liberado</strong>
          <span>{linhas.length} {linhas.length === 1 ? 'tabela CLT pronta' : 'tabelas CLT prontas'} para comparar.</span>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table" data-num={dataNum}>
              <thead>
                <tr>{colunas.map(h => <th key={h} className="whitespace-nowrap">{h}</th>)}</tr>
              </thead>
              <tbody>
                {linhas.map((r, i) => (
                  <tr key={r.t.id} style={i === 0 ? { background: 'var(--accent-soft)' } : undefined}>
                    <td className="font-semibold whitespace-nowrap">{r.t.bank_name || r.t.bank || '—'}</td>
                    <td className="max-w-[180px] truncate" title={r.t.name}>{r.t.name || '—'}</td>
                    <td className="text-ink-3 whitespace-nowrap">{r.t.tipo_proposta}</td>
                    <td>{r.prazo > 0 ? `${r.prazo}x` : '—'}</td>
                    <td>{r.parcela !== null ? fmtBRL(r.parcela) : '—'}</td>
                    {isAdmin && <td>{fmtPct(r.empPct)}</td>}
                    <td>{fmtPct(r.corPct)}</td>
                    {isAdmin && <td>{fmtBRL(r.empVal)}</td>}
                    <td className="font-semibold" style={{ color: 'var(--pos)' }}>{fmtBRL(r.corVal)}</td>
                    <td>
                      <button
                        className="btn btn-primary btn-sm whitespace-nowrap"
                        onClick={() => onSendProposal({
                          convenio_id: r.t.convenio_id || '',
                          bank_id: r.t.bank_id || '',
                          table_id: r.t.id,
                          value: valor.toFixed(2),
                        })}
                      >
                        <ArrowRight className="w-3 h-3" /> Enviar Proposta
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
