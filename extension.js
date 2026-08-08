import Gio from 'gi://Gio';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// The documented GNOME default. Used as a safe fallback if the value we
// read back at enable() time looks already-suppressed (e.g. GNOME Shell
// crashed or was killed while we'd disabled it on a previous run).
const DEFAULT_OVERLAY_KEY = 'Super_L';

// wm_class substrings (lowercase) that identify a VM viewer window.
// wm_class is the app's own identity string, not user-controlled text, so
// unlike a window title it can't be spoofed by e.g. a browser tab about
// QEMU. Matching only on wm_class avoids that false-positive class of bug.
const VM_PATTERNS = ['qemu', 'virt-manager', 'virt-viewer', 'virtualbox'];

function isVmWindow(win) {
    if (!win)
        return false;
    const wmClass = (win.get_wm_class() || '').toLowerCase();
    const wmClassInstance = (win.get_wm_class_instance() || '').toLowerCase();
    return VM_PATTERNS.some(p => wmClass.includes(p) || wmClassInstance.includes(p));
}

export default class VmSuperkeyExtension extends Extension {
    enable() {
        this._settings = new Gio.Settings({schema: 'org.gnome.mutter'});

        const current = this._settings.get_string('overlay-key');
        this._originalOverlayKey = current !== '' ? current : DEFAULT_OVERLAY_KEY;
        this._suppressed = false;

        this._signalId = global.display.connect(
            'notify::focus-window',
            () => this._sync()
        );
        this._sync();
    }

    disable() {
        if (this._signalId) {
            global.display.disconnect(this._signalId);
            this._signalId = null;
        }
        if (this._settings && this._suppressed)
            this._settings.set_string('overlay-key', this._originalOverlayKey);
        this._settings = null;
    }

    _sync() {
        const shouldSuppress = isVmWindow(global.display.focus_window);
        if (shouldSuppress === this._suppressed)
            return;

        this._suppressed = shouldSuppress;
        this._settings.set_string(
            'overlay-key',
            shouldSuppress ? '' : this._originalOverlayKey
        );
    }
}
