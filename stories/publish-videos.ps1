[CmdletBinding()]
param(
    [string]$SourceDirectory = 'D:\workflow\Graphics\Snowball-Prototype\videos',
    [string]$TargetBranch = 'main'
)
$ErrorActionPreference = 'Stop'
# Work in a fresh checkout so other local changes are never included in the publication.
foreach ($tool in @('git','ffmpeg','ffprobe')) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is required on PATH." }
}
function Invoke-Checked {
    param([string]$Tool, [string[]]$Arguments)
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Tool failed with code $LASTEXITCODE" }
}
$checkout = Join-Path ([IO.Path]::GetTempPath()) ('lyceum226-stories-' + [Guid]::NewGuid().ToString('N'))
Invoke-Checked git @('clone','--quiet','--depth','1','--branch',$TargetBranch,'https://github.com/expertice/grani-6sv.git',$checkout)
$media = Join-Path $checkout 'stories/media'
[void][IO.Directory]::CreateDirectory($media)
$catalogText = [IO.File]::ReadAllText((Join-Path $checkout 'stories/catalog.js'))
$json = $catalogText.Substring($catalogText.IndexOf('=') + 1).Trim().TrimEnd(';')
$previous = @((ConvertFrom-Json -InputObject $json))
$ids = @(foreach ($story in $previous) {
    if ($story.src -notmatch '^media/([0-9]+)\.mp4$') { throw "Invalid movie path: $($story.src)" }
    $Matches[1]
})
if (-not $ids.Count -or (@($ids | Select-Object -Unique).Count -ne $previous.Count)) { throw 'Empty catalog or duplicate movies.' }
$inputs = @(foreach ($id in $ids) {
    $source = Join-Path $SourceDirectory ($id + '.mp4')
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Missing source: $source" }
    (Resolve-Path -LiteralPath $source).Path
})
$entries = @()
for ($i = 0; $i -lt $inputs.Count; $i++) {
    $id = $ids[$i]
    $source = $inputs[$i]
    if ($previous[$i].src -eq "media/$id.mp4" -and (Test-Path -LiteralPath (Join-Path $media ($id+'.mp4'))) -and (Test-Path -LiteralPath (Join-Path $media ($id+'.jpg')))) {
        $entries += $previous[$i]
        continue
    }
    $movie = Join-Path $media ($id + '.mp4')
    $poster = Join-Path $media ($id + '.jpg')
    $timeRaw = & ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 $source
    if ($LASTEXITCODE -ne 0) { throw "Cannot inspect $source" }
    $duration = [double]::Parse($timeRaw.Trim(), [Globalization.CultureInfo]::InvariantCulture)
    if ($duration -le 0) { throw "Invalid movie duration: $source" }
    $maxRate = [int][Math]::Min(2500, [Math]::Floor(87000000.0 * 8 / $duration / 1000 - 120))
    if ($maxRate -lt 100) { throw "Movie too long for a single GitHub-hosted file: $source" }
    $filter = "scale=w='if(gte(iw,ih),min(1280,iw),min(720,iw))':h='if(gte(iw,ih),min(720,ih),min(1280,ih))':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1"
    Invoke-Checked ffmpeg @('-hide_banner','-loglevel','error','-y','-i',$source,'-map','0:v:0','-map','0:a:0?','-map_metadata','-1','-map_chapters','-1','-vf',$filter,'-c:v','libx264','-preset','medium','-crf','24','-maxrate',($maxRate.ToString()+'k'),'-bufsize',((2*$maxRate).ToString()+'k'),'-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-ac','2','-movflags','+faststart',$movie)
    if ((Get-Item -LiteralPath $movie).Length -gt 99MB) { throw "Output exceeds GitHub's file limit: $movie" }
    $at = [Math]::Min(4, $duration * 0.21).ToString('0.###', [Globalization.CultureInfo]::InvariantCulture)
    Invoke-Checked ffmpeg @('-hide_banner','-loglevel','error','-y','-ss',$at,'-i',$movie,'-frames:v','1','-vf','scale=640:640:force_original_aspect_ratio=decrease','-q:v','4',$poster)
    if (-not (Test-Path -LiteralPath $poster -PathType Leaf)) { throw "Could not extract the poster for $source" }
    if (-not $previous[$i].poster) { $previous[$i].poster = "media/$id.jpg" }
    $previous[$i].src = "media/$id.mp4"
    $entries += $previous[$i]
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
$catalog = 'window.schoolStories = ' + (ConvertTo-Json -InputObject $entries -Depth 3) + ';'
[IO.File]::WriteAllText((Join-Path $checkout 'stories/catalog.js'), $catalog, $utf8)
Invoke-Checked git @('-C',$checkout,'add','--','stories/media','stories/catalog.js')
& git -C $checkout diff --cached --quiet
if ($LASTEXITCODE -eq 0) { Write-Output 'The published movies already match.'; return }
if ($LASTEXITCODE -ne 1) { throw 'Cannot inspect staged changes.' }
Invoke-Checked git @('-C',$checkout,'commit','-m','Publish five optimized class stories and their actual video stills')
Invoke-Checked git @('-C',$checkout,'push','origin',('HEAD:refs/heads/'+$TargetBranch))
Write-Output 'Published. https://expertice.github.io/grani-6sv/stories/'
