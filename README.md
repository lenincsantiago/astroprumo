# Astroprumo

**pt-BR** · [English below](#english)

Jogo 3D de pilotagem espacial que roda no navegador, no computador e no celular. Você pilota um módulo em **9 missões com física real**: pousa na Lua, em Marte, em Europa e num asteroide, e se encontra e acopla com uma estação e um depósito de combustível em movimento.

> **Versão 0.13.0-beta.** O jogo está em **beta e em desenvolvimento ativo**: pode ter erros, e as missões, os gráficos e os controles ainda mudam. Se achar um problema, abra uma *issue*.

**Jogue aqui:** https://lenincsantiago.github.io/astroprumo/ (também em https://alert-ivory-pony-34.hostingersite.com/)

![O módulo chegando à pista da Base Prumo, na Lua](imagens/01-lua-base.jpg)

<table>
  <tr>
    <td><img src="imagens/06-noite-lanterna.jpg" alt="A lanterna no chão e o farol na missão noturna, com o módulo quase invisível no escuro"><br><sub>Resgate noturno: a lanterna e o farol</sub></td>
    <td><img src="imagens/07-cratera-tycho.jpg" alt="Descida na cratera Tycho, com o rover, os destroços e as rochas"><br><sub>Cratera Tycho: rover, destroços e rochas</sub></td>
  </tr>
  <tr>
    <td><img src="imagens/02-marte-olimpo.jpg" alt="Módulo sobre a pista no cume do Monte Olimpo, em Marte, com as crateras do topo ao fundo"><br><sub>Marte: o cume do Monte Olimpo</sub></td>
    <td><img src="imagens/08-europa-som-do-oceano.jpg" alt="Módulo num vale de gelo em Europa, com o instrumento cravado, a fenda azul se abrindo e Júpiter no céu"><br><sub>Europa, "O som do oceano": a fenda se abre e é hora de fugir</sub></td>
  </tr>
  <tr>
    <td><img src="imagens/04-acoplagem-estacao.jpg" alt="Aproximação da porta da Estação Prumo, em órbita da Lua"><br><sub>Acoplagem com a estação em órbita da Lua</sub></td>
    <td><img src="imagens/05-espaco-deposito.jpg" alt="Aproximação do depósito de combustível em espaço profundo"><br><sub>Depósito girando no espaço profundo</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="imagens/09-bennu-nightingale.jpg" alt="Módulo sobre o local de coleta em Bennu, com o chão escuro de entulho e blocos de rocha"><br><sub>Bennu, local Nightingale: chão de entulho escuro e blocos de rocha</sub></td>
  </tr>
</table>

## As missões

| Missão | Mundo | Objetivo |
| --- | --- | --- |
| 1 | Lua | Pouso de qualificação sobre a pista da Base Prumo (a aula) |
| 2 | Lua | Reabastecimento da base, a partir da órbita: a carga é frágil |
| 3 | Lua | Resgate noturno: você parte de dia, cruza a divisa e acha, no escuro, o farol de um módulo caído |
| 4 | Lua | Rover com instrumentos no fundo da cratera Tycho |
| 5 | Europa | "O som do oceano": pousar num vale de gelo, escutar o oceano e fugir quando a fenda se abre |
| 6 | Marte | Monte Olimpo: pousar no cume, recolher lava jovem e voltar à órbita (g = 3,71 m/s²) |
| 7 | Bennu (asteroide) | Coleta de amostra por toque e arremetida, a menos de 0,1 m/s |
| 8 | Lua | Encontro e acoplagem com a Estação Prumo, em órbita |
| 9 | Espaço profundo | Acoplagem num depósito de combustível que gira |

Todas as missões ficam liberadas desde o começo, e não há vidas: cada uma pode ser repetida quantas vezes quiser.

Quando o módulo entra na sombra, uma lanterna liga sozinha e ilumina o chão à frente e aos lados. Nas acoplagens ela vira um farol na ponta do módulo, e luzes de posição marcam o módulo e o alvo.

## Física real

- Gravidade de Newton, `g = GM/r²`, com a **gravidade real** de cada mundo: Lua 1,62, Marte 3,71, Europa 1,31 e Bennu 0,00006 m/s².
- Órbitas de verdade: acelerar para a frente sobe a órbita e você fica para trás.
- Arrasto do ar em Marte e vento de poeira.
- Luz e sombra: o Sol tem a altura real de cada lugar (3° no polo sul da Lua, 11° na Tranquilidade, como nos pousos da Apollo), o planeta tapa o Sol no lado da noite, o relevo projeta sombra no chão e a sombra das rochas segue o Sol. Lá no alto, o módulo continua ao Sol depois que anoitece no chão.
- Propulsores de translação (RCS) com tanque próprio e regras de acoplagem baseadas nas reais: aproximação de até 0,10 m/s, lateral de até 0,05 m/s, alinhamento de até 5°.
- Assistente de acoplagem: segure `I` (no celular, toque no botão **Auto**) e ele leva o módulo pela linha verde até a porta, sem passar da velocidade segura.
- Lua e Europa (2 km de raio) e Marte (6 km) estão em escala reduzida, porque as velocidades orbitais reais não cabem num jogo. Bennu usa tamanho e gravidade reais.

## Controles

| Entrada | Ação |
| --- | --- |
| `←` `→` ou `A` `D` | girar o módulo |
| `Espaço`, `↑` ou `W` | ligar o motor |
| `I` `K` `J` `L` | propulsores de translação (RCS): frente, trás, esquerda, direita (nas acoplagens, segure `I`) |
| `P` ou `Esc` | pausar |
| `R` | reiniciar a fase |
| `M` | ligar ou desligar o som |
| `F` | ligar ou desligar a lanterna |
| Toque | botões na tela (nas acoplagens, setas do RCS e o botão Auto do assistente) |
| Controle de jogo | analógico esquerdo gira, gatilho acelera, analógico direito faz o RCS; nos menus, direcional anda, `A` confirma e `B` volta |

## Tecnologia

HTML5, CSS3 e JavaScript puro (módulos ES), com [three.js](https://threejs.org/). Sem framework e sem etapa de build. Sons gerados por código (Web Audio). O progresso fica salvo no navegador.

## Qualidade gráfica

O jogo escolhe a qualidade sozinho pelo aparelho. Para forçar, acrescente `?q=low`, `?q=medium` ou `?q=high` ao endereço. O brilho em volta das luzes e da chama só existe na alta.

## Rodar no seu computador

```bash
python3 -m http.server 8000
```

Depois abra <http://localhost:8000/> no navegador.

## Créditos e licença do modelo 3D

Os modelos 3D do módulo lunar, dos habitats, da cúpula, dos painéis solares e da antena da base, do rover e dos destroços da cratera Tycho, da estação (missão 8), do depósito de combustível (missão 9), do farol (missão 3), da broca de coleta (missão 6), e de parte das rochas da Lua (`assets/modelos/`, menos `SM_RochaC` a `SM_RochaF`) foram gerados com o Tripo, no plano gratuito. Eles estão aqui apenas para demonstração, sem fins comerciais, e não fazem parte de nenhuma licença de código deste projeto. O uso segue os termos do Tripo: https://www.tripo3d.ai/terms

O código deste projeto está sob a licença MIT (arquivo `LICENSE`). Os modelos 3D em `assets/modelos/` ficam fora dela.

Quatro das rochas são os modelos *Moon Rock 01, 02, 05 e 06*, do Poly Haven (https://polyhaven.com/models/nature), em domínio público (CC0), simplificados e acinzentados: `assets/modelos/SM_RochaC` a `SM_RochaF`.

A fenda que se abre na missão 5 (`assets/modelos/SM_Fenda.bin`) usa os pedaços do modelo *Bomb Crack Ground Line (Free)* (https://sketchfab.com/3d-models/bomb-crack-ground-line-free-5e906b5785004affae6b5c53c58d736a), de paulyang, licença CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Alterações: a placa parada e as texturas saíram, o modelo foi girado, reduzido e convertido, e o movimento original foi trocado por quedas calculadas com a gravidade de Europa. Esse arquivo fica fora da licença MIT. Os gêiseres são feitos por código.

O instrumento de escuta da missão 5 (`assets/modelos/SM_Sismografo`) foi gerado por IA na Tripo, a partir de texto, e reduzido para o jogo. Vale para ele o mesmo que para os demais modelos da Tripo.

O solo de Marte usa as texturas *Red Laterite Soil Stones* (https://polyhaven.com/a/red_laterite_soil_stones) e *Dirt Aerial 03* (https://polyhaven.com/a/dirt_aerial_03), do Poly Haven, em domínio público (CC0): `assets/texturas/marte_*.jpg`. No jogo a cor é clareada para o laranja de Marte.

A cor de Marte vista de longe vem do mosaico colorido *Viking MDIM 2.1* (https://commons.wikimedia.org/wiki/File:Mars_Viking_MDIM21_ClrMosaic_1km.jpg), da NASA / JPL / USGS, em domínio público, reduzido para 1920×960: `assets/texturas/marte_nasa.jpg`. A fonte da imagem não endossa este jogo.

Os paredões e as dunas de Marte usam as texturas *Rock Face* (https://polyhaven.com/a/rock_face) e a ondulação de *Sand 03* (https://polyhaven.com/a/sand_03), do Poly Haven, em domínio público (CC0): `assets/texturas/marte_rocha_*.jpg` (rock_face) e `marte_duna_nor_gl.jpg` (sand_03). As rochas de Marte são os mesmos modelos da Lua, tingidos.

O solo de Bennu usa a textura *Gray Rocks* (https://polyhaven.com/a/gray_rocks), e os veios claros de algumas rochas usam *Dark Rock* (https://polyhaven.com/a/dark_rock), ambas do Poly Haven, em domínio público (CC0): `assets/texturas/bennu_diff.jpg`, `bennu_nor_gl.jpg` e `bennu_rocha.jpg`. No jogo o asteroide é bem mais claro que o real (cerca de 4% de albedo), como nas fotos tratadas da NASA, para mostrar os detalhes.


O céu usa estrelas reais do catálogo *HYG v4.1* (https://www.astronexus.com/projects/hyg), de David Nash, licença CC BY-SA 4.0: as 5.070 estrelas de brilho até 6,0, em `assets/ceu/estrelas.json` (só posição, brilho e cor, reorganizados). A Via Láctea é o panorama *The Milky Way panorama* (eso0932a, https://www.eso.org/public/images/eso0932a/), de ESO / S. Brunier, licença CC BY 4.0, reduzido para 4096×2048: `assets/ceu/via-lactea.jpg`. As fontes não endossam este jogo.

As pistas de pouso usam as texturas *Hangar Concrete Floor* (https://polyhaven.com/a/hangar_concrete_floor), *Metal Plate 02* (https://polyhaven.com/a/metal_plate_02) e *Blue Metal Plate* (https://polyhaven.com/a/blue_metal_plate), do Poly Haven, em domínio público (CC0): `assets/texturas/pista_lua_*.jpg`, `pista_marte_*.jpg` e `pista_europa_*.jpg`. As imagens de cor foram clareadas.

As lavas do Monte Olimpo usam a textura *Dark Rock* (https://polyhaven.com/a/dark_rock), e a segunda foto do chão da Lua, em escala grande, usa *Rock Boulder Dry* (https://polyhaven.com/a/rock_boulder_dry), ambas do Poly Haven, em domínio público (CC0): `assets/texturas/marte_lava_*.jpg` e `assets/texturas/lua_longe_*.jpg`. As lascas de gelo de Europa reaproveitam as texturas de gelo do chão.

O gelo de Europa usa as texturas *Snow 02* (https://polyhaven.com/a/snow_02), do Poly Haven, e *Ice 002* e *Ice 004* (https://ambientcg.com/view?id=Ice004), do ambientCG, todas em domínio público (CC0): `assets/texturas/europa_*.jpg`. Das fotos entram só o desenho e o relevo (neve e rachaduras); a cor, as faixas avermelhadas e os blocos de gelo são feitos por código.

A marca de pneu do rover na cratera Tycho vem da textura *Moon Track 03*, do Poly Haven (https://polyhaven.com/a/moon_track_03), em domínio público (CC0): `assets/texturas/lua_trilha.jpg`.

O solo da Lua usa a textura *Moon 02*, do Poly Haven (https://polyhaven.com/a/moon_02), em domínio público (CC0): `assets/texturas/`. No jogo a cor é puxada para o cinza.

As manchas claras e escuras vistas de longe vêm do mapa de cor da sonda LRO, no *CGI Moon Kit* do Scientific Visualization Studio, da NASA (https://svs.gsfc.nasa.gov/4720): `assets/texturas/lua_nasa.jpg`. A NASA é a fonte da imagem e não endossa este jogo.

A imagem da Terra (`assets/terra.jpg`) é da NASA Earth Observatory, *Blue Marble: Next Generation*, reduzida para 2048×1024 e com os oceanos clareados. Fonte: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/january/world.200401.3x5400x2700.jpg

O mapa de Júpiter (`assets/jupiter.jpg`) é o mosaico cilíndrico *Cassini's Best Maps of Jupiter* (PIA07782), da NASA / JPL / Instituto de Ciência Espacial, em domínio público, recortado nos polos e reduzido para 2048×1024. Fonte: https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/ . A NASA é a fonte da imagem e não endossa este jogo.

O desenho de Europa visto de longe vem do mosaico global *Europa Voyager-Galileo SSI* (https://commons.wikimedia.org/wiki/File:Europa_Voyager_GalileoSSI_global_mosaic.jpg), do U.S. Geological Survey / Planetary Data System, em domínio público, 1024×512: `assets/texturas/europa_nasa.jpg`. Só o brilho dele é usado. A fonte da imagem não endossa este jogo.
## Versões

O projeto começou em 25/11/2026 e já passou de 100 alterações em poucas semanas (até 08/12/2026). Enquanto estiver em beta, a versão é `0.N.0-beta`, em que **N sobe a cada cerca de 10 alterações** (v0.10.0-beta = 105 alterações). A versão 1.0 chega quando o jogo sair do beta. O número aparece na tela inicial do jogo.

- **0.13.0-beta (08/12/2026):** na missão 5, a fenda agora se abre em pedaços de gelo, com um vão azul e três jatos de água que congelam e caem com a gravidade de Europa.
- **0.12.0-beta (07/12/2026):** Bennu realista e claro (chão de entulho, cratera Nightingale, paredão e milhares de pedras); Europa com gelo rachado, lascas 3D, muralha de blocos e céu em tamanho real; cores reais de Marte; céu da Lua como o olho vê.
- **0.11.0-beta (07/12/2026):** o mapa é montado em fatias (a tela não congela mais ao carregar); Io, Ganimedes e Calisto no céu de Europa; luar da Terra no lado escuro da Lua e Terra com fases; planetas reais no céu de Bennu (posições de 20/10/2020); Via Láctea sem riscos.
- **0.10.0-beta (07/12/2026):** céu real em todas as missões (83 mil estrelas do catálogo HYG e a Via Láctea da ESO, nítidas), céu de Marte com Fobos, Deimos e a Terra, e a versão beta na tela inicial.


---

## English

A 3D space-piloting game that runs in the browser, on desktop and mobile. You fly a lander through **9 missions with real physics**: land on the Moon, Mars, Europa and an asteroid, and rendezvous and dock with a moving station and a fuel depot.

> **Version 0.13.0-beta.** The game is in **beta and under active development**: it may have bugs, and the missions, graphics and controls are still changing. If you find a problem, open an *issue*.

**Play here:** https://lenincsantiago.github.io/astroprumo/ (also at https://alert-ivory-pony-34.hostingersite.com/)

![The lander approaching the Base Prumo runway on the Moon](imagens/01-lua-base.jpg)

<table>
  <tr>
    <td><img src="imagens/06-noite-lanterna.jpg" alt="The flashlight on the ground and the beacon in the night mission, with the lander almost invisible in the dark"><br><sub>Night rescue: the flashlight and the beacon</sub></td>
    <td><img src="imagens/07-cratera-tycho.jpg" alt="Descent into Tycho crater, with the rover, the wreckage and the rocks"><br><sub>Tycho crater: rover, wreckage and rocks</sub></td>
  </tr>
  <tr>
    <td><img src="imagens/02-marte-olimpo.jpg" alt="Lander on the runway at the summit of Olympus Mons on Mars, with the summit craters in the background"><br><sub>Mars: the summit of Olympus Mons</sub></td>
    <td><img src="imagens/08-europa-som-do-oceano.jpg" alt="Lander in an ice valley on Europa, with the instrument planted in the ice, the blue crack opening and Jupiter in the sky"><br><sub>Europa, "The Sound of the Ocean": the crack opens and it's time to run</sub></td>
  </tr>
  <tr>
    <td><img src="imagens/04-acoplagem-estacao.jpg" alt="Approach to the door of Prumo Station, in orbit around the Moon"><br><sub>Docking with the station in lunar orbit</sub></td>
    <td><img src="imagens/05-espaco-deposito.jpg" alt="Approach to the fuel depot in deep space"><br><sub>Depot spinning in deep space</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="imagens/09-bennu-nightingale.jpg" alt="Lander over the sampling site on Bennu, with dark rubble ground and boulders"><br><sub>Bennu, Nightingale site: dark rubble ground and boulders</sub></td>
  </tr>
</table>

## The missions

| Mission | World | Objective |
| --- | --- | --- |
| 1 | Moon | Qualification landing on the Base Prumo runway (the tutorial) |
| 2 | Moon | Resupply the base from orbit: the cargo is fragile |
| 3 | Moon | Night rescue: you start in daylight, cross the terminator and find, in the dark, the beacon of a crashed lander |
| 4 | Moon | Rover with instruments at the bottom of Tycho crater |
| 5 | Europa | "The Sound of the Ocean": land in an ice valley, listen to the ocean and run when the crack opens |
| 6 | Mars | Olympus Mons: land on the summit, collect young lava and return to orbit (g = 3.71 m/s²) |
| 7 | Bennu (asteroid) | Touch-and-go sample collection, below 0.1 m/s |
| 8 | Moon | Rendezvous and docking with Prumo Station, in orbit |
| 9 | Deep space | Docking with a spinning fuel depot |

All missions are unlocked from the start, and there are no lives: you can repeat each one as many times as you like.

When the lander enters shadow, a flashlight turns on by itself and lights the ground ahead and to the sides. During docking it becomes a beacon at the tip of the lander, and position lights mark the lander and the target.

## Real physics

- Newtonian gravity, `g = GM/r²`, with each world's **real gravity**: Moon 1.62, Mars 3.71, Europa 1.31 and Bennu 0.00006 m/s².
- Real orbits: accelerating forward raises the orbit and you fall behind.
- Air drag on Mars and dust wind.
- Light and shadow: the Sun has the real elevation for each place (3° at the Moon's south pole, 11° at Tranquility, as in the Apollo landings), the planet blocks the Sun on the night side, the terrain casts shadows on the ground and the rock shadows follow the Sun. Up high, the lander stays in sunlight after night falls on the ground.
- Translation thrusters (RCS) with their own tank and docking rules based on the real ones: approach up to 0.10 m/s, lateral up to 0.05 m/s, alignment within 5°.
- Docking assistant: hold `I` (on mobile, tap the **Auto** button) and it flies the lander along the green line to the door, never exceeding the safe speed.
- The Moon and Europa (2 km radius) and Mars (6 km) are scaled down, because real orbital speeds don't fit in a game. Bennu uses real size and gravity.

## Controls

| Input | Action |
| --- | --- |
| `←` `→` or `A` `D` | rotate the lander |
| `Space`, `↑` or `W` | fire the engine |
| `I` `K` `J` `L` | translation thrusters (RCS): forward, back, left, right (during docking, hold `I`) |
| `P` or `Esc` | pause |
| `R` | restart the level |
| `M` | turn sound on or off |
| `F` | turn the flashlight on or off |
| Touch | on-screen buttons (during docking, RCS arrows and the assistant's Auto button) |
| Gamepad | left stick rotates, trigger fires the engine, right stick controls the RCS; in menus, D-pad moves, `A` confirms and `B` goes back |

## Technology

HTML5, CSS3 and plain JavaScript (ES modules), with [three.js](https://threejs.org/). No framework and no build step. Sounds generated by code (Web Audio). Progress is saved in the browser.

## Graphics quality

The game picks the quality by itself based on the device. To force it, add `?q=low`, `?q=medium` or `?q=high` to the address. The glow around lights and the flame only exists on high.

## Run on your computer

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/> in your browser.

## Credits and 3D model license

The 3D models of the lunar lander, the habitats, the dome, the solar panels and the base antenna, the rover and the wreckage in Tycho crater, the station (mission 8), the fuel depot (mission 9), the beacon (mission 3), the sampling drill (mission 6), and some of the Moon rocks (`assets/modelos/`, except `SM_RochaC` to `SM_RochaF`) were generated with Tripo, on the free plan. They are here for demonstration only, not for commercial use, and are not part of any code license of this project. Use follows Tripo's terms: https://www.tripo3d.ai/terms

This project's code is under the MIT license (`LICENSE` file). The 3D models in `assets/modelos/` are outside it.

Four of the rocks are the models *Moon Rock 01, 02, 05 and 06*, from Poly Haven (https://polyhaven.com/models/nature), in the public domain (CC0), simplified and grayed: `assets/modelos/SM_RochaC` to `SM_RochaF`.

The crack that opens in mission 5 (`assets/modelos/SM_Fenda.bin`) uses pieces of the model *Bomb Crack Ground Line (Free)* (https://sketchfab.com/3d-models/bomb-crack-ground-line-free-5e906b5785004affae6b5c53c58d736a), by paulyang, CC BY 4.0 license (https://creativecommons.org/licenses/by/4.0/). Changes: the static slab and the textures were removed, the model was rotated, reduced and converted, and the original motion was replaced by falls computed with Europa's gravity. This file is outside the MIT license. The geysers are made by code.

The listening instrument in mission 5 (`assets/modelos/SM_Sismografo`) was generated by AI in Tripo, from text, and reduced for the game. The same applies to it as to the other Tripo models.

Mars' ground uses the textures *Red Laterite Soil Stones* (https://polyhaven.com/a/red_laterite_soil_stones) and *Dirt Aerial 03* (https://polyhaven.com/a/dirt_aerial_03), from Poly Haven, in the public domain (CC0): `assets/texturas/marte_*.jpg`. In the game the color is lightened toward Mars orange.

Mars' color seen from afar comes from the color mosaic *Viking MDIM 2.1* (https://commons.wikimedia.org/wiki/File:Mars_Viking_MDIM21_ClrMosaic_1km.jpg), by NASA / JPL / USGS, in the public domain, reduced to 1920×960: `assets/texturas/marte_nasa.jpg`. The image source does not endorse this game.

Mars' cliffs and dunes use the textures *Rock Face* (https://polyhaven.com/a/rock_face) and the ripples of *Sand 03* (https://polyhaven.com/a/sand_03), from Poly Haven, in the public domain (CC0): `assets/texturas/marte_rocha_*.jpg` (rock_face) and `marte_duna_nor_gl.jpg` (sand_03). The Mars rocks are the same models as the Moon's, tinted.

Bennu's ground uses the texture *Gray Rocks* (https://polyhaven.com/a/gray_rocks), and the light veins in some rocks use *Dark Rock* (https://polyhaven.com/a/dark_rock), both from Poly Haven, in the public domain (CC0): `assets/texturas/bennu_diff.jpg`, `bennu_nor_gl.jpg` and `bennu_rocha.jpg`. In the game the asteroid is much brighter than the real one (about 4% albedo), as in NASA's processed photos, to show the details.

The sky uses real stars from the *HYG v4.1* catalog (https://www.astronexus.com/projects/hyg), by David Nash, CC BY-SA 4.0 license: the 5,070 stars of brightness up to 6.0, in `assets/ceu/estrelas.json` (only position, brightness and color, reorganized). The Milky Way is the panorama *The Milky Way panorama* (eso0932a, https://www.eso.org/public/images/eso0932a/), by ESO / S. Brunier, CC BY 4.0 license, reduced to 4096×2048: `assets/ceu/via-lactea.jpg`. The sources do not endorse this game.

The landing pads use the textures *Hangar Concrete Floor* (https://polyhaven.com/a/hangar_concrete_floor), *Metal Plate 02* (https://polyhaven.com/a/metal_plate_02) and *Blue Metal Plate* (https://polyhaven.com/a/blue_metal_plate), from Poly Haven, in the public domain (CC0): `assets/texturas/pista_lua_*.jpg`, `pista_marte_*.jpg` and `pista_europa_*.jpg`. The color images were lightened.

Olympus Mons' lavas use the texture *Dark Rock* (https://polyhaven.com/a/dark_rock), and the second photo of the Moon's ground, at large scale, uses *Rock Boulder Dry* (https://polyhaven.com/a/rock_boulder_dry), both from Poly Haven, in the public domain (CC0): `assets/texturas/marte_lava_*.jpg` and `assets/texturas/lua_longe_*.jpg`. Europa's ice chips reuse the ground ice textures.

Europa's ice uses the textures *Snow 02* (https://polyhaven.com/a/snow_02), from Poly Haven, and *Ice 002* and *Ice 004* (https://ambientcg.com/view?id=Ice004), from ambientCG, all in the public domain (CC0): `assets/texturas/europa_*.jpg`. From the photos only the pattern and relief (snow and cracks) are used; the color, the reddish bands and the ice blocks are made by code.

The rover's tire track in Tycho crater comes from the texture *Moon Track 03*, from Poly Haven (https://polyhaven.com/a/moon_track_03), in the public domain (CC0): `assets/texturas/lua_trilha.jpg`.

The Moon's ground uses the texture *Moon 02*, from Poly Haven (https://polyhaven.com/a/moon_02), in the public domain (CC0): `assets/texturas/`. In the game the color is pulled toward gray.

The light and dark patches seen from afar come from the LRO probe's color map, in the *CGI Moon Kit* of NASA's Scientific Visualization Studio (https://svs.gsfc.nasa.gov/4720): `assets/texturas/lua_nasa.jpg`. NASA is the image source and does not endorse this game.

The Earth image (`assets/terra.jpg`) is from NASA Earth Observatory, *Blue Marble: Next Generation*, reduced to 2048×1024 with the oceans lightened. Source: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/january/world.200401.3x5400x2700.jpg

The Jupiter map (`assets/jupiter.jpg`) is the cylindrical mosaic *Cassini's Best Maps of Jupiter* (PIA07782), by NASA / JPL / Space Science Institute, in the public domain, cropped at the poles and reduced to 2048×1024. Source: https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/ . NASA is the image source and does not endorse this game.

Europa's look from afar comes from the global mosaic *Europa Voyager-Galileo SSI* (https://commons.wikimedia.org/wiki/File:Europa_Voyager_GalileoSSI_global_mosaic.jpg), by the U.S. Geological Survey / Planetary Data System, in the public domain, 1024×512: `assets/texturas/europa_nasa.jpg`. Only its brightness is used. The image source does not endorse this game.

## Versions

The project started on Nov 25, 2026 and has passed 100 changes in a few weeks (as of Dec 8, 2026). While in beta, the version is `0.N.0-beta`, where **N goes up about every 10 changes** (v0.10.0-beta = 105 changes). Version 1.0 arrives when the game leaves beta. The number appears on the game's start screen.

- **0.13.0-beta (Dec 8, 2026):** in mission 5, the crack now opens in ice chunks, with a blue gap and three water jets that freeze and fall with Europa's gravity.
- **0.12.0-beta (Dec 7, 2026):** realistic, bright Bennu (rubble ground, Nightingale crater, cliff wall and thousands of rocks); Europa with cracked ice, 3D chips, a wall of blocks and a true-size sky; real Mars colors; the Moon's sky as the eye sees it.
- **0.11.0-beta (Dec 7, 2026):** the map is built in slices (the screen no longer freezes while loading); Io, Ganymede and Callisto in Europa's sky; earthshine on the Moon's dark side and Earth with phases; real planets in Bennu's sky (positions of Oct 20, 2020); Milky Way without streaks.
- **0.10.0-beta (Dec 7, 2026):** real sky in all missions (83 thousand stars from the HYG catalog and ESO's sharp Milky Way), Mars' sky with Phobos, Deimos and Earth, and the beta version on the start screen.
