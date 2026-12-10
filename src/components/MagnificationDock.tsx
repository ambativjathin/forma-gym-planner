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
      style={{ width: size, height: size }}
      whileHover={reducedMotion ? undefined : { y: -4 }}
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
      className={`relative inline-flex items-center justify-center rounded-full cursor-pointer transition-colors ${
        active ? "text-white" : "text-[#F5F2EC]"
      } ${className}`}
      style-reset="true"
      tabIndex={0}
      role="button"
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
    >
      {/* 2D-rendered 3D glass bead backing for each dock item */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background: active
            ? "linear-gradient(180deg, #CF6F52 0%, #B5563A 55%, #893B24 100%)"
            : "linear-gradient(180deg, rgba(245,242,236,0.16) 0%, rgba(40,39,36,0.82) 48%, rgba(20,20,18,0.92) 100%)",
          boxShadow: active
            ? "inset 0 1.5px 0 rgba(255,255,255,0.45), inset 0 -2px 3px rgba(0,0,0,0.45), 0 4px 10px rgba(0,0,0,0.4)"
            : "inset 0 1px 0 rgba(245,242,236,0.28), inset 0 -1.5px 2px rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.35)",
          border: active
            ? "1px solid rgba(255,255,255,0.32)"
            : "1px solid rgba(245,242,236,0.16)",
        }}
      />

      {/* Top convex glass reflection arc */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[2px] left-[18%] right-[18%] h-[34%] rounded-full"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.36) 0%, rgba(255,255,255,0) 100%)",
        }}
      />

      {active && (
        <motion.span
          layoutId="forma-dock-active-pill"
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 320, damping: 28 }
          }
          className="pointer-events-none absolute -bottom-1.5 h-1 w-4 rounded-full bg-[#F5F2EC]"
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
          transition={{ duration: 0.16 }}
          className={`${className} absolute -top-9 left-1/2 w-fit whitespace-pre rounded-md border border-white/20 bg-[#1F1F1D] px-2.5 py-1 text-xs font-medium text-[#F5F2EC] shadow-md pointer-events-none`}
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
        active ? "text-white" : "text-[#F5F2EC]"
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
  magnification = 62,
  distance = 150,
  panelHeight = 62,
  dockHeight = 84,
  baseItemSize = 44,
}: DockProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const effectiveMagnification = prefersReduced ? baseItemSize : magnification;
  const mouseX = useMotionValue(Infinity);
  const isHovered = useMotionValue(0);
  const dockBarRef = useRef<HTMLDivElement>(null);
  const causticGradRef = useRef<SVGRadialGradientElement>(null);

  const maxHeight = useMemo(
    () => Math.max(dockHeight, effectiveMagnification + 18),
    [dockHeight, effectiveMagnification]
  );
  const heightRow = useTransform(isHovered, [0, 1], [panelHeight, maxHeight]);
  const height = useSpring(heightRow, spring);

  const updatePointer = (clientX: number) => {
    isHovered.set(1);
    mouseX.set(clientX);
    const rect = dockBarRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && causticGradRef.current) {
      const pct = Math.max(
        10,
        Math.min(90, ((clientX - rect.left) / rect.width) * 100)
      );
      causticGradRef.current.setAttribute("cx", `${pct}%`);
    }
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
            "--dock-bg": "rgba(22, 22, 20, 0.84)",
            scale: reduced ? 1 : 0.96,
            duration: reduced ? 0 : 0.25,
            ease: "power2.out",
          });
        },
        onLeaveBack: () => {
          gsap.to(el, {
            "--dock-bg": "rgba(31, 31, 29, 0.56)",
            scale: 1,
            duration: reduced ? 0 : 0.25,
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
      {/* Hidden 2D SVG Liquid Glass Refraction & Specular Filter */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="forma-liquid-glass-refract"
            x="-10%"
            y="-10%"
            width="120%"
            height="120%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.035"
              numOctaves="2"
              seed="7"
              result="liquidNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="liquidNoise"
              scale={prefersReduced ? 0 : 3}
              xChannelSelector="R"
              yChannelSelector="G"
              result="refracted"
            />
            <feSpecularLighting
              in="liquidNoise"
              surfaceScale="1.6"
              specularConstant="0.45"
              specularExponent="18"
              lightingColor="#F5F2EC"
              result="specular"
            >
              <feDistantLight azimuth="225" elevation="52" />
            </feSpecularLighting>
            <feComposite
              in="specular"
              in2="SourceAlpha"
              operator="in"
              result="clippedSpec"
            />
            <feComposite
              in="refracted"
              in2="clippedSpec"
              operator="over"
            />
          </filter>
        </defs>
      </svg>

      <motion.div
        ref={dockBarRef}
        onPointerMove={(e) => updatePointer(e.clientX)}
        onPointerLeave={() => {
          isHovered.set(0);
          mouseX.set(Infinity);
          causticGradRef.current?.setAttribute("cx", "50%");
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
          causticGradRef.current?.setAttribute("cx", "50%");
        }}
        className={`${className} forma-glass-dock flex items-end w-fit gap-3 rounded-2xl pb-2 px-4 touch-none overflow-visible`}
        style={{ height: panelHeight }}
        role="toolbar"
        aria-label="Forma navigation dock"
      >
        {/* 2D SVG Liquid Glass Meniscus & Specular Overlay */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 64"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full rounded-2xl"
          style={{
            filter: prefersReduced
              ? undefined
              : "url(#forma-liquid-glass-refract)",
          }}
        >
          <defs>
            <linearGradient
              id="forma-meniscus-sheen"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#F5F2EC" stopOpacity="0.28" />
              <stop offset="38%" stopColor="#F5F2EC" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
            </linearGradient>
            <radialGradient
              ref={causticGradRef}
              id="forma-cursor-caustic"
              cx="50%"
              cy="12%"
              r="48%"
            >
              <stop offset="0%" stopColor="#F5F2EC" stopOpacity="0.32" />
              <stop offset="55%" stopColor="#B5563A" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#F5F2EC" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect
            x="0"
            y="0"
            width="320"
            height="64"
            rx="16"
            fill="url(#forma-meniscus-sheen)"
          />
          <rect
            x="0"
            y="0"
            width="320"
            height="64"
            rx="16"
            fill="url(#forma-cursor-caustic)"
          />
          <path
            d="M 16 2.5 Q 160 5 304 2.5"
            stroke="#F5F2EC"
            strokeOpacity="0.35"
            strokeWidth="1.2"
            fill="none"
          />
        </svg>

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
