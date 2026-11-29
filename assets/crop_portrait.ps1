# 사용법: powershell -File assets/crop_portrait.ps1 <id> <잘라낼 왼쪽 x>
# assets/raw/<id>.png (2048x1152)에서 1062x1152를 잘라 assets/portraits/<id>.jpg (472x512)로 저장한다.
param([string]$Id, [int]$Left)
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$p = New-Object System.Drawing.Imaging.EncoderParameters 1
$p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]86)
$src = [System.Drawing.Image]::FromFile("$root\raw\$Id.png")
$Left = [Math]::Max(0, [Math]::Min($Left, $src.Width - 1062))
$dst = New-Object System.Drawing.Bitmap 472, 512
$g = [System.Drawing.Graphics]::FromImage($dst)
$g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, 472, 512), (New-Object System.Drawing.Rectangle $Left, 0, 1062, 1152), 'Pixel')
$dst.Save("$root\portraits\$Id.jpg", $enc, $p)
$g.Dispose(); $dst.Dispose(); $src.Dispose()
"saved portraits\$Id.jpg (left=$Left)"
