[CmdletBinding()]
param(
  [string] $Root = 'D:\NursingSim',
  [string] $ServerIp = '',
  [switch] $AllowMissingNssm
)

$ErrorActionPreference = 'Stop'

$failures = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]

function Write-Check {
  param(
    [string] $Level,
    [string] $Name,
    [string] $Detail
  )

  Write-Host ("[{0}] {1} - {2}" -f $Level, $Name, $Detail)
}

function Add-Failure {
  param([string] $Name, [string] $Detail)
  $failures.Add("$Name - $Detail") | Out-Null
  Write-Check 'FAIL' $Name $Detail
}

function Add-Warning {
  param([string] $Name, [string] $Detail)
  $warnings.Add("$Name - $Detail") | Out-Null
  Write-Check 'WARN' $Name $Detail
}

function Add-Pass {
  param([string] $Name, [string] $Detail)
  Write-Check 'PASS' $Name $Detail
}

function Test-RequiredFile {
  param([string] $RelativePath)
  $path = Join-Path $Root $RelativePath
  if (Test-Path -LiteralPath $path -PathType Leaf) {
    Add-Pass $RelativePath 'file present'
  } else {
    Add-Failure $RelativePath 'required file missing'
  }
}

function Test-RequiredDirectory {
  param([string] $RelativePath)
  $path = Join-Path $Root $RelativePath
  if (Test-Path -LiteralPath $path -PathType Container) {
    Add-Pass $RelativePath 'folder present'
  } else {
    Add-Failure $RelativePath 'required folder missing'
  }
}

Write-Host "NursingSim package validation"
Write-Host "Root: $Root"
Write-Host ''

if (-not (Test-Path -LiteralPath $Root -PathType Container)) {
  Add-Failure 'Root' 'install root does not exist'
  Write-Host ''
  Write-Host 'Validation failed before deeper checks.'
  exit 1
}

$requiredDirectories = @(
  'app',
  'app\video\web',
  'tablet',
  'tablet\images',
  'scenario',
  'images',
  'video\web',
  'deploy',
  'docs',
  'tools'
)

$requiredFiles = @(
  'DEPLOY.md',
  'CONTEXT.md',
  'SERVER_TEST_README.txt',
  'instructor-dashboard.cmd',
  'app\server.mjs',
  'app\index.html',
  'app\start-server.cmd',
  'app\vendor\three.module.js',
  'tablet\index.html',
  'tablet\app.js',
  'tablet\data.js',
  'tablet\scenario.js',
  'scenario\nursing-prioritization.js',
  'deploy\setup.ps1',
  'deploy\assets.manifest.json',
  'video\web\Room_Static_30s_high.mp4'
)

foreach ($dir in $requiredDirectories) {
  Test-RequiredDirectory $dir
}

foreach ($file in $requiredFiles) {
  Test-RequiredFile $file
}

$nssmPath = Join-Path $Root 'deploy\nssm.exe'
$nssmOnPath = Get-Command nssm -ErrorAction SilentlyContinue
if (Test-Path -LiteralPath $nssmPath -PathType Leaf) {
  Add-Pass 'deploy\nssm.exe' 'bundled NSSM present'
} elseif ($AllowMissingNssm -and $nssmOnPath) {
  Add-Warning 'deploy\nssm.exe' "missing from deploy, but NSSM is on PATH at $($nssmOnPath.Source)"
} elseif ($AllowMissingNssm) {
  Add-Warning 'deploy\nssm.exe' 'missing from deploy; service install will fail until NSSM is added'
} elseif ($nssmOnPath) {
  Add-Warning 'deploy\nssm.exe' "missing from deploy, but setup.ps1 can use NSSM on PATH at $($nssmOnPath.Source)"
} else {
  Add-Failure 'deploy\nssm.exe' 'missing; add NSSM before service install'
}

$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  $nodeVersion = & $node.Source --version
  Add-Pass 'Node.js' "$nodeVersion at $($node.Source)"
} else {
  Add-Failure 'Node.js' 'node.exe not found on PATH'
}

$manifestPath = Join-Path $Root 'deploy\assets.manifest.json'
if (Test-Path -LiteralPath $manifestPath -PathType Leaf) {
  try {
    $manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
    $assetCount = 0
    foreach ($prop in $manifest.assets.PSObject.Properties) {
      $assetCount += 1
      $assetPath = Join-Path $Root $prop.Name
      if (-not (Test-Path -LiteralPath $assetPath -PathType Leaf)) {
        Add-Failure $prop.Name 'manifest asset missing'
        continue
      }

      $actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $assetPath).Hash
      $expectedHash = $prop.Value.sha256.ToUpperInvariant()
      if ($actualHash -ne $expectedHash) {
        Add-Failure $prop.Name 'manifest hash mismatch'
        continue
      }

      Add-Pass $prop.Name 'manifest hash verified'
    }
    Add-Pass 'Manifest' "$assetCount asset entries checked"
  } catch {
    Add-Failure 'Manifest' "could not validate assets: $($_.Exception.Message)"
  }
}

$allFiles = Get-ChildItem -LiteralPath $Root -Recurse -File -ErrorAction SilentlyContinue

$movFiles = @($allFiles | Where-Object { $_.Extension -ieq '.mov' })
if ($movFiles.Count -eq 0) {
  Add-Pass 'Source MOV files' 'none found'
} else {
  Add-Failure 'Source MOV files' "$($movFiles.Count) .mov file(s) found"
}

$nodeModules = Get-ChildItem -LiteralPath $Root -Recurse -Directory -Filter node_modules -ErrorAction SilentlyContinue
if (($nodeModules | Measure-Object).Count -eq 0) {
  Add-Pass 'node_modules' 'not packaged'
} else {
  Add-Failure 'node_modules' 'folder should not be included in the server package'
}

$videoRoot = Join-Path $Root 'video'
$webRoot = Join-Path $videoRoot 'web'
if ((Test-Path -LiteralPath $videoRoot -PathType Container) -and (Test-Path -LiteralPath $webRoot -PathType Container)) {
  $resolvedWeb = (Resolve-Path -LiteralPath $webRoot).Path.TrimEnd('\') + '\'
  $badVideoFiles = @(
    Get-ChildItem -LiteralPath $videoRoot -Recurse -File -ErrorAction SilentlyContinue |
      Where-Object { -not $_.FullName.StartsWith($resolvedWeb, [System.StringComparison]::OrdinalIgnoreCase) }
  )

  if ($badVideoFiles.Count -eq 0) {
    Add-Pass 'video folder' 'only video\web runtime media found'
  } else {
    Add-Failure 'video folder' "$($badVideoFiles.Count) source video file(s) found outside video\web"
  }
}

if ($ServerIp) {
  Write-Host ''
  Write-Host 'Review URLs'
  Write-Host "Diagnostics: http://${ServerIp}:8080/diagnostics"
  Write-Host "ICE WebView:  http://${ServerIp}:8080/app/index.html?igloo=1"
  Write-Host "ICE debug:    http://${ServerIp}:8080/app/index.html?igloo=1&debug=1"
  Write-Host "Tablet:       http://${ServerIp}:8080/tablet/"
}

Write-Host ''
Write-Host ("Summary: {0} failure(s), {1} warning(s)" -f $failures.Count, $warnings.Count)

if ($failures.Count -gt 0) {
  exit 1
}

exit 0
