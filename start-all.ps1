$root = 'D:\university\fabbly-soa'
foreach ($s in @('backend', 'inventory', 'printing', 'gateway')) {
  Start-Process powershell -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', "cd '$root\$s'; npm run dev"
}
