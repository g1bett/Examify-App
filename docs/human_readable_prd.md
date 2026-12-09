# Product Requirements Document (PRD): Examify

**Versi:** 1.1 (MVP Hackathon - Revised)  
**Nama Produk:** Examify  
**Tagline:** Ubah Foto Kertas & Dokumen Soal Menjadi Simulasi Tryout CBT Berbasis AI dalam Hitungan Detik.

---

## 1. Problem Statement & Goals

### Problem Statement
Pelajar dan mahasiswa sering memiliki kumpulan soal latihan dalam bentuk fisik (foto kertas, lembar fotokopian, atau buku cetak) maupun file statis (PDF/dokumen). Namun, mereka kesulitan mengubah soal-soal tersebut menjadi simulasi ujian berbasis komputer (CBT) yang interaktif, memiliki pengatur waktu (*timer*), serta menyediakan pembahasan otomatis apabila sumber soal aslinya tidak memiliki kunci jawaban atau pembahasan.

### Goals
1. **Otomatisasi Konversi Soal:** Membangun webapp **Examify** yang mengonversi foto kertas soal, file PDF, atau teks soal menjadi paket tryout interaktif menggunakan AI dalam hitungan detik.
2. **Dukungan Multi-Tipe Soal:** Mendukung 3 tipe soal standar ujian modern (seperti UTBK-SNBT):
   * Pilihan Ganda Tunggal (*Single Choice*)
   * Pilihan Ganda Kompleks / Lebih dari 1 jawaban (*Multiple Choice*)
   * Isian Singkat (*Short Answer*)
3. **Komparasi Jawaban Transparan:** Menampilkan perbandingan berdampingan antara **Jawaban File Soal** (jika terdeteksi di sumber asli) dan **Jawaban AI + Pembahasan** (selalu dibuat oleh AI).
4. **Penilaian Cerdas & Riwayat Skor:** Menyediakan koreksi otomatis berbasis AI khusus untuk tipe soal Isian Singkat pada Mode Ujian guna menghitung persentase skor akhir secara akurat, serta menyimpan riwayat nilai pengerjaan pengguna.
5. **Monetisasi Terintegrasi & Kontrol Distribusi:** Menerapkan sistem kuota (koin) dengan 2 kuota gratis untuk pengguna baru, pembelian kuota otomatis via *payment gateway*, serta batas distribusi berbagi (*share*) 10 pengguna per tryout yang dapat diperluas menggunakan kuota.

---

## 2. Target Users
* **Pelajar SMA / Pejuang UTBK-SNBT & Kedinasan:** Membutuhkan simulasi CBT dengan format soal terbaru (pilihan ganda kompleks & isian singkat) dari kumpulan soal latihan mandiri maupun *try out* fisik.
* **Mahasiswa:** Ingin mengubah latihan soal ujian atau diktat kuliah menjadi kuis interaktif untuk belajar mandiri maupun belajar kelompok.
* **Tutor / Mentor Belajar:** Ingin mendigitalkan soal buatan sendiri atau modul bimbingan belajar dengan cepat dan membagikannya kepada murid via kode unik 6 digit.

---

## 3. User Stories
* **Onboarding & Saldo Gratis:** Sebagai *pengguna baru*, saya ingin langsung mendapatkan 2 kuota gratis setelah mendaftar akun, agar saya bisa langsung mencoba membuat paket tryout pertama saya.
* **AI Tryout Generator:** Sebagai *pengguna*, saya ingin mengunggah foto kertas soal, file PDF, atau menempel teks soal, agar AI menyusunnya secara otomatis menjadi paket tryout digital interaktif tanpa perlu mengetik ulang.
* **Mode Belajar Fleksibel & Riwayat Nilai:** Sebagai *pengguna*, saya ingin memilih antara **Mode Latihan** (tanpa waktu, cek pembahasan per nomor) atau **Mode Ujian** (dengan *timer*, evaluasi skor akhir, dan riwayat nilai tersimpan), agar saya bisa memantau perkembangan belajar.
* **Komparasi Jawaban:** Sebagai *pengguna*, saya ingin melihat perbandingan antara kunci jawaban asli dari file (jika ada) dengan jawaban beserta pembahasan dari AI, agar saya mendapatkan referensi penyelesaian yang akurat dan lengkap.
* **Berbagi Soal Terkendali:** Sebagai *pengguna*, saya ingin membagikan paket tryout saya via kode unik 6 digit hingga ke 10 orang teman secara default, dan dapat menambah kapasitas +10 orang lagi menggunakan 1 kuota jika dibutuhkan.
* **Pembelian Kuota (Top Up):** Sebagai *pengguna*, saya ingin membeli tambahan kuota tryout (1, 10, atau 20 kuota) dengan harga terjangkau melalui pembayaran digital terintegrasi, agar saldo kuota saya otomatis bertambah begitu transaksi berhasil.

