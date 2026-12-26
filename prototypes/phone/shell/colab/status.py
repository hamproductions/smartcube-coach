import re, subprocess
log = open("/content/apk.log", errors="ignore").read()
end = [line for line in log.splitlines() if line.startswith(("BUILD_OK", "BUILD_FAILED"))]
alive = subprocess.run(["pgrep", "-f", "remote-build.sh"], capture_output=True).returncode == 0
print("STATUS", end[-1] if end else "RUNNING" if alive else "BUILD_FAILED no process", len(re.findall(r"^> Task", log, re.M)), "tasks")
if end and "FAILED" in end[-1]: print(log[-5000:])
