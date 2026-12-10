# Brand & Logo Guidelines — JadiKuis

Dokumen ini berisi spesifikasi visual resmi untuk identitas **JadiKuis** (*Document to Interactive Quiz Platform*) agar konsisten di seluruh tampilan aplikasi web (Next.js / Tailwind CSS), *favicon*, *landing page*, hingga materi promosi.

---

## 1. Filosofi & Anatomi Logo

Logo **JadiKuis** dirancang dengan pendekatan **ultra-simpel, geometris, dan ramah** agar nyaman dipadukan dengan tema aplikasi yang dominan putih.

* **Wadah (*Container*):** Kotak bersudut membulat (*rounded square / squircle*) berwarna biru cerah yang memberi kesan modern, rapi, dan tepercaya.
* **Monogram "J":** Garis lengkung putih bersih di bagian bawah sebagai inisial **JadiKuis**.
* **Tanda Centang (*Checkmark*):** Aksen hijau emerald di bagian atas lengkungan "J", melambangkan kuis, jawaban benar, serta proses konversi instan dan *AI grading*.
* **Wordmark:** Teks `JadiKuis` tanpa spasi dengan pembedaan ketebalan huruf (*weight contrast*) dan titik huruf `i` standar agar tetap bersih, klasik, dan mudah terbaca di berbagai ukuran.

---

## 2. Palet Warna (*Color Palette*)

Palet warna dirancang untuk kontras tinggi di atas latar belakang putih (`#FFFFFF`).

| Peran Warna | Nama Warna | HEX | RGB | Padanan Tailwind CSS | Penggunaan Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Primary** | Vibrant Blue | `#1D63FF` | `29, 99, 255` | `bg-[#1D63FF]` (dekat `blue-600`) | Latar belakang ikon logo, tombol utama (CTA), elemen interaktif aktif |
| **Accent** | Emerald Check | `#10B981` | `16, 185, 129` | `emerald-500` | Tanda centang pada ikon, indikator jawaban benar, status sukses |
| **Text / Wordmark** | Deep Slate | `#0F172A` | `15, 23, 42` | `slate-900` | Teks logo `JadiKuis`, *heading* utama, teks soal |
| **Secondary Text** | Muted Slate | `#64748B` | `100, 116, 139` | `slate-500` | *Tagline*, subjudul, label metadata |
| **Background** | Pure White | `#FFFFFF` | `255, 255, 255` | `white` | Latar belakang utama aplikasi & halaman ujian |
| **Surface** | Soft Gray | `#F8FAFC` | `248, 250, 252` | `slate-50` | Kartu (*card*), *sidebar*, area *upload* dokumen |

### Tips Implementasi CSS Variables (`globals.css`)
```css
:root {
  --brand-primary: #1D63FF;
  --brand-accent: #10B981;
  --brand-dark: #0F172A;
  --brand-muted: #64748B;
  --brand-bg: #FFFFFF;
}
```

---

## 3. Tipografi (*Typography*)

*Wordmark* **JadiKuis** menggunakan jenis huruf *geometric sans-serif* modern dengan lengkungan yang bersih dan ramah.

### Font Utama (Rekomendasi Google Fonts)
* **Font Family:** **Plus Jakarta Sans** (Alternatif terdekat: **Outfit** atau **Poppins**)
* **Penulisan:** `JadiKuis` (PascalCase, tanpa spasi)
* **Detail Huruf `i`:** Menggunakan titik bulat biasa (bukan centang) agar konsisten dan minimalis.

### Pembagian Ketebalan (*Font Weight*)
* **`Jadi`**: Medium (`500`) — *Letter-spacing:* `-0.02em`
* **`Kuis`**: Bold (`700`) atau ExtraBold (`800`) — *Letter-spacing:* `-0.03em`

### Implementasi di Next.js (`next/font/google`)
```tsx
import { Plus_Jakarta_Sans } from "next/font/google";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
});
```

---

## 4. Variasi & Ukuran Minimum

Gunakan variasi logo yang sesuai dengan ruang yang tersedia:

1. **Horizontal Lockup (Ikon + Wordmark):**
   * Digunakan untuk *Navbar* aplikasi, *header* *landing page*, dan dokumen PDF/invoice.
   * Jarak (*gap*) antara ikon dan teks: sekitar `0.5x` lebar ikon (misal: ikon `32px`, jarak `12px–16px`).
2. **Stacked Lockup (Ikon di atas Wordmark):**
   * Digunakan untuk halaman *Login/Register*, *splash screen*, atau *thumbnail* media sosial (*Open Graph*).
3. **Icon Only (App Icon / Favicon):**
   * Digunakan untuk tab browser dan ikon aplikasi.
   * **Ukuran Minimum:**
     * *Favicon* standar: `16x16px` dan `32x32px`
     * *Apple Touch Icon*: `180x180px`
     * *Border Radius* kotak ikon: sekitar `22% – 25%` dari lebar total ikon (contoh: pada ukuran `32px`, gunakan `rounded-lg` / `8px`).

---

## 5. Aturan Penggunaan (*Do's & Don'ts*)

### Yang Dianjurkan (*Do's*)
* Gunakan di atas latar belakang putih bersih (`#FFFFFF`) atau abu-abu sangat terang (`#F8FAFC`).
* Pertahankan ruang kosong (*clear space*) di sekeliling logo minimal sebesar tinggi huruf `i` pada *wordmark*.
* Untuk mode gelap (*dark mode*) di masa mendatang, ubah warna teks `JadiKuis` menjadi putih (`#FFFFFF`) sambil mempertahankan ikon biru dan centang hijau.

### Yang Dihindari (*Don'ts*)
* Jangan mengubah proporsi (menarik/memipihkan) ikon maupun teks.
* Jangan menambahkan bayangan (*drop shadow*) berat atau gradasi berlebihan pada ikon.
* Jangan meletakkan ikon biru langsung di atas latar belakang berwarna gelap atau ramai tanpa kontras yang jelas.
* Jangan mengubah huruf `K` menjadi huruf kecil (`Jadikuis`) atau memisahkan dengan spasi (`Jadi Kuis`) pada *wordmark* resmi.