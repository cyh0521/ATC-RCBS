Add-Type -AssemblyName System.Drawing
$specs=@(@('uni','立榮尾翼.png',193,170,160,208),@('eva','長榮尾翼.jpg',165,164,262,267),@('mandarin','華信尾翼.png',232,231,138,99),@('fat','遠東尾翼.png',530,562,680,137))
$out=@{}
foreach($q in $specs){$bmp=[System.Drawing.Bitmap]::FromFile((Join-Path (Get-Location) ('_Data/Airplane/'+$q[1])));$runs=[System.Collections.Generic.List[object]]::new();for($y=0;$y -lt $q[5];$y+=2){$begin=-1;$last='';for($x=0;$x -le $q[4];$x+=2){$col='';if($x -lt $q[4]){$c=$bmp.GetPixel($q[2]+$x,$q[3]+$y);switch($q[0]){'uni'{if($c.R -gt 230 -and $c.G -gt 230 -and $c.B -gt 230){$col='#ffffff'}}'mandarin'{if($c.R -gt 215 -and $c.G -gt 95 -and $c.B -lt 70){$col='#ffb400'}}'fat'{if($c.R -gt 230 -and $c.G -gt 230 -and $c.B -gt 230){$col='#ffffff'}}'eva'{$ax=$q[2]+$x;$ay=$q[3]+$y;if($ax -gt (343-($ay-110)*.78+4)){if($c.R -gt 165 -and $c.G -lt 150 -and $c.B -lt 100){$col='#e85a1b'}elseif($c.R -gt 225 -and $c.G -gt 225 -and $c.B -gt 225){$col='#ffffff'}}}}};if($col -ne $last){if($begin -ge 0){$runs.Add(@($begin,$y,($x-$begin),2,$last))};$begin=if($col){$x}else{-1};$last=$col}}};$out[$q[0]]=@{w=$q[4];h=$q[5];runs=$runs};$bmp.Dispose()}
$json=ConvertTo-Json -InputObject $out -Depth 8 -Compress
$targetPath=Join-Path (Get-Location) 'js/airport-lighting.js'
$text=[System.IO.File]::ReadAllText($targetPath)
$text=[regex]::Replace($text,'(?m)^  const artwork=.*;$',('  const artwork='+$json+';'))
[System.IO.File]::WriteAllText($targetPath,$text)
