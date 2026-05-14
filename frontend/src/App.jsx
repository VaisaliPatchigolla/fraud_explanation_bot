import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import AlertDetails from './components/AlertDetails';
import { ShieldAlert } from 'lucide-react';

function App() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col">
        <header className="bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-50">
          <div className="container mx-auto flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-2">
              <ShieldAlert className="h-8 w-8 text-blue-500" />
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
                FraudGuard AI
              </h1>
            </Link>
            <nav>
              <Link to="/" className="text-slate-300 hover:text-white px-3 py-2 rounded-md text-sm font-medium transition-colors">
                Dashboard
              </Link>
            </nav>
          </div>
        </header>

        <main className="flex-grow container mx-auto p-4 sm:p-6 lg:p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/alerts/:id" element={<AlertDetails />} />
          </Routes>
        </main>
        
        <footer className="bg-slate-900 border-t border-slate-800 p-4 text-center text-slate-500 text-sm">
          &copy; {new Date().getFullYear()} FraudGuard AI - AI-Powered Fraud Monitoring
        </footer>
      </div>
    </Router>
  );
}

export default App;
