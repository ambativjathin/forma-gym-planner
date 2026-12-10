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
import React, {
  Children,
  cloneElement,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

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
    const unsub = mouseDistance.on("change", (dist) => {
      if (Number.isFinite(dist) && Math.abs(dist) <= baseItemSize * 0.65) {
        isHovered.set(1);
      } else if (!ref.current?.matches(":hover, :focus-within")) {
        isHovered.set(0);
      }
    });
    return () => unsub();
  }, [mouseDistance, baseItemSize, isHovered]);

  return (
    <motion.div
      ref={ref}
      style={{ width: size, height: size }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.94 }}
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
      className={`relative inline-flex items-center justify-center rounded-full border shadow-md cursor-pointer transition-colors ${
        active
          ? "border-[var(--terracotta)] bg-[var(--terracotta)] text-white"
          : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--ink)]"
      } ${className}`}
      tabIndex={0}
      role="button"
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
    >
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
    const unsubscribe = isHovered.on("change", (latest) => {
      setIsVisible(latest === 1);
    });
    return () => unsubscribe();
  }, [isHovered]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: 1, y: -10 }}
          exit={{ opacity: 0, y: 0 }}
          transition={{ duration: 0.16 }}
          className={`${className} absolute -top-8 left-1/2 w-fit whitespace-pre rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium text-[var(--ink)] shadow-sm pointer-events-none`}
          role="tooltip"
          style={{ x: "-50%" }}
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

function DockIcon({ children, className = "", active }: DockIconProps) {
  return (
    <div
      className={`flex items-center justify-center ${
        active ? "text-white" : "text-[var(--ink)]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function MagnificationDock({
  items,
  className = "",
  spring = { mass: 0.1, stiffness: 150, damping: 12 },
  magnification = 64,
  distance = 160,
  panelHeight = 60,
  dockHeight = 84,
  baseItemSize = 44,
}: DockProps) {
  const prefersReduced = useReducedMotion();
  const effectiveMagnification = prefersReduced ? baseItemSize : magnification;
  const mouseX = useMotionValue(Infinity);
  const isHovered = useMotionValue(0);

  const maxHeight = useMemo(
    () => Math.max(dockHeight, effectiveMagnification + 18),
    [dockHeight, effectiveMagnification]
  );
  const heightRow = useTransform(isHovered, [0, 1], [panelHeight, maxHeight]);
  const height = useSpring(heightRow, spring);

  return (
    <motion.div
      style={{ height, scrollbarWidth: "none" }}
      className="flex max-w-full items-end justify-center"
    >
      <motion.div
        onPointerMove={(e) => {
          isHovered.set(1);
          mouseX.set(e.clientX);
        }}
        onPointerLeave={() => {
          isHovered.set(0);
          mouseX.set(Infinity);
        }}
        onTouchStart={(e) => {
          if (e.touches[0]) {
            isHovered.set(1);
            mouseX.set(e.touches[0].clientX);
          }
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) {
            isHovered.set(1);
            mouseX.set(e.touches[0].clientX);
          }
        }}
        onTouchEnd={() => {
          isHovered.set(0);
          mouseX.set(Infinity);
        }}
        className={`${className} flex items-end w-fit gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] pb-2 px-4 shadow-xl touch-none`}
        style={{ height: panelHeight }}
        role="toolbar"
        aria-label="Forma navigation dock"
      >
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
