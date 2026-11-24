#requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('status', 'install', 'remove')][string]$Action,
    [Parameter(Mandatory)][string]$Kit
)
$ErrorActionPreference = 'Stop'
$name = 'Claude Always-On'
# Match the upstream action before modifying an existing task.
$existing = Get-ScheduledTask -TaskPath '\' | Where-Object TaskName -eq $name
$watchdog = Join-Path $Kit 'watchdog.ps1'
$installer = Join-Path $Kit 'install.ps1'
$argument = '--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File "' + $watchdog + '"'
$ours = $existing -and @($existing.Actions).Count -eq 1 -and
    $existing.Actions[0].Execute -eq 'conhost.exe' -and $existing.Actions[0].Arguments -eq $argument

if ($Action -eq 'status') {
    if (!$existing) { Write-Output 'NOT_REGISTERED'; return }
    $info = Get-ScheduledTaskInfo -InputObject $existing
    [pscustomobject]@{ Task = $name; ThisClone = [bool]$ours; State = [string]$existing.State;
        LastRunTime = $info.LastRunTime; LastTaskResult = $info.LastTaskResult } | ConvertTo-Json
    return
}
if ($existing -and !$ours) { throw 'Task name in use by another installation. Check its action.' }
if ($Action -eq 'remove') {
    if ($ours) { & $installer -Uninstall }
    return
}
if ($ours) { Write-Output 'ALREADY_REGISTERED'; return }
if (!(Test-Path -LiteralPath (Join-Path $env:USERPROFILE '.local/bin/claude.exe') -PathType Leaf)) {
    throw 'The upstream watchdog requires .local/bin/claude.exe in the user profile.'
}
& $installer
