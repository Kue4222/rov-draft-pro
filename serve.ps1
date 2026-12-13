param([int]$Port = 8787)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$listener.Start()

$lanIps = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.InterfaceAlias -notmatch 'Loopback' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object -ExpandProperty IPAddress

Write-Host "RoV Draft Pro running at http://localhost:$Port/"
foreach ($ip in $lanIps) {
  Write-Host "LAN access: http://${ip}:$Port/"
}

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.ico'  = 'image/x-icon'
  '.bat'  = 'text/plain; charset=utf-8'
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $reqLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($reqLine)) { continue }
      while ($true) {
        $hdr = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($hdr)) { break }
      }
      $parts = $reqLine.Split(' ')
      $rawPath = if ($parts.Length -ge 2) { $parts[1] } else { '/' }
      $reqPath = ($rawPath -split '\?')[0].TrimStart('/')
      if ([string]::IsNullOrEmpty($reqPath)) { $reqPath = 'index.html' }
      $reqPath = [System.Uri]::UnescapeDataString($reqPath)
      $filePath = [System.IO.Path]::GetFullPath((Join-Path $root ($reqPath -replace '/', '\')))

      if ($filePath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $filePath) -and -not (Get-Item $filePath).PSIsContainer) {
        $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
        $ct = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $header = "HTTP/1.1 200 OK`r`nContent-Type: $ct`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n"
        $hBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
        $stream.Write($hBytes, 0, $hBytes.Length)
        $stream.Write($bytes, 0, $bytes.Length)
      } else {
        $body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        $header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
        $hBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
        $stream.Write($hBytes, 0, $hBytes.Length)
        $stream.Write($body, 0, $body.Length)
      }
      $stream.Flush()
    } catch {
      # Ignore transient client disconnects
    } finally {
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
