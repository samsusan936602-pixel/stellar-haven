Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "cmd /c cd /d E:\web\web30 && npx next dev -p 3000", 0, False
Set WshShell = Nothing
