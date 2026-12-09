# Examify — UI/UX Design Specification & Interactive Prototype

> **Catatan untuk Coding Agent:** Dokumen ini berisi spesifikasi sistem desain dan referensi prototipe komponen UI/UX untuk **Examify**. Gunakan file ini khusus sebagai acuan tampilan, tata letak, dan alur interaksi. Untuk implementasi produksi di Next.js, seluruh pemanggilan AI (`@google/genai` dengan `gemini-2.5-flash`), pencarian *Shared Tryout*, penyimpanan `attempts`, dan pembayaran Midtrans **wajib** dijalankan di *server-side Route Handlers* sesuai `AGENTS.md` dan `SKILL.md`.

---

## 1. Design System Tokens

| Elemen | Warna / Kelas Tailwind | Penggunaan |
| :--- | :--- | :--- |
| **Background** | `#F8FAFC` (`bg-slate-50`) | Latar belakang utama halaman & CBT |
| **Surface / Card** | `#FFFFFF` (`bg-white`) | Kartu tryout, modal, panel soal (`rounded-2xl`, `border-slate-200/70`, `shadow-sm`) |
| **Primary Accent** | `#2563EB` (`bg-blue-600`) | Tombol utama (`+ Add Tryout`, `Mode Ujian`, `Lanjut Pembayaran`), status soal terjawab |
| **Secondary Accent** | `#F59E0B` (`bg-amber-500`) | Badge sisa kuota, tombol `+10 Orang (1 Kuota)`, status soal `Ragu-ragu` |
| **Success / AI Answer** | `#059669` (`emerald-600/700`) | Badge jawaban benar, blok `Jawaban AI`, skor riwayat |
| **Text Primary** | `#1E293B` (`slate-800/900`) | Judul, teks soal, label utama |
| **Text Secondary** | `#64748B` (`slate-500`) | Metadata tanggal, deskripsi singkat |

---

## 2. Daftar Layar & Komponen Utama

1. **Auth Screen (`/login`, `/register`):** Kartu bersih di tengah layar dengan *highlight* 2 kuota gratis untuk pendaftar baru.
2. **Dashboard Shell:** Sidebar kiri tetap (`w-60`) dengan 3 menu utama (`Home`, `My Tryout`, `Shared Tryout`), widget **Sisa Kuota** + tombol **Beli Kuota**, serta profil & logout.
3. **My Tryout Grid:** Kartu 3 kolom yang menampilkan judul, jumlah soal, indikator kapasitas share (`Share X/10`), badge skor terakhir, dan tanggal dibuat.
4. **Modal Detail Tryout:** Rename *inline*, kotak kode share 6 digit + indikator kapasitas `X / Y orang` + tombol **`+10 Orang (1 Kuota)`**, tombol Mode Latihan & Mode Ujian (dengan *input* durasi), serta **Riwayat Nilai Ujian**.
5. **Modal Add Tryout:** Dropzone file (JPG/PNG/WEBP/PDF maks. 4 MB) dan/atau *textarea* tempel teks soal langsung, diikuti animasi *loading* bertahap.
6. **Modal Beli Kuota:** 3 paket (`1 Kuota = Rp 4.000`, `10 Kuota = Rp 25.000`, `20 Kuota = Rp 40.000`) terhubung ke Midtrans Snap.
7. **CBT Engine:** Header atas (Judul, Mode Badge, Countdown Timer, Tombol Selesai), panel kiri soal (3 tipe input + tombol `Lihat Solusi` di Mode Latihan), panel kanan grid navigasi nomor soal, serta `<AnswerComparisonBox />`.

---

## 3. Referensi Kode Prototipe UI (`DESIGN.tsx`)

```tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  FileText,
  Users,
  Plus,
  Sparkles,
  Upload,
  CheckCircle2,
  Clock,
  Share2,
  Edit3,
  BookOpen,
  Play,
  Copy,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Flag,
  LogOut,
  CreditCard,
  Search,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
  ArrowRight,
  Loader2,
  CheckSquare,
  Square,
  History,
  UserPlus
} from 'lucide-react';

// ============================================================================
// INITIAL SAMPLE DATA & CONSTANTS
// ============================================================================

const INITIAL_TRYOUTS = [
  {
    id: 'to-1',
    title: 'Tryout UTBK Penalaran Umum',
    shareCode: 'UTBK26',
    maxSharedUsers: 10,
    sharedUsersCount: 3,
    createdAt: '6 Des 2026',
    attempts: [
      { id: 'att-1', scorePercentage: 67, correctCount: 2, totalQuestions: 3, date: '7 Des 2026' }
    ],
    questions: [
      {
        number: 1,
        type: 'single_choice',
        question_text:
          'Semua mahasiswa baru wajib mengikuti kegiatan orientasi kampus. Sebagian peserta kegiatan orientasi kampus adalah anggota himpunan mahasiswa. Simpulan yang paling tepat adalah...',
        options: {
          A: 'Semua anggota himpunan mahasiswa adalah mahasiswa baru.',
          B: 'Sebagian mahasiswa baru adalah anggota himpunan mahasiswa.',
          C: 'Tidak ada mahasiswa baru yang menjadi anggota himpunan.',
          D: 'Semua peserta orientasi adalah anggota himpunan mahasiswa.',
          E: 'Mahasiswa baru tidak boleh mengikuti himpunan.'
        },
        file_answer: 'B',
        ai_answer: 'B',
        ai_explanation:
          'Premis 1: Semua mahasiswa baru → ikut orientasi. Premis 2: Sebagian peserta orientasi → anggota himpunan. Dengan silogisme partikular, irisan antara mahasiswa baru dan peserta orientasi menghasilkan simpulan bahwa sebagian mahasiswa baru merupakan anggota himpunan mahasiswa.'
      },
      {
        number: 2,
        type: 'multiple_choice',
        question_text:
          'Manakah di antara bilangan berikut yang merupakan bilangan prima dan lebih besar dari 10? (Pilih lebih dari satu jawaban yang benar)',
        options: {
          A: '11',
          B: '15',
          C: '17',
          D: '21',
          E: '23'
        },
        file_answer: null,
        ai_answer: ['A', 'C', 'E'],
        ai_explanation:
          'Bilangan prima adalah bilangan asli lebih dari 1 yang hanya memiliki dua faktor pembagi, yaitu 1 dan bilangan itu sendiri. Dari opsi yang ada: 11 (prima), 15 (3×5, bukan prima), 17 (prima), 21 (3×7, bukan prima), dan 23 (prima). Jadi jawaban benar adalah A, C, dan E.'
      },
      {
        number: 3,
        type: 'short_answer',
        question_text:
          'Perhatikan barisan bilangan berikut: 3, 6, 12, 24, 48, ... Berapakah suku ke-7 dari barisan tersebut?',
        options: null,
        file_answer: '192',
        ai_answer: '192',
        ai_explanation:
          'Barisan ini merupakan barisan geometri dengan suku pertama a = 3 dan rasio r = 2. Suku ke-6 = 48 × 2 = 96. Suku ke-7 = 96 × 2 = 192.'
      }
    ]
  },
  {
    id: 'to-2',
    title: 'Latihan Fisika Dasar',
    shareCode: 'FIS99A',
    maxSharedUsers: 10,
    sharedUsersCount: 10,
    createdAt: '4 Des 2026',
    attempts: [],
    questions: [
      {
        number: 1,
        type: 'single_choice',
        question_text:
          'Sebuah benda bermassa 4 kg bergerak dengan kecepatan tetap 5 m/s di atas bidang datar licin. Besar energi kinetik benda tersebut adalah...',
        options: {
          A: '20 Joule',
          B: '40 Joule',
          C: '50 Joule',
          D: '80 Joule',
          E: '100 Joule'
        },
        file_answer: null,
        ai_answer: 'C',
        ai_explanation:
          'Energi kinetik dirumuskan sebagai Ek = ½ × m × v². Diketahui m = 4 kg dan v = 5 m/s, maka Ek = ½ × 4 × (5)² = 2 × 25 = 50 Joule.'
      },
      {
        number: 2,
        type: 'short_answer',
        question_text:
          'Jika percepatan gravitasi bumi g = 10 m/s², berapakah gaya berat (dalam Newton) benda bermassa 7,5 kg?',
        options: null,
        file_answer: '75',
        ai_answer: '75',
        ai_explanation:
          'Gaya berat w = m × g = 7,5 kg × 10 m/s² = 75 Newton.'
      }
    ]
  }
];

const QUOTA_PACKAGES = [
  { id: '1_quota', quota: 1, price: 4000, label: '1 Kuota', desc: 'Cocok untuk coba-coba' },
  {
    id: '10_quota',
    quota: 10,
    price: 25000,
    label: '10 Kuota',
    desc: 'Hemat Rp15.000 • Paling populer',
    popular: true
  },
  {
    id: '20_quota',
    quota: 20,
    price: 40000,
    label: '20 Kuota',
    desc: 'Hemat Rp40.000 • Untuk persiapan intensif'
  }
];

const SAMPLE_RAW_EXAM_TEXT = `1. Jika 2x + 5 = 17, maka nilai x adalah...
A. 4
B. 5
C. 6
D. 7
E. 8
Kunci: C

2. Pilih pernyataan yang benar mengenai sifat cahaya! (Jawaban lebih dari satu)
A. Cahaya dapat dipantulkan
B. Cahaya membutuhkan medium untuk merambat
C. Cahaya dapat dibiaskan
D. Cahaya merupakan gelombang elektromagnetik

