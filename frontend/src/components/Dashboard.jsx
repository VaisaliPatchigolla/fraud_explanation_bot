import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Activity, AlertTriangle, CheckCircle, ShieldAlert, ArrowRight, Zap, RefreshCw, BarChart2 } from 'lucide-react';

const API_BASE_URL = `http://${window.location.hostname}:8000/api`;
const WS_URL = `ws://${window.location.hostname}:8000/ws`;

const getSeverityColor = (severity) => {
  switch (severity) {
    case 'Critical': return 'bg-red-500/10 text-red-500 border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.2)]';
    case 'High': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
    case 'Medium': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    default: return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
  }
};

const Dashboard = () => {
  const [alerts, setAlerts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ total: 0, critical: 0, high: 0, medium: 0, low: 0, escalated: 0, false_positives: 0, avg_confidence: 0 });
  const [wsStatus, setWsStatus] = useState('connecting');
  const [activeFilter, setActiveFilter] = useState(null);
  const logsEndRef = useRef(null);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        let queryParams = '?limit=50';
        if (activeFilter) {
          if (activeFilter.type === 'severity') queryParams += `&severity=${activeFilter.value}`;
          if (activeFilter.type === 'status') queryParams += `&status=${activeFilter.value}`;
          if (activeFilter.type === 'confidence') queryParams += `&min_confidence=${activeFilter.value}`;
        } else {
          queryParams = '?limit=30';
        }
        const res = await axios.get(`${API_BASE_URL}/alerts${queryParams}`);
        setAlerts(res.data);
        
        // Refresh stats to ensure KPI cards match the current database state
        const statsRes = await axios.get(`${API_BASE_URL}/stats`);
        setStats(statsRes.data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchAlerts();
  }, [activeFilter]);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [statsRes, logsRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/stats`),
          axios.get(`${API_BASE_URL}/activity_logs?limit=20`)
        ]);
        setStats(statsRes.data);
        setLogs(logsRes.data.reverse());
      } catch (err) {
        console.error(err);
      }
    };
    
    fetchInitialData();

    // WebSocket connection
    const connectWs = () => {
      const ws = new WebSocket(WS_URL);
      
      ws.onopen = () => setWsStatus('connected');
      ws.onclose = () => {
        setWsStatus('disconnected');
        setTimeout(connectWs, 3000);
      };
      
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'NEW_ALERT') {
          const newAlert = message.data;
          
          setAlerts(prev => {
            // Check if alert matches active severityFilter (if any)
            // severityFilter is not in the scope of this closure directly without passing it, 
            // wait, we can just let React handle it since we don't have severityFilter in dependency array of this useEffect.
            // Actually, because we don't have severityFilter in dependencies, `prev =>` state updater is best.
            // But we can't reliably read `severityFilter` inside `ws.onmessage` without refs.
            // We can just add it blindly, or we can use a ref. 
            // Let's just refetch or rely on filteredAlerts below!
            return [newAlert, ...prev].slice(0, 50);
          });
          
          setStats(prev => ({
            ...prev,
            total: prev.total + 1,
            critical: newAlert.severity === 'Critical' ? prev.critical + 1 : prev.critical,
            high: newAlert.severity === 'High' ? prev.high + 1 : prev.high,
            medium: newAlert.severity === 'Medium' ? prev.medium + 1 : prev.medium
          }));
        } else if (message.type === 'NEW_LOG') {
          setLogs(prev => [...prev, message.data].slice(-30));
        }
      };
      return ws;
    };
    
    const ws = connectWs();
    return () => ws.close();
  }, []);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const chartData = [
    { name: 'Critical', value: stats.critical, color: '#ef4444' },
    { name: 'High', value: stats.high, color: '#f97316' },
    { name: 'Medium', value: stats.medium, color: '#eab308' }
  ].filter(item => item.value > 0);

  const filteredAlerts = alerts.filter(alert => {
    if (!activeFilter) return true;
    if (activeFilter.type === 'severity') return alert.severity === activeFilter.value;
    if (activeFilter.type === 'status') return alert.status === activeFilter.value;
    if (activeFilter.type === 'confidence') return alert.fraud_confidence >= activeFilter.value;
    return true;
  });

  const getFilterMessage = () => {
    if (alerts.length === 0) return 'Monitoring transaction stream...';
    if (!activeFilter) return 'No alerts currently.';
    if (activeFilter.type === 'severity') return `No ${activeFilter.value} alerts currently.`;
    if (activeFilter.type === 'status') return `No ${activeFilter.value} alerts currently.`;
    if (activeFilter.type === 'confidence') return `No alerts with >=${activeFilter.value}% confidence currently.`;
    return 'No alerts match the filter.';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Top Header & Status */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-lg">
        <div>
          <h2 className="text-xl font-bold text-white">Live SOC Monitoring</h2>
          <p className="text-sm text-slate-400">Enterprise Behavioral Intelligence Platform</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center bg-slate-950 rounded-full px-4 py-2 border border-slate-800">
            <div className={`w-2.5 h-2.5 rounded-full mr-2 ${
              wsStatus === 'connected' ? 'bg-green-500 animate-pulse' : 
              wsStatus === 'connecting' ? 'bg-yellow-500' : 'bg-red-500'
            }`}></div>
            <span className="text-sm font-medium text-slate-300">
              {wsStatus === 'connected' ? 'LIVE STREAM ACTIVE' : 'CONNECTING...'}
            </span>
          </div>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Total AI Alerts" 
          value={stats.total} 
          icon={<Zap className="text-blue-500" />} 
          isActive={activeFilter === null}
          onClick={() => setActiveFilter(null)}
        />
        <StatCard 
          title="Critical Risk" 
          value={stats.critical} 
          icon={<AlertTriangle className="text-red-500" />} 
          highlight={stats.critical > 0} 
          isActive={activeFilter?.type === 'severity' && activeFilter?.value === 'Critical'}
          onClick={() => setActiveFilter({ type: 'severity', value: 'Critical' })}
        />
        <StatCard 
          title="Avg AI Confidence" 
          value={`${stats.avg_confidence}%`} 
          icon={<Activity className="text-purple-500" />} 
        />
        <StatCard 
          title="Analyst Escalations" 
          value={stats.escalated} 
          icon={<ShieldAlert className="text-orange-500" />} 
          isActive={activeFilter?.type === 'status' && activeFilter?.value === 'Escalated'}
          onClick={() => setActiveFilter({ type: 'status', value: 'Escalated' })}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Alert Feed */}
        <div className="lg:col-span-2 bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden flex flex-col h-[450px]">
          <div className="p-4 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 flex justify-between items-center z-10">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
              </span>
              Realtime Intelligence Feed
            </h3>
          </div>
          <div className="flex-grow overflow-auto custom-scrollbar">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-950/80 text-slate-400 sticky top-0 z-10 backdrop-blur-md uppercase tracking-wider text-[11px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="px-6 py-4">Txn ID</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">AI Confidence</th>
                  <th className="px-6 py-4">Suspicion Type</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredAlerts.map((alert, idx) => (
                  <tr key={alert.id} className={`hover:bg-slate-800/40 transition-colors ${idx === 0 && !activeFilter ? 'bg-blue-500/5' : ''}`}>
                    <td className="px-6 py-5 font-mono text-xs text-slate-300">
                      <div className="font-semibold">{alert.transaction_id}</div>
                      <div className="text-slate-500 mt-1.5">{new Date(alert.timestamp).toLocaleTimeString()}</div>
                    </td>
                    <td className="px-6 py-5 font-medium text-slate-200">
                      ${alert.amount?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getSeverityColor(alert.severity)}`}>
                          {alert.fraud_confidence}%
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="text-slate-200 font-semibold">{alert.suspicion_type}</div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-slate-500 text-xs truncate max-w-[200px]">{alert.severity} Priority</span>
                        {alert.status && alert.status !== 'Open' && (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                            alert.status === 'Escalated' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                            'bg-slate-700 text-slate-300 border border-slate-600'
                          }`}>
                            {alert.status}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <Link 
                        to={`/alerts/${alert.id}`}
                        className={`inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wide transition-all shadow-lg ${
                          alert.status && alert.status !== 'Open'
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 shadow-none border border-slate-700'
                            : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20 hover:shadow-blue-500/40'
                        }`}
                      >
                        {alert.status && alert.status !== 'Open' ? 'Review' : 'Investigate'}
                      </Link>
                    </td>
                  </tr>
                ))}
                {filteredAlerts.length === 0 && (
                  <tr>
                    <td colSpan="5" className="px-6 py-16 text-center text-slate-500">
                      <RefreshCw className={`w-8 h-8 mx-auto mb-4 text-slate-700 ${alerts.length === 0 ? 'animate-spin' : ''}`} />
                      {getFilterMessage()}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sidebar Insights & Activity */}
        <div className="flex flex-col gap-6">
          
          {/* Smart Insights */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 shadow-xl">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4 flex items-center">
              <BarChart2 className="w-4 h-4 mr-2" /> Risk Distribution
            </h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '0.5rem', color: '#fff' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-500">False Positives</div>
                <div className="text-lg font-bold text-slate-300">{stats.false_positives}</div>
              </div>
              <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-500">Escalated</div>
                <div className="text-lg font-bold text-red-400">{stats.escalated}</div>
              </div>
            </div>
          </div>

          {/* Activity Ticker */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 flex flex-col flex-grow min-h-[200px] shadow-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 bg-slate-900/80">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Live Activity Feed</h3>
            </div>
            <div className="flex-grow p-4 overflow-y-auto custom-scrollbar flex flex-col space-y-2 bg-slate-950/50 h-[200px]">
              {logs.length === 0 ? (
                <div className="text-slate-600 text-sm italic text-center mt-4">Waiting for activity...</div>
              ) : (
                logs.map((log, idx) => (
                  <div key={idx} className="flex flex-col text-[11px] animate-slide-up bg-slate-900 p-2 rounded border border-slate-800">
                    <span className="text-slate-500 mb-0.5">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    <span className={`${
                      log.log_type === 'alert' ? 'text-orange-400' :
                      log.log_type === 'status_change' ? 'text-blue-400' : 'text-slate-300'
                    } font-medium`}>
                      {log.message}
                    </span>
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, highlight, isActive, onClick }) => (
  <div 
    onClick={onClick}
    className={`bg-slate-900 rounded-xl border p-6 flex flex-col justify-between shadow-lg transition-all 
    ${onClick ? 'cursor-pointer hover:shadow-xl hover:bg-slate-800/50' : ''}
    ${isActive ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-slate-950 bg-slate-800' : ''}
    ${highlight 
      ? `border-red-500/40 bg-red-500/5 ${onClick ? 'hover:border-red-500/60' : ''}` 
      : `border-slate-800 ${onClick ? 'hover:border-slate-700' : ''}`
    }`}
  >
    <div className="flex justify-between items-start mb-4">
      <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        {icon}
      </div>
    </div>
    <div>
      <h3 className="text-3xl font-extrabold text-white tracking-tight">{value}</h3>
      <p className="text-slate-400 text-sm font-medium mt-1.5 uppercase tracking-wide">{title}</p>
    </div>
  </div>
);

export default Dashboard;
