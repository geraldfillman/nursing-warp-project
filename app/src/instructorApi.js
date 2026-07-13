import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function runPowerShell(powerShellExe, command, { timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(powerShellExe, [
      '-NoLogo',
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-Command',
      command,
    ], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0 && !timedOut, code, timedOut, stdout, stderr });
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ ok: false, code: null, timedOut, stdout, stderr: error.message });
    });
  });
}

function requestBaseUrl(req) {
  const host = req.headers.host || `localhost:${process.env.PORT || 8080}`;
  return `http://${host}`;
}

function withoutTrailingSlash(value) {
  return String(value || '').replace(/\/+$/, '');
}

async function probeUrl(name, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    return { name, url, ok: response.ok, status: response.status };
  } catch (error) {
    return { name, url, ok: false, status: 0, error: error.message };
  } finally {
    clearTimeout(timer);
  }
}

export function createInstructorApi({ rootDir = new URL('../..', import.meta.url) } = {}) {
  const resolvedRoot = path.resolve(rootDir instanceof URL ? fileURLToPath(rootDir) : rootDir);
  const serviceName = process.env.NURSING_SERVICE_NAME || 'NursingSim';
  const healthScript = process.env.IGLOO_HEALTH_SCRIPT || 'C:\\igloo\\IglooHealthCheck.ps1';
  const nssmExe = process.env.NURSING_NSSM || path.join(resolvedRoot, 'deploy', 'nssm.exe');
  const powerShellExe = process.env.SystemRoot
    ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    : 'powershell.exe';

  async function getStatus(req) {
    const baseUrl = withoutTrailingSlash(process.env.NURSING_BASE_URL || requestBaseUrl(req));
    const urls = {
      nursingBase: baseUrl,
      iglooWebView: process.env.IGLOO_WEBVIEW_URL || `${baseUrl}/app/index.html?igloo=1`,
      tabletDashboard: process.env.TABLET_DASHBOARD_URL || `${baseUrl}/tablet/`,
      studentDashboard: process.env.STUDENT_DASHBOARD_URL || `${baseUrl}/student/`,
      instructorDashboard: process.env.INSTRUCTOR_DASHBOARD_URL || `${baseUrl}/instructor/`,
    };
    const command = `
$ErrorActionPreference = 'SilentlyContinue'
$services = @('igloo-core-service','IglooControllerService','conmon','DanteDiscovery','dvs.manager','${serviceName}') | ForEach-Object {
  $svc = Get-CimInstance Win32_Service -Filter "Name='$_'"
  if ($svc) {
    [pscustomobject]@{
      name = $svc.Name
      displayName = $svc.DisplayName
      state = $svc.State
      startMode = $svc.StartMode
      processId = $svc.ProcessId
    }
  } else {
    [pscustomobject]@{
      name = $_
      displayName = $_
      state = 'Missing'
      startMode = ''
      processId = 0
    }
  }
}
$tcpPorts = @(800,801,802,8080,10000) | ForEach-Object {
  $port = $_
  $listeners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
  [pscustomobject]@{
    port = $port
    listening = $listeners.Count -gt 0
    owners = @($listeners | Select-Object -ExpandProperty OwningProcess -Unique)
  }
}
$udpPorts = @(9003,9016,10000,10001) | ForEach-Object {
  $port = $_
  $endpoints = @(Get-NetUDPEndpoint -LocalPort $port -ErrorAction SilentlyContinue)
  [pscustomobject]@{
    port = $port
    bound = $endpoints.Count -gt 0
    owners = @($endpoints | Select-Object -ExpandProperty OwningProcess -Unique)
  }
}
$profiles = @(Get-NetConnectionProfile | Select-Object Name,InterfaceAlias,NetworkCategory,IPv4Connectivity)
$adapters = @(Get-NetAdapter | Where-Object Status -eq 'Up' | Select-Object Name,InterfaceDescription,LinkSpeed,MacAddress)
$dante = @(Get-CimInstance Win32_SoundDevice | Where-Object { $_.Name -match 'Dante Virtual Soundcard' } | Select-Object Name,Status)
$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate)
[pscustomobject]@{
  timestamp = (Get-Date).ToString('o')
  services = @($services)
  tcpPorts = @($tcpPorts)
  udpPorts = @($udpPorts)
  networkProfiles = @($profiles)
  adapters = @($adapters)
  danteDevices = @($dante)
  gpus = @($gpus)
} | ConvertTo-Json -Depth 8 -Compress
`;
    const result = await runPowerShell(powerShellExe, command, { timeoutMs: 20000 });
    if (!result.ok) {
      return { ok: false, error: result.stderr || result.stdout || 'Status command failed.' };
    }
    try {
      const data = JSON.parse(result.stdout);
      data.urls = urls;
      data.endpointChecks = await Promise.all([
        probeUrl('Igloo WebView', urls.iglooWebView),
        probeUrl('Tablet Dashboard', urls.tabletDashboard),
        probeUrl('Student Dashboard', urls.studentDashboard),
      ]);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: `Status JSON parse failed: ${error.message}`, raw: result.stdout };
    }
  }

  async function runHealthCheck() {
    const command = `& '${healthScript}'`;
    const result = await runPowerShell(powerShellExe, command, { timeoutMs: 90000 });
    const lines = result.stdout.split(/\r?\n/).filter(Boolean);
    const checks = lines
      .map((line) => {
        const match = line.match(/^\[(PASS|WARN|FAIL|INFO)\]\s+(.+?)\s+-\s+(.+?):\s+(.*)$/);
        if (!match) return null;
        return {
          status: match[1],
          area: match[2],
          check: match[3],
          detail: match[4],
        };
      })
      .filter(Boolean);
    const summaryLine = lines.find((line) => line.startsWith('Summary:')) || '';
    return {
      ok: result.code === 0 || result.code === 1 || result.code === 2,
      exitCode: result.code,
      stdout: result.stdout,
      stderr: result.stderr,
      checks,
      summary: summaryLine,
      timedOut: result.timedOut,
    };
  }

  async function controlNursingService(action) {
    const verb = action === 'start' ? 'start' : 'stop';
    const serviceCmd = action === 'start' ? 'Start-Service' : 'Stop-Service';
    const command = `
$ErrorActionPreference = 'Stop'
$messages = New-Object System.Collections.Generic.List[string]
try {
  ${serviceCmd} -Name '${serviceName}' -ErrorAction Stop
  $messages.Add('${serviceCmd} succeeded.')
} catch {
  $messages.Add('${serviceCmd} failed: ' + $_.Exception.Message)
  if (Test-Path -LiteralPath '${nssmExe}') {
    $output = & '${nssmExe}' ${verb} '${serviceName}' 2>&1
    $messages.Add('nssm ${verb}: ' + ($output -join ' '))
    if ($LASTEXITCODE -ne 0) { throw "nssm ${verb} failed with exit code $LASTEXITCODE" }
  } else {
    throw
  }
}
Start-Sleep -Seconds 2
$svc = Get-CimInstance Win32_Service -Filter "Name='${serviceName}'"
$listeners = @(Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue)
[pscustomobject]@{
  action = '${action}'
  service = [pscustomobject]@{
    name = $svc.Name
    state = $svc.State
    startMode = $svc.StartMode
    processId = $svc.ProcessId
  }
  port8080Listening = $listeners.Count -gt 0
  owners = @($listeners | Select-Object -ExpandProperty OwningProcess -Unique)
  messages = @($messages)
} | ConvertTo-Json -Depth 5 -Compress
`;
    const result = await runPowerShell(powerShellExe, command, { timeoutMs: 30000 });
    if (!result.ok) {
      return {
        ok: false,
        action,
        error: result.stderr || result.stdout || `${action} command failed.`,
        exitCode: result.code,
      };
    }
    try {
      return { ok: true, data: JSON.parse(result.stdout) };
    } catch (error) {
      return { ok: false, action, error: `Control JSON parse failed: ${error.message}`, raw: result.stdout };
    }
  }

  return async function handleInstructorApi(req, res, url) {
    if (!url.pathname.startsWith('/api/instructor/')) return false;

    if (req.method === 'GET' && url.pathname === '/api/instructor/status') {
      const status = await getStatus(req);
      sendJson(res, status.ok ? 200 : 500, status);
      return true;
    }
    if (req.method === 'GET' && url.pathname === '/api/instructor/health') {
      sendJson(res, 200, await runHealthCheck());
      return true;
    }
    if (req.method === 'POST' && url.pathname === '/api/instructor/nursing/start') {
      sendJson(res, 200, await controlNursingService('start'));
      return true;
    }
    if (req.method === 'POST' && url.pathname === '/api/instructor/nursing/stop') {
      sendJson(res, 200, await controlNursingService('stop'));
      return true;
    }

    sendJson(res, 404, { ok: false, error: 'Instructor API route not found.' });
    return true;
  };
}
