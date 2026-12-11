# SNOWSNOB

Juego shooter 3D en navegador basado en la escena de Blender (`Untitled.blend`), con brillos rosas al disparar optimizados para GPUs de bajo rendimiento.

## Jugar online

👉 **[Jugar SNOWSNOB en GitHub Pages](https://melissagobierna-cloud.github.io/snowsnob/)**

## Ejecutar en local

```bash
npm install
npm start
```

Luego abre `http://127.0.0.1:4173/` en tu navegador.

## Controles

- **Ratón** (o arrastrar): Apuntar
- **Clic izquierdo / Espacio**: Disparar brillos rosas
- **W A S D / Flechas**: Mover y esquivar
- **R**: Recargar (12 balas por cargador)
- **Esc**: Pausar

## Optimización GPU

- Sin post-procesado multipasada: el brillo rosa se logra en **1 solo draw call** (`THREE.Points` con buffer preasignado + `AdditiveBlending`).
- Perfil **GPU: Bajo** activo por defecto (`devicePixelRatio` limitado a `1.0`, sin sombras dinámicas ni `antialias`).
- Texturas optimizadas y mapa de entorno tone-mapped (`AgX`).
