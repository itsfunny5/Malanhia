import React, { useEffect, useState } from 'react';
import { ImageOff, X, ZoomIn } from 'lucide-react';
import { isSafeMediaSrc } from './latexUtils';

export interface SvgMediaItem {
  /** Safe image URL, relative path, or `data:image/...` URI. */
  src: string;
  /** Accessible Arabic description of the diagram. */
  alt: string;
  /** Optional caption shown beneath the diagram. */
  caption?: string;
  /** Optional logical key (e.g. `f_two`) for diagnostics or alt fallback. */
  mediaKey?: string;
  /** Optional natural width/height hints for aspect-ratio stability (prevents layout shift). */
  width?: number;
  height?: number;
}

export interface SvgMediaProps extends SvgMediaItem {
  /** Max displayed width on desktop/tablet. Always shrinks responsively to 100% on mobile. */
  maxWidthClass?: string;
  /** Max displayed height in pixels for compact cards (unset = full natural aspect ratio). */
  maxHeightPx?: number;
  /** Enable tap/click-to-zoom modal without using `window.open`. Default: true. */
  allowZoom?: boolean;
  /** Lazy-load offscreen diagrams. Default: true. */
  lazy?: boolean;
  /** Extra CSS classes for the figure wrapper. */
  className?: string;
}

/**
 * Responsive, dark-mode-safe SVG & diagram viewer.
 * - Renders strictly via `<img>` after URL safety validation (zero raw inline SVG injection).
 * - Preserves exact aspect ratio (`max-width: 100%; height: auto`) so fixed-dimension SVGs
 *   from g7t2 never overflow on narrow phones (360px/390px).
 * - Uses a crisp white inner surface frame so white-background diagrams stay sharp in dark mode.
 */
export const SvgMedia: React.FC<SvgMediaProps> = ({
  src,
  alt,
  caption,
  mediaKey,
  width,
  height,
  maxWidthClass = 'max-w-md',
  maxHeightPx,
  allowZoom = true,
  lazy = true,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const safeSrc = isSafeMediaSrc(src);
  const aspectRatio =
    width && height && width > 0 && height > 0 ? `${width} / ${height}` : undefined;

  useEffect(() => {
    setHasError(false);
  }, [src]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  const label = alt || mediaKey || 'شكل هندسي توضيحي';

  return (
    <>
      <figure
        className={`mx-auto my-3 w-full ${maxWidthClass} rounded-xl border overflow-hidden ${className}`}
        style={{
          borderColor: 'var(--border-hair)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="relative bg-white p-3 flex items-center justify-center">
          {!safeSrc || hasError ? (
            <div
              className="flex flex-col items-center justify-center gap-1.5 py-6 px-3 text-center text-xs"
              style={{ color: '#50665b' }}
              role="alert"
            >
              <ImageOff className="w-5 h-5 opacity-75" aria-hidden="true" />
              <span>تعذّر عرض الشكل{mediaKey ? ` (${mediaKey})` : ''}.</span>
            </div>
          ) : (
            <img
              src={src}
              alt={label}
              loading={lazy ? 'lazy' : 'eager'}
              decoding="async"
              width={width}
              height={height}
              onError={() => setHasError(true)}
              className="block max-w-full h-auto mx-auto object-contain select-none"
              style={{
                maxHeight: maxHeightPx ? `${maxHeightPx}px` : undefined,
                aspectRatio,
              }}
            />
          )}

          {allowZoom && safeSrc && !hasError && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label={`تكبير الشكل: ${label}`}
              className="absolute top-2 left-2 inline-flex items-center justify-center w-8 h-8 rounded-lg border shadow-sm transition-opacity hover:opacity-100 opacity-85 cursor-pointer"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                borderColor: '#dce5de',
                color: '#10241b',
              }}
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {caption && (
          <figcaption
            className="px-3 py-2 text-xs text-center border-t leading-relaxed"
            style={{
              borderColor: 'var(--border-hair)',
              color: 'var(--text-muted)',
            }}
          >
            {caption}
          </figcaption>
        )}
      </figure>

      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة مكبّرة: ${label}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-auto rounded-2xl bg-white text-[#10241b] shadow-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-[#dce5de]">
              <span className="text-sm font-semibold truncate">{caption || label}</span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="إغلاق المعاينة"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#dce5de] bg-[#edf2ee] text-[#10241b] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <img
              src={src}
              alt={label}
              className="block max-w-full w-auto h-auto mx-auto object-contain"
              style={{ maxHeight: '72vh' }}
            />
          </div>
        </div>
      )}
    </>
  );
};

export interface SvgMediaGalleryProps {
  items: SvgMediaItem[];
  allowZoom?: boolean;
  maxHeightPx?: number;
  className?: string;
}

/**
 * Responsive grid wrapper when a question, lesson block, or essay attaches multiple SVG diagrams.
 */
export const SvgMediaGallery: React.FC<SvgMediaGalleryProps> = ({
  items,
  allowZoom = true,
  maxHeightPx,
  className = '',
}) => {
  if (!items || items.length === 0) return null;

  if (items.length === 1) {
    return (
      <SvgMedia
        {...items[0]}
        allowZoom={allowZoom}
        maxHeightPx={maxHeightPx}
        className={className}
      />
    );
  }

  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 my-3 ${className}`}>
      {items.map((item, idx) => (
        <SvgMedia
          key={item.mediaKey || `${item.src}-${idx}`}
          {...item}
          maxWidthClass="max-w-full"
          maxHeightPx={maxHeightPx}
          allowZoom={allowZoom}
          className="my-0 h-full"
        />
      ))}
    </div>
  );
};

export default SvgMedia;
