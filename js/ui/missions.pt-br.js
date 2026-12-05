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
      'Não há iluminação solar na área. Use o farol e as luzes do módulo.',
    ],
    objetivo: 'Pousar a menos de 50 m do farol.',
    curiosidade: 'Uma noite na Lua dura cerca de 14 dias da Terra.',
  },
  4: {
    titulo: 'Falha parcial do motor',
    linhas: [
      'Tempestade de partículas solares com interferência no sistema de propulsão.',
      'O empuxo caiu para 60% e oscila. A frenagem precisa começar mais cedo.',
    ],
    objetivo: 'Pousar na pista com o empuxo reduzido.',
    curiosidade: 'A Lua não tem atmosfera densa nem campo magnético global, por isso fica exposta às partículas que vêm do Sol.',
  },
  6: {
    titulo: 'Sensor sísmico em Marte',
    linhas: [
      'Cratera Jezero, Marte. Gravidade de 3,71 m/s²: mais que o dobro da Lua. O empuxo do módulo vence o peso por apenas 1,3 vez.',
      'A atmosfera é fina (0,020 kg/m³): o arrasto é pequeno, mas existe e muda onde o módulo cai. Rajadas de poeira de até 12 m/s sopram no local.',
      'Entregue o sensor sísmico no local marcado. A carga é frágil.',
    ],
    objetivo: 'Pousar na pista e ficar estável por 3 s para instalar o sensor.',
    curiosidade: 'O rover Perseverance, da NASA, pousou na cratera Jezero em 2021, num local onde já existiu um lago.',
  },
  7: {
    titulo: 'Pouso de precisão no gelo',
    linhas: [
      'Conamara Chaos, Europa. Gravidade de 1,31 m/s², sem atmosfera. A luz do Sol chega com 1/27 da intensidade da Terra.',
      'Júpiter ocupa o céu. A pista é pequena, sobre blocos de gelo fraturado.',
    ],
    objetivo: 'Pousar com os dois pés na pista, devagar e na vertical.',
    curiosidade: 'As evidências indicam que existe um oceano de água salgada sob o gelo de Europa.',
  },
  8: {
    titulo: 'Coleta de amostra em Bennu',
    linhas: [
      'Local Nightingale, asteroide Bennu: 490 m de diâmetro e gravidade de 0,00006 m/s², cerca de cem mil vezes menor que a da Terra. A órbita leva 3,5 horas, então a abordagem é direta.',
      'O módulo usa propulsores de controle fino de 30 N. A descida começa a 0,3 m/s, a 60 m do local.',
      'Procedimento de toque e arremetida: contato lento e em pé, sem rebote.',
    ],
    objetivo: 'Tocar o local a menos de 0,1 m/s, em pé, e permanecer em contato por 5 s para coletar a amostra.',
    curiosidade: 'A sonda OSIRIS-REx coletou uma amostra no local Nightingale em 2020, e a cápsula chegou à Terra em 2023.',
  },
  9: {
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
  10: {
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
  5: {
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
