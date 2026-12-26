'use strict';
// Provedor SIMULADO: não usa rede, não usa modelo, não tem custo. Serve para desenvolver e testar a estrutura.
// As respostas são fixas por regra e sempre marcadas como simuladas na interface.
function create() {
  return {
    id: 'mock',
    label: 'Simulado (sem IA real)',
    kind: 'simulated',
    freeNote: 'Sem custo e sem chave. Não é um modelo de IA: responde com textos fixos para testar a estrutura.',
    describe() { return { configured: true, model: 'simulado', needsKey: false }; },
    async chat(req) {
      const last = req.messages[req.messages.length - 1].content;
      const lower = last.toLowerCase();
      let body;
      if (/cor|paleta|contraste/.test(lower)) body = 'Resposta simulada: ao escolher cores, mantenha um tom principal, um de apoio e um neutro, e confira o contraste do texto sobre o fundo.';
      else if (/fonte|tipografia|texto/.test(lower)) body = 'Resposta simulada: use no máximo duas famílias de fonte e crie hierarquia com tamanho e peso.';
      else body = 'Resposta simulada: a comunicação com o backend funciona. Configure um modelo real (Ollama ou um provedor gratuito) para receber respostas de IA.';
      return { content: body, model: 'simulado', usage: null };
    },
    async check() { return { ok: true, detail: 'Provedor simulado sempre disponível.' }; }
  };
}
module.exports = { create };
