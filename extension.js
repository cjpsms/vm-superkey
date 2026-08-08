import Gio from 'gi://Gio';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const DEFAULT_OVERLAY_KEY = 'Super_L';

// wm_class substrings (lowercase) that identify a VM viewer window.
const VM_PATTERNS = ['qemu', 'virt-manager', 'virt-viewer', 'virtualbox'];

// Every schema known to hold <Super>-modified keybindings on a stock
// Ubuntu/GNOME desktop. overlay-key is the only *string* setting (the
// solo-tap-to-open-overview binding); everything else here is an "as"
// (array-of-accelerator-string) keybinding setting. Extend this list if
// another extension you install adds its own Super shortcuts.
const KEYBINDING_SCHEMAS = [
    'org.gnome.desktop.wm.keybindings',
    'org.gnome.shell.keybindings',
    'org.gnome.mutter.keybindings',
    'org.gnome.mutter.wayland.keybindings',
    'org.gnome.settings-daemon.plugins.media-keys',
    'org.gnome.shell.extensions.dash-to-dock',
];

function isVmWindow(win) {
    if (!win)
        return false;
    const wmClass = (win.get_wm_class() || '').toLowerCase();
    const wmClassInstance = (win.get_wm_class_instance() || '').toLowerCase();
    return VM_PATTERNS.some(p => wmClass.includes(p) || wmClassInstance.includes(p));
}

function usesSuper(accelerators) {
    return accelerators.some(a => a.toLowerCase().includes('super>'));
}

export default class VmSuperkeyExtension extends Extension {
    enable() {
        this._mutterSettings = new Gio.Settings({schema: 'org.gnome.mutter'});
        const currentOverlay = this._mutterSettings.get_string('overlay-key');
        this._originalOverlayKey =
            currentOverlay !== '' ? currentOverlay : DEFAULT_OVERLAY_KEY;

        // Discover every <Super>-bound keybinding up front and remember its
        // real value, so restoring later never guesses.
        this._bindings = [];
        for (const schemaId of KEYBINDING_SCHEMAS) {
            const source = Gio.SettingsSchemaSource.get_default();
            const schema = source.lookup(schemaId, true);
            if (!schema)
                continue; // schema not installed (e.g. dash-to-dock absent)

            const settings = new Gio.Settings({schema_id: schemaId});
            for (const key of schema.list_keys()) {
                const schemaKey = schema.get_key(key);
                if (schemaKey.get_value_type().dup_string() !== 'as')
                    continue;
                const value = settings.get_strv(key);
                if (usesSuper(value))
                    this._bindings.push({settings, key, original: value});
            }
        }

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
        if (this._suppressed)
            this._restore();
        this._mutterSettings = null;
        this._bindings = [];
    }

    _sync() {
        const shouldSuppress = isVmWindow(global.display.focus_window);
        if (shouldSuppress === this._suppressed)
            return;
        this._suppressed = shouldSuppress;
        shouldSuppress ? this._suppress() : this._restore();
    }

    _suppress() {
        this._mutterSettings.set_string('overlay-key', '');
        for (const b of this._bindings)
            b.settings.set_strv(b.key, []);
    }

    _restore() {
        this._mutterSettings.set_string('overlay-key', this._originalOverlayKey);
        for (const b of this._bindings)
            b.settings.set_strv(b.key, b.original);
    }
}
