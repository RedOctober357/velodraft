"""Windows test desktop. Never activate it or send input to the current desktop."""
import ctypes as c
from ctypes import wintypes as w
from pathlib import Path
import os
import subprocess
import sys
import time
import uuid

ui = c.WinDLL("user32", use_last_error=True)
kernel = c.WinDLL("kernel32", use_last_error=True)
callback = c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)


class StartupInfo(c.Structure):
    _fields_ = [
        ("cb", w.DWORD), ("reserved", w.LPWSTR), ("desktop", w.LPWSTR), ("title", w.LPWSTR),
        ("coords", w.DWORD * 7), ("flags", w.DWORD), ("show", w.WORD), ("padding", w.WORD),
        ("reserved2", c.c_void_p), ("streams", w.HANDLE * 3),
    ]


class ProcessInfo(c.Structure):
    _fields_ = [("process", w.HANDLE), ("thread", w.HANDLE), ("pid", w.DWORD), ("tid", w.DWORD)]


ui.CreateDesktopW.argtypes = [w.LPCWSTR, c.c_void_p, c.c_void_p, w.DWORD, w.DWORD, c.c_void_p]
ui.CreateDesktopW.restype = w.HANDLE
ui.CloseDesktop.argtypes = [w.HANDLE]
ui.GetThreadDesktop.argtypes = [w.DWORD]
ui.GetThreadDesktop.restype = w.HANDLE
ui.GetUserObjectInformationW.argtypes = [w.HANDLE, c.c_int, c.c_void_p, w.DWORD, c.POINTER(w.DWORD)]
kernel.CreateProcessW.argtypes = [
    w.LPCWSTR, w.LPWSTR, c.c_void_p, c.c_void_p, w.BOOL, w.DWORD, c.c_void_p, w.LPCWSTR,
    c.POINTER(StartupInfo), c.POINTER(ProcessInfo),
]
kernel.GetExitCodeProcess.argtypes = [w.HANDLE, c.POINTER(w.DWORD)]
kernel.WaitForSingleObject.argtypes = [w.HANDLE, w.DWORD]
kernel.CloseHandle.argtypes = [w.HANDLE]


def launch(folder, script):
    # Python's subprocess.STARTUPINFO does not expose lpDesktop.
    name = "VelodraftQA" + uuid.uuid4().hex
    handle = ui.CreateDesktopW(name, None, None, 0, 0x01FF, None)
    if not handle:
        raise c.WinError(c.get_last_error())
    try:
        startup = StartupInfo()
        startup.cb, startup.desktop = c.sizeof(startup), name
        info = ProcessInfo()
        os.environ["VD_UPGRADE_DESKTOP"] = name
        args = [sys.executable, "-u", str(script), "--worker", name]
        command = c.create_unicode_buffer(subprocess.list2cmdline(args))
        if not kernel.CreateProcessW(sys.executable, command, None, None, False, subprocess.CREATE_NO_WINDOW,
                                     None, str(folder), c.byref(startup), c.byref(info)):
            raise c.WinError(c.get_last_error())
        kernel.CloseHandle(info.thread)
        try:
            log = folder / "result.log"
            size = 0
            while True:
                state = kernel.WaitForSingleObject(info.process, 400)
                if log.exists():
                    output = log.read_text("utf8", errors="replace")
                    print(output[size:], end="", flush=True)
                    size = len(output)
                if state == 0:
                    break
                if state != 258:
                    raise c.WinError(c.get_last_error())
            status = w.DWORD()
            if not kernel.GetExitCodeProcess(info.process, c.byref(status)):
                raise c.WinError(c.get_last_error())
            if status.value:
                raise RuntimeError(f"Upgrade test failed ({status.value})")
        finally:
            kernel.CloseHandle(info.process)
    finally:
        ui.CloseDesktop(handle)


def verify(name):
    desktop = ui.GetThreadDesktop(kernel.GetCurrentThreadId())
    actual = c.create_unicode_buffer(128)
    assert ui.GetUserObjectInformationW(desktop, 2, actual, c.sizeof(actual), None)
    assert actual.value == name == os.environ["VD_UPGRADE_DESKTOP"] and name.startswith("VelodraftQA")


ui.EnumWindows.argtypes = [callback, w.LPARAM]
ui.EnumChildWindows.argtypes = [w.HWND, callback, w.LPARAM]
ui.GetWindowTextW.argtypes = [w.HWND, w.LPWSTR, c.c_int]
ui.GetClassNameW.argtypes = [w.HWND, w.LPWSTR, c.c_int]
ui.GetDlgCtrlID.argtypes = [w.HWND]
ui.IsWindowVisible.argtypes = [w.HWND]
ui.GetWindowThreadProcessId.argtypes = [w.HWND, c.POINTER(w.DWORD)]
ui.PostMessageW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]
ui.SendMessageTimeoutW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM, w.UINT, w.UINT, c.POINTER(c.c_size_t)]
ui.SendMessageTimeoutW.restype = w.LPARAM


def windows(parent=None):
    verify(os.environ["VD_UPGRADE_DESKTOP"])
    result = []

    @callback
    def collect(h, _):
        if ui.IsWindowVisible(h):
            pid, title, kind = w.DWORD(), c.create_unicode_buffer(320), c.create_unicode_buffer(100)
            ui.GetWindowThreadProcessId(h, c.byref(pid))
            ui.GetWindowTextW(h, title, len(title))
            ui.GetClassNameW(h, kind, len(kind))
            result.append((h, pid.value, kind.value, title.value))
        return True

    if parent is None:
        ui.EnumWindows(collect, 0)
    else:
        ui.EnumChildWindows(parent, collect, 0)
    return result


def until(query, timeout=45):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        match = query()
        if match:
            return match
        time.sleep(.15)
    raise TimeoutError(f"Unexpected test window state: {windows()}")


def editors():
    return [(h, pid) for h, pid, _, title in windows() if "Pine Ridge 29" in title and "Velodraft" in title]


def close():
    for h, _ in editors():
        ui.PostMessageW(h, 0x10, 0, 0)  # WM_CLOSE
    until(lambda: not editors(), 12)


def choose(pid, path):
    """Use the system file dialog inside this process. Never type into the foreground window."""
    assert path.is_absolute() and path.parent == Path.cwd()
    assert (path.suffix == ".pdf" and not path.exists()) or (path.suffix == ".zip" and path.is_file())
    dialog, = until(lambda: [h for h, owner, kind, _ in windows() if owner == pid and kind == "#32770"])
    time.sleep(.5)
    items = [(kind, ui.GetDlgCtrlID(h), h) for h, _, kind, _ in windows(dialog)]
    field, = [h for kind, ident, h in items if kind == "Edit" and ident in (1001, 1148)]
    accept, = [h for kind, ident, h in items if kind == "Button" and ident == 1]
    text, result = c.create_unicode_buffer(str(path)), c.c_size_t()
    assert ui.SendMessageTimeoutW(field, 0xC, 0, c.addressof(text), 2, 3600, c.byref(result))  # WM_SETTEXT
    assert result.value == 1
    time.sleep(.2)
    assert ui.PostMessageW(accept, 0xF5, 0, 0)  # BM_CLICK
    until(lambda: not ui.IsWindowVisible(dialog), 15)
    time.sleep(.45)
