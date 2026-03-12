/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Skull, 
  BookOpen, 
  Zap, 
  History, 
  Globe, 
  ChevronRight, 
  Loader2,
  Plus,
  ArrowRight,
  Download
} from 'lucide-react';
import { WorldState, HistoryEntry } from './types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const SYSTEM_INSTRUCTION = `You are the Genesis Engine, a divine simulation logic core. 
Your task is to manage the state of a unique planet. 
When creating or evolving a world, you must provide a structured JSON response.
Lore should be poetic yet detailed. 
Civilization status should describe their technology, culture, and current challenges.
Biology should describe the flora and fauna.
Visual Description should be a highly detailed prompt for an image generator, focusing on the planet's appearance from orbit (colors, atmosphere, surface features like cities, craters, or unique biomes).`;

export default function App() {
  const [view, setView] = useState<'void' | 'manifesting' | 'engine'>('void');
  const [concept, setConcept] = useState('');
  const [world, setWorld] = useState<WorldState | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [intervention, setIntervention] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  const downloadWorldData = () => {
    if (!world) return;
    
    const data = {
      world,
      history,
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${world.name.replace(/\s+/g, '_')}_chronicles.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadImage = () => {
    if (!world?.imageUrl) return;
    
    const a = document.createElement('a');
    a.href = world.imageUrl;
    a.download = `${world.name.replace(/\s+/g, '_')}_era_${world.age}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const generateWorld = async (userConcept: string) => {
    setView('manifesting');
    setError(null);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: `Create a new world based on this concept: "${userConcept}". Output in JSON format.`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              concept: { type: Type.STRING },
              lore: { type: Type.STRING },
              civilization: { type: Type.STRING },
              biology: { type: Type.STRING },
              visualDescription: { type: Type.STRING },
              status: { type: Type.STRING, enum: ['thriving', 'declining', 'stable', 'chaotic'] },
            },
            required: ['name', 'concept', 'lore', 'civilization', 'biology', 'visualDescription', 'status']
          }
        }
      });

      const worldData = JSON.parse(response.text) as WorldState;
      worldData.age = 0;
      
      const imageUrl = await generateImage(worldData.visualDescription);
      worldData.imageUrl = imageUrl;

      setWorld(worldData);
      setView('engine');
    } catch (err) {
      console.error(err);
      setError("The Void failed to manifest. Try a different concept.");
      setView('void');
    }
  };

  const evolveWorld = async (action: string) => {
    if (!world || isProcessing) return;
    setIsProcessing(true);
    setError(null);
    
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: `Current World State: ${JSON.stringify(world)}. 
        Divine Intervention: "${action}". 
        Evolve the world state based on this intervention. Output the new state in JSON format. 
        Also include a "consequence" field describing what happened in this era.`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              concept: { type: Type.STRING },
              lore: { type: Type.STRING },
              civilization: { type: Type.STRING },
              biology: { type: Type.STRING },
              visualDescription: { type: Type.STRING },
              status: { type: Type.STRING, enum: ['thriving', 'declining', 'stable', 'chaotic'] },
              consequence: { type: Type.STRING }
            },
            required: ['name', 'concept', 'lore', 'civilization', 'biology', 'visualDescription', 'status', 'consequence']
          }
        }
      });

      const data = JSON.parse(response.text);
      const { consequence, ...newState } = data;
      
      const updatedWorld: WorldState = {
        ...newState,
        age: world.age + 1,
      };

      // Generate new image if the visual description changed significantly
      const imageUrl = await generateImage(updatedWorld.visualDescription);
      updatedWorld.imageUrl = imageUrl;

      const newHistoryEntry: HistoryEntry = {
        era: updatedWorld.age,
        intervention: action,
        consequence: consequence,
        timestamp: Date.now()
      };

      setWorld(updatedWorld);
      setHistory(prev => [...prev, newHistoryEntry]);
      setIntervention('');
    } catch (err) {
      console.error(err);
      setError("The intervention caused a temporal rift. Try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const generateImage = async (prompt: string) => {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: `A hyper-realistic cinematic shot of a planet from space. ${prompt}. High detail, 8k, cosmic atmosphere.` }],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          }
        }
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    } catch (err) {
      console.error("Image generation failed", err);
      return `https://picsum.photos/seed/${encodeURIComponent(prompt)}/800/800`;
    }
    return '';
  };

  const presets = [
    { label: "Grant Knowledge", icon: <BookOpen className="w-4 h-4" />, action: "Grant the civilization advanced scientific knowledge." },
    { label: "Start Plague", icon: <Skull className="w-4 h-4" />, action: "Unleash a devastating biological plague upon the world." },
    { label: "Solar Flare", icon: <Zap className="w-4 h-4" />, action: "A massive solar flare strikes the planet, disrupting all technology." },
    { label: "Abundant Harvest", icon: <Sparkles className="w-4 h-4" />, action: "Bless the world with a century of perfect climate and food abundance." },
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-orange-500/30 overflow-hidden relative">
      {/* Immersive Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-orange-900/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-900/10 rounded-full blur-[120px]" />
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-20" />
      </div>

      <AnimatePresence mode="wait">
        {view === 'void' && (
          <motion.div 
            key="void"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 flex flex-col items-center justify-center min-h-screen p-6"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-center max-w-2xl"
            >
              <h1 className="text-6xl md:text-8xl font-display tracking-tighter mb-4 bg-gradient-to-b from-white to-white/40 bg-clip-text text-transparent uppercase italic">
                Genesis Engine
              </h1>
              <p className="text-white/50 text-lg mb-12 font-light tracking-widest uppercase">
                Architect of the Celestial Spheres
              </p>
              
              <div className="relative group">
                <input 
                  type="text"
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && concept && generateWorld(concept)}
                  placeholder="Describe your world concept..."
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-8 py-6 text-xl focus:outline-none focus:border-orange-500/50 transition-all placeholder:text-white/20 pr-20"
                />
                <button 
                  onClick={() => concept && generateWorld(concept)}
                  disabled={!concept}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white text-black rounded-xl hover:bg-orange-500 hover:text-white transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-black"
                >
                  <ArrowRight className="w-6 h-6" />
                </button>
              </div>
              
              {error && <p className="mt-4 text-red-400 text-sm">{error}</p>}
              
              <div className="mt-12 flex flex-wrap justify-center gap-3">
                {['Clockwork Steam Planet', 'Ocean of Liquid Gold', 'Floating Crystal Isles', 'Living Jungle World'].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setConcept(suggestion)}
                    className="px-4 py-2 rounded-full border border-white/5 bg-white/5 text-xs text-white/40 hover:text-white hover:border-white/20 transition-all"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}

        {view === 'manifesting' && (
          <motion.div 
            key="manifesting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 flex flex-col items-center justify-center min-h-screen"
          >
            <div className="relative">
              <div className="w-32 h-32 border-2 border-orange-500/20 rounded-full animate-ping absolute inset-0" />
              <div className="w-32 h-32 border-t-2 border-orange-500 rounded-full animate-spin" />
            </div>
            <h2 className="mt-8 text-2xl font-light tracking-[0.3em] uppercase animate-pulse">
              Manifesting Reality...
            </h2>
            <p className="mt-2 text-white/30 text-sm italic">Coalescing stardust into form</p>
          </motion.div>
        )}

        {view === 'engine' && world && (
          <motion.div 
            key="engine"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative z-10 flex flex-col lg:grid lg:grid-cols-[1fr_400px] h-screen"
          >
            {/* Main Viewport */}
            <div className="relative flex flex-col overflow-hidden border-r border-white/10">
              {/* Header */}
              <div className="p-6 flex items-center justify-between border-b border-white/5 bg-black/40 backdrop-blur-md z-20">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight uppercase italic">{world.name}</h2>
                  <div className="flex items-center gap-4 mt-1">
                    <span className="text-[10px] uppercase tracking-widest text-white/40 flex items-center gap-1">
                      <Globe className="w-3 h-3" /> Era {world.age}
                    </span>
                    <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full border ${
                      world.status === 'thriving' ? 'border-emerald-500/50 text-emerald-400 bg-emerald-500/10' :
                      world.status === 'declining' ? 'border-red-500/50 text-red-400 bg-red-500/10' :
                      world.status === 'chaotic' ? 'border-orange-500/50 text-orange-400 bg-orange-500/10' :
                      'border-blue-500/50 text-blue-400 bg-blue-500/10'
                    }`}>
                      {world.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={downloadImage}
                    title="Download Planet Image"
                    className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10 transition-all"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={downloadWorldData}
                    title="Download World Chronicles (JSON)"
                    className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10 transition-all"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <div className="w-px h-4 bg-white/10 mx-2" />
                  <button 
                    onClick={() => setView('void')}
                    className="text-[10px] uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                  >
                    Reset Universe
                  </button>
                </div>
              </div>

              {/* Planet Visualization */}
              <div className="flex-1 relative flex items-center justify-center p-12 overflow-hidden">
                <div className="absolute inset-0 bg-radial-gradient from-orange-500/5 to-transparent opacity-50" />
                <motion.div 
                  key={world.imageUrl}
                  initial={{ scale: 0.9, opacity: 0, rotate: -5 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  className="relative group"
                >
                  <div className="absolute -inset-4 bg-white/5 rounded-full blur-3xl group-hover:bg-orange-500/10 transition-all duration-1000" />
                  <img 
                    src={world.imageUrl} 
                    alt={world.name}
                    referrerPolicy="no-referrer"
                    className="w-[300px] h-[300px] md:w-[500px] md:h-[500px] rounded-full object-cover shadow-[0_0_100px_rgba(0,0,0,0.5)] border border-white/10 relative z-10"
                  />
                  {/* Atmosphere Glow */}
                  <div className="absolute inset-0 rounded-full shadow-[inset_0_0_50px_rgba(255,255,255,0.2)] pointer-events-none z-20" />
                </motion.div>

                {/* World Details Overlay */}
                <div className="absolute bottom-6 left-6 right-6 grid grid-cols-1 md:grid-cols-3 gap-4 z-20">
                  <DetailCard title="Lore" content={world.lore} />
                  <DetailCard title="Civilization" content={world.civilization} />
                  <DetailCard title="Biology" content={world.biology} />
                </div>
              </div>

              {/* Intervention Input */}
              <div className="p-6 bg-black/60 backdrop-blur-xl border-t border-white/10 z-20">
                <div className="max-w-3xl mx-auto">
                  <div className="flex flex-wrap gap-2 mb-4">
                    {presets.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => evolveWorld(p.action)}
                        disabled={isProcessing}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] uppercase tracking-wider hover:bg-white hover:text-black transition-all disabled:opacity-50"
                      >
                        {p.icon}
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <input 
                      type="text"
                      value={intervention}
                      onChange={(e) => setIntervention(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && intervention && evolveWorld(intervention)}
                      placeholder="Perform a divine intervention..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-6 py-4 focus:outline-none focus:border-orange-500/50 transition-all placeholder:text-white/20 pr-16"
                      disabled={isProcessing}
                    />
                    <button 
                      onClick={() => intervention && evolveWorld(intervention)}
                      disabled={!intervention || isProcessing}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white text-black rounded-lg hover:bg-orange-500 hover:text-white transition-colors disabled:opacity-50"
                    >
                      {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* History Sidebar */}
            <div className="bg-black/40 backdrop-blur-md flex flex-col h-full border-l border-white/5">
              <div className="p-6 border-b border-white/5 flex items-center gap-2">
                <History className="w-4 h-4 text-orange-500" />
                <h3 className="text-xs font-bold uppercase tracking-[0.2em]">Chronicles</h3>
              </div>
              <div 
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-6 space-y-8 scrollbar-hide"
              >
                {history.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-20">
                    <Sparkles className="w-12 h-12 mb-4" />
                    <p className="text-xs uppercase tracking-widest">The history is yet to be written</p>
                  </div>
                ) : (
                  history.map((entry, i) => (
                    <motion.div 
                      key={entry.timestamp}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="relative pl-6 border-l border-white/10"
                    >
                      <div className="absolute left-[-5px] top-0 w-2 h-2 rounded-full bg-orange-500" />
                      <span className="text-[10px] font-mono text-orange-500/60 uppercase mb-1 block">Era {entry.era}</span>
                      <h4 className="text-sm font-medium text-white/90 mb-2 italic">"{entry.intervention}"</h4>
                      <p className="text-xs text-white/40 leading-relaxed font-light">
                        {entry.consequence}
                      </p>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DetailCard({ title, content }: { title: string, content: string }) {
  return (
    <div className="p-4 rounded-2xl bg-black/40 backdrop-blur-md border border-white/5 group hover:border-white/20 transition-all">
      <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-2 flex items-center justify-between">
        {title}
        <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
      </h3>
      <p className="text-xs text-white/70 leading-relaxed font-light line-clamp-3 group-hover:line-clamp-none transition-all">
        {content}
      </p>
    </div>
  );
}
