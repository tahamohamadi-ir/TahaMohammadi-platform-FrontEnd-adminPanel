import { useAuth } from '@/lib/auth/AuthProvider'
import { useSiteSettings } from '@/lib/api/hooks/useSiteSettings'
import { LocalizedSettingsSection } from '@/pages/settings/LocalizedSettingsSection'
import { ProfileSection } from '@/pages/settings/ProfileSection'
import { SecuritySection } from '@/pages/settings/SecuritySection'
import { SeedPolicySection } from '@/pages/settings/SeedPolicySection'
import { SiteSettingsSection } from '@/pages/settings/SiteSettingsSection'

/** Profile + site settings (ADMIN-150). Profile facts are read-only from the
 * session (/auth/me); site and localized settings live in their own section
 * components under `pages/settings/`. */
export function SettingsPage() {
  const { user } = useAuth()
  const settings = useSiteSettings()

  return (
    <main className="page">
      <h1>Settings</h1>
      <nav aria-label="On this page" className="admin-meta mb-6">
        <span className="muted">On this page:</span>
        <a href="#home-hero-title">Home hero</a>
        <a href="#settings-form-title">Site settings</a>
        <a href="#localized-settings-title">Localized settings</a>
        <a href="#profile-title">Profile</a>
        <a href="#security-title">Security</a>
      </nav>
      <ProfileSection user={user} />
      <SecuritySection />
      <SeedPolicySection seedPolicy={settings.data?.seedPolicy} />
      <SiteSettingsSection settings={settings} />
      <LocalizedSettingsSection />
    </main>
  )
}
