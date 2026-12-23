package vn.tk23kid.artplay;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Kho trò chơi: bản đóng sẵn trong app + phần tải thêm từ trang TK23KID.
 * Danh sách ban.txt ghi mã băm SHA-256 của từng tệp, nên app chỉ tải tệp đổi và bỏ tệp hỏng.
 * Bản mới chỉ được dùng khi đã tải đủ, và chỉ thay vào lúc trang chính mở lại.
 * Lớp này không dùng gì của Android để thử được trên máy tính.
 */
final class KhoTro {
    static final int APP = 1;
    static final long TOI_DA = 300L * 1024 * 1024;
    private static final Pattern DUONG = Pattern.compile("[a-z0-9][a-z0-9._/-]*"), BAM = Pattern.compile("[0-9a-f]{64}");

    interface Nguon { InputStream mo(String duong) throws IOException; }

    static final class Tep { final String bam; final long co; Tep(String b, long c) { bam = b; co = c; } }

    static final class Ban {
        long so; int app; final Map<String, Tep> tep = new LinkedHashMap<>();

        static Ban doc(byte[] b) throws IOException {
            BufferedReader r = new BufferedReader(new InputStreamReader(new ByteArrayInputStream(b), StandardCharsets.UTF_8));
            if (!"TK-ARTPLAY 1".equals(r.readLine())) throw new IOException("không phải danh sách trò");
            Ban n = new Ban();
            try { n.so = Long.parseLong(sau(r.readLine(), "ban ")); n.app = Integer.parseInt(sau(r.readLine(), "app ")); } catch (NumberFormatException e) { throw new IOException(e); }
            long tong = 0;
            for (String l; (l = r.readLine()) != null; ) {
                if (l.isEmpty()) continue;
                String[] c = l.split(" ", 3);
                if (c.length != 3 || !BAM.matcher(c[0]).matches() || !DUONG.matcher(c[2]).matches() || c[2].contains("..")) throw new IOException("dòng lạ: " + l);
                long co; try { co = Long.parseLong(c[1]); } catch (NumberFormatException e) { throw new IOException(e); }
                if (co < 0 || (tong += co) > TOI_DA) throw new IOException("quá lớn");
                n.tep.put(c[2], new Tep(c[0], co));
            }
            if (!n.tep.containsKey("index.html")) throw new IOException("thiếu trang chính");
            return n;
        }
        private static String sau(String l, String dau) throws IOException { if (l == null || !l.startsWith(dau)) throw new IOException("sai dạng"); return l.substring(dau.length()).trim(); }
    }

    private final File kho, tepBan, tepCho, tepHong;
    private final Nguon goc, mang;
    private final Map<String, String> bamGoc = new HashMap<>();
    private Ban banGoc, hien, cho;

    KhoTro(File thuMuc, Nguon goc, Nguon mang) throws IOException {
        this.goc = goc; this.mang = mang;
        kho = new File(thuMuc, "kho"); tepBan = new File(thuMuc, "ban.txt"); tepCho = new File(thuMuc, "ban-cho.txt"); tepHong = new File(thuMuc, "ban-hong.txt");
        kho.mkdirs();
        banGoc = Ban.doc(het(goc.mo("ban.txt"), 4 << 20));
        for (Map.Entry<String, Tep> e : banGoc.tep.entrySet()) bamGoc.put(e.getValue().bam, e.getKey());
        hien = banGoc;
        Ban b = docTep(tepBan); if (b != null && b.so > hien.so && du(b)) hien = b;
        b = docTep(tepCho); if (b != null && b.so > hien.so && du(b)) cho = b;
    }

    synchronized long soBan() { return hien.so; }
    synchronized boolean coBanCho() { return cho != null; }

    /** Mở một tệp của bản đang dùng; null nếu bản này không có tệp đó. */
    InputStream mo(String duong) throws IOException {
        Tep t; synchronized (this) { t = hien.tep.get(duong); }
        if (t == null) return null;
        String g = bamGoc.get(t.bam);
        return g != null ? goc.mo(g) : new FileInputStream(new File(kho, t.bam));
    }

