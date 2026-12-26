package de.thermikvario.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Update aus der App heraus: lädt die APK des neuesten GitHub-Releases, prüft sie und übergibt sie dem Android-Installationsdialog.
 * Geladen wird ausschließlich aus den Releases des eigenen Repos.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String SOURCE = "https://github.com/pitch-blip/thermik-vario/releases/download/";
    private final AtomicBoolean busy = new AtomicBoolean(false);

    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName);
            ret.put("build", PackageInfoCompat.getLongVersionCode(info));
            ret.put("canInstall", canInstall());
            call.resolve(ret);
        } catch (PackageManager.NameNotFoundException e) {
            call.reject(e.getMessage());
        }
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** Öffnet die Android-Einstellung „Installation aus dieser Quelle zulassen“ und meldet danach den Stand zurück. */
    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (canInstall()) {
            finishPermission(call);
            return;
        }
        Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
        startActivityForResult(call, i, "permissionResult");
    }

    @ActivityCallback
    private void permissionResult(PluginCall call, ActivityResult result) {
        if (call != null) finishPermission(call);
    }

    private void finishPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("canInstall", canInstall());
        call.resolve(ret);
    }

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", "");
        String sha256 = call.getString("sha256", "");
        if (url == null || !url.startsWith(SOURCE) || url.contains("..")) {
            call.reject("Unbekannte Download-Adresse");
            return;
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("Download läuft bereits");
            return;
        }
        new Thread(() -> {
            try {
                File apk = download(url, sha256);
                verify(apk);
                launchInstaller(apk);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            } finally {
                busy.set(false);
            }
        }, "updater").start();
    }

    private File download(String address, String sha256) throws Exception {
        // Android 6 kann den Installer nur mit einer frei lesbaren Datei starten
        Context c = getContext();
        File base = Build.VERSION.SDK_INT < Build.VERSION_CODES.N && c.getExternalCacheDir() != null ? c.getExternalCacheDir() : c.getCacheDir();
        File dir = new File(base, "update");
        if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Speicher nicht beschreibbar");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        File apk = new File(dir, "chiemgauglider.apk");

        HttpURLConnection con = (HttpURLConnection) new URL(address).openConnection();
        con.setConnectTimeout(15000);
        con.setReadTimeout(30000);
        try {
            int code = con.getResponseCode();
            if (code != 200) throw new IllegalStateException("Download nicht möglich (HTTP " + code + ")");
            long total = con.getContentLength(), loaded = 0, lastEvent = 0;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = con.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                byte[] buf = new byte[32768];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    md.update(buf, 0, n);
                    loaded += n;
                    long now = System.currentTimeMillis();
                    if (now - lastEvent > 120) {
                        lastEvent = now;
                        progress(loaded, total);
                    }
                }
            }
            if (total > 0 && loaded != total) throw new IllegalStateException("Download unvollständig");
            progress(loaded, loaded);
            StringBuilder hex = new StringBuilder();
            for (byte b : md.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
            if (sha256 != null && !sha256.isEmpty() && !hex.toString().equalsIgnoreCase(sha256)) {
                apk.delete();
                throw new IllegalStateException("Prüfsumme stimmt nicht – Download verworfen");
            }
        } finally {
            con.disconnect();
        }
        return apk;
    }

    private void progress(long loaded, long total) {
        JSObject p = new JSObject();
        p.put("loaded", loaded);
        p.put("total", total);
        notifyListeners("progress", p);
    }

    /** Muss dieselbe App in neuerer Fassung sein. Die Signatur prüft Android beim Installieren selbst. */
    private void verify(File apk) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        PackageInfo neu = pm.getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        PackageInfo alt = pm.getPackageInfo(getContext().getPackageName(), 0);
        if (neu == null || !getContext().getPackageName().equals(neu.packageName)) throw new IllegalStateException("Datei ist keine ChiemgauGlider-App");
        if (PackageInfoCompat.getLongVersionCode(neu) <= PackageInfoCompat.getLongVersionCode(alt)) throw new IllegalStateException("Diese Version ist bereits installiert");
    }

    private void launchInstaller(File apk) {
        Uri uri = Build.VERSION.SDK_INT < Build.VERSION_CODES.N
            ? Uri.fromFile(apk)
            : FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }
}
