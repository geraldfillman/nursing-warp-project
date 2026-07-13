#Requires -RunAsAdministrator
<#
  setup.ps1 - one-shot deploy of the Nursing Prioritization Simulation onto the Igloo
  control PC. Idempotent: safe to re-run for version updates.

    1. (Re)creates the asset directory junctions (runtime-critical - the cylinder requests
       /app/video/... and the tablet /tablet/images/...).
    2. Installs the Node control server as an always-on Windows service via NSSM
       (auto-start at boot, auto-restart on crash, logs to .\logs\).

  Run from an ELEVATED PowerShell, from the deployed project root:
      .\deploy\setup.ps1

  Prereqs on the control PC: Node.js LTS installed; nssm.exe on PATH or placed in deploy\.
  (Download NSSM once on an online machine: https://nssm.cc/download)
#>
[CmdletBinding()]
param(
  [int]    $Port        = 8080,
  [string] $ServiceName = 'NursingSim',
  [string] $NodeExe     = (Get-Command node -ErrorAction SilentlyContinue).Source,
  [string] $NssmExe     = ''
)

$ErrorActionPreference = 'Stop'

# Project root = parent of this script's folder (deploy/ lives under the root).
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "Project root: $Root"

# --- 1. Asset junctions ----------------------------------------------------------------
$links = @(
  @{ Path = "$Root\app\video";     Target = "$Root\video"  },
  @{ Path = "$Root\app\images";    Target = "$Root\images" },
  @{ Path = "$Root\tablet\video";  Target = "$Root\video"  },
  @{ Path = "$Root\tablet\images"; Target = "$Root\images" }
)
foreach ($l in $links) {
  if (Test-Path $l.Path) {
    Write-Host "junction exists: $($l.Path)"
  } else {
    New-Item -ItemType Junction -Path $l.Path -Target $l.Target | Out-Null
    Write-Host "created junction:  $($l.Path) -> $($l.Target)"
  }
}

# --- 2. Verify runtime assets against the content-hash manifest ------------------------
# Catches a missing or truncated file (usually the ~170 MB room video proxy, hand-copied into
# the offline bundle) BEFORE we install a service that would otherwise serve a black cylinder.
$manifestPath = Join-Path $PSScriptRoot 'assets.manifest.json'
if (Test-Path $manifestPath) {
  Write-Host "Verifying runtime assets (SHA-256) ..."
  $manifest = Get-Content -Raw -Path $manifestPath | ConvertFrom-Json
  $bad = @()
  foreach ($prop in $manifest.assets.PSObject.Properties) {
    $rel = $prop.Name
    $abs = Join-Path $Root $rel
    if (-not (Test-Path $abs)) { $bad += "MISSING  $rel"; continue }
    $actual = (Get-FileHash -Algorithm SHA256 -Path $abs).Hash
    if ($actual -ne $prop.Value.sha256.ToUpper()) {
      $sz = (Get-Item $abs).Length
      $bad += "CORRUPT  $rel  (expected $($prop.Value.bytes) bytes, found $sz)"
    }
  }
  if ($bad.Count) {
    Write-Host "Asset verification FAILED:" -ForegroundColor Red
    $bad | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
    throw "Deploy aborted: runtime assets are missing or corrupt - re-copy the bundle (the room video proxy is the usual culprit)."
  }
  Write-Host "All $($manifest.assets.PSObject.Properties.Count) runtime assets verified." -ForegroundColor Green
} else {
  Write-Warning "deploy\assets.manifest.json not found - skipping content-hash check. Build it on the source machine with: node deploy\make-manifest.mjs"
}

# --- 3. Locate node + nssm -------------------------------------------------------------
if (-not $NodeExe) {
  throw "node.exe not found on PATH. Install Node.js LTS, or pass -NodeExe 'C:\path\to\node.exe'."
}
if (-not $NssmExe) {
  $bundled = Join-Path $PSScriptRoot 'nssm.exe'
  if (Test-Path $bundled) { $NssmExe = $bundled }
  else { $NssmExe = (Get-Command nssm -ErrorAction SilentlyContinue).Source }
}
if (-not $NssmExe) {
  throw "nssm.exe not found. Download NSSM (https://nssm.cc/download) on an online machine, drop nssm.exe into deploy\, then re-run."
}
Write-Host "node: $NodeExe"
Write-Host "nssm: $NssmExe"

# --- 4. (Re)install the service --------------------------------------------------------
$logDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
  Write-Host "removing existing service '$ServiceName' (re-deploy) ..."
  & $NssmExe stop   $ServiceName | Out-Null
  & $NssmExe remove $ServiceName confirm | Out-Null
}

& $NssmExe install $ServiceName $NodeExe 'app\server.mjs'
& $NssmExe set $ServiceName AppDirectory        $Root
& $NssmExe set $ServiceName AppEnvironmentExtra "PORT=$Port"
& $NssmExe set $ServiceName Start               SERVICE_AUTO_START
& $NssmExe set $ServiceName AppStdout           (Join-Path $logDir 'server.out.log')
& $NssmExe set $ServiceName AppStderr           (Join-Path $logDir 'server.err.log')
& $NssmExe set $ServiceName AppRotateFiles      1
& $NssmExe set $ServiceName DisplayName         'Nursing Prioritization Simulation (control server)'
& $NssmExe start $ServiceName

# --- 5. Report URLs --------------------------------------------------------------------
Start-Sleep -Seconds 1
$ips = (Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object { $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -ne '127.0.0.1' }).IPAddress

Write-Host ""
Write-Host "Service '$ServiceName' installed and started on port $Port." -ForegroundColor Green
Write-Host "Cylinder (this PC):  http://localhost:$Port/app/index.html?igloo=1"
Write-Host "Instructor:          http://localhost:$Port/instructor/"
foreach ($ip in $ips) {
  Write-Host "Tablet  (LAN):       http://${ip}:$Port/tablet/"
  Write-Host "Student (LAN):       http://${ip}:$Port/student/"
  Write-Host "Instructor (LAN):    http://${ip}:$Port/instructor/"
}
Write-Host "Projection diag:     http://localhost:$Port/app/index.html?igloo=1&debug=1"
Write-Host ""
Write-Host "Manage:  nssm restart $ServiceName  |  nssm stop $ServiceName  |  logs in $logDir"
