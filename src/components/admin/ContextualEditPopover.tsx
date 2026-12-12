import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ContextualEditPopoverProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  widthPx?: number;
}

interface PopoverCoords {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  isMobile: boolean;
}

const VIEWPORT_PAD = 16;
const ANCHOR_GAP = 8;

export function ContextualEditPopover({
  isOpen,
  anchorEl,
  title,
  icon,
  onClose,
  children,
  widthPx = 600,
}: ContextualEditPopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const computePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;

    if (isMobile) {
      setCoords({
        left: 8,
        top: Math.max(12, Math.round(vh * 0.08)),
        width: vw - 16,
        maxHeight: Math.round(vh * 0.88),
        isMobile: true,
      });
      return;
    }

    const clampedWidth = Math.min(widthPx, vw - VIEWPORT_PAD * 2);
    const maxAllowedHeight = Math.min(700, vh - VIEWPORT_PAD * 2);
    const measuredHeight = Math.min(
      panelRef.current?.offsetHeight || 520,
      maxAllowedHeight
    );

    const rect =
      anchorEl && document.contains(anchorEl)
        ? anchorEl.getBoundingClientRect()
        : null;

    if (!rect) {
      setCoords({
        left: Math.round((vw - clampedWidth) / 2),
        top: Math.max(VIEWPORT_PAD, Math.round((vh - measuredHeight) / 2)),
        width: clampedWidth,
        maxHeight: maxAllowedHeight,
        isMobile: false,
      });
      return;
    }

    // Horizontal alignment: align near anchor left/center while staying cleanly in viewport
    let left = rect.left;
    if (left + clampedWidth > vw - VIEWPORT_PAD) {
      left = rect.right - clampedWidth;
    }
    if (left < VIEWPORT_PAD) {
      left = VIEWPORT_PAD;
    }
    if (left + clampedWidth > vw - VIEWPORT_PAD) {
      left = Math.max(VIEWPORT_PAD, vw - clampedWidth - VIEWPORT_PAD);
    }

    // Vertical placement: prefer directly below card; flip upward if near bottom
    const spaceBelow = vh - rect.bottom - VIEWPORT_PAD - ANCHOR_GAP;
    const spaceAbove = rect.top - VIEWPORT_PAD - ANCHOR_GAP;

    let top: number;
    if (spaceBelow >= measuredHeight) {
      top = rect.bottom + ANCHOR_GAP;
    } else if (spaceAbove >= measuredHeight) {
      top = rect.top - measuredHeight - ANCHOR_GAP;
    } else if (spaceAbove > spaceBelow && spaceAbove >= 260) {
      top = Math.max(VIEWPORT_PAD, rect.top - measuredHeight - ANCHOR_GAP);
    } else if (spaceBelow >= 260) {
      top = Math.min(
        rect.bottom + ANCHOR_GAP,
        Math.max(VIEWPORT_PAD, vh - measuredHeight - VIEWPORT_PAD)
      );
    } else {
      // Anchor card itself is tall or near middle: anchor top near card top, clamped to viewport
      top = Math.min(
        Math.max(VIEWPORT_PAD, rect.top),
        Math.max(VIEWPORT_PAD, vh - measuredHeight - VIEWPORT_PAD)
      );
    }

    top = Math.max(
      VIEWPORT_PAD,
      Math.min(top, Math.max(VIEWPORT_PAD, vh - measuredHeight - VIEWPORT_PAD))
    );

    setCoords({
      left: Math.round(left),
      top: Math.round(top),
      width: Math.round(clampedWidth),
      maxHeight: Math.round(maxAllowedHeight),
      isMobile: false,
    });
  }, [anchorEl, widthPx]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    computePosition();
    const raf = window.requestAnimationFrame(() => computePosition());
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen, computePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => computePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);

    let observer: ResizeObserver | null = null;
    if (panelRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => computePosition());
      observer.observe(panelRef.current);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      observer?.disconnect();
    };
  }, [isOpen, computePosition, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-black/35"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={
          coords
            ? coords.isMobile
              ? {
                  position: 'fixed',
                  left: coords.left,
                  width: coords.width,
                  bottom: 12,
                  maxHeight: coords.maxHeight,
                }
              : {
                  position: 'fixed',
                  left: coords.left,
                  top: coords.top,
                  width: coords.width,
                  maxHeight: coords.maxHeight,
                }
            : {
                position: 'fixed',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                width: `min(${widthPx}px, calc(100vw - 32px))`,
                maxHeight: 'calc(100vh - 32px)',
              }
        }
        className="bg-white dark:bg-[#131C2E] border-2 border-[#092558] dark:border-[#D4A44A] rounded-[22px] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3 bg-[#FAF6EF] dark:bg-[#091120] border-b border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon}
            <h3 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit panel"
            className="p-1.5 rounded-full text-slate-500 dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#182235] hover:text-[#092558] dark:hover:text-white cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 text-[#092558] dark:text-slate-100">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
