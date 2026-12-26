# Runs a command in a real terminal (pseudo-terminal) and types an answer.
#   python3 -I pty.py <answer> <question> <command>...
# The answer is typed when the question appears; with an empty question nothing
# is typed. Prints what the terminal showed. Exit code: the command's own, 128+n
# when signal n ended it, 97 when it ended before it could be answered, 98 when
# it was still running after 20 seconds.
import os, pty, select, signal, sys, time

answer, question, command = sys.argv[1].encode(), sys.argv[2].encode(), sys.argv[3:]
pid, terminal = pty.fork()
if pid == 0:
    os.execvp(command[0], command)
shown, typed, deadline, late = b"", not question, time.time() + 20, False
while True:
    if time.time() > deadline:
        late = True
        os.kill(pid, signal.SIGKILL)
        break
    if not select.select([terminal], [], [], 0.2)[0]:
        # Nothing new for a moment: the command is waiting, or it has ended.
        if not typed and question in shown:
            os.write(terminal, answer)
            typed = True
        continue
    try:
        chunk = os.read(terminal, 65536)
    except OSError:  # Linux reports the end of the terminal as an error.
        break
    if not chunk:
        break
    shown += chunk
code = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
sys.stdout.buffer.write(shown.replace(b"\r\n", b"\n"))
sys.stdout.flush()
sys.exit(98 if late else 97 if not typed else code if code >= 0 else 128 - code)
