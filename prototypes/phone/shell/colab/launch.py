import subprocess
subprocess.Popen(["timeout", "2400", "bash", "/content/remote-build.sh"], stdin=subprocess.DEVNULL, start_new_session=True)
print("launched")
