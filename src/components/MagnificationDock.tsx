"use client";

import {
  AnimatePresence,
  motion,
  MotionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type SpringOptions,
} from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import React, {
  Children,
  cloneElement,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type DockItemData = {
  icon: React.ReactNode;
  label: React.ReactNode;
  ariaLabel?: string;
  active?: boolean;
  onClick: () => void;
  className?: string;
};

export type DockProps = {
  items: DockItemData[];
  className?: string;
  distance?: number;
  panelHeight?: number;
  baseItemSize?: number;
  dockHeight?: number;
  magnification?: number;
  spring?: SpringOptions;
};

type DockItemProps = {
  className?: string;
  active?: boolean;
  ariaLabel?: string;
  children: React.ReactNode;
  onClick?: () => void;
  mouseX: MotionValue<number>;
  spring: SpringOptions;
  distance: number;
  baseItemSize: number;
  magnification: number;
  reducedMotion: boolean;
};

function DockItem({
  children,
  className = "",
  active = false,
  ariaLabel,
  onClick,
  mouseX,
  spring,
  distance,
  magnification,
  baseItemSize,
  reducedMotion,
}: DockItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isHovered = useMotionValue(0);

  const mouseDistance = useTransform(mouseX, (val) => {
    const rect = ref.current?.getBoundingClientRect() ?? {
      x: 0,
      width: baseItemSize,
    };
    return val - rect.x - rect.width / 2;
  });

  const targetSize = useTransform(
    mouseDistance,
    [-distance, 0, distance],
    [baseItemSize, magnification, baseItemSize]
  );
  const size = useSpring(targetSize, spring);

  useEffect(() => {
    let raf = 0;
    const unsub = mouseDistance.on("change", (dist) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (Number.isFinite(dist) && Math.abs(dist) <= baseItemSize * 0.65) {
          isHovered.set(1);
        } else if (!ref.current?.matches(":hover, :focus-within")) {
          isHovered.set(0);
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [mouseDistance, baseItemSize, isHovered]);

  return (
    <motion.div
      ref={ref}
      style={{
        width: size,
        height: size,
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.16)",
      }}
      whileHover={reducedMotion ? undefined : { y: -2 }}
      whileTap={reducedMotion ? undefined : { scale: 0.94 }}
      onHoverStart={() => isHovered.set(1)}
      onHoverEnd={() => isHovered.set(0)}
      onFocus={() => isHovered.set(1)}
      onBlur={() => isHovered.set(0)}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`relative inline-flex items-center justify-center rounded-full border cursor-pointer transition-colors ${
        active
          ? "bg-[var(--terracotta)] border-[var(--terracotta)] text-[#141414]"
          : "bg-[var(--surface)]/55 border-[var(--dock-border)] text-[var(--dock-ink)] hover:bg-[var(--surface)]/85"
      } ${className}`}
      tabIndex={0}
      role="button"
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
    >
      {active && (
        <motion.span
          layoutId="forma-dock-active-pill"
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 360, damping: 28 }
          }
          className="pointer-events-none absolute -bottom-2 h-1 w-5 bg-[var(--ink)]"
          aria-hidden="true"
        />
      )}

      <span className="relative z-10 flex items-center justify-center">
        {Children.map(children, (child) =>
          React.isValidElement(child)
            ? cloneElement(
                child as React.ReactElement<{
                  isHovered?: MotionValue<number>;
                  active?: boolean;
                }>,
                { isHovered, active }
              )
            : child
        )}
      </span>
    </motion.div>
  );
}

type DockLabelProps = {
  className?: string;
  children: React.ReactNode;
  isHovered?: MotionValue<number>;
};

