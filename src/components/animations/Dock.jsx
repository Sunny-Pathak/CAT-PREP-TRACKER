import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import gsap from 'gsap';

/**
 * Dock & DockItem
 * Smooth 120fps GSAP quickTo magnification dock (zero React state re-renders on mousemove)
 * for both desktop (left vertical dock) and mobile (bottom horizontal dock).
 */

const DockContext = createContext({
  subscribe: () => () => {},
  direction: 'vertical',
  magnification: 1.4,
  distance: 120,
  baseItemSize: 46
});

export function Dock({
  children,
  direction = 'vertical', // 'vertical' | 'horizontal'
  magnification = 1.35,
  distance = 110,
  baseItemSize = 44,
  className = '',
  style = {}
}) {
  const containerRef = useRef(null);
  const cachedRectRef = useRef(null);
  const listenersRef = useRef(new Set());

  const subscribe = useCallback((fn) => {
    listenersRef.current.add(fn);
    return () => listenersRef.current.delete(fn);
  }, []);

  const notify = useCallback((pos) => {
    listenersRef.current.forEach((fn) => fn(pos));
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (containerRef.current) {
      cachedRectRef.current = containerRef.current.getBoundingClientRect();
    }
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (!cachedRectRef.current && containerRef.current) {
      cachedRectRef.current = containerRef.current.getBoundingClientRect();
    }
    const rect = cachedRectRef.current;
    if (!rect) return;
    const pos = direction === 'vertical' ? e.clientY - rect.top : e.clientX - rect.left;
    notify(pos);
  }, [direction, notify]);

  const handleMouseLeave = useCallback(() => {
    cachedRectRef.current = null;
    notify(null);
  }, [notify]);

  return (
    <DockContext.Provider value={{ subscribe, direction, magnification, distance, baseItemSize }}>
      <div
        ref={containerRef}
        className={`reactbits-dock-container ${direction} ${className}`}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          display: 'flex',
          flexDirection: direction === 'vertical' ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          ...style
        }}
      >
        {children}
      </div>
    </DockContext.Provider>
  );
}

export function DockItem({
  children,
  onClick,
  active = false,
  className = '',
  ariaLabel = '',
  tooltipTitle = '',
  tooltipTag = '',
  style = {}
}) {
  const { subscribe, direction, magnification, distance, baseItemSize } = useContext(DockContext);
  const itemRef = useRef(null);
  const quickScaleRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const el = itemRef.current;
    if (!el) return;

    const reduced = typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!reduced) {
      quickScaleRef.current = gsap.quickTo(el, 'scale', {
        duration: 0.22,
        ease: 'power3.out'
      });
    }

    const unsubscribe = subscribe((pos) => {
      if (reduced || !quickScaleRef.current) return;
      if (pos === null || magnification <= 1) {
        quickScaleRef.current(1);
        return;
      }

      const itemCenter = direction === 'vertical'
        ? el.offsetTop + el.offsetHeight / 2
        : el.offsetLeft + el.offsetWidth / 2;

      const delta = Math.abs(pos - itemCenter);
      if (delta >= distance) {
        quickScaleRef.current(1);
        return;
      }

      const factor = Math.cos((delta / distance) * (Math.PI / 2));
      const targetScale = 1 + (magnification - 1) * Math.pow(factor, 1.5);
      quickScaleRef.current(targetScale);
    });

    return () => {
      unsubscribe();
      gsap.killTweensOf(el);
    };
  }, [subscribe, direction, magnification, distance]);

  return (
    <button
      ref={itemRef}
      type="button"
      className={`reactbits-dock-item dock-nav-item ${active ? 'active' : ''} ${isHovered ? 'hovered' : ''} ${className}`}
      onClick={(e) => {
        setIsHovered(false);
        onClick?.(e);
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible')) {
          setIsHovered(true);
        }
      }}
      onBlur={() => setIsHovered(false)}
      aria-label={ariaLabel || tooltipTitle}
      style={{
        width: direction === 'horizontal' ? undefined : baseItemSize,
        height: direction === 'horizontal' ? undefined : baseItemSize,
        transformOrigin: direction === 'vertical' ? 'left center' : 'center bottom',
        zIndex: isHovered ? 20 : 1,
        ...style
      }}
    >
      {active && <span className="dock-active-glow-pill" />}
      <div className="dock-icon-wrapper">
        {children}
      </div>

      {tooltipTitle && (
        <div className={`dock-floating-tooltip ${isHovered ? 'visible' : ''}`}>
          <span className="tooltip-title">{tooltipTitle}</span>
          {tooltipTag && <span className="tooltip-tag">{tooltipTag}</span>}
        </div>
      )}
    </button>
  );
}
