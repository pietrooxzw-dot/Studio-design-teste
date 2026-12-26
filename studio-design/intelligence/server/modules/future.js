'use strict';
// Capacidades reais e etapas futuras da Studio Intelligence.
const CAPABILITIES = [
  { id: 'chat', label: 'Assistente exclusivo de design', available: true, stage: 'design' },
  { id: 'history', label: 'Histórico de conversas', available: true, ui: false, stage: '30.1', note: 'Salvo localmente pelo backend; a interface de histórico virá na etapa 30.2.' },
  { id: 'design-analysis', label: 'Análise de design', available: false, stage: '30.2+' },
  { id: 'idea-creation', label: 'Ideias de design', available: true, stage: 'design', requiresRealProvider: true },
  { id: 'image-generation', label: 'Logos, banners, posts e stories · SVG/PNG', available: true, stage: 'design', requiresRealProvider: true },
  { id: 'studio-tips', label: 'Studio Tips', available: false, stage: 'futura' },
  { id: 'rag', label: 'Base de conhecimento (RAG)', available: false, stage: 'futura' },
  { id: 'editor-integration', label: 'Integração direta com o editor', available: false, stage: 'futura' }
];
module.exports = { CAPABILITIES };
