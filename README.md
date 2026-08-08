# vm-superkey

A tiny GNOME Shell extension that fixes the classic "Super key gets stolen by
the host" problem when running a VM (QEMU, virt-manager, VirtualBox, virt-viewer)
in a window on a GNOME/Wayland desktop.

GNOME reserves the Super key for its own Activities overview at the compositor
level, so it never reaches the guest OS inside the VM window — even if the VM
app tries to grab the keyboard. This extension watches which window has focus:

- VM window focused → the host's Super-key overview binding is disabled, so
  Super-based shortcuts (e.g. Hyprland/i3/Windows bindings) pass through to
  the guest.
- Any other window focused → the binding is restored automatically.

No manual toggling, no editing the guest's keybindings.

## Install

```bash
git clone https://github.com/cjpsms/vm-superkey ~/.local/share/gnome-shell/extensions/vm-superkey@cjpsms.github
gnome-extensions enable vm-superkey@cjpsms.github
```

Log out/in (or restart GNOME Shell with Alt+F2, `r`, Enter on X11 — on
Wayland you must log out) if it doesn't activate immediately.

## How it works

Listens to `global.display`'s `notify::focus-window` signal. When the
focused window's title or WM class matches `qemu`, `virt-manager`,
`virtualbox`, or `virt-viewer` (case-insensitive), it sets
`org.gnome.mutter overlay-key` to an empty string. When focus moves to any
other window, it restores whatever the key's original value was before the
extension ran (read once on `enable()`).

## Uninstall / disable

```bash
gnome-extensions disable vm-superkey@cjpsms.github
```

This restores the original `overlay-key` value automatically.
