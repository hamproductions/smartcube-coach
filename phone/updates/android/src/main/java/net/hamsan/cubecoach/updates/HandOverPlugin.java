package net.hamsan.cubecoach.updates;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** What a page inside an app cannot do by itself: hand over a file, and print. */
@CapacitorPlugin(name = "HandOver")
public class HandOverPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        if (call.getString("name") == null || call.getString("text") == null) {
            call.reject("No file");
            return;
        }
        try {
            Files.write(waiting().toPath(), call.getString("text").getBytes(StandardCharsets.UTF_8));
        } catch (IOException error) {
            call.reject(error.getMessage());
            return;
        }
        Intent where = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/json")).putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, where, "saved");
    }

    /** The content waits on the disk, because Android may end the app while the dialog is open. Then `saved` comes without the call. */
    private File waiting() {
        return new File(getContext().getCacheDir(), "handed-over");
    }

    /** Otherwise Capacitor puts the whole file into the saved state of the app, and Android ends an app that saves more than a megabyte. */
    @Override
    protected Bundle saveInstanceState() {
        return null;
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        Uri file = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() == Activity.RESULT_OK && file != null) {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(file, "wt")) {
                if (out == null) throw new IOException("The file could not be opened");
                Files.copy(waiting().toPath(), out);
            } catch (Exception error) {
                if (call != null) call.reject(error.getMessage());
                return;
            }
        }
        waiting().delete();
        if (call == null) return;
        JSObject answer = new JSObject();
        answer.put("isDone", result.getResultCode() == Activity.RESULT_OK);
        call.resolve(answer);
    }

    @PluginMethod
    public void print(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            String name = call.getString("name", "Cube Coach");
            PrintManager printer = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            printer.print(name, getBridge().getWebView().createPrintDocumentAdapter(name), new PrintAttributes.Builder().build());
            call.resolve();
        });
    }
}
