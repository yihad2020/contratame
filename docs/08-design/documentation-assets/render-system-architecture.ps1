Add-Type -AssemblyName System.Drawing

$outputPath = Join-Path $PSScriptRoot 'arquitectura-sistema-contratame.png'
$width = 1800
$height = 1050
$bitmap = New-Object System.Drawing.Bitmap($width, $height)
$bitmap.SetResolution(160, 160)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

$navy = [System.Drawing.ColorTranslator]::FromHtml('#0B3C7B')
$blue = [System.Drawing.ColorTranslator]::FromHtml('#0A71C8')
$green = [System.Drawing.ColorTranslator]::FromHtml('#12B834')
$ink = [System.Drawing.ColorTranslator]::FromHtml('#17233A')
$muted = [System.Drawing.ColorTranslator]::FromHtml('#586579')
$line = [System.Drawing.ColorTranslator]::FromHtml('#B8C2D1')
$lightBlue = [System.Drawing.ColorTranslator]::FromHtml('#EAF3FC')
$lightGreen = [System.Drawing.ColorTranslator]::FromHtml('#EAF8EE')
$lightGray = [System.Drawing.ColorTranslator]::FromHtml('#F5F7FA')
$white = [System.Drawing.Color]::White

$graphics.Clear($white)

function New-Font([float]$size, [System.Drawing.FontStyle]$style = [System.Drawing.FontStyle]::Regular) {
  New-Object System.Drawing.Font('Arial', $size, $style, [System.Drawing.GraphicsUnit]::Pixel)
}

