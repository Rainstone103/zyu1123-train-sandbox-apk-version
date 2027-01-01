package io.github.zyu1123.trainsandbox;

import android.content.ContentResolver;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * The folder in which the layouts are kept as files, for the page that the desktop
 * application used to serve from Node. It is the same contract: every layout is a
 * JSON file, and what is not a layout is nobody's business.
 *
 * By default the folder is the application's own external files directory. The
 * "change place" button moves it to any folder the system's folder picker hands
 * over, kept as a persistable tree URI.
 */
final class LayoutStore {
    private static final String TAG = "TrainSandbox";
    private static final String PREFS = "train-sandbox-bridge";
    private static final String KEY_TREE = "tree";
    private static final String KEY_DOC = "doc";
    private static final String KEY_LABEL = "label";
    private static final String MIME_JSON = "application/json";
    private static final String MIME_DIR = DocumentsContract.Document.MIME_TYPE_DIR;
    private static final long TOO_LARGE = 20_000_000L;
    private static final String OWN = "火车沙盘布局";
    private static final Pattern MARK = Pattern.compile("^\\uFEFF?\\s*\\{\\s*\"app\"\\s*:\\s*\"train-sandbox\"");

    private final Context context;
    private final ContentResolver resolver;
    private final SharedPreferences prefs;
    private final File usual;

    LayoutStore(Context context) {
        this.context = context.getApplicationContext();
        this.resolver = this.context.getContentResolver();
        this.prefs = this.context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        File external = this.context.getExternalFilesDir(null);
        if (external == null) {
            external = new File(Environment.getExternalStorageDirectory(), "Android/data/" + this.context.getPackageName() + "/files");
        }
        this.usual = new File(external, "layouts");
        migrateLegacy();
        cleanTemporary();
    }

    /**
     * Transition version: read layouts left in the old internal folder or an old SAF folder, copy them
     * into Android/data, and from then on write only there. If the old folder cannot be read, it stays
     * as a read-only source and new layouts still go to Android/data.
     */
    private void migrateLegacy() {
        try {
            File internal = new File(context.getFilesDir(), "layouts");
            if (!internal.getAbsolutePath().equals(usual.getAbsolutePath()) && internal.isDirectory()) {
                for (Entry entry : listDirect(internal)) {
                    File copy = new File(usual, entry.name);
                    if (!copy.exists()) writeDirect(entry.name, entry.text, null);
                }
            }
        } catch (Throwable error) {
            Log.w(TAG, "could not copy the internal layouts", error);
        }
        Uri oldTree = tree();
        if (oldTree == null) return;
        try {
            for (Entry entry : listSaf(oldTree, folderDoc(oldTree))) {
                File copy = new File(usual, entry.name);
                if (!copy.exists()) writeDirect(entry.name, entry.text, null);
            }
            prefs.edit().remove(KEY_TREE).remove(KEY_DOC).remove(KEY_LABEL).apply();
        } catch (Throwable error) {
            Log.w(TAG, "could not copy the old folder; it remains readable", error);
        }
    }

    /** Files left behind by a write that was cut off are of use to nobody. */
    private void cleanTemporary() {
        try {
            File[] files = usual.listFiles();
            if (files == null) return;
            for (File file : files) {
                String name = file.getName();
                if (file.isFile() && name.startsWith(".") && name.endsWith(".tmp")) file.delete();
            }
        } catch (Throwable ignored) {
            /* nothing to clean, or no leave to clean it */
        }
    }

    // ---- what counts as a layout, and as a name -----------------------------------------------

    private static boolean validName(String name) {
        if (name == null || name.length() <= 5) return false;
        if (name.startsWith(".")) return false;
        if (name.indexOf('/') >= 0 || name.indexOf('\\') >= 0) return false;
        return name.toLowerCase(Locale.ROOT).endsWith(".json");
    }

    private static boolean alike(String a, String b) {
        return a.equalsIgnoreCase(b);
    }

    private static String norm(String name) {
        return name.toLowerCase(Locale.ROOT);
    }

    private static String freeName(String name, Set<String> taken) {
        String stem = name.substring(0, name.length() - 5);
        String ext = name.substring(name.length() - 5);
        for (int n = 1; n < 100_000; n++) {
            String free = n == 1 ? name : stem + " " + n + ext;
            if (!taken.contains(norm(free))) return free;
        }
        return name;
    }

    private static boolean looksLikeLayout(String text) {
        if (text == null || text.isEmpty()) return false;
        String head = text.length() > 8192 ? text.substring(0, 8192) : text;
        return MARK.matcher(head).find();
    }

