import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

export function TryoutNotFound() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-8 max-w-md w-full text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-base font-semibold text-slate-900">
            Tryout Tidak Ditemukan
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            Tryout ini mungkin sudah dihapus atau kamu belum memiliki akses melalui kode share 6 digit.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <Link
            href="/dashboard/shared"
            className="px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
          >
            Masukkan Kode Share
          </Link>
          <Link
            href="/dashboard/my-tryout"
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#1D63FF] hover:bg-blue-700 text-white transition"
          >
            Ke My Tryout
          </Link>
        </div>
      </div>
    </div>
  );
}
