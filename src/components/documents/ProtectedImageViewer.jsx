import { useEffect, useRef } from 'react';

/**
 * Renders an image onto an HTML5 canvas with a viewer-identifying watermark
 * and an overlying interaction guard so VIEW-only recipients cannot right-click
 * "Save image as..." or drag-save the raw image element.
 */
function ProtectedImageViewer({
  blob,
  viewerLabel = 'VIEW ONLY',
  showWatermark = true,
  alt = 'Protected document',
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!blob || !canvasRef.current) return undefined;

    let cancelled = false;
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      if (cancelled || !canvasRef.current) {
        URL.revokeObjectURL(objectUrl);
        return;
      }

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      canvas.width = img.naturalWidth || img.width || 800;
      canvas.height = img.naturalHeight || img.height || 600;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Draw subtle diagonal viewer watermark for VIEW-only previews
      if (showWatermark) {
        const fontSize = Math.max(14, Math.round(Math.min(canvas.width, canvas.height) / 26));
        ctx.save();
        ctx.font = `600 ${fontSize}px Inter, sans-serif`;
        ctx.fillStyle = 'rgba(23, 37, 84, 0.22)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const text = `TRUSTVAULT VIEW ONLY • ${viewerLabel}`;
        const stepX = Math.max(260, fontSize * 18);
        const stepY = Math.max(140, fontSize * 7);

        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((-24 * Math.PI) / 180);

        for (let y = -canvas.height; y <= canvas.height; y += stepY) {
          for (let x = -canvas.width; x <= canvas.width; x += stepX) {
            ctx.strokeText(text, x, y);
            ctx.fillText(text, x, y);
          }
        }
        ctx.restore();
      }

      URL.revokeObjectURL(objectUrl);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };

    img.src = objectUrl;

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [blob, viewerLabel, showWatermark]);

  return (
    <div
      className="protected-image-stage"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        className="protected-image-canvas"
        aria-label={alt}
      />
      <div
        className="protected-image-shield"
        aria-hidden="true"
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      />
    </div>
  );
}

export default ProtectedImageViewer;
