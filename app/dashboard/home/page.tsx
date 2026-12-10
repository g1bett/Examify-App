import { HomeCreditsFooter, HomeGreeting } from '@/components/dashboard/HomeCreditsFooter';

const STEPS = [
  {
    step: 1,
    title: 'Siapkan File atau Teks Soal',
    desc: 'Ambil foto kertas soal latihanmu (JPG/PNG/WEBP), siapkan PDF (maks. 4 MB), atau tempel teks soal secara langsung.',
  },
  {
    step: 2,
    title: 'AI Menyusun Tryout',
    desc: 'Klik + Add Tryout di menu My Tryout. AI otomatis mengenali pilihan ganda, pilihan ganda kompleks, dan isian singkat beserta rumus LaTeX.',
  },
  {
    step: 3,
    title: 'Mode Latihan atau Ujian',
    desc: 'Belajar santai di Mode Latihan dengan komparasi kunci jawaban, atau uji kemampuan pakai timer di Mode Ujian dengan riwayat nilai tersimpan.',
  },
  {
    step: 4,
    title: 'Bagikan Kode 6 Digit',
    desc: 'Bagikan kode unik ke hingga 10 teman secara default (bisa ditambah +10 orang kapan saja dengan 1 kuota).',
  },
];

export default function DashboardHomePage() {
  return (
    <div className="max-w-3xl space-y-6">
      <HomeGreeting />

      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">
          Cara Menggunakan JadiKuis
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/60"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-100 text-[#1D63FF] flex items-center justify-center text-xs font-bold mb-2.5">
                {item.step}
              </div>
              <h3 className="text-sm font-semibold text-slate-800">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <HomeCreditsFooter />
      </div>
    </div>
  );
}
