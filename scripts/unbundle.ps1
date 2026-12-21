param(
  [Parameter(Mandatory=$true)][string]$SourceHtml,
  [Parameter(Mandatory=$true)][string]$OutDir
)
$ErrorActionPreference = 'Stop'
$utf8 = [Text.UTF8Encoding]::new($false)
function Write-Text($rel, $text) {
  $f = Join-Path $OutDir ($rel -replace '/', '\')
  New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null
  [IO.File]::WriteAllText($f, $text, $utf8)
}
function Write-Bytes($rel, $b64) {
  $f = Join-Path $OutDir ($rel -replace '/', '\')
  New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null
  $bytes = [Convert]::FromBase64String($b64.Trim())
  [IO.File]::WriteAllBytes($f, $bytes)
  "  {0,-45} {1,12:N0}" -f $rel, $bytes.Length
}

$c = [IO.File]::ReadAllText($SourceHtml, [Text.Encoding]::UTF8)

# 1. Bundled source files (css/js/data)
$inl = [regex]::Match($c, '<script id="ar-inline" type="application/json">([\s\S]*?)</script>\r?\n?')
if (-not $inl.Success) { throw 'ar-inline not found' }
$files = $inl.Groups[1].Value | ConvertFrom-Json
foreach ($p in $files.PSObject.Properties) { Write-Text $p.Name $p.Value }
"source files: $(@($files.PSObject.Properties).Count)"

# 2. Binary payloads
$mediaSrcs = [regex]::Matches($files.'data/media.js', "src:'(content/media/[^']+)'") | % { $_.Groups[1].Value }
$mediaMap = @{}; foreach ($s in $mediaSrcs) { $mediaMap['m-' + ($s -replace '[^\w]', '_')] = $s }
$payRe = [regex]'<script type="text/plain" id="([^"]+)">([^<]*)</script>\r?\n?'
foreach ($m in $payRe.Matches($c)) {
  $id = $m.Groups[1].Value
  if ($id -match '^pdf-kit-(\d+)$') { Write-Bytes "content/kits/$($Matches[1]).pdf" $m.Groups[2].Value }
  elseif ($id -match '^pk-kit-(\d+)$') { Write-Bytes "content/kits/$($Matches[1]).pages" $m.Groups[2].Value }
  elseif ($mediaMap.ContainsKey($id)) { Write-Bytes $mediaMap[$id] $m.Groups[2].Value }
  else { throw "unmapped payload: $id" }
}

# 3. Slim index.html
$h = $c.Remove($inl.Index, $inl.Length)
$h = $h.Replace('<script>window.AR_INLINE=JSON.parse(document.getElementById("ar-inline").textContent);</script>' + "`n", '')
$h = $payRe.Replace($h, '')
$emb = [regex]::Match($h, ';\(function\(\)\{var AR=window\.AR;\s*function dec\(k\)[\s\S]*?\}\)\(\);')
if (-not $emb.Success) { throw 'embedded IIFE not found' }
$shim = ';(function(){var AR=window.AR;/* hosted mode: files are served next to index.html */AR.mediaUrl=function(src){return src;};AR.pdfBlobUrl=function(k){return k.pdf;};})();'
$h = $h.Remove($emb.Index, $emb.Length).Insert($emb.Index, $shim)
if ($h -match 'AR_INLINE\s*=') { throw 'AR_INLINE still assigned' }
Write-Text 'index.html' $h
"index.html: {0:N0} chars" -f $h.Length

# 4. Reader: load the pdf.js worker and the PDF from the server when not embedded
$rp = Join-Path $OutDir 'assets\js\reader.js'
$r = [IO.File]::ReadAllText($rp, $utf8)
$old1 = "lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([window.AR_INLINE['assets/js/vendor/pdf.worker.min.js']], { type: 'text/javascript' }));"
$new1 = "lib.GlobalWorkerOptions.workerSrc = (window.AR_INLINE && window.AR_INLINE['assets/js/vendor/pdf.worker.min.js']) ? URL.createObjectURL(new Blob([window.AR_INLINE['assets/js/vendor/pdf.worker.min.js']], { type: 'text/javascript' })) : AR.url('assets/js/vendor/pdf.worker.min.js');"
$old2 = "var task = lib.getDocument({ data: AR.pdfBytes(k) });"
$new2 = "var task = lib.getDocument(AR.pdfBytes ? { data: AR.pdfBytes(k) } : { url: AR.url(k.pdf) });"
if (-not $r.Contains($old1) -or -not $r.Contains($old2)) { throw 'reader.js patch targets not found' }
$r = $r.Replace($old1, $new1).Replace($old2, $new2)
[IO.File]::WriteAllText($rp, $r, $utf8)
'patched reader.js'

# 5. Verify PDFs against sha256 in data/kits.js
$bad = 0
foreach ($m in [regex]::Matches($files.'data/kits.js', '"pdf":\s*"([^"]+)"[\s\S]*?"sha256":\s*"([0-9a-f]+)"')) {
  $got = (Get-FileHash (Join-Path $OutDir ($m.Groups[1].Value -replace '/', '\')) -Algorithm SHA256).Hash.ToLower()
  if ($got -ne $m.Groups[2].Value) { $bad++; "SHA MISMATCH $($m.Groups[1].Value)" }
}
"sha256 mismatches: $bad"