3. Ibu kota negara Jepang adalah...`;

// ============================================================================
// HELPER UTILITIES & PROTOTYPE PARSERS
// ============================================================================

const generateShareCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const formatDateIndonesian = () => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const d = new Date();
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

function fallbackParseQuestions(rawText: string, fileName?: string) {
  if (rawText && rawText.includes('2x + 5 = 17')) {
    return {
      title: 'Latihan Campuran Matematika & IPA',
      questions: [
        {
          number: 1,
          type: 'single_choice',
          question_text: 'Jika 2x + 5 = 17, maka nilai x adalah...',
          options: { A: '4', B: '5', C: '6', D: '7', E: '8' },
          file_answer: 'C',
          ai_answer: 'C',
          ai_explanation: '2x + 5 = 17 → 2x = 17 - 5 → 2x = 12 → x = 6.'
        },
        {
          number: 2,
          type: 'multiple_choice',
          question_text: 'Pilih pernyataan yang benar mengenai sifat cahaya! (Jawaban lebih dari satu)',
          options: {
            A: 'Cahaya dapat dipantulkan',
            B: 'Cahaya membutuhkan medium untuk merambat',
            C: 'Cahaya dapat dibiaskan',
            D: 'Cahaya merupakan gelombang elektromagnetik'
          },
          file_answer: null,
          ai_answer: ['A', 'C', 'D'],
          ai_explanation:
            'Cahaya merupakan gelombang elektromagnetik (D) sehingga tidak memerlukan medium untuk merambat. Cahaya juga dapat dipantulkan (A) dan dibiaskan (C).'
        },
        {
          number: 3,
          type: 'short_answer',
          question_text: 'Ibu kota negara Jepang adalah...',
          options: null,
          file_answer: null,
          ai_answer: 'Tokyo',
          ai_explanation: 'Tokyo merupakan ibu kota dan pusat pemerintahan negara Jepang.'
        }
      ]
    };
  }

  const cleanTitle = fileName
    ? fileName.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
    : 'Tryout Hasil Scan AI';

  return {
    title: cleanTitle,
    questions: [
      {
        number: 1,
        type: 'single_choice',
        question_text:
          rawText?.trim() ||
          'Berdasarkan dokumen yang diunggah, manakah konsep utama yang paling tepat mendeskripsikan topik pembahasan?',
        options: {
          A: 'Analisis konsep dasar dan penerapannya',
          B: 'Pengukuran variabel tidak terikat',
          C: 'Evaluasi hipotesis awal secara kualitatif',
          D: 'Perbandingan metode konvensional',
          E: 'Simpulan deduktif berdasarkan premis umum'
        },
        file_answer: null,
        ai_answer: 'A',
        ai_explanation:
          'AI telah memindai dokumen Anda. Konsep utama berfokus pada analisis konsep dasar dan penerapannya dalam penyelesaian masalah.'
      },
      {
        number: 2,
        type: 'short_answer',
        question_text: 'Tuliskan hasil akhir perhitungan utama dari soal pada dokumen tersebut:',
        options: null,
        file_answer: null,
        ai_answer: '42',
        ai_explanation: 'Berdasarkan langkah penyelesaian standar pada materi terkait, diperoleh nilai akhir 42.'
      }
    ]
  };
}

function gradeShortAnswersLocally(shortAnswerItems: any[]) {
  const map: Record<number, boolean> = {};
  shortAnswerItems.forEach((item) => {
    const u = String(item.userAnswer || '').trim().toLowerCase().replace(/,/g, '.');
    const k = String(item.expectedAnswer || '').trim().toLowerCase().replace(/,/g, '.');
    if (!u) {
      map[item.number] = false;
    } else if (u === k || u.includes(k) || k.includes(u)) {
      map[item.number] = true;
    } else {
      const uNum = parseFloat(u);
      const kNum = parseFloat(k);
      map[item.number] = !isNaN(uNum) && !isNaN(kNum) && Math.abs(uNum - kNum) < 0.001;
    }
  });
  return map;
}

// ============================================================================
// REUSABLE SUB-COMPONENTS
// ============================================================================

function formatAnswerDisplay(ans: any) {
  if (!ans || (Array.isArray(ans) && ans.length === 0)) return null;
  if (Array.isArray(ans)) return ans.join(', ');
  return String(ans);
}

function AnswerComparisonBox({ question }: { question: any }) {
  const fileAnsFormatted = formatAnswerDisplay(question.file_answer);
  const aiAnsFormatted = formatAnswerDisplay(question.ai_answer);

  return (
    <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-4 text-sm space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1">
        <span className="font-semibold text-slate-700 min-w-[140px]">Jawaban File Soal :</span>
        {fileAnsFormatted ? (
          <span className="font-semibold text-slate-900 bg-white px-2.5 py-0.5 rounded-md border border-slate-200/80 inline-block w-fit">
            {fileAnsFormatted}
          </span>
        ) : (
          <span className="text-slate-400 italic">Tidak tersedia di file soal</span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1">
        <span className="font-semibold text-emerald-700 min-w-[140px]">Jawaban AI :</span>
        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200/80 inline-block w-fit">
          {aiAnsFormatted}
        </span>
      </div>

      <div className="pt-2.5 border-t border-slate-200/70">
        <span className="font-semibold text-slate-700 block mb-1">Pembahasan AI :</span>
        <p className="text-slate-600 leading-relaxed whitespace-pre-line">{question.ai_explanation}</p>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [user, setUser] = useState<any>({
    name: 'Budi Santoso',
    email: 'budi@examify.id'
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [credits, setCredits] = useState(2);

  const [activeNav, setActiveNav] = useState<'home' | 'my-tryout' | 'shared'>('my-tryout');
  const [tryouts, setTryouts] = useState<any[]>(INITIAL_TRYOUTS);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTryout, setSelectedTryout] = useState<any>(null);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [rawQuestionText, setRawQuestionText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStepText, setLoadingStepText] = useState('');

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [examDurationInput, setExamDurationInput] = useState(15);
  const [showDurationPicker, setShowDurationPicker] = useState(false);

  const [shareCodeInput, setShareCodeInput] = useState('');
  const [sharedSearchResult, setSharedSearchResult] = useState<any>(null);
  const [sharedSearchError, setSharedSearchError] = useState('');
  const [sharedDurationInput, setSharedDurationInput] = useState(15);

  const [selectedPackage, setSelectedPackage] = useState(QUOTA_PACKAGES[1]);
  const [paymentStep, setPaymentStep] = useState<'select' | 'checkout' | 'success'>('select');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const [cbtSession, setCbtSession] = useState<any>(null);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, any>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<number, boolean>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(0);
  const [isGrading, setIsGrading] = useState(false);
  const [examResult, setExamResult] = useState<any>(null);

  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);
  const showToast = (message: string, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const submitExamRef = useRef<any>(null);
  useEffect(() => {
    if (!cbtSession || cbtSession.mode !== 'exam' || examResult || isGrading) return;
    if (timeLeftSeconds <= 0) {
      if (submitExamRef.current) submitExamRef.current();
      return;
    }
    const interval = setInterval(() => {
      setTimeLeftSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [cbtSession, timeLeftSeconds, examResult, isGrading]);

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName =
      authForm.name.trim() ||
      (authForm.email ? authForm.email.split('@')[0] : 'Pelajar Hebat');
    setUser({ name: displayName, email: authForm.email || 'user@examify.id' });
    if (authMode === 'register') {
      setCredits(2);
      showToast('Akun berhasil dibuat! Kamu mendapatkan 2 kuota gratis.', 'success');
    } else {
      showToast(`Selamat datang kembali, ${displayName}!`, 'success');
    }
    setActiveNav('my-tryout');
  };

  const handleDemoLogin = () => {
    setUser({ name: 'Budi Santoso', email: 'budi@examify.id' });
    setCredits(2);
    setActiveNav('my-tryout');
    showToast('Masuk sebagai Demo User dengan 2 kuota gratis.', 'success');
  };

  const openAddTryoutModal = () => {
    if (credits < 1) {
      showToast('Kuota kamu habis. Silakan beli kuota terlebih dahulu.', 'error');
      setPaymentStep('select');
      setIsTopUpOpen(true);
      return;
    }
    setUploadedFile(null);
    setRawQuestionText('');
    setIsAddModalOpen(true);
  };

  const handleGenerateTryout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedFile && !rawQuestionText.trim()) {
      showToast('Unggah file soal atau masukkan teks soal terlebih dahulu.', 'error');
      return;
    }
    if (uploadedFile && uploadedFile.size > 4 * 1024 * 1024) {
      showToast('Ukuran file maksimal 4 MB.', 'error');
      return;
    }
    if (credits < 1) {
      setIsAddModalOpen(false);
      setIsTopUpOpen(true);
      return;
    }

    setIsGenerating(true);
    setLoadingStepText('Membaca dokumen & gambar soal...');
    setTimeout(() => setLoadingStepText('Mengidentifikasi tipe soal (PG, Kompleks, Isian)...'), 900);
    setTimeout(() => setLoadingStepText('Menyusun kunci jawaban & pembahasan AI...'), 1800);

    setTimeout(() => {
      const generated = fallbackParseQuestions(rawQuestionText, uploadedFile?.name);
      const newTryout = {
        id: `to-${Date.now()}`,
        title: generated.title,
        shareCode: generateShareCode(),
        maxSharedUsers: 10,
        sharedUsersCount: 0,
        createdAt: formatDateIndonesian(),
        attempts: [],
        questions: generated.questions
      };

      setTryouts((prev) => [newTryout, ...prev]);
      setCredits((prev) => Math.max(0, prev - 1));
      setIsGenerating(false);
      setLoadingStepText('');
      setIsAddModalOpen(false);
      showToast(`Tryout "${newTryout.title}" berhasil dibuat! (-1 Kuota)`, 'success');
    }, 2500);
  };

  const openTryoutDetail = (tryout: any) => {
    setSelectedTryout(tryout);
    setRenameValue(tryout.title);
    setIsRenaming(false);
    setCopiedCode(false);
    setShowDurationPicker(false);
    setExamDurationInput(15);
  };

  const handleSaveRename = () => {
    if (!renameValue.trim() || !selectedTryout) return;
    const updatedTitle = renameValue.trim();
    setTryouts((prev) =>
      prev.map((t) => (t.id === selectedTryout.id ? { ...t, title: updatedTitle } : t))
    );
    setSelectedTryout((prev: any) => ({ ...prev, title: updatedTitle }));
    setIsRenaming(false);
    showToast('Nama tryout berhasil diperbarui.', 'success');
  };

  const handleExpandShareCapacity = () => {
    if (!selectedTryout) return;
    if (credits < 1) {
      showToast('Kuota kamu habis. Silakan beli kuota untuk menambah kapasitas share.', 'error');
      setSelectedTryout(null);
      setPaymentStep('select');
      setIsTopUpOpen(true);
      return;
    }

    const newMax = selectedTryout.maxSharedUsers + 10;
    setCredits((prev) => Math.max(0, prev - 1));
    setTryouts((prev) =>
      prev.map((t) => (t.id === selectedTryout.id ? { ...t, maxSharedUsers: newMax } : t))
    );
    setSelectedTryout((prev: any) => ({ ...prev, maxSharedUsers: newMax }));
    showToast(`Kapasitas share diperluas menjadi ${newMax} orang! (-1 Kuota)`, 'success');
  };

  const handleDeleteTryout = (tryoutId: string) => {
    setTryouts((prev) => prev.filter((t) => t.id !== tryoutId));
    setSelectedTryout(null);
    showToast('Paket tryout dihapus.', 'info');
  };

  const handleCopyShareCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    showToast(`Kode ${code} disalin ke clipboard!`, 'success');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const startCbtSession = (tryout: any, mode: 'practice' | 'exam', durationMinutes = 15) => {
    setSelectedTryout(null);
    setCbtSession({ tryout, mode, durationMinutes });
    setCurrentQIndex(0);
    setUserAnswers({});
    setFlaggedQuestions({});
    setRevealedSolutions({});
    setExamResult(null);
    if (mode === 'exam') {
      setTimeLeftSeconds(Math.max(1, durationMinutes) * 60);
    }
  };

  const handleSearchSharedTryout = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = shareCodeInput.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setSharedSearchError('Masukkan tepat 6 karakter kode unik tryout.');
      setSharedSearchResult(null);
      return;
    }
    const found = tryouts.find((t) => t.shareCode.toUpperCase() === cleaned);
    if (!found) {
      setSharedSearchResult(null);
      setSharedSearchError('Kode tryout tidak ditemukan. Periksa kembali kode 6 digit dari temanmu.');
      return;
    }
    if (found.sharedUsersCount >= found.maxSharedUsers) {
      setSharedSearchResult(null);
      setSharedSearchError(
        `Kuota akses untuk tryout ini sudah penuh (${found.sharedUsersCount}/${found.maxSharedUsers} orang). Pemilik perlu menambah kapasitas share (+10 orang).`
      );
      return;
    }
    setSharedSearchResult(found);
    setSharedSearchError('');
  };

  const handleAnswerChange = (question: any, value: string) => {
    if (question.type === 'multiple_choice') {
      setUserAnswers((prev) => {
        const currentArr = Array.isArray(prev[question.number]) ? prev[question.number] : [];
        const exists = currentArr.includes(value);
        const updated = exists ? currentArr.filter((v: string) => v !== value) : [...currentArr, value].sort();
        return { ...prev, [question.number]: updated };
      });
    } else {
      setUserAnswers((prev) => ({ ...prev, [question.number]: value }));
    }
  };

  const handleSubmitExam = async () => {
    if (!cbtSession) return;
    setIsGrading(true);

    const questions = cbtSession.tryout.questions;
    const shortAnswerItems = questions
      .filter((q: any) => q.type === 'short_answer')
      .map((q: any) => ({
        number: q.number,
        expectedAnswer: q.ai_answer,
        userAnswer: userAnswers[q.number] || ''
      }));

    const aiShortGradeMap = gradeShortAnswersLocally(shortAnswerItems);

    let correctCount = 0;
    const details = questions.map((q: any) => {
      const uAns = userAnswers[q.number];
      let isCorrect = false;

      if (q.type === 'single_choice') {
        isCorrect = Boolean(uAns && String(uAns).toUpperCase() === String(q.ai_answer).toUpperCase());
      } else if (q.type === 'multiple_choice') {
        const uArr = Array.isArray(uAns) ? [...uAns].sort() : [];
        const kArr = Array.isArray(q.ai_answer) ? [...q.ai_answer].sort() : [];
        isCorrect = uArr.length === kArr.length && uArr.every((val, idx) => val === kArr[idx]);
      } else if (q.type === 'short_answer') {
        isCorrect = Boolean(aiShortGradeMap[q.number]);
      }

      if (isCorrect) correctCount += 1;
      return { question: q, userAnswer: uAns, isCorrect };
    });

    const percentage = Math.round((correctCount / questions.length) * 100);
    const newAttempt = {
      id: `att-${Date.now()}`,
      scorePercentage: percentage,
      correctCount,
      totalQuestions: questions.length,
      date: formatDateIndonesian()
    };

    setTryouts((prev) =>
      prev.map((t) =>
        t.id === cbtSession.tryout.id
          ? { ...t, attempts: [newAttempt, ...(t.attempts || [])] }
          : t
      )
    );

    setExamResult({
      percentage,
      correctCount,
      totalQuestions: questions.length,
      details
    });
    setIsGrading(false);
  };

  submitExamRef.current = handleSubmitExam;

  const handleConfirmMidtransPayment = () => {
    setIsProcessingPayment(true);
    setTimeout(() => {
      setCredits((prev) => prev + selectedPackage.quota);
      setIsProcessingPayment(false);
      setPaymentStep('success');
      showToast(`Pembayaran berhasil! +${selectedPackage.quota} kuota ditambahkan.`, 'success');
    }, 1000);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200/70 shadow-sm p-7">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-xl bg-[#2563EB] flex items-center justify-center text-white">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">Examify</span>
          </div>

          <h1 className="text-xl font-semibold text-slate-900 mb-1">
            {authMode === 'login' ? 'Masuk ke Examify' : 'Buat Akun Baru'}
          </h1>
          <p className="text-xs text-slate-500 mb-5">
            {authMode === 'login'
              ? 'Ubah foto & dokumen soal menjadi simulasi tryout AI.'
              : 'Daftar sekarang dan langsung dapatkan 2 kuota tryout gratis.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                placeholder="nama@email.com"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition"
            >
              {authMode === 'login' ? 'Masuk' : 'Daftar & Klaim 2 Kuota'}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px bg-slate-200 flex-1" />
            <span className="text-[11px] text-slate-400">atau</span>
            <div className="h-px bg-slate-200 flex-1" />
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            className="w-full py-2 text-xs font-medium bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 rounded-xl transition"
          >
            Masuk sebagai Demo User (2 Kuota Gratis)
          </button>

          <p className="mt-5 text-center text-xs text-slate-500">
            {authMode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              className="text-[#2563EB] font-semibold hover:underline"
            >
              {authMode === 'login' ? 'Daftar gratis' : 'Masuk'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (cbtSession) {
    const { tryout, mode } = cbtSession;
    const questions = tryout.questions;
    const currentQ = questions[currentQIndex];

    const formatTimer = (secs: number) => {
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const getQuestionTypeBadge = (type: string) => {
      if (type === 'single_choice') return 'Pilihan Ganda';
      if (type === 'multiple_choice') return 'Pilih Lebih dari 1';
      return 'Isian Singkat';
    };

    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col font-sans">
        <header className="bg-white border-b border-slate-200/70 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCbtSession(null)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
              title="Keluar ke Dashboard"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-slate-900">{tryout.title}</h1>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  mode === 'exam'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                    : 'bg-blue-50 text-[#2563EB] border border-blue-200/70'
                }`}
              >
                {mode === 'exam' ? 'Mode Ujian' : 'Mode Latihan'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {mode === 'exam' && !examResult && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  timeLeftSeconds < 60
                    ? 'bg-red-50 text-red-600 border-red-200 animate-pulse'
                    : 'bg-slate-50 text-slate-700 border-slate-200/80'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{formatTimer(timeLeftSeconds)}</span>
              </div>
            )}

            {!examResult ? (
              <button
                onClick={() => (mode === 'exam' ? handleSubmitExam() : setCbtSession(null))}
                disabled={isGrading}
                className="px-4 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition disabled:opacity-50"
              >
                {isGrading ? 'Mengoreksi AI...' : mode === 'exam' ? 'Selesai Ujian' : 'Selesai Latihan'}
              </button>
            ) : (
              <button
                onClick={() => setCbtSession(null)}
                className="px-4 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition"
              >
                Kembali ke My Tryout
              </button>
            )}
          </div>
        </header>

        {isGrading && (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <Loader2 className="w-8 h-8 text-[#2563EB] animate-spin mb-3" />
            <p className="text-sm font-semibold text-slate-800">AI sedang mengevaluasi jawabanmu...</p>
          </div>
        )}

        {!isGrading && examResult && (
          <main className="max-w-3xl w-full mx-auto p-6 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Hasil Evaluasi Ujian (Tersimpan ke Riwayat)
                </span>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">{tryout.title}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Kamu menjawab benar <strong className="text-slate-800">{examResult.correctCount}</strong> dari{' '}
                  <strong className="text-slate-800">{examResult.totalQuestions}</strong> soal.
                </p>
              </div>
              <div className="text-center bg-blue-50/80 border border-blue-100 px-5 py-3 rounded-2xl">
                <div className="text-2xl font-bold text-[#2563EB]">{examResult.percentage}%</div>
                <div className="text-[11px] font-medium text-slate-500">Skor Akhir</div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-800">Tinjauan Jawaban & Pembahasan</h3>
              {examResult.details.map(({ question, userAnswer, isCorrect }: any) => (
                <div key={question.number} className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-lg">
                        Soal {question.number}
                      </span>
                      <span className="text-[11px] text-slate-400">{getQuestionTypeBadge(question.type)}</span>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        isCorrect
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                          : 'bg-red-50 text-red-600 border border-red-200/70'
                      }`}
                    >
                      {isCorrect ? 'Benar' : 'Kurang Tepat'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed mb-3">{question.question_text}</p>
                  <div className="text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/60 inline-block">
                    <span className="text-slate-500">Jawabanmu: </span>
                    <span className="font-semibold text-slate-900">
                      {formatAnswerDisplay(userAnswer) || 'Tidak dijawab'}
                    </span>
                  </div>
                  <AnswerComparisonBox question={question} />
                </div>
              ))}
            </div>
          </main>
        )}

        {!isGrading && !examResult && currentQ && (
          <main className="max-w-5xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 items-start">
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-bold bg-blue-50 text-[#2563EB] px-3 py-1 rounded-lg">
                    Soal No. {currentQ.number}
                  </span>
                  <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                    {getQuestionTypeBadge(currentQ.type)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setFlaggedQuestions((prev) => ({
                      ...prev,
                      [currentQ.number]: !prev[currentQ.number]
                    }))
                  }
                  className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border transition ${
                    flaggedQuestions[currentQ.number]
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Ragu-ragu</span>
                </button>
              </div>

              <p className="text-sm text-slate-800 leading-relaxed mb-6 whitespace-pre-line">
                {currentQ.question_text}
              </p>

              {currentQ.type === 'single_choice' && currentQ.options && (
                <div className="space-y-2.5">
                  {Object.entries(currentQ.options)
                    .filter(([, val]) => Boolean(val))
                    .map(([key, label]: any) => {
                      const isSelected = userAnswers[currentQ.number] === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleAnswerChange(currentQ, key)}
                          className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 transition ${
                            isSelected
                              ? 'border-[#2563EB] bg-blue-50/50 text-slate-900 font-medium'
                              : 'border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/70 text-slate-700'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                              isSelected ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {key}
                          </span>
                          <span className="pt-0.5">{label}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              {currentQ.type === 'multiple_choice' && currentQ.options && (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-400 mb-2">
                    *Kamu dapat memilih lebih dari satu jawaban yang benar
                  </p>
                  {Object.entries(currentQ.options)
                    .filter(([, val]) => Boolean(val))
                    .map(([key, label]: any) => {
                      const selectedList = Array.isArray(userAnswers[currentQ.number])
                        ? userAnswers[currentQ.number]
                        : [];
                      const isChecked = selectedList.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleAnswerChange(currentQ, key)}
                          className={`w-full text-left p-3.5 rounded-xl border text-sm flex items-start gap-3 transition ${
                            isChecked
                              ? 'border-[#2563EB] bg-blue-50/50 text-slate-900 font-medium'
                              : 'border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/70 text-slate-700'
                          }`}
                        >
                          <div className="pt-0.5 text-[#2563EB]">
                            {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
                          </div>
                          <span className="font-semibold text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                            {key}
                          </span>
                          <span className="pt-0.5">{label}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              {currentQ.type === 'short_answer' && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-2">
                    Ketik jawaban singkatmu di bawah ini:
                  </label>
                  <input
                    type="text"
                    placeholder="Tulis jawaban..."
                    value={userAnswers[currentQ.number] || ''}
                    onChange={(e) => handleAnswerChange(currentQ, e.target.value)}
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              )}

              {mode === 'practice' && (
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedSolutions((prev) => ({
                        ...prev,
                        [currentQ.number]: !prev[currentQ.number]
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition"
                  >
                    {revealedSolutions[currentQ.number] ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Sembunyikan Solusi</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Lihat Solusi</span>
                      </>
                    )}
                  </button>

                  {revealedSolutions[currentQ.number] && <AnswerComparisonBox question={currentQ} />}
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={currentQIndex === questions.length - 1}
                  onClick={() => setCurrentQIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition"
                >
                  <span>Selanjutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/70 shadow-sm p-5">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-3">
                Navigasi Soal
              </h3>
              <div className="grid grid-cols-5 gap-2">
                {questions.map((q: any, idx: number) => {
                  const ans = userAnswers[q.number];
                  const isAnswered = Array.isArray(ans) ? ans.length > 0 : Boolean(ans && String(ans).trim());
                  const isFlagged = flaggedQuestions[q.number];
                  const isCurrent = idx === currentQIndex;

                  let btnStyle = 'bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100';
                  if (isFlagged) btnStyle = 'bg-amber-50 text-amber-700 border-amber-300';
                  else if (isAnswered) btnStyle = 'bg-[#2563EB] text-white border-[#2563EB]';

                  return (
                    <button
                      key={q.number}
                      type="button"
                      onClick={() => setCurrentQIndex(idx)}
                      className={`h-9 rounded-xl text-xs font-semibold border transition ${btnStyle} ${
                        isCurrent ? 'ring-2 ring-blue-300 ring-offset-1' : ''
                      }`}
                    >
                      {q.number}
                    </button>
                  );
                })}
              </div>
            </div>
          </main>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex font-sans">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* LEFT SIDEBAR */}
      <aside className="w-60 bg-white border-r border-slate-200/70 flex flex-col justify-between shrink-0 sticky top-0 h-screen">
        <div className="p-5">
          <div className="flex items-center gap-2 px-2 mb-7">
            <span className="text-lg font-bold tracking-tight text-slate-900">Examify</span>
            <Sparkles className="w-4 h-4 text-[#2563EB]" />
          </div>

          <nav className="space-y-1">
            {[
              { id: 'home', label: 'Home', icon: Home },
              { id: 'my-tryout', label: 'My Tryout', icon: FileText },
              { id: 'shared', label: 'Shared Tryout', icon: Users }
            ].map((nav) => {
              const Icon = nav.icon;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveNav(nav.id as any)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    activeNav === nav.id
                      ? 'bg-blue-50/90 text-[#2563EB] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC]/60 p-3.5">
            <div className="text-xs font-medium text-slate-500 mb-2">Sisa Kuota</div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F59E0B] text-white">
                {credits} Kuota
              </span>
              <button
                type="button"
                onClick={() => {
                  setPaymentStep('select');
                  setIsTopUpOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-200/70 hover:bg-slate-200 text-slate-700 transition"
              >
                Beli Kuota
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between px-2 pt-1">
            <div className="truncate">
              <div className="text-xs font-semibold text-slate-800 truncate">{user.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={() => setUser(null)}
              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-8 lg:p-10 max-w-6xl">
        {activeNav === 'home' && (
          <div className="max-w-3xl space-y-6">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                Selamat Datang di Examify, {user.name.split(' ')[0]}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Ubah foto kertas soal atau file dokumen menjadi simulasi tryout interaktif dengan bantuan AI.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-slate-800 mb-4">Cara Menggunakan Examify</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    step: 1,
                    title: 'Siapkan File atau Teks Soal',
                    desc: 'Ambil foto kertas soal latihanmu, siapkan PDF (maks. 4 MB), atau tempel teks soal secara langsung.'
                  },
                  {
                    step: 2,
                    title: 'AI Menyusun Tryout',
                    desc: 'Klik + Add Tryout di menu My Tryout. AI otomatis mengenali pilihan ganda, pilihan ganda kompleks, dan isian singkat.'
                  },
                  {
                    step: 3,
                    title: 'Mode Latihan atau Ujian',
                    desc: 'Belajar santai di Mode Latihan, atau uji kemampuan pakai timer di Mode Ujian dengan riwayat nilai tersimpan.'
                  },
                  {
                    step: 4,
                    title: 'Bagikan Kode 6 Digit',
                    desc: 'Bagikan kode unik ke hingga 10 teman secara default (bisa ditambah +10 orang dengan 1 kuota).'
                  }
                ].map((item) => (
                  <div key={item.step} className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/60">
                    <div className="w-7 h-7 rounded-lg bg-blue-100 text-[#2563EB] flex items-center justify-center text-xs font-bold mb-2.5">
                      {item.step}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-800">{item.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Kamu memiliki <strong className="text-slate-800">{credits} kuota</strong> siap pakai.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveNav('my-tryout')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition"
                >
                  <span>Mulai di My Tryout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeNav === 'my-tryout' && (
          <div>
            <div className="flex items-center justify-between mb-7">
              <h1 className="text-xl font-semibold text-slate-900">My Tryout</h1>
              <button
                type="button"
                onClick={openAddTryoutModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Tryout</span>
              </button>
            </div>

            {tryouts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-14 text-center max-w-md mx-auto mt-10">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <FileText className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Belum ada tryout</p>
                <p className="text-xs text-slate-400 mt-1 mb-5">
                  Klik tombol + Add Tryout di kanan atas untuk mengunggah soal pertamamu.
                </p>
                <button
                  type="button"
                  onClick={openAddTryoutModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Tryout Sekarang</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {tryouts.map((item) => {
                  const latestScore = item.attempts?.[0]?.scorePercentage;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openTryoutDetail(item)}
                      className="text-left bg-white rounded-2xl border border-slate-200/70 shadow-sm hover:shadow-md hover:border-blue-200 p-5 transition flex flex-col justify-between min-h-[156px] group cursor-pointer"
                    >
                      <h2 className="text-base font-semibold text-slate-900 group-hover:text-[#2563EB] transition line-clamp-2 leading-snug">
                        {item.title}
                      </h2>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                            {item.questions.length} Soal
                          </span>
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                            Share {item.sharedUsersCount}/{item.maxSharedUsers}
                          </span>
                          {latestScore !== undefined && (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                              Skor: {latestScore}%
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">{item.createdAt}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeNav === 'shared' && (
          <div className="max-w-lg">
            <h1 className="text-xl font-semibold text-slate-900 mb-1">Shared Tryout</h1>
            <p className="text-xs text-slate-500 mb-6">
              Masukkan kode unik 6 digit yang dibagikan temanmu untuk mengerjakan paket soal mereka.
            </p>

            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6">
              <form onSubmit={handleSearchSharedTryout} className="flex gap-2.5">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Contoh: UTBK26"
                  value={shareCodeInput}
                  onChange={(e) => setShareCodeInput(e.target.value.toUpperCase())}
                  className="flex-1 px-4 py-2.5 text-sm font-mono uppercase tracking-widest rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition"
                >
                  <Search className="w-4 h-4" />
                  <span>Cari</span>
                </button>
              </form>

              {tryouts.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span>Kode demo:</span>
                  {tryouts.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setShareCodeInput(t.shareCode)}
                      className="font-mono text-slate-600 bg-slate-100 hover:bg-blue-50 hover:text-[#2563EB] px-2 py-0.5 rounded transition"
                    >
                      {t.shareCode} ({t.sharedUsersCount}/{t.maxSharedUsers})
                    </button>
                  ))}
                </div>
              )}

              {sharedSearchError && (
                <div className="mt-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{sharedSearchError}</span>
                </div>
              )}

              {sharedSearchResult && (
                <div className="mt-5 pt-5 border-t border-slate-100">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
                        KODE: {sharedSearchResult.shareCode}
                      </span>
                      <span className="text-xs text-slate-500">
                        {sharedSearchResult.questions.length} Soal
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-1">
                      {sharedSearchResult.title}
                    </h3>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => startCbtSession(sharedSearchResult, 'practice')}
                        className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 transition"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Mode Latihan</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={sharedDurationInput}
                          onChange={(e) => setSharedDurationInput(Number(e.target.value))}
                          className="w-16 py-2 px-2 text-xs text-center rounded-xl border border-slate-200 bg-white"
                          title="Durasi (menit)"
                        />
                        <button
                          type="button"
                          onClick={() => startCbtSession(sharedSearchResult, 'exam', sharedDurationInput)}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white transition"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Ujian ({sharedDurationInput}m)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL 1: ADD TRYOUT */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Buat Tryout Baru dengan AI</h2>
                <p className="text-xs text-slate-500">
                  Menggunakan 1 kuota (Sisa kuota kamu: {credits})
                </p>
              </div>
              {!isGenerating && (
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {isGenerating ? (
              <div className="py-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-[#2563EB] animate-spin mx-auto" />
                <div className="text-sm font-semibold text-slate-800">{loadingStepText}</div>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  AI sedang memetakan soal ke dalam template CBT Examify...
                </p>
              </div>
            ) : (
              <form onSubmit={handleGenerateTryout} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Unggah Foto Kertas Soal atau PDF (Maks. 4 MB)
                  </label>
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-[#2563EB] rounded-2xl p-5 cursor-pointer bg-[#F8FAFC]/60 transition">
                    <Upload className="w-5 h-5 text-[#2563EB] mb-1.5" />
                    <span className="text-xs font-medium text-slate-700">
                      {uploadedFile ? uploadedFile.name : 'Pilih file gambar (JPG/PNG/WEBP) atau PDF'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-700">
                      Atau Tempel Teks Soal Langsung
                    </label>
                    <button
                      type="button"
                      onClick={() => setRawQuestionText(SAMPLE_RAW_EXAM_TEXT)}
                      className="text-[11px] font-medium text-[#2563EB] hover:underline"
                    >
                      Isi Contoh Soal Campuran
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Tempel teks soal di sini jika tidak mengunggah file..."
                    value={rawQuestionText}
                    onChange={(e) => setRawQuestionText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Proses dengan AI</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: TRYOUT DETAIL */}
      {selectedTryout && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex-1">
                {isRenaming ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-sm font-semibold rounded-xl border border-[#2563EB] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleSaveRename}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#2563EB] text-white rounded-xl"
                    >
                      Simpan
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{selectedTryout.title}</h2>
                    <button
                      type="button"
                      onClick={() => setIsRenaming(true)}
                      className="p-1 text-slate-400 hover:text-[#2563EB] rounded-lg transition"
                      title="Rename Tryout"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <p className="text-xs text-slate-500 mt-1">
                  {selectedTryout.questions.length} Soal • Dibuat {selectedTryout.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTryout(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 mb-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                    <Share2 className="w-3 h-3 text-[#2563EB]" />
                    <span>Kode Share 6 Digit</span>
                  </div>
                  <div className="text-sm font-mono font-bold tracking-widest text-slate-900 mt-0.5">
                    {selectedTryout.shareCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyShareCode(selectedTryout.shareCode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Kode</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-600">
                  Kapasitas Share:{' '}
                  <strong
                    className={
                      selectedTryout.sharedUsersCount >= selectedTryout.maxSharedUsers
                        ? 'text-red-600'
                        : 'text-slate-900'
                    }
                  >
                    {selectedTryout.sharedUsersCount} / {selectedTryout.maxSharedUsers} orang
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={handleExpandShareCapacity}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>+10 Orang (1 Kuota)</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => startCbtSession(selectedTryout, 'practice')}
                className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 group-hover:text-[#2563EB]">
                      Mode Latihan
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Tanpa batas waktu & tersedia tombol solusi di setiap soal
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              {!showDurationPicker ? (
                <button
                  type="button"
                  onClick={() => setShowDurationPicker(true)}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white transition text-left shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                      <Play className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Mode Ujian</div>
                      <div className="text-[11px] text-blue-100">
                        Atur timer ujian & evaluasi skor otomatis di akhir
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-blue-200" />
                </button>
              ) : (
                <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800">
                      Set Waktu Ujian (Menit)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={examDurationInput}
                      onChange={(e) => setExamDurationInput(Number(e.target.value))}
                      className="w-20 px-2.5 py-1 text-sm font-semibold text-center rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => startCbtSession(selectedTryout, 'exam', examDurationInput)}
                    className="w-full py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl transition"
                  >
                    Mulai Ujian ({examDurationInput} Menit)
                  </button>
                </div>
              )}
            </div>

            {selectedTryout.attempts && selectedTryout.attempts.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                  <History className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Riwayat Nilai Ujian</span>
                </div>
                <div className="space-y-1.5">
                  {selectedTryout.attempts.slice(0, 3).map((att: any) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/60"
                    >
                      <span className="text-slate-500">{att.date}</span>
                      <span className="font-semibold text-slate-800">
                        {att.scorePercentage}% ({att.correctCount}/{att.totalQuestions} benar)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setIsRenaming(true)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Rename Tryout
              </button>
              <button
                type="button"
                onClick={() => handleDeleteTryout(selectedTryout.id)}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: BELI KUOTA */}
      {isTopUpOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Beli Kuota Tryout</h2>
                <p className="text-xs text-slate-500">
                  1 kuota = 1 paket tryout AI atau +10 kapasitas share.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTopUpOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {paymentStep === 'select' && (
              <div className="space-y-3">
                {QUOTA_PACKAGES.map((pkg) => {
                  const isSelected = selectedPackage.id === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackage(pkg)}
                      className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between transition ${
                        isSelected
                          ? 'border-[#2563EB] bg-blue-50/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{pkg.label}</span>
                          {pkg.popular && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Populer
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{pkg.desc}</div>
                      </div>
                      <div className="text-sm font-bold text-[#2563EB]">
                        Rp {pkg.price.toLocaleString('id-ID')}
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setPaymentStep('checkout')}
                  className="w-full mt-2 py-2.5 text-sm font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-xl shadow-sm transition"
                >
                  Lanjut Pembayaran
                </button>
              </div>
            )}

            {paymentStep === 'checkout' && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Paket Dipilih</span>
                    <span className="font-semibold text-slate-800">{selectedPackage.label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Metode Pembayaran</span>
                    <span className="font-semibold text-slate-800">QRIS / Virtual Account (Instant)</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between text-sm">
                    <span className="font-semibold text-slate-800">Total Bayar</span>
                    <span className="font-bold text-[#2563EB]">
                      Rp {selectedPackage.price.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 text-center">
                  <div className="w-28 h-28 mx-auto bg-slate-900 rounded-xl flex flex-col items-center justify-center text-white p-2">
                    <CreditCard className="w-7 h-7 mb-1 text-blue-400" />
                    <span className="text-[10px] font-mono tracking-wider">QRIS SANDBOX</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Kuota akan otomatis masuk setelah pembayaran terkonfirmasi.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentStep('select')}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Ubah Paket
                  </button>
                  <button
                    type="button"
                    disabled={isProcessingPayment}
                    onClick={handleConfirmMidtransPayment}
                    className="flex-1 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition flex items-center justify-center gap-1.5"
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Memverifikasi Webhook...</span>
                      </>
                    ) : (
                      <span>Simulasi Bayar Berhasil</span>
                    )}
                  </button>
                </div>
              </div>
            )}

            {paymentStep === 'success' && (
              <div className="py-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">Pembayaran Diterima!</h3>
                <p className="text-xs text-slate-500">
                  Saldo kamu bertambah <strong>+{selectedPackage.quota} kuota</strong>. Total kuota saat ini:{' '}
                  <strong>{credits} kuota</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setIsTopUpOpen(false)}
                  className="mt-2 px-6 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-xl"
                >
                  Selesai
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
```