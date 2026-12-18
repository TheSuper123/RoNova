import Link from 'next/link';

export const metadata = { title: 'Data and privacy · RoNova' };

export default function Privacy() {
  return <main className="marketing">
    <header className="marketing-nav"><Link className="wordmark" href="/about">RoNova</Link>
      <nav aria-label="Product navigation"><Link href="/about">About</Link><Link href="/">Workspace</Link></nav></header>
    <h1>Data and privacy</h1>
    <section className="panel"><h2>Data on your device</h2>
      <p>RoNova stores the games, notes and preferences you enter in your browser. The extension asks for storage and alarms to retain entries and schedule reminders.</p>
      <p>You can optionally grant desktop notifications. In builds configured for sync, you can separately grant access to the configured RoNova host. The extension has no access to Roblox cookies, passwords or purchase forms.</p>
    </section>
    <section className="panel"><h2>Data in your workspace</h2>
      <p>If you enable synchronization or import a backup in the web workspace, RoNova stores the library you send. The workspace also stores notes, appearance profiles and templates you save directly. The most recent 50 revisions stay available for restoration.</p>
      <p>Server bookmarks, the local journal, market plans and creator projects stay on the device. Signing in through a configured identity provider uses its issuer and account identifier to link your workspace.</p>
    </section>
    <section className="panel"><h2>Export or delete your data</h2>
      <p>Use Nova Shield to export or clear local data. Private server bookmarks are excluded from the full local export unless you include them. Use Account in the web workspace to export or delete your RoNova account and its server-side workspace. You can unpair extensions without deleting your library.</p>
      <p>Payments and purchases are disabled in this build. The local demo uses simulated Patronite payments only.</p>
    </section>
  </main>;
}
