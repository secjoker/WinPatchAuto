/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const POWERSHELL_SCRIPT_V3_3 = `<#
.SYNOPSIS
    Windows 补丁自动化闭环运维脚本 (v3.3 - 全局环境自愈与智能重启终极版)
.DESCRIPTION
    1. 全局环境自愈：接管 wuauserv 与 TrustedInstaller 双核心服务，智能唤醒并在结束后恢复合规状态。
    2. 配置解耦：从 config.json 动态加载过滤规则与自定义重启延迟。
    3. 原生探测：调用 WUA COM 准确获取系统真正缺失的补丁及官方下载链接。
    4. 安全校验：强制执行 Authenticode 签名校验，非微软官方签名直接阻断。
    5. 智能重启：全自动感知系统底层的 PendingReboot 状态，按需触发安全平滑重启，无需任何人工传参。
    6. 安全平滑重启（Graceful Reboot）：改用 shutdown.exe 并广播通知。
#>

[CmdletBinding()]
param(
    [string]$WorkDir = "$env:TEMP\\PatchAutoV3",
    [string]$ConfigFile = "$env:TEMP\\PatchAutoV3\\patch_config.json",
    [int]$AutoRebootDelaySec = 180  # 默认自动重启缓冲时间：3分钟
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# ---------- 0. 基础环境与日志 ----------
if (-not (Test-Path $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
$LogFile = Join-Path $WorkDir ("patch_v3.3_{0}.log" -f (Get-Date -Format 'yyyyMMdd_HHmmss'))

function Write-Log {
    param([string]$Msg, [string]$Level = 'INFO')
    $line = "[{0}] [{1}] {2}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Level, $Msg
    Write-Host $line
    try { Add-Content -Path $LogFile -Value $line -Encoding UTF8 } catch {}
}

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { Write-Log "请以管理员身份运行！" 'ERROR'; exit 1 }

# ---------- 1. 动态配置加载 ----------
function Initialize-Config {
    if (-not (Test-Path $ConfigFile)) {
        Write-Log "未找到配置文件，正在生成默认企业配置: $ConfigFile"
        $defaultConfig = @{
            UpdateFilters = @{
                SsuRegex     = '(?i)(servicing\\s+stack|stack\\s+update|\\bSSU\\b)'
                CuRegex      = '(?i)(Cumulative\\s+Update|\\.NET.*Cumulative)'
                ExcludeRegex = '(?i)(\\bDynamic\\s+Update\\b|\\bPreview\\b|\\bDelta\\b|Out-of-band|Defender|Malicious)'
            }
            Settings = @{
                AutoRebootDelaySec = 180
            }
        }
        $defaultConfig | ConvertTo-Json -Depth 3 | Set-Content $ConfigFile -Encoding UTF8
    }
    return (Get-Content $ConfigFile -Raw | ConvertFrom-Json)
}

# ---------- 2. 核心探针：检测系统底层是否需要重启 ----------
function Test-PendingReboot {
    Write-Log "正在进行系统底层 PendingReboot 状态深度检测..."
    $isPending = $false

    # 检测 1: CBS (Component Based Servicing) 状态
    $cbsPath = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending'
    if (Test-Path $cbsPath) { 
        Write-Log "  [命中] 发现 CBS 组件堆栈挂起重启" 'WARN'
        $isPending = $true 
    }

    # 检测 2: Windows Update 状态
    $wuPath = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'
    if (Test-Path $wuPath) { 
        Write-Log "  [命中] 发现 Windows Update 核心挂起重启" 'WARN'
        $isPending = $true 
    }

    # 检测 3: Session Manager 文件重命名挂起状态 (最权威)
    try {
        $smPath = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager'
        $pfro = Get-ItemProperty -Path $smPath -Name 'PendingFileRenameOperations' -ErrorAction Stop
        if ($pfro.PendingFileRenameOperations -and $pfro.PendingFileRenameOperations.Count -gt 0) { 
            Write-Log "  [命中] 发现 Session Manager 存在挂起的文件重命名操作" 'WARN'
            $isPending = $true 
        }
    } catch {}

    return $isPending
}

# ---------- 3. WUA 原生补丁探测与 URL 提取 ----------
function Get-MissingUpdatesViaWua {
    param($Config)
    Write-Log "正在初始化 WUA (Windows Update Agent) COM 接口..."
    try {
        $updateSession = New-Object -ComObject Microsoft.Update.Session
        $updateSearcher = $updateSession.CreateUpdateSearcher()
        
        Write-Log "开始扫描系统缺失补丁 (IsInstalled=0)... 此过程可能需要几分钟。"
        $searchResult = $updateSearcher.Search("IsInstalled=0 and Type='Software' and IsHidden=0")
        
        $missingList = New-Object System.Collections.Generic.List[object]
        
        foreach ($update in $searchResult.Updates) {
            $title = $update.Title
            if ($title -match $Config.UpdateFilters.ExcludeRegex) { continue }

            $isSsu = ($title -match $Config.UpdateFilters.SsuRegex)
            $isCu  = ($title -match $Config.UpdateFilters.CuRegex)

            if ($isSsu -or $isCu) {
                $kb = if ($update.KBArticleIDs.Count -gt 0) { "KB" + $update.KBArticleIDs[0] } else { "KB_Unknown" }
                
                $urls = New-Object System.Collections.Generic.List[string]
                if ($update.DownloadContents) {
                    foreach ($c in $update.DownloadContents) { if ($c.DownloadUrl) { [void]$urls.Add($c.DownloadUrl) } }
                }
                if ($update.BundledUpdates) {
                    foreach ($b in $update.BundledUpdates) {
                        foreach ($bc in $b.DownloadContents) { if ($bc.DownloadUrl) { [void]$urls.Add($bc.DownloadUrl) } }
                    }
                }
                $filteredUrls = @($urls | Select-Object -Unique | Where-Object { $_ -match '\\.(msu|cab|exe)$' })

                if ($filteredUrls.Count -gt 0) {
                    $missingList.Add([pscustomobject]@{
                        KB = $kb; Title = $title; IsSsu = $isSsu
                        Priority = if ($isSsu) { 0 } else { 1 }
                        Urls = $filteredUrls
                    })
                    Write-Log ("  [发现缺失] {0} ({1}) : {2}" -f $kb, $(if($isSsu){'SSU'}else{'CU'}), $title)
                }
            }
        }
        return @($missingList | Sort-Object Priority)
    } catch {
        Write-Log "WUA 扫描失败: $($_.Exception.Message)" 'ERROR'; throw
    }
}

# ---------- 4. 安全断点续传下载 ----------
function Save-PatchResumable {
    param([string]$Url, [string]$OutPath)
    Write-Log "正在下载: $Url -> $OutPath"
    try {
        $req = [System.Net.HttpWebRequest]::Create($Url); $req.Timeout = 60000; $resp = $req.GetResponse()
        $totalRemote = $resp.ContentLength; $resp.Close()
        if (Test-Path $OutPath) {
            if ((Get-Item $OutPath).Length -eq $totalRemote) { Write-Log "文件已存在且大小一致，跳过下载。"; return $true }
        }
        Invoke-WebRequest -Uri $Url -OutFile $OutPath -UseBasicParsing -TimeoutSec 3600
        Write-Log "下载完成。"
        return $true
    } catch {
        Write-Log "下载异常: $($_.Exception.Message)" 'ERROR'; return $false
    }
}

# ---------- 5. 供应链安全：数字签名校验 ----------
function Test-PatchSignature {
    param([Parameter(Mandatory)][string]$PkgPath)
    Write-Log "执行供应链安全校验 (Authenticode Signature)..."
    try {
        $sig = Get-AuthenticodeSignature -FilePath $PkgPath
        if ($sig.Status -ne 'Valid') { Write-Log "安全告警：安全验证签名无效！状态: $($sig.Status)" 'ERROR'; return $false }
        if ($sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') { Write-Log "安全告警：签发者非微软官方！" 'ERROR'; return $false }
        $hash = (Get-FileHash -Path $PkgPath -Algorithm SHA256).Hash
        Write-Log ("签名校验通过。SHA256: $hash")
        return $true
    } catch { 
        Write-Log "签名校验过程发生异常: $($_.Exception.Message)" 'ERROR'
        return $false 
    }
}

# ---------- 6. 静默安装 ----------
function Install-Patch {
    param([string]$PkgPath, [ref]$NeedReboot)
    $ext = [IO.Path]::GetExtension($PkgPath).ToLower()
    Write-Log "开始静默安装: $PkgPath"
    
    if ($ext -eq '.msu') {
        $p = Start-Process -FilePath 'wusa.exe' -ArgumentList @("\`"$PkgPath\`"", '/quiet', '/norestart') -Wait -PassThru
    } elseif ($ext -eq '.cab') {
        $p = Start-Process -FilePath 'dism.exe' -ArgumentList @('/Online','/Add-Package',"/PackagePath:\`"$PkgPath\`"",'/Quiet','/NoRestart') -Wait -PassThru
    } else {
        $p = Start-Process -FilePath $PkgPath -ArgumentList @('/quiet','/norestart') -Wait -PassThru
    }
    
    $code = $p.ExitCode
    if (@(0, 3010, 2359302, -2146233087) -contains $code) {
        if ($code -eq 3010) { $NeedReboot.Value = $true; Write-Log "安装成功 (返回码: 3010, 请求重启)" } 
        else { Write-Log "安装成功 (返回码: $code)" }
        return $true
    } else {
        Write-Log "安装失败, 返回码: $code" 'ERROR'; return $false
    }
}

# ==================== 主流程 ====================

# 声明需要被全局保护/唤醒的核心服务列表
$RequiredServices = @(
    "wuauserv",        # Windows Update (扫描计算依赖)
    "TrustedInstaller" # Windows Modules Installer (解压安装依赖)
)
$OriginalServiceStates = @{}

try {
    Write-Log "====== V3.3 企业安全闭环补丁运维启动 (全局环境自愈智能重启版) ======"
    
    # [全局自愈阶段 1]：快照原始状态并临时唤醒所有核心服务
    Write-Log ">> 检查并临时拉起核心系统服务..."
    foreach ($svcName in $RequiredServices) {
        $svc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
        if ($svc) {
            $OriginalServiceStates[$svcName] = @{
                StartType = $svc.StartType
                Status    = $svc.Status
            }
            Write-Log ("[{0}] 原始状态: 启动类型={1}, 运行状态={2}" -f $svcName, $svc.StartType, $svc.Status)
            
            if ($svc.StartType -eq 'Disabled') {
                Write-Log ("[{0}] 被禁用，临时修改为 Manual 以保障后续流程..." -f $svcName) 'WARN'
                Set-Service -Name $svcName -StartupType Manual
            }
            if ($svc.Status -ne 'Running') {
                Write-Log ("[{0}] 正在启动..." -f $svcName)
                Start-Service -Name $svcName -ErrorAction SilentlyContinue
            }
        }
    }

    $globalConfig = Initialize-Config
    
    # 从配置文件动态更新重启延迟
    if ($globalConfig.Settings -and $globalConfig.Settings.AutoRebootDelaySec) {
        $AutoRebootDelaySec = [int]$globalConfig.Settings.AutoRebootDelaySec
        Write-Log "已从配置文件加载自定义重启延迟: $AutoRebootDelaySec 秒"
    }

    # 1. 如果一开始系统就需要重启，阻断安装以防堆栈损坏
    if (Test-PendingReboot) {
        Write-Log "安装前置检测：系统当前存在未完成的挂起重启任务，继续安装补丁可能导致蓝屏或损坏！" 'WARN'
        $script:GlobalRebootFlag = $true
    } else {
        # 2. 探测与安装阶段
        $targetUpdates = Get-MissingUpdatesViaWua -Config $globalConfig
        
        if ($targetUpdates.Count -eq 0) {
            Write-Log "系统当前无缺失的 SSU/CU 补丁，符合安全基线。"
        } else {
            $script:GlobalRebootFlag = $false

            foreach ($update in $targetUpdates) {
                Write-Log ">>> 开始处理: $($update.KB) ($($update.Title))"
                $downloadedFile = ""

                foreach ($url in $update.Urls) {
                    $fname = [IO.Path]::GetFileName(($url -split '\\?')[0])
                    if (-not $fname) { $fname = "$($update.KB).bin" }
                    $outPath = Join-Path $WorkDir $fname
                    
                    if (Save-PatchResumable -Url $url -OutPath $outPath) { $downloadedFile = $outPath; break }
                }

                if (-not $downloadedFile) { continue }
                if (-not (Test-PatchSignature -PkgPath $downloadedFile)) { Remove-Item -Path $downloadedFile -Force -ErrorAction SilentlyContinue; continue }

                $localReboot = $false
                $rebootRef = [ref]$localReboot
                $installOk = Install-Patch -PkgPath $downloadedFile -NeedReboot $rebootRef
                
                if ($installOk -and $localReboot) { $script:GlobalRebootFlag = $true }
            }
        }
    }

    Write-Log "====== 补丁运维任务处理完成 ======"

    # 3. 智能自动重启决策逻辑
    # 结合脚本内部的 3010 返回码 与 OS 底层的 Registry 状态做双重确认
    $finalSystemPending = Test-PendingReboot

    if ($script:GlobalRebootFlag -or $finalSystemPending) {
        Write-Log "【自动决策触发】检测到系统需要重启以应用关键更新。" 'WARN'
        Write-Log ("已触发平滑重启指令，缓冲倒计时: {0} 秒。" -f $AutoRebootDelaySec) 'WARN'
        Write-Log "在缓冲期间，如果其他管理员登录在服务器上，将会收到系统弹窗倒计时提醒。" 'WARN'
        
        # 使用 shutdown.exe 进行广播和安全倒计时
        $reasonMsg = "Windows 自动补丁程序已完成安装，系统需要重启以生效。请立即保存您的工作！"
        $shutdownArgs = "/r /t $AutoRebootDelaySec /c \`"$reasonMsg\`" /f /d p:2:17"
        
        Start-Process -FilePath "shutdown.exe" -ArgumentList $shutdownArgs -WindowStyle Hidden
    } else {
        Write-Log "【自动决策触发】系统当前状态完全健康，无需执行重启。"
    }

} catch {
    Write-Log "主进程捕获致命异常: $_" 'ERROR'
    exit 2
} finally {
    Write-Log "====== 运维任务结束，开始恢复系统环境原始策略 ======"
    
    # [全局自愈阶段 2]：将之前唤醒的服务完美恢复成企业的原始状态
    foreach ($svcName in $RequiredServices) {
        if ($OriginalServiceStates.ContainsKey($svcName)) {
            $state = $OriginalServiceStates[$svcName]
            
            if ($state.Status -ne 'Running') {
                try { Stop-Service -Name $svcName -Force -ErrorAction SilentlyContinue } catch {}
                Write-Log ("[{0}] 已恢复停止状态。" -f $svcName)
            }
            if ($state.StartType -eq 'Disabled') {
                try { Set-Service -Name $svcName -StartupType Disabled } catch {}
                Write-Log ("[{0}] 启动类型已恢复为 Disabled，符合合规策略。" -f $svcName)
            }
        }
    }
    Write-Log "====== 环境恢复完成，安全退出 ======"
}
`;
