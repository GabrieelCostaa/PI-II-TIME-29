/* PI-II-TIME-29 - Projeto Integrador II
 * Arquivo: backend/src/utils/erros.ts
 * Autor: Gabriel Costa (@GabrieelCostaa)
 * Descrição: Erros de aplicação com código HTTP embutido. Permite que os
 *            services sinalizem a falha sem conhecer nada de HTTP - quem traduz
 *            para resposta é o middleware tratadorErros.
 */

export class ErroAplicacao extends Error {
  public readonly status: number;
  public readonly detalhes?: unknown;

  constructor(mensagem: string, status: number, detalhes?: unknown) {
    super(mensagem);
    this.name = new.target.name;
    this.status = status;
    this.detalhes = detalhes;
  }
}

/** 400 - dados enviados pelo cliente são inválidos. */
export class ErroValidacao extends ErroAplicacao {
  constructor(mensagem: string, detalhes?: unknown) {
    super(mensagem, 400, detalhes);
  }
}

/** 401 - não autenticado (token ausente, inválido ou expirado). */
export class ErroAutenticacao extends ErroAplicacao {
  constructor(mensagem = 'Autenticação necessária.') {
    super(mensagem, 401);
  }
}

/** 403 - autenticado, mas o perfil não permite a ação. */
export class ErroPermissao extends ErroAplicacao {
  constructor(mensagem = 'Seu perfil de acesso não permite esta ação.') {
    super(mensagem, 403);
  }
}

/**
 * 404 - recurso inexistente. `feminino` ajusta a concordância da mensagem:
 * "Projeto não encontrado", mas "Demanda não encontrada".
 */
export class ErroNaoEncontrado extends ErroAplicacao {
  constructor(recurso = 'Recurso', feminino = false) {
    super(`${recurso} não ${feminino ? 'encontrada' : 'encontrado'}.`, 404);
  }
}

/** 409 - a operação conflita com o estado atual (ex.: transição inválida). */
export class ErroConflito extends ErroAplicacao {
  constructor(mensagem: string) {
    super(mensagem, 409);
  }
}
