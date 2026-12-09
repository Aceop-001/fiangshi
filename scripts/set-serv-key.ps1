# Asks for the SERV API key with hidden input and writes it into .env (SERV_REASONING_API_KEY=...).
# The key is never printed and never leaves this machine.
$envPath = Join-Path $PSScriptRoot "..\.env"
$secure = Read-Host "Paste your SERV API key (input hidden), then press Enter" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
if (-not $key) { Write-Host "No key entered. Nothing changed."; exit 1 }
$lines = Get-Content -LiteralPath $envPath
$found = $false
$out = foreach ($l in $lines) { if ($l -match '^SERV_REASONING_API_KEY=') { $found = $true; "SERV_REASONING_API_KEY=$key" } else { $l } }
if (-not $found) { $out += "SERV_REASONING_API_KEY=$key" }
Set-Content -LiteralPath $envPath -Value $out -Encoding utf8
Write-Host ("Saved: SERV_REASONING_API_KEY set in .env (" + $key.Length + " characters). You can close this tab.")
