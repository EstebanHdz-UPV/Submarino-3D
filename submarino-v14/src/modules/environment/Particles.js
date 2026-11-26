// Partículas en suspensión (sedimento / nieve marina) alrededor del submarino.
export class Particles {
  constructor(sm) {
    const B = BABYLON;
    const tex = new B.DynamicTexture('tex-particula', 64, sm.scene, false);
    const ctx = tex.getContext(); const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); tex.update();
    // nieve marina: más densa y de tamaños variados para dar sensación de volumen y profundidad
    const ps = new B.ParticleSystem('sedimento', 1000, sm.scene);
    ps.particleTexture = tex;
    ps.minEmitBox = new B.Vector3(-22, -10, -22); ps.maxEmitBox = new B.Vector3(22, 10, 22);
    ps.color1 = new B.Color4(0.85, 0.92, 0.92, 0.55); ps.color2 = new B.Color4(0.65, 0.78, 0.8, 0.3); ps.colorDead = new B.Color4(0.7, 0.8, 0.8, 0);
    ps.minSize = 0.02; ps.maxSize = 0.13; ps.minLifeTime = 8; ps.maxLifeTime = 14; ps.emitRate = 100;
    ps.minAngularSpeed = -0.5; ps.maxAngularSpeed = 0.5;
    ps.gravity = new B.Vector3(0, -0.02, 0); ps.direction1 = new B.Vector3(-0.05, -0.03, -0.05); ps.direction2 = new B.Vector3(0.05, 0.03, 0.05);
    ps.minEmitPower = 0.1; ps.maxEmitPower = 0.3; ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    ps.preWarmCycles = 120; ps.preWarmStepOffset = 5;
    this.ps = ps;
  }
  /** Sigue a un nodo (el submarino o la cámara). */
  seguir(node) { this.ps.emitter = node; }
  iniciar() { this.ps.start(); }
  detener() { this.ps.stop(); this.ps.reset(); }
}
