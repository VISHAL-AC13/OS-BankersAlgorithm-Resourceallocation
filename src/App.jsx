import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Play, 
  RotateCcw, 
  ChevronRight, 
  ChevronLeft, 
  Info, 
  ShieldCheck, 
  ShieldAlert, 
  Database,
  Users,
  Cpu,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lightbulb,
  Dices,
  Pause,
  FastForward,
  Terminal,
  Activity,
  PlusCircle,
  SendHorizontal,
  History
} from 'lucide-react';
import { 
  calculateNeed, 
  runBankersAlgorithm, 
  requestResources, 
  generateRandomData, 
  sampleData 
} from './logic/bankers';

const App = () => {
  // Input State
  const [numProcesses, setNumProcesses] = useState(5);
  const [numResources, setNumResources] = useState(3);
  const [allocation, setAllocation] = useState(sampleData.allocation);
  const [max, setMax] = useState(sampleData.max);
  const [available, setAvailable] = useState(sampleData.available);
  const [errors, setErrors] = useState({});

  // Simulation State
  const [activeTab, setActiveTab] = useState('safety'); // 'safety' or 'request'
  const [isSimulating, setIsSimulating] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [simulationResult, setSimulationResult] = useState(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1000);
  const [logs, setLogs] = useState([]);

  // Resource Request State
  const [requestProcess, setRequestProcess] = useState(0);
  const [requestVector, setRequestVector] = useState([0, 0, 0]);
  const [requestResult, setRequestResult] = useState(null);

  const logEndRef = useRef(null);

  // Derived State
  const needMatrix = useMemo(() => calculateNeed(max, allocation), [max, allocation]);

  // Effects
  useEffect(() => {
    if (autoPlay && isSimulating && simulationResult) {
      const timer = setTimeout(() => {
        if (currentStep < simulationResult.steps.length - 1) {
          setCurrentStep(prev => prev + 1);
        } else {
          setAutoPlay(false);
        }
      }, playSpeed);
      return () => clearTimeout(timer);
    }
  }, [autoPlay, currentStep, isSimulating, simulationResult, playSpeed]);

  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  // Add log entry
  const addLog = (message, type = 'info') => {
    setLogs(prev => [...prev, { 
      id: Date.now(), 
      time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }), 
      message, 
      type 
    }]);
  };

  // Handle Input Changes
  const handleMatrixChange = (setter, matrix, i, j, value) => {
    const val = Math.max(0, parseInt(value) || 0);
    const newMatrix = [...matrix];
    newMatrix[i] = [...newMatrix[i]];
    newMatrix[i][j] = val;
    setter(newMatrix);
    resetSimulation();
  };

  const handleAvailableChange = (j, value) => {
    const val = Math.max(0, parseInt(value) || 0);
    const newAvailable = [...available];
    newAvailable[j] = val;
    setAvailable(newAvailable);
    resetSimulation();
  };

  const handleNumChange = (type, value) => {
    const val = Math.max(1, Math.min(8, parseInt(value) || 1));
    if (type === 'processes') {
      setNumProcesses(val);
      const newAlloc = Array(val).fill(0).map((_, i) => allocation[i] ? allocation[i].slice(0, numResources) : Array(numResources).fill(0));
      const newMax = Array(val).fill(0).map((_, i) => max[i] ? max[i].slice(0, numResources) : Array(numResources).fill(0));
      setAllocation(newAlloc);
      setMax(newMax);
    } else {
      setNumResources(val);
      setAllocation(prev => prev.map(row => Array(val).fill(0).map((_, j) => row[j] !== undefined ? row[j] : 0)));
      setMax(prev => prev.map(row => Array(val).fill(0).map((_, j) => row[j] !== undefined ? row[j] : 0)));
      setAvailable(prev => Array(val).fill(0).map((_, i) => prev[i] !== undefined ? prev[i] : 0));
      setRequestVector(Array(val).fill(0));
    }
    resetSimulation();
    addLog(`System configuration updated: ${val} ${type}.`, 'warning');
  };

  const handleRandomize = () => {
    const data = generateRandomData(numProcesses, numResources);
    setAllocation(data.allocation);
    setMax(data.max);
    setAvailable(data.available);
    resetSimulation();
    addLog("Generated randomized system state.", "success");
  };

  const loadSample = () => {
    setNumProcesses(sampleData.processCount);
    setNumResources(sampleData.resourceCount);
    setAllocation(sampleData.allocation);
    setMax(sampleData.max);
    setAvailable(sampleData.available);
    setRequestVector(Array(sampleData.resourceCount).fill(0));
    resetSimulation();
    addLog("Sample data loaded successfully.", "info");
  };

  const resetSimulation = () => {
    setIsSimulating(false);
    setCurrentStep(0);
    setSimulationResult(null);
    setAutoPlay(false);
    setRequestResult(null);
  };

  const startSimulation = () => {
    // Basic validation
    let hasError = false;
    const newErrors = {};
    
    allocation.forEach((row, i) => {
      row.forEach((val, j) => {
        if (val > max[i][j]) {
          hasError = true;
          newErrors[`max-${i}-${j}`] = 'Max must be \u2265 Allocation';
        }
      });
    });

    if (hasError) {
      setErrors(newErrors);
      addLog("Validation error: Maximum demand cannot be less than current allocation.", "error");
      setTimeout(() => setErrors({}), 3000);
      return;
    }

    const result = runBankersAlgorithm(allocation, max, available);
    setSimulationResult(result);
    setIsSimulating(true);
    setCurrentStep(0);
    addLog("Safety algorithm initialized.", "info");
  };

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    const result = requestResources(requestProcess, requestVector, allocation, max, available);
    setRequestResult(result);
    
    if (result.success) {
      setSimulationResult({ steps: result.safetySteps });
      setIsSimulating(true);
      setCurrentStep(0);
      addLog(`Request from P${requestProcess} granted. Testing new state...`, "success");
    } else {
      addLog(`Request from P${requestProcess} denied: ${result.message}`, "error");
    }
  };

  const handleRequestVectorChange = (j, val) => {
    const newVal = Math.max(0, parseInt(val) || 0);
    const newVector = [...requestVector];
    newVector[j] = newVal;
    setRequestVector(newVector);
  };

  const currentStepData = simulationResult ? simulationResult.steps[currentStep] : null;

  return (
    <div className="min-h-screen w-full text-slate-100 flex flex-col items-center">
      {/* Dynamic Tech Background */}
      <div className="tech-bg">
        <div className="tech-grid" />
        <div className="glow-orb bg-primary-500 w-[500px] h-[500px] top-[-10%] left-[-10%]" />
        <div className="glow-orb bg-blue-600 w-[400px] h-[400px] bottom-[-5%] right-[-5%]" />
      </div>

      {/* Header */}
      <header className="w-full max-w-7xl pt-12 pb-8 px-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="relative group">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3 mb-2"
          >
            <div className="p-2.5 bg-primary-500/20 rounded-xl border border-primary-500/30 group-hover:bg-primary-500/30 transition-all duration-300">
              <Cpu className="text-primary-400 w-8 h-8" />
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">
              bankers <span className="text-primary-500">alg</span>
            </h1>
          </motion.div>
          <p className="text-slate-400 font-medium font-mono text-sm tracking-tight flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            BANKER'S ALGORITHM • RESOURCE CONTROL MODULE V2.4.0
          </p>
        </div>

        <div className="flex gap-2 bg-slate-900/50 p-1 rounded-2xl border border-slate-800 backdrop-blur-md">
          <button 
            onClick={() => { setActiveTab('safety'); resetSimulation(); }} 
            className={`px-6 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 ${activeTab === 'safety' ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/40' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <ShieldCheck size={16} /> Safety Check
          </button>
          <button 
            onClick={() => { setActiveTab('request'); resetSimulation(); }} 
            className={`px-6 py-2.5 rounded-xl font-bold transition-all flex items-center gap-2 ${activeTab === 'request' ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/40' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <PlusCircle size={16} /> Resource Request
          </button>
        </div>
      </header>

      <main className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start px-6">
        {/* Left Sidebar - Logs & Meta */}
        <aside className="lg:col-span-3 space-y-6 lg:sticky lg:top-8">
          {/* Logs Panel */}
          <div className="glass-card flex flex-col h-[400px]">
            <div className="p-4 border-b border-slate-800/50 flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-500 flex items-center gap-2 font-mono">
                <Terminal size={14} className="text-primary-400" /> System Logs
              </h3>
              <History size={14} className="text-slate-600" />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-[10px]">
              {logs.length === 0 && <p className="text-slate-600 italic">No activity recorded.</p>}
              {logs.map(log => (
                <div key={log.id} className="flex gap-2 leading-relaxed animate-fade-in border-l-2 border-slate-800 pl-2">
                  <span className="text-slate-600 whitespace-nowrap">[{log.time}]</span>
                  <span className={`
                    ${log.type === 'error' ? 'text-red-400' : ''}
                    ${log.type === 'success' ? 'text-green-400' : ''}
                    ${log.type === 'warning' ? 'text-yellow-500' : ''}
                    ${log.type === 'info' ? 'text-blue-400' : ''}
                  `}>
                    {log.message}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>

          <div className="glass-card p-5 border-l-4 border-l-primary-500 relative overflow-hidden group">
            <Activity className="absolute -right-4 -bottom-4 w-24 h-24 text-primary-500/5 group-hover:scale-110 transition-transform duration-500" />
            <h2 className="text-xs font-black uppercase tracking-widest text-primary-400 flex items-center gap-2 mb-4 font-mono">
              <Activity size={16} /> Node Status
            </h2>
            <div className="space-y-4">
              <div className="flex justify-between items-end border-b border-slate-800/50 pb-2">
                <span className="text-[10px] text-slate-500 font-black uppercase">Types</span>
                <span className="text-lg font-black font-mono">{numResources}</span>
              </div>
              <div className="flex justify-between items-end border-b border-slate-800/50 pb-2">
                <span className="text-[10px] text-slate-500 font-black uppercase">Nodes</span>
                <span className="text-lg font-black font-mono">{numProcesses}</span>
              </div>
              <div className="flex justify-between items-end">
                <span className="text-[10px] text-slate-500 font-black uppercase">Kernel</span>
                <span className="text-[10px] font-black px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-md border border-blue-500/30 font-mono">
                  {isSimulating ? 'SIM_RUNNING' : 'IDLE'}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Panel - Main Content */}
        <section className="lg:col-span-9 space-y-6 pb-12">
          {/* Top Controls Bar */}
          <div className="glass-card p-4 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-3">
                <Users size={18} className="text-primary-400" />
                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-tighter text-slate-500 font-mono">Processes</label>
                  <input 
                    type="number" 
                    value={numProcesses} 
                    onChange={(e) => handleNumChange('processes', e.target.value)}
                    className="w-12 bg-transparent text-lg font-black outline-none focus:text-primary-400 transition-colors font-mono"
                    disabled={isSimulating}
                  />
                </div>
              </div>
              <div className="h-8 w-[1px] bg-slate-800" />
              <div className="flex items-center gap-3">
                <Database size={18} className="text-primary-400" />
                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-tighter text-slate-500 font-mono">Resources</label>
                  <input 
                    type="number" 
                    value={numResources} 
                    onChange={(e) => handleNumChange('resources', e.target.value)}
                    className="w-12 bg-transparent text-lg font-black outline-none focus:text-primary-400 transition-colors font-mono"
                    disabled={isSimulating}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {!isSimulating ? (
                <>
                  <button onClick={loadSample} className="btn-secondary">
                    <RotateCcw size={16} /> Load Default
                  </button>
                  <button onClick={handleRandomize} className="btn-secondary">
                    <Dices size={16} /> Randomize
                  </button>
                  <button onClick={startSimulation} className="btn-primary">
                    <Play size={16} fill="currentColor" /> Run Simulation
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2 bg-slate-900/80 p-1 rounded-xl border border-slate-700 backdrop-blur-md">
                  <button onClick={() => setCurrentStep(0)} disabled={currentStep === 0} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 transition-colors disabled:opacity-30">
                    <FastForward size={18} className="rotate-180" />
                  </button>
                  <button onClick={() => setCurrentStep(prev => Math.max(0, prev - 1))} disabled={currentStep === 0} className="p-2 hover:bg-slate-800 rounded-lg text-slate-300 transition-colors disabled:opacity-30">
                    <ChevronLeft size={20} />
                  </button>
                  
                  <button 
                    onClick={() => setAutoPlay(!autoPlay)} 
                    className={`p-2.5 rounded-lg transition-all ${autoPlay ? 'bg-primary-600 text-white' : 'hover:bg-slate-800 text-primary-400'}`}
                  >
                    {autoPlay ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                  </button>

                  <button onClick={() => setCurrentStep(prev => Math.min(simulationResult.steps.length - 1, prev + 1))} disabled={currentStep === simulationResult.steps.length - 1} className="p-2 hover:bg-slate-800 rounded-lg text-slate-300 transition-colors disabled:opacity-30">
                    <ChevronRight size={20} />
                  </button>
                  <button onClick={() => setCurrentStep(simulationResult.steps.length - 1)} disabled={currentStep === simulationResult.steps.length - 1} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 transition-colors disabled:opacity-30">
                    <FastForward size={18} />
                  </button>
                  
                  <div className="w-[1px] h-6 bg-slate-700 mx-1" />
                  
                  <button onClick={resetSimulation} className="px-4 py-2 hover:bg-red-500/10 text-red-100 rounded-lg font-black text-xs transition-colors flex items-center gap-2 font-mono">
                    <RotateCcw size={14} /> EXIT SIM
                  </button>
                </div>
              )}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'safety' ? (
              <motion.div 
                key="safety"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                {isSimulating && simulationResult && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-2 glass-card p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 font-mono">Kernel Pipeline</span>
                          <h4 className="text-lg font-black text-white font-mono">CYCLE {currentStep + 1} / {simulationResult.steps.length}</h4>
                        </div>
                        <div className="text-right">
                          <span className="text-2xl font-black text-primary-500 font-mono tracking-tighter">{Math.round((currentStep / (simulationResult.steps.length - 1)) * 100)}%</span>
                        </div>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-3 border border-slate-800 p-[2px]">
                        <motion.div 
                          className="bg-gradient-to-r from-primary-600 to-blue-500 h-full rounded-full relative"
                          initial={{ width: 0 }}
                          animate={{ width: `${(currentStep / (simulationResult.steps.length - 1)) * 100}%` }}
                          transition={{ duration: 0.5 }}
                        >
                           <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.2)_50%,transparent_100%)] bg-[length:200%_100%] animate-[shimmer_2s_infinite]" />
                        </motion.div>
                      </div>
                      
                      <div className="mt-6 flex flex-wrap gap-3">
                        {simulationResult.steps[currentStep].finish.map((f, i) => (
                          <div key={i} className="flex flex-col items-center gap-1 group">
                            <span 
                              className={`w-12 h-9 flex items-center justify-center rounded-xl text-[10px] font-black transition-all duration-500 border font-mono ${
                                f ? 'bg-green-500/20 text-green-400 border-green-500/40 shadow-[0_0_15px_rgba(34,197,94,0.1)]' : 
                                (currentStepData?.currentProcess === i ? 'bg-primary-500/20 text-primary-400 border-primary-500 animate-pulse' : 'bg-slate-900 text-slate-600 border-slate-800')
                              }`}
                            >
                              P{i}
                            </span>
                            {f ? <CheckCircle2 size={10} className="text-green-500" /> : currentStepData?.currentProcess === i ? <Activity size={10} className="text-primary-500 animate-pulse" /> : <div className="h-[10px]" />}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-6">
                      <div className={`glass-card p-6 border-l-4 h-full flex flex-col justify-center transition-all duration-500 ${
                        currentStepData.isSafeState === true ? 'border-green-500 shadow-[0_0_30px_rgba(34,197,94,0.1)]' : 
                        currentStepData.isSafeState === false ? 'border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.1)]' : 'border-primary-500'
                      }`}>
                        <div className="flex items-center gap-4">
                          <div className={`p-4 rounded-2xl ${
                            currentStepData.isSafeState === true ? 'bg-green-500/20 text-green-400' : 
                            currentStepData.isSafeState === false ? 'bg-red-500/20 text-red-400' : 'bg-primary-500/20 text-primary-400'
                          }`}>
                            {currentStepData.isSafeState === true ? <ShieldCheck size={36} /> : 
                             currentStepData.isSafeState === false ? <ShieldAlert size={36} /> : 
                             <Cpu size={36} className="animate-pulse" />}
                          </div>
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 font-mono">System Integrity</p>
                            <p className={`text-xl font-black font-mono leading-tight ${
                              currentStepData.isSafeState === true ? 'text-green-400' : 
                              currentStepData.isSafeState === false ? 'text-red-400' : 'text-primary-400'
                            }`}>
                              {currentStepData.isSafeState === true ? 'STABLE_STATE' : 
                               currentStepData.isSafeState === false ? 'DEADLOCK_RISK' : 'ANALYZING...'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="glass-card p-5">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3 font-mono">Safe Sequence Path</p>
                        <div className="flex flex-wrap gap-2 items-center">
                          {currentStepData.safeSequence.length === 0 && <span className="text-slate-700 italic text-[10px] font-mono">PATH_UNDETERMINED</span>}
                          {currentStepData.safeSequence.map((p, i) => (
                            <React.Fragment key={p}>
                              <motion.span 
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="bg-primary-500/10 text-primary-400 border border-primary-500/30 px-2 py-1 rounded-lg text-[10px] font-black font-mono"
                              >
                                {p}
                              </motion.span>
                              {i < currentStepData.safeSequence.length - 1 && <ChevronRight size={10} className="text-slate-700" />}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {isSimulating && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="glass-card p-6 border-b-4 border-b-primary-500 bg-gradient-to-br from-slate-900 to-slate-950 relative overflow-hidden"
                  >
                     <div className="absolute top-0 right-0 p-8 opacity-5 text-primary-400 pointer-events-none">
                        <Terminal size={140} />
                     </div>
                     <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                           <Activity size={18} className="text-primary-500" />
                           <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 font-mono">Kernel Output Analysis</h3>
                        </div>
                        <AnimatePresence mode="wait">
                          <motion.p 
                            key={currentStep}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="text-lg md:text-xl font-bold text-slate-100 font-mono tracking-tight"
                          >
                            {currentStepData.explanation}
                          </motion.p>
                        </AnimatePresence>
                     </div>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                  <MatrixPanel 
                    title="Allocation" 
                    icon={<Database size={16} />} 
                    data={allocation}
                    editable={!isSimulating}
                    onChange={(i, j, v) => handleMatrixChange(setAllocation, allocation, i, j, v)}
                    highlights={currentStepData}
                    variant="allocation"
                  />

                  <MatrixPanel 
                    title="Max" 
                    icon={<ShieldCheck size={16} />} 
                    data={max}
                    editable={!isSimulating}
                    onChange={(i, j, v) => handleMatrixChange(setMax, max, i, j, v)}
                    variant="max"
                    errors={errors}
                  />

                  <MatrixPanel 
                    title="Need" 
                    icon={<ShieldAlert size={16} />} 
                    data={needMatrix}
                    editable={false}
                    highlights={currentStepData}
                    variant="need"
                  />

                  <div className="flex flex-col gap-6">
                    <div className="glass-card overflow-hidden">
                      <div className="bg-slate-950/50 p-4 border-b border-white/5 flex items-center justify-between">
                        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 text-slate-400 font-mono">
                          <Cpu size={16} className="text-primary-400" /> {isSimulating ? 'Work State' : 'Available'}
                        </h3>
                      </div>
                      <div className="p-6">
                        <div className="flex gap-3 justify-center">
                          {(currentStepData ? currentStepData.work : available).map((val, j) => (
                            <div key={j} className="flex flex-col items-center gap-2">
                              <span className="text-[10px] font-black text-slate-500 font-mono">R{j}</span>
                              <input 
                                type="number"
                                value={val}
                                onChange={(e) => handleAvailableChange(j, e.target.value)}
                                disabled={isSimulating}
                                className={`w-14 h-14 text-center text-xl font-black rounded-xl border transition-all duration-300 font-mono ${
                                  isSimulating ? 'bg-slate-950 border-primary-500 shadow-[0_0_20px_rgba(14,165,233,0.1)] text-primary-400' : 'bg-slate-950 border-slate-800 text-white focus:border-primary-500'
                                }`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {!isSimulating && (
                      <div className="glass-card p-6 bg-primary-500/5 border-primary-500/20">
                         <h4 className="text-[10px] font-black uppercase tracking-widest text-primary-400 mb-3 flex items-center gap-2 font-mono">
                            <Info size={14} /> Quick Protocol
                         </h4>
                         <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                            Initialize <span className="text-slate-200">Allocation</span> & <span className="text-slate-200">Max</span> matrices. Set total <span className="text-slate-200">Available</span> resources. Run simulation to verify stability.
                         </p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="request"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="max-w-3xl mx-auto space-y-6"
              >
                <div className="glass-card p-8 border-t-4 border-t-primary-500">
                  <div className="flex items-center gap-4 mb-10">
                    <div className="p-4 bg-primary-500/20 rounded-2xl">
                      <PlusCircle className="text-primary-400" size={32} />
                    </div>
                    <div>
                      <h2 className="text-3xl font-black font-mono">Resource Request</h2>
                      <p className="text-slate-500 text-sm font-medium">Inject a specific resource demand into the system kernel.</p>
                    </div>
                  </div>

                  <form onSubmit={handleRequestSubmit} className="space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                      <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 font-mono">Target Node</label>
                        <select 
                          value={requestProcess}
                          onChange={(e) => setRequestProcess(parseInt(e.target.value))}
                          disabled={isSimulating}
                          className="w-full bg-slate-950 border-2 border-slate-800 rounded-2xl px-6 py-5 text-white text-lg font-black outline-none focus:border-primary-500 transition-all appearance-none cursor-pointer hover:border-slate-700"
                        >
                          {Array(numProcesses).fill(0).map((_, i) => (
                            <option key={i} value={i}>Process P{i}</option>
                          ))}
                        </select>
                        <div className="p-5 bg-slate-950/80 rounded-2xl border border-slate-800 flex justify-between items-center">
                           <span className="text-[10px] font-black text-slate-500 uppercase font-mono tracking-tighter">Current Need:</span>
                           <div className="flex gap-4">
                              {needMatrix[requestProcess].map((n, j) => (
                                <div key={j} className="flex flex-col items-center">
                                  <span className="text-[10px] text-slate-600 font-mono">R{j}</span>
                                  <span className="text-sm font-black text-primary-400 font-mono">{n}</span>
                                </div>
                              ))}
                           </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 font-mono">Request Vector</label>
                        <div className="flex gap-3">
                          {requestVector.map((val, j) => (
                            <div key={j} className="flex-1 flex flex-col gap-2">
                              <span className="text-[10px] font-black text-center text-slate-500 font-mono">R{j}</span>
                              <input 
                                type="number"
                                value={val}
                                onChange={(e) => handleRequestVectorChange(j, e.target.value)}
                                disabled={isSimulating}
                                className="w-full bg-slate-950 border-2 border-slate-800 rounded-2xl py-5 text-center text-2xl font-black focus:border-primary-500 transition-all outline-none font-mono"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      disabled={isSimulating}
                      className="w-full py-5 bg-primary-600 hover:bg-primary-500 text-white font-black rounded-2xl shadow-2xl shadow-primary-900/30 flex items-center justify-center gap-4 transition-all active:scale-[0.98] disabled:opacity-50 text-xl font-mono tracking-tighter"
                    >
                      <SendHorizontal size={24} /> EXECUTE_REQUEST_ANALYSIS
                    </button>
                  </form>
                </div>

                {requestResult && !isSimulating && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`glass-card p-8 border-l-8 flex items-center gap-8 ${requestResult.success ? 'border-green-500 shadow-[0_0_40px_rgba(34,197,94,0.1)]' : 'border-red-500 shadow-[0_0_40px_rgba(239,68,68,0.1)]'}`}
                  >
                    <div className={`p-5 rounded-2xl ${requestResult.success ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      {requestResult.success ? <CheckCircle2 size={40} /> : <AlertTriangle size={40} />}
                    </div>
                    <div>
                      <h3 className={`text-2xl font-black font-mono mb-1 ${requestResult.success ? 'text-green-400' : 'text-red-400'}`}>
                        {requestResult.success ? 'ALLOCATION_APPROVED' : 'ALLOCATION_DENIED'}
                      </h3>
                      <p className="text-slate-400 font-bold font-mono text-sm leading-relaxed">
                         {requestResult.message}
                      </p>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-7xl mt-12 pb-24 px-6">
        <div className="glass-card p-12 bg-gradient-to-br from-slate-900 to-slate-950 relative overflow-hidden border-t-2 border-primary-500/10">
          <div className="absolute top-0 right-0 p-16 opacity-[0.03] text-primary-500 pointer-events-none">
            <Cpu size={250} />
          </div>
          <div className="relative z-10">
            <h2 className="text-3xl font-black mb-12 flex items-center gap-4 font-mono tracking-tighter">
              <Info className="text-primary-500" /> SYSTEM_PROTOCOL.DOC
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
              <div className="space-y-5">
                <div className="w-12 h-12 bg-primary-500/10 rounded-2xl flex items-center justify-center text-primary-400 font-black font-mono">01</div>
                <h3 className="text-xl font-black text-white font-mono tracking-tight">DATA_INTEGRITY</h3>
                <p className="text-sm text-slate-500 leading-relaxed font-bold font-mono">
                   The kernel enforces strict parity. Every request must be \u2264 process total need and \u2264 available system resources.
                </p>
              </div>
              <div className="space-y-5">
                <div className="w-12 h-12 bg-primary-500/10 rounded-2xl flex items-center justify-center text-primary-400 font-black font-mono">02</div>
                <h3 className="text-xl font-black text-white font-mono tracking-tight">PREDICTIVE_ALLOC</h3>
                <p className="text-sm text-slate-500 leading-relaxed font-bold font-mono">
                   The system simulates a "shadow" state before committing. If no safe execution path exists in the shadow, allocation is blocked.
                </p>
              </div>
              <div className="space-y-5">
                <div className="w-12 h-12 bg-primary-500/10 rounded-2xl flex items-center justify-center text-primary-400 font-black font-mono">03</div>
                <h3 className="text-xl font-black text-white font-mono tracking-tight">CIRCULAR_AVOIDANCE</h3>
                <p className="text-sm text-slate-500 leading-relaxed font-bold font-mono">
                   By maintaining a safe sequence, the OS guarantees that at least one chain of termination exists, preventing total deadlock.
                </p>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

const MatrixPanel = ({ title, icon, data, editable, onChange, highlights, variant, errors }) => {
  return (
    <div className="glass-card overflow-hidden flex flex-col h-full group hover:shadow-primary-500/5 hover:-translate-y-1">
      <div className="bg-slate-950/50 p-4 border-b border-white/5 flex items-center justify-between">
        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 text-slate-400 font-mono">
          {icon} {title}
        </h3>
        <Info size={12} className="text-slate-700 cursor-help" />
      </div>
      <div className="p-4 overflow-x-auto flex-grow flex items-center justify-center">
        <table className="border-collapse">
          <thead>
            <tr>
              <th className="p-1 px-3 text-[10px] font-black text-slate-600 font-mono uppercase tracking-tighter">ID</th>
              {data[0]?.map((_, j) => (
                <th key={j} className="p-1 text-[10px] font-black text-slate-600 font-mono uppercase tracking-tighter px-2">R{j}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => {
              const isProcessing = highlights?.currentProcess === i;
              const isFinished = highlights?.finish[i];
              
              let rowStyle = "transition-all duration-300 ";
              if (isProcessing) {
                if (highlights.type === 'CHECK_SUCCESS' || highlights.type === 'EXECUTE') rowStyle += "bg-green-500/10";
                else if (highlights.type === 'CHECK_FAILED') rowStyle += "bg-red-500/10";
                else rowStyle += "bg-primary-500/10";
              } else if (isFinished) {
                rowStyle += "bg-green-500/5 opacity-40 grayscale-[0.5]";
              }

              return (
                <tr key={i} className={rowStyle}>
                  <td className="p-1 px-3 text-[10px] font-black text-slate-500 font-mono">P{i}</td>
                  {row.map((val, j) => (
                    <td key={j} className="p-1">
                      <input 
                        type="number"
                        value={val}
                        onChange={(e) => onChange && onChange(i, j, e.target.value)}
                        disabled={!editable}
                        className={`w-11 h-11 text-center text-sm font-black rounded-xl border transition-all duration-300 font-mono outline-none ${
                          isFinished ? 'bg-green-900/10 border-green-500/20 text-green-400' :
                          (isProcessing ? 'bg-primary-900/20 border-primary-500 text-primary-400' : 'bg-slate-950 border-slate-800 text-slate-300')
                        } ${!editable ? 'cursor-default' : 'hover:border-slate-600 focus:border-primary-500'} ${errors?.[`${variant}-${i}-${j}`] ? 'border-red-500 bg-red-500/5' : ''}`}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default App;
