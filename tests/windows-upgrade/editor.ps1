#requires -Version 7.2
# UI Automation for one test instance. No keyboard, cursor or clipboard access.
param(
    [Parameter(Mandatory)][ValidateSet('Verify','Save','Remember','Select','Install','Online','Later','Startup','Check','Error')][string]$Step,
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
    # Check the actual packet retained across the upgrade. On Pine Ridge,
    # both paired fixtures use B and only the down tube has two passes.
    $inserts=@()
    if ($Step -eq 'Check') {
        $from=[semver]($env:VD_PREVIOUS -replace '^Velodraft-','' -replace '-Windows-x64\.zip$','')
        $to=[semver]$Value
        $cross150=$from -lt [semver]'1.5.0' -and $to -ge [semver]'1.5.0'
        # 1.5.0 draws the fork arch on the frame and rider sheets, reports
        # it on the parts list and changes placement of the rider labels.
        if ($cross150) {
            $inserts+='Jump to Insert p. 3 · Frame dimensions'
        }
        # 1.2.0 added saddle width to the build specification and changed the
        # drawing order of the cut list heading. Both affect the sheet record.
        $cross120=$from -lt [semver]'1.2.0' -and $to -ge [semver]'1.2.0'
        if ($cross120 -or $cross150) {
            $inserts+='Jump to Insert p. 4 · Build specification'
        }
        if ($cross150) {
            $inserts+='Jump to Insert p. 6 · Rider position'
        }
        if ($cross120) {
            $inserts+='Jump to Insert p. 9 · Cut list'
        }
        if ($from -lt [semver]'1.1.2' -and $to -ge [semver]'1.1.2') {
            $inserts+='Jump to Insert p. 12 · Stay Slayer · Chainstays · B'
            $inserts+='Jump to Insert p. 13 · Stay Slayer · Seatstays · B'
        }
        if ($from -lt [semver]'1.1.0' -and $to -ge [semver]'1.1.0') {
            $inserts+='Jump to Insert p. 20 · Mill · Down tube'
        }
    }
    if ($inserts.Count) {
        $expected=@('Jump to Insert p. 1 · Workshop packet','Jump to Insert p. 2 · Bench checklist')+$inserts
        $null=Get-EditorControl $expected[-1] 30
        $isButton=[System.Windows.Automation.PropertyCondition]::new(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Button)
        $buttons=$root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$isButton)
        $changed=@($buttons | ForEach-Object {$_.Current.Name} | Where-Object {$_.StartsWith('Jump to Insert p.')})
        Write-Output ($changed -join '|')
        if (($changed -join '|') -ne ($expected -join '|')) {throw "Unexpected replacement sheets for $from to $to. Found $changed. Expected $expected."}
        Write-Output "Verified $($changed.Count) replacement sheets for $from to $to."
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
if ($Step -in 'Later','Startup') {
    $from=[semver]($env:VD_PREVIOUS -replace '^Velodraft-','' -replace '-Windows-x64\.zip$','')
    $null=Get-EditorControl "What’s new in $Value" 70
    if ($from -ge [semver]'1.1.2') {$null=Get-EditorControl 'Velodraft update available'}
    $null=Get-EditorControl 'Download & verify'
    $null=Get-EditorControl 'Later'
    if ($Step -eq 'Later') {
        Invoke-EditorButton 'Later'
        Start-Sleep -Milliseconds 1250
        $button=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,'Later')
        if ($root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$button)) {throw 'Later did not dismiss the offer.'}
    } else {
        Invoke-EditorButton 'Download & verify'
        Invoke-EditorButton 'Install & restart' 150
    }
    return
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
