import Gio from 'gi://Gio';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// Window title/wm_class substrings (lowercase) that count as "a VM window".
const VM_PATTERNS = ['qemu', 'virt-manager', 'virtualbox', 'virt-viewer'];

function isVmWindow(win) {
    if (!win)
        return false;
    const title = (win.get_title() || '').toLowerCase();
    const wmClass = (win.get_wm_class() || '').toLowerCase();
    return VM_PATTERNS.some(p => title.includes(p) || wmClass.includes(p));
}

export default class VmSuperkeyExtension extends Extension {
    enable() {
        this._settings = new Gio.Settings({schema: 'org.gnome.mutter'});
        this._originalOverlayKey = this._settings.get_string('overlay-key');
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
