import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Activity, AlertTriangle, CheckCircle, ShieldAlert, ArrowRight } from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000/api';
const WS_URL = 'ws://localhost:8000/ws';

const getSeverityColor = (severity) => {
  switch (severity) {
    case 'Critical': return 'bg-red-500/10 text-red-500 border-red-500/20';
    case 'High': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
    case 'Medium': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    default: return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
  }
};

const Dashboard = () => {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({ total: 0, critical: 0, high: 0, medium: 0, low: 0 });

  useEffect(() => {
    // Initial fetch
    axios.get(`${API_BASE_URL}/alerts?limit=20`)
      .then(res => setAlerts(res.data))
      .catch(err => console.error(err));

    axios.get(`${API_BASE_URL}/stats`)
      .then(res => setStats(res.data))
      .catch(err => console.error(err));

    // WebSocket connection
    const ws = new WebSocket(WS_URL);
    
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'NEW_ALERT') {
        const newAlert = message.data;
        setAlerts(prev => [newAlert, ...prev].slice(0, 50));
        
        // Update stats
        setStats(prev => ({
          ...prev,
          total: prev.total + 1,
          critical: newAlert.severity === 'Critical' ? prev.critical + 1 : prev.critical,
          high: newAlert.severity === 'High' ? prev.high + 1 : prev.high,
          medium: newAlert.severity === 'Medium' ? prev.medium + 1 : prev.medium,
          low: newAlert.severity === 'Low' ? prev.low + 1 : prev.low
        }));
      }
    };

    return () => ws.close();
  }, []);

  const chartData = [
    { name: 'Critical', value: stats.critical, color: '#ef4444' },
    { name: 'High', value: stats.high, color: '#f97316' },
    { name: 'Medium', value: stats.medium, color: '#eab308' },
    { name: 'Low', value: stats.low, color: '#3b82f6' },
  ].filter(item => item.value > 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Alerts" value={stats.total} icon={<Activity className="text-blue-500" />} />
        <StatCard title="Critical" value={stats.critical} icon={<AlertTriangle className="text-red-500" />} />
        <StatCard title="High Risk" value={stats.high} icon={<ShieldAlert className="text-orange-500" />} />
        <StatCard title="Medium Risk" value={stats.medium} icon={<CheckCircle className="text-yellow-500" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-800 rounded-xl border border-slate-700 overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-700 bg-slate-800/50 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
              Live Fraud Alerts
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900/50 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Txn ID</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium">Severity</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {alerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-slate-700/30 transition-colors animate-fade-in">
                    <td className="px-4 py-3 font-mono text-xs text-slate-300">{alert.transaction_id}</td>
                    <td className="px-4 py-3 font-medium text-slate-200">${alert.amount?.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-slate-700 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-blue-500" 
                            style={{ width: `${alert.risk_score}%`, backgroundColor: alert.risk_score >= 80 ? '#ef4444' : alert.risk_score >= 60 ? '#f97316' : '#eab308' }}
                          />
                        </div>
                        <span className="text-xs text-slate-400">{Math.round(alert.risk_score)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getSeverityColor(alert.severity)}`}>
                        {alert.severity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link 
                        to={`/alerts/${alert.id}`}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg text-blue-400 hover:bg-blue-400/10 transition-colors"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {alerts.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-4 py-8 text-center text-slate-500">
                      No alerts detected yet. Waiting for transactions...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
          <h2 className="text-lg font-semibold text-white mb-4">Risk Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon }) => (
  <div className="bg-slate-800 rounded-xl border border-slate-700 p-4 flex items-center justify-between">
    <div>
      <p className="text-slate-400 text-sm font-medium">{title}</p>
      <h3 className="text-2xl font-bold text-white mt-1">{value}</h3>
    </div>
    <div className="p-3 bg-slate-900/50 rounded-lg">
      {icon}
    </div>
  </div>
);

export default Dashboard;
