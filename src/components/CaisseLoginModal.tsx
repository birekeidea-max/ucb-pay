import React, { useState, useEffect } from 'react';
import { Lock, Mail, Eye, EyeOff, ShieldAlert, ArrowRight, X } from 'lucide-react';

interface CaisseLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (token: string, userEmail: string) => void;
  initialEmail?: string;
  apiUrl?: string;
}

export const CaisseLoginModal: React.FC<CaisseLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  initialEmail = '',
  apiUrl = '/api',
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setEmail(initialEmail);
      setPassword('');
      setError('');
    }
  }, [isOpen, initialEmail]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${apiUrl}/caisse/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.token) {
        setError(data.message || 'Identifiants comptables invalides.');
        setLoading(false);
        return;
      }

      const resolvedEmail = data.user?.email || email.trim();
      sessionStorage.setItem('ucb_caisse_token', data.token);
      sessionStorage.setItem('ucb_caisse_user', resolvedEmail);

      setPassword('');
      setLoading(false);
      onLoginSuccess(data.token, resolvedEmail);
    } catch {
      setError('Impossible de joindre le serveur de sécurité UCB Pay.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-['Times_New_Roman',Times,serif] text-[12px]">
      <div className="w-full max-w-sm bg-[#141414] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-[#181C1A]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
              <Lock className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-white leading-tight">
                Accès Sécurisé — Caisse UCB
              </h3>
              <p className="text-zinc-400">
                Authentification Comptable &amp; Trésorerie
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de connexion Caisse"
            className="text-zinc-400 hover:text-white p-1 rounded-lg transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <p className="text-zinc-400 leading-relaxed">
            Connectez-vous avec les identifiants officiels de la comptabilité pour consulter les bordereaux et le journal d'audit.
          </p>

          {error && (
            <div className="flex items-start gap-2 bg-red-950/50 border border-red-500/40 rounded-xl p-2.5 text-red-300">
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">
              Adresse E-mail Institutionnelle
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="comptabilite@ucbukavu.ac.cd"
                required
                className="w-full bg-[#2E3431] border border-zinc-600/80 rounded-xl pl-9 pr-3 py-2 text-[12px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-300 font-semibold mb-1">
              Mot de passe comptable
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="••••••••"
                autoFocus
                required
                className="w-full bg-[#2E3431] border border-zinc-600/80 rounded-xl pl-9 pr-9 py-2 text-[12px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-1 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#0A0A0A] border border-zinc-700 text-zinc-300 font-semibold hover:text-white transition cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-[#2E6F40] hover:bg-emerald-600 disabled:opacity-60 text-white font-bold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>{loading ? 'Vérification en cours...' : 'Déverrouiller la Caisse UCB'}</span>
              {!loading && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
