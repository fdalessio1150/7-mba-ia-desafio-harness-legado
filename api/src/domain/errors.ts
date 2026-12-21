// Erro de regra de negócio com o status e o código que a API devolve.
// Os services lançam AppError; o http/errors.ts o converte em resposta.
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
