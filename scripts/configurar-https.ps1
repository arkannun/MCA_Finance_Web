$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$dataDir = if ($env:MCA_DATA_DIR) { $env:MCA_DATA_DIR } else { Join-Path (Get-Location) 'data' }
$target = Join-Path $dataDir 'tls'
Write-Host 'MCA Finance Web - HTTPS para sua rede domestica'
Write-Host 'Feche o servidor antes de configurar. Enderecos IPv4 encontrados:'
Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {$_.IPAddress -notlike '127.*'} | Format-Table IPAddress,InterfaceAlias
$ip = Read-Host 'Digite o IPv4 privado do computador servidor (ex. 192.168.1.10)'
$parsed = $null
if (-not [Net.IPAddress]::TryParse($ip,[ref]$parsed) -or $parsed.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or $parsed.ToString() -ne $ip -or $ip -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)') { throw 'IPv4 privado invalido.' }
if (-not (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.IPAddress -eq $ip})) { throw 'O IP deve pertencer a este computador.' }
if (Test-Path $target) { if ((Read-Host 'Ja existe HTTPS. Recriar exige confiar na nova CA em todos os dispositivos. Digite RECRIAR') -ne 'RECRIAR') { exit 0 } }
$stage = Join-Path $dataDir ('tls-stage-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage -Force | Out-Null
try {
 $root = New-SelfSignedCertificate -Type Custom -Subject ('CN=MCA Finance Local CA '+(Get-Date -Format yyyyMMddHHmmss)) -KeyAlgorithm RSA -KeyLength 3072 -HashAlgorithm SHA256 -KeyUsage CertSign,CRLSign,DigitalSignature -TextExtension @('2.5.29.19={critical}{text}ca=true&pathlength=0') -KeyExportPolicy NonExportable -NotAfter (Get-Date).AddYears(5) -CertStoreLocation 'Cert:\CurrentUser\My'
 $cert = New-SelfSignedCertificate -Type Custom -Subject "CN=MCA Finance Web" -Signer $root -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 -TextExtension @("2.5.29.17={text}DNS=localhost&IPAddress=127.0.0.1&IPAddress=$ip",'2.5.29.37={text}1.3.6.1.5.5.7.3.1','2.5.29.19={text}ca=false') -KeyUsage DigitalSignature,KeyEncipherment -KeyExportPolicy Exportable -NotAfter (Get-Date).AddDays(365) -CertStoreLocation 'Cert:\CurrentUser\My'
 $pass = [Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
 Export-PfxCertificate -Cert $cert -FilePath (Join-Path $stage 'server.pfx') -Password (ConvertTo-SecureString $pass -AsPlainText -Force) -ChainOption EndEntityCertOnly | Out-Null
 Export-Certificate -Cert $root -FilePath (Join-Path $stage 'MCA_Finance_CA.cer') | Out-Null
 @{password=$pass;ip=$ip;thumbprint=$root.Thumbprint;expires=$cert.NotAfter.ToString('o')} | ConvertTo-Json | Set-Content (Join-Path $stage 'settings.json') -Encoding ASCII
 if (Test-Path $target) { Move-Item $target (Join-Path $dataDir ('tls-anterior-'+[Guid]::NewGuid().ToString('N'))) }
 Move-Item $stage $target
 Write-Host "Certificado criado. CA publica: $target\MCA_Finance_CA.cer"
 Write-Host "Confirme a impressao digital: $($root.Thumbprint)"
 Write-Host "Confie manualmente apenas nesta CA no seu computador e celular. Nunca compartilhe server.pfx ou settings.json."
 Write-Host "Execute INICIAR_REDE_HTTPS.bat e acesse https://${ip}:8787 (porta definida na instalacao)."
} finally { if (Test-Path $stage) { Remove-Item $stage -Recurse -Force } }
