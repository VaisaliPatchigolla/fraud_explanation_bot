import { useCallback, useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, ShieldAlert, Cpu, List, CheckCircle, XCircle } from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000/api';

const AlertDetails = () => {
  const { id } = useParams();
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchAlert = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/alerts/${id}`);
      setAlert(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    Promise.resolve().then(fetchAlert);
  }, [fetchAlert]);

  useEffect(() => {
    if (!alert || alert.ai_explanation) return;

    const pollId = setInterval(fetchAlert, 3000);
    return () => clearInterval(pollId);
  }, [alert, fetchAlert]);

  const updateStatus = async (status) => {
    try {
      await axios.put(`${API_BASE_URL}/alerts/${id}/status?status=${status}`);
      setAlert(prev => ({ ...prev, status }));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
    </div>
  );

  if (!alert) return <div className="text-center text-slate-400">Alert not found.</div>;

  const rules = alert.matched_rules ? JSON.parse(alert.matched_rules) : [];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center text-sm text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400">Status:</span>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
            alert.status === 'Open' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
            alert.status === 'False Positive' ? 'bg-slate-700 text-slate-300 border border-slate-600' :
            'bg-green-500/20 text-green-400 border border-green-500/30'
          }`}>
            {alert.status}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <div className="bg-slate-800 rounded-xl border border-slate-700 p-5">
            <div className="flex items-center gap-3 mb-4 border-b border-slate-700 pb-4">
              <div className={`p-3 rounded-xl ${
                alert.severity === 'Critical' ? 'bg-red-500/20 text-red-500' :
                alert.severity === 'High' ? 'bg-orange-500/20 text-orange-500' :
                'bg-yellow-500/20 text-yellow-500'
              }`}>
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Alert #{alert.id}</h2>
                <p className="text-slate-400 text-sm">Risk Score: <span className="text-white font-bold">{alert.risk_score}</span>/100</p>
              </div>
            </div>
            
            <div className="space-y-3 text-sm">
              <DetailRow label="Transaction ID" value={alert.transaction_id} font="font-mono text-xs" />
              <DetailRow label="Amount" value={`$${alert.amount?.toLocaleString()}`} valueClass="text-green-400 font-medium" />
              <DetailRow label="Type" value={alert.transaction_type} />
              <DetailRow label="Source Acct" value={alert.account_orig} font="font-mono text-xs" />
              <DetailRow label="Dest Acct" value={alert.account_dest} font="font-mono text-xs" />
              <DetailRow label="Time" value={new Date(alert.timestamp).toLocaleString()} />
            </div>

            <div className="mt-6 pt-4 border-t border-slate-700">
              <h3 className="text-sm font-medium text-slate-300 mb-3 flex items-center gap-2">
                <List className="w-4 h-4" /> Matched Rules
              </h3>
              <ul className="space-y-2">
                {rules.map((rule, idx) => (
                  <li key={idx} className="bg-slate-900/50 p-2 rounded text-xs text-slate-300 border border-slate-800">
                    • {rule}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-slate-800 rounded-xl border border-slate-700 p-5">
            <h3 className="text-sm font-medium text-slate-300 mb-4">Analyst Actions</h3>
            <div className="space-y-3">
              <button 
                onClick={() => updateStatus('Investigated')}
                className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-4 h-4" /> Mark Investigated
              </button>
              <button 
                onClick={() => updateStatus('False Positive')}
                className="w-full py-2 px-4 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
              >
                <XCircle className="w-4 h-4" /> False Positive
              </button>
            </div>
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden h-full flex flex-col">
            <div className="p-4 border-b border-slate-700 bg-slate-800/80 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-400" />
              <h2 className="text-lg font-semibold text-white">AI Fraud Explanation</h2>
            </div>
            <div className="p-6 overflow-y-auto flex-grow text-slate-300">
              {alert.ai_explanation ? (
                <ReactMarkdown
                  components={{
                    h1: ({ children }) => <h1 className="text-2xl font-semibold text-white mb-4">{children}</h1>,
                    h2: ({ children }) => <h2 className="text-xl font-semibold text-white mt-6 mb-3">{children}</h2>,
                    h3: ({ children }) => <h3 className="text-lg font-semibold text-white mt-5 mb-2">{children}</h3>,
                    p: ({ children }) => <p className="mb-4 leading-7">{children}</p>,
                    ul: ({ children }) => <ul className="list-disc pl-5 mb-4 space-y-2">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal pl-5 mb-4 space-y-2">{children}</ol>,
                    li: ({ children }) => <li className="leading-7">{children}</li>,
                    strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                    table: ({ children }) => (
                      <div className="overflow-x-auto mb-5">
                        <table className="w-full border-collapse text-sm">{children}</table>
                      </div>
                    ),
                    th: ({ children }) => <th className="border border-slate-600 bg-slate-900/60 p-2 text-left text-white">{children}</th>,
                    td: ({ children }) => <td className="border border-slate-700 p-2 align-top">{children}</td>,
                  }}
                >
                  {alert.ai_explanation}
                </ReactMarkdown>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4">
                  <div className="animate-pulse flex items-center gap-2">
                    <Cpu className="w-6 h-6" /> Generating explanation...
                  </div>
                  <p className="text-sm">Analyzing transaction patterns and retrieving internal policies...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DetailRow = ({ label, value, font = "font-medium", valueClass = "text-white" }) => (
  <div className="flex justify-between items-center py-1">
    <span className="text-slate-500">{label}</span>
    <span className={`${font} ${valueClass}`}>{value}</span>
  </div>
);

export default AlertDetails;
