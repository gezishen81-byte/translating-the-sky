$ErrorActionPreference = 'Stop'
$gameRoot = $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$source = Join-Path $gameRoot 'DesktopLauncher.cs'
$files = [regex]::Matches(([IO.File]::ReadAllText($source) -split '\[STAThread\]')[0], '"([^"\r\n]+\.(?:html|css|js|png|ogg))"') | ForEach-Object { $_.Groups[1].Value }
$output = Join-Path $gameRoot '观天译历.next.exe'
$target = Join-Path $gameRoot '观天译历.exe'
foreach ($path in @($output,$target)) {
    if ([IO.Path]::GetFullPath($path).StartsWith($gameRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -ne $true) { throw 'Output outside game directory' }
}
$arguments = @('/nologo','/target:winexe',('/out:' + $output),'/reference:System.Windows.Forms.dll')
foreach ($file in $files) {
    $asset = Join-Path $gameRoot $file
    if (-not (Test-Path -LiteralPath $asset -PathType Leaf)) { throw "Missing asset: $file" }
    $arguments += '/resource:' + $asset + ',' + $file
}
& $compiler @arguments $source
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed' }
$assembly = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($output))
foreach ($file in $files) {
    $stream = $assembly.GetManifestResourceStream($file)
    if ($null -eq $stream) { throw "Missing embedded resource: $file" }
    try { if ($stream.Length -ne (Get-Item -LiteralPath (Join-Path $gameRoot $file)).Length) { throw "Incorrect resource size: $file" } }
    finally { $stream.Dispose() }
}
Move-Item -LiteralPath $output -Destination $target -Force
Write-Output "Built app with $($files.Count) verified embedded resources."
