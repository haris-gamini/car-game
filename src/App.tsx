/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  ArrowRight, 
  Truck, 
  Car, 
  MessageCircle, 
  Play, 
  RotateCcw,
  Trophy,
  Volume2
} from 'lucide-react';

// --- Constants ---
const ROAD_HEIGHT = 600;
const ROAD_WIDTH = 360;
const LANE_COUNT = 3;
const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT;
const CAR_WIDTH = 60;
const CAR_HEIGHT = 100;
const TRUCK_WIDTH = 70;
const TRUCK_HEIGHT = 140;
const INITIAL_SPEED = 5;
const SPEED_INCREMENT = 0.001;

interface Entity {
  id: number;
  x: number;
  y: number;
  type: 'truck';
  lane: number;
}

export default function App() {
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [carLane, setCarLane] = useState(1); // 0, 1, 2
  const [trucks, setTrucks] = useState<Entity[]>([]);
  const [guideMessage, setGuideMessage] = useState<string | null>(null);
  const [speed, setSpeed] = useState(INITIAL_SPEED);
  const [shake, setShake] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(null);
  const lastTimeRef = useRef<number>(0);
  const spawnTimerRef = useRef<number>(0);
  const laneTargetRef = useRef(1);
  const scoreRef = useRef(0);
  const speedRef = useRef(INITIAL_SPEED);

  // --- Audio / Speech ---
  const speak = useCallback((text: string) => {
    setGuideMessage(text);
    // Simple visual feedback for speech.
    setTimeout(() => {
      setGuideMessage(null);
    }, 2500);
  }, []);

  // --- Game Loop ---
  // We keep the loop stable by not depending on fast-changing state
  const update = useCallback((time: number) => {
    if (lastTimeRef.current === 0) {
      lastTimeRef.current = time;
      requestRef.current = requestAnimationFrame(update);
      return;
    }

    const deltaTime = time - lastTimeRef.current;
    lastTimeRef.current = time;
      
    // Update Game Elements
    speedRef.current += SPEED_INCREMENT;
    scoreRef.current += 1;
    
    // Sync state for UI occasionally or just every frame if needed for scoring
    if (scoreRef.current % 5 === 0) {
      setScore(scoreRef.current);
      setSpeed(speedRef.current);
    }
    
    setTrucks(prevTrucks => {
      const nextTrucks = prevTrucks
        .map(t => ({ ...t, y: t.y + speedRef.current }))
        .filter(t => t.y < ROAD_HEIGHT + 200);

      // Collision Detection
      const carX = laneTargetRef.current * LANE_WIDTH + (LANE_WIDTH - CAR_WIDTH) / 2;
      const carY = ROAD_HEIGHT - 120;

      for (const truck of nextTrucks) {
        const truckX = truck.lane * LANE_WIDTH + (LANE_WIDTH - TRUCK_WIDTH) / 2;
        
        if (
          carX < truckX + TRUCK_WIDTH &&
          carX + CAR_WIDTH > truckX &&
          carY < truck.y + TRUCK_HEIGHT &&
          carY + CAR_HEIGHT > truck.y
        ) {
          setGameState('gameover');
          setShake(true);
          setTimeout(() => setShake(false), 500);
          return prevTrucks;
        }
      }

      return nextTrucks;
    });

    // Spawn Trucks
    spawnTimerRef.current += deltaTime;
    const spawnRate = Math.max(600, 2200 - (scoreRef.current / 12));
    
    if (spawnTimerRef.current > spawnRate) {
      const lane = Math.floor(Math.random() * LANE_COUNT);
      setTrucks(prev => [
        ...prev, 
        { id: Date.now(), x: 0, y: -280, type: 'truck', lane }
      ]);
      spawnTimerRef.current = 0;

      // Guide logic as strictly requested by user
      if (lane === 0) {
        speak("TRUCK LEFT! TURN RIGHT!");
      } else if (lane === 2) {
        speak("TRUCK RIGHT! TURN LEFT!");
      } else {
        speak("TRUCK MIDDLE! WATCH OUT!");
      }
    }
    
    // Sync UI state every frame for smoothness
    setScore(scoreRef.current);
    setSpeed(speedRef.current);
    
    requestRef.current = requestAnimationFrame(update);
  }, [speak]);

  useEffect(() => {
    if (gameState === 'playing') {
      lastTimeRef.current = performance.now();
      requestRef.current = requestAnimationFrame(update);
    } else {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    }
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [gameState, update]);

  // --- Controls ---
  const moveLeft = useCallback(() => {
    if (laneTargetRef.current > 0) {
      laneTargetRef.current -= 1;
      setCarLane(laneTargetRef.current);
    }
  }, []);

  const moveRight = useCallback(() => {
    if (laneTargetRef.current < LANE_COUNT - 1) {
      laneTargetRef.current += 1;
      setCarLane(laneTargetRef.current);
    }
  }, []);

  const startGame = () => {
    scoreRef.current = 0;
    speedRef.current = INITIAL_SPEED;
    laneTargetRef.current = 1;
    spawnTimerRef.current = 0;
    lastTimeRef.current = 0;
    
    setTrucks([]);
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setCarLane(1);
    setGuideMessage(null);
    setGameState('playing');
  };

  useEffect(() => {
    if (score > highScore) setHighScore(score);
  }, [score, highScore]);

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;
      if (e.key === 'ArrowLeft') moveLeft();
      if (e.key === 'ArrowRight') moveRight();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, moveLeft, moveRight]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-4 font-sans overflow-hidden select-none">
      {/* HUD Bar */}
      <div className="w-full max-w-sm flex justify-between items-center mb-4 px-2">
        <div className="flex flex-col">
          <span className="text-xs uppercase tracking-widest text-slate-400">Score</span>
          <span className="text-2xl font-bold font-mono">{score}</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-xs uppercase tracking-widest text-slate-400">Speed</span>
          <span className="text-2xl font-bold font-mono text-emerald-400">{(speed * 8).toFixed(0)}<span className="text-xs ml-1">MPH</span></span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-xs uppercase tracking-widest text-slate-400">High Score</span>
          <span className="text-2xl font-bold font-mono text-amber-400">{highScore}</span>
        </div>
      </div>

      {/* Game Container */}
      <motion.div 
        ref={containerRef}
        animate={shake ? { x: [-15, 15, -15, 15, 0] } : { x: 0 }}
        transition={{ duration: 0.3 }}
        className="relative bg-slate-800 rounded-xl shadow-2xl overflow-hidden border-4 border-slate-700"
        style={{ width: ROAD_WIDTH, height: ROAD_HEIGHT }}
      >
        {/* Road Markings */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="h-full w-full flex justify-around">
            <div className="h-full w-1 border-r border-dashed border-slate-600"></div>
            <div className="h-full w-1 border-r border-dashed border-slate-600"></div>
          </div>
          
          {/* Moving Stripe Animation */}
          <div className="absolute inset-0 flex justify-around opacity-30">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-1.5 bg-white shadow-[0_0_10px_white]"
                initial={{ y: -100 }}
                animate={{ y: ROAD_HEIGHT }}
                transition={{ 
                  duration: Math.max(0.1, 1.5 / (speed / 5)), 
                  repeat: Infinity, 
                  ease: "linear" 
                }}
              />
            ))}
          </div>
        </div>

        {/* Trucks */}
        {trucks.map(truck => (
          <motion.div
            key={truck.id}
            className="absolute z-10 flex items-center justify-center pt-2"
            style={{
              width: TRUCK_WIDTH,
              height: TRUCK_HEIGHT,
              left: truck.lane * LANE_WIDTH + (LANE_WIDTH - TRUCK_WIDTH) / 2,
              top: truck.y,
            }}
          >
            <div className="relative w-full h-full bg-rose-600 rounded-lg shadow-lg flex flex-col items-center justify-start py-2 border-2 border-rose-900 overflow-hidden">
               <div className="bg-slate-900 w-full h-8 absolute top-0 flex items-center justify-center border-b border-rose-900">
                  <div className="w-4 h-1 bg-amber-400 rounded-full animate-pulse mx-1"></div>
                  <div className="w-10 h-1 bg-amber-400 rounded-full animate-pulse mx-1"></div>
                  <div className="w-4 h-1 bg-amber-400 rounded-full animate-pulse mx-1"></div>
               </div>
               <Truck className="text-white opacity-40 w-12 h-12 mt-8" />
               <div className="mt-auto mb-4 flex space-x-6">
                  <div className="w-3 h-5 bg-slate-950 rounded-sm"></div>
                  <div className="w-3 h-5 bg-slate-950 rounded-sm"></div>
               </div>
               <div className="absolute bottom-0 w-full h-1 bg-slate-900 shadow-xl opacity-50"></div>
            </div>
          </motion.div>
        ))}

        {/* Player Car */}
        <motion.div
          animate={{ 
            left: carLane * LANE_WIDTH + (LANE_WIDTH - CAR_WIDTH) / 2,
            rotate: (carLane - 1) * 2, // Slight tilt based on lane
            y: gameState === 'playing' ? [0, -1, 0, 1, 0] : 0
          }}
          transition={{ 
            left: { type: 'spring', stiffness: 350, damping: 30 },
            y: { repeat: Infinity, duration: 0.1 }
          }}
          className="absolute bottom-16 z-20"
          style={{ width: CAR_WIDTH, height: CAR_HEIGHT }}
        >
          <div className="w-full h-full bg-blue-500 rounded-xl shadow-[0_10px_20px_-5px_rgba(0,0,0,0.5)] flex flex-col items-center justify-between py-2 border-2 border-blue-900 relative">
             <div className="absolute -top-4 w-full h-20 bg-blue-400/10 blur-xl rounded-full"></div>
             <div className="flex justify-between w-full px-2 mt-1">
               <div className="w-2.5 h-4 bg-yellow-300 rounded-sm shadow-[0_0_10px_rgba(253,224,71,0.8)]"></div>
               <div className="w-2.5 h-4 bg-yellow-300 rounded-sm shadow-[0_0_10px_rgba(253,224,71,0.8)]"></div>
             </div>
             <Car className="text-white opacity-50 w-10 h-10" />
             <div className="flex justify-between w-full px-2 mb-1">
               <div className="w-3.5 h-2 bg-red-600 rounded-sm"></div>
               <div className="w-3.5 h-2 bg-red-600 rounded-sm"></div>
             </div>
          </div>
        </motion.div>

      {/* Guide Speech Bubble */}
      <AnimatePresence>
        {guideMessage && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.5 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className={`absolute top-12 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.4)] flex flex-col items-center border-4 ${
              guideMessage.includes('WATCH OUT') ? 'bg-rose-600 border-rose-400' : 'bg-blue-600 border-blue-400'
            }`}
          >
            <div className="flex items-center gap-3">
              <Volume2 className="w-6 h-6 text-white stroke-[3px] animate-pulse" />
              <span className="font-[900] whitespace-nowrap text-xl tracking-tighter text-white uppercase italic">
                {guideMessage}
              </span>
            </div>
            <div className={`absolute bottom-[-16px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[16px] ${
              guideMessage.includes('WATCH OUT') ? 'border-t-rose-600' : 'border-t-blue-600'
            }`}></div>
          </motion.div>
        )}
      </AnimatePresence>

        {/* Start Screen */}
        {gameState === 'start' && (
          <div className="absolute inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-slate-900 p-8 rounded-[2rem] border-2 border-slate-800 shadow-2xl"
            >
              <div className="bg-blue-500/10 p-6 rounded-full mb-6 inline-block ring-1 ring-blue-500/20">
                <Car className="w-14 h-14 text-blue-500" />
              </div>
              <h1 className="text-4xl font-black mb-2 tracking-tighter text-white">
                ROAD RUNNER
              </h1>
              <p className="text-slate-400 mb-8 max-w-[240px] text-sm font-medium leading-relaxed">
                Stay alive, dodge those trucks, and follow the guide's commands!
              </p>
              <button
                onPointerDown={startGame}
                id="start-button"
                className="w-full flex items-center justify-center space-x-3 bg-blue-600 hover:bg-blue-500 active:scale-95 transition-all py-5 rounded-2xl font-black text-lg shadow-lg shadow-blue-900/40 uppercase tracking-widest"
              >
                <Play className="w-6 h-6 fill-current" />
                <span>IGNITION</span>
              </button>
            </motion.div>
          </div>
        )}

        {/* Game Over Screen */}
        {gameState === 'gameover' && (
          <div className="absolute inset-0 z-40 bg-rose-950/95 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="bg-slate-900 p-8 rounded-[2rem] border-2 border-rose-500/40 shadow-2xl"
            >
              <div className="bg-rose-500/10 p-6 rounded-full mb-6 inline-block ring-1 ring-rose-500/20">
                <RotateCcw className="w-14 h-14 text-rose-500" />
              </div>
              <h2 className="text-3xl font-black mb-1 text-white uppercase tracking-tighter italic">
                WRECKED!
              </h2>
              <div className="flex flex-col items-center mb-8 gap-1">
                <span className="text-slate-500 text-[10px] uppercase tracking-[0.3em] font-black">Final Distance</span>
                <span className="text-6xl font-mono font-black text-white tracking-widest">{score}</span>
              </div>
              <button
                onPointerDown={startGame}
                id="restart-button"
                className="w-full flex items-center justify-center space-x-3 bg-white text-slate-900 hover:bg-slate-100 active:scale-95 transition-all py-5 rounded-2xl font-black text-lg shadow-xl uppercase tracking-widest"
              >
                <span>RE-DEPLOY</span>
              </button>
            </motion.div>
          </div>
        )}
      </motion.div>

      {/* Controls */}
      <div className="w-full max-w-sm mt-8 flex justify-center gap-8 px-4">
        <button
          onPointerDown={moveLeft}
          id="btn-left"
          className="flex-1 max-w-[140px] aspect-square bg-slate-800 hover:bg-slate-700 active:bg-blue-600 active:scale-90 transition-all rounded-[2.5rem] flex items-center justify-center border-b-8 border-slate-950 active:border-b-2 shadow-2xl group touch-none"
          aria-label="Move Left"
        >
          <ArrowLeft className="w-12 h-12 transition-transform group-active:-translate-x-2" />
        </button>

        <button
          onPointerDown={moveRight}
          id="btn-right"
          className="flex-1 max-w-[140px] aspect-square bg-slate-800 hover:bg-slate-700 active:bg-blue-600 active:scale-90 transition-all rounded-[2.5rem] flex items-center justify-center border-b-8 border-slate-950 active:border-b-2 shadow-2xl group touch-none"
          aria-label="Move Right"
        >
          <ArrowRight className="w-12 h-12 transition-transform group-active:translate-x-2" />
        </button>
      </div>

      <div className="mt-8 flex items-center space-x-4 text-slate-600 text-xs font-bold uppercase tracking-widest">
        <div className="flex space-x-2">
          <kbd className="px-2.5 py-1.5 bg-slate-800 rounded-lg border-2 border-slate-700 font-mono text-slate-300 shadow-lg">L</kbd>
          <kbd className="px-2.5 py-1.5 bg-slate-800 rounded-lg border-2 border-slate-700 font-mono text-slate-300 shadow-lg">R</kbd>
        </div>
        <span>Manual Override Engaged</span>
      </div>
    </div>
  );
}
