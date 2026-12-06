param(
  [Parameter(Mandatory = $true)][string]$InputPath,
  [Parameter(Mandatory = $true)][string]$OutputPath,
  [ValidateSet('wav', 'm4a', 'mp3')][string]$SourceFormat = 'wav',
  [ValidateSet('low', 'medium', 'high')][string]$Quality = 'low',
  [int]$Bitrate = 0,
  [int]$SampleRate = 0,
  [int]$Channels = 0
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
$asTaskProgress = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'
})[0]

function Await-WinRtResult($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}

[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime] | Out-Null

$resolvedIn = (Resolve-Path -LiteralPath $InputPath).Path
$outDir = Split-Path -Parent $OutputPath
if ($outDir -and -not (Test-Path -LiteralPath $outDir)) {
  New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}
New-Item -ItemType File -Path $OutputPath -Force | Out-Null
$resolvedOut = (Resolve-Path -LiteralPath $OutputPath).Path

# Copy to temp file with true extension so Windows Media Foundation selects the exact demuxer without ever touching the original file.
$tempIn = Join-Path ([System.IO.Path]::GetTempPath()) ("ctk_audio_" + [System.Guid]::NewGuid().ToString("N") + "." + $SourceFormat)
try {
  [System.IO.File]::Copy($resolvedIn, $tempIn, $true)
  $inFile = Await-WinRtResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($tempIn)) ([Windows.Storage.StorageFile])
  $outFile = Await-WinRtResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($resolvedOut)) ([Windows.Storage.StorageFile])

  $qEnum = switch ($Quality) {
    'high' { [Windows.Media.MediaProperties.AudioEncodingQuality]::High }
    'medium' { [Windows.Media.MediaProperties.AudioEncodingQuality]::Medium }
    default { [Windows.Media.MediaProperties.AudioEncodingQuality]::Low }
  }
  $profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3($qEnum)
  if ($Bitrate -gt 0) { $profile.Audio.Bitrate = [uint32]$Bitrate }
  if ($SampleRate -gt 0) { $profile.Audio.SampleRate = [uint32]$SampleRate }
  if ($Channels -gt 0) { $profile.Audio.ChannelCount = [uint32]$Channels }

  $tc = [Windows.Media.Transcoding.MediaTranscoder]::new()
  $prep = Await-WinRtResult ($tc.PrepareFileTranscodeAsync($inFile, $outFile, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prep.CanTranscode) {
    throw "WinRT MediaTranscoder cannot transcode $($resolvedIn): $($prep.FailureReason)"
  }
  $op = $prep.TranscodeAsync()
  $t = $asTaskProgress.MakeGenericMethod([double]).Invoke($null, @($op))
  $t.Wait(-1) | Out-Null
}
finally {
  if (Test-Path -LiteralPath $tempIn) {
    Remove-Item -LiteralPath $tempIn -Force -ErrorAction SilentlyContinue
  }
}
