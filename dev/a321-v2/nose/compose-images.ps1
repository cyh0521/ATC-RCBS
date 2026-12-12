Add-Type -AssemblyName System.Drawing
$folder=Join-Path $PSScriptRoot 'generated'
$bmp=[Drawing.Bitmap]::new(1800,1830)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.Clear([Drawing.Color]::White)
$font=[Drawing.Font]::new('Segoe UI',20)
$small=[Drawing.Font]::new('Segoe UI',12)
$names=@('before','reference','after')
$labels=@('Prior A321-200 v2','Reference GLB','Refined A321-200 v2')
$views=@('side','front','top','oblique')
for($c=0;$c -lt 3;$c++){
 $g.DrawString($labels[$c],$font,[Drawing.Brushes]::Black,($c*600+14),15)
 for($r=0;$r -lt 4;$r++){
  $g.DrawString($views[$r],$small,[Drawing.Brushes]::Black,($c*600+14),($r*435+55))
  $img=[Drawing.Image]::FromFile((Join-Path $folder ('nose-'+$views[$r]+'-'+$names[$c]+'.png')))
  $g.DrawImage($img,[Drawing.Rectangle]::new(($c*600),($r*435+80),600,400))
  $img.Dispose()
 }
}
$g.DrawString('Same camera and crop. Gray geometry, dark diagnostic glass; no source textures. Open crop planes are not defects.',$small,[Drawing.Brushes]::Black,15,1795)
$bmp.Save((Join-Path $folder 'nose-comparison.png'),[Drawing.Imaging.ImageFormat]::Png)
$g.Dispose();$bmp.Dispose();$font.Dispose();$small.Dispose()