---

## 4. Functional & Non-Functional Requirements

### Functional Requirements (FR)
1. **Autentikasi & Saldo Awal:**
   * Fitur Registrasi (*Sign Up*) dan Masuk (*Login*) pengguna.
   * Setiap akun yang baru terdaftar secara otomatis mendapatkan saldo awal sebanyak **2 kuota gratis** (`credits = 2`).
2. **Navigasi Sidebar:**
   * Menu navigasi utama di sisi kiri layar:
     * `Home`: Halaman penjelasan produk dan tutorial langkah demi langkah cara menggunakan Examify.
     * `My Tryout`: Menampilkan daftar paket tryout milik pengguna dalam bentuk kartu kotak (*grid*). Jika masih kosong, tampilkan pesan *"Belum ada tryout"*. Dilengkapi tombol utama `+ Add Tryout`.
     * `Shared Tryout`: Halaman untuk memasukkan kode unik 6 digit milik pengguna lain agar dapat mengakses dan mengerjakan paket tryout tersebut.
   * Informasi sisa kuota pengguna dan tombol `Beli Kuota` (*Top Up*) yang mudah diakses.
3. **Alur Add Tryout & Ekstraksi AI:**
   * Memeriksa ketersediaan kuota pengguna (`credits >= 1`). Jika kuota `0`, arahkan pengguna ke jendela pembelian kuota.
   * Pengguna dapat mengunggah file soal (foto JPG/PNG/WEBP atau PDF, maks. 4 MB) **dan/atau** menempel teks soal secara langsung.
   * Menampilkan animasi *loading* bertahap saat AI memproses soal ke dalam *template* CBT.
   * AI mengekstrak soal ke 3 tipe jawaban (*Single Choice*, *Multiple Choice*, *Short Answer*), menghasilkan `Jawaban AI` + `Pembahasan`, serta mengekstrak `Jawaban File Soal` jika tersedia di sumber asli.
   * Jika AI mendeteksi soal merujuk pada gambar/grafik yang tidak dapat dirender sebagai teks, AI menambahkan catatan: `"[Catatan: Soal ini merujuk pada gambar/grafik di dokumen asli]"`.
   * Mengurangi 1 kuota pengguna secara atomik setelah paket tryout berhasil dibuat dan menyimpannya ke `My Tryout`.
4. **Manajemen, Aksi & Riwayat Paket Tryout:**
   * Saat kartu paket tryout di `My Tryout` diklik, tampilkan:
     * **Rename:** Mengubah nama/judul paket tryout.
     * **Share & Kapasitas:** Menampilkan kode unik 6 digit (dengan tombol salin), indikator kuota *share* (`X / Y orang`), dan tombol **+10 Kapasitas Share (1 Kuota)**.
     * **Mode Latihan:** Mengerjakan soal tanpa batas waktu, dilengkapi tombol *Lihat Solusi* per soal.
     * **Mode Ujian:** Mengatur durasi waktu ujian, mengerjakan dengan *countdown timer*, lalu menampilkan skor persentase dan tinjauan pembahasan di akhir.
     * **Riwayat Nilai:** Menampilkan daftar hasil pengerjaan Mode Ujian sebelumnya (skor persentase, jumlah benar, dan tanggal).
5. **Aturan Berbagi (Shared Tryout Limit):**
   * Setiap paket tryout secara default hanya dapat diakses oleh maksimal **10 pengguna unik** (di luar pemilik tryout).
   * Pengguna yang sudah pernah mengakses kode *share* tersebut dapat membukanya kembali tanpa mengurangi kuota akses lagi.
   * Jika kapasitas 10 orang sudah penuh, pengguna baru ke-11 tidak dapat mengakses tryout tersebut hingga pemilik menambah kapasitas (+10 orang per 1 kuota, dapat dilakukan berulang kali).
