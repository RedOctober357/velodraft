#requires -Version 7.2
# UI Automation for one test instance. No keyboard, cursor or clipboard access.
param(
    [Parameter(Mandatory)][ValidateSet('Verify','Save','Remember','Select','Install','Online','Check','Error')][string]$Step,
    [long]$Window,
    [string]$Value
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)

if ($Step -eq 'Verify') {
    # Authenticate the executable we are about to launch, even for a local test.
    $pin=Join-Path $PSScriptRoot '../../packaging/update-public-key.txt'
    $point=[Convert]::FromBase64String([IO.File]::ReadAllText($pin))
    if ($point.Length -ne 65 -or $point[0] -ne 4) {throw 'Unexpected update key'}
    $q=[Security.Cryptography.ECPoint]::new()
    $q.X=[byte[]]$point[1..32]
    $q.Y=[byte[]]$point[33..64]
    $parameters=[Security.Cryptography.ECParameters]::new()
    $parameters.Curve=[Security.Cryptography.ECCurve+NamedCurves]::nistP256
    $parameters.Q=$q
    $verifier=[Security.Cryptography.ECDsa]::Create($parameters)
    try {
        $stream=[IO.File]::OpenRead($Value)
        try {
            $signature=[IO.File]::ReadAllBytes("$Value.sig")
            $hash=[Security.Cryptography.HashAlgorithmName]::SHA256
            $format=[Security.Cryptography.DSASignatureFormat]::IeeeP1363FixedFieldConcatenation
            if (!$verifier.VerifyData($stream,$signature,$hash,$format)) {throw 'ZIP signature mismatch'}
        } finally { $stream.Dispose() }
    } finally { $verifier.Dispose() }
    return
}

if (!$Window -or !$env:VELODRAFT_DATA_DIR -or $env:VD_UPGRADE_DESKTOP -notmatch '^VelodraftQA[0-9a-f]{32}$') {
    throw 'This UI test requires an isolated desktop and profile'
}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$root=[System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$Window)
if (!$root.Current.Name.Contains('Velodraft')) {throw 'Unexpected editor window'}

function Get-EditorControl([string]$Name,[int]$Seconds=15) {
    $deadline=[datetime]::UtcNow.AddSeconds($Seconds)
    $condition=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,$Name)
    do {
        $control=$root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$condition)
        if ($control -and $control.Current.IsEnabled) {return $control}
        Start-Sleep -Milliseconds 160
    } while ([datetime]::UtcNow -lt $deadline)
    throw "Timed out waiting for '$Name' in the test editor"
}
function Invoke-EditorButton([string]$Name,[int]$Seconds=15) {
    $control=Get-EditorControl $Name $Seconds
    $action=$null
    if ($control.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$action)) {
        $action.Invoke()
    } elseif ($control.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern,[ref]$action)) {
        $action.Expand()
    } else {throw "Cannot press '$Name'"}
    Write-Output "Pressed $Name"
    Start-Sleep -Milliseconds 380
}

if ($Step -eq 'Error') {
    $null=Get-EditorControl 'Update paused' 4
    Write-Output 'The previous editor reported Update paused'
    return
}
if ($Step -eq 'Save') {
    Invoke-EditorButton 'Print packet'
    Invoke-EditorButton 'Save PDF' 50
    return
}
if ($Step -eq 'Remember' -or $Step -eq 'Check') {
    if ($Step -eq 'Check') {Invoke-EditorButton 'Print packet'}
    Invoke-EditorButton 'Reprint changes' 50
    Invoke-EditorButton 'On this PC'
    $memory=(Get-EditorControl 'Remember saved packets').GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
    if ($Step -eq 'Check' -and $Value -eq '1.1.0') {
        # On the Pine Ridge test bike only the down tube has two passes at one end.
        # Its A1/A2 labels require a new page plus the packet cover and checklist.
        $null=Get-EditorControl 'Jump to Insert p. 20 · Mill · Down tube' 30
        $isButton=[System.Windows.Automation.PropertyCondition]::new(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Button)
        $buttons=$root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$isButton)
        $changed=@($buttons | ForEach-Object {$_.Current.Name} | Where-Object {$_.StartsWith('Jump to Insert p.')})
        $expected=@('Jump to Insert p. 1 · Workshop packet','Jump to Insert p. 2 · Bench checklist','Jump to Insert p. 20 · Mill · Down tube')
        if (($changed -join '|') -ne ($expected -join '|')) {throw "Unexpected 1.1.0 replacement sheets $changed"}
        Write-Output 'Only the cover, checklist and two-pass mill sheet need replacement.'
    } else {
        $null=Get-EditorControl 'No sheets changed' 30
    }
    if ($Step -eq 'Remember') {
        if ($memory.Current.ToggleState -ne 'On') {throw 'Unexpected initial preference'}
        $memory.Toggle()
        Start-Sleep -Milliseconds 500
    }
    if ($memory.Current.ToggleState -ne 'Off') {throw 'Lost the saved packet preference'}
    Invoke-EditorButton 'Back to packet'
    Invoke-EditorButton 'Close'
    if ($Step -eq 'Remember') {return}
}
if ($Step -ne 'Install') {
    Invoke-EditorButton 'Settings'
    Invoke-EditorButton 'App updates'
}
switch ($Step) {
    'Select' {Invoke-EditorButton 'Install from ZIP…'}
    'Install' {
        $null=Get-EditorControl $Value 145
        Invoke-EditorButton 'Install & restart' 145
    }
    'Online' {
        Invoke-EditorButton 'Check for updates'
        $null=Get-EditorControl $Value 70
        Invoke-EditorButton 'Download & verify' 70
        Invoke-EditorButton 'Install & restart' 150
    }
    'Check' {
        $null=Get-EditorControl $Value
        $null=Get-EditorControl 'Check for updates'
        Invoke-EditorButton 'Close'
        Write-Output "Installed $Value. Packet reference and preference retained."
    }
}
