"use client";

import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import React, { useEffect, useRef, useState } from "react";

type BeamOptions = {
  initialX?: number;
  translateX?: number;
  initialY?: number | string;
  translateY?: number | string;
  rotate?: number;
  className?: string;
  duration?: number;
  delay?: number;
  repeatDelay?: number;
};

export function BackgroundBeamsWithCollision({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const parentRef = useRef<HTMLDivElement>(null);

  const beams: BeamOptions[] = [
    { initialX: 10, translateX: 10, duration: 7, repeatDelay: 3, delay: 2 },
    { initialX: 600, translateX: 600, duration: 3, repeatDelay: 3, delay: 4 },
    { initialX: 100, translateX: 100, duration: 7, repeatDelay: 2, className: "h-16" },
    { initialX: 300, translateX: 300, duration: 4, repeatDelay: 4, className: "h-20" },
    { initialX: 500, translateX: 500, duration: 6, repeatDelay: 2, rotate: 5, className: "h-12" },
    { initialX: 700, translateX: 700, duration: 5, repeatDelay: 3, delay: 1, className: "h-10" },
    { initialX: 900, translateX: 900, duration: 8, repeatDelay: 5, rotate: -3, className: "h-24" },
    { initialX: 1100, translateX: 1100, duration: 6, repeatDelay: 4, delay: 1.5, className: "h-14" },
    { initialX: 1300, translateX: 1300, duration: 7, repeatDelay: 6, className: "h-16" },
    { initialX: 1500, translateX: 1500, duration: 4, repeatDelay: 3, delay: 2, className: "h-10" },
  ];

  return (
    <div
      ref={parentRef}
      className={cn(
        "relative flex h-screen w-full items-center justify-center overflow-hidden bg-gradient-to-b from-white via-[#fcfbff] to-[#f9fafc]",
        className
      )}
    >
      {beams.map((beam, idx) => (
        <CollisionMechanism
          key={`${beam.initialX}-${idx}`}
          beamOptions={beam}
          containerRef={containerRef}
          parentRef={parentRef}
        />
      ))}

      <div className="relative z-10 w-full max-w-4xl px-4">{children}</div>

      <div
        ref={containerRef}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 opacity-0"
      />
    </div>
  );
}

type CollisionProps = {
  containerRef: React.RefObject<HTMLDivElement>;
  parentRef: React.RefObject<HTMLDivElement>;
  beamOptions?: BeamOptions;
};

const CollisionMechanism = React.forwardRef<HTMLDivElement, CollisionProps>(
  ({ parentRef, containerRef, beamOptions = {} }, ref) => {
    const beamRef = useRef<HTMLDivElement>(null);
    const [collision, setCollision] = useState<{ detected: boolean; coordinates: { x: number; y: number } | null }>({
      detected: false,
      coordinates: null,
    });
    const [beamKey, setBeamKey] = useState(0);
    const [cycleCollisionDetected, setCycleCollisionDetected] = useState(false);

    useEffect(() => {
      const checkCollision = () => {
        if (beamRef.current && containerRef.current && parentRef.current && !cycleCollisionDetected) {
          const beamRect = beamRef.current.getBoundingClientRect();
          const containerRect = containerRef.current.getBoundingClientRect();
          const parentRect = parentRef.current.getBoundingClientRect();

          if (beamRect.bottom >= containerRect.bottom) {
            const relativeX = beamRect.left - parentRect.left + beamRect.width / 2;
            const relativeY = beamRect.bottom - parentRect.top;

            setCollision({
              detected: true,
              coordinates: { x: relativeX, y: relativeY },
            });
            setCycleCollisionDetected(true);
          }
        }
      };

      const interval = setInterval(checkCollision, 50);
      return () => clearInterval(interval);
    }, [cycleCollisionDetected, containerRef, parentRef]);

    useEffect(() => {
      if (collision.detected && collision.coordinates) {
        const resetTimer = setTimeout(() => {
          setCollision({ detected: false, coordinates: null });
          setCycleCollisionDetected(false);
        }, 2000);

        const keyTimer = setTimeout(() => {
          setBeamKey((prev) => prev + 1);
        }, 2000);

        return () => {
          clearTimeout(resetTimer);
          clearTimeout(keyTimer);
        };
      }
    }, [collision]);

    return (
      <>
        <motion.div
          key={beamKey}
          ref={(node) => {
            (beamRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          animate="animate"
          initial={{
            translateY: beamOptions.initialY ?? "-200px",
            translateX: beamOptions.initialX ?? 0,
            rotate: beamOptions.rotate ?? 0,
          }}
          variants={{
            animate: {
              translateY: beamOptions.translateY ?? "1600px",
              translateX: beamOptions.translateX ?? 0,
              rotate: beamOptions.rotate ?? 0,
            },
          }}
          transition={{
            duration: beamOptions.duration ?? 8,
            repeat: Infinity,
            repeatType: "loop",
            ease: "linear",
            delay: beamOptions.delay ?? 0,
            repeatDelay: beamOptions.repeatDelay ?? 0,
          }}
          className={cn(
            "absolute left-0 top-20 m-auto h-16 w-px rounded-full bg-gradient-to-t from-fuchsia-200/0 via-fuchsia-400/70 to-pink-500/90",
            beamOptions.className
          )}
        />
        <AnimatePresence>
          {collision.detected && collision.coordinates && (
            <Explosion
              key={`${collision.coordinates.x}-${collision.coordinates.y}`}
              style={{
                left: `${collision.coordinates.x}px`,
                top: `${collision.coordinates.y}px`,
                transform: "translate(-50%, -50%)",
              }}
            />
          )}
        </AnimatePresence>
      </>
    );
  }
);

CollisionMechanism.displayName = "CollisionMechanism";

const Explosion = ({ ...props }: React.HTMLProps<HTMLDivElement>) => {
  const spans = Array.from({ length: 20 }, (_, index) => ({
    id: index,
    initialX: 0,
    initialY: 0,
    directionX: Math.floor(Math.random() * 80 - 40),
    directionY: Math.floor(Math.random() * -50 - 10),
  }));

  return (
    <div {...props} className={cn("absolute z-50 h-2 w-2", props.className)}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 1.5, ease: "easeOut" }}
        className="absolute -inset-x-10 top-0 m-auto h-2 w-10 rounded-full bg-gradient-to-r from-transparent via-fuchsia-400 to-transparent blur-sm"
      />
      {spans.map((span) => (
        <motion.span
          key={span.id}
          initial={{ x: span.initialX, y: span.initialY, opacity: 1 }}
          animate={{ x: span.directionX, y: span.directionY, opacity: 0 }}
          transition={{ duration: Math.random() * 1.5 + 0.5, ease: "easeOut" }}
          className="absolute h-1 w-1 rounded-full bg-gradient-to-b from-fuchsia-500 to-pink-400"
        />
      ))}
    </div>
  );
};
