#requires -Version 7.2
# Release maintainer only. The public key goes in source control. Key
# operations stay in the current Windows user's CNG key storage provider.
[CmdletBinding(DefaultParameterSetName="Sign")]
param(
 [Parameter(Mandatory,ParameterSetName="Init")][switch]$Initialize,
 [Parameter(Mandatory,ParameterSetName="Sign")][string]$InputFile,
 [Parameter(Mandatory,ParameterSetName="Sign")][string]$SignatureFile
)
Set-StrictMode -Version Latest
$ErrorActionPreference="Stop"
if (!$IsWindows) {throw "The release key is stored in Windows CNG."}
$name = "Velodraft.Update.P256.v1"
$pin = Join-Path $PSScriptRoot "update-public-key.txt"
$provider = [System.Security.Cryptography.CngProvider]::MicrosoftSoftwareKeyStorageProvider
if ($Initialize -and (Test-Path -LiteralPath $pin)) {throw "Refusing to replace a pinned public key."}
if ([System.Security.Cryptography.CngKey]::Exists($name,$provider)) {
    $key=[System.Security.Cryptography.CngKey]::Open($name,$provider)
} elseif ($Initialize) {
    $p=[System.Security.Cryptography.CngKeyCreationParameters]::new()
    $p.Provider=$provider
    $p.KeyUsage=[System.Security.Cryptography.CngKeyUsages]::Signing
    # Allow encrypted migration. Do not allow plaintext private key export.
    $p.ExportPolicy=[System.Security.Cryptography.CngExportPolicies]::AllowExport
    $key=[System.Security.Cryptography.CngKey]::Create([System.Security.Cryptography.CngAlgorithm]::ECDsaP256,$name,$p)
} else {throw "Release signing key not installed for this user."}
try {
    $signer=[System.Security.Cryptography.ECDsaCng]::new($key)
    $point=$signer.ExportParameters($false).Q
    $public=[Convert]::ToBase64String([byte[]](@(4)+$point.X+$point.Y))
    if ($Initialize) {
       $target=[System.IO.File]::Open($pin,[System.IO.FileMode]::CreateNew)
       try { $target.Write([System.Text.Encoding]::ASCII.GetBytes($public+[char]10)) } finally { $target.Dispose() }
       Write-Output "Pinned the public verification key. Keep the release key in CNG."
    } else {
       if ($public -cne [System.IO.File]::ReadAllText($pin).Trim()) {throw "Wrong release key for this build."}
       $stream=[System.IO.File]::OpenRead((Resolve-Path -LiteralPath $InputFile).Path)
       $format=[System.Security.Cryptography.DSASignatureFormat]::IeeeP1363FixedFieldConcatenation
       $hash=[System.Security.Cryptography.HashAlgorithmName]::SHA256
       try {
           $signature=$signer.SignData($stream,$hash,$format)
           $stream.Position=0
           if ($signature.Length -ne 64 -or !$signer.VerifyData($stream,$signature,$hash,$format)) {throw "Signature verification failed."}
       } finally { $stream.Dispose() }
       $target=[System.IO.File]::Open($SignatureFile,[System.IO.FileMode]::CreateNew)
       try { $target.Write($signature) } finally { $target.Dispose() }
    }
} finally {
    if (Get-Variable -Name signer -ErrorAction SilentlyContinue) { $signer.Dispose() }
    $key.Dispose()
}