    /** Hỏi trang TK23KID và tải phần đổi. Trả về true khi có bản mới đã sẵn sàng. */
    boolean capNhat() throws IOException {
        Ban m = Ban.doc(het(mang.mo("ban.txt"), 4 << 20));
        synchronized (this) { if (m.so <= hien.so || m.app > APP || m.so == soHong()) return false; if (cho != null && cho.so >= m.so) return true; }
        for (Map.Entry<String, Tep> e : m.tep.entrySet()) { Tep t = e.getValue(); if (!co(t)) tai(e.getKey(), t); }
        File tam = new File(tepCho.getPath() + ".tam"); ghi(tam, vietLai(m));
        synchronized (this) { doi(tam, tepCho); cho = m; }
        return true;
    }

    /** Gọi khi trang chính sắp mở: chuyển sang bản đã tải xong và dọn tệp không dùng nữa. */
    synchronized boolean apDung() {
        if (cho == null) return false;
        if (!du(cho)) { cho = null; tepCho.delete(); return false; }
        if (tepBan.exists() && !tepBan.delete()) return false;
        if (!tepCho.renameTo(tepBan)) return false;
        hien = cho; cho = null; don(); return true;
    }

    /** Bản tải về không mở được: bỏ hẳn bản đó, quay lại bản đóng sẵn. */
    synchronized boolean quayLai() {
        if (hien == banGoc) return false;
        try { ghi(tepHong, Long.toString(hien.so).getBytes(StandardCharsets.UTF_8)); } catch (IOException ignored) { }
        tepBan.delete(); hien = banGoc; don(); return true;
    }

    private long soHong() { try { return tepHong.exists() ? Long.parseLong(new String(het(new FileInputStream(tepHong), 64), StandardCharsets.UTF_8).trim()) : -1; } catch (Exception e) { return -1; } }
    private void don() { Set<String> giu = new HashSet<>(); for (Tep t : hien.tep.values()) giu.add(t.bam); File[] f = kho.listFiles(); if (f != null) for (File x : f) if (!giu.contains(x.getName())) x.delete(); }
    private boolean co(Tep t) { return bamGoc.containsKey(t.bam) || new File(kho, t.bam).length() == t.co && new File(kho, t.bam).exists(); }
    private boolean du(Ban b) { for (Tep t : b.tep.values()) if (!co(t)) return false; return true; }
    private Ban docTep(File f) { try { return f.exists() ? Ban.doc(het(new FileInputStream(f), 4 << 20)) : null; } catch (IOException e) { f.delete(); return null; } }

    private void tai(String duong, Tep t) throws IOException {
        File tam = new File(kho, t.bam + ".tam");
        try (InputStream i = mang.mo(duong + "?v=" + t.bam.substring(0, 12)); FileOutputStream o = new FileOutputStream(tam)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256"); byte[] b = new byte[32768]; long n = 0;
            for (int k; (k = i.read(b)) > 0; ) { if ((n += k) > t.co) throw new IOException("tệp dài hơn dự kiến: " + duong); md.update(b, 0, k); o.write(b, 0, k); }
            o.getFD().sync();
            StringBuilder s = new StringBuilder(); for (byte x : md.digest()) s.append(String.format("%02x", x));
            if (!s.toString().equals(t.bam)) throw new IOException("tệp không khớp mã: " + duong);
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); } catch (IOException e) { tam.delete(); throw e; }
        doi(tam, new File(kho, t.bam));
    }

    private static byte[] vietLai(Ban m) { StringBuilder s = new StringBuilder("TK-ARTPLAY 1\nban " + m.so + "\napp " + m.app + "\n"); for (Map.Entry<String, Tep> e : m.tep.entrySet()) s.append(e.getValue().bam).append(' ').append(e.getValue().co).append(' ').append(e.getKey()).append('\n'); return s.toString().getBytes(StandardCharsets.UTF_8); }
    private static void ghi(File f, byte[] b) throws IOException { try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); o.getFD().sync(); } }
    private static void doi(File a, File b) throws IOException { if (b.exists()) b.delete(); if (!a.renameTo(b)) throw new IOException("không đổi tên được " + a); }
    static byte[] het(InputStream i, int toiDa) throws IOException { try (InputStream x = i; ByteArrayOutputStream o = new ByteArrayOutputStream()) { byte[] b = new byte[16384]; for (int k; (k = x.read(b)) > 0; ) { o.write(b, 0, k); if (o.size() > toiDa) throw new IOException("quá dài"); } return o.toByteArray(); } }
}
