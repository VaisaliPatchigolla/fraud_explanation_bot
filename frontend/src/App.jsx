import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import AlertDetails from './components/AlertDetails';
import InvestigationHistory from './components/InvestigationHistory';
import { ShieldAlert, Activity, History } from 'lucide-react';

const NavLink = ({ to, icon, label }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  return (
    <Link 
      to={to} 
      className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
        isActive ? 'bg-blue-500/20 text-blue-400' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
};

const Navigation = () => (
  <nav className="flex space-x-2">
    <NavLink to="/" icon={<Activity className="w-4 h-4" />} label="Live SOC" />
    <NavLink to="/history" icon={<History className="w-4 h-4" />} label="History" />
  </nav>
);

function App() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col bg-slate-950 text-slate-200 font-sans">
        <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50 shadow-xl">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-3 group">
              <div className="relative">
                <div className="absolute inset-0 bg-blue-500 rounded-lg blur opacity-50 group-hover:opacity-75 transition-opacity"></div>
                <ShieldAlert className="relative h-8 w-8 text-blue-400" />
              </div>
              <h1 className="text-xl font-bold tracking-tight">
                <span className="text-white">FraudGuard</span>
                <span className="text-blue-500 ml-1">AI</span>
              </h1>
            </Link>
            <Navigation />
          </div>
        </header>

        <main className="flex-grow max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/history" element={<InvestigationHistory />} />
            <Route path="/alerts/:id" element={<AlertDetails />} />
          </Routes>
        </main>
        
        <footer className="bg-slate-900 border-t border-slate-800 p-6 text-center text-slate-500 text-sm">
          <div className="max-w-7xl mx-auto px-4">
            &copy; {new Date().getFullYear()} FraudGuard AI - Enterprise SOC Platform
          </div>
        </footer>
      </div>
    </Router>
  );
}

export default App;
