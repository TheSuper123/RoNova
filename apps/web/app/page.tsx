import { webMode } from './identity-config';
import WorkspacePage from './workspace-page';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ signin?: string }> }) {
  const mode = webMode();
  const result = await searchParams;
  return <WorkspacePage mode={mode ? mode.secure ? 'oidc' : 'demo' : 'disabled'}
    signInFailed={result.signin === 'failed'} />;
}
