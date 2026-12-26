'use strict';
// Recursos PLANEJADOS para etapas futuras. Nada aqui funciona ainda: este arquivo só declara o estado real,
// para que a interface não prometa o que não existe (nenhum botão falso).
const CAPABILITIES = [
  { id: 'chat', label: 'Conversa de teste', available: true, stage: '30.1' },
  { id: 'history', label: 'Histórico de conversas', available: true, ui: false, stage: '30.1', note: 'Salvo localmente pelo backend; a interface de histórico virá na etapa 30.2.' },
  { id: 'design-analysis', label: 'Análise de design', available: false, stage: '30.2+' },
  { id: 'idea-creation', label: 'Criação de ideias', available: false, stage: '30.2+' },
  { id: 'image-generation', label: 'Geração de imagens', available: false, stage: 'futura' },
  { id: 'studio-tips', label: 'Studio Tips', available: false, stage: 'futura' },
  { id: 'rag', label: 'Base de conhecimento (RAG)', available: false, stage: 'futura' },
  { id: 'editor-integration', label: 'Integração direta com o editor', available: false, stage: 'futura' }
];
module.exports = { CAPABILITIES };
