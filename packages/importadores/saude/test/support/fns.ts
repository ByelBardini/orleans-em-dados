// Resposta do FNS (repasse por bloco), no formato da API real, com valores fictícios.
import type { ClienteFns, RespostaDoFns } from '../../src/fns/cliente';

export const grupoDoFns = (codigo: number, nome: string, vlTotal: number, vlDesconto = 0) => ({
  codigo,
  nome,
  vlTotal,
  vlDesconto,
  vlLiquido: Math.round((vlTotal - vlDesconto) * 100) / 100,
  repasses: [],
});

export const respostaDoFns = (): Required<RespostaDoFns> => ({
  resultado: [
    {
      codigo: 10,
      nome: 'Manutenção das Ações e Serviços Públicos de Saúde',
      vlTotal: 1500.5,
      vlDesconto: 100,
      vlLiquido: 1400.5,
      repasses: [
        grupoDoFns(12, 'ATENÇÃO PRIMÁRIA', 1000.25),
        grupoDoFns(14, 'ATENÇÃO DE MÉDIA E ALTA COMPLEXIDADE AMBULATORIAL E HOSPITALAR', 500.25, 100),
      ],
    },
    {
      codigo: 11,
      nome: 'Estruturação da Rede de Serviços Públicos de Saúde',
      vlTotal: 300,
      vlDesconto: 0,
      vlLiquido: 300,
      repasses: [grupoDoFns(18, 'ATENÇÃO PRIMÁRIA', 300)],
    },
  ],
});

export class ClienteFnsFake implements ClienteFns {
  anos: number[] = [];
  constructor(private resposta: (ano: number) => RespostaDoFns = respostaDoFns) {}
  async repasses(ano: number) {
    this.anos.push(ano);
    return this.resposta(ano);
  }
}
