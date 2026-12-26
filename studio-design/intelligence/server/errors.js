'use strict';
// Erros com mensagem segura para o usuário (nunca contêm chaves nem detalhes internos).
class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
module.exports = { ApiError };