6. **Tampilan Komparasi Jawaban:**
   * Di bawah setiap soal pada Mode Latihan (saat tombol solusi ditekan) maupun pada halaman tinjauan Mode Ujian, tampilkan:
     * **Jawaban File Soal:** *(Menampilkan jawaban dari dokumen asli jika ada, atau "Tidak tersedia di file soal")*
     * **Jawaban AI:** *(Selalu ada)*
     * **Pembahasan AI:** *(Selalu ada)*
7. **Penilaian Otomatis AI & Penyimpanan Skor (Mode Ujian):**
   * Pilihan Ganda Tunggal dan Pilihan Ganda Kompleks dinilai secara eksak.
   * **Isian Singkat** dinilai menggunakan AI untuk kesamaan makna/nilai matematis.
   * Hasil akhir (persentase skor, jumlah benar, total soal, waktu pengerjaan) disimpan ke *database* sebagai riwayat nilai pengguna.
8. **Sistem Pembayaran & Kuota:**
   * Pilihan paket pembelian kuota:
     * **1 Kuota** = Rp 4.000
     * **10 Kuota** = Rp 25.000 *(Hemat Rp 15.000)*
     * **20 Kuota** = Rp 40.000 *(Hemat Rp 40.000)*
   * Terintegrasi dengan *payment gateway* menggunakan *webhook* sehingga saldo kuota pengguna bertambah otomatis setelah pembayaran sukses.

### Non-Functional Requirements (NFR)
* **Kecepatan Pemrosesan:** Konversi file soal oleh AI hingga siap dikerjakan selesai dalam waktu kurang dari 30 detik untuk dokumen standar (10–20 soal) dengan indikator progres yang jelas.
* **Format Ilmiah & Matematika:** Mendukung tampilan rumus matematika, fisika, dan kimia (LaTeX) secara rapi dan aman dari *crash*.
* **Desain Responsif:** Antarmuka pengerjaan soal nyaman digunakan baik pada layar laptop/desktop maupun perangkat mobile.
* **Keamanan Data & Transaksi:** Validasi *signature* SHA-512 pada *webhook* pembayaran, proteksi akses *Shared Tryout* melalui *server-side endpoint* (mencegah kebocoran seluruh data tabel `tryouts`), dan transaksi kredit yang atomik.

---

## 5. Scope & Prioritas

### Must-Have (MVP Hackathon)
* Sistem Autentikasi (Register & Login) dengan pemberian otomatis 2 kuota gratis untuk akun baru.
* Struktur navigasi Sidebar (`Home`, `My Tryout`, `Shared Tryout`).
* Fitur `Add Tryout` yang menerima foto kertas soal, file PDF (maks. 4 MB), maupun *paste* teks soal.
* Dukungan penuh 3 tipe soal + catatan *fallback* untuk soal bergambar.
* Tampilan perbandingan `Jawaban File Soal` vs `Jawaban AI` + `Pembahasan AI`.
* Fitur `Rename`, `Share` (kode 6 digit dengan batas 10 pengguna + tombol tambah kapasitas +10 per 1 kuota), `Mode Latihan`, `Mode Ujian` (timer + AI grading + simpan riwayat skor).
* Integrasi pembayaran Midtrans (*Sandbox*) untuk paket Rp 4.000, Rp 25.000, dan Rp 40.000.

### Out of Scope (Pengembangan Pasca-Hackathon)
* Pemotongan otomatis (*auto-cropping*) gambar/grafik geometri yang menempel di dalam foto kertas soal fisik.
* Papan peringkat (*leaderboard*) global antar pengguna pada fitur `Shared Tryout`.
* Dasbor analitik lintas mata pelajaran dengan grafik tren nilai jangka panjang.

---

## 6. Success Metrics
* **Akurasi Ekstraksi AI:** Tingkat keberhasilan AI mengubah foto/dokumen/teks uji coba menjadi format tryout terstruktur (termasuk membedakan 3 tipe soal) tanpa *error* mencapai **> 90%**.
* **Keandalan Otomatisasi Pembayaran & Kuota:** **100%** transaksi simulasi pembayaran dan ekspansi kapasitas *share* memperbarui saldo/kapasitas secara akurat dan atomik.
* **Kelancaran Alur End-to-End:** Pengguna baru dapat menyelesaikan seluruh siklus utama (Daftar -> Klaim 2 Kuota -> Upload/Paste Soal -> Kerjakan Ujian -> Lihat Skor & Riwayat -> Share Kode 6 Digit & Uji Batas/Tambah Kapasitas -> Top Up Kuota) tanpa kendala teknis selama demonstrasi hackathon.