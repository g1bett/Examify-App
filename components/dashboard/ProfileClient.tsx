'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Camera,
  Loader2,
  Mail,
  Save,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useDashboard } from './DashboardContext';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function ProfileClient() {
  const router = useRouter();
  const { profile, setProfile, showToast } = useDashboard();

  const [fullName, setFullName] = useState(profile.full_name ?? '');
  const [isSavingName, setIsSavingName] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFullName(profile.full_name ?? '');
  }, [profile.full_name]);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [profile.avatar_url]);

  const displayName =
    profile.full_name?.trim() || profile.email.split('@')[0] || 'Pengguna';

  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  const trimmedCurrent = (profile.full_name ?? '').trim();
  const trimmedInput = fullName.trim();
  const isNameChanged = trimmedInput !== trimmedCurrent;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedInput) {
      showToast('Nama tidak boleh kosong.', 'error');
      return;
    }
    if (!isNameChanged) return;

    setIsSavingName(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: trimmedInput }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        showToast(data?.error || 'Gagal memperbarui nama.', 'error');
        return;
      }

      if (data?.profile) {
        setProfile((prev) => ({
          ...prev,
          full_name: data.profile.full_name,
        }));
      }
      showToast('Nama profil berhasil diperbarui.', 'success');
      router.refresh();
    } catch {
      showToast('Terjadi kesalahan jaringan. Silakan coba lagi.', 'error');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so choosing the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      showToast(
        'Format foto tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.',
        'error'
      );
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      showToast('Ukuran foto maksimal 2 MB.', 'error');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        showToast(data?.error || 'Gagal mengunggah foto profil.', 'error');
        return;
      }

      setProfile((prev) => ({
        ...prev,
        avatar_url: data.avatarUrl ?? null,
      }));
      showToast('Foto profil berhasil diperbarui.', 'success');
      router.refresh();
    } catch {
      showToast('Terjadi kesalahan jaringan saat mengunggah foto.', 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!profile.avatar_url || isRemovingAvatar) return;

    setIsRemovingAvatar(true);
    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        showToast(data?.error || 'Gagal menghapus foto profil.', 'error');
        return;
      }

      setProfile((prev) => ({
        ...prev,
        avatar_url: null,
      }));
      showToast('Foto profil dihapus.', 'success');
      router.refresh();
    } catch {
      showToast('Terjadi kesalahan jaringan.', 'error');
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
          Profile
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Kelola nama tampilan, foto profil, dan informasi akunmu di JadiKuis.
        </p>
      </div>

      {/* Foto Profil Card */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">
          Foto Profil
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="relative w-20 h-20 shrink-0">
            {profile.avatar_url && !avatarLoadFailed ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarLoadFailed(true)}
                className="w-20 h-20 rounded-full object-cover border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-blue-50 text-[#1D63FF] border border-blue-100 flex items-center justify-center text-xl font-bold">
                {initials}
              </div>
            )}

            {(isUploadingAvatar || isRemovingAvatar) && (
              <div className="absolute inset-0 rounded-full bg-slate-900/45 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              </div>
            )}
          </div>

          <div className="space-y-2.5 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAvatarChange}
                className="hidden"
              />

              <button
                type="button"
                disabled={isUploadingAvatar || isRemovingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition disabled:opacity-60 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>
                  {isUploadingAvatar
                    ? 'Mengunggah...'
                    : profile.avatar_url
                    ? 'Ganti Foto'
                    : 'Unggah Foto'}
                </span>
              </button>

              {profile.avatar_url && (
                <button
                  type="button"
                  disabled={isUploadingAvatar || isRemovingAvatar}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-red-600 border border-slate-200/80 hover:border-red-200 rounded-xl transition disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isRemovingAvatar ? 'Menghapus...' : 'Hapus Foto'}</span>
                </button>
              )}
            </div>

            <p className="text-xs text-slate-400">
              Format JPG, PNG, WEBP, atau GIF. Ukuran maksimal 2 MB.
            </p>
          </div>
        </div>
      </div>

      {/* Informasi Akun Card */}
      <form
        onSubmit={handleSaveName}
        className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-6 space-y-5"
      >
        <h2 className="text-sm font-semibold text-slate-800">
          Informasi Akun
        </h2>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="profile-full-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Nama Lengkap
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="profile-full-name"
                type="text"
                required
                maxLength={80}
                placeholder="Masukkan nama lengkap"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="profile-email"
                type="email"
                readOnly
                disabled
                value={profile.email}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200/80 bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Email ini digunakan untuk masuk ke akun JadiKuis milikmu.
            </p>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={isSavingName || !isNameChanged || !trimmedInput}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#1D63FF] hover:bg-blue-700 text-white rounded-xl shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSavingName ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{isSavingName ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
