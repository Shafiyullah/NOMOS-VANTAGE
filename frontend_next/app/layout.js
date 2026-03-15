import './globals.css';

export const metadata = {
  title: 'NOMOS-VANTAGE',
  description: 'Neural-Symbolic Live Agent Verification System',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-blue-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