function DockLabel({ children, className = "", isHovered }: DockLabelProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!isHovered) return;
    let raf = 0;
    const unsubscribe = isHovered.on("change", (latest) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setIsVisible(latest === 1);
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      unsubscribe();
    };
  }, [isHovered]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: 1, y: -10 }}
          exit={{ opacity: 0, y: 0 }}
          transition={{ duration: 0.14 }}
          className={`${className} absolute -top-10 left-1/2 w-fit whitespace-pre rounded-lg border border-[var(--dock-border)] bg-[var(--dock-tooltip-bg)] px-2.5 py-1 text-xs font-medium text-[var(--dock-ink)] backdrop-blur-md pointer-events-none`}
          role="tooltip"
          style={{ x: "-50%", boxShadow: "0 6px 16px rgba(0, 0, 0, 0.18)" }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

type DockIconProps = {
  className?: string;
  active?: boolean;
  children: React.ReactNode;
  isHovered?: MotionValue<number>;
};

function DockIcon({ children, className = "" }: DockIconProps) {
  return (
    <div className={`flex items-center justify-center ${className}`}>
      {children}
    </div>
  );
}

export function MagnificationDock({
  items,
  className = "",
  spring = { mass: 0.1, stiffness: 180, damping: 14 },
  magnification = 58,
  distance = 140,
  panelHeight = 62,
  dockHeight = 82,
  baseItemSize = 44,
}: DockProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const effectiveMagnification = prefersReduced ? baseItemSize : magnification;
  const mouseX = useMotionValue(Infinity);
  const isHovered = useMotionValue(0);
  const dockBarRef = useRef<HTMLDivElement>(null);

  const maxHeight = useMemo(
    () => Math.max(dockHeight, effectiveMagnification + 18),
    [dockHeight, effectiveMagnification]
  );
  const heightRow = useTransform(isHovered, [0, 1], [panelHeight, maxHeight]);
  const height = useSpring(heightRow, spring);

  const updatePointer = (clientX: number) => {
    isHovered.set(1);
    mouseX.set(clientX);
  };

  useGSAP(
    () => {
      const el = dockBarRef.current;
      if (!el) return;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      const trigger = ScrollTrigger.create({
        start: 40,
        end: 999999,
        onEnter: () => {
          gsap.to(el, {
            backgroundColor: "var(--dock-bg-scrolled)",
            scale: reduced ? 1 : 0.96,
            duration: reduced ? 0 : 0.2,
            ease: "power2.out",
          });
        },
        onLeaveBack: () => {
          gsap.to(el, {
            backgroundColor: "var(--dock-bg)",
            scale: 1,
            duration: reduced ? 0 : 0.2,
            ease: "power2.out",
          });
        },
      });

      return () => trigger.kill();
    },
    { scope: dockBarRef }
  );

  return (
    <motion.div
      style={{ height, scrollbarWidth: "none" }}
      className="relative flex max-w-full items-end justify-center"
    >
      <motion.div
        ref={dockBarRef}
        onPointerMove={(e) => updatePointer(e.clientX)}
        onPointerLeave={() => {
          isHovered.set(0);
          mouseX.set(Infinity);
        }}
        onTouchStart={(e) => {
          if (e.touches[0]) updatePointer(e.touches[0].clientX);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) updatePointer(e.touches[0].clientX);
        }}
        onTouchEnd={() => {
          isHovered.set(0);
          mouseX.set(Infinity);
        }}
        className={`${className} forma-glass-dock flex items-end w-fit gap-3 pb-2 px-4 touch-none overflow-visible`}
        style={{ height: panelHeight }}
        role="toolbar"
        aria-label="Forma navigation dock"
      >
        <span className="forma-prism-wrap" aria-hidden="true" />
        {items.map((item, index) => (
          <DockItem
            key={index}
            active={item.active}
            ariaLabel={item.ariaLabel}
            onClick={item.onClick}
            className={item.className}
            mouseX={mouseX}
            spring={spring}
            distance={distance}
            magnification={effectiveMagnification}
            baseItemSize={baseItemSize}
            reducedMotion={prefersReduced}
          >
            <DockIcon>{item.icon}</DockIcon>
            <DockLabel>{item.label}</DockLabel>
          </DockItem>
        ))}
      </motion.div>
    </motion.div>
  );
}

export default MagnificationDock;
