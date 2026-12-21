package com.drex.rutacliente;

import android.app.Activity;
import android.content.Context;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private static final int EXCEL_FOLDER_REQUEST = 3901;
    private static final int EXCEL_EXPORT_REQUEST = 3902;
    private static final String PREFS_NAME = "ruta_cliente_native";
    private static final String EXCEL_FOLDER_KEY = "excel_folder_uri";
    private byte[] pendingExportBytes;
    private String pendingExportName;
    private String exportResult = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getBridge().getWebView().addJavascriptInterface(new RutaClienteAndroid(this), "RutaClienteAndroid");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript(
                "window.dispatchEvent(new Event('rutaClienteSharedExcel'))", null));
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == EXCEL_FOLDER_REQUEST) {
            if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) return;
            Uri folderUri = data.getData();
            int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            try { getContentResolver().takePersistableUriPermission(folderUri, flags | Intent.FLAG_GRANT_READ_URI_PERMISSION); }
            catch (Exception ignored) {}
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().putString(EXCEL_FOLDER_KEY, folderUri.toString()).apply();
            dispatchWebEvent("rutaClienteExcelFolderChanged");
            return;
        }
        if (requestCode == EXCEL_EXPORT_REQUEST) {
            if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null && pendingExportBytes != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output == null) throw new IllegalStateException("Android no permitió guardar el archivo.");
                    output.write(pendingExportBytes);
                    exportResult = "{\"saved\":true,\"name\":" + JSONObject.quote(pendingExportName) + "}";
                } catch (Exception error) {
                    exportResult = "{\"saved\":false,\"error\":" + JSONObject.quote(error.getMessage()) + "}";
                }
            } else {
                exportResult = "{\"saved\":false,\"cancelled\":true}";
            }
            pendingExportBytes = null;
            pendingExportName = null;
            dispatchWebEvent("rutaClienteExcelExportFinished");
        }
    }

    private void dispatchWebEvent(String eventName) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript(
            "window.dispatchEvent(new Event('" + eventName + "'))", null));
    }

    public static class RutaClienteAndroid {
        private static final int MAX_FILE_BYTES = 25 * 1024 * 1024;
        private final MainActivity activity;
        private final Context context;

        RutaClienteAndroid(MainActivity activity) {
            this.activity = activity;
            this.context = activity.getApplicationContext();
        }

        @JavascriptInterface
        public void openAppSettings() {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + context.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        }

        @JavascriptInterface
        public void openLocationSettings() {
            Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        }

        @JavascriptInterface
        public void chooseExcelFolder() {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
            String saved = savedExcelFolder();
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                Uri initial = saved == null
                    ? Uri.parse("content://com.android.externalstorage.documents/document/primary%3AAndroid%2Fmedia%2Fcom.whatsapp%2FWhatsApp%2FMedia%2FWhatsApp%20Documents")
                    : Uri.parse(saved);
                intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, initial);
            }
            activity.runOnUiThread(() -> activity.startActivityForResult(intent, EXCEL_FOLDER_REQUEST));
        }

        @JavascriptInterface
        public String listExcelFolder() {
            JSONObject response = new JSONObject();
            JSONArray files = new JSONArray();
            String saved = savedExcelFolder();
            try {
                response.put("configured", saved != null);
                response.put("files", files);
                if (saved == null) return response.toString();
                Uri treeUri = Uri.parse(saved);
                response.put("folderName", queryDisplayName(treeUri));
                String treeId = DocumentsContract.getTreeDocumentId(treeUri);
                Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeId);
                ArrayList<JSONObject> found = new ArrayList<>();
                String[] columns = {
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE,
                    DocumentsContract.Document.COLUMN_LAST_MODIFIED,
                    DocumentsContract.Document.COLUMN_SIZE
                };
                try (Cursor cursor = context.getContentResolver().query(childrenUri, columns, null, null, null)) {
                    if (cursor != null) while (cursor.moveToNext()) {
                        String documentId = cursor.getString(0);
                        String name = cursor.getString(1);
                        String mimeType = cursor.getString(2);
                        long modified = cursor.isNull(3) ? 0L : cursor.getLong(3);
                        long size = cursor.isNull(4) ? 0L : cursor.getLong(4);
                        if (!isExcelName(name)) continue;
                        Uri documentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId);
                        JSONObject file = new JSONObject();
                        file.put("uri", documentUri.toString());
                        file.put("name", name);
                        file.put("mimeType", mimeType == null ? "application/octet-stream" : mimeType);
                        file.put("modified", modified);
                        file.put("size", size);
                        found.add(file);
                    }
                }
                found.sort((a, b) -> Long.compare(b.optLong("modified"), a.optLong("modified")));
                for (JSONObject file : found) files.put(file);
            } catch (Exception error) {
                try { response.put("error", "La carpeta guardada ya no está disponible. Pulsa Cambiar carpeta."); }
                catch (Exception ignored) {}
            }
            return response.toString();
        }

        @JavascriptInterface
        public String readExcelFiles(String urisJson) {
            JSONObject response = new JSONObject();
            JSONArray files = new JSONArray();
            try {
                JSONArray uris = new JSONArray(urisJson == null ? "[]" : urisJson);
                for (int i = 0; i < uris.length(); i++) files.put(readSharedFile(Uri.parse(uris.getString(i))));
                response.put("files", files);
            } catch (Exception error) {
                try { response.put("error", error.getMessage() == null ? "No se pudieron leer los Excel elegidos." : error.getMessage()); }
                catch (Exception ignored) {}
            }
            return response.toString();
        }

        @JavascriptInterface
        public void saveExcelFile(String fileName, String base64) {
            try {
                activity.pendingExportBytes = Base64.decode(base64, Base64.DEFAULT);
                activity.pendingExportName = fileName;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                intent.putExtra(Intent.EXTRA_TITLE, fileName);
                activity.runOnUiThread(() -> activity.startActivityForResult(intent, EXCEL_EXPORT_REQUEST));
            } catch (Exception error) {
                activity.exportResult = "{\"saved\":false,\"error\":" + JSONObject.quote(error.getMessage()) + "}";
                activity.dispatchWebEvent("rutaClienteExcelExportFinished");
            }
        }

        @JavascriptInterface
        public void shareToWhatsApp(String text) {
            activity.runOnUiThread(() -> {
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType("text/plain");
                share.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                share.setPackage("com.whatsapp");
                try {
                    activity.startActivity(share);
                } catch (Exception regularWhatsAppUnavailable) {
                    share.setPackage("com.whatsapp.w4b");
                    try {
                        activity.startActivity(share);
                    } catch (Exception businessWhatsAppUnavailable) {
                        share.setPackage(null);
                        activity.startActivity(Intent.createChooser(share, "Compartir reporte"));
                    }
                }
            });
        }

        @JavascriptInterface
        public String consumeExcelExportResult() {
            String result = activity.exportResult;
            activity.exportResult = "";
            return result;
        }

        private String savedExcelFolder() {
            return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).getString(EXCEL_FOLDER_KEY, null);
        }

        @JavascriptInterface
        public String consumeSharedExcel() {
            JSONObject response = new JSONObject();
            JSONArray files = new JSONArray();
            try {
                Intent intent = activity.getIntent();
                if (intent == null || !isFileIntent(intent.getAction())) {
                    response.put("files", files);
                    return response.toString();
                }

                Set<Uri> uris = collectUris(intent);
                for (Uri uri : uris) files.put(readSharedFile(uri));
                response.put("files", files);
                activity.setIntent(new Intent(Intent.ACTION_MAIN));
            } catch (Exception error) {
                try { response.put("error", error.getMessage() == null ? "No se pudo leer el Excel compartido." : error.getMessage()); }
                catch (Exception ignored) {}
            }
            return response.toString();
        }

        private boolean isFileIntent(String action) {
            return Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action);
        }

        @SuppressWarnings("deprecation")
        private Set<Uri> collectUris(Intent intent) {
            Set<Uri> uris = new LinkedHashSet<>();
            if (intent.getData() != null) uris.add(intent.getData());
            if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
                ArrayList<Uri> multiple = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (multiple != null) uris.addAll(multiple);
            } else {
                Uri single = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (single != null) uris.add(single);
            }
            ClipData clipData = intent.getClipData();
            if (clipData != null) {
                for (int i = 0; i < clipData.getItemCount(); i++) {
                    Uri uri = clipData.getItemAt(i).getUri();
                    if (uri != null) uris.add(uri);
                }
            }
            return uris;
        }

        private JSONObject readSharedFile(Uri uri) throws Exception {
            String name = queryDisplayName(uri);
            if (!isExcelName(name)) {
                throw new IllegalStateException(name + " no es un archivo Excel o CSV compatible.");
            }
            String mimeType = context.getContentResolver().getType(uri);
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            try (InputStream input = context.getContentResolver().openInputStream(uri)) {
                if (input == null) throw new IllegalStateException("Android no permitió abrir " + name);
                byte[] buffer = new byte[16 * 1024];
                int total = 0;
                int read;
                while ((read = input.read(buffer)) != -1) {
                    total += read;
                    if (total > MAX_FILE_BYTES) throw new IllegalStateException(name + " supera el límite de 25 MB.");
                    output.write(buffer, 0, read);
                }
            }
            JSONObject file = new JSONObject();
            file.put("name", name);
            file.put("mimeType", mimeType == null ? "application/octet-stream" : mimeType);
            file.put("base64", Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP));
            return file;
        }

        private boolean isExcelName(String name) {
            String lowerName = String.valueOf(name).toLowerCase(Locale.ROOT);
            return lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls") || lowerName.endsWith(".csv");
        }

        private String queryDisplayName(Uri uri) {
            try (Cursor cursor = context.getContentResolver().query(uri, null, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (index >= 0) return cursor.getString(index);
                }
            }
            String fallback = uri.getLastPathSegment();
            return fallback == null ? "tabla.xlsx" : fallback;
        }
    }
}
