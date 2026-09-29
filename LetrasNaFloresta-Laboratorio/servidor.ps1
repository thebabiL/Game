$ErrorActionPreference = 'Stop'
$gameRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'jogo'))
$rootPrefix = $gameRoot + [IO.Path]::DirectorySeparatorChar

if (-not [IO.File]::Exists((Join-Path $gameRoot 'index.html'))) {
    Write-Host 'A pasta jogo nao contem index.html. Copie a entrega completa.'
    exit 1
}

function Send-TextResponse {
    param([IO.Stream]$Stream, [int]$Status, [string]$Reason)
    $body = [Text.Encoding]::UTF8.GetBytes("$Status $Reason")
    $crlf = [Environment]::NewLine
    $header = "HTTP/1.1 $Status $Reason" + $crlf +
        "Content-Type: text/plain; charset=utf-8" + $crlf +
        "Content-Length: $($body.Length)" + $crlf +
        "Connection: close" + $crlf + $crlf
    $bytes = [Text.Encoding]::ASCII.GetBytes($header)
    $Stream.Write($bytes, 0, $bytes.Length)
    $Stream.Write($body, 0, $body.Length)
}

$listener = $null
foreach ($candidatePort in 8080..8089) {
    try {
        $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $candidatePort)
        $listener.Start()
        $port = $candidatePort
        break
    } catch [Net.Sockets.SocketException] {
        $listener = $null
    }
}

if ($null -eq $listener) {
    Write-Host 'As portas locais 8080 a 8089 estao ocupadas. Feche outro servidor e tente novamente.'
    exit 1
}

$url = "http://127.0.0.1:$port/"
Write-Host "Letras na Floresta esta executando em $url"
Write-Host 'Feche esta janela para encerrar o servidor.'
try {
    Start-Process -FilePath $url
} catch {
    Write-Host "Nao foi possivel abrir o navegador automaticamente: $($_.Exception.Message)"
    Write-Host "Abra $url"
}

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 5000
            $client.SendTimeout = 30000
            $stream = $client.GetStream()
            $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII, $false, 1024, $true)
            $request = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($request)) { continue }
            $rangeStart = $null
            $rangeEnd = $null
            do {
                $line = $reader.ReadLine()
                if ($line -match '^Range:\s*bytes=(\d+)-(\d*)') {
                    $rangeStart = [long]$Matches[1]
                    if ($Matches[2] -ne '') { $rangeEnd = [long]$Matches[2] }
                }
            } while ($null -ne $line -and $line -ne '')

            $parts = $request.Split(' ')
            if ($parts.Length -lt 2 -or $parts[1][0] -ne '/') {
                Send-TextResponse $stream 400 'Bad Request'
                continue
            }
            if ($parts[0] -ne 'GET' -and $parts[0] -ne 'HEAD') {
                Send-TextResponse $stream 405 'Method Not Allowed'
                continue
            }

            $path = [Uri]::UnescapeDataString($parts[1].Split('?')[0])
            $relative = $path.Replace('/', [IO.Path]::DirectorySeparatorChar).TrimStart([IO.Path]::DirectorySeparatorChar)
            if ($relative.Length -eq 0) { $relative = 'index.html' }
            $file = [IO.Path]::GetFullPath((Join-Path $gameRoot $relative))
            if (-not $file.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
                Send-TextResponse $stream 403 'Forbidden'
                continue
            }
            if (-not [IO.File]::Exists($file)) {
                Send-TextResponse $stream 404 'Not Found'
                continue
            }

            $mime = switch ([IO.Path]::GetExtension($file).ToLowerInvariant()) {
                '.html' { 'text/html; charset=utf-8' }
                '.js'   { 'text/javascript; charset=utf-8' }
                '.css'  { 'text/css; charset=utf-8' }
                '.glb'  { 'model/gltf-binary' }
                '.wav'  { 'audio/wav' }
                '.txt'  { 'text/plain; charset=utf-8' }
                default { 'application/octet-stream' }
            }
            $length = (Get-Item -LiteralPath $file).Length
            $start = 0L
            $end = $length - 1
            $status = '200 OK'
            $rangeResponse = ''
            if ($null -ne $rangeStart) {
                if ($rangeStart -ge $length) {
                    Send-TextResponse $stream 416 'Range Not Satisfiable'
                    continue
                }
                $start = $rangeStart
                if ($null -ne $rangeEnd) { $end = [Math]::Min($rangeEnd, $end) }
                $end = [Math]::Min($end, $start + 262143)
                $status = '206 Partial Content'
                $rangeResponse = "Content-Range: bytes $start-$end/$length" + [Environment]::NewLine
            }
            $responseLength = $end - $start + 1
            $crlf = [Environment]::NewLine
            $header = "HTTP/1.1 $status" + $crlf +
                "Content-Type: $mime" + $crlf +
                "Content-Length: $responseLength" + $crlf +
                "Accept-Ranges: bytes" + $crlf + $rangeResponse +
                "Connection: close" + $crlf + $crlf
            $bytes = [Text.Encoding]::ASCII.GetBytes($header)
            $stream.Write($bytes, 0, $bytes.Length)
            if ($parts[0] -eq 'GET') {
                $source = [IO.File]::OpenRead($file)
                try {
                    $source.Position = $start
                    $buffer = New-Object byte[] 65536
                    $remaining = $responseLength
                    while ($remaining -gt 0) {
                        $count = $source.Read($buffer, 0, [int][Math]::Min($buffer.Length, $remaining))
                        if ($count -eq 0) { break }
                        $stream.Write($buffer, 0, $count)
                        $remaining -= $count
                    }
                } finally { $source.Dispose() }
            }
        } catch {
            Write-Warning "Falha ao atender uma requisicao: $($_.Exception.Message)"
        } finally {
            if ($null -ne $reader) { $reader.Dispose() }
            $client.Close()
            $reader = $null
        }
    }
} finally {
    $listener.Stop()
}
