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
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** What a page inside an app cannot do by itself: hand over a file, and print. */
@CapacitorPlugin(name = "HandOver")
public class HandOverPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        if (call.getString("name") == null || call.getString("text") == null) {
            call.reject("No file");
            return;
        }
        Intent where = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("type", "application/json")).putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, where, "saved");
    }

    /** Otherwise Capacitor puts the whole file into the saved state of the app, and Android ends an app that saves more than a megabyte. */
    @Override
    protected Bundle saveInstanceState() {
        return null;
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri file = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() == Activity.RESULT_OK && file != null) {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(file, "wt")) {
                if (out == null) throw new IOException("The file could not be opened");
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            } catch (Exception error) {
                call.reject(error.getMessage());
                return;
            }
        }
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
