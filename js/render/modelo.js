// Carrega um modelo de assets/modelos e aplica o ajuste. Se falhar, quem chamou fica com as formas simples.
export async function carregarModelo(nome, { escala, y, giroY }, usar) {
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { scene } = await new GLTFLoader().loadAsync(`assets/modelos/${nome}.gltf`);
    scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.scale.set(...escala);
    scene.position.y = y;
    scene.rotation.y = giroY;
    usar(scene);
  } catch (e) {
    console.warn(`Modelo ${nome} não carregou; usando o simples.`, e);
  }
}
