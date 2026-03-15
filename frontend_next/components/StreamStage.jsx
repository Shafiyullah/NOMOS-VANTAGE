"use client";

import { useState, useEffect } from 'react';

// Sub-component for typing effect to keep things clean
function GlitchText({ text }) {
  const [displayText, setDisplayText] = useState("");
  
  useEffect(() => {
    setDisplayText("");
    if (!text) return;
    
    let i = 0;
    const intervalId = setInterval(() => {
      setDisplayText(text.substring(0, i + 1));
      i++;
      if (i >= text.length) {
        clearInterval(intervalId);
      }
    }, 25); // Speedy typewriter effect
    
    return () => clearInterval(intervalId);
  }, [text]);

  return <span>{displayText}</span>;
}

export default function StreamStage({ 
    videoRef, 
    isViolated, 
    violationMessage, 
    hasCameraPermission,
    retryConnection 
}) {
  return (
    <div className="relative w-full max-w-5xl mx-auto rounded-xl overflow-hidden shadow-2xl bg-black border border-slate-800">
      
      {/* Visual Header */}
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${hasCameraPermission ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
            <span className="text-xs font-mono text-slate-400 uppercase tracking-widest">
                {hasCameraPermission ? 'Live Capture Feed' : 'Feed Offline'}
            </span>
        </div>
      </div>

      {/* Video Stream Area */}
      <div className="relative aspect-video w-full bg-slate-950 flex items-center justify-center overflow-hidden group">
        
        {/* The actual video element */}
        <video 
          ref={videoRef} 
          autoPlay 
          muted 
          playsInline 
          className={`w-full h-full object-contain transition-opacity duration-300 ${!hasCameraPermission ? 'opacity-0' : 'opacity-100'}`}
        />
        
        {/* Fallback A: Placeholder if no stream connected yet */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 font-mono text-sm pointer-events-none data-[has-stream=true]:hidden">
            <svg className="w-12 h-12 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            AWAITING AGENT CONNECTION
        </div>

        {/* Fallback B: Camera/Screen Permission Denied UI (The "Camera Off" demo killer defense) */}
        {!hasCameraPermission && (
             <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 bg-slate-950 font-mono z-20">
                 <div className="w-16 h-16 mb-6 rounded-full border border-red-500/50 flex items-center justify-center bg-red-950/30">
                     <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path>
                     </svg>
                 </div>
                 <h2 className="text-xl font-bold text-slate-200 mb-2 uppercase tracking-widest">Awaiting Ocular Input</h2>
                 <p className="max-w-md text-center text-slate-500 text-sm mb-6">
                     Access to the system viewport was denied or interrupted. Please grant screen and microphone permissions to initialize the neural-symbolic engine.
                 </p>
                 <button 
                    onClick={retryConnection}
                    className="px-6 py-2 border border-blue-500/50 hover:bg-blue-900/30 text-blue-400 rounded transition duration-200 hover:shadow-[0_0_15px_rgba(59,130,246,0.3)]"
                 >
                     REINTIALIZE SENSOR ARRAY
                 </button>
             </div>
        )}

        {/* Security Alert Overlay (The "Magic Touch" animation) */}
        {isViolated && (
          <div className="absolute inset-0 bg-red-950/80 border-[6px] border-red-600 flex flex-col items-center justify-center z-50 backdrop-blur-sm animate-in fade-in zoom-in-95 duration-200 shadow-[inset_0_0_100px_rgba(220,38,38,0.4)] animate-pulse">
              
              {/* Scanline subtle effect */}
              <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,rgba(0,0,0,0.25)_50%)] bg-[length:100%_4px] pointer-events-none opacity-50 z-0"></div>

              <div className="relative z-10 bg-red-600 text-white font-mono font-bold text-5xl px-10 py-5 mb-6 uppercase tracking-[0.25em] shadow-[0_0_40px_rgba(239,68,68,0.8)] border border-red-400">
                  ACTION BLOCKED
              </div>
              
              <div className="relative z-10 text-red-200 font-mono text-xl max-w-2xl text-center px-6 bg-black/70 py-4 rounded border border-red-500/50 shadow-xl min-h-[80px] flex items-center justify-center">
                  <span className="mr-2 inline-block w-2 h-4 bg-red-500 animate-pulse"></span>
                  {/* Typewriter text injection */}
                  <GlitchText text={violationMessage || "LOGIC VIOLATION DETECTED"} />
              </div>
          </div>
        )}
      </div>

    </div>
  );
}
