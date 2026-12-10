import { useState } from 'react';
import { CheckCircle2, Play, ShieldAlert, XCircle } from 'lucide-react';
import firebaseConfig from '../../../firebase-applet-config.json';
import { useAuth } from '../../contexts/AuthContext';
import {
  DiagnosticCheckResult,
  runLiveFirebaseVerificationSuite,
} from '../../services/firebaseDiagnosticsService';

export function FirebaseDiagnosticsPanel() {
  const { user, isAdmin } = useAuth();
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<DiagnosticCheckResult[]>([]);
  const [lastRunAt, setLastRunAt] = useState<string>('');

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await runLiveFirebaseVerificationSuite(isAdmin);
      setResults(res);
      setLastRunAt(new Date().toLocaleTimeString('en-ZA'));
    } finally {
      setRunning(false);
    }
  };

  const passedCount = results.filter((r) => r.status === 'passed').length;

  return (
    <div className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#162D50]">
            Live Firebase Verification Suite
          </h2>
          <p className="mt-1 text-xs text-[#5B6B82]">
            Tests real Firebase Authentication, Cloud Firestore server persistence, security rules, and Firebase Storage uploads/deletes against{' '}
            <span className="font-mono text-[#162D50]">{firebaseConfig.projectId}</span> (DB:{' '}
            <span className="font-mono text-[#162D50]">{firebaseConfig.firestoreDatabaseId}</span>).
          </p>
        </div>

        <button
          type="button"
          disabled={!user || running}
          onClick={() => void handleRun()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#162D50] hover:bg-[#243F61] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Running Live Tests...' : 'Run Live Firebase Verification'}
        </button>
      </div>

      {!user && (
        <div className="rounded-lg bg-[#FFF8EB] border border-[#E5A23B]/40 p-3.5 text-xs text-[#7A4D0B] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Sign in with a verified account to run authenticated Firestore &amp; Storage persistence tests.</span>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#5B6B82]">
            <span className="font-semibold text-[#162D50]">
              {passedCount} / {results.length} checks passed
            </span>
            {lastRunAt && <span className="font-mono">Last run: {lastRunAt}</span>}
          </div>

          <div className="divide-y divide-[#E5EAF0] border border-[#E5EAF0] rounded-lg">
            {results.map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  {item.status === 'passed' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#21865A] mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#D9534F] mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">{item.name}</p>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        item.status === 'passed' ? 'text-[#5B6B82]' : 'text-[#D9534F]'
                      }`}
                    >
                      {item.detail}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#5B6B82] shrink-0">
                  {item.durationMs} ms
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
