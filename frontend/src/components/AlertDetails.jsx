import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, ShieldAlert, CheckCircle, XCircle, AlertOctagon, BrainCircuit, Activity, ChevronDown, ListChecks, FileText, Send, AlertTriangle, RefreshCw } from 'lucide-react';

const API_BASE_URL = `http://${window.location.hostname}:8000/api`;

const getSeverityColor = (severity) => {
  switch (severity) {
    case 'Critical': return 'bg-red-500/10 text-red-500 border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.2)]';
    case 'High': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
    case 'Medium': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    default: return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
  }
};

const AlertDetails = () => {
  const { id } = useParams();
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [fullReport, setFullReport] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [notes, setNotes] = useState([]);
  
  useEffect(() => {
    fetchAlert();
  }, [id]);

  const fetchAlert = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/alerts/${id}`);
      setAlert(res.data);
      if (res.data.full_report) {
        setFullReport(res.data.full_report);
      }
      if (res.data.analyst_notes) {
        setNotes(JSON.parse(res.data.analyst_notes));
      }
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  const updateStatus = async (status) => {
    try {
      await axios.put(`${API_BASE_URL}/alerts/${id}/status`, { status });
      fetchAlert(); // Refresh
    } catch (err) {
      console.error(err);
    }
  };

  const generateFullReport = async () => {
    setGeneratingReport(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/alerts/${id}/full_report`);
      setFullReport(res.data.full_report);
    } catch (err) {
      console.error(err);
      alert('Failed to generate full report. Check backend logs.');
    } finally {
      setGeneratingReport(false);
    }
  };

  const submitNote = async () => {
    if (!noteText.trim()) return;
    try {
      await axios.post(`${API_BASE_URL}/alerts/${id}/notes`, { note: noteText });
      setNoteText('');
      fetchAlert();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
    </div>
  );
  
  if (!alert) return <div className="text-center text-slate-400 mt-20">Alert not found.</div>;

  const isClosed = ['Investigated', 'False Positive', 'Archived'].includes(alert.status);
  
  return (
    <div className="max-w-7xl mx-auto flex flex-col h-[calc(100vh-8rem)] animate-fade-in">
      
      {/* Header */}
      <div className="flex justify-between items-center mb-4 flex-shrink-0">
        <Link to="/" className="text-slate-400 hover:text-white flex items-center text-sm font-medium transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Live SOC
        </Link>
        <span className={`px-4 py-1.5 rounded-full text-xs font-bold border ${
          alert.status === 'Open' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
          alert.status === 'Escalated' ? 'bg-red-500/20 text-red-400 border-red-500/30 shadow-[0_0_10px_rgba(239,68,68,0.3)]' :
          alert.status === 'Investigating' ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' :
          'bg-slate-700/50 text-slate-400 border-slate-700'
        }`}>
          Status: {(alert.status || 'OPEN').toUpperCase()}
        </span>
      </div>

      <div className="flex-grow flex flex-col gap-4 min-h-0">
        
        {/* TOP ROW: Alert Core & AI Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-shrink-0">
          
          {/* Core Info */}
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg relative">
            <div className={`h-1 w-full ${alert.severity === 'Critical' ? 'bg-red-500' : alert.severity === 'High' ? 'bg-orange-500' : 'bg-yellow-500'}`}></div>
            <div className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${alert.severity === 'Critical' ? 'bg-red-500/10 text-red-500' : 'bg-orange-500/10 text-orange-500'}`}>
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Alert #{alert.id}</h2>
                    <p className="text-slate-400 text-xs">{alert.severity} Priority</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Amount</p>
                  <p className="font-bold text-lg text-slate-200">${alert.amount?.toLocaleString()}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <p className="text-[10px] text-slate-500 uppercase">Sender</p>
                  <p className="font-mono text-xs text-slate-200 truncate">{alert.account_orig}</p>
                </div>
                <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <p className="text-[10px] text-slate-500 uppercase">Destination</p>
                  <p className="font-mono text-xs text-slate-200 truncate">{alert.account_dest}</p>
                </div>
              </div>
            </div>
          </div>

          {/* AI Confidence & Action */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg flex items-center justify-between relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-900/10 to-transparent pointer-events-none"></div>
            <div className="w-1/2 pr-6 border-r border-slate-800 z-10">
              <h3 className="text-sm font-semibold text-slate-400 flex items-center gap-2 mb-3">
                <BrainCircuit className="text-blue-400 w-4 h-4" /> Suspicion: <span className="text-white">{alert.suspicion_type}</span>
              </h3>
              <div className="flex items-center gap-3">
                <div className="w-full bg-slate-950 rounded-full h-2">
                  <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${alert.fraud_confidence}%` }}></div>
                </div>
                <span className="font-bold text-lg text-white">{alert.fraud_confidence}%</span>
              </div>
            </div>
            <div className="w-1/2 pl-6 z-10">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Recommended Action</h3>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-2 text-blue-400 font-medium text-center text-sm">
                {alert.recommended_action}
              </div>
            </div>
          </div>
        </div>

        {/* MIDDLE ROW: Triggers & Workflow */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-shrink-0">
          
          {/* Triggers */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg flex flex-col h-32">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center">
              <AlertTriangle className="w-4 h-4 mr-2 text-red-400" /> Behavioral Triggers
            </h3>
            <div className="flex-grow overflow-y-auto custom-scrollbar">
              <ul className="grid grid-cols-2 gap-2">
                {(() => {
                  try {
                    const rules = alert.matched_rules ? JSON.parse(alert.matched_rules) : [];
                    if (rules.length === 0) return <li className="text-xs text-slate-500">No explicit rules matched.</li>;
                    return rules.map((rule, idx) => (
                      <li key={idx} className="text-xs text-slate-300 flex items-start bg-slate-950 p-2 rounded-lg border border-slate-800">
                        <span className="text-red-500 mr-2">•</span> {rule}
                      </li>
                    ));
                  } catch(e) {
                    return <li className="text-xs text-slate-500">Could not parse rules.</li>;
                  }
                })()}
              </ul>
            </div>
          </div>

          {/* Workflow */}
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg flex flex-col h-32 justify-center">
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => updateStatus('Investigating')} disabled={isClosed || alert.status === 'Investigating'} className="p-2 rounded-lg bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 border border-orange-500/20 transition-colors text-xs font-medium disabled:opacity-50 flex items-center justify-center">
                <Activity className="w-3 h-3 mr-1.5" /> Investigating
              </button>
              <button onClick={() => updateStatus('Escalated')} disabled={isClosed || alert.status === 'Escalated'} className="p-2 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20 transition-colors text-xs font-medium disabled:opacity-50 flex items-center justify-center">
                <AlertOctagon className="w-3 h-3 mr-1.5" /> Escalate
              </button>
              <button onClick={() => updateStatus('False Positive')} disabled={isClosed} className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 transition-colors text-xs font-medium disabled:opacity-50 flex items-center justify-center">
                <XCircle className="w-3 h-3 mr-1.5" /> False Positive
              </button>
              <button onClick={() => updateStatus('Investigated')} disabled={isClosed} className="p-2 rounded-lg bg-green-500/10 text-green-500 hover:bg-green-500/20 border border-green-500/20 transition-colors text-xs font-medium disabled:opacity-50 flex items-center justify-center">
                <CheckCircle className="w-3 h-3 mr-1.5" /> Close Alert
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM ROW: Deep Report & Notes */}
        <div className="flex-grow grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
          
          {/* Deep Report */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg flex flex-col">
            <div className="p-3 border-b border-slate-800 bg-slate-900/80 flex justify-between items-center flex-shrink-0">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-400" /> Deep AI Investigation Report
              </h3>
              {!fullReport ? (
                <button 
                  onClick={generateFullReport}
                  disabled={generatingReport}
                  className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium py-1 px-3 rounded transition-all disabled:opacity-50 flex items-center"
                >
                  {generatingReport ? <><RefreshCw className="w-3 h-3 mr-1.5 animate-spin" /> Analyzing...</> : 'Generate Report'}
                </button>
              ) : (
                <span className="text-[10px] font-medium bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded border border-purple-500/30">Generated</span>
              )}
            </div>
            <div className="flex-grow overflow-y-auto custom-scrollbar p-4 bg-slate-950/30">
              {!fullReport ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 opacity-60">
                  <BrainCircuit className="w-10 h-10 mb-2" />
                  <p className="text-xs text-center max-w-xs">Run a deep AI analysis for entity behavior, intent reasoning, and policy referencing.</p>
                </div>
              ) : (
                <div className="prose prose-sm prose-invert prose-blue max-w-none 
                  prose-headings:text-slate-200 prose-headings:font-semibold prose-headings:border-b prose-headings:border-slate-800 prose-headings:pb-1 prose-headings:mt-4 prose-headings:mb-2
                  prose-p:text-slate-300 prose-p:leading-relaxed prose-p:mb-3
                  prose-ul:my-2 prose-li:text-slate-300 prose-li:marker:text-blue-500
                  prose-strong:text-white">
                  <ReactMarkdown>{fullReport}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-xl flex flex-col shadow-lg overflow-hidden">
            <div className="p-3 border-b border-slate-800 bg-slate-900/80 flex-shrink-0">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center">
                <FileText className="w-3 h-3 mr-2" /> Analyst Notes
              </h3>
            </div>
            <div className="flex-grow overflow-y-auto custom-scrollbar p-3 space-y-2 bg-slate-950/50">
              {notes.length === 0 ? (
                <div className="text-slate-500 text-xs italic text-center mt-4">No notes added.</div>
              ) : (
                notes.map((n, i) => (
                  <div key={i} className="bg-slate-800 rounded p-2 text-xs border border-slate-700 relative pb-5">
                    <p className="text-slate-200">{n.text}</p>
                    <span className="text-[9px] text-slate-500 absolute bottom-1 right-2">{new Date(n.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))
              )}
            </div>
            {!isClosed && (
              <div className="p-3 border-t border-slate-800 bg-slate-900 flex gap-2 flex-shrink-0">
                <input 
                  type="text" 
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submitNote()}
                  placeholder="Add note..." 
                  className="flex-grow bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
                <button onClick={submitNote} className="bg-blue-600 hover:bg-blue-500 text-white p-1.5 rounded-lg transition-colors">
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default AlertDetails;