    private static boolean litter(String name) {
        if (name.startsWith(".")) return true;
        return name.equalsIgnoreCase("desktop.ini") || name.equalsIgnoreCase("thumbs.db");
    }

    // ---- the current place ---------------------------------------------------------------

    private Uri tree() {
        String saved = prefs.getString(KEY_TREE, null);
        return saved == null ? null : Uri.parse(saved);
    }

    private String folderDoc(Uri tree) {
        String saved = prefs.getString(KEY_DOC, null);
        return saved != null ? saved : DocumentsContract.getTreeDocumentId(tree);
    }

    String currentPath() {
        return usual.getAbsolutePath();
    }

    private static String human(String docId) {
        int colon = docId.indexOf(':');
        String volume = colon >= 0 ? docId.substring(0, colon) : "";
        String path = colon >= 0 ? docId.substring(colon + 1) : docId;
        if ("primary".equals(volume)) return "内部存储/" + path;
        if (volume.isEmpty()) return path;
        return volume + "/" + path;
    }

    // ---- listing -------------------------------------------------------------------------

    /** One file of the folder, as the page knows it. The text is null if it could not be read. */
    private static final class Entry {
        final String name;
        final String text;

        Entry(String name, String text) {
            this.name = name;
            this.text = text;
        }
    }

    /** One child of a SAF folder. */
    private static final class Child {
        final Uri uri;
        final String id;
        final String name;
        final String mime;
        final long size;

        Child(Uri uri, String id, String name, String mime, long size) {
            this.uri = uri;
            this.id = id;
            this.name = name;
            this.mime = mime;
            this.size = size;
        }

        boolean dir() {
            return MIME_DIR.equals(mime);
        }
    }

