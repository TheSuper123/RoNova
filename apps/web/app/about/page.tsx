import Link from 'next/link';
import Preview from './preview';

export const metadata = { title: 'About RoNova' };

export default function About() {
  return <main className="marketing">
    <header className="marketing-nav">
      <Link href="/about" className="wordmark">RoNova</Link>
      <nav aria-label="Product navigation"><Link href="/privacy">Privacy</Link><Link href="/">Workspace</Link></nav>
    </header>
    <section className="intro">
      <h1>Find something worth playing.</h1>
      <p>Save Roblox games, compare them using your own criteria, and plan what to play next.</p>
      <Link href="/">Open the workspace</Link>
    </section>
    <Preview />
    <section className="plan-grid" aria-label="Features by plan">
      <article className="panel"><h2>Free</h2><p>Keep a local library with collections, tags and private notes. Compare your saved games, organize sessions and export your data.</p></article>
      <article className="panel"><h2>Pro workspace</h2><p>Sync your library across paired devices. Save private templates, keep revision history and restore earlier versions.</p><p>Payments are currently unavailable.</p></article>
    </section>
    <section className="panel"><h2>Build your first collection</h2>
      <ol><li>Copy the public link of a Roblox game.</li><li>Open the RoNova extension and save its title and link.</li>
        <li>Add a collection or use Discover to compare saved games.</li></ol></section>
    <footer><p>RoNova is an independent project. Roblox is a trademark of Roblox Corporation.</p></footer>
  </main>;
}
