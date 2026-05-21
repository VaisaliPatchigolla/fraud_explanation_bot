import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { History, Filter, ArrowRight, ShieldAlert, CheckCircle, XCircle } from 'lucide-react';

const API_BASE_URL = `http://${window.location.hostname}:8000/api`;

const getSeverityColor = (severity) => {
  switch (severity) {
    case 'Critical': return 'bg-red-500/10 text-red-500 border-red-500/20';
    case 'High': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
    case 'Medium': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    default: return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
  }
};

const getStatusIcon = (status) => {
  switch (status) {
    case 'Investigated': return <CheckCircle className="w-4 h-4 text-green-500" />;
    case 'False Positive': return <XCircle className="w-4 h-4 text-slate-500" />;
    case 'Escalated': return <ShieldAlert className="w-4 h-4 text-red-500" />;
    default: return null;
  }
};

const InvestigationHistory = () => {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, [filter]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const url = filter ? `${API_BASE_URL}/alerts?limit=100&status=${filter}` : `${API_BASE_URL}/alerts?limit=100`;
      const res = await axios.get(url);
      setAlerts(res.data.filter(a => ['Investigated', 'False Positive', 'Escalated', 'Archived'].includes(a.status)));
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-500/10 rounded-lg">
            <History className="text-blue-500 w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Historical Investigation Center</h2>
            <p className="text-sm text-slate-400">Review past analyst decisions and closed cases</p>
          </div>
        </div>
        
        <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
          <Filter className="w-4 h-4 text-slate-500 ml-3 mr-2" />
          <select 
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="bg-transparent text-slate-300 text-sm focus:outline-none py-2 pr-4 appearance-none"
          >
            <option value="">All Closed Cases</option>
            <option value="Investigated">Investigated</option>
            <option value="False Positive">False Positives</option>
            <option value="Escalated">Escalated</option>
          </select>
        </div>
      </div>

      <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500">Loading history...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/50 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-6 py-4 font-medium">Txn ID</th>
                  <th className="px-6 py-4 font-medium">Date Closed</th>
                  <th className="px-6 py-4 font-medium">Resolution</th>
                  <th className="px-6 py-4 font-medium">AI Suspicion</th>
                  <th className="px-6 py-4 font-medium">Risk Level</th>
                  <th className="px-6 py-4 font-medium text-right">View Archive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {alerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-slate-300">{alert.transaction_id}</td>
                    <td className="px-6 py-4 text-slate-400">{new Date(alert.timestamp).toLocaleDateString()}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-slate-200 font-medium">
                        {getStatusIcon(alert.status)} {alert.status}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-300">{alert.suspicion_type}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getSeverityColor(alert.severity)}`}>
                        {alert.severity}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link 
                        to={`/alerts/${alert.id}`}
                        className="inline-flex items-center text-slate-400 hover:text-white transition-colors"
                      >
                        <ArrowRight className="w-5 h-5" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {alerts.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                      No historical records match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvestigationHistory;
