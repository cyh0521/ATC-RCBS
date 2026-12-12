Add-Type -AssemblyName System.Drawing
$folder=Join-Path $PSScriptRoot 'generated'
$bmp=[Drawing.Bitmap]::new(1800,1250)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.Clear([Drawing.Color]::White)
$font=[Drawing.Font]::new('Segoe UI',20)
$small=[Drawing.Font]::new('Segoe UI',12)
$models=@('old','reference','v2')
$labels=@('Original A321-200','GLB reference (development only)','A321-200 v2')
$views=@('side','front','oblique')
for($col=0;$col -lt 3;$col++){
 $g.DrawString($labels[$col],$font,[Drawing.Brushes]::Black,($col*600+15),15)
 for($r=0;$r -lt 3;$r++){
  $g.DrawString($views[$r],$small,[Drawing.Brushes]::Black,($col*600+15),($r*390+55))
  $img=[Drawing.Image]::FromFile((Join-Path $folder ('engine-'+$views[$r]+'-'+$models[$col]+'.png')))
  $g.DrawImage($img,[Drawing.Rectangle]::new(($col*600),($r*390+80),600,360))
  $img.Dispose()
 }
}
$g.DrawString('Same camera, scale and neutral flat lighting. Spatial crop includes nearby structures; open cut planes are not defects.',$small,[Drawing.Brushes]::Black,15,1220)
$bmp.Save((Join-Path $folder 'engine-comparison.png'),[Drawing.Imaging.ImageFormat]::Png)
$g.Dispose();$bmp.Dispose();$font.Dispose();$small.Dispose()
