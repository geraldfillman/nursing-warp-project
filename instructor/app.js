const nursingState = document.querySelector('#nursingState');
const nursingDetail = document.querySelector('#nursingDetail');
const iglooState = document.querySelector('#iglooState');
const iglooDetail = document.querySelector('#iglooDetail');
const networkState = document.querySelector('#networkState');
const networkDetail = document.querySelector('#networkDetail');
const avState = document.querySelector('#avState');
const avDetail = document.querySelector('#avDetail');
const healthSummary = document.querySelector('#healthSummary');
const healthList = document.querySelector('#healthList');
const controlMessage = document.querySelector('#controlMessage');
const endpointDetail = document.querySelector('#endpointDetail');
const iglooWebViewLink = document.querySelector('#iglooWebViewLink');
const tabletDashboardLink = document.querySelector('#tabletDashboardLink');
const studentDashboardLink = document.querySelector('#studentDashboardLink');

const refreshStatusButton = document.querySelector('#refreshStatus');
const runHealthButton = document.querySelector('#runHealth');
const startServerButton = document.querySelector('#startServer');
const stopServerButton = document.querySelector('#stopServer');

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    cache: 'no-store',
    ...options,
  });
  const payload = await response.json();
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error || `Request failed: ${response.status}`);
  }
  return payload;
}

function setText(node, value) {
  node.textContent = value;
}

function summarizeStatus(data) {
  const services = asArray(data.services);
  const tcpPorts = asArray(data.tcpPorts);
  const profiles = asArray(data.networkProfiles);
  const adapters = asArray(data.adapters);
  const danteDevices = asArray(data.danteDevices);
  const gpus = asArray(data.gpus);
  const endpointChecks = asArray(data.endpointChecks);

  if (data.urls?.iglooWebView) iglooWebViewLink.href = data.urls.iglooWebView;
  if (data.urls?.tabletDashboard) tabletDashboardLink.href = data.urls.tabletDashboard;
  if (data.urls?.studentDashboard) studentDashboardLink.href = data.urls.studentDashboard;

  const nursing = services.find((service) => service.name === 'NursingSim');
  const nursingPort = tcpPorts.find((port) => Number(port.port) === 8080);
  if (nursing?.state === 'Running' && nursingPort?.listening) {
    setText(nursingState, 'Running');
    setText(nursingDetail, `PID ${nursing.processId}; port 8080 listening`);
  } else if (nursing?.state === 'Running') {
    setText(nursingState, 'Service Only');
    setText(nursingDetail, 'Service is running but port 8080 is not listening');
  } else {
    setText(nursingState, nursing?.state || 'Unknown');
    setText(nursingDetail, 'Port 8080 is not listening');
  }

  const iglooServices = services.filter((service) => service.name !== 'NursingSim');
  const runningCount = iglooServices.filter((service) => service.state === 'Running').length;
  if (runningCount === iglooServices.length) {
    setText(iglooState, 'Healthy');
  } else {
    setText(iglooState, `${runningCount}/${iglooServices.length}`);
  }
  setText(iglooDetail, `${runningCount} of ${iglooServices.length} core/Dante services running`);

  const primaryProfile = profiles[0];
  const primaryAdapter = adapters[0];
  if (primaryProfile?.NetworkCategory === 'Private' && primaryAdapter) {
    setText(networkState, 'Private');
    setText(networkDetail, `${primaryAdapter.Name}; ${primaryAdapter.LinkSpeed}; ${primaryProfile.IPv4Connectivity}`);
  } else if (primaryProfile) {
    setText(networkState, primaryProfile.NetworkCategory || 'Unknown');
    setText(networkDetail, `${primaryProfile.InterfaceAlias}; ${primaryProfile.IPv4Connectivity}`);
  } else {
    setText(networkState, 'Unknown');
    setText(networkDetail, 'No network profile reported');
  }

  const danteOk = danteDevices.some((device) => device.Status === 'OK');
  const nvidia = gpus.filter((gpu) => /NVIDIA/i.test(gpu.Name || ''));
  setText(avState, danteOk && nvidia.length ? 'Ready' : 'Review');
  setText(avDetail, `${danteOk ? 'Dante OK' : 'Dante missing'}; ${nvidia.length} NVIDIA display entries`);

  if (endpointChecks.length) {
    endpointDetail.textContent = endpointChecks
      .map((endpoint) => `${endpoint.name}: ${endpoint.ok ? endpoint.status : 'offline'}`)
      .join(' | ');
  } else {
    endpointDetail.textContent = 'NursingSim endpoint checks unavailable';
  }
}

async function refreshStatus() {
  refreshStatusButton.disabled = true;
  try {
    const payload = await requestJson('/api/instructor/status');
    summarizeStatus(payload.data);
    controlMessage.textContent = `Status refreshed ${new Date(payload.data.timestamp).toLocaleTimeString()}.`;
  } catch (error) {
    controlMessage.textContent = error.message;
  } finally {
    refreshStatusButton.disabled = false;
  }
}

function renderHealth(checks) {
  healthList.innerHTML = '';
  const order = { FAIL: 0, WARN: 1, PASS: 2, INFO: 3 };
  checks
    .slice()
    .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || a.area.localeCompare(b.area))
    .forEach((check) => {
      const row = document.createElement('div');
      row.className = 'check';
      row.innerHTML = `
        <span class="badge ${check.status}">${check.status}</span>
        <span>${check.area}</span>
        <strong>${check.check}</strong>
        <span>${check.detail}</span>
      `;
      healthList.appendChild(row);
    });
}

async function runHealth() {
  runHealthButton.disabled = true;
  healthSummary.textContent = 'Running health check...';
  try {
    const payload = await requestJson('/api/instructor/health');
    healthSummary.textContent = payload.summary || 'Health check complete';
    renderHealth(payload.checks || []);
  } catch (error) {
    healthSummary.textContent = error.message;
  } finally {
    runHealthButton.disabled = false;
  }
}

async function serviceAction(action) {
  const isStop = action === 'stop';
  if (isStop && !confirm('Stop the Nursing Simulation server?')) {
    return;
  }
  startServerButton.disabled = true;
  stopServerButton.disabled = true;
  controlMessage.textContent = `${action === 'start' ? 'Starting' : 'Stopping'} NursingSim...`;
  try {
    const payload = await requestJson(`/api/instructor/nursing/${action}`, { method: 'POST' });
    const data = payload.data;
    controlMessage.textContent = `${data.service.name} is ${data.service.state}; port 8080 listening: ${data.port8080Listening}`;
    await refreshStatus();
  } catch (error) {
    controlMessage.textContent = error.message;
    await refreshStatus();
  } finally {
    startServerButton.disabled = false;
    stopServerButton.disabled = false;
  }
}

refreshStatusButton.addEventListener('click', refreshStatus);
runHealthButton.addEventListener('click', runHealth);
startServerButton.addEventListener('click', () => serviceAction('start'));
stopServerButton.addEventListener('click', () => serviceAction('stop'));

refreshStatus();
