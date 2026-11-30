// As peças do caderno de Saúde que a Educação não tem. Como as da Educação: a figura é para quem vê, o texto escrito e
// a tabela oculta, para todo mundo; nenhuma cor diz bom ou ruim, e o vermelho é só de Orleans.
import type { ValoresDosLugares } from '@orleans-em-dados/contracts';
import { LUGARES_DA_SAUDE } from '../educacao';
import './componentes.css';

const umDecimal = (v: number) => Number(v.toFixed(1));

/** Os lugares com dado, na ordem da Saúde: o lugar nulo sai, sem virar zero. */
const lugaresPresentes = (valores: ValoresDosLugares) =>
  LUGARES_DA_SAUDE.flatMap((l) => {
    const valor = valores[l.chave as keyof ValoresDosLugares];
    return valor === null ? [] : [{ ...l, valor }];
  });

// Os lugares numa régua curta, com os valores escritos embaixo. A régua vai um pouco além do menor e do maior valor,
// para nenhum ponto ficar colado na ponta; com um valor só, o ponto fica no meio.
export function PontosDosLugares({
  valores,
  formatar,
  descricao,
}: {
  valores: ValoresDosLugares;
  formatar: (valor: number) => string;
  descricao: string;
}) {
  const presentes = lugaresPresentes(valores);
  if (!presentes.length) return null;
  const numeros = presentes.map((l) => l.valor);
  const menor = Math.min(...numeros);
  const maior = Math.max(...numeros);
  const folga = (maior - menor) * 0.15;
  const posicao = (valor: number) =>
    maior === menor ? 50 : umDecimal(((valor - (menor - folga)) / (maior - menor + 2 * folga)) * 100);
  const lidos = presentes.map((l) => `${l.nome} ${formatar(l.valor)}`).join(', ');
  return (
    <div className="saude-pontos">
      <div className="saude-pontos-regua" role="img" aria-label={`${descricao}: ${lidos}`}>
        {presentes.map((l) => (
          <span key={l.chave} className={`saude-ponto ${l.classe}`} style={{ left: `${posicao(l.valor)}%` }} />
        ))}
      </div>
      <p className="saude-pontos-valores" aria-hidden="true">
        {presentes.map((l) => (
          <span key={l.chave} className={l.classe}>
            {l.curto} {formatar(l.valor)}{' '}
          </span>
        ))}
      </p>
    </div>
  );
}

// A tendência numa linha curta, sem eixo: o primeiro e o último valor ficam escritos, e a série inteira, na tabela.
export function LinhaPequena({
  pontos,
  formatar,
  descricao,
}: {
  pontos: readonly { ano: number; valor: number | null }[];
  formatar: (valor: number) => string;
  descricao: string;
}) {
  const presentes = pontos.flatMap((p) => (p.valor === null ? [] : [{ ano: p.ano, valor: p.valor }]));
  const primeiro = presentes[0];
  const ultimo = presentes.at(-1);
  if (!primeiro || !ultimo) return null;
  const numeros = presentes.map((p) => p.valor);
  const menor = Math.min(...numeros);
  const maior = Math.max(...numeros);
  const anos = [primeiro.ano, ultimo.ano];
  const x = (ano: number) => (anos[0] === anos[1] ? 50 : ((ano - primeiro.ano) / (ultimo.ano - primeiro.ano)) * 100);
  const y = (valor: number) => (maior === menor ? 15 : 30 - ((valor - menor) / (maior - menor)) * 30);
  return (
    <figure className="saude-linha">
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label={descricao}>
        <polyline
          fill="none"
          vectorEffect="non-scaling-stroke"
          points={presentes.map((p) => `${umDecimal(x(p.ano))},${umDecimal(y(p.valor))}`).join(' ')}
        />
      </svg>
      <figcaption className="saude-linha-pontas" aria-hidden="true">
        <span>
          {primeiro.ano} · {formatar(primeiro.valor)}
        </span>
        <span>
          {ultimo.ano} · {formatar(ultimo.valor)}
        </span>
      </figcaption>
      <table className="visualmente-oculto" aria-label={descricao}>
        <thead>
          <tr>
            <th scope="col">Ano</th>
            <th scope="col">Valor</th>
          </tr>
        </thead>
        <tbody>
          {pontos.map((p) => (
            <tr key={p.ano}>
              <th scope="row">{p.ano}</th>
              <td>{p.valor === null ? '—' : formatar(p.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
