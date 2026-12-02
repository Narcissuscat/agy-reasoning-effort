$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$sig = @'
using System;
using System.Runtime.InteropServices;
public class M3 {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, IntPtr e);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
'@
Add-Type -TypeDefinition $sig

$p = Get-Process Antigravity | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $p) { Write-Output 'no window'; exit 1 }
[void][M3]::SetForegroundWindow($p.MainWindowHandle)
Start-Sleep -Milliseconds 1200
$rect = New-Object M3+RECT
[void][M3]::GetWindowRect($p.MainWindowHandle, [ref]$rect)
$w = $rect.Right - $rect.Left; $h = $rect.Bottom - $rect.Top
$scale = $w / 1696.0
Write-Output ("window {0},{1} {2}x{3} scale={4:N3}" -f $rect.Left, $rect.Top, $w, $h, $scale)

function Click($cssX, $cssY) {
  $x = [int]($rect.Left + $cssX * $scale)
  $y = [int]($rect.Top + $cssY * $scale)
  [void][M3]::SetCursorPos($x, $y)
  Start-Sleep -Milliseconds 200
  [M3]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero)
  Start-Sleep -Milliseconds 60
  [M3]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero)
  Write-Output ("click css {0},{1} -> screen {2},{3}" -f $cssX, $cssY, $x, $y)
}
function MoveTo($cssX, $cssY) {
  $x = [int]($rect.Left + $cssX * $scale)
  $y = [int]($rect.Top + $cssY * $scale)
  [void][M3]::SetCursorPos($x, $y)
  Write-Output ("move css {0},{1} -> screen {2},{3}" -f $cssX, $cssY, $x, $y)
}

Click 725 846          # 模型按钮
Start-Sleep -Milliseconds 900
MoveTo 716 624         # 第一个可分组（hover 展开 Thinking effort）
Start-Sleep -Milliseconds 1200

$bmp = New-Object System.Drawing.Bitmap($w, $h)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($rect.Left, $rect.Top, 0, 0, $bmp.Size)
$out = $args[0]
if (-not $out) { $out = 'G:\deepseek-harness\default-workspace\agy-effort\plain-start.png' }
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output ("saved " + $out)
