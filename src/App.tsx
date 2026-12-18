import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, CheckCircle2, X } from 'lucide-react';
import {
  fetchServerStatus,
  supabase,
  verifyPaymentOrder,
  type ServerStatus,
  type UserProfile,
} from './lib/supabase';
import { EmberBackground } from './components/EmberBackground';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeaturesSection } from './components/FeaturesSection';
import ShopSection from './components/ShopSection';
import { ApplicationsSection } from './components/ApplicationsSection';
import { RulesSection } from './components/RulesSection';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { ProfileModal } from './components/ProfileModal';
import { CompleteSetupModal } from './components/CompleteSetupModal';
import TermsModal from './components/TermsModal';
import AdminPanelModal from './components/AdminPanelModal';

const INITIAL_STATUS: ServerStatus = {
  id: 1,
  is_online: false,
  online_players: 0,
  max_players: 100,
  ping_ms: 48,
  offline_label: 'Under Development',
  updated_at: '',
};

export function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [congratsOpen, setCongratsOpen] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerStatus>(INITIAL_STATUS);

  const loadProfile = useCallback(async () => {
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setProfile(null);
      return;
    }

    // Sync Google/Discord identities into profiles so Admin & UI see all linked accounts
    await supabase.rpc('sync_my_identities');

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (data) {
      setProfile(data as UserProfile);
    } else {
      setProfile({
        id: user.id,
        username:
          (user.user_metadata?.username as string) ||
          user.email?.split('@')[0] ||
          'Player',
        email: user.email || null,
        discord_id: null,
        discord_username: null,
        google_connected: user.app_metadata?.provider === 'google',
        setup_completed: true,
        mc_username: null,
        mc_uuid: null,
        mc_skin_url: null,
        mc_linked_at: null,
        rank: 'Member',
        vip_owned: false,
        vip_purchased_at: null,
        terms_accepted: false,
        terms_accepted_at: null,
        lives: 5,
        created_at: user.created_at,
      });
    }
  }, []);

  // Poll live server status from Supabase (every 40 seconds)
  useEffect(() => {
    let mounted = true;
    const refreshStatus = async () => {
      const next = await fetchServerStatus();
      if (mounted) setServerStatus(next);
    };
    refreshStatus();
    const timer = window.setInterval(refreshStatus, 40_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    loadProfile();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadProfile();
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  // Surface OAuth redirect errors (e.g. Google/Discord provider or Redirect URL mismatch)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthErr =
      searchParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error_description') ||
      hashParams.get('error');

    if (!oauthErr) return;

    setAuthError(oauthErr);
    setAuthOpen(true);
    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  // Verify gateway redirect return (?payment_return=1&order_id=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isReturn = params.get('payment_return') === '1';
    const isCancelled = params.get('payment_cancelled') === '1';
    const orderId = params.get('order_id');

    if (!isReturn && !isCancelled) return;

    // Clean URL immediately
    window.history.replaceState({}, document.title, window.location.pathname);

    if (isReturn && orderId) {
      verifyPaymentOrder(orderId).then(async (res) => {
        if (res.verified && res.status === 'paid') {
          await loadProfile();
          setCongratsOpen(true);
        }
      });
    }
  }, [loadProfile]);

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setProfileOpen(false);
  };

  const needsSetup = Boolean(profile && !profile.setup_completed);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050507] text-zinc-100">
      <EmberBackground />

      <Navbar
        profile={profile}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenTerms={() => setTermsOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <main>
        <HeroSection
          isLoggedIn={Boolean(profile)}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          serverStatus={serverStatus}
        />
        <FeaturesSection />
        <ShopSection
          profile={profile}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenTerms={() => setTermsOpen(true)}
          onProfileRefresh={loadProfile}
        />
        <ApplicationsSection />
        <RulesSection />
      </main>

      <Footer onOpenTerms={() => setTermsOpen(true)} />

      <AuthModal
        open={authOpen}
        onClose={() => {
          setAuthOpen(false);
          setAuthError(null);
        }}
        onSuccess={loadProfile}
        onOpenTerms={() => setTermsOpen(true)}
        initialError={authError}
      />

      <CompleteSetupModal
        open={needsSetup}
        profile={profile}
        onCompleted={loadProfile}
        onCancel={handleSignOut}
        onOpenTerms={() => setTermsOpen(true)}
      />

      <ProfileModal
        open={profileOpen && !needsSetup}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        onRefreshProfile={loadProfile}
        onSignOut={handleSignOut}
      />

      <TermsModal
        isOpen={termsOpen}
        onClose={() => setTermsOpen(false)}
        profile={profile}
        onAccepted={loadProfile}
        onRequireAuth={() => setAuthOpen(true)}
      />

      {profile?.is_admin && (
        <AdminPanelModal
          isOpen={adminOpen}
          onClose={() => setAdminOpen(false)}
          onRefreshAll={loadProfile}
        />
      )}

      {/* VIP Purchase Congratulations Modal */}
      <AnimatePresence>
        {congratsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setCongratsOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 18 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-obsidian relative w-full max-w-md rounded-3xl border border-amber-500/40 p-7 text-center shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setCongratsOpen(false)}
                className="absolute top-4 left-4 rounded-xl border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:text-white"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-zinc-950 shadow-xl shadow-amber-500/30">
                <Crown className="h-8 w-8" />
              </div>

              <h3 className="mt-4 text-2xl font-black text-white">
                مبروك! تم شراء رتبة VIP بنجاح 🎉
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                تم تأكيد الدفع بنجاح وتفعيل رتبة{' '}
                <span className="font-mono-code font-black text-amber-400">[VIP]</span> لحسابك{' '}
                <span className="font-mono-code font-bold text-white">
                  {profile?.mc_username || profile?.username}
                </span>
                .
              </p>

              <div className="mt-5 space-y-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-right text-xs text-emerald-200">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>تاج [VIP] وصلاحيات 3 منازل جاهزة داخل السيرفر</span>
                </div>
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>الرتبة متزامنة لحسابك في السيرفر والديسكورد</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCongratsOpen(false)}
                className="mt-6 w-full rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-500 py-3 text-sm font-black text-zinc-950 shadow-lg hover:brightness-110"
              >
                حسناً، يلا نلعب!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
