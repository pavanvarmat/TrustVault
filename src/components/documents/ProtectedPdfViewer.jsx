import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import LoadingSpinner from '../common/LoadingSpinner';
import ErrorMessage from '../common/ErrorMessage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function drawWatermark(canvas, viewerLabel) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fontSize = Math.max(14, Math.round(Math.min(canvas.width, canvas.height) / 34));
  ctx.save();
  ctx.font = `600 ${fontSize}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(23, 37, 84, 0.16)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const text = `TRUSTVAULT VIEW ONLY • ${viewerLabel}`;
  const stepX = Math.max(280, fontSize * 18);
  const stepY = Math.max(160, fontSize * 8);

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

/**
 * Renders PDF pages onto HTML5 canvases instead of an <iframe src="blob:...">
 * so Chrome's built-in PDF extension toolbar and "Save as..." context menu cannot appear.
 */
function ProtectedPdfViewer({
  blob,
  showWatermark = true,
  viewerLabel = 'VIEW ONLY',
}) {
  const containerRef = useRef(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load PDF document once per blob
  useEffect(() => {
    if (!blob) return undefined;

    let cancelled = false;
    let loadingTask = null;

    async function loadDocument() {
      setLoading(true);
      setError('');
      setPdfDoc(null);

      try {
        const buffer = await blob.arrayBuffer();
        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
          wasmUrl: '/pdfjs-wasm/',
        });
        const loaded = await loadingTask.promise;

        if (cancelled) {
          if (typeof loadingTask?.destroy === 'function') {
            loadingTask.destroy().catch(() => {});
          }
          return;
        }

        setNumPages(loaded.numPages);
        setPdfDoc(loaded);
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setError('Unable to load PDF preview cleanly.');
          setLoading(false);
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [blob]);

  // Render pages whenever loaded PDF or zoom scale changes
  useEffect(() => {
    if (!pdfDoc) return undefined;

    let cancelled = false;
    const renderTasks = [];

    async function renderPages() {
      setLoading(true);
      setError('');

      try {
        const host = containerRef.current;
        if (!host) return;
        host.innerHTML = '';

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
          if (cancelled) break;

          const page = await pdfDoc.getPage(pageNumber);
          const viewport = page.getViewport({ scale });

          const pageWrapper = document.createElement('div');
          pageWrapper.className = 'protected-pdf-page';

          const canvas = document.createElement('canvas');
          canvas.className = 'protected-pdf-canvas';
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          const shield = document.createElement('div');
          shield.className = 'protected-image-shield';
          shield.setAttribute('aria-hidden', 'true');
          shield.addEventListener('contextmenu', (e) => e.preventDefault());
          shield.addEventListener('dragstart', (e) => e.preventDefault());

          pageWrapper.appendChild(canvas);
          pageWrapper.appendChild(shield);
          host.appendChild(pageWrapper);

          const ctx = canvas.getContext('2d');
          const task = page.render({
            canvasContext: ctx,
            viewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
          });
          renderTasks.push(task);
          await task.promise;

          if (!cancelled && showWatermark) {
            drawWatermark(canvas, viewerLabel);
          }
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setError('Unable to render PDF preview cleanly.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    renderPages();

    return () => {
      cancelled = true;
      for (const task of renderTasks) {
        if (task && typeof task.cancel === 'function') {
          try {
            task.cancel();
          } catch {
            // Ignore cancellation errors
          }
        }
      }
    };
  }, [pdfDoc, scale, showWatermark, viewerLabel]);

  return (
    <div
      className="protected-pdf-root"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="protected-pdf-toolbar">
        <span className="protected-pdf-meta">
          {numPages > 0 ? `${numPages} page${numPages > 1 ? 's' : ''}` : 'PDF Preview'}
        </span>

        <div className="protected-pdf-controls">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setScale((s) => Math.max(0.65, Number((s - 0.15).toFixed(2))))}
            aria-label="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <span className="protected-pdf-zoom">{Math.round(scale * 100)}%</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))}
            aria-label="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setScale(1.15)}
            aria-label="Reset zoom"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {error ? (
        <div style={{ padding: 'var(--space-6)' }}>
          <ErrorMessage title="PDF Preview Error" message={error} />
        </div>
      ) : (
        <div className="protected-pdf-scroll">
          {loading && <LoadingSpinner label="Rendering protected PDF pages..." />}
          <div ref={containerRef} className="protected-pdf-pages" />
        </div>
      )}
    </div>
  );
}

export default ProtectedPdfViewer;
