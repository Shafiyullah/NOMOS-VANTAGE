"use client";

import StatusHeader from "./StatusHeader";

export default function DashboardLayout({ 
  children, 
  isConnected, 
  connectionStatus, 
  onToggleConnection 
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <StatusHeader 
        isConnected={isConnected} 
        connectionStatus={connectionStatus} 
        onToggleConnection={onToggleConnection} 
      />
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 p-6 overflow-hidden">
        {children}
      </main>
    </div>
  );
}