function Draw-RoundedRectangle($g, $pen, $brush, [float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  if ($brush) { $g.FillPath($brush, $path) }
  if ($pen) { $g.DrawPath($pen, $path) }
  $path.Dispose()
}

function Draw-CenteredText($g, [string]$text, $font, $brush, [float]$x, [float]$y, [float]$w, [float]$h) {
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $format.LineAlignment = [System.Drawing.StringAlignment]::Center
  $format.Trimming = [System.Drawing.StringTrimming]::EllipsisWord
  $format.FormatFlags = [System.Drawing.StringFormatFlags]::LineLimit
  $g.DrawString($text, $font, $brush, (New-Object System.Drawing.RectangleF($x, $y, $w, $h)), $format)
  $format.Dispose()
}

function Draw-Arrow($g, [float]$x1, [float]$y1, [float]$x2, [float]$y2, $color) {
  $pen = New-Object System.Drawing.Pen($color, 4)
  $cap = New-Object System.Drawing.Drawing2D.AdjustableArrowCap(7, 8, $true)
  $pen.CustomEndCap = $cap
  $g.DrawLine($pen, $x1, $y1, $x2, $y2)
  $pen.Dispose()
  $cap.Dispose()
}

$titleFont = New-Font 42 ([System.Drawing.FontStyle]::Bold)
$subtitleFont = New-Font 23
$sectionFont = New-Font 22 ([System.Drawing.FontStyle]::Bold)
$boxTitleFont = New-Font 25 ([System.Drawing.FontStyle]::Bold)
$bodyFont = New-Font 20
$smallFont = New-Font 18
$titleBrush = New-Object System.Drawing.SolidBrush($navy)
$inkBrush = New-Object System.Drawing.SolidBrush($ink)
$mutedBrush = New-Object System.Drawing.SolidBrush($muted)
$blueBrush = New-Object System.Drawing.SolidBrush($lightBlue)
$greenBrush = New-Object System.Drawing.SolidBrush($lightGreen)
$grayBrush = New-Object System.Drawing.SolidBrush($lightGray)
$whiteBrush = New-Object System.Drawing.SolidBrush($white)
$bluePen = New-Object System.Drawing.Pen($blue, 3)
$greenPen = New-Object System.Drawing.Pen($green, 3)
$grayPen = New-Object System.Drawing.Pen($line, 2)

Draw-CenteredText $graphics 'Arquitectura lógica del sistema Contrátame!' $titleFont $titleBrush 80 35 1640 58
Draw-CenteredText $graphics 'Monolito modular con servicios administrados en Supabase' $subtitleFont $mutedBrush 80 95 1640 44

Draw-CenteredText $graphics 'CAPA DE PRESENTACIÓN' $sectionFont $mutedBrush 80 158 1640 35

Draw-RoundedRectangle $graphics $bluePen $blueBrush 150 205 600 170 24
Draw-CenteredText $graphics 'Aplicación móvil' $boxTitleFont $titleBrush 175 220 550 38
Draw-CenteredText $graphics "React Native + Expo`nTypeScript + Expo Router`nAndroid" $bodyFont $inkBrush 175 260 550 96

Draw-RoundedRectangle $graphics $bluePen $blueBrush 1050 205 600 170 24
Draw-CenteredText $graphics 'Panel administrativo web' $boxTitleFont $titleBrush 1075 220 550 38
Draw-CenteredText $graphics "Next.js + TypeScript`nAprobaciones, moderación y soporte" $bodyFont $inkBrush 1075 265 550 82

Draw-Arrow $graphics 450 375 690 470 $blue
Draw-Arrow $graphics 1350 375 1110 470 $blue
Draw-CenteredText $graphics 'Supabase SDK / HTTPS' $smallFont $mutedBrush 650 405 500 36

Draw-CenteredText $graphics 'CAPA DE SERVICIOS Y DATOS' $sectionFont $mutedBrush 80 455 1640 35
Draw-RoundedRectangle $graphics $greenPen $greenBrush 130 500 1540 370 28
Draw-CenteredText $graphics 'Supabase' $boxTitleFont $titleBrush 155 515 1490 42

$serviceX = @(180, 535, 890, 1245)
$serviceTitles = @('Autenticación', 'PostgreSQL', 'Almacenamiento', 'Tiempo real')
$serviceTexts = @(
  "Supabase Auth`nSesión e identidad",
  "RLS + RPC`nReglas y transacciones",
  "Supabase Storage`nFotos y evidencias",
  "Supabase Realtime`nChat y notificaciones"
)
for ($i = 0; $i -lt 4; $i++) {
  Draw-RoundedRectangle $graphics $grayPen $whiteBrush $serviceX[$i] 575 300 130 18
  Draw-CenteredText $graphics $serviceTitles[$i] $sectionFont $titleBrush ($serviceX[$i] + 12) 586 276 30
  Draw-CenteredText $graphics $serviceTexts[$i] $smallFont $inkBrush ($serviceX[$i] + 12) 620 276 68
}

Draw-RoundedRectangle $graphics $grayPen $whiteBrush 180 730 960 105 18
Draw-CenteredText $graphics 'Dominios del monolito modular' $sectionFont $titleBrush 198 740 924 30
Draw-CenteredText $graphics "Identidad y perfiles  ·  Mercado laboral  ·  Solicitudes, cotizaciones y reservas`nChat, reputación, soporte, auditoría y respaldos" $smallFont $inkBrush 198 772 924 53

Draw-RoundedRectangle $graphics $grayPen $whiteBrush 1185 730 430 105 18
Draw-CenteredText $graphics 'Geolocalización segura' $sectionFont $titleBrush 1200 740 400 30
Draw-CenteredText $graphics "PostGIS`nUbicación exacta protegida" $smallFont $inkBrush 1200 772 400 53

Draw-Arrow $graphics 1400 870 1400 930 $green
Draw-RoundedRectangle $graphics $grayPen $grayBrush 1115 930 570 80 18
Draw-CenteredText $graphics 'Google Maps Platform' $sectionFont $titleBrush 1130 942 540 28
Draw-CenteredText $graphics 'Visualización del mapa y selección de ubicación' $smallFont $inkBrush 1130 972 540 26

Draw-CenteredText $graphics 'La autorización y la integridad se validan en PostgreSQL mediante RLS, restricciones y funciones RPC.' $smallFont $mutedBrush 115 930 900 68

$bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)

$titleFont.Dispose(); $subtitleFont.Dispose(); $sectionFont.Dispose(); $boxTitleFont.Dispose(); $bodyFont.Dispose(); $smallFont.Dispose()
$titleBrush.Dispose(); $inkBrush.Dispose(); $mutedBrush.Dispose(); $blueBrush.Dispose(); $greenBrush.Dispose(); $grayBrush.Dispose(); $whiteBrush.Dispose()
$bluePen.Dispose(); $greenPen.Dispose(); $grayPen.Dispose()
$graphics.Dispose(); $bitmap.Dispose()

Write-Output $outputPath
