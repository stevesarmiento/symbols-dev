"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from "motion/react";
import { SymbolIcon } from "@/components/SymbolIcon";
import { BROWSABLE } from "@/lib/symbols";

// The grid repeats a small random set, so a page view loads a few dozen icons, not thousands.
// Icons load in groups of neighbouring names, so the set is a few runs of neighbours.
const RUNS = 6;
const RUN_LENGTH = 8;

/** The icons fade out towards the top of the page, so none sit behind the nav. */
const NAV_FADE = 'linear-gradient(to bottom, transparent 0, transparent 60px, #000 150px)';

/**
 * A cell and the gap after it. The grid sits half a cell up and to the left of the page, which
 * puts the centre of every cell on a multiple of the pitch.
 */
const CELL_SIZE = 32;
const CELL_GAP = 8;
const CELL_PITCH = CELL_SIZE + CELL_GAP;
const GRID_OFFSET = CELL_SIZE / 2;

const BackgroundIconGrid = () => {
  const [gridDimensions, setGridDimensions] = useState({ rows: 0, cols: 0 });
  const gridRef = useRef<HTMLDivElement>(null);
  
  // A different handful of icons on every visit.
  const pool = useMemo(() => {
    return Array.from({ length: RUNS }, () => {
      const start = Math.floor(Math.random() * (BROWSABLE.length - RUN_LENGTH));
      return BROWSABLE.slice(start, start + RUN_LENGTH);
    }).flat();
  }, []);

  // Calculate grid dimensions based on viewport
  useEffect(() => {
    const calculateGrid = () => {
      const cols = Math.ceil(window.innerWidth / CELL_SIZE) + 4; // More extra for better coverage
      const rows = Math.ceil(window.innerHeight / CELL_SIZE) + 4; // More extra for better coverage
      
      setGridDimensions({ rows, cols });
    };

    calculateGrid();
    window.addEventListener('resize', calculateGrid);
    return () => window.removeEventListener('resize', calculateGrid);
  }, []);

  // Generate random icons for the grid
  const gridIcons = useMemo(() => {
    const totalCells = gridDimensions.rows * gridDimensions.cols;
    const icons = [];
    
    for (let i = 0; i < totalCells; i++) {
      const randomIcon = pool[Math.floor(Math.random() * pool.length)];
      icons.push({
        id: i,
        name: randomIcon.name,
        delay: Math.random() * 2, // Random animation delay
      });
    }
    
    return icons;
  }, [gridDimensions, pool]);

  // The icon under the pointer goes white. The grid sits behind the page and takes no pointer
  // events of its own, so the cell is worked out from the pointer's position, and it is marked
  // on the element itself: moving the mouse never re-renders the grid.
  const { cols } = gridDimensions;
  useEffect(() => {
    if (cols === 0) return;

    let lit: Element | null = null;
    const light = (cell: Element | null) => {
      if (cell === lit) return;
      lit?.removeAttribute('data-lit');
      cell?.setAttribute('data-lit', '');
      lit = cell;
    };

    const move = (event: PointerEvent) => {
      // A finger has no hover: the last icon touched would stay white.
      if (event.pointerType === 'touch') return;
      // Each icon is centred on a multiple of the pitch, so the nearest one is a rounding away.
      const col = Math.round(event.clientX / CELL_PITCH);
      const row = Math.round(event.clientY / CELL_PITCH);
      light(col < cols ? (gridRef.current?.children[row * cols + col] ?? null) : null);
    };
    const leave = () => light(null);

    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      light(null);
    };
  }, [cols]);

  if (gridDimensions.rows === 0 || gridDimensions.cols === 0) {
    return null;
  }

  return (
    <div 
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        background: 'transparent',
        maskImage: NAV_FADE,
        WebkitMaskImage: NAV_FADE,
      }}
    >
      <div 
        ref={gridRef}
        className="grid"
        style={{
          gap: CELL_GAP,
          gridTemplateColumns: `repeat(${gridDimensions.cols}, ${CELL_SIZE}px)`,
          gridTemplateRows: `repeat(${gridDimensions.rows}, ${CELL_SIZE}px)`,
          transform: `translate(-${GRID_OFFSET}px, -${GRID_OFFSET}px)`,
        }}
      >
        {gridIcons.map(({ id, name, delay }) => (
          <motion.div
            key={id}
            className="group flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
                type: "spring",
                stiffness: 280,
                damping: 18,
                mass: 0.3,
                delay: delay,
            }}
          >
            <SymbolIcon
              name={name}
              // Dim at rest; white at once under the pointer, then a slow fade back, which leaves a trail.
              className="w-4 h-4 fill-white/10 transition-[fill] duration-700 ease-out group-data-[lit]:fill-white group-data-[lit]:duration-75" 
              width={16} 
              height={16} 
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default BackgroundIconGrid;