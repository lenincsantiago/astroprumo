// Briefings das missões (português do Brasil, tom técnico de controle de missão).
// Chave = id da fase. linhas: 2 a 4 frases curtas. objetivo: uma frase, também mostrada no painel durante o voo.
export const MISSOES = {
  1: {
    titulo: 'Pouso de qualificação',
    linhas: [
      'T-00:20. Verificação dos sistemas concluída.',
      'Pouso de qualificação sobre a pista da Base Prumo. Altitude inicial de 90 m, sem velocidade lateral.',
    ],
    objetivo: 'Reduzir a descida a menos de 2 m/s e apoiar os dois pés na pista.',
    curiosidade: 'Sem vento nem chuva, as pegadas deixadas pelos astronautas na Lua podem durar milhões de anos.',
  },
  2: {
    titulo: 'Reabastecimento da base',
    linhas: [
      'A Base Prumo opera com suprimentos para 9 dias. O módulo leva água, filtros e peças de reposição.',
      'A carga é frágil: um pouso duro a danifica.',
      'Inserção em órbita a 250 m de altitude. A base está à frente, no sentido do voo.',
    ],
    objetivo: 'Pousar na pista e ficar estável por 3 s para o descarregamento.',
    curiosidade: 'A luz leva cerca de 1,3 segundo para ir da Terra à Lua.',
  },
  3: {
    titulo: 'Resgate noturno',
    linhas: [
      'Contato perdido com o módulo MX-2 durante a noite lunar. A baliza de emergência está ativa.',
      'O Sol já se pôs no local: você parte de dia e pousa no escuro. Siga o farol e use a lanterna.',
    ],
    objetivo: 'Pousar a menos de 50 m do farol.',
    curiosidade: 'Uma noite na Lua dura cerca de 14 dias da Terra.',
  },
  6: {
    titulo: 'O calor sob o Monte Olimpo',
    linhas: [
      'Monte Olimpo, Marte: o maior vulcão conhecido do Sistema Solar, com 21,9 km de altura. Os derrames de lava mais novos têm cerca de 25 milhões de anos: pouco, para um planeta. Ainda há calor lá embaixo?',
      'Gravidade de 3,71 m/s² e vento fino de até 8 m/s. Este módulo leva um motor reforçado e mais combustível.',
      'O vulcão só aparece de perto: ao ouvir o alerta, mantenha altura. Suba a encosta voando, pouse no cume ao lado da caldeira, espere a broca recolher a lava jovem e leve a amostra de volta à órbita.',
    ],
    objetivo: 'Pousar no cume, ficar estável por 5 s para recolher a lava e voltar à órbita.',
    curiosidade: 'Marte não tem placas tectônicas que se movem: o magma saiu pelo mesmo ponto por muito tempo e empilhou um vulcão gigante.',
  },
  5: {
    titulo: 'O som do oceano',
    linhas: [
      'Conamara Chaos, Europa. Debaixo desta crosta de gelo há um oceano que ninguém jamais ouviu.',
      'Leve o instrumento de escuta a um vale entre muralhas de gelo e pouse com suavidade: ele é frágil.',
      'Fique atento. O gelo daqui se move com as marés de Júpiter.',
    ],
    objetivo: 'Passar por cima da muralha, pousar na pista com suavidade e escutar o oceano por 20 s.',
    curiosidade: 'As evidências indicam que existe um oceano de água salgada sob o gelo de Europa. O tremor desta missão é uma dramatização.',
  },
  7: {
    titulo: 'Coleta de amostra em Bennu',
    linhas: [
      'Local Nightingale, asteroide Bennu: 490 m de diâmetro e gravidade de 0,00006 m/s², cerca de cem mil vezes menor que a da Terra. A órbita leva 3,5 horas, então a abordagem é direta.',
      'O módulo usa propulsores de controle fino de 30 N. A descida começa a 0,3 m/s, a 60 m do local.',
      'Procedimento de toque e arremetida: contato lento e em pé, sem rebote.',
    ],
    objetivo: 'Tocar o local a menos de 0,1 m/s, em pé, e permanecer em contato por 5 s para coletar a amostra.',
    curiosidade: 'A sonda OSIRIS-REx coletou uma amostra no local Nightingale em 2020, e a cápsula chegou à Terra em 2023.',
  },
  8: {
    titulo: 'Encontro com a estação',
    linhas: [
      'A Estação Prumo está em órbita circular da Lua, a 250 m de altitude. O módulo está na mesma órbita, cerca de 15 m atrás da porta, com o nariz já apontado para ela.',
      'Siga a linha verde tracejada que sai da porta. O assistente de acoplagem mantém o módulo nela e nunca deixa passar da velocidade segura.',
      'Segure I até acoplar: o assistente acelera e vai freando sozinho perto da porta. K freia, e J e L movem para os lados, se quiser pilotar à mão.',
      'No celular: toque no botão Auto, no meio das setas do RCS, e o assistente leva o módulo sozinho até a porta. A seta para baixo freia; toque em Auto de novo para desligar.',
    ],
    objetivo: 'Acoplar na porta traseira da estação e permanecer travado por 3 s.',
    curiosidade: 'A Estação Espacial Internacional dá uma volta na Terra a cada 90 minutos, aproximadamente.',
  },
  9: {
    titulo: 'Depósito de combustível',
    linhas: [
      'Espaço profundo: sem planeta, sem gravidade e sem atmosfera. O depósito de combustível gira a 0,5° por segundo, e a porta (as luzes verdes piscando) gira junto.',
      'O módulo começa cerca de 25 m à frente da porta, girando junto com ela. A linha verde tracejada que sai da porta é o caminho: o assistente mantém o módulo nela.',
      'Segure I até acoplar: o assistente acelera e vai freando sozinho perto da porta. K freia, e J e L movem para os lados (I, J, K, L são o RCS). A captura aqui é mais exigente: aproximação de até 0,10 m/s e desvio de até 0,3 m.',
      'No celular: toque no botão Auto, no meio das setas do RCS, e o assistente leva o módulo sozinho até a porta. A seta para baixo freia; toque em Auto de novo para desligar.',
    ],
    objetivo: 'Acoplar na porta do depósito e permanecer travado por 3 s.',
    curiosidade: 'A primeira acoplagem entre duas naves no espaço foi feita pela Gemini 8, em 1966, comandada por Neil Armstrong.',
  },
  4: {
    titulo: 'Recolher instrumentos',
    linhas: [
      'O rover de coleta espera no piso da cratera Tycho, a 50 m de profundidade, com os dados dos instrumentos científicos. Perto dele estão os destroços de uma sonda antiga. O vento é irregular.',
      'Pouse na pista e fique parado por 3 s para receber a carga. Ela é frágil: um pouso duro a danifica.',
      'Depois decole, incline o módulo para um dos lados e ganhe velocidade. Com 150 m de altitude e cerca de 55 m/s na horizontal, o computador de bordo assume a órbita. Subir reto não basta.',
    ],
    objetivo: 'Pousar, recolher os instrumentos por 3 s e decolar até 150 m e cerca de 55 m/s na horizontal.',
    curiosidade: 'A cratera Tycho tem cerca de 85 km de diâmetro, e seus raios claros aparecem da Terra na Lua cheia.',
  },
};
