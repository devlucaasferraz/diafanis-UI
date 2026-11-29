import { IoChatbubblesOutline, IoDiscOutline, IoOptionsOutline, IoPrismOutline } from 'react-icons/io5';

export const pillars = [
  {
    title: 'Direito',
    description: 'Nascido da prática jurídica real — no rigor dos prazos, dos atos e da estratégia.',
    artwork: '/media/pillar-doric.png',
  },
  {
    title: 'Interações humanas',
    description: 'Presença real para quem confia no escritório.',
    artwork: '/media/pillar-corinthian.png',
  },
  {
    title: 'Engenharia de Software',
    description: 'Arquitetura sólida, rápida e confiável — sustentando a operação de forma invisível.',
    artwork: '/media/pillar-ionic.png',
  },
] as const;

export const values = [
  {
    id: 'clareza',
    icon: IoPrismOutline,
    title: 'Clareza',
    description: 'Deixe a complexidade com a gente. Na tela, só o que ajuda a decidir.',
  },
  {
    id: 'precisao',
    icon: IoDiscOutline,
    title: 'Precisão',
    description: 'Na advocacia, um dia muda tudo. Sem margem para erro ou improviso.',
  },
  {
    id: 'criterio',
    icon: IoOptionsOutline,
    title: 'Critério',
    description: 'O operacional fica com o sistema. As decisões e o cliente, com você.',
  },
  {
    id: 'escuta',
    icon: IoChatbubblesOutline,
    title: 'Escuta',
    description: 'Não construímos por suposição. Ouvimos o escritório antes de escrever código.',
  },
] as const;

