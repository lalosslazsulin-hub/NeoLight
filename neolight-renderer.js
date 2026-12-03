/**
 * NeoLight Stage Renderer
 * Branch: NeoLight-renderer-vm
 */

class NeoLightRenderer {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d', { alpha: false, desynchronized: true });
    this.width = 480;
    this.height = 360;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.assetCache = new Map();
  }

  /**
   * Registers an image/SVG asset for a costume MD5/ID
   */
  registerAsset(assetId, imageElement) {
    this.assetCache.set(assetId, imageElement);
  }

  /**
   * Renders all visible targets in layer order
   */
  draw(targets) {
    // Clear stage with white background
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(0, 0, this.width, this.height);

    for (const target of targets) {
      if (!target.runtime || !target.runtime.visible) continue;

      const { x, y, direction, size, costumeIndex } = target.runtime;
      const costume = target.costumes ? target.costumes[costumeIndex] : null;

      // Convert Scratch coordinates (0,0 center) to Canvas coordinates
      const canvasX = (this.width / 2) + x;
      const canvasY = (this.height / 2) - y;
      const scale = size / 100;
      const rotationRad = (direction - 90) * (Math.PI / 180);

      this.ctx.save();
      this.ctx.translate(canvasX, canvasY);
      this.ctx.rotate(rotationRad);
      this.ctx.scale(scale, scale);

      const img = costume ? this.assetCache.get(costume.assetId) : null;
      if (img) {
        const centerX = costume.rotationCenterX || img.width / 2;
        const centerY = costume.rotationCenterY || img.height / 2;
        this.ctx.drawImage(img, -centerX, -centerY);
      } else if (!target.isStage) {
        // Fallback placeholder vector sprite if costume image isn't loaded yet
        this.ctx.fillStyle = '#ffab19';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 20, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.restore();
    }
  }
}

export default NeoLightRenderer;
