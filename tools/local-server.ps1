# Shows the pages of this folder at http://localhost:8765, only on this computer, so that they can talk to a local AI (Ollama).
# It reads .html files and changes nothing. Close the window to stop it.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$docs = Join-Path $here '..\docs'
if (Test-Path (Join-Path $docs 'index.html')) { $here = (Resolve-Path $docs).Path }
$first = Get-ChildItem -LiteralPath $here -Filter *.html | Where-Object { $_.Name -eq 'index.html' -or $_.Name -like '*Rust*' } | Select-Object -First 1
if (-not $first) { Write-Host '同じフォルダにページ(.html)が見つかりません。'; Read-Host 'Enterで閉じます'; exit 1 }
$port = 8765
$server = New-Object System.Net.HttpListener
while ($true) {
    $server.Prefixes.Clear(); $server.Prefixes.Add("http://localhost:$port/")
    try { $server.Start(); break } catch { $port++; $server = New-Object System.Net.HttpListener; if ($port -gt 8785) { throw } }
}
$address = "http://localhost:$port/" + [Uri]::EscapeDataString($first.Name)
Write-Host "ページを開きます: $address"
Write-Host 'AIと会話している間は、この窓を開いたままにしてください。閉じると終わります。'
if ($args -notcontains '-NoBrowser') { Start-Process $address }
while ($server.IsListening) {
    $c = $server.GetContext()
    try {
        $name = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
        if ($name -eq '') { $name = $first.Name }
        # only .html files that lie in this folder or one folder below
        $file = Get-ChildItem -LiteralPath $here -Filter *.html -Recurse -Depth 1 | Where-Object { $_.FullName.Substring($here.Length + 1).Replace('\', '/') -eq $name } | Select-Object -First 1
        if ($file) {
            $b = [IO.File]::ReadAllBytes($file.FullName)
            $c.Response.ContentType = 'text/html; charset=utf-8'
            $c.Response.ContentLength64 = $b.Length
            $c.Response.OutputStream.Write($b, 0, $b.Length)
        } else { $c.Response.StatusCode = 404 }
    } catch { } finally { $c.Response.Close() }
}
