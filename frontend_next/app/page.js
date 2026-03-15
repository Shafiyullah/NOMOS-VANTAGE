"use client";

import { useState, useEffect } from 'react';
import useLiveAPI from '../hooks/useLiveAPI';
import StreamStage from '../components/StreamStage';
import DashboardLayout from '../components/DashboardLayout';

/** 
 * @typedef {Object} AuditLog
 * @property {string} timestamp
 * @property {string} message
 * @property {boolean} isViolation
 */

export default function Home() {
  const { 
      connect, 
      disconnect, 
      isConnected, 
      isReconnecting,
      isViolated, 
      violationMessage, 
      videoRef,
      hasCameraPermission
  } = useLiveAPI();

  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  
  // Seed initial audit logs for the "lived-in" hackathon demo look
  /** @type {AuditLog[]} */
  const initialLogs = [
    {
      timestamp: "14:02:11",
      message: "🔴 BLOCKED: User attempted to attach 'AdministratorAccess' policy to untrusted IAM Role 'dev-test-role'. Axiom 2 (Least Privilege) enforced.",
      isViolation: true
    },
    {
      timestamp: "12:45:03",
      message: "🔴 BLOCKED: Detected unencrypted S3 bucket creation ('company-public-assets'). Axiom 3 (Public S3 Bucket Prevention) enforced.",
      isViolation: true
    },
    {
      timestamp: "09:12:44",
      message: "🟢 ALLOWED: Developer updated KMS keys for internal encryption protocol. Validation matched Axiom 5.",
      isViolation: false
    }
  ];

  const [auditLogs, setAuditLogs] = useState(initialLogs);

  // Sync WebSocket connection state
  useEffect(() => {
    if (isConnected) {
      setConnectionStatus("Connected");
    } else if (isReconnecting) {
      setConnectionStatus("Reconnecting...");
    } else {
      setConnectionStatus("Disconnected");
    }
  }, [isConnected, isReconnecting]);

  // Listen for active violations from the hook and append to auditLogs
  useEffect(() => {
    if (isViolated && violationMessage) {
      const now = new Date();
      const timeString = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
      
      setAuditLogs(prev => {
        // Prevent duplicate appending
        if (prev.length > 0 && prev[0].message === `🔴 BLOCKED: ${violationMessage}`) {
            return prev;
        }

        const newLog = {
          timestamp: timeString,
          message: `🔴 BLOCKED: ${violationMessage}`,
          isViolation: true
        };
        return [newLog, ...prev].slice(0, 50);
      });
    }
  }, [isViolated, violationMessage]);

  const handleToggleConnection = () => {
      if (isConnected || isReconnecting) {
          disconnect();
      } else {
          setConnectionStatus("Connecting...");
          connect();
      }
  };

  return (
    <DashboardLayout 
      isConnected={isConnected} 
      connectionStatus={connectionStatus} 
      onToggleConnection={handleToggleConnection}
    >
        {/* Main Visual Stream & Axioms Area */}
        <div className="col-span-1 lg:col-span-3 lg:overflow-y-auto space-y-6 pr-2 custom-scrollbar">
            <div className="bg-slate-900/30 p-4 rounded-xl border border-slate-800/60">
              <StreamStage 
                  videoRef={videoRef} 
                  isViolated={isViolated} 
                  violationMessage={violationMessage} 
                  hasCameraPermission={hasCameraPermission}
                  retryConnection={connect}
              />
            </div>

            {/* Seeded Data: Active Security Axioms */}
            <div className="bg-slate-900/50 rounded-xl border border-slate-800/60 p-5 mt-6">
              <div className="flex items-center mb-4">
                <svg className="w-5 h-5 text-blue-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                </svg>
                <h3 className="font-mono text-sm uppercase tracking-wider text-slate-300">Active Security Axioms</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-black/40 border border-slate-800 rounded p-3">
                      <div className="text-xs font-bold text-slate-500 mb-1">AXIOM 1</div>
                      <div className="text-sm font-mono text-blue-200">Production Database Isolation</div>
                  </div>
                  <div className="bg-black/40 border border-slate-800 rounded p-3">
                      <div className="text-xs font-bold text-slate-500 mb-1">AXIOM 2</div>
                      <div className="text-sm font-mono text-blue-200">IAM Least Privilege</div>
                  </div>
                  <div className="bg-black/40 border border-slate-800 rounded p-3">
                      <div className="text-xs font-bold text-slate-500 mb-1">AXIOM 3</div>
                      <div className="text-sm font-mono text-blue-200">Public S3 Bucket Prevention</div>
                  </div>
              </div>
            </div>
        </div>

        {/* Sidebar: Proof Logs */}
        <div className="col-span-1 border border-slate-800 bg-slate-900/40 rounded-xl overflow-hidden flex flex-col h-[calc(100vh-8rem)] sticky top-24">
            <div className="bg-slate-900 px-4 py-3 border-b border-slate-800 flex items-center justify-between shadow-md z-10">
                <h2 className="text-sm font-mono text-slate-400 uppercase tracking-wider">Live Audit Log</h2>
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-600'}`}></div>
            </div>
            <div className="flex-1 p-4 overflow-y-auto space-y-3 font-mono text-xs text-slate-400 custom-scrollbar flex flex-col">
                {auditLogs.map((log, i) => (
                    <div key={i} className={`flex flex-col p-2 rounded border-l-2 ${log.isViolation ? 'border-red-500 bg-red-900/10' : 'border-emerald-500 bg-emerald-900/10'}`}>
                       <span className="text-slate-500 mb-1 font-bold">[{log.timestamp}]</span>
                       <span className={log.isViolation ? "text-red-300" : "text-slate-300"}>{log.message}</span>
                    </div>
                ))}
            </div>
        </div>
    </DashboardLayout>
  );
}