    private List<Child> children(Uri tree, String parentDoc) throws IOException {
        Uri uri = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentDoc);
        String[] columns = {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE,
        };
        List<Child> out = new ArrayList<>();
        Cursor cursor = null;
        try {
            cursor = resolver.query(uri, columns, null, null, null);
            if (cursor == null) throw new IOException("folder cannot be listed");
            while (cursor.moveToNext()) {
                String id = cursor.getString(0);
                String name = cursor.getString(1);
                String mime = cursor.getString(2);
                long size = cursor.isNull(3) ? -1 : cursor.getLong(3);
                if (id == null || name == null) continue;
                Uri child = DocumentsContract.buildDocumentUriUsingTree(tree, id);
                out.add(new Child(child, id, name, mime == null ? "" : mime, size));
            }
        } catch (SecurityException e) {
            throw new IOException("folder cannot be listed", e);
        } finally {
            if (cursor != null) cursor.close();
        }
        return out;
    }

    private String displayNameOf(Uri uri) {
        Cursor cursor = null;
        try {
            cursor = resolver.query(uri, new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null);
            if (cursor != null && cursor.moveToFirst()) return cursor.getString(0);
        } catch (Throwable ignored) {
            /* fall back to the id */
        } finally {
            if (cursor != null) cursor.close();
        }
        return uri.getLastPathSegment();
    }

    /** The text of a stream, or null if it is too large to be a layout. */
    private static String readLimited(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16_384];
        long total = 0;
        int n;
        while ((n = in.read(buffer)) > 0) {
            total += n;
            if (total > TOO_LARGE) return null;
            out.write(buffer, 0, n);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    private String readUri(Uri uri) throws IOException {
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in == null) throw new IOException("cannot read");
            return readLimited(in);
        }
    }

    private List<Entry> listDirect(File dir) throws IOException {
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("cannot make the folder");
        File[] files = dir.listFiles();
        if (files == null) throw new IOException("folder cannot be listed");
        List<Entry> out = new ArrayList<>();
        for (File file : files) {
            if (!file.isFile()) continue;
            String name = file.getName();
            if (!validName(name)) continue;
            if (file.length() >= TOO_LARGE) continue;
            String text;
            try (InputStream in = new FileInputStream(file)) {
                text = readLimited(in);
            } catch (IOException e) {
                text = null;
            }
            if (text == null) continue;
            if (looksLikeLayout(text)) out.add(new Entry(name, text));
        }
        return out;
    }

    private List<Entry> listSaf(Uri tree, String folderDoc) throws IOException {
        List<Entry> out = new ArrayList<>();
        for (Child child : children(tree, folderDoc)) {
            if (child.dir() || !validName(child.name)) continue;
            if (child.size >= TOO_LARGE) continue;
            String text;
            try {
                text = readUri(child.uri);
            } catch (SecurityException e) {
                throw new IOException("folder cannot be read", e);
            } catch (IOException e) {
                text = null;
            }
            if (text == null) continue;
            if (looksLikeLayout(text)) out.add(new Entry(child.name, text));
        }
        return out;
    }

    private List<Entry> list() throws IOException {
        List<Entry> out = new ArrayList<>();
        Uri tree = tree();
        if (tree != null) {
            try {
                out.addAll(listSaf(tree, folderDoc(tree)));
            } catch (Throwable error) {
                Log.w(TAG, "could not read the old folder", error);
            }
        }
        List<Entry> fresh = listDirect(usual);
        Set<String> names = new HashSet<>();
        for (Entry entry : fresh) names.add(norm(entry.name));
        out.removeIf((entry) -> names.contains(norm(entry.name)));
        out.addAll(fresh);
        return out;
    }

    /** What the page's layoutFolder.read() gets. */
    String readJson() {
        JSONObject out = new JSONObject();
        String path = currentPath();
        try {
            List<Entry> entries = list();
            JSONArray files = new JSONArray();
            for (Entry entry : entries) {
                JSONObject file = new JSONObject();
                file.put("name", entry.name);
                file.put("text", entry.text == null ? JSONObject.NULL : entry.text);
                files.put(file);
            }
            out.put("path", path);
            out.put("shut", false);
            out.put("files", files);
        } catch (Throwable e) {
            try {
                out.put("path", path);
                out.put("shut", true);
                out.put("files", new JSONArray());
            } catch (Throwable ignored) {
                return "{\"path\":\"\",\"shut\":true,\"files\":[]}";
            }
        }
        return out.toString();
    }

    // ---- writing and removing ------------------------------------------------------------

    private boolean writeFile(File file, String text) {
        File dir = file.getParentFile();
        if (dir == null) return false;
        File temp = new File(dir, "." + file.getName() + "." + UUID.randomUUID() + ".tmp");
        try {
            try (FileOutputStream out = new FileOutputStream(temp)) {
                out.write(text.getBytes(StandardCharsets.UTF_8));
                out.flush();
                out.getFD().sync();
            }
            if (temp.renameTo(file)) return true;
            // Some storage will not put one file over another in a single step.
            if (file.exists() && !file.delete()) {
                temp.delete();
                return false;
            }
            if (temp.renameTo(file)) return true;
            temp.delete();
            return false;
        } catch (IOException e) {
            temp.delete();
            return false;
        }
    }

    private Child findChild(List<Child> children, String name) {
        for (Child child : children) {
            if (alike(child.name, name)) return child;
        }
        return null;
    }

    private Map<String, Child> byName(List<Child> children) {
        Map<String, Child> out = new HashMap<>();
        for (Child child : children) out.put(norm(child.name), child);
        return out;
    }

    private String writeDirect(String name, String text, String old) throws IOException {
        if (!usual.exists() && !usual.mkdirs()) throw new IOException("cannot make the folder");
        File[] files = usual.listFiles();
        if (files == null) throw new IOException("folder cannot be listed");
        Set<String> taken = new HashSet<>();
        File oldFile = null;
        for (File file : files) {
            taken.add(norm(file.getName()));
            if (old != null && alike(file.getName(), old) && file.isFile()) oldFile = file;
        }
        String target;
        if (oldFile != null && alike(name, oldFile.getName())) target = oldFile.getName();
        else target = freeName(name, taken);
        File out = new File(usual, target);
        if (!writeFile(out, text)) return null;
        if (oldFile != null && !alike(target, oldFile.getName())) {
            // If it cannot be taken away it is there twice, which is better than gone.
            oldFile.delete();
        }
        return target;
    }

    private boolean writeUri(Uri uri, String text) throws IOException {
        OutputStream out;
        try {
            out = resolver.openOutputStream(uri, "wt");
        } catch (Exception e) {
            // Some folders only know how to open a file for writing whole.
            out = resolver.openOutputStream(uri, "w");
        }
        if (out == null) throw new IOException("cannot write");
        try (OutputStream stream = out) {
            stream.write(text.getBytes(StandardCharsets.UTF_8));
            stream.flush();
        }
        return true;
    }

    private String writeSaf(Uri tree, String folderDoc, String name, String text, String old) throws IOException {
        Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, folderDoc);
        List<Child> children = children(tree, folderDoc);
        Map<String, Child> existing = byName(children);
        Child oldChild = old == null ? null : existing.get(norm(old));
        String target;
        if (oldChild != null && !oldChild.dir() && alike(name, oldChild.name)) {
            writeUri(oldChild.uri, text);
            return oldChild.name;
        }
        target = freeName(name, existing.keySet());
        Child clash = existing.get(norm(target));
        if (clash != null) return null;
        Uri created = DocumentsContract.createDocument(resolver, parent, MIME_JSON, target);
        if (created == null) return null;
        try {
            writeUri(created, text);
        } catch (Throwable e) {
            try {
                DocumentsContract.deleteDocument(resolver, created);
            } catch (Throwable ignored) {
                /* it stays, empty; better than the old one being gone */
            }
            if (e instanceof IOException) throw (IOException) e;
            throw new IOException("cannot write", e);
        }
        String actual = displayNameOf(created);
        if (actual == null || actual.isEmpty()) actual = target;
        if (oldChild != null && !alike(actual, oldChild.name)) {
            try {
                DocumentsContract.deleteDocument(resolver, oldChild.uri);
            } catch (Throwable ignored) {
                /* the old one stays, and is there twice */
            }
        }
        return actual;
    }

    /** The page's layoutFolder.write(). Returns the name it got, or null. */
    String write(String name, String text, String old) {
        if (text == null || !validName(name)) return null;
        if (old != null && !validName(old)) return null;
        try {
            return writeDirect(name, text, old);
        } catch (Throwable e) {
            Log.w(TAG, "could not write a layout", e);
            return null;
        }
    }

    /** The page's layoutFolder.remove(). Returns whether it is gone. */
    boolean remove(String name) {
        if (!validName(name)) return false;
        try {
            boolean gone = true;
            if (usual.exists()) {
                File[] files = usual.listFiles();
                if (files != null) {
                    for (File one : files) {
                        if (alike(one.getName(), name) && one.isFile()) gone = one.delete();
                    }
                }
            }
            Uri oldTree = tree();
            if (oldTree != null) deleteFromOld(oldTree, folderDoc(oldTree), name);
            return gone;
        } catch (Throwable e) {
            Log.w(TAG, "could not remove a layout", e);
            return false;
        }
    }

    // ---- taking all of them to another folder ---------------------------------------------

    private boolean deleteFromOld(Uri oldTree, String oldDoc, String name) {
        try {
            List<Child> children = children(oldTree, oldDoc);
            Child child = findChild(children, name);
            return child == null || DocumentsContract.deleteDocument(resolver, child.uri);
        } catch (Throwable e) {
            return false;
        }
    }

    /**
     * Moves all layouts into the tree URI that the system's folder picker has just returned.
     * Returns either {"path":..., "count":n} or {"trouble":...}.
     */
    JSONObject moveTo(Uri pickedTree) {
        JSONObject result = new JSONObject();
        try {
            result.put("trouble", "此版本不能更改存储位置");
        } catch (Throwable ignored) {
            /* nothing to say */
        }
        return result;
    }

    JSONObject moveToOld(Uri pickedTree) {
        JSONObject result = new JSONObject();
        List<String> made = new ArrayList<>();
        String oldTree = prefs.getString(KEY_TREE, null);
        String oldDoc = prefs.getString(KEY_DOC, null);
        Uri targetTree = pickedTree;
        String targetDoc = null;
        Uri parentUri = null;
        try {
            String rootDoc = DocumentsContract.getTreeDocumentId(targetTree);
            targetDoc = rootDoc;
            List<Child> rootChildren = children(targetTree, rootDoc);
            boolean empty = true;
            for (Child child : rootChildren) {
                if (!litter(child.name)) {
                    empty = false;
                    break;
                }
            }
            boolean hasLayouts = false;
            for (Child child : rootChildren) {
                if (child.dir() || !validName(child.name) || child.size >= TOO_LARGE) continue;
                try {
                    String text = readUri(child.uri);
                    if (looksLikeLayout(text)) {
                        hasLayouts = true;
                        break;
                    }
                } catch (Throwable ignored) {
                    /* an unreadable file says nothing about the others */
                }
            }
            String rootLabel = human(rootDoc);
            String last = rootLabel;
            int slash = last.lastIndexOf('/');
            if (slash >= 0) last = last.substring(slash + 1);
            boolean own = OWN.equals(last);
            if (!(empty || hasLayouts || own)) {
                Child folder = null;
                for (Child child : rootChildren) {
                    if (child.dir() && OWN.equals(child.name)) {
                        folder = child;
                        break;
                    }
                }
                if (folder == null) {
                    Uri rootUri = DocumentsContract.buildDocumentUriUsingTree(targetTree, rootDoc);
                    Uri created = DocumentsContract.createDocument(resolver, rootUri, MIME_DIR, OWN);
                    if (created == null) throw new IOException("cannot make the folder");
                    targetDoc = DocumentsContract.getDocumentId(created);
                } else {
                    targetDoc = folder.id;
                }
            }
            String label = human(targetDoc);
            if (targetDoc.equals(rootDoc) && !OWN.equals(last)) label = rootLabel;
            else if (!OWN.equals(last)) label = rootLabel + "/" + OWN;
            else label = rootLabel;
            parentUri = DocumentsContract.buildDocumentUriUsingTree(targetTree, targetDoc);

            // The same folder as the one they are already in.
            Uri currentTree = tree();
            if (currentTree != null && currentTree.equals(targetTree) && targetDoc.equals(folderDoc(currentTree))) {
                result.put("trouble", "布局本来就存在那里");
                return result;
            }

            // Can anything be written there? Put down a small file and take it away again.
            String probe = "." + UUID.randomUUID() + ".tmp";
            Uri madeProbe = DocumentsContract.createDocument(resolver, parentUri, MIME_JSON, probe);
            if (madeProbe == null) throw new IOException("cannot write");
            try {
                DocumentsContract.deleteDocument(resolver, madeProbe);
            } catch (Throwable ignored) {
                /* it is one more hidden file; the move can go on */
            }

            // The layouts that are in the folder that is being left.
            List<Entry> entries = list();
            List<Child> there = children(targetTree, targetDoc);
            Map<String, Child> existing = byName(there);
            try {
                for (Entry entry : entries) {
                    if (entry.text == null) throw new IOException("cannot read a layout");
                    Child same = existing.get(norm(entry.name));
                    if (same != null && !same.dir() && same.size < TOO_LARGE) {
                        String theirs = null;
                        try {
                            theirs = readUri(same.uri);
                        } catch (Throwable ignored) {
                            /* then it is not the same */
                        }
                        if (entry.text.equals(theirs)) continue;
                    }
                    String free = freeName(entry.name, existing.keySet());
                    Uri created = DocumentsContract.createDocument(resolver, parentUri, MIME_JSON, free);
                    if (created == null) throw new IOException("cannot write");
                    try {
                        writeUri(created, entry.text);
                    } catch (Throwable e) {
                        try {
                            DocumentsContract.deleteDocument(resolver, created);
                        } catch (Throwable ignored) {
                            /* it stays empty */
                        }
                        throw new IOException("cannot write", e);
                    }
                    String actual = displayNameOf(created);
                    if (actual == null || actual.isEmpty()) actual = free;
                    made.add(actual);
                    existing.put(norm(actual), new Child(created, DocumentsContract.getDocumentId(created), actual, MIME_JSON, -1));
                }

                if (!prefs.edit().putString(KEY_TREE, targetTree.toString()).putString(KEY_DOC, targetDoc).putString(KEY_LABEL, label).commit()) {
                    throw new IOException("cannot remember the folder");
                }
            } catch (Throwable e) {
                // Leave no half a move behind.
                try {
                    List<Child> cleanup = children(targetTree, targetDoc);
                    for (String name : made) {
                        Child child = findChild(cleanup, name);
                        if (child != null) {
                            try {
                                DocumentsContract.deleteDocument(resolver, child.uri);
                            } catch (Throwable ignored) {
                                /* nothing more to do */
                            }
                        }
                    }
                } catch (Throwable ignored) {
                    /* nothing more to do */
                }
                throw e;
            }

            // Now that all of them are there, take them away from where they were.
            for (Entry entry : entries) {
                if (oldTree == null) {
                    File file = new File(usual, entry.name);
                    //noinspection ResultOfMethodCallIgnored
                    file.delete();
                } else {
                    deleteFromOld(Uri.parse(oldTree), oldDoc != null ? oldDoc : DocumentsContract.getTreeDocumentId(Uri.parse(oldTree)), entry.name);
                }
            }
            result.put("path", label);
            result.put("count", entries.size());
        } catch (Throwable e) {
            Log.w(TAG, "could not move the layouts", e);
            try {
                result.remove("path");
                if (e instanceof SecurityException) result.put("trouble", "那个文件夹写不进去");
                else if (e instanceof IOException) result.put("trouble", "那个文件夹写不进去");
                else result.put("trouble", "出了点问题（" + e + "）");
            } catch (Throwable ignored) {
                /* nothing can be said either */
            }
        }
        return result;
    }
}
