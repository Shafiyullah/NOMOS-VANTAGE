"use client";

export default function StatusHeader({ isConnected, connectionStatus, onToggleConnection }) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur top-0 z-40 px-6 py-4 flex justify-between items-center sticky">
      <div className="flex items-center space-x-4">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(37,99,235,0.5)]">
              NV
          </div>
          <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              NOMOS-VANTAGE
          </h1>
          
          {/* Connection Status Badge */}
          <div className="ml-4 flex items-center bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
            <span className={`w-2 h-2 rounded-full mr-2 ${
                connectionStatus === 'Connected' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 
                connectionStatus === 'Reconnecting...' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'
            }`}></span>
            <span className="text-xs font-mono uppercase tracking-widest text-slate-300">
                {connectionStatus}
            </span>
          </div>
      </div>
      
      <button 
          onClick={onToggleConnection}
          className={`px-6 py-2 rounded font-mono text-sm uppercase tracking-wider transition-all duration-200 ${
              isConnected 
                ? 'bg-red-900/40 text-red-400 border border-red-800 hover:bg-red-900/60' 
                : 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:bg-blue-500'
          }`}
      >
          {isConnected ? 'Disconnect Agent' : 'Connect Agent'}
      </button>
    </header>
  );
}
