"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from "motion/react";
import { SymbolIcon } from "@/components/SymbolIcon";
import { BROWSABLE } from "@/lib/symbols";

// The grid repeats a small random set, so a page view loads a few dozen icons, not thousands.
// Icons load in groups of neighbouring names, so the set is a few runs of neighbours.
const RUNS = 6;
const RUN_LENGTH = 8;

const BackgroundIconGrid = () => {
  const [gridDimensions, setGridDimensions] = useState({ rows: 0, cols: 0 });
  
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
      const cellSize = 32; // Smaller cell size since no gap
      
      const cols = Math.ceil(window.innerWidth / cellSize) + 4; // More extra for better coverage
      const rows = Math.ceil(window.innerHeight / cellSize) + 4; // More extra for better coverage
      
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

  if (gridDimensions.rows === 0 || gridDimensions.cols === 0) {
    return null;
  }

  return (
    <div 
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        background: 'transparent',
      }}
    >
      <div 
        className="grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${gridDimensions.cols}, 32px)`,
          gridTemplateRows: `repeat(${gridDimensions.rows}, 32px)`,
          transform: 'translate(-16px, -16px)', // Adjusted offset for smaller cells
        }}
      >
        {gridIcons.map(({ id, name, delay }) => (
          <motion.div
            key={id}
            className="flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 0.5, scale: 1 }}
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
              className="w-4 h-4 fill-white/20" 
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