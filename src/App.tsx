/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { 
  ShieldCheck, 
  Terminal, 
  Settings, 
  RefreshCw, 
  Copy, 
  Check, 
  AlertTriangle, 
  Info,
  Clock,
  HardDrive,
  Download,
  Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { POWERSHELL_SCRIPT_V3_3 } from './constants';

type Tab = 'overview' | 'script' | 'config';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(POWERSHELL_SCRIPT_V3_3);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const coreOptimizations = [
    {
      title: "环境智能自愈 (v3.3)",
      desc: "自动接管 wuauserv 与 TrustedInstaller 双核心服务，智能唤醒并完美恢复，保障极端环境下扫描安装的成功率。",
      icon: <ShieldCheck className="w-5 h-5 text-teal-500" />
    },
    {
      title: "智能 PendingReboot 探针",
      desc: "深度扫描 CBS、Windows Update、Session Manager 等 3 大注册表核心位置，双重安全校验判定。",
      icon: <Shield className="w-5 h-5 text-green-500" />
    },
    {
      title: "安全平滑重启",
      desc: "使用 shutdown.exe 并通过 patch_config.json 自定义倒计时广播通知当前会话，安全退出业务。",
      icon: <RefreshCw className="w-5 h-5 text-orange-500" />
    },
    {
      title: "黑盒零干预参数",
      desc: "移除繁杂的交互式 $AutoReboot，全自动匹配检测前置与后置重启需求并下达决策。",
      icon: <Terminal className="w-5 h-5 text-blue-500" />
    }
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans">
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden opacity-30 select-none">
        <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] rounded-full bg-blue-100 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-5%] w-[40%] h-[40%] rounded-full bg-indigo-100 blur-[120px]" />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-10 text-center sm:text-left flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2 justify-center sm:justify-start">
              <div className="p-2 bg-blue-600 rounded-lg text-white shadow-lg shadow-blue-200">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                WinPatch Auto <span className="text-blue-600">v3.3</span>
              </h1>
            </div>
            <p className="text-slate-500 max-w-xl">
              企业级 Windows 补丁全自动化运维方案。具备双核心服务环境自愈、安全数字签名校验与智能平滑重启机制。
            </p>
          </div>
          
          <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200 self-center sm:self-auto">
            {(['overview', 'script', 'config'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === tab 
                    ? 'bg-blue-600 text-white shadow-md' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab === 'overview' ? '概览' : tab === 'script' ? '脚本' : '配置'}
              </button>
            ))}
          </div>
        </header>

        <main>
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                {/* 4 Core Features */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {coreOptimizations.map((opt, idx) => (
                    <div key={idx} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group">
                      <div className="mb-4 p-2 w-fit rounded-lg bg-slate-50 group-hover:bg-white transition-colors border border-transparent group-hover:border-slate-100">
                        {opt.icon}
                      </div>
                      <h3 className="font-semibold text-slate-800 mb-2">{opt.title}</h3>
                      <p className="text-sm text-slate-500 leading-relaxed">{opt.desc}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Process Flow */}
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-bottom border-slate-100 bg-slate-50/50 flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-slate-400" />
                      <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">执行生命周期</h2>
                    </div>
                    <div className="p-8">
                      <div className="relative space-y-8">
                        {/* Vertical line connector */}
                        <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-slate-100" />
                        
                        {[
                          { title: "前置合规与环境自愈", desc: "加载 Config.json，快照并智能唤醒 wuauserv & TrustedInstaller 双核心系统服务，预检挂起重启锁。", icon: <Settings /> },
                          { title: "补丁深度探测 (WUA)", desc: "通过原生 COM 接口安全扫描目标机器，精准提取缺失的 SSU/CU 补丁以及官方哈希链接。", icon: <Download /> },
                          { title: "供应链安全校验与下载", desc: "执行 Authenticode 数字证书鉴权和 SHA256 指纹双重防御，杜绝供应链污染。", icon: <ShieldCheck /> },
                          { title: "断点续传与合规回原", desc: "安全断点续传包体，静默安装并按需下发平滑倒计时重启，完美收尾并还原服务状态。", icon: <RefreshCw /> },
                        ].map((step, idx) => (
                          <div key={idx} className="relative flex gap-6 group">
                            <div className="z-10 w-8 h-8 rounded-full bg-white border-2 border-blue-500 flex items-center justify-center text-blue-500 shadow-sm group-hover:scale-110 transition-transform">
                              {idx + 1}
                            </div>
                            <div>
                              <h4 className="font-medium text-slate-900 flex items-center gap-2">
                                {step.title}
                              </h4>
                              <p className="text-sm text-slate-500 mt-1">{step.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Operational Notes */}
                  <div className="space-y-6">
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
                      <div className="flex items-start gap-4">
                        <div className="p-2 bg-amber-100 rounded-lg text-amber-600">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-amber-900 mb-1">运维警示</h3>
                          <p className="text-sm text-amber-800 leading-relaxed">
                            当系统处于 <b>Pending Reboot</b> 状态时，严禁强制安装累积更新（CU）。v3.3 脚本会自动拦截此类高危行为并强制先执行重启，以保护 CBS 组件健康。
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-900 rounded-2xl p-6 text-slate-300 shadow-xl overflow-hidden relative group">
                      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Terminal className="w-24 h-24" />
                      </div>
                      <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                        <HardDrive className="w-4 h-4" /> 部署路径建议
                      </h3>
                      <ul className="space-y-3 text-sm">
                        <li className="flex gap-2">
                          <span className="text-blue-400">●</span>
                          建议通过域控 GPO 或 SCCM 下发。
                        </li>
                        <li className="flex gap-2">
                          <span className="text-blue-400">●</span>
                          工作目录: <code className="bg-slate-800 px-1.5 py-0.5 rounded text-blue-300 font-mono text-[12px]">$env:TEMP\PatchAutoV3</code>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'script' && (
              <motion.div
                key="script"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl relative overflow-hidden"
              >
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-blue-400" />
                    <span className="text-sm font-mono text-slate-400">PatchAuto_v3.3.ps1</span>
                  </div>
                  <button 
                    onClick={copyToClipboard}
                    className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      copied 
                      ? 'bg-green-600 text-white' 
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700 active:scale-95'
                    }`}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? '已复制' : '复制代码'}
                  </button>
                </div>
                <div className="p-6 overflow-x-auto max-h-[600px] custom-scrollbar">
                  <pre className="font-mono text-[13px] leading-relaxed text-slate-300">
                    {POWERSHELL_SCRIPT_V3_3}
                  </pre>
                </div>
              </motion.div>
            )}

            {activeTab === 'config' && (
              <motion.div
                key="config"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-8"
              >
                <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                      <Settings className="w-5 h-5" />
                    </div>
                    <h2 className="text-xl font-bold">Config.json 规范</h2>
                  </div>
                  <div className="space-y-6">
                    <p className="text-slate-600 text-sm leading-relaxed">
                      脚本通过解耦的配置文件管理过滤规则。您可以直接在脚本同级目录创建该文件或让脚本自动生成。
                    </p>
                    
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                      <pre className="text-[13px] font-mono leading-relaxed text-slate-700 overflow-x-auto">
{`{
  "UpdateFilters": {
    "SsuRegex": "(?i)(servicing stack|SSU)",
    "CuRegex": "(?i)(Cumulative Update)",
    "ExcludeRegex": "(?i)(Preview|Defender|Malicious)"
  },
  "Settings": {
    "AutoRebootDelaySec": 180
  }
}`}
                      </pre>
                    </div>

                    <div className="space-y-3">
                      <h4 className="font-semibold text-slate-800 text-sm">参数解析:</h4>
                      <ul className="text-sm space-y-2 text-slate-600">
                        <li className="flex gap-2"><b>SsuRegex:</b> 服务堆栈更新标识，通常需要优先安装。</li>
                        <li className="flex gap-2"><b>CuRegex:</b> 累积更新标识，补丁的主体。</li>
                        <li className="flex gap-2"><b>ExcludeRegex:</b> 强制排除项，如预览版或恶意软件删除工具。</li>
                        <li className="flex gap-2"><b>AutoRebootDelaySec:</b> 自动重启倒计时（秒），默认 180。</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="bg-blue-600 p-8 rounded-2xl text-white shadow-lg shadow-blue-200 relative overflow-hidden">
                    <div className="absolute top-[-20px] right-[-20px] w-40 h-40 bg-white/10 rounded-full blur-2xl" />
                    <Info className="w-8 h-8 mb-4 opacity-80" />
                    <h3 className="text-xl font-bold mb-4">自动重启机制说明</h3>
                    <p className="text-blue-100 text-sm leading-relaxed mb-6">
                      脚本不仅仅依赖安装进程的返回码，还会进行“三位一体”的深度探测：
                    </p>
                    <ul className="space-y-3 text-sm text-blue-50/90">
                      <li className="flex items-center gap-2">
                        <Clock className="w-4 h-4" /> 注册表 CBS 挂起锁检测
                      </li>
                      <li className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" /> Windows Update 核心挂起位检测
                      </li>
                      <li className="flex items-center gap-2">
                        <HardDrive className="w-4 h-4" /> Session Manager 文件重命名挂起检测
                      </li>
                    </ul>
                  </div>
                  
                  <div className="p-6 bg-white border border-slate-200 rounded-2xl">
                    <h3 className="font-bold flex items-center gap-2 mb-4">
                      <RefreshCw className="w-4 h-4 text-blue-600" /> 平滑重启倒计时
                    </h3>
                    <div className="flex items-center gap-4 border-l-4 border-blue-600 pl-4 py-2">
                      <div className="text-3xl font-bold text-slate-900 font-mono">Dynamic</div>
                      <div className="text-sm text-slate-500">
                        默认提供 3 分钟缓冲。优先从 <b>patch_config.json</b> 读取，未配置时使用 180s 默认值。
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="mt-16 pt-8 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-4 text-slate-400 text-xs">
          <div className="flex gap-4">
            <span>WinPatch Auto Automation Framework v3.3</span>
            <span>•</span>
            <span>Enterprise Authorized Only</span>
          </div>
          <div className="text-slate-300">
            Powered by WinAdmins Automation Group
          </div>
        </footer>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(30, 41, 59, 0.5);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(100, 116, 139, 0.3);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(100, 116, 139, 0.5);
        }
      `}</style>
    </div>
  );
}
