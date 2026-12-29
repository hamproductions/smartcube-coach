package net.hamsan.cubecoach.updates;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.plugin.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Runs before the first page: it decides whether the app starts with downloaded pages, and goes back when they do not report that they work. */
@CapacitorPlugin(name = "Updates")
public class UpdatesPlugin extends Plugin {

    /** Raised when the pages need something from the shell that older shells do not have. */
    private static final int SHELL = 1;
    private static final int SECONDS_TO_START = 20;
    private static final String INSTALLED = "public";

    private final UpdateState state = new UpdateState();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private boolean isInFront = true;
    private Runnable watch;

    @Override
    public void load() {
        SharedPreferences saved = saved();
        state.build = saved.getString("build", "");
        state.current = saved.getString("current", "");
        state.previous = saved.getString("previous", "");
        state.next = saved.getString("next", "");
        state.starts = saved.getInt("starts", 0);
        state.failed.addAll(saved.getStringSet("failed", new HashSet<>()));
        decide();
    }

    @Override
    protected void handleOnPause() {
        isInFront = false;
    }

    @Override
    protected void handleOnResume() {
        isInFront = true;
    }

    private SharedPreferences saved() {
        return getContext().getSharedPreferences("updates", Context.MODE_PRIVATE);
    }

    private String build() {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            return info.versionName + " " + info.versionCode;
        } catch (Exception error) {
            return "";
        }
    }

    private File folder() {
        return new File(getContext().getNoBackupFilesDir(), "updates");
    }

    private File home(String version) {
        return new File(folder(), version);
    }

    @SuppressLint("ApplySharedPref")
    private void save() {
        saved().edit().putString("build", state.build).putString("current", state.current).putString("previous", state.previous).putString("next", state.next)
            .putInt("starts", state.starts).putStringSet("failed", new HashSet<>(state.failed)).commit();
    }

    /** Capacitor reads the folder of the pages from its own settings right after the plugins are there. */
    @SuppressLint("ApplySharedPref")
    private String decide() {
        String version = state.start(build(), (name) -> new File(home(name), "index.html").isFile());
        save();
        getContext().getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putString(WebView.CAP_SERVER_PATH, version.isEmpty() ? "" : home(version).getPath()).commit();
        if (watch != null) main.removeCallbacks(watch);
        watch = null;
        if (version.isEmpty()) return version;
        watch = new Runnable() {
            int waited = 0;

            @Override
            public void run() {
                if (isInFront) waited += 1;
                if (waited < SECONDS_TO_START) {
                    main.postDelayed(this, 1000);
                    return;
                }
                Logger.warn("Updates", version + " did not start");
                state.fails();
                open();
            }
        };
        main.postDelayed(watch, 1000);
        return version;
    }

    /** Starts again, with whatever comes now. */
    private void open() {
        String version = decide();
        if (version.isEmpty()) getBridge().setServerAssetPath(INSTALLED);
        else getBridge().setServerBasePath(home(version).getPath());
    }

    @PluginMethod
    public void status(PluginCall call) {
        main.post(() -> {
            JSObject answer = new JSObject();
            answer.put("shell", SHELL);
            answer.put("build", build());
            answer.put("version", state.current);
            answer.put("next", state.next);
            answer.put("failed", new JSArray(state.failed));
            call.resolve(answer);
        });
    }

    @PluginMethod
    public void works(PluginCall call) {
        main.post(() -> {
            if (watch != null) main.removeCallbacks(watch);
            watch = null;
            state.works();
            save();
            call.resolve();
        });
    }

    @PluginMethod
    public void restart(PluginCall call) {
        main.post(() -> {
            call.resolve();
            open();
        });
    }

    /** Answers which files of a version are missing or damaged. When none are, the next start uses it. */
    @PluginMethod
    public void prepare(PluginCall call) {
        String version = call.getString("version", "");
        JSArray list = call.getArray("files", new JSArray());
        List<String[]> wanted = new ArrayList<>();
        boolean hasIndex = false;
        try {
            for (int i = 0; i < list.length(); i++) {
                JSONObject file = list.getJSONObject(i);
                wanted.add(new String[] { file.getString("path"), file.getString("sha256") });
                if (!isPath(file.getString("path"))) throw new JSONException("path");
                hasIndex |= file.getString("path").equals("index.html");
            }
        } catch (JSONException error) {
            hasIndex = false;
        }
        if (!isName(version) || !hasIndex) {
            call.reject("Bad list of files");
            return;
        }
        main.post(() -> {
            HashSet<String> kept = new HashSet<>(Arrays.asList(state.current, state.previous, state.next, version));
            files.execute(() -> {
                String[] there = folder().list();
                if (there != null) for (String old : there) if (!kept.contains(old)) remove(home(old));
                JSArray missing = new JSArray();
                for (String[] file : wanted) if (!file[1].equals(hash(new File(home(version), file[0])))) missing.put(file[0]);
                main.post(() -> {
                    if (missing.length() == 0) {
                        state.offer(version);
                        save();
                    }
                    JSObject answer = new JSObject();
                    answer.put("missing", missing);
                    call.resolve(answer);
                });
            });
        });
    }

    @PluginMethod
    public void write(PluginCall call) {
        String version = call.getString("version", "");
        String path = call.getString("path", "");
        if (!isName(version) || !isPath(path)) {
            call.reject("No file");
            return;
        }
        files.execute(() -> {
            try {
                byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
                if (!hash(data).equals(call.getString("sha256"))) throw new IOException("Checksum of " + path + " is wrong");
                File target = new File(home(version), path);
                File parent = target.getParentFile();
                if (parent == null || (!parent.isDirectory() && !parent.mkdirs())) throw new IOException("No folder for " + path);
                File half = new File(target.getPath() + ".half");
                try (FileOutputStream out = new FileOutputStream(half)) {
                    out.write(data);
                    out.getFD().sync();
                }
                if (!half.renameTo(target)) throw new IOException("Could not keep " + path);
                call.resolve();
            } catch (Exception error) {
                call.reject(error.getMessage());
            }
        });
    }

    private static void remove(File file) {
        File[] inside = file.listFiles();
        if (inside != null) for (File entry : inside) remove(entry);
        file.delete();
    }

    private static String hash(File file) {
        try {
            return file.isFile() ? hash(Files.readAllBytes(file.toPath())) : "";
        } catch (Exception error) {
            return "";
        }
    }

    private static String hash(byte[] data) throws Exception {
        StringBuilder text = new StringBuilder();
        for (byte part : MessageDigest.getInstance("SHA-256").digest(data)) text.append(String.format("%02x", part));
        return text.toString();
    }

    private static boolean isName(String text) {
        return text.matches("[0-9a-f]{8,64}");
    }

    private static boolean isPath(String text) {
        return text.matches("[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*)*");
    }
}
