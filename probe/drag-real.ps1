param(
  [Parameter(Mandatory=$true)][double]$Sx,
  [Parameter(Mandatory=$true)][double]$Sy,
  [Parameter(Mandatory=$true)][double]$Ex,
  [Parameter(Mandatory=$true)][double]$Ey,
  [int]$Steps = 16,
  [int]$DelayMs = 55,
  [double]$Scale = 2.265,
  [int]$HoldMs = 120
)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class RM {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, IntPtr e);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
}
'@
$p = Get-Process Antigravity | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($p) { [void][RM]::ShowWindow($p.MainWindowHandle, 3); [void][RM]::SetForegroundWindow($p.MainWindowHandle); Start-Sleep -Milliseconds 250 }

$x0 = [int]($Sx * $Scale); $y0 = [int]($Sy * $Scale)
$x1 = [int]($Ex * $Scale); $y1 = [int]($Ey * $Scale)
[void][RM]::SetCursorPos($x0, $y0)
Start-Sleep -Milliseconds 80
[RM]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero)
Start-Sleep -Milliseconds 60
for ($i = 1; $i -le $Steps; $i++) {
  $x = [int]($x0 + ($x1 - $x0) * $i / $Steps)
  $y = [int]($y0 + ($y1 - $y0) * $i / $Steps)
  [void][RM]::SetCursorPos($x, $y)
  Start-Sleep -Milliseconds $DelayMs
}
Start-Sleep -Milliseconds $HoldMs
[RM]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero)
"dragged $x0,$y0 -> $x1,$y1 in $Steps steps x ${DelayMs}ms"
